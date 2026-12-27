import { ScanLine } from "lucide-react";
import { useRef } from "react";
import { Button } from "./ui/Button";
import { useDocumentOcr } from "../hooks/useDocumentOcr";
import type { PassportData } from "../lib/ocr/passportMrz";

type Props = {
  onResult: (data: PassportData) => void;
  disabled?: boolean;
};

export function PassportScanButton({ onResult, disabled }: Props) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const { scanPassport, scanning, progress, error } = useDocumentOcr();

  const onFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = ""; // allow re-selecting same file
    if (!file) return;
    const data = await scanPassport(file);
    if (data) onResult(data);
  };

  return (
    <div className="flex items-center gap-2">
      <input ref={inputRef} type="file" accept="image/*" className="hidden" onChange={onFile} />
      <Button
        type="button"
        size="sm"
        variant="outline"
        disabled={disabled || scanning}
        onClick={() => inputRef.current?.click()}
      >
        <ScanLine size={14} /> {scanning ? `Scanning ${progress}%` : "Scan Passport"}
      </Button>
      {error && <span className="text-[11px] text-red-600">{error}</span>}
    </div>
  );
}