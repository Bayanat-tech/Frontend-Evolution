import { useCallback, useEffect, useMemo, useState } from "react";
import type { ComponentType } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { useQuery } from "@tanstack/react-query";
import {
  AlertCircle,
  BadgeCheck,
  CheckCircle2,
  Clock,
  Download,
  Info,
  Layers,
  Loader2,
  Lock,
  Play,
  RefreshCw,
  RotateCcw,
  Save,
  SlidersHorizontal,
  Users,
  Wallet,
  X,
} from "lucide-react";

import { DataTable } from "../../../components/ui/DataTable";
import { Button } from "../../../components/ui/Button";
import { Input } from "../../../components/ui/Input";
import { MultiSelectField } from "../../../components/ui/MultiSelectField"; // adjust path if needed
import { useAuth } from "../../../state/AuthContext";
import { DynamicDropDown } from "../api/DynamicDropDown";
import { DynamicQueryParams, getDynamicLookup } from "../../../api/lookups";
import { api } from "../../../api/client";

/* -------------------------------------------------------------------------- */
/* Types                                                                      */
/* -------------------------------------------------------------------------- */

/** A raw row coming back from the dynamic lookup / proc APIs (Oracle key casing varies). */
type LookupRow = Record<string, unknown>;

export interface PayrollEmployeeRow {
  select_emp?: number | boolean;
  employee_code: string;
  rpt_name: string;
  emp_name?: string;
  grade_name: string | null;
  desg_name: string | null;
  div_name: string | null;
  dept_name: string | null;
  section_name: string | null;
  employee_id: string | number;
  desg_code: string | null;
  grade_code: string | null;
  gender: string | null;
  nationality: string | null;
  mobile_no: string | null;
  payment_mode: string | null;
  category_code: string | null;
  category_name: string | null;
  airport_code: string | null;
  company_code: string;
  comp_name: string | null;
  div_code: string | null;
  dept_code: string | null;
  section_code: string | null;
  user_id: string | null;
  user_dt: string | Date | null;
  join_date: string | Date | null;
  div_payroll_date: string | Date | null;
  emp_status: string | null;
  include_in_payroll: string | null;
  processed?: number | boolean;
  sal_processed: number | string | null;
  adv_paid: string | number | null;
  _isNew?: boolean;
  _rowKey?: string;
  _employeeLocked?: boolean;
}

export interface ApiResponse<T = unknown> {
  success: boolean;
  message?: string;
  data?: T;
}

export interface AddDedRow {
  doc_type: string | null;
  doc_no: string | number | null;
  doc_date: string | Date | null;
  employee_code: string;
  employee_name: string;
  pay_comp_desc: string | null;
  pay_comp_earn_ded: string | null; // E / D
  recover_mth_amt: number;
  cancel_status: "Y" | "N";
  pay_comp_code: string | null;
  pay_comp_id: string | number | null;
  serial_no: string | number | null;
  _rowKey: string;
}

type TxnType = "E" | "D" | "ALL";

type NoticeType = "success" | "error" | "info";
interface Notice {
  type: NoticeType;
  message: string;
}

interface EmployeeOption {
  value: string;
  code: string;
  label: string;
}

/* -------------------------------------------------------------------------- */
/* Helpers                                                                    */
/* -------------------------------------------------------------------------- */

function formatDateForInput(d: Date | string | null | undefined): string {
  if (!d) return "";
  const date = typeof d === "string" ? new Date(d) : d;
  if (Number.isNaN(date.getTime())) return "";
  return date.toISOString().slice(0, 10);
}

function formatDateDMY(d: Date | string | null | undefined): string {
  const iso = formatDateForInput(d);
  return iso ? iso.split("-").reverse().join("/") : "";
}

function todayISO(): string {
  return new Date().toISOString().slice(0, 10);
}

/** Reads a value from an Oracle row regardless of key casing. */
function pickRaw(row: LookupRow | null | undefined, key: string): unknown {
  if (!row) return undefined;
  return row[key] ?? row[key.toLowerCase()] ?? row[key.toUpperCase()];
}

/** Same as pickRaw, but always a trimmed string ("" when missing). */
function pickStr(row: LookupRow | null | undefined, key: string): string {
  return String(pickRaw(row, key) ?? "").trim();
}

/** Looks a value up by any of several column names, ignoring case and punctuation. */
function pickAny(row: LookupRow | null | undefined, ...keys: string[]): unknown {
  if (!row) return undefined;
  const squash = (s: string) => s.replace(/[^a-z0-9]/gi, "").toLowerCase();
  const map = new Map<string, unknown>();
  for (const k of Object.keys(row)) map.set(squash(k), row[k]);
  for (const k of keys) {
    const v = map.get(squash(k));
    if (v !== undefined && v !== null && v !== "") return v;
  }
  return undefined;
}

const norm = (v: unknown) => String(v ?? "").trim().toUpperCase();

/** Every identifier a lookup row might carry for an employee. */
function employeeIdCandidates(row: LookupRow | null, fallback: string): string[] {
  const keys = ["employee_id", "employee_code", "emp_code", "emp_id", "code", "value", "id"];
  const list = [fallback, ...keys.map((k) => pickRaw(row, k))].map(norm).filter(Boolean);
  return Array.from(new Set(list));
}

/** Employee name: the main grid returns rpt_name, the employee lookup returns emp_name. */
function nameOf(row: LookupRow | null | undefined): string {
  return (
    pickStr(row, "rpt_name") || pickStr(row, "emp_name") || pickStr(row, "employee_name") || ""
  );
}

/** Pulls the backend's message out of an axios error (axios hides it inside e.response). */
function apiErrorMessage(e: unknown, fallback: string): string {
  const err = e as {
    response?: { data?: { details?: string; message?: string } };
    message?: string;
  } | null;
  const d = err?.response?.data;
  return d?.details || d?.message || err?.message || fallback;
}

const fmtAmount = (n: number) =>
  n.toLocaleString(undefined, { minimumFractionDigits: 3, maximumFractionDigits: 3 });

/* -------------------------------------------------------------------------- */
/* API                                                                        */
/* -------------------------------------------------------------------------- */

/**
 * Sync employee pay components before salary is processed.
 * Runs PROC_SYNC_HR_EMP_COMPONENTS through the dynamic SQL common proc.
 *   val1s1 = company code
 *   val1s2 = employee ids, comma separated   e.g. "101,102,103"
 */
async function syncEmpComponents(
  companyCode: string,
  employeeIds: string,
  loginId: string
): Promise<void> {
  try {
    const res = await api.post("/api/wms/common/procBuildCommonProcedurewmc", {
      parameter: "PROC_SYNC_HR_EMP_COMPONENTS",
      loginid: loginId || "",
      val1s1: companyCode || "",
      val1s2: employeeIds,
    });

    if (!res.data?.success) {
      throw new Error(res.data?.message || "Failed to sync employee components");
    }
  } catch (e) {
    throw new Error(apiErrorMessage(e, "Failed to sync employee components"));
  }
}

// async function processBulkSalary(
//   companyCode: string,
//   employeeIds: string,
//   divCode: string,
//   loginId: string
// ): Promise<ApiResponse> {
//   const res = await api.post("/api/wms/common/procBuildCommonProcedurewmc", {
//     parameter: "PROC_BULK_PROCESS_SALARY",
//     loginid: loginId || "",
//     val1s1: companyCode || "", // P_VAL1S1 (Company Code)
//     val1s2: employeeIds, // P_VAL1S2 (Employee IDs - comma separated)
//     // val1s3 is the OUT parameter (L_PROCESS_FLAG), so we skip it
//     val1s4: divCode || "", // P_VAL1S4 (Division Code)
//   });

//   if (!res.data.success)
//     throw new Error(res.data.message || "Failed to bulk process salary");

//   return res.data;
// }

async function fetchPayrollProcessingData(params: {
  companyCode: string;
  divCode: string;
  deptCode: string;
  sectionCode: string;
  payDate: string;
  loginId?: string;
}): Promise<PayrollEmployeeRow[]> {
  const queryParams: DynamicQueryParams = {
    parameter: "MST_HR_PAYROLL_PROCESSING_MAIN_PAGE_DATA",
    loginid: params.loginId || "",
    code1: params.companyCode || "",
    code2: `${params.divCode || ""}|${params.deptCode || ""}`,
    code3: params.sectionCode || "",
    code4: params.payDate,
  };

  const rows = await getDynamicLookup(queryParams);
  return (rows ?? []) as unknown as PayrollEmployeeRow[];
}

/**
 * Populate Addition / Deductions
 * PROC_PAY_CONSOLIDATE -> PAY_CONSOLIDATE_VW_HR_SALARY_ADVDED_FROM
 *   code1 = company code      (P_CODE1)
 *   code2 = division code     (P_CODE2)
 *   code3 = employee code     (P_CODE3)  -> a code, or "ALL"
 *   code4 = PAY_COMP_EARN_DED (P_CODE4)  -> E / D / ALL
 */
async function fetchAddDedData(params: {
  companyCode: string;
  divCode: string;
  employeeCode: string;
  txnType: TxnType;
  loginId?: string;
}): Promise<AddDedRow[]> {
  const queryParams: DynamicQueryParams = {
    parameter: "PAY_CONSOLIDATE_VW_HR_SALARY_ADVDED_FROM",
    loginid: params.loginId || "",
    code1: params.companyCode || "",
    code2: params.divCode || "",
    code3: params.employeeCode || "",
    code4: params.txnType,
  };

  const rows = ((await getDynamicLookup(queryParams)) ?? []) as unknown as LookupRow[];

  return rows.map((r, i) => ({
    doc_type: (pickAny(r, "DOC_TYPE", "DOCTYPE", "DOC_TYPE_CODE", "TXN_TYPE") as string) ?? null,
    doc_no: (pickAny(r, "DOC_NO", "DOCNO", "DOC_NUMBER") as string | number) ?? null,
    doc_date: (pickAny(r, "DOC_DATE", "DOCDATE") as string) ?? null,
    employee_code: String(pickAny(r, "EMPLOYEE_CODE", "EMP_CODE") ?? ""),
    employee_name: String(pickAny(r, "EMPLOYEE_NAME", "EMP_NAME", "RPT_NAME") ?? ""),
    pay_comp_code: (pickAny(r, "PAY_COMP_CODE") as string) ?? null,
    pay_comp_id: (pickAny(r, "PAY_COMP_ID", "PAY_COMP_CODE") as string | number) ?? null,
    pay_comp_desc: (pickAny(r, "PAY_COMP_DESC") as string) ?? null,
    pay_comp_earn_ded: (pickAny(r, "PAY_COMP_EARN_DED") as string) ?? null,
    recover_mth_amt: Number(pickAny(r, "RECOVER_MTH_AMT") ?? 0) || 0,
    serial_no: (pickAny(r, "SR_NO") as string | number) ?? null,
    cancel_status: "N" as const,
    _rowKey: `adv-${String(pickAny(r, "DOC_NO") ?? i)}-${i}`,
  }));
}

/**
 * Save the ticked rows in ONE request (PUT /api/hr/consolidate/cancel).
 * The backend builds an Oracle collection from `records` and calls
 * PROC_UPDATE_CONSOLIDATE_CANCEL_FLAG.
 */
async function saveConsolidation(params: {
  companyCode: string;
  divCode: string;
  rows: AddDedRow[];
  loginId?: string;
}): Promise<void> {
  // the procedure needs these on every record
  const missing = new Set<string>();
  for (const r of params.rows) {
    if (!r.doc_type) missing.add("DOC_TYPE");
    if (r.doc_no == null) missing.add("DOC_NO");
    if (r.pay_comp_id == null) missing.add("PAY_COMP_ID");
    if (r.serial_no == null) missing.add("SERIAL_NO");
  }
  if (missing.size > 0) {
    throw new Error(`Populate query is not returning: ${Array.from(missing).join(", ")}`);
  }

  try {
    const res = await api.put("/api/hr/consolidate/cancel", {
      loginid: params.loginId || "",
      company_code: params.companyCode,
      records: params.rows.map((r) => ({
        company_code: params.companyCode,
        doc_type: r.doc_type,
        doc_no: r.doc_no,
        pay_comp_id: r.pay_comp_id,
        serial_no: r.serial_no,
        updated_by: params.loginId || "",
        cancel_status: r.cancel_status, // "Y" | "N"
      })),
    });
    if (!res.data?.success) {
      throw new Error(res.data?.message || "Failed to save");
    }
  } catch (e) {
    throw new Error(apiErrorMessage(e, "Failed to save"));
  }
}

// async function deleteAccrualTempData(
//   companyCode: string,
//   divCode: string,
//   loginId?: string
// ): Promise<ApiResponse> {
//   const res = await api.post("/api/wms/common/procBuildCommonProcedurewmc", {
//     parameter: "PROC_PROLLPROC_HR_ACCRUAL_TEMP_DATA_DEL",
//     loginid: loginId ?? "",
//     val1s1: companyCode,
//     val1s2: divCode,
//   });
//   if (!res.data.success)
//     throw new Error(res.data.message || "Failed to clear accrual temp data");
//   return res.data;
// }

async function processEmployeePayroll(
  companyCode: string,
  divCode: string,
  employeeId: string | number,
  loginId: string,
  sourceFlag: string
): Promise<ApiResponse> {
  const res = await api.post("/api/wms/common/procBuildCommonProcedurewmc", {
    parameter: "SP_HR_EMP_PAYROLL_PROCESS",
    loginid: loginId,
    val1s1: companyCode,
    val1s2: divCode,
    val1s3: String(employeeId),
    val1s4: loginId,
    val1s5: sourceFlag,
  });
  if (!res.data.success)
    throw new Error(res.data.message || "Failed to process employee payroll");
  return res.data;
}

async function calcEmployeeSalary(
  companyCode: string,
  divCode: string,
  employeeId: string | number,
  loginId: string,
  sourceFlag: string
): Promise<ApiResponse> {
  const res = await api.post("/api/wms/common/procBuildCommonProcedurewmc", {
    parameter: "SP_HR_PAY_CALC_EMP_SAL",
    loginid: loginId,
    val1s1: companyCode,
    val1s2: divCode,
    val1s3: String(employeeId),
    val1s4: loginId,
    val1s5: sourceFlag,
  });
  if (!res.data.success)
    throw new Error(res.data.message || "Failed to calculate employee salary");
  return res.data;
}

// async function adjustPayColaForCompany(
//   companyCode: string,
//   loginId: string
// ): Promise<ApiResponse> {
//   const res = await api.post("/api/wms/common/procBuildCommonProcedurewmc", {
//     parameter: "SP_HR_PAY_COLA_ADJUST",
//     loginid: loginId,
//     val1s1: companyCode,
//   });
//   if (!res.data.success)
//     throw new Error(res.data.message || "Failed to adjust pay COLA");
//   return res.data;
// }

// kept for the upcoming bulk-process wiring (see the commented calls in handleProcessPayroll)
void processEmployeePayroll;
void calcEmployeeSalary;

/* -------------------------------------------------------------------------- */
/* Small UI building blocks                                                   */
/* -------------------------------------------------------------------------- */

const SELECT_CLS =
  "h-7 w-full rounded-md border border-[#E3E6EB] bg-white px-1.5 text-xs text-[#101828] outline-none transition-colors focus:border-[#4F46E5] focus:ring-2 focus:ring-[#4F46E5]/15";

const LABEL_CLS = "grid gap-1.5 text-[12px] font-medium text-[#344054]";

/** Page-level field label: small, bold, uppercase (matches the standard form screens). */
const FIELD_LABEL_CLS =
  "grid content-start gap-1.5 text-[12px] font-semibold uppercase tracking-wide text-[#101828]";

/** Floating, auto-dismissing notification (replaces window.alert). */
function Toast({ notice, onClose }: { notice: Notice | null; onClose: () => void }) {
  useEffect(() => {
    if (!notice) return;
    const t = window.setTimeout(onClose, 5000);
    return () => window.clearTimeout(t);
  }, [notice, onClose]);

  if (!notice) return null;

  const tone = {
    success: { box: "border-[#ABEFC6] bg-[#ECFDF3] text-[#067647]", Icon: CheckCircle2 },
    error: { box: "border-[#FECDCA] bg-[#FEF3F2] text-[#B42318]", Icon: AlertCircle },
    info: { box: "border-[#C7D7FE] bg-[#EEF4FF] text-[#3538CD]", Icon: Info },
  }[notice.type];

  return (
    <div className="pointer-events-none fixed right-5 top-5 z-[60] flex max-w-[420px]">
      <div
        role="status"
        className={`pointer-events-auto flex items-start gap-2.5 rounded-lg border px-3.5 py-2.5 text-[13px] shadow-[0_8px_24px_rgba(16,24,40,0.12)] ${tone.box}`}
      >
        <tone.Icon className="mt-0.5 h-4 w-4 shrink-0" />
        <span className="leading-snug">{notice.message}</span>
        <button
          type="button"
          onClick={onClose}
          className="ml-1 shrink-0 rounded p-0.5 opacity-60 transition-opacity hover:opacity-100"
          aria-label="Dismiss"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}

function StatCard({
  label,
  value,
  icon: Icon,
  tone,
}: {
  label: string;
  value: number;
  icon: ComponentType<{ className?: string }>;
  tone: "indigo" | "emerald" | "amber" | "slate";
}) {
  const tones = {
    indigo: "bg-[#EEF0FF] text-[#4338CA]",
    emerald: "bg-[#ECFDF3] text-[#067647]",
    amber: "bg-[#FFFAEB] text-[#B54708]",
    slate: "bg-[#F2F4F7] text-[#475467]",
  } as const;

  return (
    <div className="flex items-center gap-3 rounded-lg border border-[#E3E6EB] bg-white px-4 py-3 shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
      <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-lg ${tones[tone]}`}>
        <Icon className="h-[18px] w-[18px]" />
      </span>
      <div className="min-w-0">
        <div className="text-[11.5px] font-medium uppercase tracking-wide text-[#667085]">
          {label}
        </div>
        <div className="text-[20px] font-semibold leading-tight tabular-nums text-[#101828]">
          {value.toLocaleString()}
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Populate Addition / Deductions modal                                       */
/* -------------------------------------------------------------------------- */

interface PopulateAddDedModalProps {
  open: boolean;
  companyCode: string;
  loginId: string;
  initialDivCode: string;
  initialDivName: string;
  /** Employees ticked in the main grid (pre-selected when the modal opens) */
  initialEmployees: { employee_code: string; rpt_name?: string }[];
  onClose: () => void;
}

function PopulateAddDedModal({
  open,
  companyCode,
  loginId,
  initialDivCode,
  initialDivName,
  initialEmployees,
  onClose,
}: PopulateAddDedModalProps) {
  const [mDivCode, setMDivCode] = useState("");
  const [mDivName, setMDivName] = useState("");
  const [mEmpCodes, setMEmpCodes] = useState<string[]>([]);
  const [txnType, setTxnType] = useState<TxnType>("ALL");

  const [data, setData] = useState<AddDedRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [populated, setPopulated] = useState(false);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [success, setSuccess] = useState("");
  const [selectedKeys, setSelectedKeys] = useState<Set<string>>(new Set());

  // Employee list for the chosen division (feeds the multi-select)
  const empQuery = useQuery({
    queryKey: ["addDedEmployees", companyCode, mDivCode],
    queryFn: () =>
      getDynamicLookup({
        parameter: "HR_LEAVE_ENCASHMENT_EMPLOYEE_DROP_DOWN",
        loginid: loginId,
        code1: mDivCode,
        code2: "",
        code3: "",
        code4: companyCode,
      }),
    enabled: open && !!mDivCode,
    staleTime: 0,
  });

  const empOptions = useMemo<EmployeeOption[]>(() => {
    // the lookup can return the same employee more than once, so keep one per code
    const byCode = new Map<string, EmployeeOption>();
    for (const r of (empQuery.data ?? []) as unknown as LookupRow[]) {
      const code = pickStr(r, "employee_code");
      if (code && !byCode.has(code)) byCode.set(code, { value: code, code, label: nameOf(r) });
    }
    return Array.from(byCode.values());
  }, [empQuery.data]);

  // every employee in the list is ticked
  const allEmp = empOptions.length > 0 && empOptions.every((o) => mEmpCodes.includes(o.value));

  // Reset every time the modal opens, pre-filling from page filters
  useEffect(() => {
    if (!open) return;
    setMDivCode(initialDivCode);
    setMDivName(initialDivName);
    setMEmpCodes((initialEmployees ?? []).map((e) => String(e.employee_code)).filter(Boolean));
    setTxnType("ALL");
    setSuccess("");
    setSelectedKeys(new Set());
    setData([]);
    setPopulated(false);
    setError("");
    setLoading(false);
    setSaving(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // Close on Escape
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  const handlePopulate = useCallback(async () => {
    setError("");
    setSuccess("");
    if (!mDivCode) {
      setError("Division is required.");
      return;
    }
    if (mEmpCodes.length === 0) {
      setError("Select at least one employee.");
      return;
    }

    setLoading(true);
    try {
      // everything ticked → one "ALL" request, otherwise one request per employee
      const codes = allEmp ? ["ALL"] : mEmpCodes;
      const results = await Promise.all(
        codes.map((c) =>
          fetchAddDedData({
            companyCode,
            divCode: mDivCode,
            employeeCode: c,
            txnType,
            loginId,
          })
        )
      );
      const rows = results.flat().map((r, i) => ({ ...r, _rowKey: `${r._rowKey}-${i}` }));
      setData(rows);
      setSelectedKeys(new Set());
      setPopulated(true);
    } catch (e) {
      setData([]);
      setPopulated(true);
      setError((e as Error).message || "Failed to populate data.");
    } finally {
      setLoading(false);
    }
  }, [companyCode, loginId, mDivCode, mEmpCodes, txnType, allEmp]);

  const updateCancelStatus = useCallback((rowKey: string, value: "Y" | "N") => {
    setData((prev) =>
      prev.map((r) => (r._rowKey === rowKey ? { ...r, cancel_status: value } : r))
    );
    // changing a row ticks it, so it is included in Save
    setSelectedKeys((prev) => new Set(prev).add(rowKey));
  }, []);

  const total = useMemo(
    () => data.reduce((sum, r) => sum + (Number(r.recover_mth_amt) || 0), 0),
    [data]
  );

  const selectedList = useMemo(
    () => data.filter((r) => selectedKeys.has(r._rowKey)),
    [data, selectedKeys]
  );
  const allSelected = data.length > 0 && selectedKeys.size === data.length;
  const someSelected = selectedKeys.size > 0 && !allSelected;

  const toggleRow = (key: string) =>
    setSelectedKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  const toggleAll = () =>
    setSelectedKeys(allSelected ? new Set() : new Set(data.map((r) => r._rowKey)));

  const handleSave = async () => {
    if (selectedList.length === 0) return;
    setError("");
    setSuccess("");
    setSaving(true);
    try {
      await saveConsolidation({
        companyCode,
        divCode: mDivCode,
        rows: selectedList,
        loginId,
      });
      setSuccess(`${selectedList.length} record(s) updated.`);
      setSelectedKeys(new Set());
    } catch (e) {
      setError((e as Error).message || "Failed to save.");
    } finally {
      setSaving(false);
    }
  };

  if (!open) return null;

  const th =
    "sticky top-0 z-10 whitespace-nowrap border-b border-[#E3E6EB] bg-[#F9FAFB] px-3 py-2 text-left text-[11.5px] font-semibold uppercase tracking-wide text-[#475467]";
  const td = "whitespace-nowrap border-b border-[#EDEFF2] px-3 py-1.5 text-[13px] text-[#101828]";

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#101828]/50 p-4 backdrop-blur-[1px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label="Populate Addition / Deductions"
    >
      <div className="flex max-h-[90vh] w-full max-w-[1100px] flex-col overflow-hidden rounded-xl border border-[#E3E6EB] bg-white shadow-[0_20px_40px_rgba(16,24,40,0.25)]">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#EDEFF2] px-5 py-3.5">
          <div className="flex items-center gap-3">
            <span className="grid h-9 w-9 place-items-center rounded-lg bg-[#EEF0FF] text-[#4338CA]">
              <Layers className="h-[18px] w-[18px]" />
            </span>
            <div>
              <h2 className="text-[19px] font-semibold tracking-tight text-[#101828]">
                Populate Addition / Deductions
              </h2>
              <p className="text-[14px] text-[#667085]">
                Select division, employees and transaction type, populate, tick the rows and save.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1.5 text-[#667085] transition-colors hover:bg-[#F2F4F7]"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Filters */}
        <div className="border-b border-[#EDEFF2] bg-[#F7F8FA] px-5 py-4">
          <div className="grid grid-cols-1 items-end gap-4 md:grid-cols-2 xl:grid-cols-4">
            <label className={LABEL_CLS}>
              <span>
                Division <span className="text-[#DC2626]">*</span>
              </span>
              <DynamicDropDown
                type="division"
                value={mDivCode}
                displayName={mDivName}
                onChange={(value: string, row: LookupRow | null) => {
                  setMDivCode(value);
                  setMDivName(pickStr(row, "div_name") || pickStr(row, "name"));
                  // employees depend on division
                  setMEmpCodes([]);
                  setData([]);
                  setPopulated(false);
                }}
                code1={companyCode}
                required
              />
            </label>

            {/* div (not label) so the click is not forwarded to the trigger twice */}
            <div className={LABEL_CLS}>
              <span className="flex items-center gap-1.5">
                <Users className="h-3.5 w-3.5 text-[#98A2B3]" />
                Employee <span className="text-[#DC2626]">*</span>
              </span>
              <MultiSelectField
                label=""
                compact
                toggleAllItems
                showCheckboxes
                options={empOptions}
                value={mEmpCodes}
                loading={empQuery.isFetching}
                disabled={!mDivCode}
                placeholder="Select employees…"
                codeColumnLabel="Code"
                labelColumnLabel="Name"
                onChange={(v: string[]) => {
                  setMEmpCodes(v);
                  setData([]);
                  setPopulated(false);
                  setSuccess("");
                }}
              />
            </div>

            <label className={LABEL_CLS}>
              <span>
                Type of Transaction <span className="text-[#DC2626]">*</span>
              </span>
              <select
                className="h-8 w-full rounded-md border border-[#E3E6EB] bg-white px-2 text-[13px] text-[#101828] outline-none transition-colors focus:border-[#4F46E5] focus:ring-2 focus:ring-[#4F46E5]/15"
                value={txnType}
                onChange={(e) => {
                  setTxnType(e.target.value as TxnType);
                  setData([]);
                  setPopulated(false);
                }}
              >
                <option value="ALL">All</option>
                <option value="E">Earning</option>
                <option value="D">Deduction</option>
              </select>
            </label>

            <div className="flex justify-end">
              <Button
                type="button"
                size="sm"
                className="bg-[#4F46E5] text-white hover:bg-[#4338CA]"
                disabled={loading || !mDivCode || mEmpCodes.length === 0}
                onClick={handlePopulate}
              >
                {loading ? (
                  <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                ) : (
                  <Download className="mr-1.5 h-4 w-4" />
                )}
                Populate
              </Button>
            </div>
          </div>

          {success && (
            <div className="mt-3 flex items-center gap-1.5 rounded-md bg-[#ECFDF3] px-2.5 py-1.5 text-[12px] text-[#067647]">
              <CheckCircle2 className="h-3.5 w-3.5" />
              {success}
            </div>
          )}

          {error && (
            <div className="mt-3 flex items-center gap-1.5 rounded-md bg-[#FEF3F2] px-2.5 py-1.5 text-[12px] text-[#B42318]">
              <AlertCircle className="h-3.5 w-3.5" />
              {error}
            </div>
          )}
        </div>

        {/* Grid */}
        <div className="max-h-[48vh] min-h-[220px] overflow-auto">
          <table className="w-full border-collapse">
            <thead>
              <tr>
                <th className={`${th} w-10`}>
                  <input
                    type="checkbox"
                    className="accent-[#4F46E5]"
                    aria-label="Select all rows"
                    disabled={data.length === 0}
                    checked={allSelected}
                    ref={(el) => {
                      if (el) el.indeterminate = someSelected;
                    }}
                    onChange={toggleAll}
                  />
                </th>
                <th className={th}>Doc No</th>
                <th className={th}>Doc Date</th>
                <th className={th}>Employee Code</th>
                <th className={th}>Employee Name</th>
                <th className={th}>Pay Component</th>
                <th className={th}>Type</th>
                <th className={`${th} text-right`}>Recover Month Amt</th>
                <th className={th}>Cancel Status</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={9} className="py-16 text-center text-[13px] text-[#667085]">
                    <span className="inline-flex items-center gap-2">
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Loading…
                    </span>
                  </td>
                </tr>
              ) : data.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-16 text-center text-[13px] text-[#667085]">
                    {populated
                      ? "No records found for the selected criteria."
                      : "Select Division, Employees and Type, then click Populate."}
                  </td>
                </tr>
              ) : (
                data.map((r) => {
                  const isEarning = String(r.pay_comp_earn_ded).toUpperCase() === "E";
                  return (
                    <tr
                      key={r._rowKey}
                      className={
                        selectedKeys.has(r._rowKey) ? "bg-[#F5F6FF]" : "hover:bg-[#F9FAFB]"
                      }
                    >
                      <td className={td}>
                        <input
                          type="checkbox"
                          className="accent-[#4F46E5]"
                          aria-label="Select row"
                          checked={selectedKeys.has(r._rowKey)}
                          onChange={() => toggleRow(r._rowKey)}
                        />
                      </td>
                      <td className={td}>{r.doc_no ?? ""}</td>
                      <td className={td}>{formatDateDMY(r.doc_date)}</td>
                      <td className={td}>{r.employee_code}</td>
                      <td className={td}>{r.employee_name}</td>
                      <td className={td}>{r.pay_comp_desc ?? ""}</td>
                      <td className={td}>
                        <span
                          className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-medium ${
                            isEarning
                              ? "bg-[#ECFDF3] text-[#067647]"
                              : "bg-[#FFFAEB] text-[#B54708]"
                          }`}
                        >
                          {isEarning ? "Addition" : "Deduction"}
                        </span>
                      </td>
                      <td className={`${td} text-right tabular-nums`}>
                        {fmtAmount(r.recover_mth_amt)}
                      </td>
                      <td className={td}>
                        <select
                          className={`${SELECT_CLS} w-20`}
                          value={r.cancel_status}
                          onChange={(e) =>
                            updateCancelStatus(r._rowKey, e.target.value as "Y" | "N")
                          }
                        >
                          <option value="N">No</option>
                          <option value="Y">Yes</option>
                        </select>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Summary */}
        <div className="flex items-center justify-between border-t border-[#EDEFF2] bg-[#F9FAFB] px-5 py-2.5 text-[13px] text-[#667085]">
          <span>
            Record Count:{" "}
            <strong className="font-semibold text-[#101828]">{data.length}</strong>
            <span className="mx-2 text-[#D0D5DD]">|</span>
            Selected:{" "}
            <strong className="font-semibold text-[#101828]">{selectedKeys.size}</strong>
          </span>
          <span>
            Total:{" "}
            <strong className="font-semibold tabular-nums text-[#101828]">
              {fmtAmount(total)}
            </strong>
          </span>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2 border-t border-[#EDEFF2] px-5 py-3">
          <Button type="button" size="sm" variant="outline" onClick={onClose} disabled={saving}>
            Close
          </Button>
          <Button
            type="button"
            size="sm"
            className="bg-[#101828] text-white hover:bg-[#1D2939]"
            disabled={saving || selectedKeys.size === 0}
            title={
              selectedKeys.size === 0
                ? "Tick at least one row to enable Save"
                : `Save ${selectedKeys.size} selected record(s)`
            }
            onClick={handleSave}
          >
            {saving ? (
              <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
            ) : (
              <Save className="mr-1.5 h-4 w-4" />
            )}
            Save{selectedKeys.size > 0 ? ` (${selectedKeys.size})` : ""}
          </Button>
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Page                                                                       */
/* -------------------------------------------------------------------------- */

export default function PayrollProcessingPage() {
  const { user } = useAuth();

  const companyCode = user?.company_code ?? "";
  const loginid = user?.loginid ?? "";

  // Filters
  const [divCode, setDivCode] = useState("");
  const [divName, setDivName] = useState("");
  const [deptCode, setDeptCode] = useState("");
  const [deptName, setDeptName] = useState("");
  const [sectionCode, setSectionCode] = useState("");
  const [sectionName, setSectionName] = useState("");
  const [empId, setEmpId] = useState("");
  const [empName, setEmpName] = useState("");
  const [empRow, setEmpRow] = useState<LookupRow | null>(null);
  const [payDate, setPayDate] = useState(todayISO());

  // Table state
  const [rows, setRows] = useState<PayrollEmployeeRow[]>([]);
  const [selectedRows, setSelectedRows] = useState<PayrollEmployeeRow[]>([]);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [processing, setProcessing] = useState(false);

  // UI
  const [addDedOpen, setAddDedOpen] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);
  const closeNotice = useCallback(() => setNotice(null), []);

  const filtersReady = Boolean(companyCode && payDate);
  const hasHeaderEmployee = Boolean(empId && empRow);

  /* ── Auto-load when filters change ─────────────────────────────────────── */
  const loadQuery = useQuery({
    queryKey: [
      "payrollProcessing",
      companyCode,
      divCode || "",
      deptCode || "",
      sectionCode || "",
      payDate,
    ],
    queryFn: () =>
      fetchPayrollProcessingData({
        loginId: loginid,
        companyCode,
        divCode: divCode || "",
        deptCode: deptCode || "",
        sectionCode: sectionCode || "",
        payDate,
      }),
    enabled: filtersReady,
    staleTime: 0,
  });

  // Sync query result → local editable rows (and optional emp filter)
  useEffect(() => {
    if (!loadQuery.data) return;

    let list: PayrollEmployeeRow[] = loadQuery.data.map((r, i) => ({
      ...r,
      rpt_name: nameOf(r as unknown as LookupRow),
      emp_name: nameOf(r as unknown as LookupRow),
      select_emp: r.select_emp ?? 0,
      processed: r.processed ?? 0,
      _rowKey: `db-${r.employee_id ?? i}-${i}`,
      _isNew: false,
    }));

    if (empId) {
      const ids = employeeIdCandidates(empRow, empId);
      let matched = list.filter(
        (r) => ids.includes(norm(r.employee_id)) || ids.includes(norm(r.employee_code))
      );
      // fallback: the lookup value may not be an id/code, so try the name
      if (matched.length === 0 && empName) {
        matched = list.filter((r) => norm(r.rpt_name) === norm(empName));
      }
      list = matched;
    }

    setRows(list);
    setHasLoaded(true);
  }, [loadQuery.data, empId, empRow, empName]);

  /* ── Process Payroll (runs directly) ───────────────────────────────────── */
  const handleProcessPayroll = useCallback(async () => {
    if (!divCode) {
      setNotice({ type: "error", message: "Division is required." });
      return;
    }
    if (selectedRows.length === 0) return;

    setProcessing(true);
    try {
      // await deleteAccrualTempData(companyCode, divCode, loginid);

      const checkRows = (await getDynamicLookup({
        parameter: "PAYROLL_Process",
        code1: companyCode,
      })) as unknown as LookupRow[] | undefined;

      const checkValue = Number(pickRaw(checkRows?.[0], "check_value") ?? 0);

      if (checkValue !== 0) {
        setNotice({
          type: "error",
          message: "Memo mismatch found. Please resolve before processing payroll.",
        });
        return;
      }

      // 1. Extract employee IDs and join them into a comma-separated string
      const employeeIdsStr = selectedRows
        .map((row) => row.employee_id)
        .filter(Boolean)
        .join(",");

      // 2. Sync employee pay components (company code + comma-separated employee IDs)
      await syncEmpComponents(companyCode, employeeIdsStr, loginid);

      // 3. Call the bulk process procedure
      // await processBulkSalary(companyCode, employeeIdsStr, divCode, loginid);

      // 4. Adjust Pay COLA for the company
      // await adjustPayColaForCompany(companyCode, loginid);

      // 5. Update local state
      setRows((prev) =>
        prev.map((r) =>
          selectedRows.some(
            (s) =>
              (s._rowKey && s._rowKey === r._rowKey) ||
              (s.employee_id && s.employee_id === r.employee_id)
          )
            ? { ...r, processed: 1, select_emp: 1 }
            : r
        )
      );

      setNotice({
        type: "success",
        message: `${selectedRows.length} employee(s) marked for process.`,
      });
    } catch (err) {
      setNotice({
        type: "error",
        message: (err as Error).message || "Failed to process payroll.",
      });
    } finally {
      setProcessing(false);
    }
  }, [divCode, companyCode, loginid, selectedRows]);

  /* ── Cascade handlers ──────────────────────────────────────────────────── */
  const onDivChange = (value: string, row: LookupRow | null) => {
    setDivCode(value);
    setDivName(pickStr(row, "div_name") || pickStr(row, "name"));
    setDeptCode("");
    setDeptName("");
    setSectionCode("");
    setSectionName("");
    setEmpId("");
    setEmpName("");
    setEmpRow(null);
  };

  const onDeptChange = (value: string, row: LookupRow | null) => {
    setDeptCode(value);
    setDeptName(pickStr(row, "dept_name") || pickStr(row, "name"));
    setSectionCode("");
    setSectionName("");
    setEmpId("");
    setEmpName("");
    setEmpRow(null);
  };

  const onSectionChange = (value: string, row: LookupRow | null) => {
    setSectionCode(value);
    setSectionName(pickStr(row, "section_name") || pickStr(row, "name"));

    const rowDiv = pickStr(row, "div_code");
    if (rowDiv) {
      setDivCode(rowDiv);
      setDivName(pickStr(row, "div_name") || rowDiv);
    }
    const rowDept = pickStr(row, "dept_code");
    if (rowDept) {
      setDeptCode(rowDept);
      setDeptName(pickStr(row, "dept_name") || rowDept);
    }

    setEmpId("");
    setEmpName("");
    setEmpRow(null);
  };

  const onEmpChange = (value: string, row: LookupRow | null) => {
    setEmpId(value);
    setEmpName(pickStr(row, "emp_name") || pickStr(row, "rpt_name") || pickStr(row, "name"));
    setEmpRow(row ?? null);

    const rowDiv = pickStr(row, "div_code");
    if (rowDiv) {
      setDivCode(rowDiv);
      setDivName(pickStr(row, "div_name"));
    }
    const rowDept = pickStr(row, "dept_code");
    if (rowDept) {
      setDeptCode(rowDept);
      setDeptName(pickStr(row, "dept_name"));
    }
    const rowSection = pickStr(row, "section_code");
    if (rowSection) {
      setSectionCode(rowSection);
      setSectionName(pickStr(row, "section_name"));
    }
  };

  const clearHeaderEmployee = useCallback(() => {
    setEmpId("");
    setEmpName("");
    setEmpRow(null);
  }, []);

  const resetFilters = useCallback(() => {
    setDivCode("");
    setDivName("");
    setDeptCode("");
    setDeptName("");
    setSectionCode("");
    setSectionName("");
    clearHeaderEmployee();
    setPayDate(todayISO());
  }, [clearHeaderEmployee]);

  const filtersDirty = Boolean(divCode || deptCode || sectionCode || empId || payDate !== todayISO());

  /* ── Inline updates ────────────────────────────────────────────────────── */
  const updateRow = useCallback((rowKey: string, patch: Partial<PayrollEmployeeRow>) => {
    setRows((prev) => prev.map((r) => (r._rowKey === rowKey ? { ...r, ...patch } : r)));
  }, []);

  const updateNewRowEmployee = useCallback((rowKey: string, emp: LookupRow) => {
    const s = (key: string) => pickStr(emp, key) || null;
    setRows((prev) =>
      prev.map((r) =>
        r._rowKey === rowKey
          ? {
              ...r,
              employee_id: pickStr(emp, "employee_id") || pickStr(emp, "value"),
              employee_code: pickStr(emp, "employee_code"),
              rpt_name: pickStr(emp, "rpt_name") || pickStr(emp, "emp_name"),
              grade_name: s("grade_name"),
              grade_code: s("grade_code"),
              desg_name: s("desg_name"),
              desg_code: s("desg_code"),
              div_code: s("div_code") ?? r.div_code,
              div_name: s("div_name") ?? r.div_name,
              dept_code: s("dept_code") ?? r.dept_code,
              dept_name: s("dept_name") ?? r.dept_name,
              section_code: s("section_code") ?? r.section_code,
              section_name: s("section_name") ?? r.section_name,
              company_code: pickStr(emp, "company_code") || r.company_code,
              join_date: (pickRaw(emp, "join_date") as string | Date | null) ?? null,
              emp_status: s("emp_status"),
              include_in_payroll: pickStr(emp, "include_in_payroll") || "Y",
              gender: s("gender"),
              nationality: s("nationality"),
              mobile_no: s("mobile_no"),
            }
          : r
      )
    );
  }, []);

  /* ── Columns (editable) ────────────────────────────────────────────────── */
  const columns = useMemo<ColumnDef<PayrollEmployeeRow, unknown>[]>(
    () => [
      {
        id: "select",
        header: ({ table }) => (
          <input
            type="checkbox"
            className="accent-[#4F46E5]"
            checked={table.getIsAllPageRowsSelected()}
            onChange={table.getToggleAllPageRowsSelectedHandler()}
            aria-label="Select all"
          />
        ),
        cell: ({ row }) => (
          <input
            type="checkbox"
            className="accent-[#4F46E5]"
            checked={row.getIsSelected()}
            onChange={row.getToggleSelectedHandler()}
            aria-label="Select row"
            onClick={(e) => e.stopPropagation()}
          />
        ),
        size: 40,
        enableSorting: false,
        enableColumnFilter: false,
      },
      {
        accessorKey: "employee_code",
        header: "Employee Code",
        cell: ({ row }) => {
          const r = row.original;

          if (r._isNew && r._employeeLocked) {
            return (
              <div className="flex min-w-[180px] items-center gap-1.5 text-[13px] text-[#101828]">
                <Lock className="h-3 w-3 shrink-0 text-[#98A2B3]" />
                <span className="truncate">{r.employee_code || r.rpt_name || "—"}</span>
              </div>
            );
          }

          if (r._isNew) {
            return (
              <div className="min-w-[180px]" onClick={(e) => e.stopPropagation()}>
                <DynamicDropDown
                  type="employee"
                  value={String(r.employee_id ?? "")}
                  displayName={r.rpt_name || r.employee_code || ""}
                  code1={divCode || ""}
                  code2={deptCode || ""}
                  code3={sectionCode || ""}
                  code4={companyCode}
                  onChange={(_val: string, emp: LookupRow | null) => {
                    if (emp) updateNewRowEmployee(r._rowKey!, emp);
                  }}
                  label=""
                />
              </div>
            );
          }
          return <span className="font-medium text-[#101828]">{r.employee_code ?? ""}</span>;
        },
        size: 160,
      },
      {
        accessorKey: "rpt_name",
        header: "Employee Name",
        cell: ({ row }) => row.original.rpt_name ?? "",
        size: 180,
      },
      {
        accessorKey: "grade_name",
        header: "Grade",
        cell: ({ row }) => row.original.grade_name ?? "",
        size: 100,
      },
      {
        accessorKey: "desg_name",
        header: "Designation",
        cell: ({ row }) => row.original.desg_name ?? "",
        size: 130,
      },
      {
        accessorKey: "div_name",
        header: "Division",
        cell: ({ row }) => row.original.div_name ?? "",
        size: 110,
      },
      {
        accessorKey: "dept_name",
        header: "Department",
        cell: ({ row }) => row.original.dept_name ?? "",
        size: 110,
      },
      {
        accessorKey: "section_name",
        header: "Section",
        cell: ({ row }) => row.original.section_name ?? "",
        size: 110,
      },
      {
        accessorKey: "join_date",
        header: "Join Date",
        cell: ({ row }) => formatDateDMY(row.original.join_date),
        size: 100,
      },
      {
        accessorKey: "include_in_payroll",
        header: "In Payroll",
        cell: ({ row }) => {
          const r = row.original;
          return (
            <select
              className={SELECT_CLS}
              value={r.include_in_payroll ?? "Y"}
              onClick={(e) => e.stopPropagation()}
              onChange={(e) => updateRow(r._rowKey!, { include_in_payroll: e.target.value })}
            >
              <option value="Y">Y</option>
              <option value="N">N</option>
            </select>
          );
        },
        size: 90,
      },
      {
        accessorKey: "sal_processed",
        header: "Sal Processed",
        cell: ({ row }) => {
          const n = Number(row.original.sal_processed ?? 0);
          return (
            <span
              className={`inline-flex min-w-[28px] justify-center rounded-full px-2 py-0.5 text-[11px] font-medium tabular-nums ${
                n > 0 ? "bg-[#ECFDF3] text-[#067647]" : "bg-[#F2F4F7] text-[#667085]"
              }`}
            >
              {String(row.original.sal_processed ?? 0)}
            </span>
          );
        },
        size: 90,
      },
      {
        accessorKey: "adv_paid",
        header: "Adv Paid",
        cell: ({ row }) => {
          const r = row.original;
          return (
            <select
              className={SELECT_CLS}
              value={String(r.adv_paid ?? "N")}
              onClick={(e) => e.stopPropagation()}
              onChange={(e) => updateRow(r._rowKey!, { adv_paid: e.target.value })}
            >
              <option value="N">N</option>
              <option value="Y">Y</option>
            </select>
          );
        },
        size: 80,
      },
      {
        accessorKey: "processed",
        header: "Processed",
        cell: ({ row }) => {
          const r = row.original;
          const checked = Boolean(Number(r.processed));
          return (
            <label
              className="inline-flex cursor-pointer items-center gap-1.5"
              onClick={(e) => e.stopPropagation()}
            >
              <input
                type="checkbox"
                className="accent-[#4F46E5]"
                checked={checked}
                onChange={(e) =>
                  updateRow(r._rowKey!, {
                    processed: e.target.checked ? 1 : 0,
                    select_emp: e.target.checked ? 1 : 0,
                  })
                }
              />
              <span
                className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                  checked ? "bg-[#ECFDF3] text-[#067647]" : "bg-[#F2F4F7] text-[#667085]"
                }`}
              >
                {checked ? "Done" : "Pending"}
              </span>
            </label>
          );
        },
        size: 110,
      },
    ],
    [companyCode, divCode, deptCode, sectionCode, updateNewRowEmployee, updateRow]
  );

  const loading = loadQuery.isFetching;
  const employeeCount = rows.length;
  const processedCount = useMemo(
    () => rows.filter((r) => Boolean(Number(r.processed))).length,
    [rows]
  );
  const pendingCount = employeeCount - processedCount;

  const lastRefreshed = loadQuery.dataUpdatedAt
    ? new Date(loadQuery.dataUpdatedAt).toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      })
    : "";

  return (
    <div className="flex min-h-full flex-col gap-4 bg-[#F7F8FA] p-4">
      <Toast notice={notice} onClose={closeNotice} />

      {/* Page header (standard) */}
      <div className="overflow-hidden rounded-xl border border-[#E3E6EB] bg-white shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
        <div className="h-1 w-full bg-gradient-to-r from-[#0B3B8C] via-[#1D6FD8] to-[#38BDF8]" />
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5">
          <div className="flex items-center gap-3">
            <span className="grid h-8 w-8 place-items-center rounded-lg border border-[#C7D7FE] bg-[#EEF4FF] text-[#0B3B8C]">
              <Wallet className="h-[18px] w-[18px]" />
            </span>
            <h1 className="text-[18px] font-semibold tracking-tight text-[#101828]">
              Payroll Processing
            </h1>
            <span
              className={`rounded border px-2 py-0.5 text-[11px] font-medium ${
                divCode
                  ? "border-[#ABEFC6] bg-[#ECFDF3] text-[#067647]"
                  : "border-[#FEDF89] bg-[#FFFAEB] text-[#B54708]"
              }`}
            >
              {divCode ? "Employee Selected" : "Select Employee"}
            </span>
          </div>

          {lastRefreshed && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E3E6EB] bg-white px-2.5 py-1 text-[12px] text-[#667085]">
              <Clock className="h-3.5 w-3.5 text-[#98A2B3]" />
              Updated {lastRefreshed}
            </span>
          )}
          {/* <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={!filtersReady || loading}
            onClick={() => void loadQuery.refetch()}
          >
            <RefreshCw className={`mr-1.5 h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </Button> */}
        </div>
      </div>

      {/* Filters */}
      <div className="overflow-hidden rounded-xl border border-[#E3E6EB] bg-white shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
        <div className="flex items-center justify-between border-b border-[#EDEFF2] bg-[#F9FAFB] px-3 py-2">
          <div className="flex items-center gap-2.5">
            <span className="grid h-8 w-8 place-items-center rounded-lg bg-[#0B3B8C] text-white">
              <SlidersHorizontal className="h-4 w-4" />
            </span>
            <h2 className="text-[13px] font-semibold tracking-tight text-[#101828]">Filters</h2>
          </div>
          {filtersDirty && (
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex items-center gap-1 text-[12px] font-medium text-[#4F46E5] transition-colors hover:text-[#4338CA]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 gap-x-4 gap-y-3 p-3 md:grid-cols-2 xl:grid-cols-5">
          <label className={FIELD_LABEL_CLS}>
            <span>
              Division <span className="text-[#DC2626]">*</span>
            </span>
            <DynamicDropDown
              type="division"
              value={divCode}
              displayName={divName}
              onChange={onDivChange}
              code1={companyCode}
              required
            />
          </label>

          <label className={FIELD_LABEL_CLS}>
            <span>
              Department <span className="text-[#DC2626]">*</span>
            </span>
            <DynamicDropDown
              type="departmentBasedOnDivision"
              value={deptCode}
              displayName={deptName}
              onChange={onDeptChange}
              code1={companyCode}
              code2={divCode || ""}
              required
            />
          </label>

          <label className={FIELD_LABEL_CLS}>
            <span>
              Section <span className="text-[#DC2626]">*</span>
            </span>
            <DynamicDropDown
              type="section"
              value={sectionCode}
              displayName={sectionName}
              onChange={onSectionChange}
              code1={divCode || ""}
              code2={deptCode || ""}
              code3={companyCode}
              required
            />
          </label>

          <label className={FIELD_LABEL_CLS}>
            <span>Emp Code</span>
            <div className="flex items-center gap-1.5">
              <div className="flex-1">
                <DynamicDropDown
                  type="employee"
                  value={empId}
                  displayName={empName}
                  onChange={onEmpChange}
                  code1={divCode || ""}
                  code2={deptCode || ""}
                  code3={sectionCode || ""}
                  code4={companyCode}
                />
              </div>
              {hasHeaderEmployee && (
                <button
                  type="button"
                  onClick={clearHeaderEmployee}
                  className="h-[38px] shrink-0 rounded-md border border-[#E3E6EB] px-2 text-[11px] font-medium text-[#667085] transition-colors hover:bg-[#F2F4F7]"
                  title="Clear selected employee"
                >
                  Clear
                </button>
              )}
            </div>
          </label>

          <label className={FIELD_LABEL_CLS}>
            <span>
              Payroll Date <span className="text-[#DC2626]">*</span>
            </span>
            <Input
              type="date"
              className="h-[38px] rounded-md border-[#E3E6EB] bg-white text-[13px] focus-visible:ring-[#4F46E5]/15"
              value={payDate}
              onChange={(e) => setPayDate(e.target.value)}
            />
          </label>
        </div>

        {hasHeaderEmployee && (
          <div className="mx-3 mb-3 flex items-center gap-1.5 rounded-md bg-[#EEF0FF] px-2.5 py-1.5 text-[12px] text-[#4338CA]">
            <Lock className="h-3 w-3" />
            New rows will use <strong className="font-semibold">{empName}</strong>{" "}
            automatically — no need to select an employee per row.
          </div>
        )}
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <StatCard label="Employees" value={employeeCount} icon={Users} tone="indigo" />
        <StatCard label="Selected" value={selectedRows.length} icon={BadgeCheck} tone="slate" />
        <StatCard label="Processed" value={processedCount} icon={CheckCircle2} tone="emerald" />
        <StatCard label="Pending" value={pendingCount} icon={Clock} tone="amber" />
      </div>

      {/* Table card with action bar */}
      <div className="overflow-hidden rounded-xl border border-[#E3E6EB] bg-white shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EDEFF2] bg-[#F9FAFB] px-4 py-2.5">
          <div className="flex items-center gap-2 text-[13px] text-[#667085]">
            {loading ? (
              <span className="inline-flex items-center gap-1.5">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Loading employees…
              </span>
            ) : selectedRows.length > 0 ? (
              <span>
                <strong className="font-semibold text-[#101828]">{selectedRows.length}</strong>{" "}
                employee(s) selected
              </span>
            ) : (
              <span>Tick employees in the grid to process payroll.</span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={loading || processing || !companyCode}
              onClick={() => setAddDedOpen(true)}
            >
              <Layers className="mr-1.5 h-4 w-4" />
              Consolidate
            </Button>

            <Button
              type="button"
              size="sm"
              className="bg-[#0B3B8C] text-white hover:bg-[#09306F]"
              disabled={!hasLoaded || loading || processing || selectedRows.length === 0}
              onClick={() => void handleProcessPayroll()}
            >
              {processing ? (
                <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
              ) : (
                <Play className="mr-1.5 h-4 w-4" />
              )}
              {processing
                ? "Processing…"
                : `Process Payroll${selectedRows.length > 0 ? ` (${selectedRows.length})` : ""}`}
            </Button>
          </div>
        </div>

        <DataTable
          columns={columns}
          data={rows}
          loading={loadQuery.isFetching}
          loaderType="circle"
          density="compact"
          height={460}
          stickyFirstColumn
          stickyLastColumn={false}
          enablePagination
          pageSize={100}
          enableExport
          exportFilename="payroll-processing"
          getRowId={(row, index) => row._rowKey ?? String(row.employee_id ?? index)}
          onRowSelectionChange={setSelectedRows}
          emptyText={
            hasLoaded
              ? "No employees found for the selected criteria."
              : "Select Division / Department / Section and Payroll Date to load employees."
          }
          searchPlaceholder="Search employees…"
        />
      </div>

      {/* Populate Addition / Deductions modal */}
      <PopulateAddDedModal
        open={addDedOpen}
        companyCode={companyCode}
        loginId={loginid}
        initialDivCode={selectedRows[0]?.div_code || divCode}
        initialDivName={selectedRows[0]?.div_name || divName}
        initialEmployees={
          selectedRows.length > 0
            ? selectedRows.map((r) => ({ employee_code: r.employee_code, rpt_name: r.rpt_name }))
            : pickStr(empRow, "employee_code")
            ? [{ employee_code: pickStr(empRow, "employee_code"), rpt_name: empName }]
            : []
        }
        onClose={() => setAddDedOpen(false)}
      />
    </div>
  );
}