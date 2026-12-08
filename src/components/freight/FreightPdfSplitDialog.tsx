import { ChangeEvent, useEffect, useMemo, useRef, useState } from "react";
import { CheckCircle2, FileText, Loader2, Scissors, Sparkles, UploadCloud, X } from "lucide-react";
import { api } from "../../api/client";
import { Dialog } from "../ui/Dialog";
import { Button } from "../ui/Button";

type DocChecklistRow = {
  DOC_NR?: string;
  DOCUMENT_TYPE?: string;
  COLLECTED?: string;
  DOC_PATH?: string | null;
  [key: string]: unknown;
};

type Props = {
  open: boolean;
  onClose: () => void;
  companyCode: string;
  prinCode: string;
  jobNo: string;
  userId: string;
  jobDocs: DocChecklistRow[];
  onSplitSuccess: () => void;
};

const DEFAULT_DOC_TYPES = [
  { doc_nr: "DOC-01", doc_type: "Commercial Invoice", aliases: ["COMMERCIAL_INVOICE", "INVOICE"] },
  { doc_nr: "DOC-02", doc_type: "Packing List", aliases: ["PACKING_LIST", "PACKLIST"] },
  { doc_nr: "DOC-03", doc_type: "Bill of Lading / Airway Bill", aliases: ["BILL_OF_LADING", "BL", "AWB"] },
  { doc_nr: "DOC-04", doc_type: "Certificate of Origin", aliases: ["CERTIFICATE_OF_ORIGIN", "COO"] },
  { doc_nr: "DOC-05", doc_type: "Ministry Import Permit", aliases: ["PERMIT", "PRO_PERMITS"] },
  { doc_nr: "DOC-06", doc_type: "Customs Bayan Declaration", aliases: ["BAYAN", "CUSTOMS_BAYAN"] },
  { doc_nr: "DOC-07", doc_type: "Delivery Order (DO)", aliases: ["DO", "SHIPPING_LINE_DO"] },
  { doc_nr: "DOC-08", doc_type: "Port Police / CCRO Pass", aliases: ["CCRO"] },
  { doc_nr: "DOC-09", doc_type: "DC Receiving Inspection", aliases: ["DC_OFFLOAD", "DC"] },
  { doc_nr: "MISC", doc_type: "Miscellaneous / Other", aliases: ["MISC", "MISCELLANEOUS"] },
];

function parseRangePreview(input: string): number[] | null {
  const trimmed = String(input || "").trim();
  if (!trimmed) return null;
  const pages = new Set<number>();
  for (const part of trimmed.split(",").map((s) => s.trim()).filter(Boolean)) {
    if (part.includes("-")) {
      const [a, b] = part.split("-").map((n) => parseInt(n.trim(), 10));
      if (Number.isNaN(a) || Number.isNaN(b) || a < 1 || b < a) return null;
      for (let i = a; i <= b; i++) pages.add(i);
    } else {
      const n = parseInt(part, 10);
      if (Number.isNaN(n) || n < 1) return null;
      pages.add(n);
    }
  }
  return pages.size > 0 ? Array.from(pages) : null;
}

export function FreightPdfSplitDialog({
  open,
  onClose,
  companyCode,
  prinCode,
  jobNo,
  userId,
  jobDocs,
  onSplitSuccess,
}: Props) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const [ranges, setRanges] = useState<Record<string, string>>({});
  const [detecting, setDetecting] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [totalPages, setTotalPages] = useState<number | null>(null);
  const [notice, setNotice] = useState<{ type: "success" | "error"; text: string } | null>(null);

  useEffect(() => {
    return () => {
      if (pdfUrl && pdfUrl.startsWith("blob:")) URL.revokeObjectURL(pdfUrl);
    };
  }, [pdfUrl]);

  const docRows = useMemo(() => {
    if (jobDocs && jobDocs.length > 0) {
      const mapped = jobDocs.map((d, idx) => ({
        key: String(d.DOC_NR || d.DOCUMENT_TYPE || idx),
        doc_nr: String(d.DOC_NR || `DOC-${idx + 1}`),
        doc_type: String(d.DOCUMENT_TYPE || d.DOC_NR || `Document ${idx + 1}`),
        collected: d.COLLECTED === "Y" || Boolean(d.DOC_PATH),
      }));
      if (!mapped.some((m) => m.doc_type.toUpperCase().includes("MISC"))) {
        mapped.push({ key: "MISC", doc_nr: "MISC", doc_type: "Miscellaneous / Other", collected: false });
      }
      return mapped;
    }
    return DEFAULT_DOC_TYPES.map((d) => ({
      key: d.doc_nr,
      doc_nr: d.doc_nr,
      doc_type: d.doc_type,
      collected: false,
    }));
  }, [jobDocs]);

  const handleFileSelect = (e: ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files?.[0];
    e.target.value = "";
    if (!selected) return;
    if (pdfUrl && pdfUrl.startsWith("blob:")) URL.revokeObjectURL(pdfUrl);
    const blobUrl = URL.createObjectURL(selected);
    setFile(selected);
    setPdfUrl(blobUrl);
    setRanges({});
    setTotalPages(null);
    setNotice(null);
  };

  const handleAiDetect = async () => {
    if (!file) return;
    setDetecting(true);
    setNotice(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await api.post<{
        success?: boolean;
        data?: { total_pages?: number; suggestions?: Array<{ doc_key: string; label: string; pages: string }> };
      }>("/api/freight/tracker/docs/ai-detect-splits", fd, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      const data = res.data?.data;
      if (data?.total_pages) setTotalPages(data.total_pages);
      const suggestions = data?.suggestions || [];
      if (suggestions.length === 0) {
        setNotice({ type: "error", text: "Could not auto-detect document boundaries (scanned PDF). Please enter page ranges manually." });
        return;
      }

      const nextRanges: Record<string, string> = { ...ranges };
      let matchedCount = 0;
      for (const sug of suggestions) {
        const keyUpper = sug.doc_key.toUpperCase();
        const labelUpper = sug.label.toUpperCase();
        const match = docRows.find((r) => {
          const rUpper = r.doc_type.toUpperCase();
          return (
            rUpper.includes(keyUpper) ||
            labelUpper.includes(rUpper) ||
            (keyUpper === "BAYAN" && rUpper.includes("BAYAN")) ||
            (keyUpper === "DO" && (rUpper.includes("DELIVERY ORDER") || rUpper.includes("(DO)"))) ||
            (keyUpper === "PERMIT" && rUpper.includes("PERMIT")) ||
            (keyUpper === "COMMERCIAL_INVOICE" && rUpper.includes("INVOICE")) ||
            (keyUpper === "PACKING_LIST" && rUpper.includes("PACKING")) ||
            (keyUpper === "BILL_OF_LADING" && (rUpper.includes("LADING") || rUpper.includes("AIRWAY"))) ||
            (keyUpper === "CERTIFICATE_OF_ORIGIN" && rUpper.includes("ORIGIN")) ||
            (keyUpper === "CCRO" && (rUpper.includes("CCRO") || rUpper.includes("POLICE"))) ||
            (keyUpper === "DC_OFFLOAD" && rUpper.includes("DC"))
          );
        });
        if (match) {
          nextRanges[match.key] = nextRanges[match.key] ? `${nextRanges[match.key]}, ${sug.pages}` : sug.pages;
          matchedCount++;
        }
      }
      setRanges(nextRanges);
      setNotice({
        type: "success",
        text: `AI detected ${suggestions.length} document section(s) across ${data?.total_pages ?? "?"} pages (${matchedCount} mapped to checklist).`,
      });
    } catch (err: any) {
      setNotice({ type: "error", text: err?.response?.data?.message || "AI page detection failed." });
    } finally {
      setDetecting(false);
    }
  };

  const activeSplits = useMemo(() => {
    return docRows
      .map((row) => ({
        ...row,
        pageSpec: (ranges[row.key] || "").trim(),
        parsed: parseRangePreview(ranges[row.key] || ""),
      }))
      .filter((r) => r.pageSpec.length > 0);
  }, [docRows, ranges]);

  const hasInvalidRange = activeSplits.some((s) => !s.parsed);

  const handleSplitAndAttach = async () => {
    if (!file || activeSplits.length === 0 || hasInvalidRange) return;
    setSubmitting(true);
    setNotice(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("company_code", companyCode);
      fd.append("prin_code", prinCode);
      fd.append("job_no", jobNo);
      fd.append("user_id", userId);
      fd.append(
        "splits",
        JSON.stringify(
          activeSplits.map((s) => ({
            doc_nr: s.doc_nr,
            doc_type: s.doc_type,
            pages: s.pageSpec,
          }))
        )
      );

      const res = await api.post<{ success?: boolean; message?: string; data?: { count?: number } }>(
        "/api/freight/tracker/docs/split-upload",
        fd,
        { headers: { "Content-Type": "multipart/form-data" } }
      );
      setNotice({
        type: "success",
        text: res.data?.message || `Split & attached ${res.data?.data?.count ?? activeSplits.length} documents.`,
      });
      onSplitSuccess();
      setTimeout(() => {
        onClose();
      }, 650);
    } catch (err: any) {
      setNotice({
        type: "error",
        text: err?.response?.data?.details || err?.response?.data?.message || "Failed to split and attach PDF bundle.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={`Split Bundled PDF — Job ${jobNo}`}
      wide
      contentClassName="max-w-6xl"
    >
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-600">
          <div className="flex items-center gap-2">
            <Scissors className="w-4 h-4 text-[#00378C]" />
            <span>
              Upload one combined PDF (e.g., pages <strong>1-3</strong> Bayan Letter, <strong>4-7</strong> Invoice) to split and attach directly into this job&apos;s checklist.
            </span>
          </div>
          {file && (
            <button
              type="button"
              onClick={handleAiDetect}
              disabled={detecting}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-xs transition cursor-pointer disabled:opacity-60"
            >
              {detecting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
              {detecting ? "Scanning Pages..." : "AI Auto-Detect Pages"}
            </button>
          )}
        </div>

        {notice && (
          <div
            className={`rounded-xl px-3.5 py-2 text-xs font-medium border ${
              notice.type === "success"
                ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                : "bg-red-50 border-red-200 text-red-700"
            }`}
          >
            {notice.text}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 min-h-[460px]">
          {/* Left: Bundled PDF Preview */}
          <div className="lg:col-span-7 flex flex-col rounded-xl border border-slate-200 bg-slate-50 overflow-hidden">
            <div className="flex items-center justify-between px-3 py-2 border-b border-slate-200 bg-white">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-800 truncate">
                <FileText className="w-4 h-4 text-[#00378C]" />
                <span className="truncate">{file ? file.name : "Bundled PDF Preview"}</span>
                {totalPages && (
                  <span className="px-2 py-0.5 rounded-full bg-slate-100 text-[10px] font-bold text-slate-600">
                    {totalPages} pages
                  </span>
                )}
              </div>
              <div className="flex items-center gap-1.5">
                <input
                  ref={inputRef}
                  type="file"
                  accept="application/pdf,.pdf"
                  className="hidden"
                  onChange={handleFileSelect}
                />
                <button
                  type="button"
                  onClick={() => inputRef.current?.click()}
                  className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-semibold cursor-pointer"
                >
                  {file ? "Change PDF" : "Choose PDF"}
                </button>
                {file && (
                  <button
                    type="button"
                    onClick={() => {
                      if (pdfUrl && pdfUrl.startsWith("blob:")) URL.revokeObjectURL(pdfUrl);
                      setFile(null);
                      setPdfUrl(null);
                      setRanges({});
                      setTotalPages(null);
                    }}
                    className="p-1 rounded-lg hover:bg-red-50 text-slate-400 hover:text-red-600 cursor-pointer"
                    title="Clear PDF"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            {pdfUrl ? (
              <iframe title="Bundled PDF Preview" src={pdfUrl} className="w-full flex-1 min-h-[420px] border-0 bg-white" />
            ) : (
              <div
                onClick={() => inputRef.current?.click()}
                className="flex-1 flex flex-col items-center justify-center p-8 text-center cursor-pointer hover:bg-slate-100/70 transition"
              >
                <UploadCloud className="w-10 h-10 text-[#00378C]/70 mb-2" />
                <p className="text-sm font-semibold text-slate-800 m-0">Click to select a combined PDF bundle</p>
                <p className="text-xs text-slate-500 mt-1 mb-0">
                  Preview all pages side-by-side and assign page ranges to each checklist document.
                </p>
              </div>
            )}
          </div>

          {/* Right: Page Range Assignment per Document */}
          <div className="lg:col-span-5 flex flex-col rounded-xl border border-slate-200 bg-white overflow-hidden">
            <div className="px-3.5 py-2.5 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
              <span className="text-xs font-bold text-slate-800 uppercase tracking-wide">
                Assign Page Ranges
              </span>
              <span className="text-[11px] text-slate-500 font-medium">
                e.g. <code className="bg-slate-200/70 px-1 rounded">1-3</code> or{" "}
                <code className="bg-slate-200/70 px-1 rounded">4,6-7</code>
              </span>
            </div>

            <div className="flex-1 overflow-y-auto divide-y divide-slate-100 p-2">
              {docRows.map((row) => {
                const val = ranges[row.key] || "";
                const parsed = parseRangePreview(val);
                const invalid = val.trim().length > 0 && !parsed;
                return (
                  <div key={row.key} className="flex items-center justify-between gap-2 py-2 px-1.5">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        {row.collected && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />}
                        <span className="text-xs font-semibold text-slate-800 truncate">{row.doc_type}</span>
                      </div>
                      <span className="text-[10.5px] text-slate-400 font-mono">{row.doc_nr}</span>
                    </div>
                    <div className="w-32 shrink-0">
                      <input
                        type="text"
                        value={val}
                        onChange={(e) => setRanges((prev) => ({ ...prev, [row.key]: e.target.value }))}
                        placeholder="e.g. 1-3"
                        disabled={!file}
                        className={`w-full rounded-lg border px-2.5 py-1.5 text-xs font-mono outline-none transition ${
                          invalid
                            ? "border-red-400 bg-red-50 text-red-700"
                            : val.trim()
                            ? "border-blue-400 bg-blue-50/40 text-slate-900"
                            : "border-slate-200 bg-white text-slate-700"
                        } disabled:bg-slate-50 disabled:text-slate-400`}
                      />
                      {parsed && (
                        <p className="text-[10px] text-emerald-700 font-medium m-0 mt-0.5 text-right">
                          {parsed.length} page{parsed.length === 1 ? "" : "s"}
                        </p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="p-3 border-t border-slate-200 bg-slate-50 flex items-center justify-between gap-2">
              <span className="text-xs text-slate-600 font-medium">
                {activeSplits.length} document{activeSplits.length === 1 ? "" : "s"} queued
              </span>
              <div className="flex items-center gap-2">
                <Button type="button" variant="outline" onClick={onClose} disabled={submitting}>
                  Cancel
                </Button>
                <Button
                  type="button"
                  onClick={handleSplitAndAttach}
                  disabled={!file || activeSplits.length === 0 || hasInvalidRange || submitting}
                >
                  {submitting ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" /> Splitting...
                    </>
                  ) : (
                    <>
                      <Scissors className="w-3.5 h-3.5" /> Split &amp; Attach ({activeSplits.length})
                    </>
                  )}
                </Button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </Dialog>
  );
}
