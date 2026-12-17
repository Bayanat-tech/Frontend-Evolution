import type { ColumnDef } from "@tanstack/react-table";
import { type ReactNode, useCallback, useEffect, useMemo, useState } from "react";
import { useLocation } from "react-router-dom";
import { ArrowLeft, ArrowRight, TrendingUp, Ban, Bell, CheckCircle2, ShieldCheck, ClipboardList, FileText, Info, PackageCheck, Plane, Plus, ReceiptText, RefreshCw, Search, Ship, Truck, WalletCards, AlertTriangle, FileCheck, Landmark, Sliders, Sparkles } from "lucide-react";
import { api } from "../../api/client";
import type { LookupRow } from "../../api/lookups";
import { Button } from "../../components/ui/Button";
import { DataTable } from "../../components/ui/DataTable";
import { FinanceListActionsMenu } from "../../components/finance/FinanceListActionsMenu";
import { exportToCsv } from "../../components/ui/ExportCSVButton";
import { Input } from "../../components/ui/Input";
import { useAuth } from "../../state/AuthContext";
import type { FreightWorkspaceTarget } from "./FreightWorkspacePage";
import { FreightJobPage } from "./FreightJobPage";
import { FreightPacklistPage } from "./FreightPacklistPage";
import { FreightJobActivitiesPage } from "./FreightJobActivitiesPage";
import { FreightJobFollowupTab } from "./FreightJobFollowupTabs";
import { FreightJobTrackingTab } from "./FreightJobTrackingTab";
import { FreightNotificationDrawer } from "./FreightNotificationDrawer";
import { FreightJobFinancialAuditDialog } from "../../components/freight/FreightJobFinancialAuditDialog";
import { FreightTrackerSettingsDialog } from "./FreightTrackerSettingsDialog";
import { FreightSmartJobCreationDialog } from "../../components/freight/FreightSmartJobCreationDialog";

type JobTab = "job" | "packlist" | "documents" | "activities" | "tracking" | "alerts" | "instructions" | "deposits";
type WorkspaceMode = "list" | "steps";

const modeLabel = {
  air: "Air",
  sea: "Sea",
  land: "Road",
};

const directionLabel = {
  import: "Import",
  export: "Export",
  reexport: "Import for Re-export",
};

const modeCode = {
  air: "A",
  sea: "S",
  land: "R",
};

const directionCode = {
  import: "IMP",
  export: "EXP",
  reexport: "IRE",
};

const modeIcon = {
  air: Plane,
  sea: Ship,
  land: Truck,
};

const tabs: { key: JobTab; label: string; icon: any; ready: boolean }[] = [
  { key: "job", label: "Job / File", icon: ClipboardList, ready: true },
  { key: "packlist", label: "Pack List", icon: PackageCheck, ready: true },
  { key: "documents", label: "Documents", icon: FileText, ready: true },
  { key: "activities", label: "Service & Activities", icon: ReceiptText, ready: true },
  { key: "tracking", label: "Live Milestones & Tracking", icon: ShieldCheck, ready: true },
];

const listingTabs = [
  { value: "in_progress", label: "In Progress" },
  { value: "confirmed", label: "Confirmed" },
  { value: "invoiced", label: "Invoiced" },
  { value: "cancel", label: "Cancelled" },
  { value: "all", label: "All" },
];

export function FreightJobWorkspacePage({ target, initialTab = "job" }: { target?: FreightWorkspaceTarget; initialTab?: JobTab }) {
  const { user } = useAuth();
  const location = useLocation();
  const userRecord = (user || {}) as Record<string, unknown>;
  const companyCode = String(userRecord.company_code || userRecord.COMPANY_CODE || "BSG");
  const [activeTab, setActiveTab] = useState<JobTab>("job");
  const [mode, setMode] = useState<WorkspaceMode>("list");
  const returnToList = useCallback(() => setMode("list"), []);
  const [rows, setRows] = useState<LookupRow[]>([]);
  const [query, setQuery] = useState("");
  const [selectedJob, setSelectedJob] = useState<LookupRow | null>(null);
  const [activeStatus, setActiveStatus] = useState("in_progress");
  const [workspaceActions, setWorkspaceActions] = useState<ReactNode>(null);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [auditJob, setAuditJob] = useState<LookupRow | null>(null);
  const [auditOpen, setAuditOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [smartDocOpen, setSmartDocOpen] = useState(false);
  const [userNav, setUserNav] = useState<{
    user_team?: string;
    user_role?: string;
    user_assigned_stage?: number | null;
    allowed_workspace_tabs?: string[];
    read_only_workspace_tabs?: string[];
    default_workspace_tab?: string;
    can_manage_settings?: boolean;
    can_create_job?: boolean;
  } | null>(null);

  useEffect(() => {
    let active = true;
    const fetchUserNav = async () => {
      try {
        const res = await api.post<{ success: boolean; data: any }>("/api/freight/tracker/user-nav", {
          company_code: companyCode,
          loginid: userRecord.loginid || userRecord.user_id || "admin",
          flow_code: "NORMAL_IMPORT",
        });
        if (active && res.data?.success && res.data?.data) {
          setUserNav(res.data.data);
        }
      } catch (err) {
        console.warn("Could not load user tracker nav:", err);
      }
    };
    void fetchUserNav();
    return () => {
      active = false;
    };
  }, [companyCode, userRecord.loginid, userRecord.user_id]);

  const visibleTabs = useMemo(() => {
    if (!userNav?.allowed_workspace_tabs || userNav.allowed_workspace_tabs.length === 0) {
      return tabs;
    }
    return tabs.filter((t) => userNav.allowed_workspace_tabs!.includes(t.key));
  }, [userNav]);

  const canCreateJob = userNav?.can_create_job === true && !!userNav?.allowed_workspace_tabs?.includes("job") && !userNav?.read_only_workspace_tabs?.includes("job");
  const canSeeFinance = !userNav?.allowed_workspace_tabs || userNav.allowed_workspace_tabs.includes("activities");

  const openFinancialAudit = (row: LookupRow) => {
    setAuditJob(row);
    setAuditOpen(true);
  };
  const targetMode = (target?.mode || "air") as keyof typeof modeLabel;
  const targetDirection = (target?.direction || "import") as keyof typeof directionLabel;
  const freightSearchRecord = (location.state as { freightSearchRecord?: LookupRow } | null)?.freightSearchRecord;
  const openRecordNo = new URLSearchParams(location.search).get("open") || "";
  const loadRows = useCallback(async () => {
    setLoading(true);
    setMessage("");
    try {
      const response = await api.post<{ success?: boolean; data?: LookupRow[] }>("/api/freight/job/list", {
        company_code: companyCode,
        transport_mode: modeCode[targetMode],
        job_type: directionCode[targetDirection],
        search: query,
      });
      setRows((response.data.data || []).map(normalizeLookupRow));
    } catch (error: any) {
      setRows([]);
      setMessage(error?.response?.data?.details || error?.response?.data?.message || "Unable to load Freight jobs.");
    } finally {
      setLoading(false);
    }
  }, [companyCode, query, targetDirection, targetMode]);

  useEffect(() => {
    if (mode === "list") void loadRows();
  }, [loadRows, mode]);

  useEffect(() => {
    setActiveTab("job");
    setMode("list");
    setSelectedJob(null);
  }, [initialTab, targetDirection, targetMode]);

  useEffect(() => {
    if (!userNav?.allowed_workspace_tabs || userNav.allowed_workspace_tabs.length === 0) return;
    if (!userNav.allowed_workspace_tabs.includes(activeTab)) {
      setActiveTab((userNav.default_workspace_tab as JobTab) || (userNav.allowed_workspace_tabs[0] as JobTab));
    }
  }, [activeTab, userNav]);

  useEffect(() => {
    if (!openRecordNo) return;
    if (text(freightSearchRecord || {}, "record_type").toUpperCase() !== "JOB") return;
    const prinCode = text(freightSearchRecord || {}, "prin_code");
    if (!prinCode) return;
    openSteps(normalizeLookupRow({
      company_code: companyCode,
      prin_code: prinCode,
      job_no: openRecordNo,
    }), (userNav?.default_workspace_tab as JobTab) || "job");
  }, [companyCode, freightSearchRecord, openRecordNo, userNav?.default_workspace_tab]);

  const columns = useMemo<ColumnDef<LookupRow>[]>(() => [
    {
      accessorKey: "job_no",
      header: "Job No",
      size: 130,
      cell: ({ row }) => (
        <button type="button" className="freight-table-link font-semibold text-primary hover:underline" onClick={() => openSteps(row.original, (userNav?.default_workspace_tab as JobTab) || "job")}>
          {text(row.original, "job_no")}
        </button>
      ),
    },
    { accessorKey: "job_date", header: "Date", size: 110, cell: ({ row }) => formatDate(text(row.original, "job_date")) },
    { accessorKey: "prin_code", header: "Principal", size: 100 },
    { accessorKey: "prin_name", header: "Principal Name", size: 240 },
    { accessorKey: "doc_ref", header: targetMode === "air" ? "MAWB" : "BL / Doc Ref", size: 145 },
    { accessorKey: "hawb", header: targetMode === "air" ? "HAWB" : "House Ref", size: 130 },
    { accessorKey: "port_code_name", header: "Origin", size: 90, cell: ({ row }) => text(row.original, "port_code_name") || text(row.original, "port_code") },
    { accessorKey: "destination_name", header: "Destination", size: 115, cell: ({ row }) => text(row.original, "destination_port_name") || text(row.original, "destination_port") },
    { accessorKey: "invoice_date", header: "Invoice", size: 100, cell: ({ row }) => text(row.original, "invoice_date") ? <StatusChip tone="green" label="Invoiced" /> : <StatusChip tone="slate" label="Pending" /> },
    {
      id: "milestone_stage",
      header: "Live Milestone",
      size: 140,
      cell: ({ row }) => {
        const stage = text(row.original, "current_stage");
        const level = text(row.original, "current_level");
        const status = text(row.original, "tracker_status");
        if (!stage) {
          return (
            <button
              type="button"
              onClick={() => openSteps(row.original, "tracking")}
              className="text-[11px] font-semibold text-blue-600 hover:underline cursor-pointer"
            >
              + Start Tracking
            </button>
          );
        }
        return (
          <button
            type="button"
            onClick={() => openSteps(row.original, "tracking")}
            className="flex items-center gap-1.5 cursor-pointer text-left"
          >
            <span
              className={`px-2 py-0.5 rounded-md text-[10.5px] font-bold ${
                status === "COMPLETED"
                  ? "bg-emerald-100 text-emerald-800"
                  : status === "ON_HOLD"
                  ? "bg-amber-100 text-amber-900 border border-amber-300"
                  : "bg-blue-100 text-[#00378C]"
              }`}
            >
              L{level || "1"}: {stage.replace(/_/g, " ")}
            </span>
          </button>
        );
      },
    },
    {
      id: "operational_risk",
      header: "Operational Alerts",
      size: 150,
      cell: ({ row }) => {
        const onHoldCount = Number(text(row.original, "on_hold_count") || "0");
        const holdEntity = text(row.original, "active_hold_entity");
        const doDaysStr = text(row.original, "do_days_left");
        const missingDocs = Number(text(row.original, "missing_mandatory_docs") || "0");

        const hasDo = Boolean(doDaysStr);
        const doDays = hasDo ? Number(doDaysStr) : null;

        return (
          <div className="flex flex-wrap items-center gap-1">
            {onHoldCount > 0 && (
              <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-amber-100 text-amber-900 border border-amber-300 shadow-2xs">
                ⚠️ HELD: {holdEntity || "Review"}
              </span>
            )}
            {doDays !== null && (
              <span
                className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                  doDays < 0
                    ? "bg-rose-100 text-rose-800 border border-rose-300 animate-pulse"
                    : doDays <= 3
                    ? "bg-amber-100 text-amber-800 border border-amber-300 animate-pulse"
                    : "bg-emerald-50 text-emerald-700 border border-emerald-200"
                }`}
              >
                DO: {doDays < 0 ? `${Math.abs(doDays)}d Expired` : `${doDays}d Left`}
              </span>
            )}
            {missingDocs > 0 && (
              <span className="px-1.5 py-0.5 rounded-md text-[9.5px] font-semibold bg-rose-50 text-rose-700 border border-rose-200">
                {missingDocs} Req Docs
              </span>
            )}
            {onHoldCount === 0 && (doDays === null || doDays > 3) && missingDocs === 0 && (
              <span className="text-[11px] text-emerald-600 font-medium flex items-center gap-0.5">
                <CheckCircle2 size={12} /> Clear
              </span>
            )}
          </div>
        );
      },
    },
    { accessorKey: "canceled", header: "Status", size: 85, cell: ({ row }) => text(row.original, "canceled") === "Y" ? <StatusChip tone="red" label="Cancelled" /> : <StatusChip tone="green" label="Open" /> },
    {
      id: "actions",
      header: "Actions",
      size: 180,
      enableColumnFilter: false,
      cell: ({ row }) => {
        const isConfirmed =
          text(row.original, "confirmed") === "Y" ||
          Boolean(text(row.original, "confirm_date")) ||
          Boolean(text(row.original, "invoice_date")) ||
          text(row.original, "completed") === "Y";

        return (
          <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
            {canSeeFinance && (
              <button
                type="button"
                disabled={!isConfirmed}
                onClick={() => openFinancialAudit(row.original)}
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-bold transition-all shadow-2xs border ${
                  isConfirmed
                    ? "border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 cursor-pointer"
                    : "border-slate-200 bg-slate-100 text-slate-400 cursor-not-allowed opacity-60"
                }`}
                title={
                  isConfirmed
                    ? "Open Financial Audit 360°"
                    : "Job must be Confirmed to view Financial 360°"
                }
              >
                <TrendingUp size={11} className={isConfirmed ? "text-emerald-700" : "text-slate-400"} />
                <span>Financial 360°</span>
              </button>
            )}
            <Button
              type="button"
              size="sm"
              variant="ghost"
              className="freight-table-text-action h-6 px-1.5 text-xs text-slate-600 hover:text-slate-900"
              onClick={() => openSteps(row.original, (userNav?.default_workspace_tab as JobTab) || "job")}
            >
              Steps <ArrowRight size={13} />
            </Button>
          </div>
        );
      },
    },
  ], [targetMode, canSeeFinance, userNav]);

  const health = useMemo(() => buildHealth(rows), [rows]);
  const filteredRows = useMemo(() => rows.filter((row) => filterJobByStatus(row, activeStatus)), [activeStatus, rows]);
  const selectedJobReadOnly = isClosedJob(selectedJob);
  const selectedJobBillingReadOnly = isBillingLockedJob(selectedJob);

  useEffect(() => {
    setWorkspaceActions(null);
  }, [activeTab]);

  function openSteps(row: LookupRow | null, tab?: JobTab) {
    setSelectedJob(row ? normalizeLookupRow(row) : null);
    const fallbackTab = (userNav?.default_workspace_tab as JobTab) || (userNav?.allowed_workspace_tabs?.[0] as JobTab) || "job";
    const requestedTab = tab || fallbackTab;
    const isAllowed = !userNav?.allowed_workspace_tabs || userNav.allowed_workspace_tabs.includes(requestedTab);
    const targetTab = isAllowed ? requestedTab : fallbackTab;
    setActiveTab(targetTab);
    setMode("steps");
  }

  useEffect(() => {
    if (userNav?.allowed_workspace_tabs && userNav.allowed_workspace_tabs.length > 0) {
      if (!userNav.allowed_workspace_tabs.includes(activeTab)) {
        const fallback = (userNav.default_workspace_tab as JobTab) || (userNav.allowed_workspace_tabs[0] as JobTab) || "tracking";
        setActiveTab(fallback);
      }
    }
  }, [userNav, activeTab]);

  if (mode === "list") {
    return (
      <section className="freight-workspace-ui freight-list-screen freight-job-list-screen grid gap-2">
        <div className="flex flex-wrap items-center gap-1.5 pb-1">
          {listingTabs.map((tab) => {
            const count = rows.filter((row) => filterJobByStatus(row, tab.value)).length;
            const active = activeStatus === tab.value;
            return (
              <button
                key={tab.value}
                type="button"
                onClick={() => setActiveStatus(tab.value)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium transition-all cursor-pointer ${
                  active
                    ? "bg-[#00378C] text-white shadow-sm font-semibold"
                    : "border border-border bg-card text-foreground hover:bg-secondary"
                }`}
              >
                <span>{tab.label}</span>
                <span className={`rounded-full px-1.5 py-0.2 text-[10px] font-bold ${active ? "bg-white/20 text-white" : "bg-muted text-muted-foreground"}`}>
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        <DataTable
          columns={columns}
          data={filteredRows}
          actionButton={
            <div className="flex items-center gap-2">
              <FreightNotificationDrawer />
              {canCreateJob && (
                <button
                  type="button"
                  onClick={() => setSmartDocOpen(true)}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-blue-200 bg-gradient-to-r from-blue-50 to-indigo-50 text-blue-700 hover:from-blue-100 hover:to-indigo-100 dark:from-blue-950/40 dark:to-indigo-950/40 dark:text-blue-300 dark:border-blue-800 transition-all text-xs font-semibold shadow-xs cursor-pointer"
                  title="Upload shipping document PDF to extract B/L, containers, and create verified job"
                >
                  <Sparkles size={14} className="text-blue-600 dark:text-blue-400" />
                  <span>Smart PDF Ingestion</span>
                </button>
              )}

              {userNav?.can_manage_settings && (
                <button
                  type="button"
                  onClick={() => setSettingsOpen(true)}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-border bg-card hover:bg-secondary transition-all text-xs font-medium cursor-pointer text-foreground shadow-xs"
                  title="Configure Company Workflow & Notification Settings"
                >
                  <Sliders size={14} className="text-blue-600 dark:text-blue-400" />
                  <span>Workflow & Alerts</span>
                </button>
              )}
              {canCreateJob && (
                <button
                  type="button"
                  onClick={() => openSteps(null, "job")}
                  className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-primary text-primary-foreground hover:opacity-90 transition-all text-xs font-medium shadow-sm cursor-pointer"
                >
                  <Plus size={14} />
                  Add Job
                </button>
              )}
              <FinanceListActionsMenu onExport={() => exportToCsv(filteredRows.map(row => Object.fromEntries(Object.entries(row).map(([key, value]) => [key.toLowerCase(), value]))), columns, `freight-${targetMode}-${targetDirection}-jobs.csv`)} onRefresh={() => void loadRows()} />
            </div>
          }
          loading={loading}
          searchValue={query}
          onSearchChange={setQuery}
          searchPlaceholder="Filter visible jobs..."
          height="calc(100dvh - 180px)"
          minWidth={1320}
          density="grid"
          enablePagination
          pageSize={25}
          enableExport={false}
          exportFilename={`freight-${targetMode}-${targetDirection}-jobs.csv`}
          onRowClick={(row) => openSteps(row, (userNav?.default_workspace_tab as JobTab) || "job")}
          rowClassName={(row) =>
            text(row, "canceled") === "Y"
              ? "bg-red-50/70"
              : text(row, "invoice_date")
                ? "bg-emerald-50/70"
                : "bg-blue-50/50"
          }
        />

        <FreightTrackerSettingsDialog
          open={settingsOpen}
          onClose={() => {
            setSettingsOpen(false);
            void loadRows();
          }}
        />

        <FreightSmartJobCreationDialog
          open={smartDocOpen}
          onClose={() => {
            setSmartDocOpen(false);
            void loadRows();
          }}
          onJobCreated={() => {
            void loadRows();
          }}
        />

        {auditJob && (
          <FreightJobFinancialAuditDialog
            open={auditOpen}
            onClose={() => {
              setAuditOpen(false);
              setAuditJob(null);
            }}
            companyCode={companyCode}
            prinCode={text(auditJob, "prin_code")}
            jobNo={text(auditJob, "job_no")}
            prinName={text(auditJob, "prin_name")}
            jobDate={text(auditJob, "job_date")}
            transportMode={targetMode}
            confirmedDate={text(auditJob, "confirm_date")}
            invoicedDate={text(auditJob, "invoice_date")}
          />
        )}
      </section>
    );
  }

  const WorkspaceModeIcon = modeIcon[targetMode] || Plane;

  return (
    <section className="freight-workspace-ui freight-module-surface">
      <div className="freight-ops-toolbar freight-ops-toolbar-compact freight-ops-toolbar-document">
        <div className="freight-workspace-header-shell">
          <div className="freight-workspace-title-cluster">
            <button type="button" onClick={returnToList} aria-label="Back to job list" title="Back to job list" className="freight-back-button"><ArrowLeft size={18} /></button>
            <div className={`freight-workspace-mode-mark mode-${modeCode[targetMode].toLowerCase()}`} aria-hidden="true">
              <WorkspaceModeIcon size={30} strokeWidth={1.5} />
            </div>
            {/* <div className="freight-workspace-title-block">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="m-0 text-[20px] font-bold leading-tight text-foreground">
                  {selectedJob ? "Job" : "New Job"}
                </h1>
                {selectedJob && (
                  <>
                    <span className="inline-flex items-center gap-1 rounded-md border border-[#f59e0b] bg-[#fef3c7] px-3 py-0.5 font-mono text-sm font-bold text-[#78350f] shadow-xs">
                      {text(selectedJob, "job_no")}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-md border border-[#f59e0b] bg-[#fef3c7] px-2.5 py-0.5 font-mono text-xs font-bold text-[#78350f] shadow-xs">
                      {formatDate(text(selectedJob, "job_date"))}
                    </span>
                  </>
                )}  
              </div>
              <p className="m-0 text-xs font-semibold text-slate-600 freight-workspace-mode-subtitle">
                {modeLabel[targetMode]} Freight &bull; {directionLabel[targetDirection]}
              </p>
            </div> */}
            <div className="flex flex-wrap items-center gap-2">
  <h1 className="m-0 text-[16px] font-bold leading-tight text-foreground">
  {modeLabel[targetMode]} {directionLabel[targetDirection]} Job
</h1>
  <span className="freight-doc-pill">
    JOB NO - <b>{selectedJob ? text(selectedJob, "job_no") : "NEW"}</b>
  </span>
  <span className="freight-doc-pill">
    DATE - <b>{formatDate(text(selectedJob, "job_date")) || new Date().toLocaleDateString("en-GB")}</b>
  </span>
</div>
          </div>
          <div className="freight-workspace-command-slot">{workspaceActions}</div>
          <div className="freight-workspace-tabs">
            {visibleTabs.map((tab, idx) => {
              const Icon = tab.icon;
              const active = activeTab === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  className={`freight-workspace-tab ${active ? "active" : ""}`}
                  disabled={tab.key !== "job" && tab.key !== "tracking" && !text(selectedJob || {}, "job_no")}
                  title={tab.key !== "job" && tab.key !== "tracking" && !text(selectedJob || {}, "job_no") ? "Save the job first to continue" : tab.label}
                  aria-pressed={active}
                  onClick={() => setActiveTab(tab.key)}
                >
                  <Icon size={14} className={active ? "text-primary" : "text-muted-foreground"} />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {activeTab === "job" && (
        <FreightJobPage
          target={target}
          initialJob={selectedJob}
          startMode="editor"
          readOnly={selectedJobReadOnly || Boolean(userNav?.read_only_workspace_tabs?.includes("job"))}
          onEmbeddedActionsChange={setWorkspaceActions}
          onEmbeddedList={returnToList}
          onJobSaved={(job) => setSelectedJob(normalizeLookupRow(job))}
        />
      )}
      {activeTab === "packlist" && (
        <FreightPacklistPage
          target={target}
          initialJob={selectedJob}
          startMode="editor"
          screen="packlist"
          readOnly={selectedJobReadOnly || Boolean(userNav?.read_only_workspace_tabs?.includes("packlist"))}
          onEmbeddedActionsChange={setWorkspaceActions}
          onEmbeddedList={returnToList}
        />
      )}
      {activeTab === "alerts" && <FreightJobFollowupTab target={target} kind="alerts" initialJob={selectedJob} readOnly={selectedJobReadOnly} onEmbeddedActionsChange={setWorkspaceActions} onEmbeddedList={returnToList} />}
      {activeTab === "instructions" && <FreightJobFollowupTab target={target} kind="instructions" initialJob={selectedJob} readOnly={selectedJobReadOnly} onEmbeddedActionsChange={setWorkspaceActions} onEmbeddedList={returnToList} />}
      {activeTab === "documents" && <FreightJobFollowupTab target={target} kind="documents" initialJob={selectedJob} readOnly={selectedJobReadOnly} onEmbeddedActionsChange={setWorkspaceActions} onEmbeddedList={returnToList} />}
      {activeTab === "deposits" && <FreightJobFollowupTab target={target} kind="deposits" initialJob={selectedJob} readOnly={selectedJobBillingReadOnly} onEmbeddedActionsChange={setWorkspaceActions} onEmbeddedList={returnToList} />}
      {activeTab === "activities" && <FreightJobActivitiesPage target={target} initialJob={selectedJob} startMode={selectedJob ? "editor" : "list"} screen="activities" readOnly={selectedJobBillingReadOnly} onEmbeddedActionsChange={setWorkspaceActions} onEmbeddedList={returnToList} />}
      {activeTab === "tracking" && (
        <FreightJobTrackingTab
          target={target}
          initialJob={selectedJob}
          readOnly={selectedJobReadOnly}
          onEmbeddedActionsChange={setWorkspaceActions}
          onEmbeddedList={returnToList}
        />
      )}

    </section>
  );
}

function StatusChip({ tone, label }: { tone: "green" | "red" | "slate"; label: string }) {
  const cls = tone === "green"
    ? "border-emerald-200 bg-emerald-50 text-emerald-700"
    : tone === "red"
      ? "border-red-200 bg-red-50 text-red-700"
      : "border-slate-200 bg-slate-50 text-slate-700";
  return <span className={`rounded border px-2 py-0 text-[10.5px] leading-tight font-medium ${cls}`}>{label}</span>;
}

function filterJobByStatus(row: LookupRow, tab: string) {
  const cancelled = text(row, "canceled") === "Y";
  const invoiced = Boolean(text(row, "invoice_date"));
  const confirmed = Boolean(text(row, "confirm_date"));
  if (tab === "cancel") return cancelled;
  if (tab === "invoiced") return !cancelled && invoiced;
  if (tab === "confirmed") return !cancelled && confirmed && !invoiced;
  if (tab === "in_progress") return !cancelled && !confirmed && !invoiced;
  return true;
}

function isClosedJob(row: LookupRow | null | undefined) {
  if (!row) return false;
  return Boolean(
    isTruthy(text(row, "canceled")) ||
    isTruthy(text(row, "invoiced")) ||
    isTruthy(text(row, "completed")) ||
    text(row, "invoice_date") ||
    text(row, "complete_date")
  );
}

/**
 * Finance & billing (Service & Activities / Deposits) remain editable after operational DC completion
 * until an Invoice is actually generated or the job is cancelled.
 */
function isBillingLockedJob(row: LookupRow | null | undefined) {
  if (!row) return false;
  return Boolean(
    isTruthy(text(row, "canceled")) ||
    isTruthy(text(row, "invoiced")) ||
    text(row, "invoice_date")
  );
}

function isTruthy(value: string) {
  return ["Y", "YES", "TRUE", "1"].includes(value.trim().toUpperCase());
}

function buildHealth(rows: LookupRow[]) {
  const open = rows.filter((row) => text(row, "canceled") !== "Y").length;
  const pendingInvoice = rows.filter((row) => text(row, "canceled") !== "Y" && !text(row, "invoice_date")).length;
  const cancelled = rows.filter((row) => text(row, "canceled") === "Y").length;
  return {
    open,
    pendingInvoice,
    cancelled,
    smartText: pendingInvoice > 0 ? `${pendingInvoice} Follow-up` : "Clear",
  };
}

function smartAdvice(health: ReturnType<typeof buildHealth>) {
  if (health.pendingInvoice > 0) return "Review open jobs without invoice date, then complete cost sheet and documents before close.";
  if (health.cancelled > 0) return "Cancelled jobs are excluded from active flow. Use reports to audit them when needed.";
  return "No urgent job gaps found for this list.";
}

// function normalizeLookupRow(row: LookupRow) {
//   return Object.fromEntries(Object.entries(row || {}).map(([key, value]) => [key.toUpperCase(), value])) as LookupRow;
// }

function normalizeLookupRow(row: LookupRow) {
  const next: LookupRow = {};
  Object.entries(row || {}).forEach(([key, value]) => {
    next[key.toUpperCase()] = value;
    next[key.toLowerCase()] = value;
  });
  return next;
}

function text(row: LookupRow | null | undefined, key: string) {
  if (!row) return "";
  const value = row[key] ?? row[key.toUpperCase()] ?? row[key.toLowerCase()];
  if (value === null || value === undefined) return "";
  return String(value).trim();
}

function formatDate(value: string) {
  if (!value) return "";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString("en-GB");
}
