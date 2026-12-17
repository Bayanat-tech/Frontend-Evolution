import { FreightDatePicker, FreightDateTimePicker } from "../../components/freight/FreightDatePicker";
import { type ReactNode, useCallback, useEffect, useMemo, useState } from "react";
import { ArrowLeft, Bell, CheckSquare, FileText, Info, List, Paperclip, Plus, RefreshCw, Save, Scissors, Search, Trash2, WalletCards } from "lucide-react";
import { api } from "../../api/client";
import type { LookupRow } from "../../api/lookups";
import { Button } from "../../components/ui/Button";
import { Input } from "../../components/ui/Input";
import { LookupField } from "../../components/ui/LookupField";
import { useToast } from "../../components/ui/AlertToast";
import { useAuth } from "../../state/AuthContext";
import type { FreightWorkspaceTarget } from "./FreightWorkspacePage";
import { FreightAttachmentDialog } from "./FreightAttachmentDialog";
import { FreightPdfSplitDialog } from "../../components/freight/FreightPdfSplitDialog";

type FollowupKind = "documents" | "instructions" | "alerts" | "deposits";
type Notice = { type: "success" | "error"; text: string } | null;

const meta = {
  documents: { title: "Documents", icon: FileText, endpoint: "job-documents", summary: "mandatory collected" },
  instructions: { title: "Instructions", icon: Info, endpoint: "job-instructions", summary: "instructions closed" },
  alerts: { title: "Alerts", icon: Bell, endpoint: "job-alerts", summary: "alerts completed" },
  deposits: { title: "Deposits", icon: WalletCards, endpoint: "job-deposits", summary: "deposit value" },
};

const modeMap = { air: "A", sea: "S", land: "R" };
const directionMap = { import: "IMP", export: "EXP", reexport: "IRE" };

export function FreightJobFollowupTab({
  target,
  kind,
  initialJob = null,
  readOnly = false,
  onEmbeddedActionsChange,
  onEmbeddedList,
}: {
  target?: FreightWorkspaceTarget;
  kind: FollowupKind;
  initialJob?: LookupRow | null;
  readOnly?: boolean;
  onEmbeddedActionsChange?: (actions: ReactNode | null) => void;
  onEmbeddedList?: () => void;
}) {
  const cfg = meta[kind];
  const Icon = cfg.icon;
  const { toast } = useToast();
  const [job, setJob] = useState<LookupRow | null>(null);
  const [rows, setRows] = useState<LookupRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<Notice>(null);
  const [docAttachmentRow, setDocAttachmentRow] = useState<LookupRow | null>(null);
  const [splitPdfOpen, setSplitPdfOpen] = useState(false);
  const { user } = useAuth();
  const userRecord = (user || {}) as Record<string, unknown>;
  const companyCode = String(userRecord.company_code || userRecord.COMPANY_CODE || "BSG");
  const userId = String(userRecord.user_id || userRecord.USER_ID || userRecord.loginid || userRecord.LOGINID || "Admin");
  const modeKey = (target?.mode || "air") as keyof typeof modeMap;
  const directionKey = (target?.direction || "import") as keyof typeof directionMap;
  const mode = modeMap[modeKey];
  const jobType = directionMap[directionKey];
  const stats = useMemo(() => getStats(kind, rows), [kind, rows]);
  const embeddedInWorkspace = Boolean(onEmbeddedActionsChange);

  const notify = useCallback((next: Exclude<Notice, null>) => {
    setNotice(next);
    if (next.type === "success") toast.success(next.text);
    else toast.error(next.text);
  }, [toast]);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), 4500);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const loadRows = useCallback(async (selected = job) => {
    if (!selected) return;
    setLoading(true);
    setNotice(null);
    try {
      const payload = jobPayload(companyCode, selected);
      const response = await api.post<{ success?: boolean; data?: LookupRow[] }>(`/api/freight/${cfg.endpoint}/list`, payload);
      setRows((response.data.data || []).map((row) => kind === "alerts" ? normalizeAlertRow(row) : normalizeLookupRow(row)));
    } catch (error: any) {
      setRows([]);
      notify({ type: "error", text: error?.response?.data?.details || error?.response?.data?.message || `Unable to load ${cfg.title}.` });
    } finally {
      setLoading(false);
    }
  }, [cfg.endpoint, cfg.title, companyCode, job, notify]);

  useEffect(() => {
    setJob(null);
    setRows([]);
  }, [jobType, mode]);

  useEffect(() => {
    if (!initialJob) return;
    const selected = normalizeLookupRow(initialJob);
    setJob(selected);
    void loadRows(selected);
  }, [initialJob]);

  async function initRows() {
    if (!job) return;
    if (readOnly) {
      notify({ type: "error", text: "Invoiced or completed job is locked. Follow-up rows are view only." });
      return;
    }
    setSaving(true);
    try {
      await api.post(`/api/freight/${cfg.endpoint}/init`, { ...jobPayload(companyCode, job), user_id: userId, op_type: jobType === "EXP" ? "EXP" : "IMP", op_mode: mode });
      await loadRows(job);
      notify({ type: "success", text: `${cfg.title} initialized from freight masters.` });
    } catch (error: any) {
      notify({ type: "error", text: error?.response?.data?.details || error?.response?.data?.message || `Unable to initialize ${cfg.title}.` });
    } finally {
      setSaving(false);
    }
  }

  async function saveRows() {
    if (!job) return;
    if (readOnly) {
      notify({ type: "error", text: "Invoiced or completed job is locked. Follow-up rows are view only." });
      return;
    }
    const identity = jobPayload(companyCode, job);
    if (!identity.prin_code || !identity.job_no) {
      notify({ type: "error", text: "The selected job is missing its principal code or job number. Refresh the job and try again." });
      return;
    }
    if (kind === "instructions" && rows.some((row) => !text(row, "op_code"))) {
      notify({ type: "error", text: "Select an instruction from the master list for every row before saving." });
      return;
    }
    setSaving(true);
    try {
      const bodyKey = kind === "documents" ? "docs" : "lines";
      await api.post(`/api/freight/${cfg.endpoint}/save`, {
        ...identity,
        user_id: userId,
        op_type: jobType === "EXP" ? "EXP" : "IMP",
        op_mode: mode,
        [bodyKey]: rows,
      });
      await loadRows(job);
      notify({ type: "success", text: `${cfg.title} saved and reloaded.` });
    } catch (error: any) {
      notify({ type: "error", text: error?.response?.data?.details || error?.response?.data?.message || `Unable to save ${cfg.title}.` });
    } finally {
      setSaving(false);
    }
  }

  async function deleteRow(row: LookupRow) {
    if (readOnly) {
      notify({ type: "error", text: "Invoiced or completed job is locked. Follow-up rows are view only." });
      return;
    }

    const docNr = text(row, "doc_nr");
    const opCode = text(row, "op_code");
    const srNo = text(row, "sr_no");
    const identifier = kind === "documents" ? docNr : kind === "deposits" ? srNo : opCode;

    // Optimistically remove from UI state immediately
    const previousRows = rows;
    setRows((current) => current.filter((item) => item !== row));

    // If it is a new locally-added row that was never saved to DB, we're done
    if (!identifier) {
      notify({ type: "success", text: "Line removed." });
      return;
    }

    const prinCode = text(row, "prin_code") || text(job || undefined, "prin_code");
    const jobNo = text(row, "job_no") || text(job || undefined, "job_no");
    const compCode = text(row, "company_code") || companyCode;

    if (!jobNo || !prinCode) {
      notify({ type: "success", text: "Line removed." });
      return;
    }

    const key = kind === "documents" ? { doc_nr: docNr } : kind === "deposits" ? { sr_no: srNo } : { op_code: opCode };
    setSaving(true);
    try {
      await api.post(`/api/freight/${cfg.endpoint}/delete`, {
        company_code: compCode,
        prin_code: prinCode,
        job_no: jobNo,
        ...key,
      });
      notify({ type: "success", text: "Line deleted successfully." });
    } catch (error: any) {
      // Restore row on failure
      setRows(previousRows);
      notify({ type: "error", text: error?.response?.data?.details || error?.response?.data?.message || "Unable to delete line." });
    } finally {
      setSaving(false);
    }
  }

  useEffect(() => {
    if (!onEmbeddedActionsChange) return;
    onEmbeddedActionsChange(
      <div className="freight-job-inline-actions freight-job-inline-actions-header freight-job-commandbar flex flex-wrap items-center gap-1.5">
        {notice && <span className={`rounded-md border px-2 py-1 text-xs font-semibold ${notice.type === "success" ? "border-emerald-200 bg-emerald-50 text-emerald-700" : "border-red-200 bg-red-50 text-red-700"}`}>{notice.text}</span>}
        {!onEmbeddedList && (<Button type="button" size="sm" variant="outline" onClick={onEmbeddedList} aria-label="Back to list" title="Back to list"><ArrowLeft size={14} /></Button>)}
        <Button type="button" size="sm" variant="outline" onClick={() => void loadRows()} disabled={!job || loading}>
          <RefreshCw size={14} /> Refresh
        </Button>
        {kind === "documents" && (
          <Button type="button" size="sm" variant="outline" onClick={() => setSplitPdfOpen(true)} disabled={!job || readOnly}>
            <Scissors size={14} /> Split PDF
          </Button>
        )}
        {kind !== "deposits" && (
          <Button type="button" size="sm" variant="outline" onClick={() => void initRows()} disabled={!job || saving || readOnly}>
            <Search size={14} /> Init from Master
          </Button>
        )}
        <Button type="button" size="sm" onClick={() => void saveRows()} disabled={!job || saving || readOnly}>
          <Save size={14} /> Save
        </Button>
      </div>
    );
    return () => onEmbeddedActionsChange(null);
  }, [job, kind, loading, notice, onEmbeddedActionsChange, onEmbeddedList, readOnly, rows, saving, loadRows]);

  return (
    <section className="freight-ui-standard grid gap-2 freight-job-ops-screen">
      {!embeddedInWorkspace && (
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl border border-border bg-card text-xs shadow-xs">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold text-muted-foreground">Active Job:</span>
            <strong className="text-primary font-bold">{text(job || undefined, "job_no") || "No Job Selected"}</strong>
            <span className="text-slate-300">•</span>
            <span className="font-semibold text-muted-foreground">Principal:</span>
            <strong className="text-foreground font-semibold">{text(job || undefined, "prin_name") || text(job || undefined, "prin_code") || "-"}</strong>
            {text(job || undefined, "doc_ref") && (
              <>
                <span className="text-slate-300">•</span>
                <span className="font-semibold text-muted-foreground">Ref:</span>
                <strong className="text-foreground">{text(job || undefined, "doc_ref")}</strong>
              </>
            )}
          </div>
          <div className="flex items-center gap-2">
            <span className="text-muted-foreground">{cfg.summary}:</span>
            <strong className="font-bold text-primary">{stats}</strong>
          </div>
        </div>
      )}

      {!embeddedInWorkspace && <div className="freight-form-header">
        <div className="flex flex-wrap items-center justify-between gap-2 w-full">
          <div className="flex items-center gap-2">
            <span className="grid h-9 w-9 place-items-center rounded-md bg-primary/10 text-primary"><Icon size={18} /></span>
            <div><p className="eyebrow mb-0.5">Job Follow-up</p><h2 className="m-0 text-lg font-semibold">{cfg.title}</h2><p className="m-0 text-xs text-muted-foreground">Select a freight job and maintain operational follow-up rows.</p></div>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {notice && <span className={`rounded-md border px-2 py-1 text-xs font-semibold ${notice.type === "success" ? "border-emerald-200 bg-emerald-50 text-emerald-700" : "border-red-200 bg-red-50 text-red-700"}`}>{notice.text}</span>}
            <Button type="button" size="sm" variant="outline" onClick={() => void loadRows()} disabled={!job || loading}><RefreshCw size={14} />Refresh</Button>
            {kind !== "deposits" && <Button type="button" size="sm" variant="outline" onClick={() => void initRows()} disabled={!job || saving || readOnly}><Search size={14} />Init</Button>}
            <Button type="button" size="sm" onClick={() => void saveRows()} disabled={!job || saving || readOnly}><Save size={14} />Save</Button>
          </div>
        </div>
      </div>}

      {!embeddedInWorkspace && <div className="grid gap-2 lg:grid-cols-[minmax(360px,520px)_1fr_1fr]">
        <div className="freight-job-metric-card freight-job-selector-card">
          {initialJob ? (
            <>
              <div>Selected Freight Job</div>
              <strong>{`${text(job || undefined, "job_no") || "-"} / ${text(job || undefined, "prin_name") || text(job || undefined, "prin_code") || "-"}`}</strong>
            </>
          ) : (
            <label className="grid gap-1 text-[10px] font-semibold uppercase text-muted-foreground">Freight Job
              <LookupField
                value={text(job || undefined, "job_no")}
                compact
                valueField="JOB_NO"
                displayFields={["JOB_NO", "PRIN_CODE", "PRIN_NAME"]}
                columns={[{ field: "JOB_NO", header: "Job" }, { field: "JOB_DATE", header: "Date" }, { field: "PRIN_CODE", header: "Principal" }, { field: "PRIN_NAME", header: "Name" }]}
                loadOptions={() => loadJobs(companyCode, mode, jobType)}
                onChange={(_, row) => {
                  const selected = normalizeLookupRow(row || {});
                  setJob(selected);
                  void loadRows(selected);
                }}
              />
            </label>
          )}
        </div>
        <Metric label="Job" value={text(job || undefined, "job_no") || "-"} />
        <Metric label={cfg.summary} value={stats} />
      </div>}
      {kind === "documents" && <DocumentsGrid rows={rows} setRows={setRows} deleteRow={deleteRow} onAttach={setDocAttachmentRow} onInit={initRows} saving={saving} readOnly={readOnly} userId={userId} />}
      {kind === "instructions" && <InstructionGrid rows={rows} setRows={setRows} deleteRow={deleteRow} onInit={initRows} saving={saving} readOnly={readOnly} companyCode={companyCode} opType={jobType} opMode={mode} />}
      {kind === "alerts" && <AlertGrid rows={rows} setRows={setRows} deleteRow={deleteRow} onInit={initRows} saving={saving} readOnly={readOnly} companyCode={companyCode} opType={jobType} opMode={mode} />}
      {kind === "deposits" && <DepositGrid rows={rows} setRows={setRows} deleteRow={deleteRow} onInit={initRows} saving={saving} readOnly={readOnly} />}

      <FreightAttachmentDialog
        open={Boolean(docAttachmentRow)}
        onClose={() => setDocAttachmentRow(null)}
        title="Document Attachments"
        companyCode={companyCode}
        prinCode={text(job || undefined, "prin_code")}
        jobNo={text(job || undefined, "job_no")}
        docNr={text(docAttachmentRow || undefined, "doc_nr")}
        context="DOC"
        loginId={userId}
        readOnly={!job || !docAttachmentRow || readOnly}
      />

      {kind === "documents" && (
        <FreightPdfSplitDialog
          open={splitPdfOpen}
          onClose={() => setSplitPdfOpen(false)}
          companyCode={companyCode}
          prinCode={text(job || undefined, "prin_code")}
          jobNo={text(job || undefined, "job_no")}
          userId={userId}
          jobDocs={rows.map((r) => ({
            DOC_NR: text(r, "doc_nr"),
            DOCUMENT_TYPE: text(r, "doc_desc") || text(r, "document_type") || text(r, "doc_nr"),
            COLLECTED: text(r, "collected"),
            DOC_PATH: text(r, "doc_path") || null,
          }))}
          onSplitSuccess={() => {
            void loadRows();
          }}
        />
      )}
    </section>
  );
}

const columnStyles: Record<string, { width: string; align?: "center" | "right" | "left"; isFlexible?: boolean }> = {
  "#": { width: "42px", align: "center" },
  doc_nr: { width: "90px", align: "center" },
  doc_desc: { width: "240px", align: "left" },
  sr_no: { width: "80px", align: "center" },
  op_code: { width: "130px", align: "left" },
  op_desc: { width: "230px", align: "left" },
  op_assigned: { width: "160px", align: "left" },
  op_date: { width: "135px", align: "center" },
  op_remarks: { width: "260px", align: "left", isFlexible: true },
  end_date: { width: "135px", align: "center" },
  end_remarks: { width: "260px", align: "left", isFlexible: true },
  op_yesno: { width: "90px", align: "center" },
  remarks: { width: "300px", align: "left", isFlexible: true },
  mandatory: { width: "85px", align: "center" },
  collected: { width: "85px", align: "center" },
  doc_received_dt: { width: "135px", align: "center" },
  doc_received_by: { width: "140px", align: "left" },
  document_type: { width: "130px", align: "left" },
  deposit_type: { width: "130px", align: "left" },
  amount: { width: "110px", align: "right" },
  currency: { width: "80px", align: "center" },
  deposit_date: { width: "135px", align: "center" },
  deposit_expiry_date: { width: "135px", align: "center" },
  status: { width: "90px", align: "center" },
  be_no: { width: "120px", align: "left" },
  claim_ref_no: { width: "120px", align: "left" },
  deposit_remarks: { width: "240px", align: "left", isFlexible: true },
};

function DocumentsGrid({ rows, setRows, deleteRow, onAttach, onInit, saving, readOnly, userId }: GridProps & { onAttach: (row: LookupRow) => void; onInit?: () => void; saving?: boolean; userId?: string }) {
  return (
    <EditableGrid
      title="Job Document Checklist"
      icon={FileText}
      columns={["doc_nr", "doc_desc", "mandatory", "collected", "doc_received_dt", "doc_received_by", "document_type", "remarks"]}
      rows={rows}
      setRows={setRows}
      deleteRow={deleteRow}
      onAttach={onAttach}
      onInit={onInit}
      saving={saving}
      readOnly={readOnly}
      addFactory={() => ({
        DOC_NR: String(rows.length + 1),
        DOC_DESC: "",
        MANDATORY: "N",
        COLLECTED: "N",
        DOC_RECEIVED_DT: "",
        DOC_RECEIVED_BY: userId || "",
        DOCUMENT_TYPE: "",
        REMARKS: "",
      })}
    />
  );
}

function InstructionGrid({ rows, setRows, deleteRow, onInit, saving, readOnly, companyCode, opType, opMode }: GridProps & { onInit?: () => void; saving?: boolean; companyCode: string; opType: string; opMode: string }) {
  return (
    <EditableGrid
      title="Job Instructions & Follow-up"
      icon={Info}
      columns={["op_code", "op_desc", "op_assigned", "op_date", "op_remarks", "end_date", "end_remarks"]}
      rows={rows}
      setRows={setRows}
      deleteRow={deleteRow}
      onInit={onInit}
      saving={saving}
      addFactory={() => ({ OP_CODE: "", OP_DESC: "", OP_ASSIGNED: "", OP_DATE: "", OP_REMARKS: "", END_DATE: "", END_REMARKS: "" })}
      readOnly={readOnly}
      labels={{ op_code: "Instruction Code", op_desc: "Instruction", op_assigned: "Instruction Assigned", op_date: "Instruction Date", op_remarks: "Remarks" }}
      instructionLookup={{
        load: async () => {
          const response = await api.post<{ data?: LookupRow[] }>("/api/freight/job-instructions/codes", {
            company_code: companyCode,
            op_type: opType,
            op_mode: opMode,
          });
          return (response.data.data || []).map(normalizeLookupRow);
        },
      }}
    />
  );
}

function AlertGrid({
  rows,
  setRows,
  deleteRow,
  onInit,
  saving,
  readOnly,
  companyCode,
  opType,
  opMode,
}: GridProps & {
  onInit?: () => void;
  saving?: boolean;
  companyCode?: string;
  opType?: string;
  opMode?: string;
}) {
  return (
    <EditableGrid
      title="Job Operational Alerts"
      icon={Bell}
      columns={["op_code", "op_desc", "op_date", "op_yesno", "remarks"]}
      rows={rows}
      setRows={setRows}
      deleteRow={deleteRow}
      onInit={onInit}
      saving={saving}
      readOnly={readOnly}
      addFactory={() => ({
        OP_CODE: "",
        OP_DESC: "",
        OP_DATE: new Date().toISOString().slice(0, 10),
        OP_YESNO: "Y",
        OP_TYPE: opType || "IMP",
        REMARKS: "",
      })}
      labels={{
        op_code: "Alert Code",
        op_desc: "Alert Description",
        op_date: "Alert Date",
        op_yesno: "Completed (Y/N)",
        remarks: "Remarks",
      }}
      instructionLookup={{
        load: async () => {
          const response = await api.post<{ data?: LookupRow[] }>("/api/freight/job-alerts/codes", {
            company_code: companyCode,
            op_type: opType,
            op_mode: opMode,
          });
          const allOptions = (response.data.data || []).map(normalizeLookupRow);
          const usedCodes = new Set(rows.map((r) => String(r.OP_CODE || r.op_code || "").trim()).filter(Boolean));
          return allOptions.filter((opt) => !usedCodes.has(String(opt.OP_CODE || opt.op_code || "").trim()));
        },
      }}
    />
  );
}

function DepositGrid({ rows, setRows, deleteRow, onInit, saving, readOnly }: GridProps & { onInit?: () => void; saving?: boolean }) {
  return (
    <EditableGrid
      title="Container & Customs Deposits"
      icon={WalletCards}
      columns={["sr_no", "deposit_type", "amount", "currency", "deposit_date", "deposit_expiry_date", "status", "be_no", "claim_ref_no", "deposit_remarks"]}
      rows={rows}
      setRows={setRows}
      deleteRow={deleteRow}
      onInit={onInit}
      saving={saving}
      addFactory={() => ({ SR_NO: String(rows.length + 1), TXN_TYPE: "JOB", DEPOSIT_TYPE: "CNTRLNR", AMOUNT: "0", CURRENCY: "OMR", STATUS: "D" })}
      readOnly={readOnly}
    />
  );
}

type GridProps = { rows: LookupRow[]; setRows: (updater: (rows: LookupRow[]) => LookupRow[]) => void; deleteRow: (row: LookupRow) => void; addFactory?: () => LookupRow; readOnly?: boolean; labels?: Record<string, string> };

function EditableGrid({
  title,
  icon: GridIcon = List,
  columns,
  rows,
  setRows,
  deleteRow,
  addFactory,
  onAttach,
  onInit,
  saving,
  readOnly = false,
  labels,
  instructionLookup,
}: GridProps & {
  title?: string;
  icon?: any;
  columns: string[];
  onAttach?: (row: LookupRow) => void;
  onInit?: () => void;
  saving?: boolean;
  instructionLookup?: { load: () => Promise<LookupRow[]> };
}) {
  return (
    <div className="commercial-lines-card rounded-md border bg-card shadow-xs overflow-hidden">
      {/* Finance Line Actions Header */}
      <div className="finance-line-actions flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 bg-slate-50/90 border-b border-slate-200">
        <div className="finance-line-actions-left flex flex-wrap items-center gap-2">
          <span className="finance-line-actions-icon p-1 bg-blue-100/70 text-[#00378C] rounded">
            <GridIcon size={14} />
          </span>
          <span className="finance-line-actions-title font-bold text-xs text-slate-800 uppercase tracking-wide">
            {title || "Job Detail Lines"}
          </span>
          <span className="finance-line-actions-badge text-[11px] font-semibold text-slate-600 bg-slate-200/80 px-2 py-0.5 rounded-full">
            {rows.length} {rows.length === 1 ? "line" : "lines"}
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          {onInit && !readOnly && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={onInit}
              disabled={saving}
              className="h-7 text-xs font-medium cursor-pointer"
            >
              <Search size={13} className="mr-1" /> Init from Master
            </Button>
          )}
          {addFactory && !readOnly && (
            <Button
              type="button"
              size="sm"
              onClick={() => setRows((current) => [...current, normalizeLookupRow(addFactory())])}
              disabled={readOnly}
              className="h-7 text-xs font-semibold !bg-[#00378C] !text-white !border-[#002d72] hover:!bg-[#002d72] shadow-xs cursor-pointer"
            >
              <Plus size={13} className="mr-1" /> Add Line
            </Button>
          )}
        </div>
      </div>

      {/* Finance Styled Scrollable Table */}
       <div className="commercial-lines-scroll overflow-auto min-h-[220px]" style={{ maxHeight: "calc(100dvh - 300px)" }}> 
        <table className="finance-lines-table w-full text-xs min-w-[1000px] border-collapse">
          <thead className="sticky top-0 bg-slate-100 text-[11px] font-bold text-slate-700 uppercase tracking-wider shadow-xs z-10 whitespace-nowrap border-b-2 border-slate-300">
            <tr>
              <th className="finance-sticky-col finance-col-no px-2 py-2 text-center w-9 bg-slate-100 text-slate-700 font-bold border-r border-slate-200">#</th>
              {columns.map((column) => {
                const style = columnStyles[column.toLowerCase()] || {};
                const isRight = style.align === "right";
                const isCenter = style.align === "center";
                return (
                  <th
                    key={column}
                    style={style.width && !style.isFlexible ? { width: style.width } : undefined}
                    className={`px-2 py-2 text-slate-700 font-bold text-[11px] uppercase border-r border-slate-200 ${
                      isRight ? "text-right" : isCenter ? "text-center" : "text-left"
                    } ${style.isFlexible ? "w-auto" : ""}`}
                  >
                    {labels?.[column] ?? label(column)}
                  </th>
                );
              })}
              {onAttach && <th className="px-2 py-2 text-center w-[46px] text-slate-700 font-bold border-r border-slate-200">Files</th>}
              <th className="px-2 py-2 text-center w-[50px] text-slate-700 font-bold">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {rows.map((row, rowIndex) => (
              <tr
                key={rowIndex}
                className={`transition-colors ${
                  rowIndex % 2 === 1 ? "bg-slate-50/40 hover:bg-blue-50/40" : "bg-white hover:bg-blue-50/40"
                }`}
              >
                <td className="finance-sticky-col finance-col-no px-2 py-1 text-center font-mono text-[11px] font-semibold text-slate-500">
                  {rowIndex + 1}
                </td>
                {columns.map((column) => {
                  const style = columnStyles[column.toLowerCase()] || {};
                  return (
                    <td
                      key={column}
                      style={style.width && !style.isFlexible ? { width: style.width } : undefined}
                      className={`px-1.5 py-1 ${style.isFlexible ? "w-auto" : ""}`}
                    >
                      <Cell
                        row={row}
                        column={column}
                        readOnly={readOnly}
                        instructionLookup={instructionLookup}
                        onInstructionChange={(value, selected) =>
                          setRows((current) =>
                            current.map((item, index) =>
                              index === rowIndex
                                ? { ...item, OP_CODE: value, OP_DESC: text(selected || undefined, "op_desc") }
                                : item
                            )
                          )
                        }
                        onChange={(value) =>
                          setRows((current) =>
                            current.map((item, index) =>
                              index === rowIndex ? { ...item, [column.toUpperCase()]: value } : item
                            )
                          )
                        }
                      />
                    </td>
                  );
                })}
                {onAttach && (
                  <td className="px-1 py-1 text-center w-[46px]">
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      className="h-7 w-7 text-blue-600 hover:text-blue-800 hover:bg-blue-50 cursor-pointer"
                      title="Document attachments"
                      onClick={() => onAttach(row)}
                    >
                      <Paperclip size={14} />
                    </Button>
                  </td>
                )}
                <td className="px-1 py-1 text-center w-[50px]">
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    className="h-7 w-7 text-rose-500 hover:text-rose-700 hover:bg-rose-50 cursor-pointer"
                    title="Delete line"
                    disabled={readOnly}
                    onClick={() => deleteRow(row)}
                  >
                    <Trash2 size={14} />
                  </Button>
                </td>
              </tr>
            ))}
            {!rows.length && (
              <tr>
                <td
                  colSpan={columns.length + (onAttach ? 2 : 1) + 1}
                  className="py-10 px-4 text-center text-xs text-muted-foreground"
                >
                  <div className="flex flex-col items-center justify-center gap-2.5">
                    <p className="m-0 text-slate-500 font-medium">No records saved for this job yet.</p>
                    <div className="flex flex-wrap items-center gap-2">
                      {onInit && !readOnly && (
                        <Button
                          type="button"
                          size="sm"
                          variant="default"
                          onClick={onInit}
                          disabled={saving}
                          className="h-7 text-xs !bg-[#00378C] !text-white hover:!bg-[#002d72]"
                        >
                          <Search size={13} className="mr-1" /> Initialize from Masters
                        </Button>
                      )}
                      {addFactory && !readOnly && (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => setRows((current) => [...current, normalizeLookupRow(addFactory())])}
                          className="h-7 text-xs"
                        >
                          <Plus size={13} className="mr-1" /> Add Line Manually
                        </Button>
                      )}
                    </div>
                  </div>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}



// function Cell({ row, column, onChange, readOnly = false }: { row: LookupRow; column: string; onChange: (value: string) => void; readOnly?: boolean }) {
//   const value = text(row, column);
function Cell({ row, column, onChange, onInstructionChange, instructionLookup, readOnly = false }: { row: LookupRow; column: string; onChange: (value: string) => void; onInstructionChange?: (value: string, row: LookupRow | null) => void; instructionLookup?: { load: () => Promise<LookupRow[]> }; readOnly?: boolean }) {
  const value = String(row[column] ?? row[column.toUpperCase()] ?? row[column.toLowerCase()] ?? "");
  const normalizedColumn = column.toLowerCase();
  const isDateField = normalizedColumn.includes("date") || normalizedColumn.endsWith("_dt") || normalizedColumn.includes("_dt");

  if (column === "op_code" && instructionLookup) return (
    <LookupField
      compact
      value={value}
      valueField="OP_CODE"
      displayFields={["OP_CODE", "OP_DESC"]}
      columns={[{ field: "OP_CODE", header: "Code" }, { field: "OP_DESC", header: "Instruction" }]}
      loadOptions={instructionLookup.load}
      onChange={(nextValue, selected) => onInstructionChange?.(nextValue, selected)}
      disabled={readOnly}
      placeholder="Select instruction"
    />
  );
  if (isDateField) return <FreightDatePicker className="freight-calendar-field"
        value={dateValue(value)}
        disabled={readOnly}
        onChange={(nextValue) => onChange(nextValue)} />;
  // if (column === "op_desc") return <Input className="h-7 bg-muted/35 text-xs font-semibold" value={value} readOnly />;
  if (column === "op_desc") return <Input className="h-7 bg-muted/35 text-xs font-semibold" value={value} readOnly={readOnly} onChange={(event) => onChange(event.target.value)} />;
  if (["mandatory", "collected"].includes(column)) return <select className="h-7 rounded-md border bg-background px-1 text-xs" value={value || "N"} disabled={readOnly} onChange={(event) => onChange(event.target.value)}><option value="Y">Y</option><option value="N">N</option></select>;
  if (column === "op_yesno") {
    const yesNo = normalizeYesNo(value);
    return <select className="h-7 rounded-md border bg-background px-1 text-xs" value={yesNo} disabled={readOnly} onChange={(event) => onChange(event.target.value)}><option value=""> </option><option value="Y">Yes</option><option value="N">No</option></select>;
  }
  if (normalizedColumn === "doc_nr" || normalizedColumn === "sr_no") {
    return (
      <Input
        className="h-7 text-xs text-center font-mono font-medium px-1 bg-white"
        value={value}
        disabled={readOnly}
        onChange={(event) => onChange(event.target.value)}
      />
    );
  }
  return <Input className="h-7 text-xs" value={value} disabled={readOnly} onChange={(event) => onChange(event.target.value)} />;
}

function Metric({ label, value }: { label: string; value: string }) {
  return <div className="freight-job-metric-card"><div>{label}</div><strong>{value}</strong></div>;
}

async function loadJobs(companyCode: string, mode: string, jobType: string) {
  const response = await api.post<{ success?: boolean; data?: LookupRow[] }>("/api/freight/job-activities/jobs", { company_code: companyCode, transport_mode: mode, job_type: jobType });
  return (response.data.data || []).map(normalizeLookupRow);
}

function getStats(kind: FollowupKind, rows: LookupRow[]) {
  if (kind === "documents") return `${rows.filter((row) => text(row, "mandatory") === "Y" && text(row, "collected") === "Y").length}/${rows.filter((row) => text(row, "mandatory") === "Y").length}`;
  if (kind === "deposits") return rows.reduce((sum, row) => sum + Number(text(row, "amount") || 0), 0).toLocaleString("en-US", { minimumFractionDigits: 3, maximumFractionDigits: 3 });
  if (kind === "alerts") return `${rows.filter((row) => normalizeYesNo(text(row, "op_yesno")) === "Y").length}/${rows.length}`;
  return `${rows.filter((row) => text(row, "end_date")).length}/${rows.length}`;
}

function jobPayload(companyCode: string, job: LookupRow) {
  return { company_code: companyCode, prin_code: text(job, "prin_code"), job_no: text(job, "job_no") };
}

function normalizeLookupRow(row: LookupRow) {
  return Object.fromEntries(Object.entries(row || {}).map(([key, value]) => [key.toUpperCase(), value])) as LookupRow;
}

function normalizeAlertRow(row: LookupRow) {
  const normalized = normalizeLookupRow(row);
  return {
    ...normalized,
    REMARKS: normalized.REMARKS ?? normalized.OP_REMARKS ?? "",
    OP_YESNO: normalizeYesNo(normalized.OP_YESNO),
  } as LookupRow;
}

function normalizeYesNo(value: unknown) {
  const normalized = String(value ?? "").trim().toUpperCase();
  if (["Y", "YES", "TRUE", "1"].includes(normalized)) return "Y";
  if (["N", "NO", "FALSE", "0"].includes(normalized)) return "N";
  return "";
}

function text(row: LookupRow | undefined, key: string) {
  if (!row) return "";
  const value = row[key] ?? row[key.toUpperCase()] ?? row[key.toLowerCase()];
  if (value === null || value === undefined) return "";
  return String(value).trim();
}

function label(key: string) {
  return key.replace(/_/g, " ");
}

function dateValue(value: string) {
  if (!value) return "";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toISOString().slice(0, 10);
}
