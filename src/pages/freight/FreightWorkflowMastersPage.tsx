import {FreightMailSettingsPanel} from "./FreightMailSettingsPanel";
import {FreightDocumentMasterPanel, type FreightDocumentType} from "./FreightDocumentMasterPanel";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  Clock,
  Mail,
  Zap,
  ArrowDown,
  ArrowUp,
  Check,
  CheckCircle2,
  GitBranch,
  Layers,
  Loader2,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  Shield,
  Trash2,
  UserCheck,
  Users,
} from "lucide-react";
import { api } from "../../api/client";
import { useAuth } from "../../state/AuthContext";
import { useToast } from "../../components/ui/AlertToast";

interface RoleRow {
  ROLE_ID: number;
  ROLE_DESC: string;
  USER_COUNT?: number;
}

interface UserLinkRow {
  LOGINID: string;
  USERNAME: string;
  EMAIL_ID?: string;
  COMPANY_CODE: string;
  roles: Array<{ role_id: number; role_desc: string }>;
}

interface StageMasterRow {
  STAGE_CODE: string;
  TITLE: string;
  SUBTITLE?: string;
  ICON?: string;
  FORM_TEMPLATE: string;
  SLA_HOURS: number;
  IS_ACTIVE: string;
}

interface FlowStepItem {
  step_seq: number;
  stage_code: string;
  title?: string;
  subtitle?: string;
  form_template?: string;
  assigned_role: string;
  doc_codes: string[];
  required_fields?: string[];
  sla_hours: number;
}

const REQUIRED_FIELD_OPTIONS: Record<string, Array<[string,string]>> = {
  FFD_REVIEW:[["planned_pull_out","Planned pull-out date"]], PRO_PERMITS:[["permit_ref","Permit reference (reefer)"]],
  CUSTOMS_BAYAN:[["bayan_no","Bayan number"],["bayan_date","Bayan date"],["customs_release_status","Duty confirmed"]],
  SHIPPING_LINE_DO:[["do_validity_date","DO validity date"]], DC_OFFLOAD:[["dc_remark","Warehouse remarks"]],
};


const FORM_TEMPLATES = [
  { code: "FFD_REVIEW", label: "FFD Review (B/L & Pull-out)" },
  { code: "PRO_PERMITS", label: "PRO Permits (Ministry Ref)" },
  { code: "CUSTOMS_BAYAN", label: "Customs Bayan (Bayan No & Duty)" },
  { code: "SHIPPING_LINE_DO", label: "Delivery Order (DO & Validity)" },
  { code: "CCRO", label: "CCRO / Port Police" },
  { code: "TRANSPORT", label: "Transport Dispatch (Fleet Matrix)" },
  { code: "DC_OFFLOAD", label: "DC Offloading (Warehouse Remarks)" },
  { code: "GENERIC", label: "Generic Remarks & Documents" },
];

function orderStageLibrary(rows:StageMasterRow[]){
 const position=(code:string)=>{const index=FORM_TEMPLATES.findIndex(template=>template.code===code);return index<0?FORM_TEMPLATES.length:index;};
 return [...rows].sort((a,b)=>position(a.STAGE_CODE)-position(b.STAGE_CODE)||a.TITLE.localeCompare(b.TITLE));
}

export const FreightWorkflowMastersPage: React.FC = () => {
  const { user } = useAuth();
  const { toast } = useToast();
  const userRec = (user || {}) as Record<string, unknown>;
  const companyCode = String(userRec.company_code || userRec.COMPANY_CODE || "BSG").trim();
  const companyName = String(userRec.company_name || userRec.COMPANY_NAME || companyCode);

  const [activeTab, setActiveTab] = useState<"roles" | "user-roles" | "stages" | "documents" | "flow" | "schedule" | "cc">("flow");
  const [loading, setLoading] = useState(false);
  const [apiError, setApiError] = useState("");
  const [flowError, setFlowError] = useState("");
  const [loadingFlow, setLoadingFlow] = useState(false);
  const masterRequest = useRef(0);
  const flowRequest = useRef(0);

  const [documents,setDocuments]=useState<FreightDocumentType[]>([]);
  const DOC_OPTIONS=documents.filter(doc=>doc.IS_ACTIVE!=="N").map(doc=>({code:doc.DOC_NR,label:doc.DOC_DESC}));

  // Master 1: Roles
  const [roles, setRoles] = useState<RoleRow[]>([]);
  const [newRoleDesc, setNewRoleDesc] = useState("");
  const [editingRoleId, setEditingRoleId] = useState<number | null>(null);
  const [savingRole, setSavingRole] = useState(false);

  // Master 2: User <-> Role Linking (Company-scoped)
  const [users, setUsers] = useState<UserLinkRow[]>([]);
  const [userSearch, setUserSearch] = useState("");
  const [selectedUserId, setSelectedUserId] = useState<string>("");
  const [selectedUserRoleIds, setSelectedUserRoleIds] = useState<number[]>([]);
  const [savingUserRoles, setSavingUserRoles] = useState(false);

  // Master 3: Stages
  const [stages, setStages] = useState<StageMasterRow[]>([]);
  const [stageForm, setStageForm] = useState({
    stage_code: "",
    title: "",
    subtitle: "",
    form_template: "GENERIC",
    sla_hours: 24,
  });
  const [savingStage, setSavingStage] = useState(false);

  // Master 4: Dynamic Flow Linking
  const [flowJobType, setFlowJobType] = useState<"IMP" | "EXP" | "ALL">("IMP");
  const [flowMode, setFlowMode] = useState<"S" | "A" | "R" | "ALL">("S");
  const [flowSteps, setFlowSteps] = useState<FlowStepItem[]>([]);
  const [flowConfigured, setFlowConfigured] = useState(false);
  const [addStageCode, setAddStageCode] = useState("");
  const [savingFlow, setSavingFlow] = useState(false);
  const [applyingPreset,setApplyingPreset]=useState(false);
  const presetCompany=useRef(companyCode);presetCompany.current=companyCode;
  useEffect(()=>setApplyingPreset(false),[companyCode]);

  const loadAllMasters = useCallback(async () => {
    const request = ++masterRequest.current;
    setLoading(true);
    setApiError("");
    try {
      const [rRes, uRes, sRes, dRes] = await Promise.allSettled([
        api.post("/api/freight/tracker/masters/roles/list", { company_code: companyCode }),
        api.post("/api/freight/tracker/masters/user-roles/list", { company_code: companyCode }),
        api.post("/api/freight/tracker/masters/stages/list", { company_code: companyCode }),
        api.post("/api/freight/tracker/masters/documents/list", { company_code: companyCode }),
      ]);

      if (request !== masterRequest.current) return;
      const errors: string[] = [];
      const roleRows: RoleRow[] = rRes.status === "fulfilled" ? (rRes.value.data?.data || []) : [];
      if (rRes.status === "rejected") errors.push(rRes.reason?.response?.data?.message || rRes.reason?.message || "Roles Master failed");

      const userRows: UserLinkRow[] = uRes.status === "fulfilled" ? (uRes.value.data?.data || []) : [];
      if (uRes.status === "rejected") errors.push(uRes.reason?.response?.data?.message || uRes.reason?.message || "User-Role Linking failed");

      const stageRows: StageMasterRow[] = sRes.status === "fulfilled" ? (sRes.value.data?.data || []) : [];
      if (sRes.status === "rejected") errors.push(sRes.reason?.response?.data?.message || sRes.reason?.message || "Stage Master failed");

      if (errors.length > 0) {
        setApiError(errors[0]);
      }

      setDocuments(dRes.status === "fulfilled" ? dRes.value.data?.data || [] : []);
      if(dRes.status === "rejected") errors.push(dRes.reason?.response?.data?.message || "Document Master failed");
      if(errors.length) setApiError(errors.join(" | "));
      setRoles(roleRows);
      setUsers(userRows);
      setStages(orderStageLibrary(stageRows));
      setAddStageCode(current => stageRows.some(stage => stage.STAGE_CODE === current) ? current : stageRows[0]?.STAGE_CODE || "");
      setSelectedUserId(current => userRows.some(user => user.LOGINID === current) ? current : userRows[0]?.LOGINID || "");
    } finally {
      if (request === masterRequest.current) setLoading(false);
    }
  }, [companyCode]);

  const loadFlow = useCallback(async () => {
    const request = ++flowRequest.current;
    setLoadingFlow(true);
    setFlowError("");
    try {
      const res = await api.post("/api/freight/tracker/masters/flow/get", {
        company_code: companyCode,
        job_type: flowJobType,
        transport_mode: flowMode,
      });
      if (request !== flowRequest.current) return;
      const d = res.data?.data;
      setFlowConfigured(Boolean(d?.is_configured));
      setFlowSteps(Array.isArray(d?.steps) ? d.steps : []);
    } catch (error: any) {
      if (request !== flowRequest.current) return;
      setFlowConfigured(false);
      setFlowSteps([]);
      setFlowError(error?.response?.data?.message || "Could not load the selected workflow. Refresh to try again.");
    } finally {
      if (request === flowRequest.current) setLoadingFlow(false);
    }
  }, [companyCode, flowJobType, flowMode]);

  useEffect(() => {
    void loadAllMasters();
    return () => { masterRequest.current++; };
  }, [loadAllMasters]);

  useEffect(() => {
    void loadFlow();
    return () => { flowRequest.current++; };
  }, [loadFlow]);

  useEffect(() => {
    const selected = users.find(user => user.LOGINID === selectedUserId);
    setSelectedUserRoleIds(selected?.roles.map(role => role.role_id) || []);
  }, [users, selectedUserId]);

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    if (!q) return users;
    return users.filter(
      (u) =>
        u.LOGINID.toLowerCase().includes(q) ||
        (u.USERNAME || "").toLowerCase().includes(q) ||
        (u.EMAIL_ID || "").toLowerCase().includes(q)
    );
  }, [users, userSearch]);

  const handleSelectUser = (u: UserLinkRow) => {
    setSelectedUserId(u.LOGINID);
    setSelectedUserRoleIds(u.roles.map((r) => r.role_id));
  };

  // Master 1 Handlers
  const handleSaveRole = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRoleDesc.trim()) return;
    setSavingRole(true);
    try {
      await api.post("/api/freight/tracker/masters/roles/save", {
        company_code: companyCode,
        role_id: editingRoleId || undefined,
        role_desc: newRoleDesc.trim(),
      });
      toast.success(editingRoleId ? "Role updated" : "Role created");
      setNewRoleDesc("");
      setEditingRoleId(null);
      await loadAllMasters();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || "Failed to save role");
    } finally {
      setSavingRole(false);
    }
  };

  const handleDeleteRole = async (roleId: number, desc: string) => {
    if (!window.confirm(`Delete role '${desc}'?`)) return;
    try {
      await api.post("/api/freight/tracker/masters/roles/delete", { company_code: companyCode, role_id: roleId });
      toast.success(`Role '${desc}' deleted`);
      await loadAllMasters();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || "Failed to delete role");
    }
  };

  // Master 2 Handlers
  const handleSaveUserRoles = async () => {
    if (!selectedUserId) return;
    setSavingUserRoles(true);
    try {
      await api.post("/api/freight/tracker/masters/user-roles/save", {
        company_code: companyCode,
        target_loginid: selectedUserId,
        role_ids: selectedUserRoleIds,
      });
      toast.success(`Roles saved for ${selectedUserId}`);
      await loadAllMasters();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || "Failed to save user roles");
    } finally {
      setSavingUserRoles(false);
    }
  };

  // Master 3 Handlers
  const handleSaveStage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!stageForm.stage_code.trim() || !stageForm.title.trim()) return;
    setSavingStage(true);
    try {
      await api.post("/api/freight/tracker/masters/stages/save", {
        company_code: companyCode,
        ...stageForm,
      });
      toast.success(`Stage '${stageForm.title}' saved`);
      setStageForm({ stage_code: "", title: "", subtitle: "", form_template: "GENERIC", sla_hours: 24 });
      await loadAllMasters();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || "Failed to save stage");
    } finally {
      setSavingStage(false);
    }
  };

  const handleDeleteStage = async (code: string) => {
    if (!window.confirm(`Delete stage '${code}'?`)) return;
    try {
      await api.post("/api/freight/tracker/masters/stages/delete", { company_code: companyCode, stage_code: code });
      toast.success(`Stage '${code}' deleted`);
      await loadAllMasters();
      await loadFlow();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || "Failed to delete stage");
    }
  };

  // Master 4 Handlers
  const handleAddStageToFlow = () => {
    const sc = addStageCode || stages[0]?.STAGE_CODE;
    if (!sc) return;
    if (flowSteps.some(step => step.stage_code === sc)) { toast.error("This stage is already in the flow. Create a distinct stage code to reuse a form template."); return; }
    const st = stages.find((s) => s.STAGE_CODE === sc);
    setFlowSteps((prev) => [
      ...prev,
      {
        step_seq: prev.length + 1,
        stage_code: sc,
        title: st?.TITLE || sc,
        subtitle: st?.SUBTITLE || "",
        form_template: st?.FORM_TEMPLATE || "GENERIC",
        assigned_role: roles[0]?.ROLE_DESC || "",
        doc_codes: [],
        sla_hours: st?.SLA_HOURS || 24,
      },
    ]);
  };

  const moveFlowStep = (idx: number, dir: -1 | 1) => {
    setFlowSteps((prev) => {
      const next = [...prev];
      const target = idx + dir;
      if (target < 0 || target >= next.length) return prev;
      [next[idx], next[target]] = [next[target], next[idx]];
      return next.map((item, i) => ({ ...item, step_seq: i + 1 }));
    });
  };

  const applyQuickPreset = async (preset: "2-stage" | "4-stage" | "7-stage") => {
    const presetDefs: Record<string, Array<{ code: string; roleHint: string; docs: string[] }>> = {
      "2-stage": [
        { code: "FFD_REVIEW", roleHint: "FFD", docs: ["CI", "BL"] },
        { code: "CCRO", roleHint: "ROP", docs: ["CCRO"] },
      ],
      "4-stage": [
        { code: "FFD_REVIEW", roleHint: "FFD", docs: ["CI", "PL", "BL"] },
        { code: "PRO_PERMITS", roleHint: "PRO", docs: ["PRM"] },
        { code: "CUSTOMS_BAYAN", roleHint: "BAYAN", docs: ["BYN"] },
        { code: "SHIPPING_LINE_DO", roleHint: "SHIPPING", docs: ["DO"] },
      ],
      "7-stage": [
        { code: "FFD_REVIEW", roleHint: "FFD", docs: ["CI", "PL", "BL"] },
        { code: "PRO_PERMITS", roleHint: "PRO", docs: ["PRM"] },
        { code: "CUSTOMS_BAYAN", roleHint: "BAYAN", docs: ["BYN"] },
        { code: "SHIPPING_LINE_DO", roleHint: "SHIPPING", docs: ["DO"] },
        { code: "CCRO", roleHint: "ROP", docs: ["CCRO"] },
        { code: "TRANSPORT", roleHint: "TRANSPORT", docs: [] },
        { code: "DC_OFFLOAD", roleHint: "DC", docs: ["DCR"] },
      ],
    };
    const items = presetDefs[preset] || [];
    if(applyingPreset || loading || apiError)return;
    const company=companyCode;setApplyingPreset(true);
    try{
    const restored=await api.post('/api/freight/tracker/masters/stages/restore-defaults',{company_code:company,stage_codes:items.map(item=>item.code)});
    if(presetCompany.current!==company)return;
    if(!restored.data?.success)throw new Error(restored.data?.message||'Could not prepare preset stages.');
    const presetStages:StageMasterRow[]=restored.data.data||[];
    setStages(orderStageLibrary(presetStages));
    if(items.some(item=>!presetStages.some(stage=>stage.STAGE_CODE===item.code&&stage.IS_ACTIVE!=='N')))throw new Error('Edit and save inactive stages in Process / Stage Master before using this preset.');
    setFlowSteps(
      items.map((it, idx) => {
        const st = presetStages.find((s) => s.STAGE_CODE === it.code);
        const matchedRole =
          roles.find((r) => r.ROLE_DESC.toUpperCase().includes(it.roleHint))?.ROLE_DESC ||
          roles.find((r) => r.ROLE_DESC.toUpperCase().includes("ADMIN"))?.ROLE_DESC ||
          "";
        return {
          step_seq: idx + 1,
          stage_code: it.code,
          title: st?.TITLE || it.code,
          subtitle: st?.SUBTITLE || "",
          form_template: st?.FORM_TEMPLATE || it.code,
          assigned_role: matchedRole,
          doc_codes: it.docs.filter(code=>DOC_OPTIONS.some(doc=>doc.code===code)),
          sla_hours: st?.SLA_HOURS || 24,
        };
      })
    );
    toast.success('Preset ready. Review the roles and documents, then save the flow.');
    }catch(error:any){toast.error(error?.response?.data?.message||error.message||'Could not prepare preset.');}
    finally{if(presetCompany.current===company)setApplyingPreset(false);}
  };

  const restoreStandardStages=async()=>{
    if(applyingPreset)return;const company=companyCode;setApplyingPreset(true);
    try{const result=await api.post('/api/freight/tracker/masters/stages/restore-defaults',{company_code:companyCode});if(presetCompany.current!==company)return;if(!result.data?.success)throw new Error(result.data?.message||'Could not restore standard stages.');setStages(orderStageLibrary(result.data.data||[]));toast.success('Standard stages are available. Existing company stages were preserved.');}
    catch(error:any){if(presetCompany.current===company)toast.error(error?.response?.data?.message||error.message);}
    finally{if(presetCompany.current===company)setApplyingPreset(false);}
  };

  const handleSaveFlow = async () => {
    if (loading || loadingFlow || applyingPreset || apiError || flowError) return;
    if (flowSteps.some(step => !step.assigned_role.trim())) { toast.warning("Assign a role to every stage before saving."); return; }
    if (flowSteps.length === 0) {
      toast.warning("Add at least 1 stage before saving.");
      return;
    }
    setSavingFlow(true);
    try {
      await api.post("/api/freight/tracker/masters/flow/save", {
        company_code: companyCode,
        job_type: flowJobType,
        transport_mode: flowMode,
        steps: flowSteps.map((s, i) => ({ ...s, step_seq: i + 1 })),
      });
      toast.success(`Saved ${flowSteps.length}-stage flow for ${flowJobType} / ${flowMode}`);
      await loadFlow();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || "Failed to save dynamic flow");
    } finally {
      setSavingFlow(false);
    }
  };

  const handleResetFlow = async () => {
    if (!window.confirm(`Clear custom flow for ${flowJobType} / ${flowMode} and revert to default?`)) return;
    try {
      await api.post("/api/freight/tracker/masters/flow/delete", {
        company_code: companyCode,
        job_type: flowJobType,
        transport_mode: flowMode,
      });
      toast.success("Custom flow cleared.");
      await loadFlow();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || "Failed to clear custom flow");
    }
  };

  return (
    <div className="freight-workflow-master w-full min-w-0 space-y-4 p-4 max-w-[1500px] mx-auto">
      {/* Header */}
      <div className="fw-page-header flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex min-w-0 items-center gap-3">
          <span className="fw-page-mark grid h-9 w-9 place-items-center rounded-lg bg-[#00378C]/10 text-[#00378C]">
            <GitBranch size={18} />
          </span>
          <div className="min-w-0 break-words">
            <h1 className="m-0 text-base font-extrabold text-[#00378C] dark:text-slate-100">
              Freight Dynamic Workflow Masters
            </h1>
            <p className="m-0 text-xs text-slate-500">
              Company: <strong>{companyName} ({companyCode})</strong> &bull; Configure Roles, Company Users, Process Stages & Custom Stage Sequences
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            void loadAllMasters();
            void loadFlow();
          }}
          disabled={loading}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
        >
          <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
          Refresh
        </button>
      </div>

      {(apiError || flowError) && (
        <div role="alert" className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-semibold text-red-700">
          <AlertTriangle size={16} className="shrink-0" aria-hidden="true" /> <span>{apiError || flowError} - Refresh to retry. If access is denied, contact the workflow administrator for <strong>{companyCode}</strong>.</span>
        </div>
      )}

      {/* 4-Master Tabs */}
      <div role="tablist" aria-label="Workflow master sections" className="fw-master-tabs flex flex-wrap gap-1.5 rounded-xl border border-slate-200 bg-slate-100/70 p-1 text-xs font-semibold dark:border-slate-800 dark:bg-slate-800">
        {[
          { id: "roles" as const, label: `1. Roles Master (${roles.length})`, icon: Shield },
          { id: "user-roles" as const, label: `2. User / Role Linking (${users.length})`, icon: UserCheck },
          { id: "stages" as const, label: `3. Process / Stage Master (${stages.length})`, icon: Layers },
          { id: "documents" as const, label: `4. Document Master (${documents.filter(doc=>doc.IS_ACTIVE!=="N").length})`, icon: Layers },
          { id: "flow" as const, label: "5. Flow & Role-Doc Linking", icon: GitBranch },
          { id: "schedule" as const, label: "6. Schedule", icon: Clock },
          { id: "cc" as const, label: "7. CC Mail Settings", icon: Mail },
        ].map((t) => {
          const Icon = t.icon;
          const active = activeTab === t.id;
          return (
            <button
              key={t.id}
              id={`fw-tab-${t.id}`} role="tab" aria-selected={active} aria-controls={`fw-panel-${t.id}`}
              type="button"
              tabIndex={active?0:-1}
              onKeyDown={event=>{
                if(!['ArrowRight','ArrowLeft','Home','End'].includes(event.key))return;
                const tabs=Array.from(event.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>('[role="tab"]')||[]),index=tabs.indexOf(event.currentTarget);
                const next=event.key==='Home'?0:event.key==='End'?tabs.length-1:(index+(event.key==='ArrowRight'?1:-1)+tabs.length)%tabs.length;
                event.preventDefault();tabs[next]?.focus();tabs[next]?.click();
              }}
              onClick={() => setActiveTab(t.id)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 transition cursor-pointer ${
                active
                  ? "bg-white text-[#00378C] shadow-xs font-bold dark:bg-slate-900 dark:text-blue-300"
                  : "text-slate-600 hover:text-slate-900 dark:text-slate-300"
              }`}
            >
              <Icon size={14} />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      <div id={`fw-panel-${activeTab}`} role="tabpanel" aria-labelledby={`fw-tab-${activeTab}`} tabIndex={0} className="fw-tab-panel">
      {/* TAB 1: ROLES MASTER */}
      {activeTab === "roles" && (
        <div className="fw-master-grid grid gap-4 lg:grid-cols-[360px_1fr]">
          <form onSubmit={handleSaveRole} className="rounded-xl border border-slate-200 bg-white p-4 space-y-3 h-fit dark:border-slate-800 dark:bg-slate-900">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600">
              {editingRoleId ? `Edit Role #${editingRoleId}` : "Create New Role"}
            </h3>
            <input
              type="text"
              value={newRoleDesc}
              onChange={(e) => setNewRoleDesc(e.target.value)}
              aria-label="Role name"
              maxLength={50}
              placeholder="e.g. CLEARANCE_OFFICER, PORT_AGENT"
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs focus:border-[#00378C] focus:outline-none dark:border-slate-700 dark:bg-slate-800"
            />
            <div className="flex items-center gap-2">
              <button
                type="submit"
                disabled={loading || savingRole || !newRoleDesc.trim()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#00378C] px-4 py-2 text-xs font-bold text-white hover:bg-[#002d72] disabled:opacity-50 cursor-pointer"
              >
                {savingRole ? <Loader2 size={13} className="animate-spin" /> : <Save size={13} />}
                {editingRoleId ? "Update Role" : "Add Role"}
              </button>
              {editingRoleId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingRoleId(null);
                    setNewRoleDesc("");
                  }}
                  className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600"
                >
                  Cancel
                </button>
              )}
            </div>
          </form>

          <div className="fw-table-wrap rounded-xl border border-slate-200 bg-white overflow-hidden dark:border-slate-800 dark:bg-slate-900">
            <table className="w-full text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase text-[10.5px] font-bold">
                <tr>
                  <th className="px-3 py-2.5 text-left">Role ID</th>
                  <th className="px-3 py-2.5 text-left">Role Name / Description</th>
                  <th className="px-3 py-2.5 text-center">Linked Users</th>
                  <th className="px-3 py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {roles.map((r) => (
                  <tr key={r.ROLE_ID} className="hover:bg-slate-50/70">
                    <td className="px-3 py-2 font-mono text-slate-500">{r.ROLE_ID}</td>
                    <td className="px-3 py-2 font-semibold text-slate-800">{r.ROLE_DESC}</td>
                    <td className="px-3 py-2 text-center">
                      <span className="rounded-full bg-blue-50 px-2 py-0.5 text-[10.5px] font-bold text-[#00378C]">
                        {r.USER_COUNT ?? 0}
                      </span>
                    </td>
                    <td className="px-3 py-2 text-right space-x-2">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingRoleId(r.ROLE_ID);
                          setNewRoleDesc(r.ROLE_DESC);
                        }}
                        className="text-[#00378C] font-semibold hover:underline cursor-pointer"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDeleteRole(r.ROLE_ID, r.ROLE_DESC)}
                        className="text-red-600 hover:text-red-700 cursor-pointer"
                        aria-label={`Delete role ${r.ROLE_DESC}`} title="Delete Role"
                      >
                        <Trash2 size={13} className="inline" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {(activeTab === "schedule" || activeTab === "cc") && !loading && !apiError && <FreightMailSettingsPanel key={`${companyCode}-${activeTab}`} companyCode={companyCode} kind={activeTab} roles={roles} stages={stages} />}

      {activeTab === "documents" && !loading && !apiError && <FreightDocumentMasterPanel companyCode={companyCode} documents={documents} onSaved={loadAllMasters} />}

      {/* TAB 2: USER <-> ROLE LINKING (ONLY COMPANY_CODE USERS) */}
      {activeTab === "user-roles" && (
        <div className="fw-master-grid grid gap-4 lg:grid-cols-[360px_1fr]">
          <div className="rounded-xl border border-slate-200 bg-white p-3 space-y-2 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center gap-2 rounded-lg border border-slate-200 px-2.5 py-1.5">
              <Search size={13} className="text-slate-400" />
              <input
                type="text"
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                placeholder={`Filter ${companyCode} users...`}
                className="w-full text-xs focus:outline-none bg-transparent"
              />
            </div>
            <div className="max-h-[460px] overflow-y-auto divide-y divide-slate-100">
              {filteredUsers.map((u) => {
                const active = u.LOGINID === selectedUserId;
                return (
                  <button
                    key={u.LOGINID}
                    type="button"
                    onClick={() => handleSelectUser(u)}
                    className={`w-full text-left px-3 py-2.5 transition cursor-pointer ${
                      active ? "bg-blue-50/90 ring-1 ring-inset ring-blue-300" : "hover:bg-slate-50"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-xs text-slate-800">{u.LOGINID}</span>
                      <span className="text-[10px] font-semibold text-slate-500">
                        {u.roles.length} role{u.roles.length === 1 ? "" : "s"}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-500 truncate">{u.USERNAME}</div>
                    {u.roles.length > 0 && (
                      <div className="mt-1 flex flex-wrap gap-1">
                        {u.roles.slice(0, 3).map((r) => (
                          <span key={r.role_id} className="rounded bg-slate-100 px-1.5 py-0.5 text-[9.5px] font-semibold text-slate-600">
                            {r.role_desc}
                          </span>
                        ))}
                        {u.roles.length > 3 && (
                          <span className="text-[9.5px] text-slate-400">+{u.roles.length - 3}</span>
                        )}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-4 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-sm font-bold text-slate-800 m-0">
                  Assign Roles for: <span className="text-[#00378C]">{selectedUserId || "Select a user"}</span>
                </h3>
                <p className="text-[11px] text-slate-500 m-0">
                  Showing only users belonging to company <strong>{companyCode}</strong>.
                </p>
              </div>
              <button
                type="button"
                onClick={() => void handleSaveUserRoles()}
                disabled={loading || savingUserRoles || !selectedUserId}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#00378C] px-4 py-2 text-xs font-bold text-white hover:bg-[#002d72] disabled:opacity-50 cursor-pointer"
              >
                {savingUserRoles ? <Loader2 size={13} className="animate-spin" /> : <Save size={13} />}
                Save User Roles
              </button>
            </div>

            <div className="flex flex-wrap gap-2">
              {roles.map((r) => {
                const checked = selectedUserRoleIds.includes(r.ROLE_ID);
                return (
                  <button
                    key={r.ROLE_ID}
                    type="button"
                    onClick={() =>
                      setSelectedUserRoleIds((prev) =>
                        prev.includes(r.ROLE_ID) ? prev.filter((id) => id !== r.ROLE_ID) : [...prev, r.ROLE_ID]
                      )
                    }
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                      checked
                        ? "border-[#00378C] bg-[#00378C] text-white"
                        : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                    }`}
                  >
                    {checked && <Check size={12} />}
                    <span>{r.ROLE_DESC}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: PROCESS / STAGE MASTER */}
      {activeTab === "stages" && (<>
        <div className="fw-section-intro"><p>These are your company?s reusable stage definitions. Flow &amp; Role-Doc Linking decides which stages run for each shipment type.</p><button type="button" className="fw-button fw-button-secondary" disabled={loading||applyingPreset||!!apiError} onClick={()=>void restoreStandardStages()}><RefreshCw size={14} className={applyingPreset?'animate-spin':''} />Restore standard stages</button></div>
        <div className="fw-master-grid grid gap-4 lg:grid-cols-[360px_1fr]">
          <form onSubmit={handleSaveStage} className="rounded-xl border border-slate-200 bg-white p-4 space-y-3 h-fit dark:border-slate-800 dark:bg-slate-900">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600">Add / Update Stage</h3>
            <div>
              <label htmlFor="fw-stage-code" className="block text-[10.5px] font-bold text-slate-500 uppercase mb-1">Stage Code *</label>
              <input
                type="text"
                aria-label="Stage code"
                maxLength={30}
                id="fw-stage-code"
                value={stageForm.stage_code}
                onChange={(e) => setStageForm((p) => ({ ...p, stage_code: e.target.value.toUpperCase() }))}
                placeholder="e.g. LAB_INSPECTION"
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs font-mono"
              />
            </div>
            <div>
              <label htmlFor="fw-stage-title" className="block text-[10.5px] font-bold text-slate-500 uppercase mb-1">Title *</label>
              <input
                type="text"
                aria-label="Stage title"
                maxLength={120}
                id="fw-stage-title"
                value={stageForm.title}
                onChange={(e) => setStageForm((p) => ({ ...p, title: e.target.value }))}
                placeholder="e.g. Lab Inspection"
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label htmlFor="fw-stage-subtitle" className="block text-[10.5px] font-bold text-slate-500 uppercase mb-1">Subtitle</label>
              <input
                type="text"
                id="fw-stage-subtitle"
                value={stageForm.subtitle}
                onChange={(e) => setStageForm((p) => ({ ...p, subtitle: e.target.value }))}
                placeholder="Short description"
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
              />
            </div>
            <div className="fw-stage-options grid gap-3">
              <div>
                <label htmlFor="fw-stage-template" className="block text-[10.5px] font-bold text-slate-500 uppercase mb-1">Form Template</label>
                <select
                  id="fw-stage-template" aria-label="Form template"
                  value={stageForm.form_template}
                  onChange={(e) => setStageForm((p) => ({ ...p, form_template: e.target.value }))}
                  className="w-full rounded-lg border border-slate-200 px-2.5 py-2 text-xs"
                >
                  {FORM_TEMPLATES.map((ft) => (
                    <option key={ft.code} value={ft.code}>{ft.label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="fw-stage-sla" className="block text-[10.5px] font-bold text-slate-500 uppercase mb-1">SLA (Hours)</label>
                <input
                  type="number"
                  min={1}
                  id="fw-stage-sla"
                  value={stageForm.sla_hours}
                  onChange={(e) => setStageForm((p) => ({ ...p, sla_hours: Number(e.target.value || 24) }))}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={savingStage || !stageForm.stage_code.trim() || !stageForm.title.trim()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#00378C] px-4 py-2 text-xs font-bold text-white hover:bg-[#002d72] disabled:opacity-50 cursor-pointer"
            >
              {savingStage ? <Loader2 size={13} className="animate-spin" /> : <Save size={13} />}
              Save Stage
            </button>
          </form>

          <div className="fw-table-wrap rounded-xl border border-slate-200 bg-white overflow-hidden dark:border-slate-800 dark:bg-slate-900">
            <table className="w-full text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase text-[10.5px] font-bold">
                <tr>
                  <th className="px-3 py-2.5 text-left">Code</th>
                  <th className="px-3 py-2.5 text-left">Title & Subtitle</th>
                  <th className="px-3 py-2.5 text-left">Template</th>
                  <th className="px-3 py-2.5 text-center">SLA</th>
                  <th className="px-3 py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {stages.map((s) => (
                  <tr key={s.STAGE_CODE} className="hover:bg-slate-50/70">
                    <td className="px-3 py-2 font-mono font-bold text-[#00378C]">{s.STAGE_CODE}</td>
                    <td className="px-3 py-2">
                      <div className="font-semibold text-slate-800">{s.TITLE}</div>
                      {s.SUBTITLE && <div className="text-[11px] text-slate-500">{s.SUBTITLE}</div>}
                      {s.IS_ACTIVE==='N'&&<span className="text-xs font-semibold text-amber-700">Inactive</span>}
                    </td>
                    <td className="px-3 py-2 text-slate-600">{s.FORM_TEMPLATE}</td>
                    <td className="px-3 py-2 text-center">{s.SLA_HOURS}h</td>
                    <td className="px-3 py-2 text-right space-x-2">
                      <button
                        type="button"
                        onClick={() =>
                          setStageForm({
                            stage_code: s.STAGE_CODE,
                            title: s.TITLE,
                            subtitle: s.SUBTITLE || "",
                            form_template: s.FORM_TEMPLATE,
                            sla_hours: s.SLA_HOURS,
                          })
                        }
                        className="text-[#00378C] font-semibold hover:underline cursor-pointer"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete ${s.TITLE}`}
                        onClick={() => void handleDeleteStage(s.STAGE_CODE)}
                        className="text-red-600 hover:text-red-700 cursor-pointer"
                      >
                        <Trash2 size={13} className="inline" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </>)}

      {/* TAB 4: DYNAMIC FLOW & STAGE-ROLE-DOC LINKING */}
      {activeTab === "flow" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-blue-100 bg-blue-50/40 px-3 py-2 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center gap-1.5">
              <div className="flex items-center gap-0.5 rounded-lg border border-slate-200 bg-white p-0.5">
                {[
                  { code: "IMP" as const, label: "Import" },
                  { code: "EXP" as const, label: "Export" },
                  { code: "ALL" as const, label: "All" },
                ].map((jt) => (
                  <button
                    key={jt.code}
                    type="button"
                    onClick={() => setFlowJobType(jt.code)}
                    disabled={savingFlow||applyingPreset}
                    className={`rounded-md px-2 py-1 text-[11px] font-semibold cursor-pointer ${
                      flowJobType === jt.code ? "bg-[#00378C] text-white" : "text-slate-600 hover:bg-slate-100"
                    }`}
                  >
                    {jt.label}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-0.5 rounded-lg border border-slate-200 bg-white p-0.5">
                {[
                  { code: "S" as const, label: "Sea" },
                  { code: "A" as const, label: "Air" },
                  { code: "R" as const, label: "Road" },
                  { code: "ALL" as const, label: "All" },
                ].map((tm) => (
                  <button
                    key={tm.code}
                    type="button"
                    onClick={() => setFlowMode(tm.code)}
                    disabled={savingFlow||applyingPreset}
                    className={`rounded-md px-2 py-1 text-[11px] font-semibold cursor-pointer ${
                      flowMode === tm.code ? "bg-indigo-600 text-white" : "text-slate-600 hover:bg-slate-100"
                    }`}
                  >
                    {tm.label}
                  </button>
                ))}
              </div>
              <span className={`rounded-full px-2 py-0.5 text-[10.5px] font-bold ${flowConfigured ? "bg-emerald-100 text-emerald-800" : "bg-slate-200 text-slate-600"}`}>
                {flowConfigured ? `${flowSteps.length} Custom` : "Default"}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                disabled={loading || loadingFlow || savingFlow || applyingPreset}
                onClick={() => applyQuickPreset("2-stage")}
                className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-2 py-1 text-[11px] font-bold text-amber-800 hover:bg-amber-100 cursor-pointer"
              >
                <Zap size={12} aria-hidden="true" /> 2-Stage
              </button>
              <button
                type="button"
                disabled={loading || loadingFlow || savingFlow || applyingPreset}
                onClick={() => applyQuickPreset("4-stage")}
                className="inline-flex items-center gap-1 rounded-lg border border-sky-300 bg-sky-50 px-2 py-1 text-[11px] font-bold text-sky-800 hover:bg-sky-100 cursor-pointer"
              >
                <Zap size={12} aria-hidden="true" /> 4-Stage
              </button>
              <button
                type="button"
                disabled={loading || loadingFlow || savingFlow || applyingPreset}
                onClick={() => applyQuickPreset("7-stage")}
                className="inline-flex items-center gap-1 rounded-lg border border-emerald-300 bg-emerald-50 px-2 py-1 text-[11px] font-bold text-emerald-800 hover:bg-emerald-100 cursor-pointer"
              >
                <Zap size={12} aria-hidden="true" /> 7-Stage
              </button>
              <select
                aria-label="Stage to add"
                value={addStageCode}
                onChange={(e) => setAddStageCode(e.target.value)}
                className="max-w-full rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px]"
              >
                {stages.map((s) => (
                  <option key={s.STAGE_CODE} value={s.STAGE_CODE}>
                    {s.TITLE}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={handleAddStageToFlow}
                className="inline-flex items-center gap-1 rounded-lg border border-[#00378C] bg-white px-2.5 py-1 text-[11px] font-bold text-[#00378C] hover:bg-blue-50 cursor-pointer"
              >
                <Plus size={12} /> Add
              </button>
              {flowConfigured && (
                <button
                  type="button"
                  onClick={() => void handleResetFlow()}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  <RotateCcw size={12} /> Reset
                </button>
              )}
              <button
                type="button"
                onClick={() => void handleSaveFlow()}
                disabled={loading || loadingFlow || !!apiError || !!flowError || savingFlow || applyingPreset || flowSteps.length === 0}
                className="inline-flex items-center gap-1 rounded-lg bg-[#00378C] px-3 py-1 text-[11px] font-bold text-white hover:bg-[#002d72] disabled:opacity-50 cursor-pointer"
              >
                {savingFlow ? <Loader2 size={12} className="animate-spin" /> : <Save size={12} />}
                Save ({flowSteps.length})
              </button>
            </div>
          </div>

          <p className="text-xs text-slate-500">Saved changes apply to new jobs. Existing jobs retain their assigned workflow. Select the fields and documents required to complete each stage.</p>
          {flowSteps.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 bg-white p-6 text-center text-xs text-slate-500">
              No company-specific flow is saved for <strong>{flowJobType} / {flowMode}</strong>. Jobs use the standard workflow until a company flow is saved.
              <br />
              Click a preset (<strong>2-Stage / 4-Stage / 7-Stage</strong>) or <strong>+ Add</strong> above.
            </div>
          ) : (
            <div className="space-y-1.5">
              {flowSteps.map((step, idx) => (
                <div
                  key={`${step.stage_code}-${idx}`}
                  className="fw-flow-step flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 dark:border-slate-800 dark:bg-slate-900"
                >
                  <div className="fw-step-identity flex items-center gap-2 min-w-[200px]">
                    <span className="grid h-6 w-6 shrink-0 place-items-center rounded-md bg-[#00378C] text-[11px] font-extrabold text-white">
                      {idx + 1}
                    </span>
                    <div className="min-w-0">
                      <div className="fw-step-title text-xs font-bold text-slate-800">
                        {step.title || step.stage_code}{" "}
                        <span className="font-mono text-[10px] text-slate-400">({step.stage_code})</span>
                      </div>
                    </div>
                  </div>

                  <div aria-label={`Required documents for ${step.title || step.stage_code}`} className="fw-step-documents flex min-w-0 max-h-44 overflow-y-auto flex-wrap items-center gap-1 flex-1">
                    {DOC_OPTIONS.map((doc) => {
                      const active = step.doc_codes.includes(doc.code);
                      return (
                        <button
                          key={doc.code}
                          type="button"
                          onClick={() =>
                            setFlowSteps((prev) =>
                              prev.map((it, i) => {
                                if (i !== idx) return it;
                                const nextDocs = active
                                  ? it.doc_codes.filter((c) => c !== doc.code)
                                  : [...it.doc_codes, doc.code];
                                return { ...it, doc_codes: nextDocs };
                              })
                            )
                          }
                          aria-pressed={active}
                          title={doc.label}
                          className={`inline-flex items-center gap-0.5 rounded-full border px-2 py-0.5 text-[10px] font-semibold cursor-pointer ${
                            active
                              ? "border-[#00378C] bg-[#00378C] text-white"
                              : "border-slate-200 bg-slate-50 text-slate-500 hover:bg-slate-100"
                          }`}
                        >
                          {active && <CheckCircle2 size={9} />}
                          <span>{doc.label} ({doc.code})</span>
                        </button>
                      );
                    })}
                  </div>

                  <div className="fw-step-fields flex flex-wrap gap-2 text-[11px]">
                    {(REQUIRED_FIELD_OPTIONS[step.form_template || "GENERIC"] || []).map(([field,label]) => {
                      const selected = step.required_fields ?? (REQUIRED_FIELD_OPTIONS[step.form_template || "GENERIC"] || []).map(([key])=>key);
                      return <label key={field} className="inline-flex items-center gap-1"><input type="checkbox" checked={selected.includes(field)} onChange={event=>setFlowSteps(prev=>prev.map((item,i)=>i===idx?{...item,required_fields:event.target.checked?[...selected,field]:selected.filter(key=>key!==field)}:item))} />{label}</label>;
                    })}
                  </div>

                  <div className="fw-step-controls flex max-w-full flex-wrap items-center gap-1.5">
                    <select
                      aria-label={`Assigned role for ${step.title || step.stage_code}`}
                      value={step.assigned_role}
                      onChange={(e) => {
                        const val = e.target.value;
                        setFlowSteps((prev) => prev.map((it, i) => (i === idx ? { ...it, assigned_role: val } : it)));
                      }}
                      className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-semibold max-w-[160px]"
                    >
                      <option value="">-- Select assigned role --</option>
                      {roles.map((r) => (
                        <option key={r.ROLE_ID} value={r.ROLE_DESC}>
                          {r.ROLE_DESC}
                        </option>
                      ))}
                    </select>

                    <label className="fw-sla-field"><span>SLA (hours)</span>
                    <input
                      type="number"
                      min={1}
                      value={step.sla_hours}
                      onChange={(e) => {
                        const v = Number(e.target.value || 24);
                        setFlowSteps((prev) => prev.map((it, i) => (i === idx ? { ...it, sla_hours: v } : it)));
                      }}
                      aria-label={`SLA hours for ${step.title || step.stage_code}`} title="SLA Hours"
                      className="w-12 rounded-lg border border-slate-200 px-1.5 py-1 text-[11px] text-center"
                    />
                    </label>

                    <button
                      type="button"
                      onClick={() => moveFlowStep(idx, -1)}
                      disabled={idx === 0}
                      className="p-1 rounded-md border border-slate-200 hover:bg-slate-50 disabled:opacity-30 cursor-pointer"
                      title="Move Up"
                    >
                      <ArrowUp size={12} />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveFlowStep(idx, 1)}
                      disabled={idx === flowSteps.length - 1}
                      className="p-1 rounded-md border border-slate-200 hover:bg-slate-50 disabled:opacity-30 cursor-pointer"
                      title="Move Down"
                    >
                      <ArrowDown size={12} />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setFlowSteps((prev) =>
                          prev.filter((_, i) => i !== idx).map((it, i) => ({ ...it, step_seq: i + 1 }))
                        )
                      }
                      className="p-1 rounded-md border border-red-200 bg-red-50 text-red-600 hover:bg-red-100 cursor-pointer"
                      title="Remove Stage"
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
      </div>
    </div>
  );
};
