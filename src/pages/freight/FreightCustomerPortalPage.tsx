import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  CheckCircle2,
  Clock,
  FileCheck,
  FileText,
  FolderOpen,
  Package,
  Plus,
  RefreshCw,
  Search,
  Ship,
  ShieldAlert,
  Upload,
  X,
} from "lucide-react";
import { api } from "../../api/client";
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

const CORE_CUSTOMER_DOCS: Array<{ code: string; title: string; mandatory: boolean }> = [
  { code: "CI", title: "Commercial Invoice", mandatory: true },
  { code: "PL", title: "Packing List", mandatory: true },
  { code: "BL", title: "Bill of Lading / AWB", mandatory: true },
  { code: "COO", title: "Certificate of Origin", mandatory: true },
  { code: "HALAL", title: "Halal Certificate", mandatory: false },
  { code: "HC", title: "Health / Phytosanitary Certificate", mandatory: false },
];

const JOB_TYPE_ROUTE: Record<string, string> = {
  SI: "/workspace/fms/freight_sea/import",
  SE: "/workspace/fms/freight_sea/export",
  AI: "/workspace/fms/freight_air/import",
  AE: "/workspace/fms/freight_air/export",
  LI: "/workspace/fms/freight_road/import",
  LE: "/workspace/fms/freight_road/export",
};

function statusBadge(status?: string) {
  const s = (status || "IN_PROGRESS").toUpperCase();
  if (s === "COMPLETED") return "bg-emerald-100 text-emerald-800 border-emerald-200";
  if (s === "ON_HOLD") return "bg-rose-100 text-rose-800 border-rose-200";
  if (s === "NOT_INITIALIZED") return "bg-slate-100 text-slate-700 border-slate-200";
  return "bg-blue-100 text-blue-800 border-blue-200";
}

export const FreightCustomerPortalPage: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const userRecord = (user ?? {}) as Record<string, unknown>;
  const companyCode = String(userRecord.company_code || "BSG");
  const loginId = String(userRecord.loginid || "");

  const [shipments, setShipments] = useState<CustomerShipmentRow[]>([]);
  const [customerInfo, setCustomerInfo] = useState<{ cust_code?: string; cust_name?: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [selectedJob, setSelectedJob] = useState<CustomerShipmentRow | null>(null);

  // Selected job details: tasks & docs
  const [tasks, setTasks] = useState<any[]>([]);
  const [docs, setDocs] = useState<ChecklistDoc[]>(
    CORE_CUSTOMER_DOCS.map((d) => ({ ...d, uploaded: false, fileCount: 0 }))
  );
  const [detailLoading, setDetailLoading] = useState(false);

  // Upload attachment modal
  const [attachOpen, setAttachOpen] = useState(false);
  const [attachDocNr, setAttachDocNr] = useState("");

  // Create shipment modal
  const [createOpen, setCreateOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState("");
  const [form, setForm] = useState({
    job_type: "SI",
    bl_number: "",
    port_code: "SOH",
    vessel_name: "",
    container_no: "",
    is_reefer: "N",
    remarks: "",
  });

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
      setDocs(CORE_CUSTOMER_DOCS.map((d) => ({ ...d, uploaded: false, fileCount: 0 })));
      return;
    }
    setDetailLoading(true);
    try {
      const [trkRes, attRes] = await Promise.all([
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
      ]);

      setTasks(trkRes.data?.data?.tasks || []);
      const attachments: any[] = attRes.data?.data || [];
      const countByDoc = new Map<string, number>();
      for (const att of attachments) {
        const code = String(att.DOC_NR || att.doc_nr || "").trim().toUpperCase();
        if (code) countByDoc.set(code, (countByDoc.get(code) || 0) + 1);
      }

      setDocs(
        CORE_CUSTOMER_DOCS.map((d) => {
          const count = countByDoc.get(d.code) || 0;
          return { ...d, uploaded: count > 0, fileCount: count };
        })
      );
    } finally {
      setDetailLoading(false);
    }
  }, [loginId]);

  useEffect(() => {
    void loadShipments();
  }, [loadShipments]);

  useEffect(() => {
    void loadJobDetail(selectedJob);
  }, [selectedJob, loadJobDetail]);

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
    try {
      const res = await api.post("/api/freight/tracker/customer-create-shipment", {
        company_code: companyCode,
        loginid: loginId,
        ...form,
      });
      const createdJobNo = res.data?.data?.job_no;
      setCreateOpen(false);
      setForm({ job_type: "SI", bl_number: "", port_code: "SOH", vessel_name: "", container_no: "", is_reefer: "N", remarks: "" });
      await loadShipments(createdJobNo);
    } catch (err: any) {
      setCreateError(err?.response?.data?.message || "Unable to create shipment.");
    } finally {
      setCreating(false);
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
              Submit new shipments, upload required clearance PDFs, and track live milestone status.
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
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-white px-3.5 py-2 text-xs font-bold text-[#00378C] shadow-sm hover:bg-blue-50 cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            Create Shipment
          </button>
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
            <div className="max-h-[540px] space-y-2 overflow-y-auto pr-1">
              {filteredShipments.map((row) => {
                const isSelected = selectedJob?.JOB_NO === row.JOB_NO;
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
                      <span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${statusBadge(row.OVERALL_STATUS)}`}>
                        {row.OVERALL_STATUS || "IN_PROGRESS"}
                      </span>
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-slate-600 dark:text-slate-400">
                      <span>B/L: <strong>{row.BL_NUMBER || "—"}</strong></span>
                      <span>Mode: <strong>{row.JOB_TYPE || "SI"}</strong></span>
                      <span>Stage: <strong>{row.CURRENT_STAGE || "PENDING"}</strong></span>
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

        {/* Right: Selected Shipment Docs & Milestones */}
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
                        {selectedJob.OVERALL_STATUS || "IN_PROGRESS"}
                      </span>
                      {selectedJob.IS_REEFER === "Y" && (
                        <span className="rounded-full bg-cyan-100 px-2 py-0.5 text-[10px] font-bold text-cyan-800">Reefer / Foodstuffs</span>
                      )}
                    </div>
                    <div className="mt-1 flex flex-wrap gap-4 text-xs text-slate-500">
                      <span>Master B/L: <strong className="text-slate-800 dark:text-slate-200">{selectedJob.BL_NUMBER || "—"}</strong></span>
                      <span>Port: <strong className="text-slate-800 dark:text-slate-200">{selectedJob.PORT_CODE || "SOH"}</strong></span>
                      {selectedJob.PULL_OUT_DATE && (
                        <span>Planned Pull-out: <strong className="text-slate-800 dark:text-slate-200">{new Date(selectedJob.PULL_OUT_DATE).toLocaleDateString()}</strong></span>
                      )}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const base = JOB_TYPE_ROUTE[(selectedJob.JOB_TYPE || "SI").toUpperCase()] || "/workspace/fms/freight_sea/import";
                      navigate(`${base}?open=${encodeURIComponent(selectedJob.JOB_NO)}`);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
                  >
                    <FolderOpen className="h-3.5 w-3.5" />
                    Open Full Tracker
                  </button>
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
                          {doc.mandatory && (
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
                                L{t.FLOW_LEVEL || idx + 1}: {t.TITLE || t.TASK_TYPE}
                              </span>
                              {t.HOLD_REASON && <div className="text-[11px] text-rose-600">{t.HOLD_REASON}</div>}
                            </div>
                          </div>
                          <span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${statusBadge(st)}`}>
                            {st}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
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
          readOnly={false}
        />
      )}

      {/* Create Shipment Modal */}
      {createOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-xl dark:border-slate-800 dark:bg-slate-900">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">Create New Shipment</h3>
              <button type="button" onClick={() => setCreateOpen(false)} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 cursor-pointer">
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleCreateShipment} className="space-y-3 text-xs">
              <div>
                <label className="mb-1 block font-semibold text-slate-700 dark:text-slate-300">Shipment Mode</label>
                <select
                  value={form.job_type}
                  onChange={(e) => setForm({ ...form, job_type: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-800"
                >
                  <option value="SI">Sea Import (SI)</option>
                  <option value="AI">Air Import (AI)</option>
                  <option value="LI">Land Import (LI)</option>
                  <option value="SE">Sea Export (SE)</option>
                  <option value="AE">Air Export (AE)</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-700 dark:text-slate-300">Master B/L / AWB / Reference No *</label>
                <input
                  type="text"
                  required
                  value={form.bl_number}
                  onChange={(e) => setForm({ ...form, bl_number: e.target.value })}
                  placeholder="e.g. MSKU9876543"
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block font-semibold text-slate-700 dark:text-slate-300">Port Code</label>
                  <input
                    type="text"
                    value={form.port_code}
                    onChange={(e) => setForm({ ...form, port_code: e.target.value })}
                    placeholder="SOH / SLL / MCT"
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700 dark:text-slate-300">Container No (Optional)</label>
                  <input
                    type="text"
                    value={form.container_no}
                    onChange={(e) => setForm({ ...form, container_no: e.target.value })}
                    placeholder="e.g. MSCU1234567"
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-800"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block font-semibold text-slate-700 dark:text-slate-300">Vessel / Flight (Optional)</label>
                  <input
                    type="text"
                    value={form.vessel_name}
                    onChange={(e) => setForm({ ...form, vessel_name: e.target.value })}
                    placeholder="Vessel name"
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700 dark:text-slate-300">Cargo Classification</label>
                  <select
                    value={form.is_reefer}
                    onChange={(e) => setForm({ ...form, is_reefer: e.target.value })}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-800"
                  >
                    <option value="N">Dry / Standard</option>
                    <option value="Y">Reefer / Foodstuffs (Permits Req)</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-700 dark:text-slate-300">Notes / Instructions</label>
                <textarea
                  rows={2}
                  value={form.remarks}
                  onChange={(e) => setForm({ ...form, remarks: e.target.value })}
                  placeholder="Optional clearance notes..."
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
              {createError && <div className="rounded-lg bg-rose-50 px-3 py-2 text-rose-700">{createError}</div>}
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setCreateOpen(false)} className="rounded-lg border border-slate-200 px-3 py-2 font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer">
                  Cancel
                </button>
                <button type="submit" disabled={creating} className="rounded-lg bg-[#00378C] px-4 py-2 font-bold text-white hover:bg-[#002B70] disabled:opacity-50 cursor-pointer">
                  {creating ? "Creating..." : "Submit Shipment"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
