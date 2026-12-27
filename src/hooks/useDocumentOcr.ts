import { useCallback, useState } from "react";
import { createWorker } from "tesseract.js";
import { parsePassportFromText, type PassportData } from "../lib/ocr/passportMrz";

export function useDocumentOcr() {
  const [scanning, setScanning] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const scanPassport = useCallback(async (file: File): Promise<PassportData | null> => {
    setScanning(true);
    setError(null);
    setProgress(0);
    const worker = await createWorker("eng", 1, {
      logger: (m) => {
        if (m.status === "recognizing text") setProgress(Math.round(m.progress * 100));
      },
    });
    try {
      const { data } = await worker.recognize(file);
      const parsed = parsePassportFromText(data.text);
      if (!parsed) {
        setError("Couldn't read the MRZ. Upload a clearer, straight photo of the passport page.");
        return null;
      }
      if (!parsed.valid) setError("Read with checksum errors, please verify the fields.");
      return parsed;
    } catch (e) {
      setError(e instanceof Error ? e.message : "OCR failed");
      return null;
    } finally {
      await worker.terminate();
      setScanning(false);
    }
  }, []);

  return { scanPassport, scanning, progress, error };
}