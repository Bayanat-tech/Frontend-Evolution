import { List, Plus, Trash2 } from "lucide-react";
import { Button } from "../../../components/ui/Button";
import { Input } from "../../../components/ui/Input";
import { Select } from "../../../components/ui/Select";
import { LookupField } from "../../../components/ui/LookupField";
import { getDynamicLookup, getLookupValue } from "../../../api/lookups";

import { LEAVE_STATUS_OPTIONS, LeaveEntitlementRow } from "./Leaveentitlementtypes";
import { text } from "../../purchase_sales/purchase/Purchaseorderutils";

interface Props {
  rows: LeaveEntitlementRow[];
  updateRow: (id: string, patch: Partial<LeaveEntitlementRow>) => void;
  addRow: () => void;
  removeRow: (id: string) => void;
  companyCode?: string;
  loginid?: string;
  readOnly?: boolean;
}

const INPUT_BG = "!bg-white disabled:!bg-slate-100 disabled:!text-slate-500";

export function LeaveEntitlementLinesTable({
  rows,
  updateRow,
  addRow,
  removeRow,
  companyCode,
  loginid,
  readOnly = false,
}: Props) {
  return (
    <div className="min-w-0 rounded-md border bg-card">
      <div className="finance-line-actions">
        <div className="finance-line-actions-left">
          <span className="finance-line-actions-icon"><List size={14} /></span>
          <span className="finance-line-actions-title">Leave Entitlement Lines</span>
          <span className="finance-line-actions-badge">
            {rows.length} {rows.length === 1 ? "line" : "lines"}
          </span>
        </div>
        <Button size="sm" type="button" variant="outline" onClick={addRow} disabled={readOnly} className="commercial-add-line-btn">
          <Plus size={14} /> Add Line
        </Button>
      </div>

      <div className="max-h-[60vh] min-w-0 overflow-auto">
        <table className="finance-lines-table w-full border-collapse text-xs [&_td]:border [&_td]:border-slate-200 [&_th]:border [&_th]:border-slate-300">
          <thead className="sticky top-0 z-10 bg-[#00378C] text-xs font-semibold text-white shadow-sm">
            <tr>
              <th className="w-14 px-2 py-2 text-center">Sl No</th>
              <th className="w-72 px-2 py-2 text-center">Leave Type <span className="text-red-300">*</span></th>
              <th className="w-28 px-2 py-2 text-center">Leave Days</th>
              <th className="w-28 px-2 py-2 text-center">Service Days</th>
              <th className="w-36 px-2 py-2 text-center">Status <span className="text-red-300">*</span></th>
              <th className="px-2 py-2 text-center">Remarks</th>
              <th className="w-14 px-2 py-2 text-center">Action</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-3 py-10 text-center text-muted-foreground">
                  Select an employee to load entitlements, or click "Add Line" to start.
                </td>
              </tr>
            ) : (
              rows.map((row, index) => (
                <tr key={row.id} className="border-t odd:bg-muted/20">
                  <td className="px-2 py-1 text-center">{index + 1}</td>

                  <td className="px-2 py-1">
                    <LookupField
                      label=""
                      compact
                      value={row.leave_type || ""}
                      displayValue={row.leave_type ? `${row.leave_type} - ${row.leave_type_desc}` : row.leave_type}
                      columns={[{ field: "leave_type", header: "Type" }, { field: "leave_type_desc", header: "Description" },{ field: "leave_type_short_desc", header: "Short Description" }]}
                      valueField="leave_type"
                      displayFields={["leave_type", "leave_type_desc", "leave_type_short_desc"]}
                      // TODO: confirm lookup parameter for leave types
                      loadOptions={() =>
                        getDynamicLookup({ parameter: "HR_DROPDOWN_MS_LEAVE_TYPE", code1: companyCode, loginid: loginid || "ADMIN" })
                      }
                      disabled={readOnly}
                      onChange={(value, selected) =>
                        updateRow(row.id, {
                          leave_type: value,
                          leave_type_desc: text(getLookupValue(selected || {}, "leave_type_desc")),
                          leave_type_short_desc: text(getLookupValue(selected || {}, "leave_type_short_desc")),
                        })
                      }
                    />
                  </td>

                  <td className="px-2 py-1">
                    <Input
                      className={`finance-money-input ${INPUT_BG}`}
                      type="number"
                      min={0}
                      step="0.5"
                      style={{ textAlign: "right" }}
                      disabled={readOnly}
                      value={row.leave_days}
                      onChange={(e) => updateRow(row.id, { leave_days: Number(e.target.value || 0) })}
                    />
                  </td>

                  <td className="px-2 py-1">
                    <Input
                      className={`finance-money-input ${INPUT_BG}`}
                      type="number"
                      min={0}
                      step="1"
                      style={{ textAlign: "right" }}
                      disabled={readOnly}
                      value={row.service_days}
                      onChange={(e) => updateRow(row.id, { service_days: Number(e.target.value || 0) })}
                    />
                  </td>

                  <td className="px-2 py-1">
                    <Select
                      value={row.status}
                      disabled={readOnly}
                      onChange={(e) => updateRow(row.id, { status: e.target.value })}
                    >
                      {LEAVE_STATUS_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>{opt.label}</option>
                      ))}
                    </Select>
                  </td>

                  <td className="px-2 py-1">
                    <Input
                      className={INPUT_BG}
                      maxLength={250}
                      disabled={readOnly}
                      value={row.remarks}
                      onChange={(e) => updateRow(row.id, { remarks: e.target.value })}
                    />
                  </td>

                  <td className="px-1 py-1 text-center">
                    <button
                      type="button"
                      title="Delete row"
                      disabled={readOnly}
                      onClick={() => removeRow(row.id)}
                      className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-md border border-slate-200 bg-white text-slate-400 transition-colors hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <Trash2 size={13} />
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}