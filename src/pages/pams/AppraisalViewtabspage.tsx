import React, { useState, useRef, useEffect, useCallback } from "react";
import { useNavigate, useLocation, useSearchParams } from "react-router-dom";
import {
  ArrowLeft, FileText,
  Save, Send, CheckCircle2, XCircle, Undo2, Printer, Loader2, X, History
} from "lucide-react";
import AppraisalLogDialog from "./AppraisalLogDialog";
import { useAuth } from "../../state/AuthContext";
import { pamsSave, pamsSelect, pamsUpdateRatings } from "../../api/pams";
import TaskDetailsAppraisalTab from "./Taskdetailsappraisaltab";
import TaskCharacterAppraisalTab from "./Taskcharacterappraisaltab";
import TaskGoalAppraisalTab from "./Taskgoalappraisaltab";
import TaskSkillAppraisalTab from "./Taskskillappraisaltab";
import AppraiserCommentsTab from "./Appraisercommentstab";
import PerformanceReportDesign from "./Performancereportdesign";
import { NoticeToast } from "../../components/ui/NoticeToast";
import { Dialog } from "../../components/ui/Dialog";
import { Button } from "../../components/ui/Button";
import { Select } from "../../components/ui/Select";

type SelectedTab = "task_details" | "characteristics" | "goals" | "skill" | "comments";
type Row = Record<string, unknown>;
type ActionKey = "D" | "S" | "A" | "R" | "SB";

interface WeightageConfig {
  taskPct: number;
  charPct: number;
  goalPct: number;
  skillPct: number;
  isHrDefined: boolean;
}

interface SentBackLevel {
  LEVEL_NO: number;
  EMPLOYEE_CODE_ID: string;
  RPT_NAME: string;
}

interface DocInfo {
  lastAction: string;
  sentBackReason: string;
  sentBackBy: string;
  rejectReason: string;
  rejectBy: string;
  nextActionByName: string;
}

const BTN_BLUE = "rounded-full bg-blue-600 text-white shadow-md disabled:opacity-60 px-1.5 py-0.5 text-[11px] gap-1";
const scrollTop = () => window.scrollTo({ top: 0, behavior: "smooth" });

function text(val: unknown): string {
  if (val === null || val === undefined) return "";
  return String(val);
}
function num(val: unknown): number {
  const n = Number(val);
  return isFinite(n) ? n : 0;
}
function normAction(val: unknown): string {
  return text(val).toUpperCase().replace(/[\s_]/g, "");
}

function calcFinalRating(
  taskTotal: number, charTotal: number, goalTotal: number, skillTotal: number,
  cfg?: WeightageConfig
): number | null {
  const parts = [
    { score: Number(taskTotal || 0), pct: Number(cfg?.taskPct) || 0 },
    { score: Number(charTotal || 0), pct: Number(cfg?.charPct) || 0 },
    { score: Number(goalTotal || 0), pct: Number(cfg?.goalPct) || 0 },
    { score: Number(skillTotal || 0), pct: Number(cfg?.skillPct) || 0 },
  ].filter((p) => p.score > 0);

  if (parts.length === 0) return null;
  const totalWt = parts.reduce((a, p) => a + p.pct, 0);
  const raw = totalWt > 0
    ? parts.reduce((a, p) => a + p.score * p.pct, 0) / totalWt
    : parts.reduce((a, p) => a + p.score, 0) / parts.length;
  return Math.round(raw);
}

function getRatingMeta(rating: number): { label: string; numColor: string; labelColor: string } {
  if (rating >= 4.5) return { label: "Exceptional", numColor: "#16a34a", labelColor: "#16a34a" };
  if (rating >= 3.5) return { label: "Above Expectation", numColor: "#2563eb", labelColor: "#2563eb" };
  if (rating >= 2.5) return { label: "Meets Expectation", numColor: "#7c3aed", labelColor: "#7c3aed" };
  if (rating >= 1.5) return { label: "Below Expectation", numColor: "#d97706", labelColor: "#d97706" };
  if (rating >= 1) return { label: "Unsatisfactory", numColor: "#dc2626", labelColor: "#dc2626" };
  return { label: "—", numColor: "#6b7280", labelColor: "#6b7280" };
}

const S = {
  container: {
    width: "100%",
    padding: "12px",
    fontFamily: "Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
  },
  headerBar: {
    position: "relative" as const,
    background: "linear-gradient(180deg, #ffffff 0%, #f4f8ff 100%)",
    borderRadius: "10px",
    border: "1px solid #d8e3ff",
    boxShadow: "0 2px 10px rgba(8,42,137,0.08)",
    marginBottom: "10px",
    overflow: "hidden" as const,
  },
  headerAccent: {
    height: "3px",
    background: "linear-gradient(90deg, #082A89 0%, #2563eb 45%, #38bdf8 100%)",
  },
  headerInner: {
    display: "flex" as const,
    alignItems: "center" as const,
    gap: "10px",
    padding: "8px 14px",
    minHeight: "52px",
    flexWrap: "wrap" as const,
  },
  backBtn: {
    display: "inline-flex" as const,
    alignItems: "center" as const,
    justifyContent: "center" as const,
    width: "30px",
    height: "30px",
    borderRadius: "8px",
    background: "#E8F0FF",
    border: "1px solid #c7d9ff",
    color: "#082A89",
    cursor: "pointer" as const,
    flexShrink: 0,
    transition: "background 0.15s",
  },
  title: {
    display: "inline-flex" as const,
    alignItems: "center" as const,
    gap: "6px",
    fontSize: "0.9rem",
    fontWeight: 700,
    color: "#082A89",
    letterSpacing: "0.01em",
    flexShrink: 0,
  },
  titleIcon: { color: "#2563eb" },
  divider: {
    width: "1px",
    height: "26px",
    background: "rgba(8,42,137,0.25)",
    margin: "0 2px",
    flexShrink: 0,
  },
  avatar: {
    width: "30px",
    height: "30px",
    borderRadius: "50%",
    background: "#082A89",
    border: "2px solid #082A89",
    display: "flex" as const,
    alignItems: "center" as const,
    justifyContent: "center" as const,
    fontSize: "0.78rem",
    fontWeight: 800,
    color: "#fff",
    flexShrink: 0,
  },
  empName: {
    fontSize: "0.85rem",
    fontWeight: 700,
    color: "#082A89",
    whiteSpace: "nowrap" as const,
  },
  empId: {
    fontSize: "0.72rem",
    color: "#475569",
    whiteSpace: "nowrap" as const,
    fontWeight: 500,
  },
  viewOnlyBadge: {
    fontSize: "0.68rem",
    fontWeight: 700,
    color: "#92400e",
    background: "#fff4e5",
    border: "1px solid #fcd38a",
    padding: "2px 10px",
    borderRadius: "999px",
    whiteSpace: "nowrap" as const,
    flexShrink: 0,
  },
  ratingChipWrap: { marginLeft: "10px", flexShrink: 0 },
  actions: {
    marginLeft: "auto",
    display: "flex" as const,
    alignItems: "center" as const,
    gap: "8px",
    flexWrap: "wrap" as const,
  },
  tabBar: {
    background: "#f8fafc",
    borderBottom: "1px solid #e5e7eb",
    display: "flex" as const,
    flexWrap: "wrap" as const,
    gap: "2px",
    borderRadius: "8px 8px 0 0",
  },
  tab: (active: boolean): React.CSSProperties => ({
    padding: "10px 20px",
    fontSize: "13px",
    fontWeight: active ? 600 : 500,
    color: active ? "#082A89" : "#6b7280",
    background: active ? "#E8F0FF" : "transparent",
    border: "none",
    borderBottom: active ? "2px solid #082A89" : "2px solid transparent",
    cursor: "pointer",
    whiteSpace: "nowrap" as const,
    transition: "all 0.15s",
    borderRadius: "4px 4px 0 0",
  }),
  panel: {
    border: "1px solid #e5e7eb",
    borderTop: "none",
    borderRadius: "0 0 10px 10px",
    background: "#fff",
    padding: "14px",
    minHeight: "400px",
    boxShadow: "0 1px 4px rgba(0,0,0,0.05)",
    marginBottom: "10px",
  },
};

const ACTION_BTN: React.CSSProperties = {
  height: "32px",
  width: "auto",
  minWidth: "0",
  padding: "0 14px",
  fontSize: "13px",
  lineHeight: 1,
  gap: "6px",
  justifyContent: "center",
  whiteSpace: "nowrap",
  flexShrink: 0,
};
const ICON_SIZE = 14;

const RatingChip: React.FC<{ rating: number; weightageConfig: WeightageConfig }> = ({
  rating,
}) => {
  const safeRating = Math.round(Number(rating || 0));
  const meta = getRatingMeta(safeRating);

  return (
    <div style={{
      display: "flex", alignItems: "center", gap: "6px",
      background: "rgba(8,42,137,0.12)", border: "1px solid rgba(8,42,137,0.20)",
      padding: "4px 12px", borderRadius: "10px", flexShrink: 0,
    }}>
      <span style={{ fontSize: "0.68rem", fontWeight: 600, color: "#082A89", opacity: 0.75, letterSpacing: "0.04em" }}>
        Final Rating:
      </span>
      <span style={{ fontSize: "1.05rem", fontWeight: 800, color: meta.numColor, lineHeight: 1, minWidth: "14px", textAlign: "center" }}>
        {safeRating}
      </span>
      <span style={{ fontSize: "0.72rem", fontWeight: 700, color: meta.labelColor, borderLeft: "1px solid rgba(8,42,137,0.20)", paddingLeft: "8px", letterSpacing: "0.02em" }}>
        {meta.label}
      </span>
    </div>
  );
};

const AppraisalViewTabsPage: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const prefetchedRow = (location.state as { prefetchedRow?: Row } | null)?.prefetchedRow;
  const getDocNoFromPath = () => {
    const match = location.pathname.match(/\/(?:appraisal\/)?view\/([^/?]+)/);
    return match ? match[1] : "";
  };
  const docNo = getDocNoFromPath();
  const employeeCode = searchParams.get("employee_code") ?? "";
  const employeeName = searchParams.get("employee_name") ?? "";
  const sourceTab = (searchParams.get("source_tab") ?? "").toUpperCase();
  const mode = (searchParams.get("mode") ?? "").toLowerCase();
  const { user } = useAuth();
  const loginid = user?.loginid || user?.username || "";
  const companyCode = user?.company_code || "";
  const [selectedTab, setSelectedTab] = useState<SelectedTab>("task_details");
  const [flowLevel, setFlowLevel] = useState<number>(
    prefetchedRow ? num(prefetchedRow.FLOW_LEVEL_RUNNING) : 0
  );
  const [finalApproved, setFinalApproved] = useState<string>(
    prefetchedRow ? (text(prefetchedRow.FINAL_APPROVED) || "NO") : "NO"
  );
  const [periodNumber, setPeriodNumber] = useState<string>(
    prefetchedRow ? text(prefetchedRow.PERIOD_NUMBER) : ""
  );
  const [createdBy, setCreatedBy] = useState<string>(
    prefetchedRow ? text(prefetchedRow.CREATED_BY) : ""
  );
  const [lastActionBy, setLastActionBy] = useState("");

  const [taskTotal, setTaskTotal] = useState<number>(0);
  const [characterTotal, setCharacterTotal] = useState<number>(0);
  const [goalTotal, setGoalTotal] = useState<number>(0);
  const [skillTotal, setSkillTotal] = useState<number>(0);

  const [sentBackPopup, setSentBackPopup] = useState(false);
  const [sentBackLevel, setSentBackLevel] = useState<string>("");
  const [sentBackReason, setSentBackReason] = useState("");
  const [sentBackLevels, setSentBackLevels] = useState<SentBackLevel[]>([]);
  const [sentBackLoading, setSentBackLoading] = useState(false);

  const [rejectOpen, setRejectOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState("");

  // Spinner ke liye: kaun sa action chal raha hai. Buttons disable nahi hote.
  const [savingAction, setSavingAction] = useState<ActionKey | null>(null);
  const busyRef = useRef(false);

  const [docInfo, setDocInfo] = useState<DocInfo>({
    lastAction: prefetchedRow ? text(prefetchedRow.LAST_ACTION) : "",
    sentBackReason: prefetchedRow ? text(prefetchedRow.SENT_BACK_REASON) : "",
    sentBackBy: prefetchedRow ? text(prefetchedRow.SENT_BACK_BY) : "",
    rejectReason: prefetchedRow ? text(prefetchedRow.REJECT_REASON) : "",
    rejectBy: prefetchedRow ? text(prefetchedRow.REJECT_BY) : "",
    nextActionByName: prefetchedRow ? text(prefetchedRow.NEXT_ACTION_BY_NAME) : "",
  });

  const [deptHead, setDeptHead] = useState("");
  const [APPRAISAL_DOC_NO, setAppraisalDocNo] = useState("");
  const [notice, setNotice] = useState<{ type: "success" | "error" | "warning"; message: string } | null>(null);
  const [loading, setLoading] = useState(!prefetchedRow);
  const [backgroundRefreshing, setBackgroundRefreshing] = useState(false);
  const [showReportModal, setShowReportModal] = useState(false);
  const [showLogDialog, setShowLogDialog] = useState(false);
  const [userFlowLevel, setUserFlowLevel] = useState<number>(0);
  const APPROVER_IDS = ["2018030473", "2010090086", "2010080001", "2021060535"];
  const [weightageConfig, setWeightageConfig] = useState<WeightageConfig>({
    taskPct: 70,
    charPct: 10,
    goalPct: 10,
    skillPct: 10,
    isHrDefined: false,
  });

  const taskRowsRef = useRef<Row[]>([]);
  const charRowsRef = useRef<Row[]>([]);
  const goalRowsRef = useRef<Row[]>([]);
  const skillRowsRef = useRef<Row[]>([]);
  const appraiserCommentRef = useRef<{ text: string; level: number }>({ text: "", level: 0 });
  const appraiseeCommentRef = useRef<{ text: string; level: number }>({ text: "", level: 0 });
  const [isSelfRating, setIsSelfRating] = useState<string>(
    prefetchedRow ? text(prefetchedRow.IS_SELF_RATING).trim().toUpperCase() : ""
  );
  const isFinalized = finalApproved === "YES";
  const [nextActionBy, setNextActionBy] = useState<string>(
    prefetchedRow ? text(prefetchedRow.NEXT_ACTION_BY).trim().toUpperCase() : ""
  );
  const isReadOnly = mode === "view" || (sourceTab !== "" && sourceTab !== "PENDING");
  const loginKey = loginid.trim().toUpperCase();
  const hasActedBefore =
    lastActionBy !== "" && lastActionBy === loginKey && nextActionBy !== loginKey;
  const isApprover = APPROVER_IDS.includes(loginid.trim());
  const isMyTurn = nextActionBy !== "" && nextActionBy === loginKey;
  const sentBackToMe = normAction(docInfo.lastAction) === "SENTBACK" && isMyTurn;
  const effectiveHasActed = hasActedBefore && !sentBackToMe;
  const showActionButtons = !isReadOnly;
  const showApproveRejectButtons =
    showActionButtons && !isFinalized && isApprover && isMyTurn;
  const showSaveSubmitButtons =
    showActionButtons && !isFinalized && !showApproveRejectButtons && !APPROVER_IDS.includes(loginKey) && isMyTurn;
  const finalRating = calcFinalRating(taskTotal, characterTotal, goalTotal, skillTotal, weightageConfig);
  const showFinalRating = finalRating !== null;
  const showSendBack = flowLevel > 0;

  const isSentBackDoc = normAction(docInfo.lastAction) === "SENTBACK";
  const isRejectedDoc = normAction(docInfo.lastAction) === "REJECTED";

  // ─── Busy guard: ek hi jagah se ───
  const beginBusy = (act: ActionKey): boolean => {
    if (busyRef.current) return false;
    busyRef.current = true;
    setSavingAction(act);
    return true;
  };
  const endBusy = () => {
    busyRef.current = false;
    setSavingAction(null);
  };

  useEffect(() => {
    if (!docNo || !employeeCode) { setLoading(false); return; }
    const fetchInitialData = async () => {
      if (!prefetchedRow) setLoading(true); else setBackgroundRefreshing(true);
      try {
        const fallbackPeriod = prefetchedRow ? text(prefetchedRow.PERIOD_NUMBER) : "";
        const [flowRes, commentRes, historyRes] = await Promise.all([
          pamsSelect({ parameter: "get_appraisal_flow_level", loginid, code1: docNo }),
          pamsSelect({ parameter: "appraisal_comments", loginid, code1: docNo }),
          pamsSelect({ parameter: "get_appraisal_flow_with_name", loginid, code1: docNo }),
        ]);
        const docPeriod = text(flowRes[0]?.PERIOD_NUMBER) || fallbackPeriod;
        setPeriodNumber(docPeriod);

        const weightageRes = await pamsSelect({
          parameter: "Trn_weightage", loginid, code1: companyCode, code2: docPeriod,
        });

        let currentFlowLevel = 0, nextActionByLocal = "";
        if (flowRes.length > 0) {
          const f = flowRes[0] as Row;
          currentFlowLevel = num(f.FLOW_LEVEL_RUNNING);
          nextActionByLocal = text(f.NEXT_ACTION_BY).trim().toUpperCase();
          setDeptHead(text(f.DEPT_HEAD));
          setAppraisalDocNo(text(f.APPRAISAL_DOC_NO));
          setNextActionBy(nextActionByLocal);
          setLastActionBy(text(f.LAST_ACTION_BY).trim().toUpperCase());
          setFlowLevel(currentFlowLevel);
          setFinalApproved(text(f.FINAL_APPROVED) || "NO");
          setCreatedBy(text(f.CREATED_BY));
          setIsSelfRating(text(f.IS_SELF_RATING).trim().toUpperCase());
          setDocInfo((p) => ({
            lastAction: text(f.LAST_ACTION) || p.lastAction,
            sentBackReason: text(f.SENT_BACK_REASON) || p.sentBackReason,
            sentBackBy: text(f.SENT_BACK_BY) || p.sentBackBy,
            rejectReason: text(f.REJECT_REASON) || p.rejectReason,
            rejectBy: text(f.REJECT_BY) || p.rejectBy,
            nextActionByName: text(f.NEXT_ACTION_BY_NAME) || p.nextActionByName,
          }));
        }

        if (weightageRes.length > 0) {
          const w = weightageRes[0] as Row;
          const taskPct = num(w.TASK_WEIGHTAGE);
          const charPct = num(w.CHARACTER_WEIGHTAGE);
          const goalPct = num(w.GOAL_WEIGHTAGE);
          const skillPct = num(w.SKILL_WEIGHTAGE);
          const sum = taskPct + charPct + goalPct + skillPct;
          if (sum > 0) {
            setWeightageConfig({ taskPct, charPct, goalPct, skillPct, isHrDefined: true });
          }
        }

        const isMyTurnLocal = nextActionByLocal === loginid.trim().toUpperCase();
        if (isMyTurnLocal) setUserFlowLevel(0);
        else {
          const histRows = historyRes as Row[];
          const myAction = histRows.find(
            (h) => text(h.ACTION_BY).trim().toUpperCase() === loginid.trim().toUpperCase()
          );
          setUserFlowLevel(myAction ? num(myAction.FLOW_LEVEL) : currentFlowLevel);
        }

        if (commentRes.length > 0) {
          appraiserCommentRef.current = {
            text: text(commentRes[0].APPRAISER_COMMENTS),
            level: num(commentRes[0].APPRAISER_COMMENT_LEVEL),
          };
          appraiseeCommentRef.current = {
            text: text(commentRes[0].APPRAISEE_COMMENTS),
            level: num(commentRes[0].APPRAISEE_COMMENT_LEVEL),
          };
        }
      } catch { /* silent */ }
      finally { setLoading(false); setBackgroundRefreshing(false); }
    };
    void fetchInitialData();
  }, [docNo, employeeCode, loginid, companyCode]);

  const validateBeforeSubmit = async (): Promise<string[]> => {
    const missing: string[] = [];
    const emptyTask = taskRowsRef.current.filter((r) => !r.RATING || Number(r.RATING) === 0);
    if (emptyTask.length) missing.push(`Task Details — Rating missing for ${emptyTask.length} KPI(s)`);
    const emptyChar = charRowsRef.current.filter((r) => !r.RATING || Number(r.RATING) === 0);
    if (emptyChar.length) missing.push(`Characteristics — Rating missing for ${emptyChar.length} KPI(s)`);
    const emptyGoal = goalRowsRef.current.filter((r) => !r.RATING || Number(r.RATING) === 0);
    if (emptyGoal.length) missing.push(`Goals — Rating missing for ${emptyGoal.length} KPI(s)`);
    const emptySkill = skillRowsRef.current.filter((r) => !r.RATING || Number(r.RATING) === 0);
    if (emptySkill.length) missing.push(`Skill — Rating missing for ${emptySkill.length} KPI(s)`);

    const isEmployee = loginid.trim().toUpperCase() === employeeCode.trim().toUpperCase();
    let appraiseeComment = appraiseeCommentRef.current.text?.trim() || "";
    let appraiserComment = appraiserCommentRef.current.text?.trim() || "";
    try {
      const commentLog = await pamsSelect<{
        FLOW_LEVEL: number | string;
        COMMENT_TYPE: string;
        COMMENT_BY: string;
        COMMENT_TEXT: string;
        COMMENT_DATE?: string;
      }>({ parameter: "get_appraisal_comments_log", loginid, code1: docNo });

      const rows = commentLog || [];
      const byDateDesc = (a: { COMMENT_DATE?: string }, b: { COMMENT_DATE?: string }) =>
        new Date(b.COMMENT_DATE || 0).getTime() - new Date(a.COMMENT_DATE || 0).getTime();

      const appraiseeRows = rows
        .filter((r) => String(r.COMMENT_TYPE).toUpperCase() === "APPRAISEE")
        .sort(byDateDesc);
      const appraiserRows = rows
        .filter(
          (r) =>
            String(r.COMMENT_TYPE).toUpperCase() === "APPRAISER" &&
            String(r.COMMENT_BY).trim().toUpperCase() === loginid.trim().toUpperCase()
        )
        .sort(byDateDesc);

      if (!appraiseeComment && appraiseeRows.length > 0) {
        appraiseeComment = String(appraiseeRows[0].COMMENT_TEXT || "").trim();
        appraiseeCommentRef.current = { text: appraiseeComment, level: 0 };
      }
      if (!appraiserComment && appraiserRows.length > 0) {
        appraiserComment = String(appraiserRows[0].COMMENT_TEXT || "").trim();
        appraiserCommentRef.current = { text: appraiserComment, level: flowLevel };
      }
    } catch (error) {
      console.error("Failed to load comments for validation:", error);
    }

    if (isEmployee) {
      if (!appraiseeComment) missing.push("Comments — Appraisee comment is required");
    } else {
      if (!appraiserComment) missing.push("Comments — Appraiser comment is required");
    }
    return missing;
  };

  // Asli kaam (busy guard ke bahar). Error throw karta hai, caller handle karta hai.
  const runAction = async (action: "D" | "S" | "A" | "R", reason = "") => {
    if (action === "D" || action === "S" || action === "A") {
      const allRows = [
        ...taskRowsRef.current,
        ...charRowsRef.current,
        ...goalRowsRef.current,
        ...skillRowsRef.current,
      ];
      if (allRows.length > 0) await pamsUpdateRatings(allRows as Record<string, unknown>[]);

      const appraiserText = appraiserCommentRef.current.text?.trim() || "";
      const appraiserLevel = Number(appraiserCommentRef.current.level || flowLevel || 0);
      if (appraiserText && !effectiveHasActed) {
        await pamsSelect({
          parameter: "save_appraisal_comment", loginid, code1: docNo, code2: employeeCode,
          code3: String(appraiserLevel), code4: "APPRAISER", code5: appraiserText,
        });
      }
      const appraiseeText = appraiseeCommentRef.current.text?.trim() || "";
      if (appraiseeText && !effectiveHasActed) {
        await pamsSelect({
          parameter: "save_appraisal_comment", loginid, code1: docNo, code2: employeeCode,
          code3: "0", code4: "APPRAISEE", code5: appraiseeText,
        });
      }
    }

    const ratingToSend = (action === "S" || action === "A" || action === "D") ? (finalRating ?? 0) : 0;
    await pamsSave({
      parameter: "update_appraisal_status",
      loginid,
      val1s1: docNo,
      val1s2: employeeCode,
      val1s3: action,
      val1s4: action === "R" ? reason : "",
      val1n1: ratingToSend,
    });

    const msg =
      action === "D" ? "Saved as draft" :
      action === "S" ? "Submitted successfully" :
      action === "A" ? "Approved successfully" : "Rejected successfully";
    setNotice({ type: "success", message: msg });
    setTimeout(() => navigate(-1), 900);
  };

  // Save Draft / Approve / Reject
  const handleAction = async (action: "D" | "A" | "R", reason = "") => {
    if (isReadOnly) return;
    if (!beginBusy(action)) return;
    setNotice(null);
    try {
      await runAction(action, reason);
    } catch (err: unknown) {
      console.error("handleAction error:", err);
      setNotice({ type: "error", message: err instanceof Error ? err.message : "Something went wrong" });
    } finally {
      endBusy();
    }
  };

  // Submit: pehle validation, phir submit
  const handleSubmitClick = async () => {
    if (isReadOnly) return;
    if (!beginBusy("S")) return;
    setNotice(null);
    try {
      const missing = await validateBeforeSubmit();
      if (missing.length > 0) {
        setNotice({ type: "warning", message: "Please fill before submitting: " + missing.join(" | ") });
        return;
      }
      await runAction("S");
    } catch (error) {
      console.error("Submit validation error:", error);
      setNotice({ type: "error", message: "Unable to validate appraisal comments. Please try again." });
    } finally {
      endBusy();
    }
  };

  const openRejectDialog = () => {
    setRejectReason("");
    setRejectOpen(true);
  };

  const handleRejectConfirm = async () => {
    if (!rejectReason.trim()) {
      setNotice({ type: "warning", message: "Please enter a rejection reason" });
      return;
    }
    const reason = rejectReason.trim();
    setRejectOpen(false);
    await handleAction("R", reason);
    setRejectReason("");
  };

  const openSentBackPopup = async () => {
    setSentBackReason("");
    setSentBackPopup(true);
    setSentBackLoading(true);
    setSentBackLevels([]);
    setSentBackLevel("");

    const docNoToSend = APPRAISAL_DOC_NO || docNo;
    if (!docNoToSend) {
      setNotice({
        type: "error",
        message: "Appraisal document number not available. Please refresh and try again.",
      });
      setSentBackLoading(false);
      return;
    }

    try {
      const res = await pamsSelect({
        parameter: "Trn_appraisal",
        loginid,
        code1: companyCode,
        code2: loginid,
        code3: employeeCode,
        code4: String(flowLevel),
        code5: docNoToSend,
        code6: "SENTBACK",
      });
      const list = (res as unknown as SentBackLevel[]) ?? [];
      setSentBackLevels(list);
      if (list.length > 0) setSentBackLevel(String(list[0].LEVEL_NO));
    } catch (err: unknown) {
      setNotice({
        type: "error",
        message: err instanceof Error ? err.message : "Unable to load send back levels",
      });
    } finally {
      setSentBackLoading(false);
    }
  };

  const handleSentBack = async () => {
    if (isReadOnly) return;

    if (!sentBackReason.trim()) {
      setNotice({ type: "warning", message: "Please enter a reason for sending back!" });
      return;
    }
    if (!sentBackLevel) {
      setNotice({ type: "warning", message: "Please select a level to send back to!" });
      return;
    }
    const selectedLevel = sentBackLevels.find(
      (item) => String(item.LEVEL_NO) === String(sentBackLevel)
    );
    if (!selectedLevel) {
      setNotice({ type: "warning", message: "Invalid selected level!" });
      return;
    }

    if (!beginBusy("SB")) return;
    try {
      const allRows = [
        ...taskRowsRef.current,
        ...charRowsRef.current,
        ...goalRowsRef.current,
        ...skillRowsRef.current,
      ];
      if (allRows.length > 0) {
        await pamsUpdateRatings(allRows as Record<string, unknown>[]);
      }

      await pamsSelect({
        parameter: "sent_back_appraisal",
        loginid,
        code1: docNo,
        code2: employeeCode,
        code3: String(selectedLevel.LEVEL_NO),
        code4: selectedLevel.EMPLOYEE_CODE_ID,
        code5: sentBackReason.trim(),
        code6: periodNumber,
        number1: finalRating ?? 0,
      });

      setNotice({ type: "success", message: "Appraisal sent back successfully" });
      setSentBackPopup(false);
      setSentBackReason("");
      setSentBackLevel("");
      setTimeout(() => navigate(-1), 900);
    } catch (err: unknown) {
      setNotice({
        type: "error",
        message: err instanceof Error ? err.message : "Something went wrong",
      });
    } finally {
      endBusy();
    }
  };

  const handleAppraiserCommentChange = useCallback((val: string, level: number) => {
    appraiserCommentRef.current = { text: val, level };
  }, []);
  const handleAppraiseeCommentChange = useCallback((val: string, level: number) => {
    appraiseeCommentRef.current = { text: val, level };
  }, []);
  const handleReportClose = useCallback(() => setShowReportModal(false), []);

  if (loading) {
    return (
      <div style={S.container}>
        <div style={{ display: "flex", justifyContent: "center", alignItems: "center", height: "300px", color: "#6b7280" }}>
          Loading appraisal...
        </div>
      </div>
    );
  }

  return (
    <div style={S.container}>
      <style>{`@keyframes pulse { 0%,100% { opacity:1 } 50% { opacity:0.4 } }`}</style>

      <NoticeToast notice={notice} onClose={() => setNotice(null)} />

      {backgroundRefreshing && (
        <div style={{ position: "fixed", top: "12px", right: "16px", zIndex: 9998, background: "#082A89", color: "#fff", fontSize: "11px", fontWeight: 600, padding: "4px 10px", borderRadius: "20px", opacity: 0.85 }}>
          Refreshing...
        </div>
      )}

      <div style={S.headerBar}>
        <div style={S.headerAccent} />
        <div style={S.headerInner}>
          <button
            style={S.backBtn}
            onClick={() => navigate(-1)}
            onMouseEnter={(e) => (e.currentTarget.style.background = "#d0deff")}
            onMouseLeave={(e) => (e.currentTarget.style.background = "#E8F0FF")}
            title="Go back"
          >
            <ArrowLeft size={16} />
          </button>

          <div style={S.title}>
            <FileText size={16} style={S.titleIcon} />
            <span>Appraisal: {docNo}</span>
          </div>

          <span style={S.divider} />

          <div style={S.avatar}>
            {(employeeName?.[0] ?? employeeCode?.[0] ?? "?").toUpperCase()}
          </div>

          <span style={S.empName}>{employeeName || employeeCode || "—"}</span>
          {employeeCode && <span style={S.empId}>ID: {employeeCode}</span>}

          {mode === "view" && <span style={S.viewOnlyBadge}>View only</span>}

          {showFinalRating && (
            <div style={S.ratingChipWrap}>
              <RatingChip rating={finalRating ?? 0} weightageConfig={weightageConfig} />
            </div>
          )}

          <div style={S.actions}>
            {showSaveSubmitButtons && (
              <>
                <Button
                  type="button"
                  className={BTN_BLUE}
                  style={ACTION_BTN}
                  onClick={() => { scrollTop(); void handleAction("D"); }}
                >
                  {savingAction === "D"
                    ? <Loader2 size={ICON_SIZE} className="animate-spin" />
                    : <Save size={ICON_SIZE} />}
                  {savingAction === "D" ? "Saving..." : "Save Draft"}
                </Button>

                <Button
                  type="button"
                  className={BTN_BLUE}
                  style={ACTION_BTN}
                  onClick={() => { scrollTop(); void handleSubmitClick(); }}
                >
                  {savingAction === "S"
                    ? <Loader2 size={ICON_SIZE} className="animate-spin" />
                    : <Send size={ICON_SIZE} />}
                  {savingAction === "S" ? "Submitting..." : "Submit"}
                </Button>

                {showSendBack && (
                  <Button
                    type="button"
                    className={BTN_BLUE}
                    style={ACTION_BTN}
                    onClick={() => { scrollTop(); void openSentBackPopup(); }}
                  >
                    <Undo2 size={ICON_SIZE} /> Send Back
                  </Button>
                )}
              </>
            )}

            {showApproveRejectButtons && (
              <>
                <Button
                  type="button"
                  className={BTN_BLUE}
                  style={ACTION_BTN}
                  onClick={() => { scrollTop(); void handleAction("A"); }}
                >
                  {savingAction === "A"
                    ? <Loader2 size={ICON_SIZE} className="animate-spin" />
                    : <CheckCircle2 size={ICON_SIZE} />}
                  {savingAction === "A" ? "Approving..." : "Approve"}
                </Button>

                <Button
                  type="button"
                  className={BTN_BLUE}
                  style={ACTION_BTN}
                  onClick={() => { scrollTop(); void openSentBackPopup(); }}
                >
                  <Undo2 size={ICON_SIZE} /> Send Back
                </Button>

                <Button
                  type="button"
                  className={BTN_BLUE}
                  style={ACTION_BTN}
                  onClick={() => { scrollTop(); openRejectDialog(); }}
                >
                  <XCircle size={ICON_SIZE} /> Reject
                </Button>
              </>
            )}

            <Button
              type="button"
              className={BTN_BLUE}
              style={ACTION_BTN}
              onClick={() => { scrollTop(); setShowLogDialog(true); }}
            >
              <History size={ICON_SIZE} /> Log
            </Button>

            <Button
              type="button"
              className={BTN_BLUE}
              style={ACTION_BTN}
              onClick={() => { scrollTop(); setShowReportModal(true); }}
            >
              <Printer size={ICON_SIZE} /> Print
            </Button>
          </div>
        </div>
      </div>

      {isSentBackDoc && (
        <div
          className="mb-2.5 flex flex-wrap items-center justify-between gap-2 rounded-md border border-yellow-200 bg-yellow-50 px-4 py-2 text-xs text-yellow-800 shadow-sm"
          role="alert"
        >
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded bg-yellow-500 px-2 py-0.5 text-[10px] font-bold uppercase text-white">Sent Back</span>
            <span><strong>Reason:</strong> {docInfo.sentBackReason || "—"}</span>
          </div>
          <div>
            <strong>Next Action By:</strong> {docInfo.nextActionByName || nextActionBy || "—"}
          </div>
        </div>
      )}

      {isRejectedDoc && (
        <div
          className="mb-2.5 flex flex-wrap items-center justify-between gap-2 rounded-md border border-red-300 bg-red-50 px-4 py-2 text-xs text-red-800 shadow-sm"
          role="status"
        >
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded bg-red-600 px-2 py-0.5 text-[10px] font-bold uppercase text-white">Rejected</span>
            <span><strong>Reason:</strong> {docInfo.rejectReason || "—"}</span>
            {docInfo.rejectBy && (
              <span className="ml-2"><strong>Rejected By:</strong> {docInfo.rejectBy}</span>
            )}
          </div>
        </div>
      )}

      <div style={S.tabBar}>
        {(
          [
            { value: "task_details", label: "Task Details" },
            { value: "characteristics", label: "Characteristics" },
            { value: "goals", label: "Goals" },
            { value: "skill", label: "Skill" },
            { value: "comments", label: "Appraiser Comments" },
          ] as { value: SelectedTab; label: string }[]
        ).map(({ value, label }) => (
          <button key={value} style={S.tab(selectedTab === value)} onClick={() => setSelectedTab(value)}>
            {label}
          </button>
        ))}
      </div>

      <div style={S.panel}>
        <fieldset
          disabled={isReadOnly}
          style={{ border: 0, padding: 0, margin: 0, minWidth: 0 }}
        >
          <div style={{ display: selectedTab === "task_details" ? "block" : "none" }}>
            <TaskDetailsAppraisalTab
              docNo={docNo} employeeCode={employeeCode}
              isVisible={selectedTab === "task_details"}
              onRowsChange={(rows) => { taskRowsRef.current = rows; }}
              onGrandTotalChange={(total) => setTaskTotal(total)}
            />
          </div>
          <div style={{ display: selectedTab === "characteristics" ? "block" : "none" }}>
            <TaskCharacterAppraisalTab
              docNo={docNo} employeeCode={employeeCode}
              isVisible={selectedTab === "characteristics"}
              onRowsChange={(rows) => { charRowsRef.current = rows; }}
              onGrandTotalChange={(total) => setCharacterTotal(total)}
            />
          </div>
          <div style={{ display: selectedTab === "goals" ? "block" : "none" }}>
            <TaskGoalAppraisalTab
              docNo={docNo} employeeCode={employeeCode}
              isVisible={selectedTab === "goals"}
              onRowsChange={(rows) => { goalRowsRef.current = rows; }}
              onGrandTotalChange={(total) => setGoalTotal(total)}
            />
          </div>
          <div style={{ display: selectedTab === "skill" ? "block" : "none" }}>
            <TaskSkillAppraisalTab
              docNo={docNo} employeeCode={employeeCode}
              isVisible={selectedTab === "skill"}
              onRowsChange={(rows) => { skillRowsRef.current = rows; }}
              onGrandTotalChange={(total) => setSkillTotal(total)}
            />
          </div>
          <div style={{ display: selectedTab === "comments" ? "block" : "none" }}>
            <AppraiserCommentsTab
              docNo={docNo}
              employeeCode={employeeCode}
              isVisible={selectedTab === "comments"}
              taskTotal={taskTotal}
              characterTotal={characterTotal}
              goalTotal={goalTotal}
              skillTotal={skillTotal}
              flowLevel={flowLevel}
              weightageConfig={weightageConfig}
              createdBy={createdBy}
              nextActionBy={nextActionBy}
              lastActionBy={lastActionBy}
              lastAction={docInfo.lastAction}
              isSelfRating={isSelfRating}
              finalApproved={finalApproved}
              onAppraiserCommentChange={handleAppraiserCommentChange}
              onAppraiseeCommentChange={handleAppraiseeCommentChange}
            />
          </div>
        </fieldset>
      </div>

      <Dialog
        open={sentBackPopup}
        title="Send Back Appraisal"
        description="Select who to send this back to, and enter the reason."
        onClose={() => setSentBackPopup(false)}
        footer={<>
          <Button type="button" onClick={() => setSentBackPopup(false)} className={BTN_BLUE}>Cancel</Button>
          <Button
            type="button"
            disabled={sentBackLoading || !sentBackLevel || savingAction === "SB"}
            onClick={async (e) => {
              e.preventDefault(); e.stopPropagation();
              scrollTop();
              await handleSentBack();
            }}
            className={BTN_BLUE}
          >
            {savingAction === "SB" ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Undo2 size={15} />}
            {savingAction === "SB" ? "Sending..." : "Confirm Send Back"}
          </Button>
        </>}
      >
        <div className="flex flex-col gap-3">
          <label className="field"><span>Send Back To *</span>
            <Select
              value={sentBackLevel}
              onChange={(e) => setSentBackLevel(e.target.value)}
              disabled={sentBackLoading || sentBackLevels.length === 0}
              className="w-full"
            >
              {sentBackLoading ? (
                <option value="">Loading...</option>
              ) : sentBackLevels.length === 0 ? (
                <option value="">No previous level found</option>
              ) : (
                sentBackLevels.map((lvl, i) => (
                  <option key={i} value={text(lvl.LEVEL_NO)}>
                    {text(lvl.RPT_NAME)} ({text(lvl.EMPLOYEE_CODE_ID)})
                  </option>
                ))
              )}
            </Select>
          </label>
          <label className="field"><span>Send Back Reason *</span>
            <textarea
              rows={4}
              value={sentBackReason}
              onChange={(e) => setSentBackReason(e.target.value)}
              placeholder="Enter send back reason..."
              className="w-full rounded-md border bg-background px-3 py-2 text-sm"
            />
          </label>
        </div>
      </Dialog>

      <Dialog
        open={rejectOpen}
        title="Reject Appraisal"
        description="Enter the reason for rejection."
        onClose={() => setRejectOpen(false)}
        footer={<>
          <Button type="button" onClick={() => setRejectOpen(false)} className={BTN_BLUE}>Cancel</Button>
          <Button
            type="button"
            disabled={savingAction === "R"}
            onClick={async (e) => {
              e.preventDefault(); e.stopPropagation();
              scrollTop();
              await handleRejectConfirm();
            }}
            className={BTN_BLUE}
          >
            {savingAction === "R" ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <X size={15} />}
            {savingAction === "R" ? "Rejecting..." : "Confirm Reject"}
          </Button>
        </>}
      >
        <div className="flex flex-col gap-2">
          <label className="field"><span>Rejection Reason *</span>
            <textarea
              rows={4}
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="Enter reject remark..."
              className="w-full rounded-md border bg-background px-3 py-2 text-sm"
            />
          </label>
        </div>
      </Dialog>

      <AppraisalLogDialog
        open={showLogDialog}
        docNo={APPRAISAL_DOC_NO || docNo}
        employeeName={employeeName}
        loginid={loginid}
        onClose={() => setShowLogDialog(false)}
      />

      {showReportModal && (
        <PerformanceReportDesign
          required_values={{ doc_no: docNo ?? "", employee_code: employeeCode, company_code: "BSG" }}
          onClose={handleReportClose}
        />
      )}
    </div>
  );
};

export default AppraisalViewTabsPage;