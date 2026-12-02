import { List, Plus, Search, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { Button } from "../../../components/ui/Button";
import { Input } from "../../../components/ui/Input";
import { Select } from "../../../components/ui/Select";
import { Badge } from "../../../components/ui/Badge";
import { AbsentDetailRow } from "./Absentprocesstypes";
import { calcTotalAmount, calcTotalDeductDays, formatCurrency } from "./Absentprocessutils";

interface AbsentProcessLinesTableProps {
  rows: AbsentDetailRow[];
  onRowsChange: (rows: AbsentDetailRow[]) => void;
  readOnly?: boolean;
}

// Editable inputs: white. Disabled inputs: grayed.
const INPUT_BG = "!bg-white disabled:!bg-slate-100 disabled:!text-slate-500";

const thClass = "px-2 py-2 text-center";
const thStyle = (width?: number): React.CSSProperties => ({
  position: "sticky",
  top: 0,
  zIndex: 1,
  backgroundColor: "var(--primary, #1d4ed8)",
  width,
  minWidth: width,
});

const toDateInput = (value: unknown) => {
  if (!value) return "";
  const d = new Date(value as string);
  return Number.isNaN(d.getTime()) ? "" : d.toISOString().split("T")[0];
};

const ACTIVE_BADGE =
  "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950 dark:text-emerald-300";
const CANCELLED_BADGE =
  "border-red-200 bg-red-50 text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-300";

export function AbsentProcessLinesTable({ rows, onRowsChange, readOnly = false }: AbsentProcessLinesTableProps) {
  const [lineSearch, setLineSearch] = useState("");

  const updateRow = (index: number, patch: Partial<AbsentDetailRow>) => {
    onRowsChange(rows.map((row, i) => (i === index ? { ...row, ...patch } : row)));
  };

  const addRow = () => {
    onRowsChange([...rows, emptyRow(rows.length + 1)]);
  };

  const removeRow = (index: number) => {
    onRowsChange(rows.filter((_, i) => i !== index).map((r, i) => ({ ...r, serial_no: i + 1 })));
  };

  const totalAmount = calcTotalAmount(rows);
  const totalDeductDays = calcTotalDeductDays(rows);

  // keep the original index so edits / deletes hit the right row while filtered
  const filteredRows = useMemo(() => {
    const q = lineSearch.trim().toLowerCase();
    const indexed = rows.map((row, index) => ({ row, index }));
    if (!q) return indexed;
    return indexed.filter(
      ({ row }) =>
        String(row.employee_code ?? "").toLowerCase().includes(q) ||
        String(row.ref_leave_doc_no ?? "").toLowerCase().includes(q) ||
        String(row.pay_unit ?? "").toLowerCase().includes(q),
    );
  }, [rows, lineSearch]);

  const colSpan = readOnly ? 9 : 10;

  return (
    <div
      className="commercial-lines-card rounded-md border bg-card min-w-0"
      style={{ height: "auto", minHeight: 0, maxHeight: "none", overflow: "visible", display: "block" }}
    >
      <div className="finance-line-actions">
        <div className="finance-line-actions-left">
          <span className="finance-line-actions-icon"><List size={14} /></span>
          <span className="finance-line-actions-title">Absence Details</span>
          <span className="finance-line-actions-badge">
            {lineSearch.trim()
              ? `${filteredRows.length} of ${rows.length} lines`
              : `${rows.length} ${rows.length === 1 ? "line" : "lines"}`}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <div className="relative flex h-8 w-64 items-center rounded-full border border-slate-300 bg-white pl-8 pr-3 transition-all duration-300 ease-out focus-within:w-96 focus-within:border-[#00378C] focus-within:ring-2 focus-within:ring-[#00378C]/20">
            <Search size={13} className="absolute left-3 text-slate-400" />
            <input
              className="h-full w-full border-0 bg-transparent text-xs outline-none placeholder:text-slate-400"
              type="text"
              value={lineSearch}
              onChange={(e) => setLineSearch(e.target.value)}
              placeholder="Search lines..."
            />
          </div>
          {!readOnly && (
            <Button size="sm" type="button" variant="outline" onClick={addRow} className="commercial-add-line-btn">
              <Plus size={14} /> Add Line
            </Button>
          )}
        </div>
      </div>

      <div className="commercial-lines-scroll max-h-[43vh] overflow-auto min-w-0">
        <table className="finance-lines-table w-full min-w-full text-xs border-collapse [&_td]:border [&_td]:border-slate-200 [&_th]:border [&_th]:border-slate-300">
          <thead className="sticky top-0 bg-[#00378C] text-xs font-semibold text-white shadow-sm z-10">
            <tr>
              <th className={thClass} style={thStyle(50)}>Sr No</th>
              <th className={thClass} style={thStyle(160)}>Employee Code</th>
              <th className={thClass} style={thStyle(140)}>Pay Unit</th>
              <th className={thClass} style={thStyle(150)}>Effective Date</th>
              <th className={thClass} style={thStyle(120)}>Deduct From Leave</th>
              <th className={thClass} style={thStyle(100)}>Deduct Days</th>
              <th className={thClass} style={thStyle(120)}>Amount</th>
              <th className={thClass} style={thStyle(150)}>Ref Leave Doc No</th>
              <th className={thClass} style={thStyle(100)}>Status</th>
              {!readOnly && <th className={thClass} style={thStyle(60)}>Action</th>}
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td className="px-3 py-8 text-center text-muted-foreground" colSpan={colSpan}>
                  No absence lines yet — click "Add Line" to get started
                </td>
              </tr>
            ) : filteredRows.length === 0 ? (
              <tr>
                <td className="px-3 py-8 text-center text-muted-foreground" colSpan={colSpan}>
                  No lines match "<strong>{lineSearch}</strong>"
                </td>
              </tr>
            ) : (
              filteredRows.map(({ row, index }) => (
                <tr
                  key={row.serial_no}
                  className={`border-t odd:bg-muted/20 ${row.cancel_status ? "opacity-50" : ""}`}
                >
                  <td className="px-2 py-1 text-xs tabular-nums text-center">{row.serial_no}</td>
                  <td className="px-2 py-1">
                    <Input
                      className={`h-7 text-xs ${INPUT_BG}`}
                      value={row.employee_code}
                      disabled={readOnly}
                      onChange={(e) => updateRow(index, { employee_code: e.target.value })}
                    />
                  </td>
                  <td className="px-2 py-1">
                    <Input
                      className={`h-7 text-xs ${INPUT_BG}`}
                      value={row.pay_unit ?? ""}
                      disabled={readOnly}
                      onChange={(e) => updateRow(index, { pay_unit: e.target.value })}
                    />
                  </td>
                  <td className="px-2 py-1">
                    <Input
                      className={`h-7 text-xs ${INPUT_BG}`}
                      type="date"
                      value={toDateInput(row.recover_from_dt)}
                      disabled={readOnly}
                      onChange={(e) =>
                        updateRow(index, { recover_from_dt: e.target.value ? new Date(e.target.value) : undefined })
                      }
                    />
                  </td>
                  <td className="px-2 py-1 text-center">
                    {readOnly ? (
                      row.deduct_from_leave
                    ) : (
                      <Select
                        className="h-7 text-xs"
                        value={row.deduct_from_leave}
                        onChange={(e) => updateRow(index, { deduct_from_leave: e.target.value })}
                      >
                        <option value="N">N</option>
                        <option value="Y">Y</option>
                      </Select>
                    )}
                  </td>
                  <td className="px-2 py-1">
                    <Input
                      className={`finance-money-input h-7 text-xs ${INPUT_BG}`}
                      type="number"
                      style={{ textAlign: "right" }}
                      value={row.deduct_noof_leavedays}
                      disabled={readOnly}
                      onChange={(e) => updateRow(index, { deduct_noof_leavedays: parseFloat(e.target.value) || 0 })}
                    />
                  </td>
                  <td className="px-2 py-1">
                    <Input
                      className={`finance-money-input h-7 text-xs ${INPUT_BG}`}
                      type="number"
                      style={{ textAlign: "right" }}
                      value={row.amount}
                      disabled={readOnly}
                      onChange={(e) => updateRow(index, { amount: parseFloat(e.target.value) || 0 })}
                    />
                  </td>
                  <td className="px-2 py-1">
                    <Input
                      className={`h-7 text-xs ${INPUT_BG}`}
                      value={row.ref_leave_doc_no ?? ""}
                      disabled={readOnly}
                      onChange={(e) => updateRow(index, { ref_leave_doc_no: e.target.value })}
                    />
                  </td>
                  <td className="px-2 py-1 text-center">
                    {readOnly ? (
                      <Badge variant="outline" className={row.cancel_status ? CANCELLED_BADGE : ACTIVE_BADGE}>
                        {row.cancel_status ? "Cancelled" : "Active"}
                      </Badge>
                    ) : (
                      <button
                        type="button"
                        title="Toggle cancel"
                        className="inline-flex"
                        onClick={() => updateRow(index, { cancel_status: row.cancel_status ? null : "C" })}
                      >
                        <Badge
                          variant="outline"
                          className={`cursor-pointer ${row.cancel_status ? CANCELLED_BADGE : ACTIVE_BADGE}`}
                        >
                          {row.cancel_status ? "Cancelled" : "Active"}
                        </Badge>
                      </button>
                    )}
                  </td>
                  {!readOnly && (
                    <td className="px-1 py-1 text-center">
                      <button
                        type="button"
                        title="Delete row"
                        className="inline-flex items-center justify-center h-7 w-7 rounded-md border border-slate-200 bg-white text-slate-400 hover:text-rose-600 hover:border-rose-200 hover:bg-rose-50 transition-colors cursor-pointer"
                        onClick={() => removeRow(index)}
                      >
                        <Trash2 size={13} />
                      </button>
                    </td>
                  )}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <div
        className="commercial-lines-footer flex flex-wrap items-center justify-end border-t border-[#cbd5e1] px-3 py-2 gap-3"
        style={{
          position: "sticky",
          bottom: 0,
          zIndex: 10,
          backgroundColor: "#f8fafc",
          boxShadow: "0 -2px 6px rgba(0,0,0,0.06)",
          fontSize: 14,
        }}
      >
        <div className="flex items-center gap-2">
          <span className="text-muted-foreground">Total Deduct Days</span>
          <strong>{totalDeductDays}</strong>
        </div>
        <div className="flex items-center gap-2 rounded-md border border-blue-200 bg-blue-50 px-3 py-1">
          <span className="font-semibold text-[#00378C]">Total Amount</span>
          <strong className="text-sm text-emerald-600">{formatCurrency(totalAmount)}</strong>
        </div>
      </div>
    </div>
  );
}

function emptyRow(serial: number): AbsentDetailRow {
  return {
    serial_no: serial,
    employee_code: "",
    amount: 0,
    allocated_amt: 0,
    balance_amt: 0,
    deduct_from_leave: "N",
    deduct_noof_leavedays: 0,
    ref_leave_doc_no: "",
    cancel_status: null,
  };
}