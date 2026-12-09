import { parse } from "mrz";

export type PassportData = {
  valid: boolean; // MRZ checksums passed
  passportNo: string;
  passportName: string; // full: FIRST MIDDLE LAST
  firstName: string;
  middleName: string;
  lastName: string;
  nationality: string; // ISO3 (IND, OMN, ...)
  issuingCountry: string; // ISO3
  dob: string; // yyyy-mm-dd
  validTo: string; // yyyy-mm-dd
  sex: string;
};

/** Crop the MRZ area (bottom ~35%), upscale, grayscale. Pass crop=false for the full image. */
export async function prepareImage(file: File, crop = true): Promise<HTMLCanvasElement> {
  const bmp = await createImageBitmap(file);
  const sy = crop ? Math.round(bmp.height * 0.65) : 0;
  const sh = bmp.height - sy;
  const scale = bmp.width < 1800 ? 1800 / bmp.width : 1;
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bmp.width * scale);
  canvas.height = Math.round(sh * scale);
  const ctx = canvas.getContext("2d")!;
  ctx.filter = "grayscale(1) contrast(1.5)";
  ctx.drawImage(bmp, 0, sy, bmp.width, sh, 0, 0, canvas.width, canvas.height);
  bmp.close();
  return canvas;
}

/** OCR text -> 2 clean TD3 lines (44 chars each) */
function extractMrzLines(text: string): string[] | null {
  const lines = text
    .split("\n")
    .map((l) => l.toUpperCase().replace(/\s+/g, "").replace(/[«]/g, "<"))
    .filter((l) => l.length >= 30 && l.includes("<"));

  if (lines.length < 2) return null;
  const pair = lines.slice(-2).map((l) => l.padEnd(44, "<").slice(0, 44));
  if (!pair[0].startsWith("P")) return null;
  return pair;
}

function toYmd(yymmdd: string | null | undefined, kind: "dob" | "exp"): string {
  if (!yymmdd || yymmdd.length !== 6) return "";
  const yy = Number(yymmdd.slice(0, 2));
  const curYY = new Date().getFullYear() % 100;
  const century = kind === "exp" ? 2000 : yy > curYY ? 1900 : 2000;
  return `${century + yy}-${yymmdd.slice(2, 4)}-${yymmdd.slice(4, 6)}`;
}

export function parsePassportFromText(text: string): PassportData | null {
  const lines = extractMrzLines(text);
  if (!lines) return null;
  try {
    const r = parse(lines);
    const f = r.fields;

    // MRZ "given names" can hold several words: first word = first name, rest = middle name
    const given = (f.firstName ?? "").trim().split(/\s+/).filter(Boolean);
    const firstName = given[0] ?? "";
    const middleName = given.slice(1).join(" ");
    const lastName = (f.lastName ?? "").trim();

    return {
      valid: r.valid,
      passportNo: (f.documentNumber ?? "").replace(/</g, ""),
      passportName: [firstName, middleName, lastName].filter(Boolean).join(" "),
      firstName,
      middleName,
      lastName,
      nationality: f.nationality ?? "",
      issuingCountry: f.issuingState ?? "",
      dob: toYmd(f.birthDate, "dob"),
      validTo: toYmd(f.expirationDate, "exp"),
      sex: f.sex ?? "",
    };
  } catch {
    return null;
  }
}