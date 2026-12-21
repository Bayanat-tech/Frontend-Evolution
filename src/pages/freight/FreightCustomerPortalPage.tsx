import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  CheckCircle2,
  Clock,
  Container as ContainerIcon,
  FileCheck,
  FileText,
  FolderOpen,
  Package,
  Plus,
  RefreshCw,
  Search,
  Ship,
  ShieldAlert,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { api } from "../../api/client";
import { uploadAccountFile } from "../../api/files";
import { useAuth } from "../../state/AuthContext";
import { FreightAttachmentDialog } from "./FreightAttachmentDialog";

interface CustomerShipmentRow {
  COMPANY_CODE: string;
  PRIN_CODE: string;
  JOB_NO: string;
  JOB_DATE?: string;
  JOB_TYPE?: string;
  TRANSPORT_MODE?: string;
  DOC_REF?: string;
  BL_NUMBER?: string;
  VESSEL_NAME?: string;
  PORT_CODE?: string;
  PORT_OF_DEST?: string;
  CUST_CODE?: string;
  CUST_NAME?: string;
  REMARKS?: string;
  CURRENT_STAGE?: string;
  OVERALL_STATUS?: string;
  HOLD_REASON?: string;
  PULL_OUT_DATE?: string;
  IS_REEFER?: string;
  CONTAINER_COUNT?: number;
}

interface ChecklistDoc {
  code: string;
  title: string;
  mandatory: boolean;
  uploaded: boolean;
  fileCount: number;
}

interface ContainerDraft {
  container_no: string;
  size: string;
  seal_no: string;
}


const STAGE_LABELS: Record<string, string> = {
  FFD_REVIEW: "FFD Review & B/L Verification",
  PRO_PERMITS: "PRO Permits & Ministry Inspection",
  PERMIT: "PRO Permits & Ministry Inspection",
  CUSTOMS_BAYAN: "Customs Bayan Declaration",
  BAYAN: "Customs Bayan Declaration",
  SHIPPING_LINE_DO: "Shipping Line Delivery Order (DO)",
  DO: "Shipping Line Delivery Order (DO)",
  CCRO: "CCRO / Port Police Clearance",
  TRANSPORT: "Transport & Truck Allocation",
  DC_OFFLOAD: "Warehouse / DC Offloading",
  DC: "Warehouse / DC Offloading",
  COMPLETED: "Completed & Delivered",
};

const STATUS_LABELS: Record<string, string> = {
  COMPLETED: "Completed",
  ON_HOLD: "On Hold",
  NOT_INITIALIZED: "Pending Review",
  IN_PROGRESS: "In Progress",
  PENDING: "Pending",
};

function formatStageLabel(stage?: string, level?: number | string) {
  const key = String(stage || "FFD_REVIEW").toUpperCase();
  const label = STAGE_LABELS[key] || key.replace(/_/g, " ");
  return level ? `L${level} · ${label}` : label;
}

function formatModeLabel(jobType?: string, transportMode?: string) {
  const jt = (jobType || "").toUpperCase();
  const tm = (transportMode || "").toUpperCase();
  if (tm === "A" || jt.startsWith("A")) return jt.includes("E") ? "Air Export" : "Air Import";
  if (tm === "L" || jt.startsWith("L")) return jt.includes("E") ? "Land Export" : "Land Import";
  return jt.includes("E") ? "Sea Export" : "Sea Import";
}

function jobRoutePath(jobType?: string, transportMode?: string) {
  const tm = (transportMode || "").toUpperCase();
  const jt = (jobType || "").toUpperCase();
  const dir = jt.includes("E") ? "export" : "import";
  if (tm === "A" || jt.startsWith("A")) return `/workspace/fms/freight/freight_air/${dir}`;
  if (tm === "L" || jt.startsWith("L")) return `/workspace/fms/freight/freight_road/${dir}`;
  return `/workspace/fms/freight/freight_sea/${dir}`;
}

function statusBadge(status?: string) {
  const s = (status || "IN_PROGRESS").toUpperCase();
  if (s === "COMPLETED") return "bg-emerald-100 text-emerald-800 border-emerald-200";
  if (s === "ON_HOLD") return "bg-rose-100 text-rose-800 border-rose-200";
  if (s === "NOT_INITIALIZED" || s === "PENDING") return "bg-slate-100 text-slate-700 border-slate-200";
  return "bg-blue-100 text-blue-800 border-blue-200";
}

export const FreightCustomerPortalPage: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const userRecord = (user ?? {}) as Record<string, unknown>;
  const companyCode = String(userRecord.company_code || "BSG");
  const loginId = String(userRecord.loginid || "");

  const [shipments, setShipments] = useState<CustomerShipmentRow[]>([]);
  const customerOnly = user?.user_type === 'CUSTOMER' || user?.USER_TYPE === 'CUSTOMER';
  const [customerInfo, setCustomerInfo] = useState<{ cust_code?: string; cust_name?: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [selectedJob, setSelectedJob] = useState<CustomerShipmentRow | null>(null);

  const [tasks, setTasks] = useState<any[]>([]);
  const [containers, setContainers] = useState<any[]>([]);
  const [invoices, setInvoices] = useState<any[]>([]);
  const [printingInvNo, setPrintingInvNo] = useState("");
  const [docs,setDocs]=useState<ChecklistDoc[]>([]);
  const [createDocuments,setCreateDocuments]=useState<Array<{code:string;title:string;mandatory:boolean}>>([]);
  const [detailLoading, setDetailLoading] = useState(false);

  const [attachOpen, setAttachOpen] = useState(false);
  const [attachDocNr, setAttachDocNr] = useState("");

  // Spacious Create Shipment modal state
  const [createOpen, setCreateOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [createStatusText, setCreateStatusText] = useState("");
  const [createError, setCreateError] = useState("");
  const [form, setForm] = useState({
    job_type: "SI",
    bl_number: "",
    port_code: "SOH",
    vessel_name: "",
    planned_pull_out_date: "",
    is_reefer: "N",
    remarks: "",
  });
  const [draftContainers, setDraftContainers] = useState<ContainerDraft[]>([
    { container_no: "", size: "40HC", seal_no: "" },
  ]);
  const [draftFiles, setDraftFiles] = useState<Record<string, File | null>>({});

  const loadShipments = useCallback(async (selectJobNo?: string) => {
    setLoading(true);
    try {
      const res = await api.post("/api/freight/tracker/customer-shipments", {
        company_code: companyCode,
        loginid: loginId,
      });
      const rows: CustomerShipmentRow[] = res.data?.data || [];
      setShipments(rows);
      if (res.data?.customer) setCustomerInfo(res.data.customer);
      if (selectJobNo) {
        const match = rows.find((r) => r.JOB_NO === selectJobNo);
        if (match) setSelectedJob(match);
      } else if (rows.length > 0) {
        setSelectedJob((prev) => (prev && rows.some((r) => r.JOB_NO === prev.JOB_NO) ? prev : rows[0]));
      } else {
        setSelectedJob(null);
      }
    } catch {
      setShipments([]);
    } finally {
      setLoading(false);
    }
  }, [companyCode, loginId]);

  const loadJobDetail = useCallback(async (job: CustomerShipmentRow | null) => {
    if (!job) {
      setTasks([]);
      setContainers([]);
      setInvoices([]);
      setDocs([]);
      return;
    }
    setDetailLoading(true);
    try {
      const [trkRes, attRes, navRes, invRes] = await Promise.all([
        api.post("/api/freight/tracker/get", {
          company_code: job.COMPANY_CODE,
          prin_code: job.PRIN_CODE,
          job_no: job.JOB_NO,
          loginid: loginId,
        }).catch(() => ({ data: {} })),
        api.post("/api/freight/attachments/list", {
          company_code: job.COMPANY_CODE,
          prin_code: job.PRIN_CODE,
          job_no: job.JOB_NO,
          context: "",
          doc_nr: "",
        }).catch(() => ({ data: { data: [] } })),
        api.post("/api/freight/tracker/user-nav",{company_code:job.COMPANY_CODE,prin_code:job.PRIN_CODE,job_no:job.JOB_NO,loginid:loginId}),
        customerOnly ? Promise.resolve({data:{data:[]}}) : api.post("/api/freight/tracker/customer-invoices", {
          company_code: job.COMPANY_CODE,
          prin_code: job.PRIN_CODE,
          job_no: job.JOB_NO,
          loginid: loginId,
        }).catch(() => ({ data: { data: [] } })),
      ]);

      setTasks(trkRes.data?.data?.tasks || []);
      setContainers(trkRes.data?.data?.containers || []);
      setInvoices(invRes.data?.data || []);
      const attachments: any[] = attRes.data?.data || [];
      const countByDoc = new Map<string, number>();
      for (const att of attachments) {
        const code = String(att.DOC_NR || att.doc_nr || "").trim().toUpperCase();
        if (code) countByDoc.set(code, (countByDoc.get(code) || 0) + 1);
      }

      setDocs(
        ((navRes.data?.data?.document_catalog||[]) as any[]).filter(d=>d.IS_ACTIVE!=="N" || Object.values(navRes.data?.data?.stage_docs_config||{}).some((codes:any)=>codes.includes(d.DOC_NR))).map((row:any) => {
          const d={code:row.DOC_NR,title:navRes.data?.data?.document_names?.[row.DOC_NR]||row.DOC_DESC,mandatory:Object.values(navRes.data?.data?.stage_docs_config||{}).some((codes:any)=>codes.includes(row.DOC_NR))};
          const count = countByDoc.get(d.code) || 0;
          return { ...d, uploaded: count > 0, fileCount: count };
        })
      );
    } finally {
      setDetailLoading(false);
    }
  }, [loginId, customerOnly]);

  useEffect(() => {
    void loadShipments();
  }, [loadShipments]);

  useEffect(() => {
    void loadJobDetail(selectedJob);
  }, [selectedJob, loadJobDetail]);

  useEffect(()=>{let cancelled=false;const movement=form.job_type;const tm=movement.startsWith('A')?'A':['R','L'].includes(movement[0])?'R':'S';const jt=movement.endsWith('E')?'EXP':'IMP';
    api.post("/api/freight/tracker/user-nav",{company_code:companyCode,loginid:loginId,job_type:jt,transport_mode:tm}).then(res=>{if(cancelled)return;const data=res.data?.data||{};const required=new Set<string>((Object.values(data.stage_docs_config||{}) as string[][]).flat());setCreateDocuments((data.document_catalog||[]).filter((d:any)=>d.IS_ACTIVE!=="N").map((d:any)=>({code:d.DOC_NR,title:d.DOC_DESC,mandatory:required.has(d.DOC_NR)})));}).catch(()=>{if(!cancelled)setCreateDocuments([]);});return()=>{cancelled=true;};
  },[companyCode,loginId,form.job_type]);

  const filteredShipments = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return shipments;
    return shipments.filter(
      (s) =>
        (s.JOB_NO || "").toLowerCase().includes(q) ||
        (s.BL_NUMBER || "").toLowerCase().includes(q) ||
        (s.VESSEL_NAME || "").toLowerCase().includes(q)
    );
  }, [shipments, search]);

  const kpis = useMemo(() => {
    const total = shipments.length;
    const completed = shipments.filter((s) => s.OVERALL_STATUS === "COMPLETED").length;
    const onHold = shipments.filter((s) => s.OVERALL_STATUS === "ON_HOLD").length;
    const active = total - completed - onHold;
    return { total, active, onHold, completed };
  }, [shipments]);

  const handleCreateShipment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.bl_number.trim()) {
      setCreateError("Please enter Master B/L, AWB, or Shipment Reference No.");
      return;
    }
    setCreating(true);
    setCreateError("");
    setCreateStatusText("Creating shipment job...");
    try {
      const validContainers = draftContainers.filter((c) => c.container_no.trim());
      const res = await api.post("/api/freight/tracker/customer-create-shipment", {
        company_code: companyCode,
        loginid: loginId,
        ...form,
        containers: validContainers,
      });
      const created = res.data?.data;
      const createdJobNo = created?.job_no;
      const createdPrinCode = created?.prin_code;

      const filesToUpload = Object.entries(draftFiles).filter(([, f]) => Boolean(f)) as Array<[string, File]>;
      if (createdJobNo && createdPrinCode && filesToUpload.length > 0) {
        setCreateStatusText(`Uploading ${filesToUpload.length} document(s)...`);
        for (const [docCode, file] of filesToUpload) {
          const ext = (file.name.split(".").pop() || "pdf").toLowerCase();
          const fileUrl = await uploadAccountFile(file, `${createdJobNo}-${docCode}`, "FRT_JOB_DOC");
          await api.post("/api/freight/attachments/save", {
            file: {
              company_code: companyCode,
              prin_code: createdPrinCode,
              job_no: createdJobNo,
              context: "DOC",
              doc_nr: docCode,
              file_name: file.name,
              org_file_name: file.name,
              aws_file_locn: fileUrl,
              extensions: ext,
              user_file_name: file.name,
              modules: "FREIGHT",
              file_type: "FRT_JOB_DOC",
              flow_level: 2,
              user_id: loginId,
            },
          });
        }
      }

      setCreateOpen(false);
      setForm({ job_type: "SI", bl_number: "", port_code: "SOH", vessel_name: "", planned_pull_out_date: "", is_reefer: "N", remarks: "" });
      setDraftContainers([{ container_no: "", size: "40HC", seal_no: "" }]);
      setDraftFiles({});
      setCreateStatusText("");
      await loadShipments(createdJobNo);
    } catch (err: any) {
      setCreateError(err?.response?.data?.message || "Unable to create shipment.");
    } finally {
      setCreating(false);
      setCreateStatusText("");
    }
  };

  return (
    <div className="space-y-5 p-1">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-blue-200/80 bg-gradient-to-r from-[#002B70] to-[#0046AD] px-5 py-4 text-white shadow-sm">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/15">
            <Ship className="h-6 w-6 text-white" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg font-bold tracking-tight">Customer Shipment &amp; Document Portal</h1>
              {customerInfo?.cust_code && (
                <span className="rounded-full bg-white/20 px-2.5 py-0.5 text-xs font-semibold">
                  {customerInfo.cust_name || customerInfo.cust_code} ({customerInfo.cust_code})
                </span>
              )}
            </div>
            <p className="text-xs text-blue-100">
              Upload required shipment documents and track live milestone status.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void loadShipments(selectedJob?.JOB_NO)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/25 bg-white/10 px-3 py-2 text-xs font-semibold text-white hover:bg-white/20 cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </button>
          {!customerOnly && (
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-white px-4 py-2 text-xs font-bold text-[#00378C] shadow-sm hover:bg-blue-50 cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            Create Shipment
          </button>)}
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">My Shipments</div>
          <div className="mt-1 text-2xl font-bold text-slate-900 dark:text-slate-100">{kpis.total}</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-blue-600">In Clearance</div>
          <div className="mt-1 text-2xl font-bold text-blue-700 dark:text-blue-400">{kpis.active}</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-rose-600">On Hold / Action</div>
          <div className="mt-1 text-2xl font-bold text-rose-700 dark:text-rose-400">{kpis.onHold}</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-emerald-600">Completed</div>
          <div className="mt-1 text-2xl font-bold text-emerald-700 dark:text-emerald-400">{kpis.completed}</div>
        </div>
      </div>

      {/* Master-Detail Grid */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left: Shipment List */}
        <div className="lg:col-span-5 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-slate-800 dark:text-slate-100">My Shipments ({filteredShipments.length})</h2>
            <div className="relative w-48">
              <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search Job / B/L..."
                className="w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-2.5 text-xs outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
          </div>

          {loading ? (
            <div className="py-12 text-center text-xs text-slate-400">Loading your shipments...</div>
          ) : filteredShipments.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 p-8 text-center">
              <Package className="mx-auto h-8 w-8 text-slate-300" />
              <p className="mt-2 text-xs font-semibold text-slate-600">No shipments found</p>
              <p className="mt-1 text-[11px] text-slate-400">Click &ldquo;Create Shipment&rdquo; above to submit a new shipment and upload documents.</p>
            </div>
          ) : (
            <div className="max-h-[580px] space-y-2 overflow-y-auto pr-1">
              {filteredShipments.map((row) => {
                const isSelected = selectedJob?.JOB_NO === row.JOB_NO;
                const st = (row.OVERALL_STATUS || "IN_PROGRESS").toUpperCase();
                return (
                  <button
                    key={row.JOB_NO}
                    type="button"
                    onClick={() => setSelectedJob(row)}
                    className={`w-full rounded-xl border p-3 text-left transition cursor-pointer ${
                      isSelected
                        ? "border-blue-500 bg-blue-50/70 shadow-xs dark:border-blue-500 dark:bg-blue-950/30"
                        : "border-slate-200 bg-white hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:hover:bg-slate-800/50"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[#00378C] dark:text-blue-400">{row.JOB_NO}</span>
                      <span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${statusBadge(st)}`}>
                        {STATUS_LABELS[st] || st}
                      </span>
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-slate-600 dark:text-slate-400">
                      <span>B/L: <strong>{row.BL_NUMBER || "—"}</strong></span>
                      <span>{formatModeLabel(row.JOB_TYPE, row.TRANSPORT_MODE)}</span>
                      <span>Stage: <strong>{formatStageLabel(row.CURRENT_STAGE)}</strong></span>
                      {Number(row.CONTAINER_COUNT || 0) > 0 && (
                        <span>{row.CONTAINER_COUNT} cntr</span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Right: Selected Shipment Docs, Containers & Milestones */}
        <div className="lg:col-span-7 space-y-4">
          {!selectedJob ? (
            <div className="flex h-64 items-center justify-center rounded-2xl border border-slate-200 bg-white text-xs text-slate-400 dark:border-slate-800 dark:bg-slate-900">
              Select a shipment on the left to upload documents and view live milestones.
            </div>
          ) : (
            <>
              {/* Shipment Summary + Open Workspace */}
              <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">{selectedJob.JOB_NO}</h2>
                      <span className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${statusBadge(selectedJob.OVERALL_STATUS)}`}>
                        {STATUS_LABELS[(selectedJob.OVERALL_STATUS || "IN_PROGRESS").toUpperCase()] || selectedJob.OVERALL_STATUS}
                      </span>
                      {selectedJob.IS_REEFER === "Y" && (
                        <span className="rounded-full bg-cyan-100 px-2 py-0.5 text-[10px] font-bold text-cyan-800">Reefer / Foodstuffs</span>
                      )}
                    </div>
                    <div className="mt-1 flex flex-wrap gap-4 text-xs text-slate-500">
                      <span>Mode: <strong className="text-slate-800 dark:text-slate-200">{formatModeLabel(selectedJob.JOB_TYPE, selectedJob.TRANSPORT_MODE)}</strong></span>
                      <span>Master B/L: <strong className="text-slate-800 dark:text-slate-200">{selectedJob.BL_NUMBER || "—"}</strong></span>
                      <span>Port: <strong className="text-slate-800 dark:text-slate-200">{selectedJob.PORT_CODE || "SOH"}</strong></span>
                      {selectedJob.PULL_OUT_DATE && (
                        <span>Planned Pull-out: <strong className="text-slate-800 dark:text-slate-200">{new Date(selectedJob.PULL_OUT_DATE).toLocaleDateString()}</strong></span>
                      )}
                    </div>
                  </div>
                  {!customerOnly && (
                  <button
                    type="button"
                    onClick={() => {
                      const base = jobRoutePath(selectedJob.JOB_TYPE, selectedJob.TRANSPORT_MODE);
                      navigate(`${base}?open=${encodeURIComponent(selectedJob.JOB_NO)}`);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
                  >
                    <FolderOpen className="h-3.5 w-3.5" />
                    Open Full Tracker
                  </button>)}
                </div>

                {selectedJob.OVERALL_STATUS === "ON_HOLD" && selectedJob.HOLD_REASON && (
                  <div className="mt-3 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
                    <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                    <div>
                      <strong>Shipment On Hold:</strong> {selectedJob.HOLD_REASON}
                    </div>
                  </div>
                )}
              </div>

              {/* Required Documents Checklist (1-click Upload / View) */}
              <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
                <div className="mb-3 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <FileCheck className="h-4 w-4 text-[#00378C]" />
                    <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100">Required Clearance Documents</h3>
                  </div>
                  <span className="text-xs font-semibold text-slate-500">
                    {docs.filter((d) => d.uploaded).length} / {docs.length} Uploaded
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {docs.map((doc) => (
                    <div
                      key={doc.code}
                      className={`flex items-center justify-between rounded-xl border px-3 py-2.5 ${
                        doc.uploaded
                          ? "border-emerald-200 bg-emerald-50/50 dark:border-emerald-900 dark:bg-emerald-950/20"
                          : "border-slate-200 bg-slate-50/60 dark:border-slate-800 dark:bg-slate-800/40"
                      }`}
                    >
                      <div className="min-w-0 pr-2">
                        <div className="flex items-center gap-1.5">
                          <FileText className={`h-3.5 w-3.5 shrink-0 ${doc.uploaded ? "text-emerald-600" : "text-slate-400"}`} />
                          <span className="truncate text-xs font-semibold text-slate-800 dark:text-slate-200">{doc.title}</span>
                        </div>
                        <div className="mt-0.5 flex items-center gap-1.5 pl-5">
                          <span className="text-[10px] font-mono text-slate-400">{doc.code}</span>
                          {doc.mandatory && !doc.uploaded && (
                            <span className="rounded bg-rose-100 px-1.5 py-0.2 text-[9px] font-bold text-rose-700">REQUIRED</span>
                          )}
                          {doc.uploaded && (
                            <span className="rounded bg-emerald-100 px-1.5 py-0.2 text-[9px] font-bold text-emerald-700">
                              Collected ({doc.fileCount})
                            </span>
                          )}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setAttachDocNr(doc.code);
                          setAttachOpen(true);
                        }}
                        className={`inline-flex shrink-0 items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold cursor-pointer ${
                          doc.uploaded
                            ? "border border-emerald-300 bg-white text-emerald-700 hover:bg-emerald-50"
                            : "bg-[#00378C] text-white hover:bg-[#002B70]"
                        }`}
                      >
                        <Upload className="h-3 w-3" />
                        {doc.uploaded ? "View / Add" : "Upload"}
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Containers & Live Milestones */}
              {containers.length > 0 && (
                <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
                  <div className="mb-2.5 flex items-center gap-2">
                    <ContainerIcon className="h-4 w-4 text-[#00378C]" />
                    <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100">Containers &amp; Delivery Status ({containers.length})</h3>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-slate-100 text-[11px] text-slate-400 dark:border-slate-800">
                          <th className="py-1.5 pr-3 font-medium">Container No</th>
                          <th className="py-1.5 pr-3 font-medium">Size</th>
                          <th className="py-1.5 pr-3 font-medium">Truck / Driver</th>
                          <th className="py-1.5 font-medium text-right">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {containers.map((c, idx) => (
                          <tr key={c.CONTAINER_NO || idx}>
                            <td className="py-2 pr-3 font-semibold text-slate-800 dark:text-slate-200">{c.CONTAINER_NO}</td>
                            <td className="py-2 pr-3 text-slate-500">{c.CONTAINER_SIZE || c.CONTAINER_TYPE || "40HC"}</td>
                            <td className="py-2 pr-3 text-slate-600 dark:text-slate-400">
                              {c.TRUCK_PLATE ? `${c.TRUCK_PLATE}${c.DRIVER_PHONE ? ` (${c.DRIVER_PHONE})` : ""}` : "Pending Dispatch"}
                            </td>
                            <td className="py-2 text-right">
                              <span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${statusBadge(c.STATUS)}`}>
                                {STATUS_LABELS[String(c.STATUS || "PENDING").toUpperCase()] || c.STATUS || "Pending"}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* Live Milestone Stepper (Read-Only) */}
              <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
                <div className="mb-3 flex items-center gap-2">
                  <Clock className="h-4 w-4 text-[#00378C]" />
                  <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100">Live Clearance Milestones</h3>
                </div>
                {detailLoading ? (
                  <div className="py-4 text-xs text-slate-400">Loading milestones...</div>
                ) : tasks.length === 0 ? (
                  <div className="py-4 text-xs text-slate-400">Tracking milestones will appear once initialized.</div>
                ) : (
                  <div className="space-y-2">
                    {tasks.map((t, idx) => {
                      const st = String(t.STATUS || "PENDING").toUpperCase();
                      const done = st === "COMPLETED";
                      const hold = st === "ON_HOLD";
                      return (
                        <div key={t.TASK_TYPE || idx} className="flex items-center justify-between rounded-xl border border-slate-100 px-3 py-2 text-xs dark:border-slate-800">
                          <div className="flex items-center gap-2.5">
                            {done ? (
                              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                            ) : hold ? (
                              <ShieldAlert className="h-4 w-4 text-rose-600" />
                            ) : (
                              <Clock className="h-4 w-4 text-blue-500" />
                            )}
                            <div>
                              <span className="font-semibold text-slate-800 dark:text-slate-200">
                                {t.TITLE || formatStageLabel(t.TASK_TYPE, t.FLOW_LEVEL || idx + 1)}
                              </span>
                              {t.HOLD_REASON && <div className="text-[11px] text-rose-600">{t.HOLD_REASON}</div>}
                            </div>
                          </div>
                          <span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${statusBadge(st)}`}>
                            {STATUS_LABELS[st] || st}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {!customerOnly && (<>
              {/* Issued Sales Invoices (Read-Only + PDF Download) */}
              <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
                <div className="mb-3 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <FileText className="h-4 w-4 text-[#00378C]" />
                    <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100">Issued Sales Invoices</h3>
                  </div>
                  <span className="text-[11px] font-semibold text-slate-500">
                    {invoices.length} invoice{invoices.length === 1 ? "" : "s"}
                  </span>
                </div>
                {detailLoading ? (
                  <div className="py-3 text-xs text-slate-400">Checking invoices...</div>
                ) : invoices.length === 0 ? (
                  <div className="py-3 text-xs text-slate-400">No sales invoice issued yet for this shipment.</div>
                ) : (
                  <div className="space-y-2">
                    {invoices.map((inv: any) => {
                      const invNo = String(inv.INVOICE_NO || "");
                      const invDate = inv.INVOICE_DATE ? String(inv.INVOICE_DATE).slice(0, 10) : "—";
                      const invAmt = inv.INV_AMOUNT != null ? Number(inv.INV_AMOUNT).toFixed(3) : "0.000";
                      const invCurr = String(inv.CURR_CODE || "OMR");
                      return (
                        <div
                          key={invNo}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-100 px-3 py-2.5 text-xs dark:border-slate-800"
                        >
                          <div>
                            <div className="font-bold text-slate-800 dark:text-slate-100">{invNo}</div>
                            <div className="text-[11px] text-slate-500">
                              Date: {invDate} • Amount: <strong>{invCurr} {invAmt}</strong> • {String(inv.INV_STATUS || "Confirmed")}
                            </div>
                          </div>
                          <button
                            type="button"
                            disabled={printingInvNo === invNo}
                            onClick={async () => {
                              try {
                                setPrintingInvNo(invNo);
                                const htmlRes = await api.get<string>("/api/freight/invoice/report/html", {
                                  params: {
                                    company_code: inv.COMPANY_CODE || selectedJob.COMPANY_CODE,
                                    prin_code: inv.PRIN_CODE || selectedJob.PRIN_CODE,
                                    invoice_no: invNo,
                                  },
                                  responseType: "text" as any,
                                });
                                const win = window.open("", "_blank");
                                if (win) {
                                  win.document.open();
                                  win.document.write(String(htmlRes.data || ""));
                                  win.document.close();
                                }
                              } finally {
                                setPrintingInvNo("");
                              }
                            }}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-[#00378C] hover:bg-[#002d72] px-3 py-1.5 text-[11px] font-semibold text-white cursor-pointer disabled:opacity-50"
                          >
                            <FolderOpen className="h-3.5 w-3.5" />
                            {printingInvNo === invNo ? "Opening..." : "View / Download PDF"}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
              </>)}
            </>
          )}
        </div>
      </div>

      {/* Attachment Dialog for Uploading / Viewing Customer PDFs */}
      {selectedJob && (
        <FreightAttachmentDialog
          open={attachOpen}
          onClose={() => {
            setAttachOpen(false);
            void loadJobDetail(selectedJob);
          }}
          title={attachDocNr ? `Upload ${attachDocNr} - Job ${selectedJob.JOB_NO}` : `Documents - Job ${selectedJob.JOB_NO}`}
          companyCode={selectedJob.COMPANY_CODE}
          prinCode={selectedJob.PRIN_CODE}
          jobNo={selectedJob.JOB_NO}
          docNr={attachDocNr}
          context={attachDocNr ? "DOC" : "JOB"}
          loginId={loginId}
          readOnly={customerOnly && !attachDocNr}
        />
      )}

      {/* Spacious Full-Featured Create Shipment & Upload Documents Modal */}
      {!customerOnly && createOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4 backdrop-blur-[1px]">
          <div className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-200 bg-gradient-to-r from-[#002B70] to-[#0046AD] px-6 py-4 text-white dark:border-slate-800">
              <div>
                <h3 className="text-base font-bold">Submit New Shipment &amp; Clearance Documents</h3>
                <p className="text-xs text-blue-100">Creates your shipment job and attaches PDFs directly for FFD Review.</p>
              </div>
              <button type="button" onClick={() => setCreateOpen(false)} className="rounded-lg p-1.5 text-white/80 hover:bg-white/15 cursor-pointer">
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleCreateShipment} className="flex-1 space-y-5 overflow-y-auto p-6 text-xs">
              {/* Section 1: Shipment & Route Details */}
              <div className="space-y-3">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">1. Shipment &amp; Route Information</h4>
                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
                  <div>
                    <label className="mb-1 block font-semibold text-slate-700 dark:text-slate-300">Shipment Mode *</label>
                    <select
                      value={form.job_type}
                      onChange={(e) => setForm({ ...form, job_type: e.target.value })}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-800"
                    >
                      <option value="SI">Sea Import (SI)</option>
                      <option value="AI">Air Import (AI)</option>
                      <option value="LI">Land Import (LI)</option>
                      <option value="SE">Sea Export (SE)</option>
                      <option value="AE">Air Export (AE)</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold text-slate-700 dark:text-slate-300">Master B/L / AWB / Ref No *</label>
                    <input
                      type="text"
                      required
                      value={form.bl_number}
                      onChange={(e) => setForm({ ...form, bl_number: e.target.value })}
                      placeholder="e.g. MSKU9900112"
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-800"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold text-slate-700 dark:text-slate-300">Port of Entry / Loading</label>
                    <select
                      value={form.port_code}
                      onChange={(e) => setForm({ ...form, port_code: e.target.value })}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-800"
                    >
                      <option value="SOH">SOH — Sohar Port</option>
                      <option value="SLL">SLL — Salalah Port</option>
                      <option value="MCT">MCT — Muscat International Airport</option>
                      <option value="KHA">KHA — Khatmat Malaha Border</option>
                      <option value="DUQ">DUQ — Duqm Port</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold text-slate-700 dark:text-slate-300">Vessel / Flight Name</label>
                    <input
                      type="text"
                      value={form.vessel_name}
                      onChange={(e) => setForm({ ...form, vessel_name: e.target.value })}
                      placeholder="e.g. MAERSK OMAN"
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-800"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold text-slate-700 dark:text-slate-300">Cargo Classification</label>
                    <select
                      value={form.is_reefer}
                      onChange={(e) => setForm({ ...form, is_reefer: e.target.value })}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-800"
                    >
                      <option value="N">Dry / Standard Cargo</option>
                      <option value="Y">Reefer / Foodstuffs (Permits Req)</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold text-slate-700 dark:text-slate-300">Target Pull-out / Delivery Date</label>
                    <input
                      type="date"
                      value={form.planned_pull_out_date}
                      onChange={(e) => setForm({ ...form, planned_pull_out_date: e.target.value })}
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-800"
                    />
                  </div>
                </div>
              </div>

              {/* Section 2: Containers */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">2. Container Details (Optional)</h4>
                  <button
                    type="button"
                    onClick={() => setDraftContainers((prev) => [...prev, { container_no: "", size: "40HC", seal_no: "" }])}
                    className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1 text-[11px] font-semibold text-blue-700 hover:bg-blue-100 cursor-pointer"
                  >
                    <Plus className="h-3 w-3" /> Add Container
                  </button>
                </div>
                <div className="space-y-2">
                  {draftContainers.map((c, idx) => (
                    <div key={idx} className="grid grid-cols-12 items-center gap-2">
                      <input
                        type="text"
                        value={c.container_no}
                        onChange={(e) => setDraftContainers((prev) => prev.map((r, i) => (i === idx ? { ...r, container_no: e.target.value.toUpperCase() } : r)))}
                        placeholder="Container No (e.g. MSCU1234567)"
                        className="col-span-5 rounded-xl border border-slate-200 px-3 py-2 outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-800"
                      />
                      <select
                        value={c.size}
                        onChange={(e) => setDraftContainers((prev) => prev.map((r, i) => (i === idx ? { ...r, size: e.target.value } : r)))}
                        className="col-span-3 rounded-xl border border-slate-200 px-3 py-2 outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-800"
                      >
                        <option value="40HC">40HC</option>
                        <option value="40GP">40GP</option>
                        <option value="20GP">20GP</option>
                        <option value="40RF">40RF (Reefer)</option>
                      </select>
                      <input
                        type="text"
                        value={c.seal_no}
                        onChange={(e) => setDraftContainers((prev) => prev.map((r, i) => (i === idx ? { ...r, seal_no: e.target.value } : r)))}
                        placeholder="Seal No"
                        className="col-span-3 rounded-xl border border-slate-200 px-3 py-2 outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-800"
                      />
                      <button
                        type="button"
                        disabled={draftContainers.length === 1}
                        onClick={() => setDraftContainers((prev) => prev.filter((_, i) => i !== idx))}
                        className="col-span-1 flex justify-center rounded-lg p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-30 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Section 3: Direct PDF Document Attachments */}
              <div className="space-y-2.5">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">3. Attach Clearance Documents (PDF / Scans)</h4>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {createDocuments.map((doc) => {
                    const picked = draftFiles[doc.code];
                    return (
                      <label
                        key={doc.code}
                        className={`flex items-center justify-between rounded-xl border px-3 py-2.5 cursor-pointer transition ${
                          picked
                            ? "border-emerald-300 bg-emerald-50/70 dark:border-emerald-800 dark:bg-emerald-950/30"
                            : "border-dashed border-slate-300 bg-slate-50/60 hover:border-blue-400 dark:border-slate-700 dark:bg-slate-800/40"
                        }`}
                      >
                        <div className="min-w-0 pr-2">
                          <div className="flex items-center gap-1.5 font-semibold text-slate-800 dark:text-slate-200">
                            <FileText className={`h-3.5 w-3.5 shrink-0 ${picked ? "text-emerald-600" : "text-slate-400"}`} />
                            <span className="truncate">{doc.title}</span>
                          </div>
                          <div className="mt-0.5 truncate pl-5 text-[10px] text-slate-500">
                            {picked ? picked.name : `${doc.code}${doc.mandatory ? " · Required" : " · Optional"}`}
                          </div>
                        </div>
                        <span className="shrink-0 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-[#00378C]">
                          {picked ? "Change" : "Choose PDF"}
                        </span>
                        <input
                          type="file"
                          className="hidden"
                          accept=".pdf,.png,.jpg,.jpeg"
                          onChange={(ev) => {
                            const f = ev.target.files?.[0] || null;
                            setDraftFiles((prev) => ({ ...prev, [doc.code]: f }));
                          }}
                        />
                      </label>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="mb-1 block font-semibold text-slate-700 dark:text-slate-300">Notes / Delivery Instructions</label>
                <textarea
                  rows={2}
                  value={form.remarks}
                  onChange={(e) => setForm({ ...form, remarks: e.target.value })}
                  placeholder="Optional warehouse delivery instructions or clearance notes..."
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-800"
                />
              </div>

              {createError && <div className="rounded-xl bg-rose-50 px-3 py-2 text-rose-700">{createError}</div>}
              {createStatusText && <div className="rounded-xl bg-blue-50 px-3 py-2 font-medium text-blue-700">{createStatusText}</div>}

              <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 pt-3 dark:border-slate-800">
                <button type="button" onClick={() => setCreateOpen(false)} className="rounded-xl border border-slate-200 px-4 py-2 font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer">
                  Cancel
                </button>
                <button type="submit" disabled={creating} className="rounded-xl bg-[#00378C] px-5 py-2 font-bold text-white shadow-sm hover:bg-[#002B70] disabled:opacity-50 cursor-pointer">
                  {creating ? (createStatusText || "Submitting...") : "Submit Shipment & Documents"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
