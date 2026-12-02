import { ArrowLeft, ChevronDown, ChevronUp, FileText, Loader2, Save } from "lucide-react";
import { useState } from "react";
import { Button } from "../../../components/ui/Button";
import { CardContent, CardHeader } from "../../../components/ui/Card";
import { AutoDismissAlert } from "../../../components/ui/AutoDismissAlert";
import { getDynamicLookup } from "../../../api/lookups";
import { useAuth } from "../../../state/AuthContext";
import { LeaveEntitlementHeaderForm } from "./LeaveEntitlementHeaderForm";
import { LeaveEntitlementLinesTable } from "./LeaveEntitlementLinesTable";
import {
  LeaveEntitlementHeader,
  LeaveEntitlementRow,
  emptyLeaveHeader,
  emptyLeaveRow,
} from "./Leaveentitlementtypes";
import { saveLeaveEntitlement } from "../../../api/hr";

interface Props {
  onClose: () => void;
  onSaved: (message: string) => void | Promise<void>;
}

export function LeaveEntitlementEditor({ onClose, onSaved }: Props) {
  const { user } = useAuth();
  const loginid = user?.loginid || user?.username || "ADMIN";

  // TODO: replace with the real company name field from your auth user / company info
  const companyName = String((user as any)?.company_name ?? user?.company_code ?? "");

  const [header, setHeader] = useState<LeaveEntitlementHeader>(() => emptyLeaveHeader(companyName));
  const [rows, setRows] = useState<LeaveEntitlementRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [showHeaderDetails, setShowHeaderDetails] = useState(true);
  const [notice, setNotice] = useState<{ type: "success" | "error"; message: string } | null>(null);

  const updateRow = (id: string, patch: Partial<LeaveEntitlementRow>) =>
    setRows((current) => current.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  const addRow = () => setRows((current) => [...current, emptyLeaveRow()]);
  const removeRow = (id: string) => setRows((current) => current.filter((r) => r.id !== id));

  // Load the saved entitlement lines for the chosen employee
  const handleEmployeeSelected = async (employeeId: string) => {
    if (!employeeId) {
      setRows([]);
      return;
    }
    setLoading(true);
    setNotice(null);
    try {
      // TODO: confirm lookup parameter + returned column names
      const res: any = await getDynamicLookup({
        parameter: "HR_LEAVE_ENTITLEMENT_DETAIL",
        code1: user?.company_code,
        code2: employeeId,
        loginid,
      });
      const list: any[] = Array.isArray(res) ? res : res?.data ?? [];
      setRows(
        list.map((raw) => {
          const r = Object.fromEntries(Object.entries(raw).map(([k, v]) => [k.toLowerCase(), v]));
          return {
            ...emptyLeaveRow(),
            leave_type: String(r.leave_type ?? r.leave_type_code ?? ""),
            leave_type_desc: String(r.leave_type_desc ?? r.leave_type_name ?? r.description ?? ""),
            leave_type_short_desc: String(r.leave_type_short_desc ?? ""),
            leave_slab_id: r.leave_slab_id ?? (emptyLeaveRow() as any).leave_slab_id,
            leave_days: Number(r.leave_days) || 0,
            service_days: Number(r.service_days) || 0,
            status: String(r.status ?? r.status_flag ?? "A"),
            remarks: String(r.remarks ?? ""),
          };
        })
      );
    } catch (error) {
      setRows([]);
      setNotice({ type: "error", message: error instanceof Error ? error.message : "Unable to load entitlements" });
    } finally {
      setLoading(false);
    }
  };

  const handleLeaveTypeTransfer = () => {
    // TODO: open the Leave Type Transfer dialog for header.employee_id
  };

  const handleSave = async () => {
    if (!header.employee_id) {
      return setNotice({ type: "error", message: "Employee is required" });
    }

    if (rows.length === 0) {
      return setNotice({ type: "error", message: "Add at least one line before saving" });
    }

    for (let i = 0; i < rows.length; i++) {
      if (!rows[i].leave_type) {
        return setNotice({ type: "error", message: `Line ${i + 1}: Leave Type is required` });
      }

      if (!rows[i].status) {
        return setNotice({ type: "error", message: `Line ${i + 1}: Status is required` });
      }
    }

    setSaving(true);
    setNotice(null);

    try {
      // ONE call: all lines go as an array, saved in one transaction
      await saveLeaveEntitlement({
        company_code: user?.company_code,
        user_id: loginid,
        header: {
          employee_id: header.employee_id,
          lines: rows.map((row) => ({
            leave_type: row.leave_type,
            leave_slab_id: Number((row as any).leave_slab_id) || 0,
            leave_days: Number(row.leave_days) || 0,
            service_days: Number(row.service_days) || 0,
            status_flag: row.status,
            remarks: row.remarks || null,
          })),
        },
      });

      const successMessage = "Leave entitlement saved successfully";
      setNotice({ type: "success", message: successMessage });
      await onSaved(successMessage);
    } catch (error) {
      setNotice({
        type: "error",
        message: error instanceof Error ? error.message : "Unable to save leave entitlement",
      });
    } finally {
      setSaving(false);
    }
  };

  const busy = saving || loading;

  return (
    <div className="finance-document-ui finance-document-editor commercial-editor payment-workbench flex h-screen flex-col overflow-hidden rounded-xl border border-slate-300 bg-white px-4 py-2 shadow-sm">
      <form
        data-header-expanded={showHeaderDetails}
        className="finance-document-ui payment-workbench commercial-editor grid h-screen grid-rows-[auto_minmax(0,1fr)]"
        onSubmit={(e) => {
          e.preventDefault();
          void handleSave();
        }}
      >
        <CardHeader className="commercial-command-header border-b bg-primary px-4 py-1.5 text-primary-foreground shadow-sm">
          <div className="flex min-h-10 items-center justify-between gap-3">
            {/* Own header (no DOC NO / DATE badges) for this page only */}
            <div className="flex items-center gap-3">
              <button
                type="button"
                title="Back"
                onClick={onClose}
                className="inline-flex h-8 w-8 items-center justify-center rounded-md hover:bg-white/10"
              >
                <ArrowLeft size={16} />
              </button>
              <FileText size={16} />
              <span className="text-sm font-semibold">HR Employee - Leave Entitlement</span>
              <button
                type="button"
                title={showHeaderDetails ? "Collapse header" : "Expand header"}
                onClick={() => setShowHeaderDetails((v) => !v)}
                className="inline-flex h-8 w-8 items-center justify-center rounded-md hover:bg-white/10"
              >
                {showHeaderDetails ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
              </button>
            </div>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                onClick={handleSave}
                disabled={busy}
                className="rounded-full bg-blue-600 shadow-md hover:bg-blue-700 disabled:opacity-60"
              >
                {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save size={15} className="mr-2" />}
                {saving ? "Saving..." : "Save"}
              </Button>
            </div>
          </div>
        </CardHeader>

        <CardContent className="commercial-editor-body min-h-0 min-w-0 overflow-auto p-3">
          <div className="commercial-editor-sections grid min-w-0 gap-3">
            <AutoDismissAlert notice={notice} onClose={() => setNotice(null)} />

            {!showHeaderDetails ? (
              <div className="flex min-w-0 items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-1.5 text-xs">
                <div className="flex min-w-0 flex-wrap items-center gap-4 text-slate-700">
                  <span><span className="font-semibold text-[#00378C]">Division:</span> {header.div_code || "-"}</span>
                  <span><span className="font-semibold text-[#00378C]">Department:</span> {header.dept_code || "-"}</span>
                  <span><span className="font-semibold text-[#00378C]">Section:</span> {header.section_code || "-"}</span>
                  <span>
                    <span className="font-semibold text-[#00378C]">Employee:</span>{" "}
                    {header.employee_name ? `${header.employee_id} - ${header.employee_name}` : header.employee_id || "-"}
                  </span>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="ml-2 h-6 shrink-0 border-[#00378C] text-xs font-semibold text-[#00378C] hover:bg-blue-100/60"
                  onClick={() => setShowHeaderDetails(true)}
                >
                  Show Header Fields <ChevronDown size={13} className="ml-1" />
                </Button>
              </div>
            ) : (
              <LeaveEntitlementHeaderForm
                header={header}
                setHeader={setHeader}
                companyCode={user?.company_code}
                loginid={loginid}
                readOnly={saving}
                onEmployeeSelected={handleEmployeeSelected}
                onLeaveTypeTransfer={handleLeaveTypeTransfer}
              />
            )}

            {loading ? (
              <div className="grid min-h-[200px] place-items-center text-sm text-muted-foreground">Loading entitlements...</div>
            ) : (
              <LeaveEntitlementLinesTable
                rows={rows}
                updateRow={updateRow}
                addRow={addRow}
                removeRow={removeRow}
                companyCode={user?.company_code}
                loginid={loginid}
                readOnly={saving}
              />
            )}
          </div>
        </CardContent>
      </form>
    </div>
  );
}