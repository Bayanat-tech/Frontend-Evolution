import { ChevronDown, CalendarClock, Copy, Loader2, RotateCcw, Save, Send } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "../../../components/ui/Button";
import { Badge } from "../../../components/ui/Badge";
import { CardContent, CardHeader } from "../../../components/ui/Card";
import { AutoDismissAlert } from "../../../components/ui/AutoDismissAlert";
import { FinanceDocumentIdentity } from "../../../components/finance/FinanceDocumentIdentity";
import { getDynamicLookup } from "../../../api/lookups";

import { useAuth } from "../../../state/AuthContext";
import { AbsentProcessHeaderForm } from "./AbsentProcessHeaderForm";
import { AbsentProcessLinesTable } from "./AbsentProcessLinesTable";
import {
  AbsentDetailRow,
  AbsentHeaderData,
  AbsentProcessEditorState,
  emptyAbsentHeader,
  emptyAbsentRow,
} from "./Absentprocesstypes";
import { calcTotalAmount, formatCurrency } from "./Absentprocessutils";
import { generateAbsentMemoDaily, saveAbsentMemo } from "../../../api/hr";
import { SendBackDialog } from "../../purchase_sales/purchase/Sendbackdialog";
import { RejectDialog } from "../../purchase_sales/purchase/Rejectdialog";
import { formatDate } from "../../../hooks/apiDate";
// TODO: adjust these 2 import paths to where the Purchase dialogs actually live


// TODO: confirm process code used by the approval-flow lookups for Absent Memo
const PROCESS = "ABM";

type ActionKey = "draft" | "submit" | "cancel" | "sendBack" | "reject";
type WorkflowAction = "SAVEASDRAFT" | "SUBMITTED" | "CANCELED" | "SENTBACK" | "REJECTED";
type SendBackUserOption = {
  code: string;
  name: string;
  level_no: number;
  employee_code_id: string;
};

interface AbsentProcessEditorProps {
  editor: AbsentProcessEditorState;
  isPendingTab?: boolean;
  onClose: () => void;
  onSaved: (message: string) => void | Promise<void>;
}

export function AbsentProcessEditor({ editor, isPendingTab = true, onClose, onSaved }: AbsentProcessEditorProps) {
  const { user } = useAuth();
  const [header, setHeader] = useState<AbsentHeaderData>(emptyAbsentHeader());
  const [rows, setRows] = useState<AbsentDetailRow[]>([emptyAbsentRow(1)]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [showHeaderDetails, setShowHeaderDetails] = useState(true);
  const [notice, setNotice] = useState<{ type: "success" | "error"; message: string } | null>(null);
  const [flowLevelRunning, setFlowLevelRunning] = useState<number>(0);
  const [actionLoading, setActionLoading] = useState<ActionKey | null>(null);

  // ---- Send Back dialog state ----
  const [sendBackDialogOpen, setSendBackDialogOpen] = useState(false);
  const [sendBackUser, setSendBackUser] = useState("");
  const [sendBackUserName, setSendBackUserName] = useState("");
  const [sendBackUserLevel, setSendBackUserLevel] = useState<number>(0);
  const [sendBackReason, setSendBackReason] = useState("");
  const [sendBackError, setSendBackError] = useState("");
  const [sendBackUsers, setSendBackUsers] = useState<SendBackUserOption[]>([]);
  const [sendBackUsersLoading, setSendBackUsersLoading] = useState(false);
  // ---- Reject dialog state ----
  const [rejectDialogOpen, setRejectDialogOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState("");
  const [rejectError, setRejectError] = useState("");

  const isEdit = editor?.mode === "edit";
  const docNo = isEdit ? String(editor.row.request_number ?? "") : ""; // CHANGED: numeric doc_no, not "HR-26-00047"

  useEffect(() => {
    if (!isEdit) return;
    let mounted = true;
    (async () => {
      setLoading(true);
      try {
        const docType = editor.row.doc_type || "ABM";

        const [headerRes] = await Promise.all([
          getDynamicLookup({
            parameter: "ABSENT_MEMO_ENTRY_HEADER_PAGE",
            code1: user?.company_code,
            code2: docType,
            code3: docNo,
          }),
          // getDynamicLookup({
          //   parameter: "ABSENT_MEMO_ENTRY_DETAIL_PAGE",
          //   code1: user?.company_code,
          //   code2: docType,
          //   code3: docNo,
          // }),
        ]);

        if (!mounted) return;

        const headerRows = headerRes as unknown as AbsentHeaderData[];
        // const detailRows = detailRes as unknown as AbsentDetailRow[];

        const headerData = headerRows?.[0] ?? emptyAbsentHeader();
        // const detailData = detailRows?.length ? detailRows : [emptyAbsentRow(1)];

        setHeader({
          ...headerData,
          employee_code: headerData.employee_code ,
        });
       

        // flow level comes from the loaded doc / list row (no lookup call)
        const src = { ...(editor.row as unknown as Record<string, unknown>), ...(headerData as unknown as Record<string, unknown>) };
        const lvl = Number(src.flow_level_running ?? src.flow_level ?? src.level ?? 0);
        console.log("FLOW LEVEL FROM DOC", lvl, src);
        setFlowLevelRunning(Number.isFinite(lvl) ? lvl : 0);
      } catch (error) {
        setNotice({ type: "error", message: error instanceof Error ? error.message : "Unable to load document" });
      } finally {
        if (mounted) setLoading(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, [isEdit, docNo, user?.company_code]);

  const handleHeaderChange = (field: keyof AbsentHeaderData, value: string) => {
    setHeader((prev) => ({ ...prev, [field]: value }));
  };

  const handleEmployeeLookup = () => {
    // TODO: open the shared employee lookup dialog and populate employee_code / employee_name
  };

  const handleGenerate = async () => {
    setGenerating(true);
    try {
      await generateAbsentMemoDaily({
        company_code: user?.company_code,
        user_id: user?.loginid || user?.username || "ADMIN",
        doc_type: "ABM",
        // record_date omitted: procedure defaults to yesterday
      });
      await onSaved("Absent memos generated successfully");
    } catch (error) {
      setNotice({ type: "error", message: error instanceof Error ? error.message : "Unable to generate absent memos" });
    } finally {
      setGenerating(false);
    }
  };

  const handleReverse = async () => {
    if (!header.request_number) return;
    try {
      // TODO: replace with the real reverse endpoint/parameter — this currently reuses the detail-page lookup, which is likely a placeholder bug.
      await getDynamicLookup({
        parameter: "ABSENT_MEMO_ENTRY_DETAIL_PAGE",
        code1: user?.company_code,
        code2: header.doc_type,
        code3: docNo, // CHANGED
      });
      setHeader((prev) => ({ ...prev, is_reversed: true }));
      setNotice({ type: "success", message: `Document ${header.request_number} reversed` });
    } catch (error) {
      setNotice({ type: "error", message: error instanceof Error ? error.message : "Unable to reverse document" });
    }
  };

  const handleCopyDoc = () => {
    setHeader((prev) => ({
      ...emptyAbsentHeader(),
      employee_code: prev.employee_code,
    }));
    setRows(rows.map((row, i) => ({ ...emptyAbsentRow(i + 1), employee_code: row.employee_code })));
    setNotice({ type: "success", message: "Copied into a new draft document" });
  };

  // One save call for every workflow action (same role as runWorkflow in Purchase Order).
  // TODO: confirm backend accepts `action`, `reason`, `flow_level_running`, `next_action_by`; add to saveAbsentMemo type.
  const saveWorkflow = async (
    action: WorkflowAction,
    extra: { reason?: string; flow_level_running?: number; next_action_by?: string } = {}
  ) => {
    return saveAbsentMemo({
      company_code: user?.company_code,
      user_id: user?.loginid || user?.username || "ADMIN",
      ...{ action, ...extra },

      header: {
        doc_type: header.doc_type || "ABM",
        request_number: header.request_number || "", // CHANGED: was Number("HR-26-00047") = NaN -> 0
        doc_date: header.doc_date || null,
        ref_no: header.ref_no || null,
        name_from: header.name_from || null,
        addr_from: header.addr_from || null,
        name_to: header.name_to || null,
        lettr_subject: header.lettr_subject || null,
        signatory_name: header.signatory_name || null,
        signatory_position: header.signatory_position || null,
        remarks: header.remarks || null,
        remarks_2: header.remarks_2 || null,
        last_action: action,
        absent_date: header.absent_date || null,
        flow_level_running: extra.flow_level_running ?? flowLevelRunning, // send back => selected level_no
        next_action_by: extra.next_action_by ?? header.next_action_by, // send back => selected user name
        reject_reason: action === "REJECTED" ? (extra.reason ?? header.reject_reason ?? null) : (header.reject_reason ?? null),
        sentback_reason: action === "SENTBACK" ? (extra.reason ?? header.sentback_reason ?? null) : (header.sentback_reason ?? null),
      },

      details: rows.map((row) => ({
        employee_code: row.employee_code || null,
        sys_gen: row.sys_gen || "N",
        recover_from_dt: row.recover_from_dt || null,
        amount: Number(row.amount) || 0,
        allocated_amt: Number(row.allocated_amt) || 0,
        balance_amt: Number(row.balance_amt) || 0,
        deduct_from_leave: row.deduct_from_leave || "N",
        deduct_noof_leavedays: Number(row.deduct_noof_leavedays) || 0,
        ref_leave_doc_no: row.ref_leave_doc_no || null,
        cancel_status: row.cancel_status || null,
      })),
    });
  };

  const runAction = async (
    key: ActionKey,
    action: () => Promise<unknown>,
    successMessage: (docNo?: number | string) => string
  ) => {
    setActionLoading(key);
    setSaving(true);
    setNotice(null);
    try {
      const result = await action();
      const response = result && typeof result === "object"
        ? result as { request_number?: number | string; doc_no?: number | string }
        : undefined;
      await onSaved(successMessage(response?.request_number ?? response?.doc_no ?? header.request_number));
    } catch (error) {
      setNotice({ type: "error", message: error instanceof Error ? error.message : "Action failed" });
    } finally {
      setSaving(false);
      setActionLoading(null);
    }
  };

  const hasEmployee = () => rows.some((row) => (row.employee_code || "").trim().length > 0);

  const handleSaveAsDraft = () => {
    // if (!hasEmployee()) return setNotice({ type: "error", message: "Select at least one employee before saving as draft" });
    return runAction("draft", () => saveWorkflow("SAVEASDRAFT"), (no) => `Document ${no} saved as draft`);
  };

  const handleSubmit = () => {
    //if (!hasEmployee()) return setNotice({ type: "error", message: "Select at least one employee before submitting" });
    return runAction("submit", () => saveWorkflow("SUBMITTED"), (no) => `Document ${no} submitted`);
  };

  const handleCancel = () =>
    runAction("cancel", () => saveWorkflow("CANCELED"), (no) => `Document ${no} cancelled`);

  // ---- Reject ----
  const openRejectDialog = () => {
    setRejectError("");
    setRejectReason("");
    setRejectDialogOpen(true);
  };
  const closeRejectDialog = () => {
    if (actionLoading === "reject") return;
    setRejectDialogOpen(false);
  };
  const confirmReject = () => {
    if (!rejectReason.trim()) {
      setRejectError("Please enter a reason");
      return;
    }
    setRejectError("");
    return runAction(
      "reject",
      async () => {
        const result = await saveWorkflow("REJECTED", { reason: rejectReason.trim() });
        setRejectDialogOpen(false);
        return result;
      },
      (no) => `Document ${no} rejected`
    );
  };

  // ---- Send Back ----
  const openSendBackDialog = async () => {
    setSendBackError("");
    setSendBackUser("");
    setSendBackUserName("");
    setSendBackUserLevel(0);
    setSendBackReason("");
    setSendBackDialogOpen(true);
    setSendBackUsersLoading(true);
    try {
      // TODO: confirm lookup parameter name for Absent Memo
      const res = await getDynamicLookup({
        parameter: "ABSENT_MEMO_ENTRY_SENDBACK_LEVELS",
        code1: user?.company_code,
        code2: user?.loginid,
        code3: header.employee_code,
        code4: String(flowLevelRunning),
      });
      // response may be a bare array or { success, data: [...] }
      const list: unknown[] = Array.isArray(res) ? res : (res as any)?.data ?? [];
      const options: SendBackUserOption[] = list
        .map((raw) => {
          const r = Object.fromEntries(
            Object.entries(raw as Record<string, unknown>).map(([k, v]) => [k.toLowerCase(), v])
          );
          return {
            code: String(r.level_no ?? ""),
            name: String(r.name ?? r.description ?? r.employee_code_id ?? ""),
            level_no: Number(r.level_no) || 0,
            employee_code_id: String(r.employee_code_id ?? ""),
          };
        })
        .filter((option) => option.code);
      setSendBackUsers(options);
    } catch {
      setSendBackUsers([]);
    } finally {
      setSendBackUsersLoading(false);
    }
  };
  const closeSendBackDialog = () => {
    if (actionLoading === "sendBack") return;
    setSendBackDialogOpen(false);
  };
  const confirmSendBack = () => {
    if (!sendBackUser) {
      setSendBackError("Please select a level to send back to");
      return;
    }
    if (!sendBackReason.trim()) {
      setSendBackError("Please enter a reason");
      return;
    }
    setSendBackError("");
    return runAction(
      "sendBack",
      async () => {
        const result = await saveWorkflow("SENTBACK", {
          reason: sendBackReason.trim(),
          next_action_by: sendBackUserName,
          flow_level_running: sendBackUserLevel,
        });
        setSendBackDialogOpen(false);
        return result;
      },
      (no) => `Document ${no} sent back`
    );
  };

  const busy = saving || generating || actionLoading !== null;
  const actionDisabled = busy || loading || header.is_reversed;
  const canSendBackOrReject = flowLevelRunning > 1;

  return (
    <>
      <div className="finance-document-ui finance-document-editor commercial-editor payment-workbench flex h-screen flex-col overflow-hidden rounded-xl border border-slate-300 bg-white shadow-sm px-4 py-2">
        <form
          data-header-expanded={showHeaderDetails}
          className="finance-document-ui payment-workbench commercial-editor grid h-screen grid-rows-[auto_minmax(0,1fr)]"
          onSubmit={(event) => {
            event.preventDefault();
            void handleSubmit();
          }}
        >
          <CardHeader className="commercial-command-header border-b bg-primary px-4 py-1.5 text-primary-foreground shadow-sm">
            <div className="flex min-h-10 items-center justify-between gap-3">
              <FinanceDocumentIdentity
                title="Absent Process"
                documentNo={String(header.request_number ?? "")}
                documentDate={formatDate(header.absent_date)}
               // total={formatCurrency(calcTotalAmount(rows))}
                onBack={onClose}
                headerExpanded={showHeaderDetails}
                onToggleHeader={() => setShowHeaderDetails((value) => !value)}
              />
              <div className="flex items-center gap-2">
                {header.is_reversed && (
                  <Badge variant="outline" className="border-primary-foreground/40 text-primary-foreground">
                    Reversed
                  </Badge>
                )}
                {/* {!isEdit && (
                  <Button type="button" variant="secondary" onClick={handleGenerate} disabled={busy}>
                    {generating ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <CalendarClock size={15} />}
                    {generating ? "Generating..." : "Generate Daily"}
                  </Button>
                )}
                <Button type="button" variant="secondary" onClick={handleCopyDoc} disabled={!isEdit}>
                  <Copy size={15} /> Copy Doc
                </Button>
                <Button type="button" variant="secondary" onClick={handleReverse} disabled={!isEdit || header.is_reversed}>
                  <RotateCcw size={15} /> Reverse
                </Button> */}

                {isPendingTab && (
                  <Button type="button" onClick={handleSaveAsDraft} disabled={actionDisabled} className="rounded-full bg-blue-600 hover:bg-blue-700 shadow-md disabled:opacity-60">
                    {actionLoading === "draft" ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save size={15} />}
                    {actionLoading === "draft" ? "Saving..." : "Save Draft"}
                  </Button>
                )}
                {isPendingTab && (
                  <Button type="button" onClick={handleSubmit} disabled={actionDisabled}>
                    {actionLoading === "submit" ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Send className="mr-2 h-4 w-4" />}
                    {actionLoading === "submit" ? "Submitting..." : "Submit"}
                  </Button>
                )}
                {isPendingTab && canSendBackOrReject && (
                  <Button type="button" onClick={openSendBackDialog} disabled={actionDisabled} className="rounded-full bg-yellow-500 hover:bg-yellow-600 shadow-md disabled:opacity-60">
                    {actionLoading === "sendBack" ? "Sending Back..." : "Send Back"}
                  </Button>
                )}
                {isPendingTab && canSendBackOrReject && (
                  <Button type="button" onClick={openRejectDialog} disabled={actionDisabled} className="rounded-full bg-red-600 hover:bg-red-700 shadow-md disabled:opacity-60">
                    {actionLoading === "reject" ? "Rejecting..." : "Reject"}
                  </Button>
                )}
                {isPendingTab && header.request_number ? (
                  <Button type="button" onClick={handleCancel} disabled={actionDisabled} className="rounded-full bg-orange-500 hover:bg-orange-600 shadow-md disabled:opacity-60">
                    {actionLoading === "cancel" ? "Cancelling..." : "Cancel"}
                  </Button>
                ) : null}
              </div>
            </div>
          </CardHeader>

          <CardContent className="commercial-editor-body min-h-0 min-w-0 overflow-auto p-3">
            {loading ? (
              <div className="grid min-h-[420px] place-items-center text-sm text-muted-foreground">Loading document...</div>
            ) : (
              <div className="commercial-editor-sections grid gap-3 min-w-0">
                <AutoDismissAlert notice={notice} onClose={() => setNotice(null)} />

                {!showHeaderDetails ? (
                  <div className="flex items-center justify-between px-3.5 py-1.5 bg-blue-50/70 border border-blue-200 rounded-lg text-xs shadow-xs min-w-0">
                    <div className="flex items-center gap-4 text-slate-700 flex-wrap min-w-0">
                      <span className="inline-flex items-center gap-1.5">
                        <span className="font-semibold text-[#00378C]">Doc Date:</span>
                        <span className="font-medium">{header.doc_date || "-"}</span>
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <span className="font-semibold text-[#00378C]">Doc Type:</span>
                        <span className="font-medium">{header.doc_type || "ABM"}</span>
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <span className="font-semibold text-[#00378C]">Employee:</span>
                        <span className="font-medium">{header.employee_code || "-"}</span>
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <span className="font-semibold text-[#00378C]">Ref No:</span>
                        <span className="font-medium">{header.ref_no || "-"}</span>
                      </span>
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="h-6 text-xs font-semibold text-[#00378C] border-[#00378C] hover:bg-blue-100/60 ml-2 shrink-0 cursor-pointer"
                      onClick={() => setShowHeaderDetails(true)}
                    >
                      Show Header Fields <ChevronDown size={13} className="ml-1" />
                    </Button>
                  </div>
                ) : (
                  <div style={{ height: "auto", maxHeight: "none", overflow: "visible" }}>
                    <AbsentProcessHeaderForm
                      header={header}
                      onChange={handleHeaderChange}
                      onEmployeeLookup={handleEmployeeLookup}
                      readOnly={header.is_reversed || !isPendingTab}
                    />
                  </div>
                )}

                {/* <AbsentProcessLinesTable rows={rows} onRowsChange={setRows} readOnly={header.is_reversed} /> */}
              </div>
            )}
          </CardContent>
        </form>
      </div>

      <SendBackDialog
        open={sendBackDialogOpen}
        isSaving={actionLoading === "sendBack"}
        users={sendBackUsers}
        usersLoading={sendBackUsersLoading}
        selectedCode={sendBackUser}
        reason={sendBackReason}
        error={sendBackError}
        onSelectUser={(match, code) => {
          setSendBackUser(code);
          setSendBackUserName(match?.employee_code_id || "");
          setSendBackUserLevel(match?.level_no || 0);
        }}
        onReasonChange={setSendBackReason}
        onClearError={() => setSendBackError("")}
        onClose={closeSendBackDialog}
        onConfirm={confirmSendBack}
      />

      <RejectDialog
        open={rejectDialogOpen}
        isSaving={actionLoading === "reject"}
        reason={rejectReason}
        error={rejectError}
        onReasonChange={setRejectReason}
        onClearError={() => setRejectError("")}
        onClose={closeRejectDialog}
        onConfirm={confirmReject}
      />
    </>
  );
}