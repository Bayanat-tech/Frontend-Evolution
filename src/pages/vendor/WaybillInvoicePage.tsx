import { ArrowLeft, Edit2, FileText, LoaderCircle, Save, Trash2, UploadCloud, X } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import { GlobalWorkerOptions } from "pdfjs-dist/legacy/build/pdf.mjs";
import pdfWorkerSrc from "pdfjs-dist/build/pdf.worker.min.mjs?url";

GlobalWorkerOptions.workerSrc = pdfWorkerSrc;
import { recognize } from "tesseract.js";
import { AutoDismissAlert } from "../../components/ui/AutoDismissAlert";
import { Button } from "../../components/ui/Button";
import { Card, CardContent, CardHeader } from "../../components/ui/Card";
import { DataTable } from "../../components/ui/DataTable";
import { Dialog } from "../../components/ui/Dialog";
import { Input } from "../../components/ui/Input";
import { useAuth } from "../../state/AuthContext";
import {
  deleteWaybillRequest,
  getWaybillRequests,
  getWaybillVendors,
  saveWaybillRequest,
  updateWaybillRequest,
  type WaybillRequest,
  type WaybillVendor,
} from "../../api/vendor";
import { VendorPageHeader } from "./components";
import type { Notice } from "./vendorTypes";
import { WaybillRevenuePage } from "./WaybillRevenuePage";

const emptyWaybill: WaybillRequest = {
  waybill_load_number: "",
  destination_name: "",
  scheduled_vehicle: "",
  pickup_date: "",
  vendor_name: "",
  rig_id: "",
};

const fieldLabels: Array<[keyof WaybillRequest, string]> = [
  ["waybill_load_number", "Waybill # / Load number"],
  ["destination_name", "Destination name"],
  ["scheduled_vehicle", "Scheduled vehicle"],
  ["pickup_date", "Pickup date"],
  ["vendor_name", "Vendor name"],
  ["rig_id", "Rig ID"],
];

function normalizeOcrText(text: string) {
  return text.replace(/\r/g, "\n").replace(/[|]/g, "I").replace(/[ \t]+/g, " ").replace(/\n{2,}/g, "\n").trim();
}

function extractValue(text: string, labels: string[]) {
  const normalized = normalizeOcrText(text);
  const escaped = labels.map((label) => label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/ /g, "\\s+")).join("|");
  const match = normalized.match(new RegExp(`(?:${escaped})\\s*[:#-]?\\s*([^\\n\\r]+)`, "i"));
  return match?.[1]?.trim().replace(/\s{2,}/g, " ") || "";
}

function extractFromLines(text: string, labels: string[]) {
  const lines = normalizeOcrText(text).split("\n").map((line) => line.trim()).filter(Boolean);
  const labelPattern = new RegExp(labels.map((label) => label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/ /g, "\\s+")).join("|"), "i");
  const index = lines.findIndex((line) => labelPattern.test(line));
  if (index < 0) return "";
  return lines[index].replace(labelPattern, "").replace(/^[\s:#-]+/, "").trim() || lines[index + 1] || "";
}

function extractLast(text: string, pattern: RegExp) {
  const matches = [...text.matchAll(new RegExp(pattern.source, `${pattern.flags.replace("g", "")}g`))];
  return matches.at(-1)?.[1]?.trim().replace(/\s{2,}/g, " ") || "";
}

function extractWaybillFields(text: string): WaybillRequest {
  const field = (labels: string[]) => extractValue(text, labels) || extractFromLines(text, labels);
  const exact = (pattern: RegExp) => text.match(pattern)?.[1]?.trim().replace(/\s{2,}/g, " ") || "";
  const waybillNumber =
    exact(/(?:Waybill\s*#?\s*|Load\s*Number\s*:\s*)([A-Z0-9-]+)(?:\s|$)/im) ||
    exact(/(?:Waybill\s*#?\s*)\r?\n\s*([A-Z0-9-]+)/im);
  const destination =
    extractLast(text, /Destination\s+Name\s*:\s*([^\r\n]+)/i) ||
    extractLast(text, /Destination\s+Name\s*:?\s*\r?\n\s*([^\r\n]+)/i);
  const scheduledVehicle =
    exact(/Scheduled\s+Vehicle\s*:\s*([A-Z0-9/ -]+)/i) ||
    exact(/Reported\s+Vehicle\s*:\s*Scheduled\s+Vehicle\s*:\s*([A-Z0-9/ -]+)/i);
  const pickupDate = exact(/Pickup\s+Date\s*:\s*([0-9]{1,2}[-/][0-9]{1,2}[-/][0-9]{2,4}(?:\s+[0-9:.]+)?)/i);
  const vendor = exact(/Vendor\s+Name\s*:\s*([^\r\n]+)/i);
  const rig = exact(/Rig\s+ID\s*:\s*([^\r\n]+?)(?=\s+Remarks\b|$)/i);
  return {
    waybill_load_number: waybillNumber || field(["waybill", "load number", "load no", "load #"]),
    destination_name: destination || field(["destination name", "delivery location"]),
    scheduled_vehicle: scheduledVehicle || field(["scheduled vehicle", "vehicle no", "vehicle number"]),
    pickup_date: pickupDate || field(["pickup date", "pick up date", "pick-up date"]),
    vendor_name: vendor || field(["vendor name", "contractor", "supplier"]),
    rig_id: rig || field(["rig id", "rig no", "rig number"]),
    raw_text: text,
  };
}

function chooseBestOcrText(candidates: string[]) {
  const labels = [
    /waybill/i,
    /load\s+number/i,
    /destination\s+name/i,
    /scheduled\s+vehicle/i,
    /pickup\s+date/i,
    /vendor\s+name/i,
    /rig\s+id/i,
  ];
  return candidates
    .map((text) => ({
      text,
      score: labels.reduce((score, label) => score + (label.test(text) ? 1 : 0), 0),
    }))
    .sort((left, right) => right.score - left.score || right.text.length - left.text.length)[0]?.text || "";
}

async function readWaybill(file: File, onProgress: (message: string) => void) {
  const pdf = await getDocument({ data: await file.arrayBuffer() }).promise;
  const pageTexts: Array<{ pageNumber: number; text: string }> = [];
  for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
    const page = await pdf.getPage(pageNumber);
    const viewport = page.getViewport({ scale: 3 });
    const canvas = document.createElement("canvas");
    canvas.width = Math.ceil(viewport.width);
    canvas.height = Math.ceil(viewport.height);
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Unable to prepare the PDF page for OCR.");
    await page.render({ canvasContext: context, viewport }).promise;
    const originalCanvas = document.createElement("canvas");
    originalCanvas.width = canvas.width;
    originalCanvas.height = canvas.height;
    originalCanvas.getContext("2d")?.drawImage(canvas, 0, 0);
    const image = context.getImageData(0, 0, canvas.width, canvas.height);
    for (let index = 0; index < image.data.length; index += 4) {
      const gray = Math.round(image.data[index] * 0.299 + image.data[index + 1] * 0.587 + image.data[index + 2] * 0.114);
      const enhanced = gray > 180 ? 255 : gray < 90 ? 0 : gray;
      image.data[index] = enhanced;
      image.data[index + 1] = enhanced;
      image.data[index + 2] = enhanced;
    }
    context.putImageData(image, 0, 0);
    onProgress(`Reading page ${pageNumber} of ${pdf.numPages}...`);
    const originalResult = await recognize(originalCanvas, "eng", {
      logger: (message) => {
        if (message.status && message.progress !== undefined) {
          onProgress(`OCR original: ${message.status} ${Math.round(message.progress * 100)}%`);
        }
      },
      tessedit_pageseg_mode: "11",
      preserve_interword_spaces: "1",
    });
    const enhancedResult = await recognize(canvas, "eng", {
      logger: (message) => {
        if (message.status && message.progress !== undefined) {
          onProgress(`${message.status} ${Math.round(message.progress * 100)}%`);
        }
      },
      tessedit_pageseg_mode: "6",
      preserve_interword_spaces: "1",
    });
    pageTexts.push({
      pageNumber,
      text: chooseBestOcrText([originalResult.data.text, enhancedResult.data.text]),
    });
  }
  return pageTexts;
}

function VendorDropdown({
  value,
  vendors,
  disabled,
  onChange,
}: {
  value: string;
  vendors: WaybillVendor[];
  disabled?: boolean;
  onChange: (next: string) => void;
}) {
  const current = value.trim();
  const hasCurrent = current && vendors.some((v) => v.username.toUpperCase() === current.toUpperCase());
  return (
    <select
      className="h-9 rounded-md border bg-background px-3 text-sm"
      value={value}
      disabled={disabled}
      onChange={(event) => onChange(event.target.value)}
    >
      <option value="">Select vendor</option>
      {!hasCurrent && current && <option value={current}>{current}</option>}
      {vendors.map((vendor) => (
        <option key={`${vendor.loginid}-${vendor.username}`} value={vendor.username}>
          {vendor.username}
        </option>
      ))}
    </select>
  );
}

export function WaybillInvoicePage() {
  const { user } = useAuth();
  const inputRef = useRef<HTMLInputElement>(null);
  const [drafts, setDrafts] = useState<WaybillRequest[]>([]);
  const [rows, setRows] = useState<WaybillRequest[]>([]);
  const [vendors, setVendors] = useState<WaybillVendor[]>([]);
  const [editing, setEditing] = useState<WaybillRequest | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<WaybillRequest | null>(null);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [progress, setProgress] = useState("");
  const [showRevenue, setShowRevenue] = useState(false);

  const loadRows = async () => {
    setLoading(true);
    try {
      setRows(await getWaybillRequests());
    } catch (error) {
      setNotice({ type: "error", message: error instanceof Error ? error.message : "Unable to load waybills." });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadRows();
    getWaybillVendors().then(setVendors).catch(() => setVendors([]));
  }, []);

  const handleFile = async (file?: File) => {
    if (!file) return;
    if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
      setNotice({ type: "error", message: "Please select a scanned PDF waybill." });
      return;
    }
    setNotice(null);
    setLoading(true);
    try {
      const pageTexts = await readWaybill(file, setProgress);
      const extractedPages = pageTexts.map(({ pageNumber, text }) => {
        const extracted = extractWaybillFields(text);
        return {
          ...emptyWaybill,
          ...extracted,
          waybill_load_number: extracted.waybill_load_number || file.name.match(/\d{6,}/)?.[0] || "",
          file_name: `${file.name} - Page ${pageNumber}`,
        };
      });
      const hasFields = extractedPages.some((page) => fieldLabels.some(([key]) => String(page[key] || "").trim()));
      setDrafts(extractedPages);
      setNotice({
        type: hasFields ? "success" : "error",
        message: hasFields
          ? `${extractedPages.length} page(s) read. Verify each shipment before saving.`
          : "OCR completed, but no recognizable waybill labels were found. Review the OCR text below or use a clearer scan.",
      });
    } catch (error) {
      setNotice({ type: "error", message: error instanceof Error ? error.message : "Unable to read this PDF." });
    } finally {
      setLoading(false);
      setProgress("");
    }
  };

  const save = async () => {
    const invalidPage = drafts.findIndex((draft) => fieldLabels.some(([key]) => !String(draft[key] || "").trim()));
    if (invalidPage >= 0) {
      const missing = fieldLabels.filter(([key]) => !String(drafts[invalidPage][key] || "").trim());
      setNotice({ type: "error", message: `Page ${invalidPage + 1} requires: ${missing.map(([, label]) => label).join(", ")}.` });
      return;
    }
    setLoading(true);
    try {
      for (const draft of drafts) {
        await saveWaybillRequest({ ...draft, company_code: user?.company_code } as WaybillRequest);
      }
      setDrafts([]);
      setNotice({ type: "success", message: `${drafts.length} waybill page(s) saved for invoice verification.` });
      await loadRows();
    } catch (error) {
      setNotice({ type: "error", message: error instanceof Error ? error.message : "Unable to save waybill." });
    } finally {
      setLoading(false);
    }
  };

  const saveEdit = async (event: FormEvent) => {
    event.preventDefault();
    if (!editing?.id || saving) return;
    const missing = fieldLabels.filter(([key]) => !String(editing[key] || "").trim());
    if (missing.length) {
      setNotice({ type: "error", message: `Missing required fields: ${missing.map(([, label]) => label).join(", ")}.` });
      return;
    }
    setSaving(true);
    setNotice(null);
    try {
      await updateWaybillRequest(editing.id, editing);
      setEditing(null);
      setNotice({ type: "success", message: "Waybill updated." });
      await loadRows();
    } catch (error) {
      setNotice({ type: "error", message: error instanceof Error ? error.message : "Unable to update waybill." });
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget?.id || saving) return;
    setSaving(true);
    setNotice(null);
    try {
      await deleteWaybillRequest(deleteTarget.id);
      setDeleteTarget(null);
      setNotice({ type: "success", message: "Waybill deleted." });
      await loadRows();
    } catch (error) {
      setNotice({ type: "error", message: error instanceof Error ? error.message : "Unable to delete waybill." });
    } finally {
      setSaving(false);
    }
  };

  if (showRevenue) return <section className="grid gap-4">
    <div><Button variant="outline" onClick={() => setShowRevenue(false)}>Back to waybill reader</Button></div>
    <WaybillRevenuePage />
  </section>;

  if (editing) {
    return (
      <section className="grid gap-4">
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
          <div className="h-1 w-full bg-[#00378C]" />
          <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5">
            <div className="flex min-w-0 items-center gap-2.5">
              <Button
                type="button"
                variant="outline"
                size="icon"
                disabled={saving}
                aria-label="Back to list"
                title="Back to list"
                onClick={() => setEditing(null)}
              >
                <ArrowLeft size={15} />
              </Button>
              <div>
                <h1 className="m-0 text-lg font-semibold tracking-tight text-foreground">Edit waybill — {editing.waybill_load_number}</h1>
                <p className="m-0 text-xs text-muted-foreground">Update waybill details and save changes.</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Button type="button" variant="outline" disabled={saving} onClick={() => setEditing(null)}><X size={15} /> Cancel</Button>
              <Button type="submit" form="waybill-edit-form" disabled={saving}><Save size={15} /> {saving ? "Saving..." : "Save"}</Button>
            </div>
          </div>
        </div>
        <AutoDismissAlert notice={notice} onClose={() => setNotice(null)} />
        <Card>
          <CardContent className="pt-5">
            <form id="waybill-edit-form" onSubmit={(event) => void saveEdit(event)} className="grid gap-4">
              <div className="grid gap-3 md:grid-cols-2">
                {fieldLabels.map(([key, label]) => (
                  <label key={key} className="grid gap-1 text-sm">
                    <span className="font-medium text-muted-foreground">{label} *</span>
                    {key === "vendor_name" ? (
                      <VendorDropdown
                        value={String(editing[key] || "")}
                        vendors={vendors}
                        disabled={saving}
                        onChange={(next) => setEditing((current) => current ? { ...current, [key]: next } : current)}
                      />
                    ) : (
                      <Input
                        required
                        disabled={saving}
                        value={String(editing[key] || "")}
                        onChange={(event) => setEditing((current) => current ? { ...current, [key]: event.target.value } : current)}
                      />
                    )}
                  </label>
                ))}
              </div>
            </form>
          </CardContent>
        </Card>
      </section>
    );
  }

  return (
    <section className="grid gap-4">
      <VendorPageHeader
        title="Waybill invoice reader"
        description="Upload a Cuetrans waybill PDF, extract the standard fields with OCR, verify them, and save the raw billing record."
        actions={<><Button variant="outline" disabled={loading} onClick={() => setShowRevenue(true)}>Revenue verification</Button><Button onClick={() => inputRef.current?.click()} disabled={loading}><UploadCloud size={15} /> Read waybill PDF</Button></>}
      />
      <AutoDismissAlert notice={notice} onClose={() => setNotice(null)} />
      <input ref={inputRef} hidden type="file" accept="application/pdf" onChange={(event) => void handleFile(event.target.files?.[0])} />
      {progress && <div className="flex items-center gap-2 text-xs text-muted-foreground"><LoaderCircle className="animate-spin" size={14} /> {progress}</div>}
      {drafts.length > 0 && (
        <Card>
          <CardHeader><div className="text-sm font-semibold">Review extracted fields ({drafts.length} page(s))</div></CardHeader>
          <CardContent className="grid gap-5">
            {drafts.map((draft, pageIndex) => (
              <div key={`${draft.file_name}-${pageIndex}`} className="grid gap-3 rounded-md border p-3">
                <div className="text-sm font-semibold">Shipment page {pageIndex + 1} of {drafts.length}</div>
                <div className="text-xs text-muted-foreground">{draft.file_name}</div>
                <div className="grid gap-3 md:grid-cols-2">
                  {fieldLabels.map(([key, label]) => (
                    <label key={key} className="grid gap-1 text-sm">
                      <span className="font-medium text-muted-foreground">{label} *</span>
                      {key === "vendor_name" ? (
                        <VendorDropdown
                          value={String(draft[key] || "")}
                          vendors={vendors}
                          disabled={loading}
                          onChange={(next) => setDrafts((current) => current.map((item, index) => index === pageIndex ? { ...item, [key]: next } : item))}
                        />
                      ) : (
                        <Input
                          value={String(draft[key] || "")}
                          onChange={(event) => setDrafts((current) => current.map((item, index) => index === pageIndex ? { ...item, [key]: event.target.value } : item))}
                        />
                      )}
                    </label>
                  ))}
                </div>
              </div>
            ))}
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setDrafts([])}>Clear</Button>
              <Button onClick={() => void save()} disabled={loading}><FileText size={15} /> Save {drafts.length} waybill(s)</Button>
            </div>
          </CardContent>
        </Card>
      )}
      <div className="grid gap-4">
        <DataTable
          columns={[
            ...fieldLabels.map(([key, label]) => ({ accessorKey: key, header: label })),
            {
              id: "actions",
              header: "Actions",
              size: 96,
              cell: ({ row }: { row: { original: WaybillRequest } }) => (
                <div className="flex items-center justify-center gap-1">
                  <Button
                    size="icon"
                    variant="ghost"
                    title="Edit waybill"
                    aria-label="Edit waybill"
                    disabled={loading || saving}
                    onClick={() => { setNotice(null); setEditing({ ...row.original }); }}
                  >
                    <Edit2 size={14} />
                  </Button>
                  <Button
                    size="icon"
                    variant="ghost"
                    title="Delete waybill"
                    aria-label="Delete waybill"
                    disabled={loading || saving}
                    onClick={() => { setNotice(null); setDeleteTarget(row.original); }}
                  >
                    <Trash2 size={14} />
                  </Button>
                </div>
              ),
            },
          ]}
          data={rows}
          loading={loading}
          density="grid"
          height={420}
          minWidth={1080}
          emptyText="No waybills saved yet"
          enableExport
          exportFilename="waybill-invoices.csv"
        />
      </div>
      <Dialog
        open={Boolean(deleteTarget)}
        title="Delete waybill"
        description={deleteTarget ? `Delete waybill ${deleteTarget.waybill_load_number} (${deleteTarget.destination_name})?` : undefined}
        compact
        tone="danger"
        onClose={() => { if (!saving) setDeleteTarget(null); }}
        footer={
          <>
            <Button variant="outline" disabled={saving} onClick={() => setDeleteTarget(null)}>Cancel</Button>
            <Button variant="destructive" disabled={saving} onClick={() => void confirmDelete()}>{saving ? "Deleting..." : "Delete"}</Button>
          </>
        }
      >
        <p className="m-0 text-sm text-muted-foreground">This action cannot be undone. Any calculated revenue row for this waybill will also be removed.</p>
      </Dialog>
    </section>
  );
}
