import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Building2,
  Calendar,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock,
  Copy,
  ExternalLink,
  Eye,
  FileCheck,
  FileSpreadsheet,
  FileText,
  Info,
  Landmark,
  Layers,
  Lock,
  Mail,
  PackageCheck,
  Paperclip,
  Plane,
  Plus,
  RefreshCw,
  Scissors,
  Send,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Ship,
  Sparkles,
  Trash2,
  Truck,
  Unlock,
  Upload,
  UserCheck,
  Warehouse,
  X,
} from "lucide-react";
import { api } from "../../api/client";
import type { LookupRow } from "../../api/lookups";
import { useToast } from "../../components/ui/AlertToast";
import { useAuth } from "../../state/AuthContext";
import type { FreightWorkspaceTarget } from "./FreightWorkspacePage";
import { FreightAttachmentDialog } from "./FreightAttachmentDialog";
import { FreightPdfSplitDialog } from "../../components/freight/FreightPdfSplitDialog";
import { FreightTrackerSettingsDialog } from "./FreightTrackerSettingsDialog";
import { FreightDatePicker, FreightDateTimePicker } from "../../components/freight/FreightDatePicker";

// ── Date Formatting Helpers (ERP Standard DD/MM/YYYY) ────────────────────────

function normalizeDateValue(value?: string | null): string {
  if (!value) return "";
  const str = String(value).trim();
  if (!str) return "";
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) return str;
  const match = str.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (match) {
    return `${match[1]}-${match[2].padStart(2, "0")}-${match[3].padStart(2, "0")}`;
  }
  const d = new Date(str);
  if (!isNaN(d.getTime())) {
    return d.toISOString().slice(0, 10);
  }
  return str.slice(0, 10);
}

function formatTrackingDate(val?: string | null): string {
  if (!val) return "—";
  const str = String(val).trim();
  if (!str || str === "—") return "—";
  const match = str.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (match) {
    return `${match[3].padStart(2, "0")}/${match[2].padStart(2, "0")}/${match[1]}`;
  }
  const d = new Date(str);
  if (!isNaN(d.getTime())) {
    const pad = (n: number) => String(n).padStart(2, "0");
    return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;
  }
  return str.slice(0, 10);
}

function formatTrackingDateTime(val?: string | null): string {
  if (!val) return "—";
  const str = String(val).trim();
  if (!str || str === "—") return "—";
  const match = str.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?:[T\s](\d{1,2}):(\d{1,2}))?/);
  if (match) {
    const d = match[3].padStart(2, "0");
    const m = match[2].padStart(2, "0");
    const y = match[1];
    const time = match[4] ? ` ${match[4].padStart(2, "0")}:${match[5].padStart(2, "0")}` : "";
    return `${d}/${m}/${y}${time}`;
  }
  const d = new Date(str);
  if (!isNaN(d.getTime())) {
    const pad = (n: number) => String(n).padStart(2, "0");
    return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }
  return str.slice(0, 16);
}

// ── Types ────────────────────────────────────────────────────────────────────

export interface NavTabConfig {
  flow_level: number;
  tab_id: string;
  task_type: string;
  form_template?: string;
  required_fields?: string[];
  title: string;
  subtitle: string;
  icon: string;
  url_path: string;
  description: string;
  serial_no: number;
  canView: boolean;
  canEdit: boolean;
  canUpload: boolean;
  canDelete: boolean;
  isReadOnly: boolean;
  isMandatory: boolean;
  assignedRole: string | null;
}

export interface TrkShipmentHeader {
  COMPANY_CODE: string;
  PRIN_CODE: string;
  JOB_NO: string;
  BL_NUMBER?: string | null;
  DOC_REF?: string | null;
  JOB_FLAG?: string | null;
  INVOICE_NUMBER?: string | null;
  FLOW_CODE: string;
  TOTAL_LEVELS: number;
  CURRENT_LEVEL: number;
  CURRENT_STAGE: string;
  OVERALL_STATUS: string;
  DO_VALIDITY_DATE?: string | null;
  PLANNED_PULL_OUT?: string | null;
  IS_DRY?: string | null;
  IS_IMPORTANT?: string | null;
  PERMIT_NOT_REQUIRED?: string | null;
  PERMIT_REF?: string | null;
  PERMIT_STATUS?: string | null;
  BAYAN_NO?: string | null;
  BAYAN_DATE?: string | null;
  CUSTOMS_RELEASE_STATUS?: string | null;
  BAYAN_DUTY_PAID?: string | null;
  SEAL_INSPECT_STATUS?: string | null;
  GATE_PASS_STAMPED?: string | null;
  DC_REMARK?: string | null;
  OFFLOADED_DATE?: string | null;
  JOB_DATE?: string | null;
  JOB_TYPE?: string | null;
  TRANSPORT_MODE?: string | null;
  PORT_CODE?: string | null;
  DESTINATION_PORT?: string | null;
  PRIN_NAME?: string | null;
  CUST_NAME?: string | null;
  DELIVERY_PLACE?: string | null;
  COMPLETED?: string | null;
  CREATED_BY?: string | null;
  CREATED_DT?: string | null;
}

export interface TrkTask {
  FLOW_LEVEL: number;
  TASK_TYPE: string;
  ASSIGNED_TEAM: string;
  STATUS: "IN_PROGRESS" | "ON_HOLD" | "COMPLETED";
  HOLD_ENTITY: string | null;
  HOLD_REASON: string | null;
  HOLD_REMARK: string | null;
  RELEASE_REMARK: string | null;
  DUE_AT: string | null;
  COMPLETED_BY: string | null;
  COMPLETED_DT: string | null;
}

export interface TrkContainer {
  CONTAINER_ID?: string | null;
  CONTAINER_NO?: string;
  CONTAINER_NUMBER?: string;
  CONTN_TYPE?: string | null;
  CONTAINER_TYPE?: string | null;
  SEAL_NO?: string | null;
  STATUS: "PENDING" | "ASSIGNED" | "IN_TRANSIT" | "PULLED_OUT" | "ARRIVED" | "BREAKDOWN" | "AT_DC" | "OFFLOADED" | "RETURNED";
  TRUCK_PLATE?: string | null;
  TRUCK_PLATE_NUMBER?: string | null;
  DRIVER_NAME?: string | null;
  DRIVER_PHONE?: string | null;
  EXPECTED_ARRIVAL?: string | null;
  OFFLOADED_AT?: string | null;
  OFFLOADED_BY?: string | null;
  REMARK?: string | null;
}

export interface TrkEvent {
  EVENT_TYPE: string;
  STAGE_FROM: string | null;
  STAGE_TO: string | null;
  ACTOR_ID: string;
  ACTOR_NAME?: string | null;
  REMARK: string | null;
  CREATED_DT: string;
}

export interface TrkStats {
  totalTasks: number;
  completedTasks: number;
  onHoldTasks: number;
  progressPercent: number;
}

// ── Hold Reference Dictionaries ──────────────────────────────────────────────

const ENTITY_OPTIONS = [
  { value: "SHIPPING_LINE", label: "Shipping Line / Agent" },
  { value: "ROP", label: "Royal Oman Police (ROP)" },
  { value: "MOAF", label: "Ministry of Agriculture & Fisheries (MOAF)" },
  { value: "PORT", label: "Port Authorities / Customs" },
  { value: "OTHER", label: "Other External Party" },
];

const HOLD_REASONS_MAP: Record<string, { value: string; label: string }[]> = {
  SHIPPING_LINE: [
    { value: "SL_DO_NOT_SENT", label: "Delivery Order (DO) Not Released / Sent" },
    { value: "SL_DO_EXPIRED_REVALIDATING", label: "DO Expired - Under Revalidation" },
    { value: "SL_MANIFEST_NOT_UPLOADED", label: "Shipping Line Manifest Not Uploaded" },
    { value: "SL_DOCUMENTATION_ISSUE", label: "Discrepancy in Shipping Line Docs" },
    { value: "OTHER", label: "Other Shipping Line Issue" },
  ],
  ROP: [
    { value: "ROP_APPROVAL_PENDING", label: "Police Inspection / Security Clearance Pending" },
    { value: "ROP_CCRO_ISSUE", label: "Customs Container Seal / Inspection Discrepancy" },
    { value: "OTHER", label: "Other ROP Hold" },
  ],
  MOAF: [
    { value: "MOAF_APPROVAL_PENDING", label: "Agricultural / Food Health Inspection Pending" },
    { value: "MOAF_SAMPLE_TESTING", label: "Laboratory Sample Testing In Progress" },
    { value: "OTHER", label: "Other Ministry Hold" },
  ],
  PORT: [
    { value: "PORT_AWAITING_CCRO", label: "Port Gate Awaiting CCRO Verification" },
    { value: "PORT_REJECTED_ROP_ISSUE", label: "Port Rejected Gate Pass - Seal Mismatch" },
    { value: "PORT_REJECTED_SL_ISSUE", label: "Port Hold on Shipping Line Charges" },
    { value: "OTHER", label: "Other Port Gate Hold" },
  ],
  OTHER: [
    { value: "CUSTOMER_APPROVAL_PENDING", label: "Customer Decision / Payment Pending" },
    { value: "DOCUMENT_CLARIFICATION", label: "Clarification on Original Bill of Lading" },
    { value: "OTHER", label: "General Operational Hold" },
  ],
};

const TASK_ICONS: Record<string, typeof FileText> = {
  FFD_REVIEW: FileCheck,
  PRO_PERMITS: ShieldCheck,
  CUSTOMS_BAYAN: Landmark,
  SHIPPING_LINE_DO: Ship,
  CCRO: Lock,
  TRANSPORT: Truck,
  DC_OFFLOAD: Warehouse,
};

// ── Component ────────────────────────────────────────────────────────────────

export function FreightJobTrackingTab({
  initialJob,
  target,
  readOnly = false,
  onEmbeddedActionsChange,
  onEmbeddedList,
}: {
  initialJob: LookupRow | null;
  target?: FreightWorkspaceTarget;
  readOnly?: boolean;
  onEmbeddedActionsChange?: (actions: React.ReactNode | null) => void;
  onEmbeddedList?: () => void;
}) {
  const { user } = useAuth();
  const { toast } = useToast();
  const userRecord = (user || {}) as Record<string, unknown>;
  const companyCode = String(userRecord.company_code || userRecord.COMPANY_CODE || "BSG");
  const prinCode = String(initialJob?.PRIN_CODE || initialJob?.prin_code || "");
  const jobNo = String(initialJob?.JOB_NO || initialJob?.job_no || "");
  const loginId = String(userRecord.loginid || userRecord.LOGINID || userRecord.user_id || "ADMIN");

  // State
  const [loading, setLoading] = useState(false);
  const [initializing, setInitializing] = useState(false);
  const [updating, setUpdating] = useState(false);
  const [activeLevel, setActiveLevel] = useState<number>(1);
  const [bottomTab, setBottomTab] = useState<"containers" | "audit">("containers");
  const [copiedField, setCopiedField] = useState<string | null>(null);

  // Navigation & Config
  const [navConfig, setNavConfig] = useState<{
    company_code: string;
    flow_code: string;
    last_level: number;
    user_team?: string;
    user_role?: string;
    user_assigned_stage?: number | null;
    customer_code?: string | null;
    customer_name?: string | null;
    allowed_workspace_tabs?: string[];
    read_only_workspace_tabs?: string[];
    default_workspace_tab?: string;
    can_manage_settings?: boolean;
    activeTabs: NavTabConfig[];
    hiddenTabs: NavTabConfig[];
  } | null>(null);

  // Tracking Live Data
  const [header, setHeader] = useState<TrkShipmentHeader | null>(null);
  const [tasks, setTasks] = useState<TrkTask[]>([]);
  const [containers, setContainers] = useState<TrkContainer[]>([]);
  const [events, setEvents] = useState<TrkEvent[]>([]);
  const [jobDocs, setJobDocs] = useState<LookupRow[]>([]);
  const [stats, setStats] = useState<TrkStats>({
    totalTasks: 7,
    completedTasks: 0,
    onHoldTasks: 0,
    progressPercent: 0,
  });

  // Hold Modal State
  const [holdModalOpen, setHoldModalOpen] = useState(false);
  const [holdEntity, setHoldEntity] = useState("SHIPPING_LINE");
  const [holdReason, setHoldReason] = useState("");
  const [holdRemark, setHoldRemark] = useState("");

  // Release Hold Modal State
  const [releaseModalOpen, setReleaseModalOpen] = useState(false);
  const [releaseRemark, setReleaseRemark] = useState("");

  // Attachments Dialog
  const [attachmentOpen, setAttachmentOpen] = useState(false);
  const [splitPdfOpen, setSplitPdfOpen] = useState(false);
  const [pdfModalOpen, setPdfModalOpen] = useState(false);
  const [pdfModalUrl, setPdfModalUrl] = useState("");
  const [pdfModalTitle, setPdfModalTitle] = useState("");

  const openDocViewer = (title: string, rawUrl: string) => {
    let finalUrl = (rawUrl || "").trim();
    if (finalUrl && !finalUrl.startsWith("http://") && !finalUrl.startsWith("https://") && !finalUrl.startsWith("blob:")) {
      const cleanPath = finalUrl.startsWith("/") ? finalUrl : "/" + finalUrl;
      finalUrl = "http://localhost:3500" + cleanPath;
    }
    setPdfModalTitle(title);
    setPdfModalUrl(finalUrl);
    setPdfModalOpen(true);
  };
  const [attachmentContextDocNr, setAttachmentContextDocNr] = useState("");

  // Mail & Admin Settings Dialog
  const [settingsOpen, setSettingsOpen] = useState(false);

  // Editable Form Inputs per Level
  const [isDry, setIsDry] = useState(false);
  const [isImportant, setIsImportant] = useState(false);
  const [plannedPullOut, setPlannedPullOut] = useState("");
  const [permitRef, setPermitRef] = useState("");
  const [permitNotRequired, setPermitNotRequired] = useState(false);
  const [bayanNo, setBayanNo] = useState("");
  const [bayanDate, setBayanDate] = useState("");
  const [customsStatus, setCustomsStatus] = useState("PENDING");
  const [doValidityDate, setDoValidityDate] = useState("");
  const [dcRemark, setDcRemark] = useState("");
  const draftLoadedRef = useRef<string>("");
  const draftKey = jobNo ? `trk_draft_${companyCode}_${jobNo}` : "";

  // Persist unsaved stage field edits across workspace tab switches / refreshes
  useEffect(() => {
    if (!draftKey || draftLoadedRef.current !== draftKey) return;
    try {
      sessionStorage.setItem(
        draftKey,
        JSON.stringify({
          isDry,
          isImportant,
          plannedPullOut,
          permitRef,
          permitNotRequired,
          bayanNo,
          bayanDate,
          customsStatus,
          doValidityDate,
          dcRemark,
        })
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [
    draftKey,
    isDry,
    isImportant,
    plannedPullOut,
    permitRef,
    permitNotRequired,
    bayanNo,
    bayanDate,
    customsStatus,
    doValidityDate,
    dcRemark,
  ]);

  // Stage-Gated Document Verification Modal
  const [docWarningModalOpen, setDocWarningModalOpen] = useState(false);
  const [missingDocNotice, setMissingDocNotice] = useState<{ docName: string; docCode: string } | null>(null);

  // Assign Truck Modal
  const [assignModalOpen, setAssignModalOpen] = useState(false);
  const [selectedContainerId, setSelectedContainerId] = useState("");
  const [selectedContainerNo, setSelectedContainerNo] = useState("");
  const [isAddingContainer, setIsAddingContainer] = useState(false);
  const [assignTruckPlate, setAssignTruckPlate] = useState("");
  const [assignDriverName, setAssignDriverName] = useState("");
  const [assignDriverPhone, setAssignDriverPhone] = useState("");
  const [assignEta, setAssignEta] = useState("");
  const [assignStatus, setAssignStatus] = useState<"PENDING" | "PULLED_OUT" | "OFFLOADED">("PULLED_OUT");
  const [assignOffloadedAt, setAssignOffloadedAt] = useState("");

  // Copy helper
  const copyToClipboard = (text: string, fieldName: string) => {
    if (!text) return;
    void navigator.clipboard.writeText(text);
    setCopiedField(fieldName);
    toast.success(`${fieldName} copied to clipboard!`);
    setTimeout(() => setCopiedField(null), 2500);
  };

  // ── Load User Nav, Tracking & Job Documents ────────────────────────────────

  const loadTracker = useCallback(async () => {
    if (!jobNo) return;
    setLoading(true);
    try {
      // 1. Fetch Dynamic User Nav per Company Config & RBAC
      const navRes = await api.post<{
        success: boolean;
        data: {
          company_code: string;
          flow_code: string;
          last_level: number;
          user_team?: string;
          user_role?: string;
          user_assigned_stage?: number | null;
          allowed_workspace_tabs?: string[];
          read_only_workspace_tabs?: string[];
          default_workspace_tab?: string;
          activeTabs: NavTabConfig[];
          hiddenTabs: NavTabConfig[];
        };
      }>("/api/freight/tracker/user-nav", {
        company_code: companyCode,
        prin_code: prinCode,
        job_no: jobNo,
        loginid: loginId,
      });

      let userAssigned: number | null = null;
      if (navRes.data?.success && navRes.data?.data) {
        const nData = navRes.data.data;
        setNavConfig(nData);
        if (nData.user_assigned_stage) {
          const hasAssigned = nData.activeTabs?.some((t: any) => t.flow_level === nData.user_assigned_stage);
          if (hasAssigned) {
            userAssigned = nData.user_assigned_stage;
            setActiveLevel(nData.user_assigned_stage);
          } else if (nData.activeTabs && nData.activeTabs.length > 0) {
            setActiveLevel(nData.activeTabs[0].flow_level);
          }
        } else if (nData.activeTabs && nData.activeTabs.length > 0) {
          setActiveLevel((prev) => {
            const hasPrev = nData.activeTabs.some((t: any) => t.flow_level === prev);
            return hasPrev ? prev : nData.activeTabs[0].flow_level;
          });
        }
      }

      // 2. Fetch Full Tracking Status
      const trkRes = await api.post<{
        success: boolean;
        data: {
          header: TrkShipmentHeader;
          tasks: TrkTask[];
          containers: TrkContainer[];
          events: TrkEvent[];
          stats: TrkStats;
        };
      }>("/api/freight/tracker/get", {
        company_code: companyCode,
        prin_code: prinCode,
        job_no: jobNo,
      });

      if (trkRes.data?.success && trkRes.data?.data) {
        const { header: hdr, tasks: tList, containers: cList, events: eList, stats: st } = trkRes.data.data;
        setHeader(hdr);
        setTasks(tList || []);
        setContainers(cList || []);
        setEvents(eList || []);
        if (st) setStats(st);

        // Pre-fill editable fields (preserving any unsaved draft in sessionStorage for this job)
        if (hdr) {
          let savedDraft: Record<string, any> | null = null;
          if (draftKey) {
            try {
              const raw = sessionStorage.getItem(draftKey);
              if (raw) savedDraft = JSON.parse(raw);
            } catch {
              savedDraft = null;
            }
          }
          setIsDry(savedDraft?.isDry ?? (hdr.IS_DRY === "Y"));
          setIsImportant(savedDraft?.isImportant ?? (hdr.IS_IMPORTANT === "Y"));
          setPlannedPullOut(savedDraft?.plannedPullOut || normalizeDateValue(hdr.PLANNED_PULL_OUT || (hdr as any).PLANNED_PULL_OUT_DATE || (hdr as any).PULL_OUT_DATE));
          setPermitRef(savedDraft?.permitRef || hdr.PERMIT_REF || "");
          setPermitNotRequired(savedDraft?.permitNotRequired ?? (hdr.PERMIT_NOT_REQUIRED === "Y"));
          setBayanNo(savedDraft?.bayanNo || hdr.BAYAN_NO || (hdr as any).EXPORT_BAYAN_NO || "");
          setBayanDate(savedDraft?.bayanDate || normalizeDateValue(hdr.BAYAN_DATE));
          setCustomsStatus(savedDraft?.customsStatus || hdr.CUSTOMS_RELEASE_STATUS || "PENDING");
          setDoValidityDate(savedDraft?.doValidityDate || normalizeDateValue(hdr.DO_VALIDITY_DATE));
          setDcRemark(savedDraft?.dcRemark || hdr.DC_REMARK || "");
          draftLoadedRef.current = draftKey;

          // Default active level to current pending level if available (only if user doesn't have an explicit assigned stage)
          if (hdr.CURRENT_LEVEL && !userAssigned) {
            setActiveLevel(hdr.CURRENT_LEVEL);
          }
        }
      }

      // 3. Fetch Job Documents Checklist + Uploaded Attachments
      await refreshDocsOnly();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || "Failed to load tracking data");
    } finally {
      setLoading(false);
    }
  }, [companyCode, prinCode, jobNo, loginId, toast]);

  const refreshDocsOnly = useCallback(async () => {
    if (!jobNo) return;
    try {
      const [docsRes, attRes] = await Promise.allSettled([
        api.post<{ success?: boolean; data?: LookupRow[] }>("/api/freight/job-documents/list", {
          company_code: companyCode,
          prin_code: prinCode,
          job_no: jobNo,
        }),
        api.post<{ success?: boolean; data?: LookupRow[] }>("/api/freight/attachments/list", {
          company_code: companyCode,
          prin_code: prinCode,
          job_no: jobNo,
        }),
      ]);

      const baseDocs: LookupRow[] =
        docsRes.status === "fulfilled" && Array.isArray(docsRes.value.data?.data)
          ? docsRes.value.data.data
          : [];
      const attachments: LookupRow[] =
        attRes.status === "fulfilled" && Array.isArray(attRes.value.data?.data)
          ? attRes.value.data.data
          : [];

      if (attachments.length === 0) {
        setJobDocs(baseDocs.map(doc=>({...doc,FRT_COLLECTED:false})));
        return;
      }

      // Merge uploaded attachments into jobDocs by DOC_NR or semantic document alias so checklist & Documents tab match
      const merged = baseDocs.map(doc=>({...doc,FRT_COLLECTED:false})) as LookupRow[];
      for (const att of attachments) {
        const attNr = String(att.DOC_NR || att.doc_nr || "").trim().toUpperCase();
        const attPath = String(att.AWS_FILE_LOCN || att.aws_file_locn || att.DOC_PATH || att.doc_path || "");
        const attName = String(att.USER_FILE_NAME || att.user_file_name || att.ORG_FILE_NAME || att.org_file_name || attNr || "Uploaded Document");
        const existingIdx = attNr
          ? merged.findIndex((d) => String(d.DOC_NR || d.doc_nr || "").trim().toUpperCase() === attNr)
          : -1;
        if (existingIdx >= 0) {
          merged[existingIdx] = {
            ...merged[existingIdx],
            FRT_COLLECTED: true,
            COLLECTED: "Y",
            DOC_PATH: merged[existingIdx].DOC_PATH || attPath,
            AWS_FILE_LOCN: merged[existingIdx].AWS_FILE_LOCN || attPath,
          };
        } else {
          merged.push({
            DOC_NR: attNr || `ATT-${att.SR_NO || att.sr_no || merged.length + 1}`,
            DOCUMENT_TYPE: attName,
            FRT_COLLECTED: true,
            COLLECTED: "Y",
            DOC_PATH: attPath,
            AWS_FILE_LOCN: attPath,
            REMARKS: attName,
          });
        }
      }
      setJobDocs(merged);
    } catch {
      // Non-blocking document lookup
    }
  }, [companyCode, prinCode, jobNo]);

  useEffect(() => {
    void loadTracker();
  }, [loadTracker]);

  // ── Auto-Initialize Tracking if not started ────────────────────────────────

  const handleInitTracking = async () => {
    setInitializing(true);
    try {
      const res = await api.post<{ success: boolean; message: string }>("/api/freight/tracker/init", {
        company_code: companyCode,
        prin_code: prinCode,
        job_no: jobNo,
        user_id: loginId,
      });
      if (res.data?.success) {
        toast.success(res.data.message || "Tracking initialized successfully!");
        await loadTracker();
      }
    } catch (err: any) {
      toast.error(err?.response?.data?.message || "Failed to initialize tracking");
    } finally {
      setInitializing(false);
    }
  };

  // ── Find Active Tab & Current Task Info ─────────────────────────────────────

  const currentTab = useMemo(() => {
    if (!navConfig?.activeTabs?.length) return null;
    return navConfig.activeTabs.find((t) => t.flow_level === activeLevel) || navConfig.activeTabs[0] || null;
  }, [navConfig, activeLevel]);

  const currentFormTemplate = currentTab?.form_template || currentTab?.task_type;

  const currentTask = useMemo(() => {
    const targetLevel = currentTab?.flow_level ?? activeLevel;
    const targetType = currentTab?.task_type;
    const aliasMap: Record<string, string[]> = {
      PRO_PERMITS: ["PRO_PERMITS", "PERMIT"],
      CUSTOMS_BAYAN: ["CUSTOMS_BAYAN", "BAYAN"],
      SHIPPING_LINE_DO: ["SHIPPING_LINE_DO", "DO"],
      DC_OFFLOAD: ["DC_OFFLOAD", "DC"],
    };
    const aliases = targetType ? aliasMap[targetType] || [targetType] : [];
    return (
      tasks.find((t) => t.FLOW_LEVEL === targetLevel) ||
      tasks.find((t) => aliases.includes(String(t.TASK_TYPE || "").toUpperCase())) ||
      null
    );
  }, [tasks, activeLevel, currentTab]);

  // Overall active hold check
  const activeHoldTask = useMemo(() => {
    return tasks.find((t) => t.STATUS === "ON_HOLD") || null;
  }, [tasks]);

  // ── Task Actions: Complete, Hold, Release ───────────────────────────────────

  const handleCompleteTask = async (forceBypass?: boolean | unknown) => {
    const bypass = false;
    if (!currentTab || !currentTab.canEdit || readOnly) return;

    // Sequential workflow gate: block if any earlier stage is ON_HOLD or incomplete
    const blockingPrev = currentTask
      ? tasks.find((t) => Number(t.FLOW_LEVEL) < Number(currentTask.FLOW_LEVEL) && t.STATUS !== "COMPLETED")
      : undefined;
    if (blockingPrev) {
      toast.error(
        `Cannot complete ${currentTab.title}: previous stage '${blockingPrev.TASK_TYPE}' (Level ${blockingPrev.FLOW_LEVEL}) is ${blockingPrev.STATUS}.`
      );
      return;
    }

    // Stage-Gated Mandatory Document Compliance Check (driven by Admin Stage Docs Config)
    if (!bypass) {
      const reqDocsForSubmit = getRequiredDocsForStage(
        currentTab.task_type,
        isDry,
        permitNotRequired,
        containers.length,
        (navConfig as any)?.stage_docs_config
      );
      const missingReq = reqDocsForSubmit.find(
        (reqDoc) => !standardDocs.some((d) => d.code === reqDoc.code && d.collected)
      );
      if (missingReq) {
        setMissingDocNotice({ docName: missingReq.name, docCode: missingReq.code });
        setDocWarningModalOpen(true);
        return;
      }
      if (currentFormTemplate === "TRANSPORT") {
        if (containers.length > 0 && containers.some((c) => !(c.TRUCK_PLATE || c.TRUCK_PLATE_NUMBER) || !c.DRIVER_NAME || !(c.DRIVER_PHONE || /Phone:\s*\S+/i.test((c as any).TRANSPORT_REMARK || "")) || !["PULLED_OUT", "IN_TRANSIT", "AT_DC", "ARRIVED", "OFFLOADED", "RETURNED"].includes(c.STATUS))) {
          toast.warning("Every container needs a truck, driver, phone and pulled-out status before transport completion.");
          return;
        }
      }
    }

    setUpdating(true);
    try {
      const payload: Record<string, unknown> = {
        company_code: companyCode,
        prin_code: prinCode,
        job_no: jobNo,
        task_type: currentTab.task_type,
        status: "COMPLETED",
        user_id: loginId,
      };

      // Additional sync fields per level
      if (currentFormTemplate === "FFD_REVIEW") {
        payload.is_dry = isDry ? "Y" : "N";
        payload.is_important = isImportant ? "Y" : "N";
        payload.planned_pull_out = plannedPullOut;
      } else if (currentFormTemplate === "PRO_PERMITS") {
        payload.permit_ref = permitRef;
        payload.permit_not_required = permitNotRequired ? "Y" : "N";
      } else if (currentFormTemplate === "CUSTOMS_BAYAN") {
        payload.bayan_no = bayanNo;
        payload.bayan_date = bayanDate;
        payload.customs_release_status = customsStatus;
      } else if (currentFormTemplate === "SHIPPING_LINE_DO") {
        if (!doValidityDate && (currentTab.required_fields?.includes("do_validity_date") ?? true)) {
          toast.warning("Please provide DO Validity Date before completing this stage");
          setUpdating(false);
          return;
        }
        payload.do_validity_date = doValidityDate;
      } else if (currentFormTemplate === "TRANSPORT") {
        if (containers.length > 0 && containers.some((c) => !(c.TRUCK_PLATE || c.TRUCK_PLATE_NUMBER) || !c.DRIVER_NAME || !(c.DRIVER_PHONE || /Phone:\s*\S+/i.test((c as any).TRANSPORT_REMARK || "")) || !["PULLED_OUT", "IN_TRANSIT", "AT_DC", "ARRIVED", "OFFLOADED", "RETURNED"].includes(c.STATUS))) {
          toast.warning("Every container needs a truck, driver, phone and pulled-out status before transport completion.");
          setUpdating(false);
          return;
        }
      } else if (currentFormTemplate === "DC_OFFLOAD") {
        payload.dc_remark = dcRemark;
      }

      const res = await api.post<{ success: boolean; message: string; is_completed: boolean }>(
        "/api/freight/tracker/task-update",
        payload
      );

      if (res.data?.success) {
        toast.success(res.data.message || `Stage ${currentTab.title} completed!`);
        if (draftKey) {
          try { sessionStorage.removeItem(draftKey); } catch { /* ignore */ }
        }
        if (res.data.is_completed) {
          toast.success("🎉 All operational stages completed! Handed over to Finance.");
        }
        await loadTracker();
        // Advance to next level if available
        if (activeLevel < (navConfig?.last_level || navConfig?.activeTabs.length || 0)) {
          setActiveLevel(activeLevel + 1);
        }
      }
    } catch (err: any) {
      toast.error(err?.response?.data?.message || "Failed to complete task");
    } finally {
      setUpdating(false);
    }
  };

  const handleAssignHold = async () => {
    if (!currentTab || !holdReason || !holdRemark) {
      toast.warning("Hold Entity, Reason, and Remark are required");
      return;
    }
    setUpdating(true);
    try {
      const res = await api.post<{ success: boolean; message: string }>(
        "/api/freight/tracker/task-update",
        {
          company_code: companyCode,
          prin_code: prinCode,
          job_no: jobNo,
          task_type: currentTab.task_type,
          status: "ON_HOLD",
          hold_entity: holdEntity,
          hold_reason: holdReason,
          hold_remark: holdRemark,
          user_id: loginId,
        }
      );

      if (res.data?.success) {
        toast.warning(`Task placed on hold: ${holdReason}`);
        setHoldModalOpen(false);
        setHoldRemark("");
        await loadTracker();
      }
    } catch (err: any) {
      toast.error(err?.response?.data?.message || "Failed to assign hold");
    } finally {
      setUpdating(false);
    }
  };

  const handleReleaseHold = async () => {
    const taskToRelease = currentTask?.STATUS === "ON_HOLD" ? currentTask : activeHoldTask;
    if (!taskToRelease) return;
    setUpdating(true);
    try {
      const res = await api.post<{ success: boolean; message: string }>(
        "/api/freight/tracker/task-update",
        {
          company_code: companyCode,
          prin_code: prinCode,
          job_no: jobNo,
          task_type: taskToRelease.TASK_TYPE,
          status: "IN_PROGRESS",
          release_remark: releaseRemark || "Hold resolved and released",
          user_id: loginId,
        }
      );

      if (res.data?.success) {
        toast.success("Hold released successfully — stage back in progress!");
        setReleaseModalOpen(false);
        setReleaseRemark("");
        await loadTracker();
      }
    } catch (err: any) {
      toast.error(err?.response?.data?.message || "Failed to release hold");
    } finally {
      setUpdating(false);
    }
  };

  // ── Truck Assignment for Container ─────────────────────────────────────────

  const handleSaveTruckAssignment = async () => {
    const cleanContainerNo = selectedContainerNo.trim();
    if (!cleanContainerNo || (currentFormTemplate !== "DC_OFFLOAD" && !assignTruckPlate.trim())) {
      toast.warning("Container / Waybill Ref and Truck Plate number are required");
      return;
    }
    setUpdating(true);
    try {
      const res = await api.post<{ success: boolean; message: string }>("/api/freight/tracker/dc-station/update-container", {
        company_code: companyCode,
        prin_code: prinCode,
        job_no: jobNo,
        container_id: selectedContainerId || undefined,
        container_no: cleanContainerNo,
        status: assignStatus,
        truck_plate: currentFormTemplate === "DC_OFFLOAD" ? undefined : assignTruckPlate.trim(),
        truck_plate_number: currentFormTemplate === "DC_OFFLOAD" ? undefined : assignTruckPlate.trim(),
        driver_name: currentFormTemplate === "DC_OFFLOAD" ? undefined : assignDriverName.trim(),
        driver_phone: currentFormTemplate === "DC_OFFLOAD" ? undefined : assignDriverPhone.trim(),
        expected_arrival: currentFormTemplate === "DC_OFFLOAD" ? undefined : assignEta || undefined,
        offloaded_at: assignOffloadedAt || undefined,
        user_id: loginId,
      });

      if (res.data?.success) {
        toast.success(`Truck ${assignTruckPlate} assigned to ${cleanContainerNo}`);
        setAssignModalOpen(false);
        setIsAddingContainer(false);
        setSelectedContainerId("");
        await loadTracker();
      } else {
        toast.error(res.data?.message || "Failed to assign truck");
      }
    } catch (err: any) {
      toast.error(err?.response?.data?.message || "Failed to assign truck");
    } finally {
      setUpdating(false);
    }
  };

  const handleDeleteChecklistDoc = async (docCode: string, docName: string) => {
    if (!jobNo || readOnly) return;
    if (!window.confirm(`Remove attached document(s) for ${docName}?`)) return;
    setUpdating(true);
    try {
      const attRes = await api.post<{ success?: boolean; data?: LookupRow[] }>("/api/freight/attachments/list", {
        company_code: companyCode,
        prin_code: prinCode,
        job_no: jobNo,
      });
      const allAtts = Array.isArray(attRes.data?.data) ? attRes.data.data : [];
      const matching = allAtts.filter((att) => exactDocuments ? String(att.DOC_NR || "").trim().toUpperCase() === docCode : matchesDocCode(att, docCode));

      for (const att of matching) {
        await api.post("/api/freight/attachments/delete", {
          company_code: att.COMPANY_CODE || companyCode,
          prin_code: att.PRIN_CODE || prinCode,
          job_no: att.JOB_NO || jobNo,
          context: att.CONTEXT || "DOC",
          doc_nr: att.DOC_NR || docCode,
          sr_no: att.SR_NO ?? att.sr_no,
          user_id: loginId,
        });
      }

      // If no attachment rows existed (e.g. marked collected directly on TF_JOB_DOCUMENTS), reset via delete/save
      if (matching.length === 0) {
        const docRow = jobDocs.find((jd) => exactDocuments ? String(jd.DOC_NR || "").trim().toUpperCase() === docCode : matchesDocCode(jd, docCode));
        if (docRow) {
          await api.post("/api/freight/job-documents/save", {
            company_code: companyCode,
            prin_code: prinCode,
            job_no: jobNo,
            user_id: loginId,
            docs: [{ ...docRow, COLLECTED: "N", DOC_PATH: null, DOC_RECEIVED_DT: null, DOC_RECEIVED_BY: null }],
          });
        }
      }

      toast.success(`Removed attachment(s) for ${docName}`);
      await refreshDocsOnly();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || `Failed to remove ${docName}`);
    } finally {
      setUpdating(false);
    }
  };

  // ── DO Validity Calculations ───────────────────────────────────────────────

  const doValidityDays = useMemo(() => {
    const raw = doValidityDate || header?.DO_VALIDITY_DATE;
    if (!raw) return null;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const doDate = new Date(raw);
    if (isNaN(doDate.getTime())) return null;
    doDate.setHours(0, 0, 0, 0);
    const diffTime = doDate.getTime() - today.getTime();
    return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  }, [doValidityDate, header?.DO_VALIDITY_DATE]);

  const documentCatalog = ((navConfig as any)?.document_catalog || []) as Array<{DOC_NR:string;DOC_DESC:string;IS_ACTIVE:string;JOB_TYPE?:string;TRANSPORT_MODE?:string}>;
  const documentNames = {...Object.fromEntries(documentCatalog.map(doc=>[doc.DOC_NR,doc.DOC_DESC])),...((navConfig as any)?.document_names || {})};
  const exactDocuments = (navConfig as any)?.exact_documents === true;
  function getRequiredDocsForStage(taskType:string|undefined,dry:boolean,exempt:boolean,count:number,config?:Record<string,string[]>){
    if(exactDocuments && config && Array.isArray(config[String(taskType||'').toUpperCase()]))return config[String(taskType||'').toUpperCase()].map(code=>({code,name:documentNames[code]||code}));
    return legacyRequiredDocsForStage(taskType,dry,exempt,count,config).map(doc=>({...doc,name:documentNames[doc.code]||doc.name}));
  }
  const stageDocsConfig = (navConfig as any)?.stage_docs_config as Record<string, string[]> | undefined;
  const isAdminUser = String(navConfig?.user_team || "").toUpperCase() === "ADMIN";

  const editableDocCodes = useMemo(() => {
    if (isAdminUser) return null; // Admin can modify all documents
    const editableTabs = (navConfig?.activeTabs || []).filter((t) => t.canEdit);
    const set = new Set<string>();
    for (const tab of editableTabs) {
      const req = getRequiredDocsForStage(tab.task_type, isDry, permitNotRequired, containers.length, stageDocsConfig);
      for (const d of req) set.add(d.code);
      if (String(tab.form_template || tab.task_type).toUpperCase() === "FFD_REVIEW") {
        set.add("COO");
        set.add("HALAL");
      }
    }
    return set;
  }, [isAdminUser, navConfig?.activeTabs, isDry, permitNotRequired, containers.length, stageDocsConfig]);

  const canModifyDoc = useCallback(
    (docCode: string) => {
      if (readOnly) return false;
      if (isAdminUser || !editableDocCodes) return true;
      return editableDocCodes.has(String(docCode || "").toUpperCase().trim());
    },
    [readOnly, isAdminUser, editableDocCodes]
  );

  // Standard Documents list for checklist + any additional uploaded files
  const { standardDocs, otherAttachedDocs } = useMemo(() => {
    const hasConfiguredStageDocs = Boolean(stageDocsConfig && Object.keys(stageDocsConfig).length > 0);
    const configuredAllRequired = hasConfiguredStageDocs
      ? new Set(
          Object.entries(stageDocsConfig!).flatMap(([tt]) =>
            getRequiredDocsForStage(tt, isDry, permitNotRequired, containers.length, stageDocsConfig).map((d) => d.code)
          )
        )
      : null;

    const legacyList = [
      { code: "CI", name: "Commercial Invoice", mandatory: configuredAllRequired ? configuredAllRequired.has("CI") : true },
      { code: "PL", name: "Packing List", mandatory: configuredAllRequired ? configuredAllRequired.has("PL") : true },
      { code: "BL", name: "Bill of Lading / Transfer Document", mandatory: configuredAllRequired ? configuredAllRequired.has("BL") : true },
      { code: "COO", name: "Certificate of Origin", mandatory: configuredAllRequired ? configuredAllRequired.has("COO") : false },
      { code: "HALAL", name: "Halal Certificate", mandatory: configuredAllRequired ? configuredAllRequired.has("HALAL") : false },
      { code: "PRM", name: "Ministry Import Permit", mandatory: configuredAllRequired ? configuredAllRequired.has("PRM") : (!isDry && !permitNotRequired) },
      { code: "BYN", name: "Customs Bayan Declaration", mandatory: configuredAllRequired ? configuredAllRequired.has("BYN") : true },
      { code: "DO", name: "Delivery Order (DO)", mandatory: configuredAllRequired ? configuredAllRequired.has("DO") : true },
      { code: "CCRO", name: "Port Police / CCRO Pass", mandatory: configuredAllRequired ? configuredAllRequired.has("CCRO") : true },
      { code: "DCR", name: "DC Receiving Inspection", mandatory: configuredAllRequired ? configuredAllRequired.has("DCR") : true },
    ];

    const catalogCodes = new Set(documentCatalog.filter(doc=>doc.IS_ACTIVE!=="N").map(doc=>doc.DOC_NR));
    for(const code of configuredAllRequired || []) catalogCodes.add(code);
    const defaultList = documentCatalog.length ? Array.from(catalogCodes).map(code=>({code,name:documentNames[code]||code,mandatory:configuredAllRequired?.has(code)||false})) : legacyList;

    const matchedIndices = new Set<number>();

    const std = defaultList.map((doc) => {
      const matchingIndices: number[] = [];
      jobDocs.forEach((jd, idx) => {
        if (exactDocuments ? String(jd.DOC_NR || jd.doc_nr || "").trim().toUpperCase() === doc.code : matchesDocCode(jd, doc.code)) matchingIndices.push(idx);
      });
      matchingIndices.forEach((idx) => matchedIndices.add(idx));

      const collectedIdx = matchingIndices.find((idx) => {
        const jd = jobDocs[idx];
        const p = String(jd.DOC_PATH || jd.doc_path || jd.AWS_FILE_LOCN || jd.aws_file_locn || "");
        return String(jd.COLLECTED || jd.collected || "") === "Y" || Boolean(p);
      });
      const match = collectedIdx !== undefined ? jobDocs[collectedIdx] : (matchingIndices.length ? jobDocs[matchingIndices[0]] : undefined);

      const docPath = match ? String(match.DOC_PATH || match.doc_path || match.AWS_FILE_LOCN || match.aws_file_locn || "") : "";
      const isCollected = exactDocuments ? match?.FRT_COLLECTED === true : match ? (String(match.COLLECTED || match.collected || "") === "Y" || Boolean(docPath)) : false;

      return {
        ...doc,
        collected: isCollected,
        ref: match ? String(match.REMARKS || match.remarks || match.DOC_REF || match.doc_ref || "") : "",
        path: docPath,
      };
    });

    const extras = jobDocs
      .map((jd, idx) => ({ jd, idx }))
      .filter(({ jd, idx }) => {
        if (matchedIndices.has(idx)) return false;
        const nr = String(jd.DOC_NR || jd.DOC_CODE || jd.doc_code || jd.doc_nr || "").toUpperCase().trim();
        if (!exactDocuments && ["CI", "PL", "BL", "DOC01", "COO", "HALAL", "PRM", "HC", "BYN", "DO", "CCRO", "DCR", "DN"].includes(nr)) {
          return false;
        }
        const desc = String(jd.DOC_DESC || jd.DOCUMENT_TYPE || jd.DOC_NAME || "").trim();
        const path = String(jd.DOC_PATH || jd.doc_path || jd.AWS_FILE_LOCN || jd.aws_file_locn || "");
        const collected = String(jd.COLLECTED || jd.collected || "") === "Y" || Boolean(path);
        const isNumericDefault = /^\d{4,5}$/.test(nr);
        return collected || (Boolean(desc) && !isNumericDefault);
      })
      .map(({ jd, idx }) => {
        const code = String(jd.DOC_NR || jd.DOC_CODE || jd.doc_code || jd.doc_nr || `DOC-${idx + 1}`);
        const name = String(jd.DOC_DESC || jd.DOCUMENT_TYPE || jd.DOC_NAME || jd.doc_name || code);
        const path = String(jd.DOC_PATH || jd.doc_path || jd.AWS_FILE_LOCN || jd.aws_file_locn || "");
        const collected = String(jd.COLLECTED || jd.collected || "") === "Y" || Boolean(path);
        const ref = String(jd.REMARKS || jd.remarks || jd.DOC_REF || jd.doc_ref || "");
        return { code, name, path, collected, ref };
      });

    return { standardDocs: std, otherAttachedDocs: extras };
  }, [jobDocs, isDry, permitNotRequired, containers.length, stageDocsConfig, navConfig]);

  // ── Render ─────────────────────────────────────────────────────────────────

  if (!jobNo) {
    return (
      <div className="flex flex-col items-center justify-center p-14 text-center bg-white rounded-3xl border border-slate-200/80 shadow-xs">
        <div className="w-14 h-14 rounded-2xl bg-blue-50 text-[#00378C] flex items-center justify-center mb-3">
          <PackageCheck size={28} />
        </div>
        <h3 className="text-lg font-bold text-slate-800">No Shipment Selected</h3>
        <p className="text-sm text-slate-500 max-w-sm mt-1">
          Select or open a freight shipment file to view its live milestone tracker, container dispatch, and audit trail.
        </p>
      </div>
    );
  }

  // Tracking not yet initialized
  if (!loading && tasks.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center p-14 text-center bg-white rounded-3xl border border-blue-200 shadow-sm relative overflow-hidden">
        <div className="absolute -right-10 -bottom-10 w-44 h-44 bg-blue-100/50 rounded-full blur-2xl pointer-events-none" />
        <div className="w-16 h-16 rounded-2xl bg-[#00378C]/10 text-[#00378C] flex items-center justify-center mb-4 ring-8 ring-blue-50">
          <Sparkles size={32} />
        </div>
        <h3 className="text-xl font-bold text-slate-900">Live Tracking Ready to Initialize</h3>
        <p className="text-sm text-slate-600 max-w-md mt-2 leading-relaxed">
          Job <strong>{jobNo}</strong> is ready for operational tracking. Launching tracking will activate the stages assigned by your company workflow and send notifications to team CCs.
        </p>
        <button
          type="button"
          onClick={handleInitTracking}
          disabled={initializing}
          className="mt-6 inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-gradient-to-r from-[#00378C] to-blue-700 hover:from-[#002d72] hover:to-blue-800 text-white text-sm font-semibold shadow-md shadow-blue-900/20 transition-all cursor-pointer disabled:opacity-50"
        >
          {initializing ? <RefreshCw size={17} className="animate-spin" /> : <ShieldCheck size={17} />}
          <span>{initializing ? "Initializing tracking..." : "🚀 Initialize Live Milestones & Tracking"}</span>
        </button>
      </div>
    );
  }

  return (
    <div className="freight-workspace-ui space-y-3">
      {/* ── 1. Executive Master Header Card ── */}
      {/* <div className="bg-gradient-to-r from-slate-900 via-[#071d49] to-[#00378C] text-white rounded-2xl p-5 shadow-lg border border-blue-950/40 relative overflow-hidden"> */}
        {/* Subtle decorative glow */}
        {/* <div className="absolute -right-16 -top-16 w-60 h-60 bg-blue-400/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute left-1/3 -bottom-16 w-56 h-56 bg-emerald-400/10 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10">
          <div className="flex flex-wrap items-center justify-between gap-4"> */}
            {/* Left: Job Identity Cluster */}
            {/* <div className="flex items-center gap-3.5">
              <div className="w-12 h-12 rounded-2xl bg-white/10 backdrop-blur-md text-cyan-300 ring-1 ring-white/20 flex items-center justify-center shrink-0 shadow-inner">
                {header?.TRANSPORT_MODE === "A" ? (
                  <Plane size={24} />
                ) : header?.TRANSPORT_MODE === "S" ? (
                  <Ship size={24} />
                ) : (
                  <Truck size={24} />
                )}
              </div>

              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-xl font-bold tracking-tight text-white m-0">
                    {jobNo}
                  </h2>
                  <button
                    type="button"
                    onClick={() => copyToClipboard(jobNo, "Job No")}
                    title="Copy Job Number"
                    className="p-1 rounded-md hover:bg-white/15 text-slate-300 hover:text-white transition cursor-pointer"
                  >
                    {copiedField === "Job No" ? <Check size={13} className="text-emerald-400" /> : <Copy size={13} />}
                  </button>

                  <span className="text-xs px-2.5 py-0.5 rounded-full font-semibold bg-white/20 text-white backdrop-blur-xs">
                    {header?.JOB_FLAG === "C" || header?.JOB_TYPE === "CFS"
                      ? "CFS Transfer"
                      : header?.JOB_TYPE === "EXP" || header?.JOB_TYPE === "SE" || header?.JOB_TYPE === "AE"
                      ? "Export"
                      : "Import"}
                  </span>

                  {header?.IS_DRY === "Y" && (
                    <span className="text-[11px] px-2.5 py-0.5 rounded-full font-medium bg-slate-800/80 text-slate-200 border border-slate-700">
                      Dry Cargo
                    </span>
                  )}

                  {header?.IS_IMPORTANT === "Y" && (
                    <span className="text-[11px] px-2.5 py-0.5 rounded-full font-bold bg-amber-400 text-slate-950 shadow-xs animate-pulse">
                      ★ VIP High Priority
                    </span>
                  )}
                </div> */}

                {/* Route & Customer Strip */}
                {/* <div className="flex flex-wrap items-center gap-x-5 gap-y-1 mt-1.5 text-xs text-slate-300">
                  <div className="flex items-center gap-1.5">
                    <span className="font-semibold text-white">Route:</span>
                    <span className="font-mono text-cyan-200">{header?.PORT_CODE || "ORIGIN"}</span>
                    <div className="flex items-center gap-1 text-slate-400 px-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-ping" />
                      <span className="text-[10px]">➔</span>
                    </div>
                    <span className="font-mono text-cyan-200">
                      {header?.DESTINATION_PORT || header?.DELIVERY_PLACE || "DESTINATION"}
                    </span>
                  </div>

                  {header?.DOC_REF && (
                    <div className="flex items-center gap-1.5">
                      <span className="text-slate-400">B/L:</span>
                      <span className="font-mono text-white font-medium">{header.DOC_REF}</span>
                      <button
                        type="button"
                        onClick={() => copyToClipboard(header.DOC_REF || "", "B/L Reference")}
                        className="p-0.5 hover:text-white text-slate-400 cursor-pointer"
                        title="Copy B/L Number"
                      >
                        <Copy size={11} />
                      </button>
                    </div>
                  )}

                  <div className="flex items-center gap-1">
                    <span className="text-slate-400">Customer:</span>
                    <span className="text-white font-medium truncate max-w-xs">
                      {header?.CUST_NAME || header?.PRIN_NAME || "—"}
                    </span>
                  </div>
                </div>
              </div>
            </div> */}

            {/* Right: Progress & Status Badges */}
            {/* <div className="flex flex-wrap items-center gap-3"> */}
              {/* DO Countdown Pill */}
              {/* {doValidityDays !== null && (
                <div
                  className={`flex items-center gap-2 px-3.5 py-1.5 rounded-xl border text-xs font-bold backdrop-blur-md shadow-xs ${
                    doValidityDays < 0
                      ? "bg-rose-500/25 text-rose-200 border-rose-400/50 animate-pulse"
                      : doValidityDays <= 3
                      ? "bg-amber-500/25 text-amber-200 border-amber-400/50 animate-pulse"
                      : "bg-emerald-500/25 text-emerald-200 border-emerald-400/50"
                  }`}
                >
                  <Clock size={14} />
                  <span>
                    DO:{" "}
                    {doValidityDays < 0
                      ? `${Math.abs(doValidityDays)}d Overdue`
                      : doValidityDays === 0
                      ? "Expires Today!"
                      : `${doValidityDays}d Remaining`}
                  </span>
                </div>
              )} */}

              {/* Overall Status Badge */}
              {/* <span
                className={`px-3 py-1.5 rounded-xl text-xs font-bold uppercase tracking-wider backdrop-blur-md ${
                  header?.OVERALL_STATUS === "COMPLETED"
                    ? "bg-emerald-500/30 text-emerald-200 border border-emerald-400/50"
                    : header?.OVERALL_STATUS === "ON_HOLD"
                    ? "bg-amber-500/30 text-amber-200 border border-amber-400/50"
                    : "bg-blue-500/30 text-cyan-200 border border-cyan-400/40"
                }`}
              >
                {header?.OVERALL_STATUS || "IN_PROGRESS"}
              </span> */}

              {/* Action Toolbar */}
              {/* <div className="flex items-center gap-1.5 bg-white/10 backdrop-blur-md p-1 rounded-xl border border-white/15">
                <button
                  type="button"
                  onClick={loadTracker}
                  disabled={loading}
                  title="Refresh tracking data"
                  className="p-1.5 rounded-lg text-slate-200 hover:text-white hover:bg-white/15 transition cursor-pointer"
                >
                  <RefreshCw size={15} className={loading ? "animate-spin" : ""} />
                </button>

                {navConfig?.can_manage_settings && (
                  <button
                    type="button"
                    onClick={() => setSettingsOpen(true)}
                    title="Mail & Alert Admin Settings (Team CCs & Daily Digest)"
                    className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-200 hover:text-white hover:bg-white/15 transition cursor-pointer"
                  >
                    <Settings size={14} />
                    <span className="hidden sm:inline">Mail Admin</span>
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Linear Progress Bar */}
          {/* <div className="mt-4 pt-3.5 border-t border-white/10">
            <div className="flex items-center justify-between text-xs mb-1.5">
              <span className="font-semibold text-slate-200 flex items-center gap-1.5">
                <span>Milestone Progress:</span>
                <strong className="text-white">{stats.completedTasks} of {stats.totalTasks} Stages Completed</strong>
              </span>
              <span className="font-mono font-bold text-cyan-300">{stats.progressPercent}%</span>
            </div>
            <div className="w-full h-2.5 rounded-full bg-black/30 overflow-hidden p-0.5 border border-white/10">
              <div
                className="h-full rounded-full bg-gradient-to-r from-cyan-400 via-blue-500 to-emerald-400 transition-all duration-700 shadow-sm shadow-cyan-500/50"
                style={{ width: `${stats.progressPercent}%` }}
              />
            </div>
          </div>
        </div>
      </div> */}

      {/* ── 1. Compact Summary Bar ── */}
<div className="bg-gradient-to-r from-slate-900 via-[#071d49] to-[#00378C] rounded-xl px-4 py-2.5 shadow-md text-xs text-slate-300">
  <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 min-w-0">
      <span className="px-2 py-0.5 rounded-md bg-white/20 text-white font-semibold">
        {header?.JOB_FLAG === "C" || header?.JOB_TYPE === "CFS"
          ? "CFS Transfer"
          : header?.JOB_TYPE === "EXP" || header?.JOB_TYPE === "SE" || header?.JOB_TYPE === "AE"
          ? "Export"
          : "Import"}
      </span>
      {header?.IS_DRY === "Y" && <span className="px-2 py-0.5 rounded-md bg-slate-700 text-slate-100">Dry Cargo</span>}
      {header?.IS_IMPORTANT === "Y" && <span className="px-2 py-0.5 rounded-md bg-amber-400 text-slate-950 font-bold">★ VIP</span>}
      <span className="font-mono font-semibold text-cyan-200">
        {header?.PORT_CODE || "ORIGIN"} → {header?.DESTINATION_PORT || header?.DELIVERY_PLACE || "DESTINATION"}
      </span>
      {header?.DOC_REF && (
        <span className="flex items-center gap-1">
          B/L: <span className="font-mono font-semibold text-white">{header.DOC_REF}</span>
          <button type="button" onClick={() => copyToClipboard(header.DOC_REF || "", "B/L Reference")} title="Copy B/L Number" className="p-0.5 hover:text-white cursor-pointer">
            {copiedField === "B/L Reference" ? <Check size={11} className="text-emerald-400" /> : <Copy size={11} />}
          </button>
        </span>
      )}
      <span className="truncate max-w-xs">
        Customer: <span className="font-semibold text-white">{header?.CUST_NAME || header?.PRIN_NAME || "—"}</span>
      </span>
    </div>

    {/* Segmented progress */}
<div className="flex flex-1 items-center gap-2 min-w-[180px]">
  <div className="flex flex-1 gap-1">
    {[...tasks]
      .sort((a, b) => a.FLOW_LEVEL - b.FLOW_LEVEL)
      .map((t) => (
        <div
          key={t.FLOW_LEVEL}
          title={`Level ${t.FLOW_LEVEL}: ${t.TASK_TYPE} (${t.STATUS})`}
          className={`h-2 flex-1 rounded-full ${
            t.STATUS === "COMPLETED" ? "bg-emerald-400" : t.STATUS === "ON_HOLD" ? "bg-amber-400" : "bg-slate-300"
          }`}
        />
      ))}
  </div>
  <span className="font-bold text-white whitespace-nowrap">{stats.completedTasks}/{stats.totalTasks}</span>
</div>

    <div className="flex flex-wrap items-center gap-2">
      {doValidityDays !== null && (
        <span
          className={`flex items-center gap-1 px-2 py-1 rounded-lg border font-bold ${
            doValidityDays < 0
              ? "bg-rose-500/25 text-rose-200 border-rose-400/50"
              : doValidityDays <= 3
              ? "bg-amber-500/25 text-amber-200 border-amber-400/50"
              : "bg-emerald-500/25 text-emerald-200 border-emerald-400/50"
          }`}
        >
          <Clock size={12} />
          DO: {doValidityDays < 0 ? `${Math.abs(doValidityDays)}d Overdue` : doValidityDays === 0 ? "Expires Today!" : `${doValidityDays}d Left`}
        </span>
      )}
      <span
        className={`px-2 py-1 rounded-lg font-bold uppercase ${
          header?.OVERALL_STATUS === "COMPLETED"
            ? "bg-emerald-500 text-white"
            : header?.OVERALL_STATUS === "ON_HOLD"
            ? "bg-amber-400 text-slate-950"
            : "bg-blue-500/30 text-cyan-200"
        }`}
      >
        {header?.OVERALL_STATUS || "IN_PROGRESS"}
      </span>
      <button type="button" onClick={loadTracker} disabled={loading} title="Refresh tracking data" className="p-1.5 rounded-lg border border-white/15 bg-white/10 text-white hover:bg-white/20 cursor-pointer">
        <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
      </button>
      {navConfig?.can_manage_settings && (
        <button type="button" onClick={() => setSettingsOpen(true)} title="Mail & Alert Admin Settings" className="p-1.5 rounded-lg border border-white/15 bg-white/10 text-white hover:bg-white/20 cursor-pointer">
          <Settings size={14} />
        </button>
      )}
    </div>
  </div>
</div> 

      {/* ── 2. Hold Alert Banner (Visible when any task is ON_HOLD) ── */}
      {activeHoldTask && (
        <div className="bg-amber-50/95 border border-amber-300/80 rounded-2xl p-4 shadow-sm animate-in fade-in duration-300">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-xl bg-amber-500/20 text-amber-800 flex items-center justify-center shrink-0 mt-0.5">
                <AlertTriangle size={20} />
              </div>
              <div>
                <h4 className="text-sm font-bold text-amber-950 m-0">
                  ⚠️ Shipment Blocked at Stage: {activeHoldTask.TASK_TYPE}
                </h4>
                <p className="text-xs text-amber-800 mt-1 m-0">
                  <strong>Held By:</strong> {activeHoldTask.HOLD_ENTITY || "External Entity"} &bull;{" "}
                  <strong>Reason:</strong> {activeHoldTask.HOLD_REASON || "Operational Review"}
                </p>
                {activeHoldTask.HOLD_REMARK && (
                  <p className="text-xs text-amber-900 mt-1.5 bg-amber-100/70 rounded-xl p-2.5 border border-amber-200/70 font-mono">
                    "{activeHoldTask.HOLD_REMARK}"
                  </p>
                )}
              </div>
            </div>

            {/* Release Action */}
            <button
              type="button"
              onClick={() => setReleaseModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-xs cursor-pointer transition"
            >
              <Unlock size={14} />
              <span>Release Hold</span>
            </button>
          </div>
        </div>
      )}

      {/* ── 3. Connected Horizontal Stepper Ribbon ── */}
      <div className="bg-white rounded-2xl border border-slate-200/90 p-3 shadow-xs">
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
          {(navConfig?.activeTabs || []).map((tab, idx) => {
            const task = tasks.find((t) => t.FLOW_LEVEL === tab.flow_level);
            const isDone = task?.STATUS === "COMPLETED";
            const isOnHold = task?.STATUS === "ON_HOLD";
            const isCurrent = activeLevel === tab.flow_level;
            const IconComponent = TASK_ICONS[tab.task_type] || FileText;

            return (
              <button
                key={tab.flow_level}
                type="button"
                onClick={() => setActiveLevel(tab.flow_level)}
                className={`p-3 rounded-xl border text-left transition-all cursor-pointer relative overflow-hidden group ${
                  isCurrent
                    ? "bg-blue-50/50 border-[#00378C] shadow-md ring-2 ring-[#00378C]/20"
                    : isDone
                    ? "bg-emerald-50/40 border-emerald-200/80 hover:bg-emerald-50/70"
                    : isOnHold
                    ? "bg-amber-50/40 border-amber-200/80 hover:bg-amber-50/70"
                    : "bg-white border-slate-200 hover:bg-slate-50/80"
                }`}
              >
                {/* Level Marker & Status Icon */}
                <div className="flex items-center gap-2">
                  <span
  className={`w-5 h-5 shrink-0 rounded-full flex items-center justify-center text-[10px] font-bold ${
    isDone ? "bg-emerald-600 text-white"
      : isOnHold ? "bg-amber-500 text-white"
      : isCurrent ? "bg-[#00378C] text-white"
      : "bg-slate-100 text-slate-500"
  }`}
>
  {isDone ? <Check size={11} strokeWidth={3} /> : isOnHold ? "!" : tab.flow_level}
</span>

<span title={tab.title} className={`text-xs font-bold truncate flex-1 ${isCurrent ? "text-[#00378C]" : "text-slate-800"}`}>
  {tab.title}
</span>

{tab.isReadOnly && <Lock size={11} className="shrink-0 text-slate-400" />}
<IconComponent
  size={14}
  className={`shrink-0 ${
    isDone ? "text-emerald-600" : isOnHold ? "text-amber-500" : isCurrent ? "text-[#00378C]" : "text-slate-400"
  }`}
/>

                </div>
                {/* Title & Subtitle */}
                {/* <p className="text-[10px] text-slate-500 truncate mt-0.5 m-0 font-medium">
                  {tab.subtitle}
                </p> */}
              </button>
            );
          })}
        </div>
      </div>

      {/* ── Customer Document Portal Banner (Shown when logged in as CUSTOMER) ── */}
      {navConfig?.user_team === "CUSTOMER" && (
        <div className="bg-gradient-to-r from-sky-50 via-blue-50 to-indigo-50 border border-sky-200 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3 shadow-2xs">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#00378C] text-white flex items-center justify-center shrink-0">
              <FileText size={18} />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-sm font-bold text-slate-900 m-0">Customer Document Submission & Live Tracking</h3>
                {(navConfig.customer_name || navConfig.customer_code) && (
                  <span className="px-2 py-0.5 rounded-full bg-white text-slate-800 text-[10.5px] font-bold border border-sky-200">
                    {navConfig.customer_name || navConfig.customer_code}
                    {navConfig.customer_code ? ` (${navConfig.customer_code})` : ""}
                  </span>
                )}
                <span className="px-2 py-0.5 rounded-full bg-sky-100 text-[#00378C] text-[10.5px] font-bold border border-sky-200">
                  {standardDocs.filter((d) => d.collected).length} / {standardDocs.length} Docs Uploaded
                </span>
              </div>
              <p className="text-xs text-slate-600 mt-0.5 m-0">
                Upload your Commercial Invoice, Packing List, B/L, and Certificates (or split a combined PDF) and monitor clearance stages below.
              </p>
            </div>
          </div>

          {!readOnly && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setSplitPdfOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-indigo-200 bg-white hover:bg-indigo-50 text-indigo-700 text-xs font-semibold cursor-pointer transition shadow-2xs"
              >
                <Scissors size={14} />
                <span>Split Bundled PDF</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setAttachmentContextDocNr("");
                  setAttachmentOpen(true);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#00378C] hover:bg-[#002d72] text-white text-xs font-semibold cursor-pointer transition shadow-xs"
              >
                <Paperclip size={14} />
                <span>Upload PDF / Document</span>
              </button>
            </div>
          )}
        </div>
      )}

      {/* ── 4. Main 2-Column Workbench: Active Stage Form + Document Checklist Tray ── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Left Column: Active Stage Workbench */}
        <div className="lg:col-span-8 xl:col-span-9 space-y-2">
          {currentTab && (
            <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-5 py-3 transition-all">
              {/* Workbench Header */}
              <div className="flex flex-wrap items-center justify-between pb-2 mb-2 border-b border-slate-100 gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="px-2.5 py-0.5 rounded-lg bg-[#00378C]/10 text-[#00378C] text-[11px] font-bold">
                      LEVEL {currentTab.flow_level} OF {navConfig?.last_level || navConfig?.activeTabs.length || 0}
                    </span>
                    <h3 className="text-base font-bold text-slate-900 m-0">
                      {currentTab.title}
                    </h3>
                    {currentTab.isReadOnly && (
                      <span className="flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 text-[11px] font-medium">
                        <Lock size={11} /> Read-Only
                      </span>
                    )}
                  </div>
                  {/* <p className="text-xs text-slate-500 mt-1 m-0">
                    {currentTab.description} &bull; <strong>Assigned Team:</strong>{" "}
                    <span className="text-slate-800 font-semibold">{currentTab.assignedRole || "Operational Team"}</span>
                  </p> */}

                  {(() => {
  const reqDocs = getRequiredDocsForStage(
    currentTab.task_type,
    isDry,
    permitNotRequired,
    containers.length,
    stageDocsConfig
  );
  if (reqDocs.length === 0) return null;
  return (
    <div className="flex flex-wrap items-center gap-1 mt-1">
      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
        Required docs:
      </span>
      {reqDocs.map((reqDoc) => {
        const done = standardDocs.some((d) => d.code === reqDoc.code && d.collected);
        return (
          <button
            key={reqDoc.code}
            type="button"
            disabled={done}
            title={done ? "Uploaded" : `Upload ${reqDoc.name}`}
            onClick={() => {
              setAttachmentContextDocNr(reqDoc.code);
              setAttachmentOpen(true);
            }}
            className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10.5px] font-semibold ${
              done
                ? "bg-emerald-50 border-emerald-200 text-emerald-700"
                : "bg-amber-50 border-amber-300 text-amber-800 hover:bg-amber-100 cursor-pointer"
            }`}
          >
            {done ? <Check size={10} strokeWidth={3} /> : <Paperclip size={10} />}
            {reqDoc.name}
          </button>
        );
      })}
    </div>
  );
})()}
                </div>

                {/* Status Chip & Stage Attachments */}
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setAttachmentContextDocNr(currentTab.task_type);
                      setAttachmentOpen(true);
                    }}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold cursor-pointer shadow-2xs"
                    title={`Attach or view documents for ${currentTab.title}`}
                  >
                    <Paperclip size={13} />
                    <span>Stage Docs</span>
                  </button>
                  <span
                    className={`px-3 py-1 rounded-xl text-xs font-bold uppercase tracking-wider ${
                      currentTask?.STATUS === "COMPLETED"
                        ? "bg-emerald-100 text-emerald-800"
                        : currentTask?.STATUS === "ON_HOLD"
                        ? "bg-amber-100 text-amber-800"
                        : "bg-blue-50 text-[#00378C] border border-blue-200"
                    }`}
                  >
                    {currentTask?.STATUS || "IN_PROGRESS"}
                  </span>
                </div>
              </div>

              {/* Read-Only Notice if applicable */}
              {currentTab.isReadOnly && (
                <div className="mb-4 p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600 flex items-center gap-2">
                  <Lock size={14} className="text-slate-400 shrink-0" />
                  <span>
                    <strong>Viewing Access Only:</strong> This milestone is assigned to <strong>{currentTab.assignedRole || currentTab.title}</strong>. Form inputs, hold controls, and stage advance actions are locked for your account.
                  </span>
                </div>
              )}

              {/* ── Level-Specific Sub-Panels ── */}

              {/* Level 1: FFD Review */}
              {currentFormTemplate === "FFD_REVIEW" && (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-slate-700">Master B/L / Doc Ref</label>
                    <input
                      type="text"
                      value={header?.BL_NUMBER || header?.DOC_REF || ""}
                      disabled
                      className="w-full h-[40px] text-xs px-3 rounded-xl border border-slate-200 bg-slate-50 text-slate-900 font-mono font-bold"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-slate-700">Planned Pull-out Date</label>
                    <FreightDatePicker
                      className="freight-calendar-field"
                      value={plannedPullOut}
                      onChange={(val) => setPlannedPullOut(val)}
                      disabled={currentTab.isReadOnly || currentTask?.STATUS === "COMPLETED"}
                      placeholder="DD/MM/YYYY"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-slate-700">Cargo Classification</label>
                    <button
                      type="button"
                      onClick={() => !currentTab.isReadOnly && currentTask?.STATUS !== "COMPLETED" && setIsDry(!isDry)}
                      disabled={currentTab.isReadOnly || currentTask?.STATUS === "COMPLETED"}
                      className={`w-full h-[40px] flex items-center justify-between px-3 rounded-xl border transition text-left cursor-pointer disabled:opacity-75 disabled:cursor-not-allowed ${
                        isDry
                          ? "bg-amber-50/70 border-amber-300 text-amber-900"
                          : "bg-blue-50/50 border-blue-200 text-blue-900"
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <span className={`w-2.5 h-2.5 rounded-full ${isDry ? "bg-amber-500" : "bg-blue-500"}`} />
                        <span className="text-xs font-semibold">{isDry ? "Dry General Cargo" : "Reefer / Foodstuffs"}</span>
                      </div>
                      <span className="text-[10px] uppercase tracking-wider font-bold px-1.5 py-0.5 rounded bg-white/80 border border-slate-200">
                        {isDry ? "No Permits" : "Permits Req"}
                      </span>
                    </button>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-slate-700">Priority Level</label>
                    <button
                      type="button"
                      onClick={() => !currentTab.isReadOnly && currentTask?.STATUS !== "COMPLETED" && setIsImportant(!isImportant)}
                      disabled={currentTab.isReadOnly || currentTask?.STATUS === "COMPLETED"}
                      className={`w-full h-[40px] flex items-center justify-between px-3 rounded-xl border transition text-left cursor-pointer disabled:opacity-75 disabled:cursor-not-allowed ${
                        isImportant
                          ? "bg-rose-50 border-rose-300 text-rose-800"
                          : "bg-slate-50 border-slate-200 text-slate-600"
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <span className={`w-2.5 h-2.5 rounded-full ${isImportant ? "bg-rose-600 animate-pulse" : "bg-slate-400"}`} />
                        <span className="text-xs font-semibold">{isImportant ? "★ VIP / High Priority" : "Standard Priority"}</span>
                      </div>
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-white/80 border border-slate-200">
                        {isImportant ? "FAST-TRACK" : "NORMAL"}
                      </span>
                    </button>
                  </div>
                </div>
              )}

              {/* Level 2: PRO Permits */}
              {currentFormTemplate === "PRO_PERMITS" && (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-start">
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-slate-700">Permit Reference Number</label>
                    <input
                      type="text"
                      placeholder="e.g. MOAF-PERMIT-2026-99"
                      value={permitRef}
                      onChange={(e) => setPermitRef(e.target.value)}
                      disabled={currentTab.isReadOnly || currentTask?.STATUS === "COMPLETED" || permitNotRequired}
                      className="w-full h-[40px] text-xs px-3 rounded-xl border border-slate-200 bg-white text-slate-800 font-mono focus:outline-none focus:ring-2 focus:ring-[#00378C]/20 focus:border-[#00378C] disabled:bg-slate-50 disabled:text-slate-400"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-slate-700">Exemption Status</label>
                    <div className="w-full h-[40px] p-1 rounded-xl border border-slate-200 bg-slate-100/80 grid grid-cols-2 gap-1">
                      <button
                        type="button"
                        disabled={currentTab.isReadOnly || currentTask?.STATUS === "COMPLETED"}
                        onClick={() => setPermitNotRequired(false)}
                        className={`rounded-lg text-xs font-semibold transition cursor-pointer disabled:cursor-not-allowed ${
                          !permitNotRequired
                            ? "bg-white text-[#00378C] shadow-2xs border border-slate-200/80"
                            : "text-slate-500 hover:text-slate-700"
                        }`}
                      >
                        Permit Required
                      </button>
                      <button
                        type="button"
                        disabled={currentTab.isReadOnly || currentTask?.STATUS === "COMPLETED"}
                        onClick={() => setPermitNotRequired(true)}
                        className={`rounded-lg text-xs font-semibold transition cursor-pointer disabled:cursor-not-allowed ${
                          permitNotRequired
                            ? "bg-amber-500 text-white shadow-2xs"
                            : "text-slate-500 hover:text-slate-700"
                        }`}
                      >
                        Not Required
                      </button>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-slate-700">Ministry Health Inspection</label>
                    <div className="w-full h-[40px] flex items-center gap-2 px-3 rounded-xl bg-emerald-50/80 text-emerald-700 border border-emerald-200 text-xs font-semibold">
                      <CheckCircle2 size={14} className="shrink-0" />
                      <span>MOAF Health Verified</span>
                    </div>
                  </div>
                </div>
              )}

              {/* Level 3: Customs Bayan */}
              {currentFormTemplate === "CUSTOMS_BAYAN" && (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-start">
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-slate-700">Customs Bayan Declaration No</label>
                    <input
                      type="text"
                      placeholder="e.g. BYN-26090001"
                      value={bayanNo}
                      onChange={(e) => setBayanNo(e.target.value)}
                      disabled={currentTab.isReadOnly || currentTask?.STATUS === "COMPLETED"}
                      className="w-full h-[40px] text-xs px-3 rounded-xl border border-slate-200 bg-white text-slate-800 font-mono focus:outline-none focus:ring-2 focus:ring-[#00378C]/20 focus:border-[#00378C] disabled:bg-slate-50 disabled:text-slate-400"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-slate-700">Bayan Date</label>
                    <FreightDatePicker
                      className="freight-calendar-field"
                      value={bayanDate}
                      onChange={(val) => setBayanDate(val)}
                      disabled={currentTab.isReadOnly || currentTask?.STATUS === "COMPLETED"}
                      placeholder="DD/MM/YYYY"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-slate-700">Customs Duty Release Status</label>
                    <select
                      value={customsStatus}
                      onChange={(e) => setCustomsStatus(e.target.value)}
                      disabled={currentTab.isReadOnly || currentTask?.STATUS === "COMPLETED"}
                      className="w-full h-[40px] text-xs px-3 rounded-xl border border-slate-200 bg-white text-slate-800 font-medium focus:outline-none focus:ring-2 focus:ring-[#00378C]/20 focus:border-[#00378C] disabled:bg-slate-50 disabled:text-slate-400"
                    >
                      <option value="NONE">None</option>
                      <option value="PENDING">Pending Customs Duty</option>
                      <option value="CONFIRMED">Duty Paid & Confirmed</option>
                    </select>
                  </div>
                </div>
              )}

              {/* Level 4: Delivery Order (DO) */}
              {currentFormTemplate === "SHIPPING_LINE_DO" && (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-start">
                  <div className="space-y-1.5">
                    <div className="whitespace-nowrap text-xs font-semibold text-slate-700">
                     DO Validity Date <b className="text-rose-500">*</b>
                    </div>
                    <FreightDatePicker
                      className="freight-calendar-field"
                      value={doValidityDate}
                      onChange={(val) => setDoValidityDate(val)}
                      disabled={currentTab.isReadOnly || currentTask?.STATUS === "COMPLETED"}
                      required
                      placeholder="DD/MM/YYYY"
                    />
                    <p className="text-[11px] text-slate-500 m-0">
                      Mandatory deadline for returning empty containers to line.
                    </p>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-slate-700">Current Countdown</label>
                    {doValidityDays !== null ? (
                      <div
                        className={`w-full h-[40px] flex items-center gap-2 px-3 rounded-xl border text-xs font-semibold ${
                          doValidityDays < 0
                            ? "bg-red-50 text-red-700 border-red-200"
                            : doValidityDays <= 3
                            ? "bg-amber-50 text-amber-700 border-amber-200"
                            : "bg-emerald-50 text-emerald-700 border-emerald-200"
                        }`}
                      >
                        <Clock size={14} className="shrink-0" />
                        <span>
                          {doValidityDays < 0
                            ? `${Math.abs(doValidityDays)} Days Overdue`
                            : `${doValidityDays} Days Remaining`}
                        </span>
                      </div>
                    ) : (
                      <div className="w-full h-[40px] flex items-center px-3 rounded-xl border border-dashed border-slate-200 bg-slate-50/70 text-xs text-slate-400 italic">
                        Date not yet set
                      </div>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-slate-700">Revalidation Status</label>
                    <div className="w-full h-[40px] flex items-center gap-2 px-3 rounded-xl border border-slate-200 bg-slate-50 text-slate-700 text-xs font-semibold">
                      <CheckCircle2 size={14} className="text-emerald-600 shrink-0" />
                      <span>Valid with Shipping Line</span>
                    </div>
                  </div>
                </div>
              )}

              {/* Level 5: CCRO / Port Police */}
              {currentFormTemplate === "CCRO" && (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-start">
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-slate-700">Port Police Seal Clearance</label>
                    <div className="w-full h-[40px] flex items-center gap-2 px-3 rounded-xl bg-emerald-50/80 text-emerald-700 border border-emerald-200 text-xs font-semibold">
                      <CheckCircle2 size={14} className="shrink-0" />
                      <span>Seals Inspected & Passed</span>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-slate-700">Gate Pass Stamped</label>
                    <div className="w-full h-[40px] flex items-center gap-2 px-3 rounded-xl bg-blue-50/80 text-[#00378C] border border-blue-200 text-xs font-semibold">
                      <CheckCircle2 size={14} className="shrink-0" />
                      <span>Customs Gate Pass Approved</span>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-slate-700">Containers Ready for Dispatch</label>
                    <div className="w-full h-[40px] flex items-center gap-2 px-3 rounded-xl border border-slate-200 bg-slate-50 text-slate-700 text-xs font-semibold">
                      <Truck size={14} className="text-slate-500 shrink-0" />
                      <span>{containers.length} Containers Stamped</span>
                    </div>
                  </div>
                </div>
              )}

              {/* Level 6: Transport Dispatch */}
              {currentFormTemplate === "TRANSPORT" && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-semibold text-slate-700 m-0">
                      Container Truck Allocation ({containers.length} total)
                    </p>
                    {!currentTab.isReadOnly && currentTask?.STATUS !== "COMPLETED" && (
                      <button
                        type="button"
                        onClick={() => {
                          setIsAddingContainer(true);
                          setSelectedContainerId("");
                          setSelectedContainerNo(header?.BL_NUMBER ? `${header.BL_NUMBER}-1` : `TRK-${containers.length + 1}`);
                          setAssignTruckPlate("");
                          setAssignDriverName("");
                          setAssignDriverPhone("");
                          setAssignEta("");
                          setAssignStatus("PULLED_OUT");
                          setAssignOffloadedAt("");
                          setAssignModalOpen(true);
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#00378C] hover:bg-[#002d72] text-white text-xs font-semibold cursor-pointer shadow-xs transition"
                      >
                        <Truck size={13} />
                        <span>+ Add / Assign Truck</span>
                      </button>
                    )}
                  </div>

                  <div className="rounded-xl border border-slate-200 overflow-hidden shadow-2xs">
                    <table className="w-full text-xs text-left border-collapse">
                      <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                        <tr>
                          <th className="p-2.5">Container No</th>
                          <th className="p-2.5">Type</th>
                          <th className="p-2.5">Seal No</th>
                          <th className="p-2.5">Status</th>
                          <th className="p-2.5">Truck Plate</th>
                          <th className="p-2.5">Driver</th>
                          <th className="p-2.5">Phone</th>
                          <th className="p-2.5">Offloaded</th>
                          <th className="p-2.5 text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 text-slate-700">
                        {containers.length === 0 ? (
                          <tr>
                            <td colSpan={9} className="p-6 text-center text-slate-500 text-xs">
                              No containers recorded for this shipment yet. Click{" "}
                              <strong>+ Add / Assign Truck</strong> above to allocate a truck &amp; driver.
                            </td>
                          </tr>
                        ) : (
                          containers.map((c, idx) => {
                      const containerNo = c.CONTAINER_NO || c.CONTAINER_NUMBER || "—";
                      const truckPlate = c.TRUCK_PLATE || c.TRUCK_PLATE_NUMBER || "—";
                      const sizeType = c.CONTN_TYPE || c.CONTAINER_TYPE || "40HC";
                      const sealNo = c.SEAL_NO || "—";
                      return (
                        <tr key={containerNo + idx} className="hover:bg-slate-50/70 transition">
                          <td className="p-3 font-mono font-bold text-slate-900 text-xs">
                            <div className="flex items-center gap-2">
                              <span className="w-2 h-2 rounded-full bg-blue-600" />
                              <span>{containerNo}</span>
                            </div>
                          </td>
                          <td className="p-3">
                            <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-800 font-mono text-[11px] font-semibold">
                              {sizeType}
                            </span>
                          </td>
                          <td className="p-3 font-mono text-slate-600 text-xs">{sealNo}</td>
                          <td className="p-3">
                            <span
                              className={`px-2.5 py-0.5 rounded-full text-[10.5px] font-bold ${
                                c.STATUS === "OFFLOADED" || c.STATUS === "RETURNED"
                                  ? "bg-emerald-100 text-emerald-800"
                                  : c.STATUS === "ASSIGNED" || c.STATUS === "IN_TRANSIT" || c.STATUS === "PULLED_OUT"
                                  ? "bg-blue-100 text-blue-800"
                                  : "bg-amber-100 text-amber-800"
                              }`}
                            >
                              {c.STATUS || "PENDING"}
                            </span>
                          </td>
                          <td className="p-3 font-mono font-bold text-slate-800 text-xs">{truckPlate}</td>
                          <td className="p-3 text-slate-700 text-xs">{c.DRIVER_NAME || "—"}</td>
                          <td className="p-3 font-mono text-slate-600 text-xs">{c.DRIVER_PHONE || "—"}</td>
                          <td className="p-3 text-slate-500 text-xs">{formatTrackingDateTime(c.OFFLOADED_AT)}</td>
                          <td className="p-3 text-right">
                            {!currentTab.isReadOnly && currentTask?.STATUS !== "COMPLETED" ? (
                              <button
                                type="button"
                                onClick={() => {
                                  setIsAddingContainer(false);
                                  setSelectedContainerId(String(c.CONTAINER_ID || ""));
                                  setSelectedContainerNo(containerNo);
                                  setAssignTruckPlate(truckPlate === "—" ? "" : truckPlate);
                                  setAssignDriverName(c.DRIVER_NAME || "");
                                  setAssignDriverPhone(c.DRIVER_PHONE || "");
                                  setAssignStatus((c.STATUS === "OFFLOADED" || c.STATUS === "PENDING" ? c.STATUS : "PULLED_OUT") as any);
                                  setAssignOffloadedAt(c.OFFLOADED_AT ? String(c.OFFLOADED_AT).slice(0, 16) : "");
                                  setAssignModalOpen(true);
                                }}
                                className="px-3 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 text-[#00378C] text-[11px] font-semibold cursor-pointer transition border border-blue-200 shadow-2xs"
                              >
                                Update Truck
                              </button>
                            ) : (
                              <span className="text-[11px] text-slate-400">Locked</span>
                            )}
                          </td>
                        </tr>
                      );
                    })
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* Level 7: DC Warehouse Offloading */}
              {currentFormTemplate === "DC_OFFLOAD" && (
                <div className="space-y-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-slate-700">DC Warehouse Remarks / Condition</label>
                    <input
                      type="text"
                      placeholder="e.g. Received in good order at Bayan DC, seal inspected, temperature checked -18C"
                      value={dcRemark}
                      onChange={(e) => setDcRemark(e.target.value)}
                      disabled={currentTab.isReadOnly || currentTask?.STATUS === "COMPLETED"}
                      className="w-full text-xs px-3 py-2 rounded-xl border border-slate-200 bg-white text-slate-800"
                    />
                  </div>
                </div>
              )}

              {/* ── Action Buttons Footer ── */}
              {/* Compulsory Stage Documents Banner */}
              {/* {(() => {
                const reqDocs = getRequiredDocsForStage(
                  currentTab.task_type,
                  isDry,
                  permitNotRequired,
                  containers.length,
                  (navConfig as any)?.stage_docs_config
                );
                if (reqDocs.length === 0) return null;
                return (
                  <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200/80 bg-slate-50/80 px-3.5 py-2.5 text-xs">
                    <span className="font-bold text-slate-600 uppercase tracking-wider text-[10px]">
                      Stage Compulsory Docs:
                    </span>
                    {reqDocs.map((reqDoc) => {
                      const done = standardDocs.some((d) => d.code === reqDoc.code && d.collected);
                      return done ? (
                        <span
                          key={reqDoc.code}
                          className="inline-flex items-center gap-1 rounded-full bg-emerald-100 border border-emerald-200 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800"
                        >
                          <Check size={11} strokeWidth={3} />
                          {reqDoc.name}
                        </span>
                      ) : (
                        <button
                          key={reqDoc.code}
                          type="button"
                          onClick={() => {
                            setAttachmentContextDocNr(reqDoc.code);
                            setAttachmentOpen(true);
                          }}
                          className="inline-flex items-center gap-1 rounded-full bg-amber-100 hover:bg-amber-200 border border-amber-300 px-2.5 py-0.5 text-[11px] font-semibold text-amber-900 cursor-pointer transition"
                        >
                          <Paperclip size={11} />
                          Upload {reqDoc.name}
                        </button>
                      );
                    })}
                  </div>
                );
              })()} */}

              <div className="flex flex-wrap items-center justify-between pt-2 mt-2 border-t border-slate-100 gap-3">
                {/* Left: Hold & Release Actions */}
                <div className="flex items-center gap-2">
                  {!currentTab.isReadOnly && currentTask?.STATUS !== "COMPLETED" && (
                    <>
                      {currentTask?.STATUS === "ON_HOLD" ? (
                        <button
                          type="button"
                          onClick={() => setReleaseModalOpen(true)}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer shadow-xs transition"
                        >
                          <Unlock size={14} />
                          <span>Release Hold</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setHoldModalOpen(true)}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-800 text-xs font-semibold cursor-pointer shadow-xs transition"
                        >
                          <AlertTriangle size={14} />
                          <span>Put on Hold</span>
                        </button>
                      )}
                    </>
                  )}
                </div>

                {/* Right: Advance Stage */}
                <div className="flex items-center gap-2">
                  {(() => {
                    const blockingPrev = currentTask
                      ? tasks.find((t) => Number(t.FLOW_LEVEL) < Number(currentTask.FLOW_LEVEL) && t.STATUS !== "COMPLETED")
                      : undefined;
                    const reqDocsForStage = getRequiredDocsForStage(
                      currentTab.task_type,
                      isDry,
                      permitNotRequired,
                      containers.length,
                      (navConfig as any)?.stage_docs_config
                    );
                    const missingDocsForStage = reqDocsForStage.filter(
                      (reqDoc) => !standardDocs.some((d) => d.code === reqDoc.code && d.collected)
                    );
                    if (!currentTab.isReadOnly && currentTask?.STATUS !== "COMPLETED") {
                      return (
                        <div className="flex flex-wrap items-center gap-2">
                          {blockingPrev && (
                            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-amber-800 bg-amber-50 px-3 py-1.5 rounded-xl border border-amber-200">
                              <AlertTriangle size={13} />
                              Waiting for {blockingPrev.TASK_TYPE} ({blockingPrev.STATUS})
                            </span>
                          )}
                          <button
                            type="button"
                            onClick={() => void handleCompleteTask(false)}
                            // disabled={updating || Boolean(blockingPrev) || missingDocsForStage.length > 0}
                            disabled={updating || currentTask?.STATUS === "ON_HOLD" || Boolean(blockingPrev) || missingDocsForStage.length > 0}
                            title={
                              missingDocsForStage.length > 0
                                ? `Upload compulsory docs first: ${missingDocsForStage.map((d) => d.name).join(", ")}`
                                : undefined
                            }
                            className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-gradient-to-r from-[#00378C] to-blue-700 hover:from-[#002d72] hover:to-blue-800 text-white text-xs font-bold cursor-pointer shadow-sm disabled:opacity-50 disabled:cursor-not-allowed transition"
                          >
                            {updating ? <RefreshCw size={13} className="animate-spin" /> : <CheckCircle2 size={13} />}
                            <span>
                              {currentTab.flow_level === (navConfig?.last_level || navConfig?.activeTabs.length || 0)
                                ? "Complete Final Stage & Handover to Finance 🎉"
                                : `Complete ${currentTab.title} & Proceed ➔`}
                            </span>
                          </button>
                        </div>
                      );
                    }
                    return null;
                  })()}
                  {currentTask?.STATUS === "COMPLETED" && (
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 bg-emerald-50 px-4 py-2 rounded-xl border border-emerald-200">
                      <CheckCircle2 size={15} /> Stage Completed by {currentTask.COMPLETED_BY || "Admin"}
                    </span>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* When no stages are permitted for the user */}
          {!currentTab && navConfig && navConfig.activeTabs.length === 0 && (
            <div className="bg-white rounded-2xl border border-dashed border-amber-200 p-8 text-center bg-amber-50/40">
              <ShieldAlert className="w-10 h-10 text-amber-500 mx-auto mb-2" />
              <h3 className="text-base font-bold text-slate-800 m-0">No Tracker Stages Assigned</h3>
              <p className="text-xs text-slate-500 mt-1.5 max-w-md mx-auto">
                Your login account does not currently have permission to access milestone tracking stages for this shipment. Please contact your administrator to grant access in <code>SEC_ROLE_FUNCTION_ACCESS_USER</code>.
              </p>
            </div>
          )}

          {/* ── 5. Bottom Tabs: Containers Live Monitor, Audit Event Trail & Documents ── */}
          <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs overflow-hidden">
            {/* Sub-Tabs Header */}
            <div className="flex flex-wrap border-b border-slate-200 bg-slate-50/70 px-4 pt-2 gap-2">
              <button
                type="button"
                onClick={() => setBottomTab("containers")}
                className={`flex items-center gap-2 px-4 py-2.5 text-xs font-semibold border-b-2 transition-all cursor-pointer ${
                  bottomTab === "containers"
                    ? "border-[#00378C] text-[#00378C] bg-white rounded-t-xl"
                    : "border-transparent text-slate-500 hover:text-slate-700"
                }`}
              >
                <Truck size={14} />
                <span>Containers Fleet Matrix ({containers.length})</span>
              </button>

              <button
                type="button"
                onClick={() => setBottomTab("audit")}
                className={`flex items-center gap-2 px-4 py-2.5 text-xs font-semibold border-b-2 transition-all cursor-pointer ${
                  bottomTab === "audit"
                    ? "border-[#00378C] text-[#00378C] bg-white rounded-t-xl"
                    : "border-transparent text-slate-500 hover:text-slate-700"
                }`}
              >
                <Clock size={14} />
                <span>Audit Trail & Event Timeline ({events.length})</span>
              </button>
            </div>

            {/* Tab 1: Containers Fleet Matrix */}
            {bottomTab === "containers" && (
              <div className="p-4">
                {containers.length === 0 ? (
                  <p className="text-xs text-slate-400 italic p-6 text-center">
                    No containers recorded for this job yet.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs text-left border-collapse">
                      <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                        <tr>
                          <th className="p-2.5">Container No</th>
                          <th className="p-2.5">Size/Type</th>
                          <th className="p-2.5">Seal No</th>
                          <th className="p-2.5">Status</th>
                          <th className="p-2.5">Truck Plate</th>
                          <th className="p-2.5">Driver Name</th>
                          <th className="p-2.5">Driver Phone</th>
                          <th className="p-2.5">Offloaded At</th>
                          <th className="p-2.5 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 text-slate-700">
                        {containers.map((c, idx) => (
                          <tr key={c.CONTAINER_NO || c.CONTAINER_NUMBER || String(idx)} className="hover:bg-slate-50/50">
                            <td className="p-2.5 font-bold font-mono text-slate-900">{c.CONTAINER_NO || c.CONTAINER_NUMBER || "—"}</td>
                            <td className="p-2.5">{c.CONTN_TYPE || "40HC"}</td>
                            <td className="p-2.5 font-mono">{c.SEAL_NO || "—"}</td>
                            <td className="p-2.5">
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10.5px] font-semibold ${
                                  c.STATUS === "OFFLOADED" || c.STATUS === "RETURNED"
                                    ? "bg-emerald-100 text-emerald-800"
                                    : c.STATUS === "ASSIGNED" || c.STATUS === "IN_TRANSIT"
                                    ? "bg-blue-100 text-blue-800"
                                    : "bg-slate-100 text-slate-600"
                                }`}
                              >
                                {c.STATUS}
                              </span>
                            </td>
                            <td className="p-2.5 font-mono font-semibold">{c.TRUCK_PLATE || c.TRUCK_PLATE_NUMBER || "—"}</td>
                            <td className="p-2.5">{c.DRIVER_NAME || "—"}</td>
                            <td className="p-2.5 font-mono">{c.DRIVER_PHONE || "—"}</td>
                            <td className="p-2.5">{formatTrackingDateTime(c.OFFLOADED_AT)}</td>
                            <td className="p-2.5 text-right">
                              {!readOnly && navConfig?.user_team !== "CUSTOMER" && navConfig?.user_team !== "FINANCE" && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setIsAddingContainer(false);
                                    setSelectedContainerId(String(c.CONTAINER_ID || ""));
                                    setSelectedContainerNo(c.CONTAINER_NO || c.CONTAINER_NUMBER || "");
                                    setAssignTruckPlate(c.TRUCK_PLATE || c.TRUCK_PLATE_NUMBER || "");
                                    setAssignDriverName(c.DRIVER_NAME || "");
                                    setAssignDriverPhone(c.DRIVER_PHONE || "");
                                    setAssignStatus((c.STATUS === "OFFLOADED" || c.STATUS === "PENDING" ? c.STATUS : "PULLED_OUT") as any);
                                    setAssignOffloadedAt(c.OFFLOADED_AT ? String(c.OFFLOADED_AT).slice(0, 16) : "");
                                    setAssignModalOpen(true);
                                  }}
                                  className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-semibold cursor-pointer transition"
                                >
                                  Update Truck
                                </button>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            {/* Tab 2: Audit Event Trail */}
            {bottomTab === "audit" && (
              <div className="p-5 space-y-3">
                {events.length === 0 ? (
                  <p className="text-xs text-slate-400 italic p-6 text-center">
                    No events recorded yet.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {events.map((e, idx) => (
                      <div key={idx} className="flex items-start gap-3 text-xs">
                        <div className="w-7 h-7 rounded-full bg-blue-50 text-[#00378C] flex items-center justify-center shrink-0 mt-0.5 font-bold">
                          <Clock size={14} />
                        </div>
                        <div className="flex-1 bg-slate-50 rounded-xl p-3 border border-slate-100">
                          <div className="flex items-center justify-between">
                            <span className="font-bold text-slate-900">{e.EVENT_TYPE}</span>
                            <span className="text-[11px] text-slate-400 font-mono">
                              {formatTrackingDateTime(e.CREATED_DT)}
                            </span>
                          </div>
                          <p className="text-slate-600 mt-1 m-0">{e.REMARK || "State transition logged"}</p>
                          <p className="text-[11px] text-slate-400 mt-1 m-0">
                            Actor: <strong>{e.ACTOR_ID}</strong>
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Embedded Document Checklist Tray */}
        <div className="lg:col-span-4 xl:col-span-3 space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-4 space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <div className="flex items-center gap-2 text-slate-800">
                <FileCheck size={16} className="text-[#00378C]" />
                <h4 className="text-xs font-bold uppercase tracking-wider m-0">Documents Checklist</h4>
              </div>
              <div className="flex items-center gap-2.5">
                {!readOnly && (
                  <button
                    type="button"
                    onClick={() => setSplitPdfOpen(true)}
                    title="Split a bundled PDF into separate checklist documents"
                    className="flex items-center gap-1 text-[11px] font-semibold text-indigo-700 hover:underline cursor-pointer"
                  >
                    <Scissors size={12} />
                    <span>Split PDF</span>
                  </button>
                )}
                {!readOnly && (
                  <button
                    type="button"
                    onClick={() => {
                      setAttachmentContextDocNr("");
                      setAttachmentOpen(true);
                    }}
                    className="text-[11px] font-semibold text-[#00378C] hover:underline cursor-pointer"
                  >
                    All Files
                  </button>
                )}
              </div>
            </div>

            <div className="space-y-1.5 max-h-[460px] overflow-y-auto pr-1">
              {standardDocs.map((doc) => (
                <div
                  key={doc.code}
                  className={`flex items-center justify-between p-2.5 rounded-xl transition border text-xs ${
                    doc.collected
                      ? "bg-emerald-50/40 border-emerald-200/80 hover:bg-emerald-50"
                      : "bg-white border-slate-200/80 hover:border-blue-300 hover:bg-slate-50/50"
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    <span
                      className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 text-xs shadow-2xs ${
                        doc.collected
                          ? "bg-emerald-600 text-white font-bold"
                          : "border border-slate-300 bg-slate-50 text-slate-400"
                      }`}
                    >
                      {doc.collected ? <Check size={12} strokeWidth={3} /> : null}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className={`truncate text-xs ${doc.collected ? "text-slate-900 font-bold" : "text-slate-700 font-semibold"}`}>
                          {doc.name}
                        </span>
                        {doc.mandatory && !doc.collected && (
                          <span className="text-[9px] font-extrabold uppercase text-rose-600 bg-rose-50 border border-rose-200 px-1.5 py-0.2 rounded shrink-0">
                            Required
                          </span>
                        )}
                      </div>
                      {doc.ref && (
                        <p className="text-[10px] font-mono text-slate-500 m-0 truncate">Ref: {doc.ref}</p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {doc.collected && doc.path ? (
                      <>
                        <button
                          type="button"
                          onClick={() => openDocViewer(doc.name, doc.path)}
                          title="View / Preview PDF document"
                          className="flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-100 hover:bg-emerald-200 text-emerald-800 text-[11px] font-bold cursor-pointer transition shadow-2xs"
                        >
                          <Eye size={12} />
                          <span>View</span>
                        </button>
                        {canModifyDoc(doc.code) && (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                setAttachmentContextDocNr(doc.code);
                                setAttachmentOpen(true);
                              }}
                              title="Replace / Re-upload document"
                              className="p-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600 cursor-pointer transition"
                            >
                              <Paperclip size={11} />
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleDeleteChecklistDoc(doc.code, doc.name)}
                              disabled={updating}
                              title="Remove attached document"
                              className="p-1 rounded-lg bg-red-50 hover:bg-red-100 text-red-600 cursor-pointer transition border border-red-200/80 disabled:opacity-50"
                            >
                              <Trash2 size={11} />
                            </button>
                          </>
                        )}
                      </>
                    ) : doc.collected ? (
                      <>
                        <span className="text-[10.5px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                          ✓ Collected
                        </span>
                        {canModifyDoc(doc.code) && (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                setAttachmentContextDocNr(doc.code);
                                setAttachmentOpen(true);
                              }}
                              title="Attach PDF file"
                              className="p-1 rounded-lg bg-blue-50 hover:bg-blue-100 text-[#00378C] cursor-pointer transition border border-blue-200"
                            >
                              <Paperclip size={11} />
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleDeleteChecklistDoc(doc.code, doc.name)}
                              disabled={updating}
                              title="Remove collected status"
                              className="p-1 rounded-lg bg-red-50 hover:bg-red-100 text-red-600 cursor-pointer transition border border-red-200/80 disabled:opacity-50"
                            >
                              <Trash2 size={11} />
                            </button>
                          </>
                        )}
                      </>
                    ) : canModifyDoc(doc.code) ? (
                      <button
                        type="button"
                        onClick={() => {
                          setAttachmentContextDocNr(doc.code);
                          setAttachmentOpen(true);
                        }}
                        title="Upload document"
                        className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 text-[#00378C] text-[11px] font-semibold cursor-pointer transition border border-blue-200"
                      >
                        <Paperclip size={12} />
                        <span>Upload</span>
                      </button>
                    ) : (
                      <span className="text-[11px] text-slate-400">Pending</span>
                    )}
                  </div>
                </div>
              ))}

              {otherAttachedDocs.length > 0 && (
                <div className="pt-2 mt-2 border-t border-slate-100 space-y-1.5">
                  <div className="text-[10.5px] font-bold uppercase tracking-wider text-slate-500 px-0.5">
                    Additional Attached Docs ({otherAttachedDocs.length})
                  </div>
                  {otherAttachedDocs.map((extra, idx) => (
                    <div
                      key={`${extra.code}-${idx}`}
                      className={`flex items-center justify-between p-2 rounded-xl border text-xs ${
                        extra.collected
                          ? "bg-emerald-50/40 border-emerald-200/80"
                          : "bg-slate-50/60 border-slate-200/80"
                      }`}
                    >
                      <div className="min-w-0 flex-1 pr-2">
                        <div className="truncate font-semibold text-slate-800 text-[11.5px]">{extra.name}</div>
                        <div className="text-[10px] font-mono text-slate-500 truncate">
                          {extra.code}{extra.ref ? ` • ${extra.ref}` : ""}
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        {extra.path ? (
                          <button
                            type="button"
                            onClick={() => openDocViewer(extra.name, extra.path)}
                            className="flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-100 hover:bg-emerald-200 text-emerald-800 text-[11px] font-bold cursor-pointer transition"
                          >
                            <Eye size={11} />
                            <span>View</span>
                          </button>
                        ) : extra.collected ? (
                          <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded-full">
                            ✓ Collected
                          </span>
                        ) : null}
                        {canModifyDoc(extra.code) && (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                setAttachmentContextDocNr(extra.code);
                                setAttachmentOpen(true);
                              }}
                              title="Attach / Re-upload"
                              className="p-1 rounded-lg bg-blue-50 hover:bg-blue-100 text-[#00378C] cursor-pointer transition border border-blue-200"
                            >
                              <Paperclip size={11} />
                            </button>
                            {(extra.collected || extra.path) && (
                              <button
                                type="button"
                                onClick={() => void handleDeleteChecklistDoc(extra.code, extra.name)}
                                disabled={updating}
                                title="Remove attached document"
                                className="p-1 rounded-lg bg-red-50 hover:bg-red-100 text-red-600 cursor-pointer transition border border-red-200/80 disabled:opacity-50"
                              >
                                <Trash2 size={11} />
                              </button>
                            )}
                          </>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs">
              <span className="text-slate-500 text-[11px]">
                {standardDocs.filter((d) => d.collected).length} of {standardDocs.length} Collected
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* ── Hold Modal Dialog ── */}
      {holdModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full shadow-2xl p-5 border border-slate-200">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2 text-amber-700">
                <AlertTriangle size={18} />
                <h4 className="text-sm font-bold m-0">Assign Operational Hold</h4>
              </div>
              <button
                type="button"
                onClick={() => setHoldModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <div className="space-y-3 mt-4 text-xs">
              {isAddingContainer && (
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Container / Waybill Reference *</label>
                  <input
                    type="text"
                    placeholder="e.g. MSKU1234567"
                    value={selectedContainerNo}
                    onChange={(e) => setSelectedContainerNo(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white font-mono"
                  />
                </div>
              )}
              <div>
                <label className="font-semibold text-slate-700 block mb-1">External Entity</label>
                <select
                  value={holdEntity}
                  onChange={(e) => {
                    setHoldEntity(e.target.value);
                    setHoldReason("");
                  }}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                >
                  {ENTITY_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="font-semibold text-slate-700 block mb-1">Hold Reason</label>
                <select
                  value={holdReason}
                  onChange={(e) => setHoldReason(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                >
                  <option value="">Select reason...</option>
                  {(HOLD_REASONS_MAP[holdEntity] || HOLD_REASONS_MAP.OTHER).map((r) => (
                    <option key={r.value} value={r.value}>
                      {r.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="font-semibold text-slate-700 block mb-1">Hold Remark / Explanation</label>
                <textarea
                  rows={3}
                  value={holdRemark}
                  onChange={(e) => setHoldRemark(e.target.value)}
                  placeholder="Explain why this task is held and what is required to unblock it..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white resize-none"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-4 mt-4 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setHoldModalOpen(false)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleAssignHold}
                disabled={updating || !holdReason || !holdRemark}
                className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold cursor-pointer shadow-xs disabled:opacity-50"
              >
                {updating ? "Saving..." : "Confirm Hold"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Release Hold Modal Dialog ── */}
      {releaseModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full shadow-2xl p-5 border border-slate-200">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2 text-emerald-700">
                <Unlock size={18} />
                <h4 className="text-sm font-bold m-0">Release Operational Hold</h4>
              </div>
              <button
                type="button"
                onClick={() => setReleaseModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <div className="space-y-3 mt-4 text-xs">
              <p className="text-slate-600">
                Provide resolution notes explaining how the issue was resolved so this stage can resume:
              </p>
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Resolution Remark</label>
                <textarea
                  rows={3}
                  value={releaseRemark}
                  onChange={(e) => setReleaseRemark(e.target.value)}
                  placeholder="e.g. MOAF permit approved and attached. Ready to proceed."
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white resize-none"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-4 mt-4 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setReleaseModalOpen(false)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleReleaseHold}
                disabled={updating}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer shadow-xs disabled:opacity-50"
              >
                {updating ? "Saving..." : "Release Hold"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Assign Truck Modal Dialog ── */}
      {assignModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full shadow-2xl p-5 border border-slate-200">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2 text-[#00378C]">
                <Truck size={18} />
                <h4 className="text-sm font-bold m-0">Assign Truck — {selectedContainerNo}</h4>
              </div>
              <button
                type="button"
                onClick={() => setAssignModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <div className="space-y-3 mt-4 text-xs">
              {isAddingContainer && (
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Container / Waybill Reference *</label>
                  <input
                    type="text"
                    placeholder="e.g. MSKU1234567"
                    value={selectedContainerNo}
                    onChange={(e) => setSelectedContainerNo(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white font-mono"
                  />
                </div>
              )}
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Truck Plate Number *</label>
                <input
                  type="text"
                  placeholder="e.g. 1234-AA"
                  value={assignTruckPlate}
                  disabled={currentFormTemplate === "DC_OFFLOAD"}
                  onChange={(e) => setAssignTruckPlate(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white font-mono"
                />
              </div>

              <div>
                <label className="font-semibold text-slate-700 block mb-1">Driver Name</label>
                <input
                  type="text"
                  placeholder="e.g. Ahmed Al-Balushi"
                  value={assignDriverName}
                  disabled={currentFormTemplate === "DC_OFFLOAD"}
                  onChange={(e) => setAssignDriverName(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                />
              </div>

              <div>
                <label className="font-semibold text-slate-700 block mb-1">Driver Phone</label>
                <input
                  type="text"
                  placeholder="e.g. +968 9123 4567"
                  value={assignDriverPhone}
                  disabled={currentFormTemplate === "DC_OFFLOAD"}
                  onChange={(e) => setAssignDriverPhone(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white font-mono"
                />
              </div>

              <div>
                <label className="font-semibold text-slate-700 block mb-1">Container Status</label>
                <select
                  value={assignStatus}
                  onChange={(e) => setAssignStatus(e.target.value as any)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs"
                >
                  <option value="PENDING">PENDING</option>
                  <option value="PULLED_OUT">PULLED_OUT (In Transit)</option>
                  <option value="OFFLOADED">OFFLOADED (Delivered at DC)</option>
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Expected Arrival (ETA) to DC</label>
                  <FreightDateTimePicker
                    className="freight-calendar-field"
                    value={assignEta}
                  disabled={currentFormTemplate === "DC_OFFLOAD"}
                    onChange={(val) => setAssignEta(val)}
                    placeholder="DD/MM/YYYY"
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Offloaded At (Date / Time)</label>
                  <FreightDateTimePicker
                    className="freight-calendar-field"
                    value={assignOffloadedAt}
                    onChange={(val) => setAssignOffloadedAt(val)}
                    placeholder="DD/MM/YYYY"
                  />
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-4 mt-4 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setAssignModalOpen(false)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveTruckAssignment}
                disabled={updating || !assignTruckPlate}
                className="px-4 py-2 rounded-xl bg-[#00378C] hover:bg-[#002d72] text-white text-xs font-semibold cursor-pointer shadow-xs disabled:opacity-50"
              >
                Assign & Dispatch
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── PDF Bundle Splitter Dialog ── */}
      <FreightPdfSplitDialog
        open={splitPdfOpen}
        onClose={() => setSplitPdfOpen(false)}
        companyCode={companyCode}
        prinCode={prinCode}
        jobNo={jobNo}
        userId={loginId}
        jobDocs={[...standardDocs.map(doc=>({DOC_NR:doc.code,DOCUMENT_TYPE:doc.name,COLLECTED:doc.collected?"Y":"N",DOC_PATH:doc.path})),...otherAttachedDocs.map(doc=>({DOC_NR:doc.code,DOCUMENT_TYPE:doc.name,COLLECTED:doc.collected?"Y":"N",DOC_PATH:doc.path}))]}
        onSplitSuccess={() => {
          void refreshDocsOnly();
        }}
      />

      {/* ── Attachments Dialog ── */}
      <FreightAttachmentDialog
        open={attachmentOpen}
        onClose={() => {
          setAttachmentOpen(false);
          void refreshDocsOnly();
        }}
        title={attachmentContextDocNr ? `Document (${attachmentContextDocNr}) - Job ${jobNo}` : `Tracking Documents - Job ${jobNo}`}
        companyCode={companyCode}
        prinCode={prinCode}
        jobNo={jobNo}
        docNr={attachmentContextDocNr}
        context={attachmentContextDocNr ? "DOC" : "JOB"}
        loginId={loginId}
        isAdmin={isAdminUser}
        readOnly={readOnly || (attachmentContextDocNr ? !canModifyDoc(attachmentContextDocNr) : false)}
        onUploaded={() => {
          void refreshDocsOnly();
        }}
      />

      {/* ── Stage-Gated Document Verification Warning Modal ── */}
      {docWarningModalOpen && missingDocNotice && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full shadow-2xl p-5 border border-amber-200">
            <div className="flex items-center justify-between pb-3 border-b border-amber-100">
              <div className="flex items-center gap-2 text-amber-800">
                <FileCheck size={20} className="text-amber-600" />
                <h4 className="text-sm font-bold m-0">Document Compliance Verification</h4>
              </div>
              <button
                type="button"
                onClick={() => setDocWarningModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <div className="space-y-3 mt-4 text-xs">
              <p className="text-slate-700 leading-relaxed m-0">
                Stage <strong>{currentTab?.title}</strong> requires document <strong>{missingDocNotice.docName}</strong>. Standard Freight ERP compliance recommends attaching this document before advancing.
              </p>
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 flex items-center gap-2">
                <AlertTriangle size={16} className="shrink-0 text-amber-700" />
                <span>
                  Please attach this required document before advancing this stage.
                </span>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-4 mt-4 border-t border-slate-100">
              <button
                type="button"
                onClick={() => {
                  setDocWarningModalOpen(false);
                  setAttachmentContextDocNr(missingDocNotice.docCode);
                  setAttachmentOpen(true);
                }}
                className="px-3.5 py-2 rounded-xl bg-[#00378C] hover:bg-[#002d72] text-white text-xs font-semibold cursor-pointer shadow-xs transition"
              >
                + Attach Document Now
              </button>
              <button
                type="button"
                onClick={() => setDocWarningModalOpen(false)}
                className="px-3.5 py-2 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 text-xs font-semibold cursor-pointer transition"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Mail & Admin Settings Dialog ── */}
      {/* ── Built-In Freight PDF Reader / Document Viewer Modal ── */}
      {pdfModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-2 md:p-6 animate-in fade-in duration-150">
          <div className="bg-white rounded-2xl w-full max-w-5xl h-[88vh] shadow-2xl flex flex-col border border-slate-200 overflow-hidden">
            {/* Modal Header */}
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-100 bg-slate-50/80">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-blue-100 text-[#00378C] flex items-center justify-center">
                  <FileText size={18} />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-slate-900 m-0 leading-tight">
                    {pdfModalTitle || "Shipment Document Viewer"}
                  </h4>
                  <p className="text-[11px] text-slate-500 m-0">
                    Job: <span className="font-mono font-bold text-slate-700">{jobNo}</span>
                    {header?.BL_NUMBER && <> • B/L: <span className="font-mono font-bold text-slate-700">{header.BL_NUMBER}</span></>}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                {pdfModalUrl && (
                  <a
                    href={pdfModalUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold shadow-2xs transition"
                  >
                    <ExternalLink size={13} />
                    <span>Open in New Tab</span>
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => setPdfModalOpen(false)}
                  className="w-8 h-8 rounded-lg hover:bg-slate-200 text-slate-500 hover:text-slate-800 flex items-center justify-center transition cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            {/* Viewer Body */}
            <div className="flex-1 bg-slate-100 p-2 relative overflow-hidden">
              {pdfModalUrl ? (
                <iframe
                  title="Shipment Document Preview"
                  src={pdfModalUrl}
                  className="w-full h-full rounded-xl border border-slate-200 bg-white shadow-inner"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center text-slate-400 text-xs">
                  <FileText size={36} className="mb-2 text-slate-300" />
                  <p>Document URL is not available.</p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {navConfig?.can_manage_settings && (
        <FreightTrackerSettingsDialog
          open={settingsOpen}
          onClose={() => setSettingsOpen(false)}
        />
      )}
    </div>
  );
}

function matchesDocCode(jd: LookupRow, docCode: string): boolean {
  const code = String(docCode || "").toUpperCase().trim();
  if (!code) return false;
  const nr = String(jd.DOC_NR || jd.DOC_CODE || jd.doc_code || jd.doc_nr || "").toUpperCase().trim();
  const knownShortCodes = new Set([
    "CI", "DOC-01",
    "PL", "DOC-02",
    "BL", "DOC01", "DOC-03",
    "COO", "DOC-04",
    "PRM", "HC", "DOC-05",
    "BYN", "DOC-06",
    "DO", "DOC-07",
    "CCRO", "DOC-08",
    "DCR", "DN", "DOC-09",
    "HALAL",
  ]);
  if (knownShortCodes.has(nr)) {
    if (code === "CI") return nr === "CI" || nr === "DOC-01";
    if (code === "PL") return nr === "PL" || nr === "DOC-02";
    if (code === "BL") return nr === "BL" || nr === "DOC01" || nr === "DOC-03";
    if (code === "COO") return nr === "COO" || nr === "DOC-04";
    if (code === "PRM") return nr === "PRM" || nr === "HC" || nr === "DOC-05";
    if (code === "BYN") return nr === "BYN" || nr === "DOC-06";
    if (code === "DO") return nr === "DO" || nr === "DOC-07";
    if (code === "CCRO") return nr === "CCRO" || nr === "DOC-08";
    if (code === "DCR") return nr === "DCR" || nr === "DN" || nr === "DOC-09";
    return nr === code;
  }
  const type = String(jd.DOCUMENT_TYPE || jd.DOC_DESC || jd.DOC_NAME || jd.doc_name || "").toUpperCase().trim();
  if (code === "CI") return nr === "00018" || nr === "00002" || type.includes("COMMERCIAL");
  if (code === "PL") return nr === "00017" || nr === "00001" || type.includes("PACKING");
  if (code === "BL") return nr === "00020" || nr === "00024" || nr === "00004" || nr === "00008" || type.includes("TRANSFER") || type.includes("BILL") || type.includes("LADING") || type.includes("AWB") || type.includes("WAYBILL");
  if (code === "COO") return nr === "00019" || nr === "00003" || type.includes("ORIGIN");
  if (code === "HALAL") return type.includes("HALAL");
  if (code === "PRM") return type.includes("PERMIT") || type.includes("MINISTRY") || type.includes("MOAF") || type.includes("HEALTH");
  if (code === "BYN") return nr === "00062" || nr === "00060" || type.includes("BAYAN") || type.includes("CUSTOM") || type.includes("CLEARANCE");
  if (code === "DO") return nr === "00057" || nr === "00055" || type.includes("DELIVERY ORDER");
  if (code === "CCRO") return type.includes("CCRO") || type.includes("POLICE") || type.includes("GATE PASS");
  if (code === "DCR") return type.includes("DC RECEIV") || type.includes("INSPECTION") || type.includes("DELIVERY NOTE");
  return nr === code || type.includes(code);
}

const DOC_CODE_LABELS: Record<string, string> = {
  CI: "Commercial Invoice",
  PL: "Packing List",
  BL: "Bill of Lading",
  COO: "Certificate of Origin",
  HALAL: "Halal Certificate",
  PRM: "Ministry Import Permit",
  BYN: "Customs Bayan Declaration",
  DO: "Delivery Order (DO)",
  CCRO: "Port Police / CCRO Pass",
  DCR: "DC Receiving Inspection",
};

function legacyRequiredDocsForStage(
  taskType: string | undefined,
  isDry: boolean,
  permitNotRequired: boolean,
  containerCount: number,
  stageDocsConfig?: Record<string, string[]>
): Array<{ code: string; name: string }> {
  const tt = String(taskType || "").toUpperCase();
  if (stageDocsConfig && Array.isArray(stageDocsConfig[tt])) {
    return stageDocsConfig[tt]
      .filter((code) => !(code === "PRM" && (isDry || permitNotRequired)))
      .filter((code) => !(code === "CCRO" && containerCount === 0))
      .map((code) => ({ code, name: DOC_CODE_LABELS[code] || code }));
  }
  if (tt === "FFD_REVIEW") {
    return [
      { code: "CI", name: "Commercial Invoice" },
      { code: "PL", name: "Packing List" },
      { code: "BL", name: "Bill of Lading" },
    ];
  }
  if ((tt === "PRO_PERMITS" || tt === "PERMIT") && !isDry && !permitNotRequired) {
    return [{ code: "PRM", name: "Ministry Import Permit" }];
  }
  if (tt === "CUSTOMS_BAYAN" || tt === "BAYAN") {
    return [{ code: "BYN", name: "Customs Bayan Declaration" }];
  }
  if (tt === "SHIPPING_LINE_DO" || tt === "DO") {
    return [{ code: "DO", name: "Delivery Order (DO)" }];
  }
  if (tt === "CCRO" && containerCount > 0) {
    return [{ code: "CCRO", name: "Port Police / CCRO Pass" }];
  }
  if (tt === "DC_OFFLOAD" || tt === "DC") {
    return [{ code: "DCR", name: "DC Receiving Inspection" }];
  }
  return [];
}
