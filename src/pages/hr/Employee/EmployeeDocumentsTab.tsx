// Employee Documents tab — upload / list / edit / delete employee documents (visa, civil id, PAN, Aadhaar ...)
//
//  • A document is saved the moment "Upload" / "Update" is pressed (not by the workspace Save button)
//  • Workspace Save on this tab: nothing to save -> moves on (back to list, as this is the last tab),
//    unless a file is selected or an edit is open, in which case it stays and asks to finish that first
import { forwardRef, useImperativeHandle, useMemo, useRef, useState, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ExternalLink, FileImage, FileText, FileUp, FolderOpen, Loader2, Pencil, Trash2, Upload, X,
} from "lucide-react";
import { Button } from "../../../components/ui/Button";
import { Input } from "../../../components/ui/Input";
import { Select } from "../../../components/ui/Select";
import { useToast } from "../../../components/ui/AlertToast";
import {
  apiErrorMessage,
  deleteEmployeeDocument,
  listEmployeeDocuments,
  saveEmployeeDocument,
  type EmployeeDocument,
  type EmployeeDocumentFields,
} from "./employeeDocuments";
import type { TabHandle } from "./Employee.workspace.shared";

type Props = {
  employeeId: string;
  employeeName?: string;
  companyCode: string;
};

const MAX_FILE_SIZE = 5 * 1024 * 1024;
const ALLOWED_MIME = ["application/pdf", "image/png", "image/jpeg"];

const DOC_TYPES = [
  { value: "VISA", label: "Visa" },
  { value: "CIVIL_ID", label: "Civil ID" },
  { value: "PAN", label: "PAN Card" },
  { value: "AADHAAR", label: "Aadhaar Card" },
  { value: "PASSPORT", label: "Passport" },
  { value: "LABOUR_CARD", label: "Labour Card" },
  { value: "DL", label: "Driving Licence" },
  { value: "INSURANCE", label: "Insurance Card" },
  { value: "OTHER", label: "Other" },
];
const typeLabel = (v: string) => DOC_TYPES.find((t) => t.value === v)?.label ?? v;

const STATUSES = [
  { value: "A", label: "Active" },
  { value: "E", label: "Expired" },
  { value: "C", label: "Cancelled" },
  { value: "R", label: "Renewed" },
];

/** Same control size as the Employee Master / Details forms. */
const CTL = "h-7 text-xs";

const emptyForm = (name?: string): EmployeeDocumentFields => ({
  docType: "",
  docNo: "",
  docName: name ?? "",
  issuePlace: "",
  issueDate: "",
  expiryDate: "",
  docStatus: "A",
  isPrimary: false,
  remarks: "",
});

// yyyy-mm-dd -> dd/mm/yyyy
const fmtDate = (v: string) => {
  if (!v) return "—";
  const [y, m, d] = v.split("-");
  return y && m && d ? `${d}/${m}/${y}` : v;
};

const fmtSize = (bytes: number) => {
  if (!bytes) return "";
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

type Validity = "none" | "valid" | "soon" | "expired";

const validityOf = (doc: EmployeeDocument): { tone: Validity; text: string } => {
  if (!doc.expiryDate) return { tone: "none", text: "No expiry" };
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const exp = new Date(`${doc.expiryDate}T00:00:00`);
  const days = Math.round((exp.getTime() - today.getTime()) / 86400000);
  if (days < 0) return { tone: "expired", text: `Expired ${Math.abs(days)}d ago` };
  if (days <= (doc.reminderDays || 30)) return { tone: "soon", text: days === 0 ? "Expires today" : `Expires in ${days}d` };
  return { tone: "valid", text: "Valid" };
};

const TONE_CLS: Record<Validity, { badge: string; dot: string }> = {
  none: { badge: "border-slate-200 bg-slate-50 text-slate-600", dot: "bg-slate-400" },
  valid: { badge: "border-emerald-200 bg-emerald-50 text-emerald-700", dot: "bg-emerald-500" },
  soon: { badge: "border-amber-200 bg-amber-50 text-amber-700", dot: "bg-amber-500" },
  expired: { badge: "border-red-200 bg-red-50 text-red-700", dot: "bg-red-500" },
};

const isPdf = (name?: string, mime?: string) => mime === "application/pdf" || /\.pdf$/i.test(name ?? "");

/** PDF = red sheet, image = blue picture. */
function FileBadge({ name, mime, size = "md" }: { name?: string; mime?: string; size?: "sm" | "md" }) {
  const pdf = isPdf(name, mime);
  const box = size === "sm" ? "h-7 w-7" : "h-9 w-9";
  const icon = size === "sm" ? 14 : 18;
  return (
    <span
      className={`grid ${box} shrink-0 place-items-center rounded-md border ${
        pdf ? "border-red-200 bg-red-50 text-red-600" : "border-sky-200 bg-sky-50 text-sky-600"
      }`}
    >
      {pdf ? <FileText size={icon} /> : <FileImage size={icon} />}
    </span>
  );
}

/* ─────────────── UI building blocks (same look as AddEmployeeHrForm) ─────────────── */

function Card({
  icon, title, action, className = "", children,
}: {
  icon: ReactNode;
  title: ReactNode;
  action?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={`overflow-hidden rounded-md border border-[#cbd5e1] bg-card ${className}`}>
      <div className="flex min-h-8 items-center gap-2 border-b border-[#cbd5e1] bg-slate-50 px-2.5 py-1">
        <span className="grid h-5 w-5 place-items-center rounded bg-[#00378C] text-white">{icon}</span>
        <span className="text-xs font-bold text-[#00378C]">{title}</span>
        {action && <div className="ml-auto flex flex-wrap items-center gap-1.5">{action}</div>}
      </div>
      {children}
    </div>
  );
}

function Field({
  label, required, className = "", children,
}: {
  label: string;
  required?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <label className={`flex min-w-0 flex-col gap-0.5 ${className}`}>
      <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-600">
        {label}
        {required && <span className="ml-1 text-destructive">*</span>}
      </span>
      {children}
    </label>
  );
}

function CountChip({ label, value, tone }: { label: string; value: number; tone?: Validity }) {
  const cls = tone ? TONE_CLS[tone].badge : "border-slate-200 bg-white text-slate-700";
  return (
    <span className={`inline-flex items-center gap-1.5 rounded border px-2 py-0.5 text-[10.5px] font-semibold ${cls}`}>
      {tone && <span className={`h-1.5 w-1.5 rounded-full ${TONE_CLS[tone].dot}`} />}
      {label}
      <span className="font-mono tabular-nums">{value}</span>
    </span>
  );
}

/* ================= TAB ================= */

const HrEmpDocumentsTab = forwardRef<TabHandle, Props>(function HrEmpDocumentsTab(
  { employeeId, employeeName, companyCode },
  ref,
) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const formCardRef = useRef<HTMLDivElement>(null);

  const [form, setForm] = useState<EmployeeDocumentFields>(() => emptyForm(employeeName));
  const [file, setFile] = useState<File | null>(null);
  const [editing, setEditing] = useState<EmployeeDocument | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const [dragOver, setDragOver] = useState(false);

  const queryKey = ["employee-documents", companyCode, employeeId];

  const { data: documents = [], isLoading, isError, refetch } = useQuery({
    queryKey,
    queryFn: () => listEmployeeDocuments(employeeId, companyCode),
    enabled: !!employeeId && !!companyCode,
  });

  const counts = useMemo(() => {
    const c = { valid: 0, soon: 0, expired: 0 };
    documents.forEach((d) => {
      const { tone } = validityOf(d);
      if (tone === "valid") c.valid += 1;
      else if (tone === "soon") c.soon += 1;
      else if (tone === "expired") c.expired += 1;
    });
    return c;
  }, [documents]);

  const resetForm = () => {
    setForm(emptyForm(employeeName));
    setFile(null);
    setEditing(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const saveMutation = useMutation({
    mutationFn: saveEmployeeDocument,
    onSuccess: async (_data, vars) => {
      toast.success(vars.documentId ? "Document updated." : "Document uploaded.");
      resetForm();
      await queryClient.invalidateQueries({ queryKey });
    },
    onError: (error) => toast.error(apiErrorMessage(error, "Unable to save the document. Please retry.")),
  });

  const deleteMutation = useMutation({
    mutationFn: (documentId: number) => deleteEmployeeDocument(documentId, companyCode),
    onSuccess: async (_d, documentId) => {
      toast.success("Document deleted.");
      setConfirmDeleteId(null);
      if (editing?.documentId === documentId) resetForm();
      await queryClient.invalidateQueries({ queryKey });
    },
    onError: (error) => toast.error(apiErrorMessage(error, "Unable to delete the document. Please retry.")),
  });

  // Workspace "Save" button: stay on this tab while something is half-finished
  useImperativeHandle(
    ref,
    () =>
      ({
        save: async () => {
          if (file || editing) {
            toast.warning(editing ? "Finish or cancel the document you are editing first." : "Upload or remove the selected file first.");
            return false;
          }
          return true;
        },
      }) as unknown as TabHandle,
    [file, editing, toast],
  );

  const setField = <K extends keyof EmployeeDocumentFields>(key: K, value: EmployeeDocumentFields[K]) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  const acceptFile = (picked: File | null | undefined) => {
    if (!picked) return;
    if (!ALLOWED_MIME.includes(picked.type)) {
      toast.warning("Select a PDF, PNG or JPEG document.");
      return;
    }
    if (picked.size > MAX_FILE_SIZE) {
      toast.warning("The file is larger than 5 MB.");
      return;
    }
    setFile(picked);
  };

  const clearFile = () => {
    setFile(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const validate = (): string | null => {
    if (!form.docType) return "Select the document type.";
    if (!editing && !file) return "Choose a file to upload.";
    const no = form.docNo.trim();
    if (form.docType === "PAN" && no && !/^[A-Za-z]{5}[0-9]{4}[A-Za-z]$/.test(no)) return "PAN must look like ABCDE1234F.";
    if (form.docType === "AADHAAR" && no && !/^\d{12}$/.test(no.replace(/\s/g, ""))) return "Aadhaar number must be 12 digits.";
    if (form.issueDate && form.expiryDate && form.expiryDate < form.issueDate) return "Expiry date cannot be before the issue date.";
    return null;
  };

  const submit = () => {
    const error = validate();
    if (error) {
      toast.warning(error);
      return;
    }
    saveMutation.mutate({
      documentId: editing?.documentId,
      employeeId,
      companyCode,
      fields: { ...form, docNo: form.docType === "AADHAAR" ? form.docNo.replace(/\s/g, "") : form.docNo.trim(), docName: form.docName.trim() },
      file,
    });
  };

  const startEdit = (doc: EmployeeDocument) => {
    setEditing(doc);
    clearFile();
    setForm({
      docType: doc.docType,
      docNo: doc.docNo,
      docName: doc.docName,
      issuePlace: doc.issuePlace,
      issueDate: doc.issueDate,
      expiryDate: doc.expiryDate,
      docStatus: doc.docStatus,
      isPrimary: doc.isPrimary,
      remarks: doc.remarks,
    });
    formCardRef.current?.scrollIntoView({ block: "start", behavior: "smooth" });
  };

  const busy = saveMutation.isPending;

  return (
    <div style={{ zoom: 0.8 }} className="freight-workspace-ui freight-dense-form freight-ui-standard grid items-start gap-1.5">
      {/* ══════════ Upload / edit ══════════ */}
      <div ref={formCardRef}>
        <Card
          icon={editing ? <Pencil size={11} /> : <FileUp size={11} />}
          title={editing ? `Edit Document — ${typeLabel(editing.docType)}` : "Upload Document"}
          action={
            editing && (
              <span className="rounded border border-amber-200 bg-amber-50 px-2 py-0 text-[10.5px] font-medium text-amber-700">
                Editing {editing.docNo || typeLabel(editing.docType)}
              </span>
            )
          }
        >
          <div className="grid gap-3 p-2.5 lg:grid-cols-[minmax(0,1fr)_300px]">
            {/* Fields */}
            <div className="grid content-start gap-x-3 gap-y-2 sm:grid-cols-2 xl:grid-cols-4">
              <Field label="Document Type" required>
                <Select
                  className={CTL}
                  value={form.docType}
                  onChange={(e) => setField("docType", e.target.value)}
                  disabled={!!editing || busy}
                >
                  <option value="">Select type...</option>
                  {DOC_TYPES.map((t) => (
                    <option key={t.value} value={t.value}>{t.label}</option>
                  ))}
                </Select>
              </Field>

              <Field label="Document No.">
                <Input
                  className={`${CTL} font-mono`}
                  maxLength={50}
                  placeholder={form.docType === "PAN" ? "ABCDE1234F" : form.docType === "AADHAAR" ? "1234 5678 9012" : ""}
                  value={form.docNo}
                  onChange={(e) => setField("docNo", e.target.value)}
                  disabled={busy}
                />
              </Field>

              <Field label="Name on Document">
                <Input
                  className={CTL}
                  maxLength={100}
                  value={form.docName}
                  onChange={(e) => setField("docName", e.target.value)}
                  disabled={busy}
                />
              </Field>

              <Field label="Issue Place">
                <Input
                  className={CTL}
                  maxLength={50}
                  value={form.issuePlace}
                  onChange={(e) => setField("issuePlace", e.target.value)}
                  disabled={busy}
                />
              </Field>

              <Field label="Issue Date">
                <Input
                  type="date"
                  className={CTL}
                  value={form.issueDate}
                  onChange={(e) => setField("issueDate", e.target.value)}
                  disabled={busy}
                />
              </Field>

              <Field label="Expiry Date">
                <Input
                  type="date"
                  className={CTL}
                  value={form.expiryDate}
                  min={form.issueDate || undefined}
                  onChange={(e) => setField("expiryDate", e.target.value)}
                  disabled={busy}
                />
              </Field>

              <Field label="Status">
                <Select
                  className={CTL}
                  value={form.docStatus}
                  onChange={(e) => setField("docStatus", e.target.value)}
                  disabled={busy}
                >
                  {STATUSES.map((s) => (
                    <option key={s.value} value={s.value}>{s.label}</option>
                  ))}
                </Select>
              </Field>

              <Field label="Primary">
                <span
                  className={`flex h-7 items-center gap-2 rounded-md border px-2 text-xs transition-colors ${
                    form.isPrimary ? "border-[#00378C]/40 bg-blue-50 text-[#00378C]" : "border-slate-300 bg-white text-slate-600"
                  }`}
                >
                  <input
                    type="checkbox"
                    className="h-3.5 w-3.5 cursor-pointer accent-[#00378C]"
                    checked={form.isPrimary}
                    onChange={(e) => setField("isPrimary", e.target.checked)}
                    disabled={busy}
                  />
                  Primary document of this type
                </span>
              </Field>

              <Field label="Remarks" className="sm:col-span-2 xl:col-span-4">
                <Input
                  className={CTL}
                  maxLength={500}
                  placeholder="Optional note"
                  value={form.remarks}
                  onChange={(e) => setField("remarks", e.target.value)}
                  disabled={busy}
                />
              </Field>
            </div>

            {/* Drop zone */}
            <div className="flex min-w-0 flex-col gap-0.5">
              <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-600">
                File
                {editing ? (
                  <span className="ml-1 font-normal normal-case tracking-normal text-slate-400">(optional — replaces the current scan)</span>
                ) : (
                  <span className="ml-1 text-destructive">*</span>
                )}
              </span>

              <input
                ref={fileInputRef}
                type="file"
                accept="application/pdf,image/png,image/jpeg"
                className="hidden"
                onChange={(e) => acceptFile(e.target.files?.[0])}
              />

              {file ? (
                <div className="flex flex-1 items-center gap-2.5 rounded-md border border-[#00378C]/30 bg-blue-50/60 p-2.5">
                  <FileBadge name={file.name} mime={file.type} />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-xs font-semibold text-slate-800" title={file.name}>{file.name}</div>
                    <div className="text-[10.5px] text-slate-500">{fmtSize(file.size)} · ready to {editing ? "replace" : "upload"}</div>
                  </div>
                  <button
                    type="button"
                    title="Remove selected file"
                    className="grid h-6 w-6 shrink-0 cursor-pointer place-items-center rounded text-slate-500 hover:bg-red-50 hover:text-red-600"
                    onClick={clearFile}
                    disabled={busy}
                  >
                    <X size={14} />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => fileInputRef.current?.click()}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragOver(true);
                  }}
                  onDragLeave={() => setDragOver(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDragOver(false);
                    acceptFile(e.dataTransfer.files?.[0]);
                  }}
                  className={`flex min-h-[96px] flex-1 cursor-pointer flex-col items-center justify-center gap-1 rounded-md border-2 border-dashed px-3 py-3 text-center transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${
                    dragOver
                      ? "border-[#00378C] bg-blue-50"
                      : "border-slate-300 bg-slate-50/60 hover:border-[#00378C]/60 hover:bg-blue-50/40"
                  }`}
                >
                  <span className="grid h-8 w-8 place-items-center rounded-full bg-[#00378C]/10 text-[#00378C]">
                    <Upload size={16} />
                  </span>
                  <span className="text-xs font-semibold text-slate-700">
                    {dragOver ? "Drop to attach" : (
                      <>
                        Drop file here or <span className="text-[#00378C] underline underline-offset-2">browse</span>
                      </>
                    )}
                  </span>
                  <span className="text-[10.5px] text-slate-500">PDF, PNG or JPEG · max 5 MB</span>
                  {editing?.fileName && (
                    <span className="mt-0.5 max-w-full truncate text-[10.5px] text-slate-500" title={editing.fileName}>
                      Current: <span className="font-medium text-slate-700">{editing.fileName}</span>
                    </span>
                  )}
                </button>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#cbd5e1] bg-slate-50/60 px-2.5 py-1.5">
            <span className="text-[10.5px] text-slate-500">
              Documents are saved as soon as you {editing ? "update" : "upload"} them. The header Save only moves on.
            </span>
            <div className="flex items-center gap-1.5">
              {(editing || file) && (
                <Button type="button" size="sm" variant="outline" onClick={resetForm} disabled={busy}>
                  <X size={14} /> {editing ? "Cancel Edit" : "Clear"}
                </Button>
              )}
              <Button type="button" size="sm" onClick={submit} disabled={busy}>
                {busy ? <Loader2 size={14} className="animate-spin" /> : <FileUp size={14} />}{" "}
                {busy ? "Saving" : editing ? "Update Document" : "Upload Document"}
              </Button>
            </div>
          </div>
        </Card>
      </div>

      {/* ══════════ Documents list ══════════ */}
      <Card
        icon={<FolderOpen size={11} />}
        title={`Documents (${documents.length})`}
        action={
          documents.length > 0 && (
            <>
              <CountChip label="Valid" value={counts.valid} tone="valid" />
              <CountChip label="Expiring" value={counts.soon} tone="soon" />
              <CountChip label="Expired" value={counts.expired} tone="expired" />
            </>
          )
        }
      >
        {isLoading ? (
          <div className="flex items-center justify-center gap-2 p-8 text-xs text-muted-foreground">
            <Loader2 size={16} className="animate-spin" /> Loading documents...
          </div>
        ) : isError ? (
          <div className="grid place-items-center gap-2 p-8 text-xs text-red-600">
            Failed to load documents.
            <Button type="button" size="sm" variant="outline" onClick={() => refetch()}>
              Retry
            </Button>
          </div>
        ) : documents.length === 0 ? (
          <div className="grid place-items-center gap-1.5 px-4 py-8 text-center">
            <span className="grid h-10 w-10 place-items-center rounded-full bg-slate-100 text-slate-400">
              <FolderOpen size={20} />
            </span>
            <span className="text-xs font-semibold text-slate-700">No documents yet</span>
            <span className="text-[11px] text-slate-500">
              Upload a visa, civil ID, passport or any other document using the form above.
            </span>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#cbd5e1] bg-slate-50/70 text-left text-[10px] font-semibold uppercase tracking-wide text-slate-600">
                  <th className="px-2.5 py-1.5">Document</th>
                  <th className="px-2.5 py-1.5">Document No.</th>
                  <th className="px-2.5 py-1.5">Name on Document</th>
                  <th className="px-2.5 py-1.5">Issued</th>
                  <th className="px-2.5 py-1.5">Expiry</th>
                  <th className="px-2.5 py-1.5">Validity</th>
                  <th className="px-2.5 py-1.5">File</th>
                  <th className="px-2.5 py-1.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {documents.map((doc) => {
                  const validity = validityOf(doc);
                  const tone = TONE_CLS[validity.tone];
                  const confirming = confirmDeleteId === doc.documentId;
                  const deleting = deleteMutation.isPending && confirming;
                  const isEditingRow = editing?.documentId === doc.documentId;
                  return (
                    <tr
                      key={doc.documentId}
                      className={`border-b border-slate-100 align-middle transition-colors last:border-b-0 ${
                        isEditingRow ? "bg-amber-50/60" : confirming ? "bg-red-50/50" : "hover:bg-slate-50/70"
                      }`}
                    >
                      <td className="px-2.5 py-1.5">
                        <div className="flex items-center gap-2">
                          <FileBadge name={doc.fileName} size="sm" />
                          <div className="min-w-0">
                            <div className="font-semibold text-slate-800">{typeLabel(doc.docType)}</div>
                            <div className="flex flex-wrap gap-1">
                              {doc.isPrimary && (
                                <span className="rounded border border-blue-200 bg-blue-50 px-1.5 text-[9.5px] font-semibold text-[#00378C]">
                                  Primary
                                </span>
                              )}
                              {doc.docStatus !== "A" && (
                                <span className="rounded border border-slate-200 bg-slate-50 px-1.5 text-[9.5px] font-medium text-slate-600">
                                  {STATUSES.find((s) => s.value === doc.docStatus)?.label ?? doc.docStatus}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-2.5 py-1.5 font-mono text-slate-800">{doc.docNo || "—"}</td>
                      <td className="px-2.5 py-1.5 text-slate-700">{doc.docName || "—"}</td>
                      <td className="px-2.5 py-1.5 tabular-nums text-slate-700">
                        {fmtDate(doc.issueDate)}
                        {doc.issuePlace && <div className="text-[10px] text-slate-500">{doc.issuePlace}</div>}
                      </td>
                      <td className="px-2.5 py-1.5 tabular-nums text-slate-700">{fmtDate(doc.expiryDate)}</td>
                      <td className="px-2.5 py-1.5">
                        <span className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[10.5px] font-medium leading-tight ${tone.badge}`}>
                          <span className={`h-1.5 w-1.5 rounded-full ${tone.dot}`} />
                          {validity.text}
                        </span>
                      </td>
                      <td className="max-w-[220px] px-2.5 py-1.5">
                        {doc.filePath ? (
                          <a
                            href={doc.filePath}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex max-w-full items-center gap-1 rounded px-1 py-0.5 text-[#00378C] hover:bg-blue-50 hover:underline"
                            title={doc.fileName}
                          >
                            <ExternalLink size={12} className="shrink-0" />
                            <span className="truncate">{doc.fileName || "View file"}</span>
                            {doc.fileSize > 0 && <span className="shrink-0 text-slate-400">({fmtSize(doc.fileSize)})</span>}
                          </a>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                      <td className="px-2.5 py-1.5">
                        <div className="flex items-center justify-end gap-1">
                          {confirming ? (
                            <>
                              <span className="mr-1 text-[11px] font-medium text-red-600">Delete?</span>
                              <button
                                type="button"
                                className="inline-flex h-6 cursor-pointer items-center rounded bg-red-600 px-2 text-[11px] font-semibold text-white hover:bg-red-700 disabled:opacity-60"
                                onClick={() => deleteMutation.mutate(doc.documentId)}
                                disabled={deleting}
                              >
                                {deleting ? <Loader2 size={12} className="animate-spin" /> : "Yes"}
                              </button>
                              <button
                                type="button"
                                className="inline-flex h-6 cursor-pointer items-center rounded border border-slate-300 bg-white px-2 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                                onClick={() => setConfirmDeleteId(null)}
                                disabled={deleting}
                              >
                                No
                              </button>
                            </>
                          ) : (
                            <>
                              <button
                                type="button"
                                title="Edit"
                                className="grid h-7 w-7 cursor-pointer place-items-center rounded text-slate-500 hover:bg-blue-50 hover:text-[#00378C] disabled:cursor-not-allowed disabled:opacity-40"
                                onClick={() => startEdit(doc)}
                                disabled={busy}
                              >
                                <Pencil size={14} />
                              </button>
                              <button
                                type="button"
                                title="Delete"
                                className="grid h-7 w-7 cursor-pointer place-items-center rounded text-slate-500 hover:bg-red-50 hover:text-red-600 disabled:cursor-not-allowed disabled:opacity-40"
                                onClick={() => setConfirmDeleteId(doc.documentId)}
                                disabled={busy}
                              >
                                <Trash2 size={14} />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
});

export default HrEmpDocumentsTab;