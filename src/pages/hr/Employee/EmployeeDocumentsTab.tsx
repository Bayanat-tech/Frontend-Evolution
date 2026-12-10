// Employee Documents tab — upload / list / edit / delete employee documents (visa, civil id, PAN, Aadhaar ...)
//
//  • A document is saved the moment "Upload" / "Update" is pressed (not by the workspace Save button)
//  • Workspace Save on this tab: nothing to save -> moves on (back to list, as this is the last tab),
//    unless a file is selected or an edit is open, in which case it stays and asks to finish that first
import { forwardRef, useImperativeHandle, useRef, useState, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ExternalLink, FileUp, FolderOpen, Loader2, Pencil, Trash2, X } from "lucide-react";
import { Button } from "../../../components/ui/Button";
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

const labelCls = "mb-0.5 block text-[10.5px] font-semibold uppercase tracking-wide text-slate-600";
const inputCls =
  "h-8 w-full rounded border border-slate-300 bg-white px-2 text-xs text-slate-800 outline-none focus:border-[#00378C] disabled:bg-slate-100";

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

const expiryBadge = (doc: EmployeeDocument) => {
  if (!doc.expiryDate) return { text: "No expiry", cls: "border-slate-200 bg-slate-50 text-slate-600" };
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const exp = new Date(`${doc.expiryDate}T00:00:00`);
  const days = Math.round((exp.getTime() - today.getTime()) / 86400000);
  if (days < 0) return { text: `Expired ${Math.abs(days)}d ago`, cls: "border-red-200 bg-red-50 text-red-700" };
  if (days <= (doc.reminderDays || 30)) return { text: `Expires in ${days}d`, cls: "border-amber-200 bg-amber-50 text-amber-700" };
  return { text: "Valid", cls: "border-emerald-200 bg-emerald-50 text-emerald-700" };
};

const SectionTitle = ({ icon, title }: { icon: ReactNode; title: string }) => (
  <div className="flex items-center gap-2 border-b px-3 py-2">
    <span className="grid h-5 w-5 place-items-center rounded bg-[#00378C] text-white">{icon}</span>
    <h2 className="m-0 text-xs font-semibold text-slate-800">{title}</h2>
  </div>
);

const HrEmpDocumentsTab = forwardRef<TabHandle, Props>(function HrEmpDocumentsTab(
  { employeeId, employeeName, companyCode },
  ref,
) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement>(null);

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
    setFile(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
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
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const busy = saveMutation.isPending;

  return (
    <div className="grid gap-2">
      {/* Upload / edit card */}
      <div className="rounded-md border bg-card shadow-sm">
        <SectionTitle
          icon={<FileUp size={12} />}
          title={editing ? `Edit Document — ${typeLabel(editing.docType)}` : "Upload Document"}
        />

        <div className="grid gap-3 p-3 md:grid-cols-4">
          <div>
            <label className={labelCls}>
              Document Type <span className="text-red-500">*</span>
            </label>
            <select
              className={inputCls}
              value={form.docType}
              onChange={(e) => setField("docType", e.target.value)}
              disabled={!!editing || busy}
            >
              <option value="">Select...</option>
              {DOC_TYPES.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className={labelCls}>Document No.</label>
            <input
              className={inputCls}
              maxLength={50}
              value={form.docNo}
              onChange={(e) => setField("docNo", e.target.value)}
              disabled={busy}
            />
          </div>

          <div>
            <label className={labelCls}>Name on Document</label>
            <input
              className={inputCls}
              maxLength={100}
              value={form.docName}
              onChange={(e) => setField("docName", e.target.value)}
              disabled={busy}
            />
          </div>

          <div>
            <label className={labelCls}>Issue Place</label>
            <input
              className={inputCls}
              maxLength={50}
              value={form.issuePlace}
              onChange={(e) => setField("issuePlace", e.target.value)}
              disabled={busy}
            />
          </div>

          <div>
            <label className={labelCls}>Issue Date</label>
            <input
              type="date"
              className={inputCls}
              value={form.issueDate}
              onChange={(e) => setField("issueDate", e.target.value)}
              disabled={busy}
            />
          </div>

          <div>
            <label className={labelCls}>Expiry Date</label>
            <input
              type="date"
              className={inputCls}
              value={form.expiryDate}
              min={form.issueDate || undefined}
              onChange={(e) => setField("expiryDate", e.target.value)}
              disabled={busy}
            />
          </div>

          <div>
            <label className={labelCls}>Status</label>
            <select
              className={inputCls}
              value={form.docStatus}
              onChange={(e) => setField("docStatus", e.target.value)}
              disabled={busy}
            >
              {STATUSES.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-end pb-1.5">
            <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700">
              <input
                type="checkbox"
                className="h-3.5 w-3.5"
                checked={form.isPrimary}
                onChange={(e) => setField("isPrimary", e.target.checked)}
                disabled={busy}
              />
              Primary document of this type
            </label>
          </div>

          <div className="md:col-span-2">
            <label className={labelCls}>Remarks</label>
            <input
              className={inputCls}
              maxLength={500}
              value={form.remarks}
              onChange={(e) => setField("remarks", e.target.value)}
              disabled={busy}
            />
          </div>

          {/* File picker */}
          <div className="md:col-span-2">
            <label className={labelCls}>
              File {editing ? "(optional — choose to replace the current scan)" : <span className="text-red-500">*</span>}
            </label>
            <div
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
              className={`flex h-8 items-center gap-2 rounded border border-dashed px-2 text-xs ${
                dragOver ? "border-[#00378C] bg-blue-50" : "border-slate-300 bg-white"
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="application/pdf,image/png,image/jpeg"
                className="hidden"
                onChange={(e) => acceptFile(e.target.files?.[0])}
              />
              <button
                type="button"
                className="shrink-0 cursor-pointer rounded border border-slate-300 bg-slate-50 px-2 py-0.5 text-[11px] font-semibold text-slate-700 hover:bg-blue-50"
                onClick={() => fileInputRef.current?.click()}
                disabled={busy}
              >
                Browse
              </button>
              <span className="min-w-0 flex-1 truncate text-slate-600">
                {file
                  ? `${file.name} (${fmtSize(file.size)})`
                  : editing?.fileName
                    ? `Current: ${editing.fileName}`
                    : "PDF, PNG or JPEG up to 5 MB — or drop it here"}
              </span>
              {file && (
                <button
                  type="button"
                  className="shrink-0 cursor-pointer text-slate-500 hover:text-red-600"
                  title="Remove selected file"
                  onClick={() => {
                    setFile(null);
                    if (fileInputRef.current) fileInputRef.current.value = "";
                  }}
                >
                  <X size={13} />
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="flex justify-end gap-1.5 border-t px-3 py-2">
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

      {/* Documents list */}
      <div className="rounded-md border bg-card shadow-sm">
        <SectionTitle icon={<FolderOpen size={12} />} title={`Documents (${documents.length})`} />

        {isLoading ? (
          <div className="grid place-items-center gap-2 p-8 text-sm text-muted-foreground">
            <Loader2 size={18} className="animate-spin" /> Loading documents...
          </div>
        ) : isError ? (
          <div className="grid place-items-center gap-2 p-8 text-sm text-red-500">
            Failed to load documents.
            <Button type="button" size="sm" variant="outline" onClick={() => refetch()}>
              Retry
            </Button>
          </div>
        ) : documents.length === 0 ? (
          <div className="p-8 text-center text-xs text-muted-foreground">No documents uploaded for this employee yet.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 text-left text-[10.5px] font-semibold uppercase tracking-wide text-slate-600">
                  <th className="px-3 py-2">Type</th>
                  <th className="px-3 py-2">Document No.</th>
                  <th className="px-3 py-2">Name on Document</th>
                  <th className="px-3 py-2">Issue</th>
                  <th className="px-3 py-2">Expiry</th>
                  <th className="px-3 py-2">Validity</th>
                  <th className="px-3 py-2">File</th>
                  <th className="px-3 py-2 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {documents.map((doc) => {
                  const badge = expiryBadge(doc);
                  const confirming = confirmDeleteId === doc.documentId;
                  const deleting = deleteMutation.isPending && confirming;
                  return (
                    <tr key={doc.documentId} className="border-t align-middle hover:bg-slate-50/60">
                      <td className="px-3 py-2 font-medium text-slate-800">
                        {typeLabel(doc.docType)}
                        {doc.isPrimary && (
                          <span className="ml-1.5 rounded border border-blue-200 bg-blue-50 px-1.5 text-[10px] font-medium text-[#00378C]">
                            Primary
                          </span>
                        )}
                        {doc.docStatus !== "A" && (
                          <span className="ml-1.5 rounded border border-slate-200 bg-slate-50 px-1.5 text-[10px] font-medium text-slate-600">
                            {STATUSES.find((s) => s.value === doc.docStatus)?.label ?? doc.docStatus}
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-2">{doc.docNo || "—"}</td>
                      <td className="px-3 py-2">{doc.docName || "—"}</td>
                      <td className="px-3 py-2">{fmtDate(doc.issueDate)}</td>
                      <td className="px-3 py-2">{fmtDate(doc.expiryDate)}</td>
                      <td className="px-3 py-2">
                        <span className={`inline-flex rounded border px-2 text-[10.5px] font-medium leading-tight ${badge.cls}`}>
                          {badge.text}
                        </span>
                      </td>
                      <td className="max-w-[200px] px-3 py-2">
                        {doc.filePath ? (
                          <a
                            href={doc.filePath}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex max-w-full items-center gap-1 text-[#00378C] hover:underline"
                            title={doc.fileName}
                          >
                            <ExternalLink size={12} className="shrink-0" />
                            <span className="truncate">{doc.fileName || "View file"}</span>
                            {doc.fileSize > 0 && <span className="shrink-0 text-slate-400">({fmtSize(doc.fileSize)})</span>}
                          </a>
                        ) : (
                          "—"
                        )}
                      </td>
                      <td className="px-3 py-2">
                        <div className="flex items-center justify-end gap-1">
                          {confirming ? (
                            <>
                              <span className="text-[11px] text-red-600">Delete this document?</span>
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                onClick={() => deleteMutation.mutate(doc.documentId)}
                                disabled={deleting}
                              >
                                {deleting ? <Loader2 size={12} className="animate-spin" /> : "Yes"}
                              </Button>
                              <Button type="button" size="sm" variant="outline" onClick={() => setConfirmDeleteId(null)} disabled={deleting}>
                                No
                              </Button>
                            </>
                          ) : (
                            <>
                              <button
                                type="button"
                                title="Edit"
                                className="cursor-pointer rounded p-1.5 text-slate-600 hover:bg-blue-50 hover:text-[#00378C]"
                                onClick={() => startEdit(doc)}
                                disabled={busy}
                              >
                                <Pencil size={14} />
                              </button>
                              <button
                                type="button"
                                title="Delete"
                                className="cursor-pointer rounded p-1.5 text-slate-600 hover:bg-red-50 hover:text-red-600"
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
      </div>
    </div>
  );
});

export default HrEmpDocumentsTab;