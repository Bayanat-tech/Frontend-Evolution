import { useRef, useState, type ChangeEvent } from "react";
import { Loader2, Upload } from "lucide-react";
import { useToast } from "../../../components/ui/AlertToast";
import { useDocumentOcr } from "../../../hooks/useDocumentOcr";
import { readIdDocument, type ScanProgress } from "../../../lib/ocr/documentOcr";
import type { ParsedDocument } from "../../../lib/ocr/indianIdParser";
import type { PassportData } from "../../../lib/ocr/passportMrz";

type Props = {
  /** Aadhaar / PAN / Driving Licence / Voter ID (or docType "unknown"). */
  onResult: (doc: ParsedDocument) => void;
  /** If the upload turns out to be a passport, it is re-read with the MRZ scanner and sent here. */
  onPassport?: (data: PassportData) => void;
  disabled?: boolean;
};

export function DocumentScanButton({ onResult, onPassport, disabled }: Props) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [progress, setProgress] = useState<ScanProgress | null>(null);
  const { toast } = useToast();
  const { scanPassport } = useDocumentOcr();

  const handleFileUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = ""; // allow re-selecting the same file
    if (!file) return;

    setProgress({ pass: 1, percent: 0 });
    try {
      const { doc, text, passes, rotation } = await readIdDocument(file, setProgress);
      console.debug("[ocr]", { doc, passes, rotation }, "\n" + text);

      if (doc.docType === "passport") {
        if (!onPassport) {
          toast.warning("This looks like a passport. Please use Scan Passport.");
          return;
        }
        const data = await scanPassport(file);
        if (data) onPassport(data);
        else toast.warning("This looks like a passport, but the MRZ lines couldn't be read. Try a sharper photo of the photo page.");
        return;
      }
      onResult(doc);
    } catch (error) {
      console.error("OCR failed", error);
      toast.error(error instanceof Error ? error.message : "Failed to read document");
    } finally {
      setProgress(null);
    }
  };

  const busy = progress !== null;
  const label = !busy ? "Upload Doc" : progress.pass > 1 ? `Re-reading ${progress.percent}%` : `Reading ${progress.percent}%`;

  return (
    <>
      <input type="file" accept="image/*" className="hidden" ref={fileInputRef} onChange={handleFileUpload} />
      <button
        type="button"
        onClick={() => fileInputRef.current?.click()}
        disabled={disabled || busy}
        title="Aadhaar, PAN, Driving Licence, Voter ID or Passport"
        className="flex items-center gap-1 text-xs font-semibold text-[#00378C] hover:underline disabled:opacity-50"
      >
        {busy ? <Loader2 size={12} className="animate-spin" /> : <Upload size={12} />}
        {label}
      </button>
    </>
  );
}