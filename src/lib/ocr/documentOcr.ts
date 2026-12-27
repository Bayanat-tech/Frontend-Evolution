/**
 * Browser OCR engine for ID cards (tesseract.js v5+).
 *
 * - One shared worker, created on first scan and reused (Tesseract.recognize() spins up and
 *   downloads a new worker on every call, which costs several seconds each time).
 * - Applies EXIF orientation, rotates sideways/upside-down photos, normalises size and contrast.
 * - The pass plan (which rotation / mode to try next, when to stop) lives in indianIdParser.ts.
 */
import { createWorker, OEM, PSM, type Worker } from "tesseract.js";
import { runOcrPlan, type OcrMode, type PlanResult, type Rotation } from "./indianIdParser";

export type ScanProgress = { pass: number; percent: number };

/** Long side in px for each mode. "rescan" deliberately uses a different size (see OcrMode). */
const WORK_SIZE: Record<OcrMode, number> = { auto: 2000, sparse: 2000, rescan: 1400 };
const PSM_FOR: Record<OcrMode, PSM> = { auto: PSM.AUTO, sparse: PSM.SPARSE_TEXT, rescan: PSM.AUTO };

let workerPromise: Promise<Worker> | null = null;
let progressSink: ((p: number) => void) | null = null;
let queue: Promise<unknown> = Promise.resolve();

function getWorker(): Promise<Worker> {
  workerPromise ??= createWorker("eng", OEM.LSTM_ONLY, {
    logger: (m) => {
      if (m.status === "recognizing text") progressSink?.(m.progress);
    },
  }).catch((err) => {
    workerPromise = null; // allow a retry after a network failure loading the model
    throw err;
  });
  return workerPromise;
}

/** Optional: call on logout / route leave to free the ~20 MB worker. */
export async function disposeOcrWorker() {
  const w = workerPromise;
  workerPromise = null;
  if (w) await (await w).terminate();
}

async function loadImage(file: File): Promise<ImageBitmap> {
  if (file.type && !file.type.startsWith("image/")) throw new Error("Please upload a photo (JPG or PNG) of the card.");
  try {
    // "from-image" applies EXIF rotation, so phone photos come in the way they were taken.
    return await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    throw new Error("This image format can't be read in the browser. Please use JPG or PNG.");
  }
}

/** Rotate (clockwise), scale, convert to grayscale and stretch contrast (1% clip each end). */
function prepareCanvas(img: ImageBitmap, rotation: Rotation, longSide: number): HTMLCanvasElement {
  const scale = Math.min(2.5, longSide / Math.max(img.width, img.height));
  const w = Math.round(img.width * scale);
  const h = Math.round(img.height * scale);
  const sideways = rotation === 90 || rotation === 270;

  const canvas = document.createElement("canvas");
  canvas.width = sideways ? h : w;
  canvas.height = sideways ? w : h;
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  ctx.imageSmoothingQuality = "high";
  ctx.translate(canvas.width / 2, canvas.height / 2);
  ctx.rotate((rotation * Math.PI) / 180);
  ctx.drawImage(img, -w / 2, -h / 2, w, h);

  const image = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const d = image.data;
  const gray = new Uint8Array(canvas.width * canvas.height);
  const hist = new Uint32Array(256);
  for (let i = 0, p = 0; i < d.length; i += 4, p++) {
    const g = (d[i] * 299 + d[i + 1] * 587 + d[i + 2] * 114) / 1000;
    gray[p] = g;
    hist[gray[p]]++;
  }
  const cut = gray.length * 0.01;
  let lo = 0;
  let hi = 255;
  for (let acc = 0; lo < 254 && (acc += hist[lo]) < cut; ) lo++;
  for (let acc = 0; hi > lo + 1 && (acc += hist[hi]) < cut; ) hi--;
  const k = 255 / (hi - lo);
  for (let i = 0, p = 0; i < d.length; i += 4, p++) {
    d[i] = d[i + 1] = d[i + 2] = (gray[p] - lo) * k; // Uint8ClampedArray clamps to 0..255
  }
  ctx.putImageData(image, 0, 0);
  return canvas;
}

async function scan(file: File, onProgress?: (p: ScanProgress) => void): Promise<PlanResult> {
  const img = await loadImage(file);
  try {
    const worker = await getWorker();
    let pass = 0;
    return await runOcrPlan(img.height > img.width * 1.15, async (rotation, mode) => {
      pass++;
      onProgress?.({ pass, percent: 0 });
      progressSink = (p) => onProgress?.({ pass, percent: Math.round(p * 100) });
      await worker.setParameters({
        tessedit_pageseg_mode: PSM_FOR[mode],
        preserve_interword_spaces: "1",
        user_defined_dpi: "300",
      });
      const { data } = await worker.recognize(prepareCanvas(img, rotation, WORK_SIZE[mode]));
      return data.text;
    });
  } finally {
    progressSink = null;
    img.close();
  }
}

/**
 * OCR an ID card photo and parse it. Scans are queued because the worker is shared and the
 * page-segmentation mode is a worker-level setting.
 */
export function readIdDocument(file: File, onProgress?: (p: ScanProgress) => void): Promise<PlanResult> {
  const run = queue.then(() => scan(file, onProgress));
  queue = run.catch(() => undefined);
  return run;
}