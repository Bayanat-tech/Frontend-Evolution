/* =====================================================================================
 *  HR Request Flow  (formerly "Leave Request Flow")
 *
 *  Single-file version. Sections, in order:
 *    1. Imports
 *    2. Types & constants (flow config, tabs, form types)
 *    3. Shared helpers (API error, dates, row access, SQL, etc.)
 *    4. API functions (bucket list, log, save)
 *    5. Small UI components (Field, LookupWrap, SummaryCard)
 *    6. Attachments (HrLeaveAttachmentPanel)
 *    7. Leave Log (LeaveLogPanel, LeaveLogPage)
 *    8. Leave Request dialog / editor page (LeaveRequestDialog)
 *    9. Main page (HrRequestFlowPage)
 *
 *  Keep this file in the same folder as the old files so the relative imports still work.
 * ===================================================================================== */

/* ------------------------------------------------------------------ */
/*  1. Imports                                                         */
/* ------------------------------------------------------------------ */
import type { ColumnDef } from "@tanstack/react-table";
import {
  ArrowLeft,
  Download,
  Eye,
  FileText,
  History,
  Loader2,
  Paperclip,
  Pencil,
  Plus,
  Printer,
  Save,
  Send,
  ShieldCheck,
  Trash2,
  Undo2,
  UploadCloud,
  UserRound,
  X,
} from "lucide-react";
import type { ChangeEvent, ReactNode } from "react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import {
  deleteHrEmployeeFile,
  executeHrRawSql,
  renameHrEmployeeFile,
  saveHrLeaveFiles,
  uploadHrEmployeeAttachment,
  validateHrLeave,
  type HrEmployee,
  type HrLeaveEntitlement,
  getleavedaycount,
  getRequestFlowUsers,
  getHrWorkflowIdentity,
  getHrWorkflowRequest,
  getHrEmployeeFiles,
} from "../../api/hr";
import { api } from "../../api/client";
import { DynamicQueryParams, getDynamicLookupaccount, type LookupRow } from "../../api/lookups";
import { AutoDismissAlert } from "../../components/ui/AutoDismissAlert";
import { BiscDatePicker } from "../../components/ui/BiscDatePicker"; // adjust path if BiscDatePicker lives elsewhere
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { DataTable } from "../../components/ui/DataTable";
import { Dialog } from "../../components/ui/Dialog";
import { Input } from "../../components/ui/Input";
import { LmsDialog } from "../../components/ui/LmsDialog";
import { LookupField } from "../../components/ui/LookupField"; // adjust path if LookupField lives elsewhere
import NoticeToast, { type ToastNotice } from "../../components/ui/NoticeToast";
import { toApiDateInput, toBackendDate, toIsoDate } from "../../hooks/apiDate";
import { useAuth } from "../../state/AuthContext";

/* ------------------------------------------------------------------ */
/*  2. Types & constants                                               */
/* ------------------------------------------------------------------ */

// ---- Flow keys ----
export type LeaveFlowKey = "request" | "inProgress" | "closed" | "sentBack" | "cancelled" | "rejected";

// ---- Shared row types ----
export type LeaveFlowRow = Record<string, unknown>;
type Row = Record<string, unknown>;
type LogRow = Record<string, unknown>;

// ---- Workspace (list page) ----
export type LeaveTabKey = LeaveFlowKey | "all";

type TabDefinition = {
  key: LeaveTabKey;
  label: string;
};

const ALL_FLOW_KEYS: LeaveFlowKey[] = ["request", "inProgress", "closed", "sentBack", "cancelled", "rejected"];

const statusTabs: TabDefinition[] = [
  { key: "request", label: "Pending" },
  { key: "inProgress", label: "In Progress" },
  { key: "closed", label: "Closed" },
  { key: "sentBack", label: "Sent Back" },
  { key: "cancelled", label: "Cancelled" },
  { key: "rejected", label: "Rejected" },
  { key: "all", label: "All" },
];

// Procedure parameter for each tab (PROC_BUILD_DYNAMIC_SQL_GET_HR_REQUEST_FLOW)
const tabEndpoints: Record<LeaveFlowKey, string> = {
  request: "HR_REQUEST_LEAVE_FLOW_PENDING",
  inProgress: "HR_REQUEST_LEAVE_FLOW_INPROGRESS",
  closed: "HR_REQUEST_LEAVE_FLOW_CLOSED",
  sentBack: "HR_REQUEST_LEAVE_FLOW_SENTBACK",
  cancelled: "HR_REQUEST_LEAVE_FLOW_CANCELLED",
  rejected: "HR_REQUEST_LEAVE_FLOW_REJECTED",
};

// ---- Log ----
// Last action that is left out of the timeline (sent as code2 to the procedure).
const EXCLUDED_ACTION = "SUBMITTED";

// ---- Dialog / editor ----
const LEAVE_TYPES_SKIP_VALIDATION = new Set(["SL"]);

type SaveAction = "SAVEASDRAFT" | "SUBMITTED" | "CANCEL" | "REJECTED" | "SENTBACK";

type LeaveRequestDialogProps = {
  open: boolean;
  initialRow?: Record<string, unknown> | null;
  readOnly?: boolean;
  /** When true, renders as a full page section (like WMS master editor) instead of a modal. */
  inline?: boolean;
  onClose: () => void;
  onSaved: () => void;
};

type LeaveForm = {
  requestDate: string;
  employeeCode: string;
  employeeName: string;
  leaveType: string;
  leaveTypeDesc: string;
  leaveStartDate: string;
  leaveEndDate: string;
  leaveDays: string;
  remarks: string;
  halfDay: "N" | "Y";
  leaveAllowance: "N" | "Y" | "";
  advancePayment: "N" | "Y" | "";
  causeType: string;
  airTicket: "N" | "Y" | "";
  airRoute: string;
  travelDate: string;
  travelEndDate: string;
  replacementName: string;
  contactDuringLeave: string;
  supervisor: string;
  deptHead: string;
  hod: string;
  resumework: string;
  dutyresumedate: string;
  actualresumedate: string;
};

type LeaveValidationResult = {
  success?: boolean;
  isValid: boolean;
  availableBalance: number | null;
  message: string;
};

const initialForm: LeaveForm = {
  requestDate: today(),
  employeeCode: "",
  employeeName: "",
  leaveType: "",
  leaveTypeDesc: "",
  leaveStartDate: "",
  leaveEndDate: "",
  leaveDays: "",
  remarks: "",
  halfDay: "N",
  leaveAllowance: "",
  advancePayment: "",
  causeType: "",
  airTicket: "",
  airRoute: "",
  travelDate: "",
  travelEndDate: "",
  replacementName: "",
  contactDuringLeave: "",
  supervisor: "",
  deptHead: "",
  hod: "",
  resumework: "",
  dutyresumedate: "",
  actualresumedate: "",
};

// Lookup helpers
const YES_NO_ROWS: LookupRow[] = [
  { CODE: "Y", NAME: "Yes" },
  { CODE: "N", NAME: "No" },
];
const YES_NO_COLUMNS = [{ field: "NAME", header: "Option" }];

type ApiResponse<T> = {
  success: boolean;
  data?: T;
  message?: string;
  details?: string;
};
type SaveLeaveResponse = ApiResponse<unknown> & { requestNumber?: string };

/* ------------------------------------------------------------------ */
/*  3. Shared helpers                                                  */
/* ------------------------------------------------------------------ */

function extractApiErrorMessage(error: unknown, fallback: string) {
  const anyErr = error as any;
  const data = anyErr?.response?.data;
  const backendMessage = data?.details || data?.message;
  if (backendMessage && typeof backendMessage === "string") return backendMessage;
  if (error instanceof Error) return error.message;
  return fallback;
}

// Backend returns lowercase keys; the grid and dialog read uppercase keys, so normalise once.
function upperCaseRowKeys(rows: Record<string, unknown>[]): Record<string, unknown>[] {
  return rows.map((row) =>
    Object.fromEntries(Object.entries(row).map(([key, value]) => [key.toUpperCase(), value]))
  );
}

// LookupField takes an async loader; for lists we already hold in memory we just return them.
const loadStatic = (rows: LookupRow[]) => async () => rows;

const yesNoText = (value: string) => (value === "Y" ? "Yes" : value === "N" ? "No" : "");

const str = (row: LogRow | undefined, key: string) =>
  row && row[key] !== null && row[key] !== undefined ? String(row[key]) : "";

// ---- Dates ----
function today() {
  return new Date().toISOString().slice(0, 10);
}

function formatDate(value: unknown): string {
  if (!value) return "-";
  const text = String(value);
  const date = new Date(text);
  if (Number.isNaN(date.getTime())) return text;
  return date.toLocaleDateString("en-GB");
}

function formatDateTime(value: unknown): string {
  if (!value) return "-";
  const date = new Date(String(value));
  if (Number.isNaN(date.getTime())) return String(value);
  return (
    date.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }) +
    " " +
    date.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })
  );
}

function formatDisplayDate(value: string) {
  if (!value) return "—";
  const date = new Date(`${value}T00:00:00`);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
}

function addDaysIso(startValue: string, daysToAdd: number) {
  const start = new Date(`${startValue}T00:00:00`);
  if (Number.isNaN(start.getTime())) return "";
  start.setDate(start.getDate() + daysToAdd);
  const y = start.getFullYear();
  const m = String(start.getMonth() + 1).padStart(2, "0");
  const d = String(start.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

// End date = start date + leave days. The first leave day is the start date,
// so N days end on start + (N - 1). A half day (0.5) ends on the start date.
function calculateEndDate(startValue: string, leaveDays: number) {
  if (!startValue || !(leaveDays > 0)) return "";
  return addDaysIso(startValue, Math.max(Math.ceil(leaveDays) - 1, 0));
}

function calculateInclusiveDays(startValue: string, endValue: string) {
  const start = new Date(`${startValue}T00:00:00`);
  const end = new Date(`${endValue}T00:00:00`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end < start) return 0;
  return Math.floor((end.getTime() - start.getTime()) / 86_400_000) + 1;
}

// API dates arrive as "dd-MM-yyyy" (e.g. "22-10-2026"); the date input needs "yyyy-MM-dd".
function apiDateToInput(value: unknown) {
  const text = String(value ?? "").trim();
  if (!text) return "";
  const dmy = /^(\d{2})[-/](\d{2})[-/](\d{4})/.exec(text);
  if (dmy) return `${dmy[3]}-${dmy[2]}-${dmy[1]}`;
  const ymd = /^(\d{4})-(\d{2})-(\d{2})/.exec(text);
  if (ymd) return `${ymd[1]}-${ymd[2]}-${ymd[3]}`;
  return "";
}

// ---- Row access ----
function getRowString(row: Record<string, unknown> | null | undefined, ...keys: string[]) {
  if (!row) return "";
  for (const key of keys) {
    const value = row[key];
    if (value !== null && value !== undefined && value !== "") return String(value);
  }
  return "";
}

function getYesNoValue(value: string): "N" | "Y" | "" {
  const normalized = value.toUpperCase();
  return normalized === "Y" || normalized === "N" ? normalized : "";
}

function hasActualResumeDate(row: Record<string, unknown> | null | undefined) {
  const value = getRowString(row, "ACTUAL_RESUME_DATE", "actualResumeDate").trim();
  return Boolean(value) && value !== "0000-00-00";
}

function getUuid() {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function escapeSql(value: string) {
  return value.replace(/'/g, "''");
}

function uniqueBy<T>(rows: T[], getKey: (row: T) => string) {
  const map = new Map<string, T>();
  rows.forEach((row) => {
    const key = getKey(row);
    if (key && !map.has(key)) map.set(key, row);
  });
  return Array.from(map.values());
}

function upperKeys<T>(rows: unknown): T[] {
  if (!Array.isArray(rows)) return [];
  return rows.map(
    (row) =>
      Object.fromEntries(
        Object.entries(row as Record<string, unknown>).map(([key, value]) => [key.toUpperCase(), value])
      ) as T
  );
}

// ---- Employee / leave type helpers ----
function getEmployeeCode(employee: HrEmployee) {
  return String(employee.EMPLOYEE_ID || employee.EMPLOYEE_CODE || employee.ALTERNATE_ID || "");
}

function getEmployeeName(employee: HrEmployee) {
  return String(employee.RPT_NAME || employee.EMPLOYEE_NAME || employee.Employee_Name || employee.EMPLOYEE_ID || "");
}

function getLeaveTypeLabel(leaveType: HrLeaveEntitlement) {
  const code = String(leaveType.LEAVE_TYPE || "");
  const desc = String(leaveType.LEAVE_DESC || leaveType.LEAVE_TYPE_DESC || code);
  return code && desc !== code ? `${code} - ${desc}` : desc;
}

function getApproverDisplay(row: Record<string, unknown> | null, nameKey: string, fallbackId: string) {
  const name = row ? String(row[nameKey] || "").trim() : "";
  return name || fallbackId || "";
}

// ---- Leave-day API response parsing ----
function extractLeaveEndDate(response: unknown): string {
  if (!response || typeof response !== "object") return "";
  const record = response as Record<string, unknown>;
  const raw = record.leaveEndDate ?? record.LEAVE_END_DATE ?? record.leave_end_date ?? record.endDate;
  if (raw !== null && raw !== undefined && typeof raw !== "object") return apiDateToInput(raw);
  if (record.data && typeof record.data === "object") return extractLeaveEndDate(record.data);
  return "";
}

function extractLeaveDays(response: unknown): number | null {
  if (response === null || response === undefined) return null;
  if (typeof response === "number") return Number.isFinite(response) ? response : null;
  if (typeof response === "string") {
    const parsed = Number(response);
    return Number.isNaN(parsed) ? null : parsed;
  }
  if (typeof response === "object") {
    const record = response as Record<string, unknown>;
    const raw =
      record.leaveDays ??
      record.LEAVE_DAYS ??
      record.leave_days ??
      record.days ??
      record.DAYS ??
      record.count ??
      record.COUNT ??
      record.data;
    if (raw === null || raw === undefined) return null;
    if (typeof raw === "object") return extractLeaveDays(raw);
    const parsed = Number(raw);
    return Number.isNaN(parsed) ? null : parsed;
  }
  return null;
}

function getSavedRequestNumber(response: unknown) {
  if (!response || typeof response !== "object") return "";
  const record = response as Record<string, unknown>;
  const raw = record.request_number ?? record.requestNumber ?? record.data;
  if (typeof raw === "string" || typeof raw === "number") return String(raw);
  if (raw && typeof raw === "object") {
    const nested = raw as Record<string, unknown>;
    return String(nested.requestNumber ?? nested.REQUEST_NUMBER ?? nested.request_number ?? "");
  }
  return "";
}

// ---- Form helpers ----
function formFromRow(row: Record<string, unknown>): LeaveForm {
  return {
    requestDate: toApiDateInput(getRowString(row, "REQUEST_DATE", "requestDate")) || today(),
    employeeCode: getRowString(row, "EMPLOYEE_CODE", "EMPLOYEE_ID", "employeeCode", "employeeId"),
    employeeName: getRowString(row, "EMPLOYEE_NAME", "EMPLOYEE_NAME_DISPLAY", "RPT_NAME", "employeeName"),
    leaveType: getRowString(row, "LEAVE_TYPE", "leaveType"),
    leaveTypeDesc: getRowString(row, "LEAVE_TYPE_DESC", "leaveTypeDesc"),
    leaveStartDate: toApiDateInput(getRowString(row, "LEAVE_START_DATE", "leaveStartDate")),
    leaveEndDate: toApiDateInput(getRowString(row, "LEAVE_END_DATE", "leaveEndDate")),
    leaveDays: getRowString(row, "LEAVE_DAYS", "leaveDays"),
    remarks: getRowString(row, "REMARKS", "REASON", "remarks"),
    halfDay: getRowString(row, "HALF_DAY", "halfDay").toUpperCase() === "Y" ? "Y" : "N",
    leaveAllowance: getYesNoValue(getRowString(row, "LEAVE_ALLOWANCE", "leaveAllowance")),
    advancePayment: getYesNoValue(getRowString(row, "ADV_PAYMENT", "advancePayment")),
    causeType: getRowString(row, "CAUSE_TYPE", "causeType"),
    airTicket: getYesNoValue(getRowString(row, "AIR_TICKET", "airTicket")),
    airRoute: getRowString(row, "AIR_ROUTE", "airRoute"),
    travelDate: toApiDateInput(getRowString(row, "TRAVEL_DATE", "travelDate")),
    travelEndDate: toApiDateInput(getRowString(row, "TRAVEL_END_DATE", "travelEndDate")),
    replacementName: getRowString(row, "NAME_OF_REPLACEMENT", "replacementName"),
    contactDuringLeave: getRowString(row, "CONTACT_DETAILS_DURING_LEAVE", "contactDuringLeave"),
    supervisor: getRowString(row, "IMMEDIATE_SUPERVISOR", "SUPERVISOR_EMPID", "immediateSupervisor"),
    deptHead: getRowString(row, "DEPT_HEAD", "DEPT_HEAD_EMPID", "deptHead"),
    hod: getRowString(row, "HOD", "MANGR_EMPID", "hod"),
    resumework: getRowString(row, "RESUME_WORK", "resume_work").toUpperCase() === "Y" ? "Y" : "N",
    dutyresumedate: toApiDateInput(getRowString(row, "DUTY_RESUME_DATE", "duty_resume_date")),
    actualresumedate: toApiDateInput(getRowString(row, "ACTUAL_RESUME_DATE", "actual_resume_date")),
  };
}

function getFieldErrors(form: LeaveForm): Partial<Record<keyof LeaveForm, string>> {
  const errors: Partial<Record<keyof LeaveForm, string>> = {};
  if (!form.requestDate) errors.requestDate = "Request date is required";
  if (!form.employeeCode) errors.employeeCode = "Employee is required";
  if (!form.leaveType) errors.leaveType = "Leave type is required";
  if (!form.leaveStartDate) errors.leaveStartDate = "Start date is required";
  if (!form.leaveEndDate) errors.leaveEndDate = "End date is required";
  else if (form.leaveStartDate && form.leaveEndDate < form.leaveStartDate) errors.leaveEndDate = "End date is before start date";
  if (Number(form.leaveDays || 0) <= 0) errors.leaveDays = "Must be greater than zero";
  if (!form.remarks.trim()) errors.remarks = "Remarks are required";
  return errors;
}

// ---- Status badges ----
function getStatusText(tabKey: string): string {
  if (tabKey === "request") return "Pending";
  if (tabKey === "inProgress") return "In Progress";
  if (tabKey === "closed") return "Closed";
  if (tabKey === "sentBack") return "Sent Back";
  if (tabKey === "cancelled") return "Cancelled";
  if (tabKey === "rejected") return "Rejected";
  return "Active";
}

function statusBadgeClass(status: string, tabKey: string): string {
  const norm = (status || "").toLowerCase();
  if (norm.includes("close") || norm.includes("approv") || tabKey === "closed") {
    return "inline-flex items-center rounded border border-emerald-200 bg-emerald-50 px-2 py-0 text-[10.5px] leading-tight font-medium text-emerald-700";
  }
  if (norm.includes("progress") || tabKey === "inProgress") {
    return "inline-flex items-center rounded border border-sky-200 bg-sky-50 px-2 py-0 text-[10.5px] leading-tight font-medium text-sky-700";
  }
  if (norm.includes("cancel") || tabKey === "cancelled") {
    return "inline-flex items-center rounded border border-slate-200 bg-slate-50 px-2 py-0 text-[10.5px] leading-tight font-medium text-slate-700";
  }
  if (norm.includes("reject") || tabKey === "rejected") {
    return "inline-flex items-center rounded border border-red-200 bg-red-50 px-2 py-0 text-[10.5px] leading-tight font-medium text-red-700";
  }
  return "inline-flex items-center rounded border border-amber-200 bg-amber-50 px-2 py-0 text-[10.5px] leading-tight font-medium text-amber-700";
}

function statusBadgeTone(label: string) {
  const l = (label || "").toLowerCase();
  const base = "rounded-md border px-2 py-0.5 text-[11px] font-medium";
  if (l.includes("approv") || l.includes("close")) return `${base} border-emerald-200 bg-emerald-50 text-emerald-700`;
  if (l.includes("reject")) return `${base} border-red-200 bg-red-50 text-red-700`;
  if (l.includes("cancel") || l.includes("draft") || l.includes("saveasdraft")) return `${base} border-slate-200 bg-slate-50 text-slate-600`;
  if (l.includes("progress")) return `${base} border-sky-200 bg-sky-50 text-sky-700`;
  return `${base} border-amber-200 bg-amber-50 text-amber-700`;
}

function actionBadgeClass(action: string) {
  const a = action.toLowerCase();
  const base = "inline-flex items-center rounded border px-2 py-0 text-[10.5px] leading-tight font-medium";
  if (a.includes("approv") || a.includes("close")) return `${base} border-emerald-200 bg-emerald-50 text-emerald-700`;
  if (a.includes("reject")) return `${base} border-red-200 bg-red-50 text-red-700`;
  if (a.includes("cancel") || a.includes("draft")) return `${base} border-slate-200 bg-slate-50 text-slate-700`;
  if (a.includes("sent")) return `${base} border-amber-200 bg-amber-50 text-amber-700`;
  return `${base} border-sky-200 bg-sky-50 text-sky-700`;
}

// A row is actionable when the workflow says so. The procedure does not return WORKFLOW_PERMISSIONS
// (it was added in Node by decorateLeave), so every row in the Pending bucket is treated as actionable.
function canReviewLeave(row: Row, tabKey: string): boolean {
  const permissions = row.WORKFLOW_PERMISSIONS as Record<string, unknown> | undefined;
  if (!permissions) return tabKey === "request";
  return Boolean(permissions.canApprove || permissions.canSubmit);
}

/* ------------------------------------------------------------------ */
/*  4. API functions                                                   */
/* ------------------------------------------------------------------ */

/** Loads one status bucket (Pending, In Progress, ...) for the grid. */
export async function getLeaveFlowBucket(args: {
  companyCode: string;
  loginId: string;
  parameter: string;
  legacy: boolean;
  offset?: number;
  limit?: number;
}): Promise<LeaveFlowRow[]> {
  const params: DynamicQueryParams = {
    parameter: args.parameter,
    loginid: args.loginId,
    code1: args.companyCode,
    code2: args.loginId,
    code3: args.legacy ? "Y" : "N",
    number1: args.offset ?? 0,
    number2: args.limit ?? 1000,
  };

  try {
    const response = await api.post("/api/wms/common/proc_build_dynamic_sql_common20", params);
    if (!response.data.success) {
      throw new Error(response.data.details || response.data.message || "Unable to load leave requests");
    }
    const rows = (response.data.data || []) as unknown as LeaveFlowRow[];
    return upperCaseRowKeys(rows);
  } catch (error) {
    throw new Error(extractApiErrorMessage(error, "Unable to load leave requests"));
  }
}

// PROC_BUILD_DYNAMIC_SQL_GET_HR_REQUEST_FLOW, parameter HR_REQUEST_LEAVE_FLOW_LOG
//   code1 = request number
//   code2 = last action to leave out (SUBMITTED)
export async function getLeaveLog(args: { loginId: string; requestNumber: string }): Promise<LogRow[]> {
  const params: DynamicQueryParams = {
    parameter: "HR_REQUEST_LEAVE_FLOW_LOG",
    loginid: args.loginId,
    code1: args.requestNumber,
    code2: EXCLUDED_ACTION,
    code3: "N",
    number1: 0,
    number2: 1000,
  };

  try {
    const response = await api.post("/api/wms/common/proc_build_dynamic_sql_common20", params);
    if (!response.data.success) {
      throw new Error(response.data.details || response.data.message || "Unable to load leave log");
    }
    const rows = (response.data.data || []) as unknown as LogRow[];
    return upperCaseRowKeys(rows);
  } catch (error) {
    throw new Error(extractApiErrorMessage(error, "Unable to load leave log"));
  }
}

export async function saveLeaveRequestFlow(
  payload: Record<string, unknown>,
  loginId: string
): Promise<SaveLeaveResponse> {
  const s = (v: unknown) => (v === null || v === undefined ? "" : String(v));

  const body = {
    loginId,
    companyCode: s(payload.COMPANY_CODE),
    requestNumber: s(payload.REQUEST_NUMBER),
    employeeCode: s(payload.EMPLOYEE_CODE),
    employeeName: s(payload.EMPLOYEE_NAME),
    leaveType: s(payload.LEAVE_TYPE),
    requestDate: s(payload.REQUEST_DATE),
    leaveStartDate: s(payload.LEAVE_START_DATE),
    leaveEndDate: s(payload.LEAVE_END_DATE),
    remarks: s(payload.REMARKS),
    halfDay: s(payload.HALF_DAY),
    leaveAllowance: s(payload.LEAVE_ALLOWANCE),
    advPayment: s(payload.ADV_PAYMENT),
    causeType: s(payload.CAUSE_TYPE),
    airTicket: s(payload.AIR_TICKET),
    airRoute: s(payload.AIR_ROUTE),
    travelDate: s(payload.TRAVEL_DATE),
    travelEndDate: s(payload.TRAVEL_END_DATE),
    nameOfReplacement: s(payload.NAME_OF_REPLACEMENT),
    contactDetailsDuringLeave: s(payload.CONTACT_DETAILS_DURING_LEAVE),
    dutyResumeDate: s(payload.DUTY_RESUME_DATE),
    actualResumeDate: s(payload.ACTUAL_RESUME_DATE),
    hod: s(payload.HOD),
    immediateSupervisor: s(payload.IMMEDIATE_SUPERVISOR),
    deptHead: s(payload.DEPT_HEAD),
    lastAction: s(payload.LAST_ACTION),
    createdBy: s(payload.CREATED_BY),
    uuid: s(payload.UUID),
    flowCode: s(payload.FLOW_CODE),
    nextActionBy: s(payload.NEXT_ACTION_BY),
    sentbackHistory: s(payload.SENTBACK_HISTORY),
    cancelRemark: s(payload.CANCEL_REMARK),

    leaveDays: Number(payload.LEAVE_DAYS || 0),
    flowLevelInitial: Number(payload.FLOW_LEVEL_INITIAL ?? 0),
    flowLevelRunning: Number(payload.FLOW_LEVEL_RUNNING ?? 0),
    flowLevelFinal: Number(payload.FLOW_LEVEL_FINAL ?? 3),
  };

  try {
    const response = await api.post<SaveLeaveResponse>("/api/hr/workflow/leaveRequestFlow", body);
    if (!response.data.success) {
      throw new Error(response.data.details || response.data.message || "Unable to save record");
    }
    return response.data;
  } catch (error) {
    throw new Error(extractApiErrorMessage(error, "Unable to save record"));
  }
}

async function loadEmployees(loginId: string, companyCode: string) {
  const raw = await getDynamicLookupaccount({
    parameter: "HR_REQUEST_LEAVE_FLOW_EMPLOYEE_LIST",
    loginid: loginId,
    code1: companyCode,
    code2: loginId,
  });
  const rows = upperKeys<HrEmployee>(raw);
  return uniqueBy(rows, getEmployeeCode).sort((a, b) => getEmployeeName(a).localeCompare(getEmployeeName(b)));
}

async function loadLeaveEntitlement(employeeId: string, companyCode: string, loginId: string) {
  const raw = await getDynamicLookupaccount({
    parameter: "HR_REQUEST_LEAVE_FLOW_TYPE_LIST",
    loginid: loginId,
    code1: companyCode,
    code2: employeeId,
  });
  const rows = upperKeys<HrLeaveEntitlement>(raw);
  return uniqueBy(rows, (row) => String(row.LEAVE_TYPE || "")).filter((row) => row.LEAVE_TYPE);
}

// Counts the files attached to a leave request (used to gate sick-leave submission).
async function countLeaveAttachments(requestNumber: string): Promise<number> {
  const files = await getHrEmployeeFiles(requestNumber);
  return Array.isArray(files) ? files.length : 0;
}

/* ------------------------------------------------------------------ */
/*  5. Small UI components                                             */
/* ------------------------------------------------------------------ */

function Field({
  label,
  className = "",
  error,
  children,
}: {
  label: string;
  className?: string;
  error?: string;
  children: ReactNode;
}) {
  const required = label.trim().endsWith("*");
  const text = label.replace(/\s*\*$/, "");
  const invalidClass = error
    ? "[&_input]:!border-red-400 [&_select]:!border-red-400 [&_textarea]:!border-red-400"
    : "";
  return (
    <label className={`flex min-w-0 flex-col gap-1 ${invalidClass} ${className}`}>
      <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-700">
        {text}
        {required && <span className="ml-0.5 font-bold text-[#E24B4A]">*</span>}
      </span>
      {children}
      {error && <span className="text-[11px] font-medium text-red-600">{error}</span>}
    </label>
  );
}

// LookupField renders its own label, so it must not be wrapped in <Field> (nested <label>s misbehave).
// This wrapper only adds the red border and the error text.
function LookupWrap({ error, children }: { error?: string; children: ReactNode }) {
  return (
    <div className={`flex min-w-0 flex-col gap-1 ${error ? "[&_.lookup-field-trigger]:!border-red-400" : ""}`}>
      {children}
      {error && <span className="text-[11px] font-medium text-red-600">{error}</span>}
    </div>
  );
}

function SummaryCard({ icon, label, value, tone }: { icon: ReactNode; label: string; value: string; tone: string }) {
  return (
    <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-3 py-2.5 shadow-xs">
      <div className={`grid h-9 w-9 shrink-0 place-items-center rounded-full ${tone}`}>{icon}</div>
      <div className="min-w-0">
        <p className="m-0 text-[11px] font-semibold uppercase tracking-wide text-slate-500">{label}</p>
        <p className="m-0 truncate text-sm font-semibold text-slate-900" title={value}>
          {value || "N/A"}
        </p>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  6. Attachments (HrLeaveAttachmentPanel)                            */
/* ------------------------------------------------------------------ */

type HrLeaveAttachmentPanelProps = {
  requestNumber: string;
  companyCode: string;
  loginId: string;
  /** Hides upload / rename / delete (view only). */
  readOnly?: boolean;
  /** Called with the current number of attachments after every load, upload and delete. */
  onCountChange?: (count: number) => void;
};

type HrFile = {
  company_code: string;
  request_number: string;
  sr_no: number;
  file_name: string;
  org_file_name: string;
  aws_file_locn: string;
  flow_level: number;
  modules: string;
  extensions: string;
  user_file_name: string;
};

const MAX_FILE_SIZE = 5 * 1024 * 1024;

function makeHrFileRow(options: { file: File; fileUrl: string; requestNumber: string; companyCode: string; loginId: string }) {
  return {
    company_code: options.companyCode,
    request_number: options.requestNumber,
    file_name: options.file.name,
    org_file_name: options.file.name,
    aws_file_locn: options.fileUrl,
    flow_level: 0,
    modules: "hr",
    updated_by: options.loginId,
    created_by: options.loginId,
    extensions: extensionFromFile(options.file),
    user_file_name: options.file.name,
    type: "Employees",
  };
}

function extensionFromFile(file: File) {
  const byName = file.name.includes(".") ? file.name.split(".").pop() : "";
  return byName || file.type.split("/").pop() || "";
}

function getFileName(file: HrFile) {
  return file.user_file_name || file.org_file_name || file.file_name || "Attachment";
}

function getFileType(file: HrFile) {
  return file.extensions || file.file_name.split(".").pop() || "";
}

function getPreviewType(file: HrFile) {
  const type = getFileType(file).toLowerCase();
  const url = file.aws_file_locn.toLowerCase();
  if (type.includes("pdf") || url.endsWith(".pdf")) return "pdf";
  if (["png", "jpg", "jpeg", "gif", "webp", "bmp", "svg"].some((item) => type.includes(item) || url.endsWith(`.${item}`))) return "image";
  return "other";
}

function fileKey(file: HrFile) {
  return `${file.request_number}_${file.sr_no || file.aws_file_locn || file.org_file_name}`;
}

function EmptyAttachmentState({ title, message }: { title: string; message: string }) {
  return (
    <div className="hr-attachment-empty">
      <Paperclip size={22} />
      <h3>{title}</h3>
      <p>{message}</p>
    </div>
  );
}

/** Inline version of the attachment dialog: it renders inside a tab instead of a popup. */
export function HrLeaveAttachmentPanel({
  requestNumber,
  companyCode,
  loginId,
  readOnly = false,
  onCountChange,
}: HrLeaveAttachmentPanelProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [files, setFiles] = useState<HrFile[]>([]);
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [editingKey, setEditingKey] = useState("");
  const [editName, setEditName] = useState("");
  const [previewFile, setPreviewFile] = useState<HrFile | null>(null);
  const [deletingKey, setDeletingKey] = useState("");
  const [notice, setNotice] = useState<ToastNotice>(null);

  const loadFiles = async () => {
    if (!requestNumber) {
      setFiles([]);
      return;
    }
    setLoading(true);
    setNotice(null);
    try {
      const rows = await getHrEmployeeFiles(requestNumber);
      setFiles(rows);
      onCountChange?.(rows.length);
    } catch (error) {
      setNotice({ type: "error", message: error instanceof Error ? error.message : "Unable to load attachments" });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadFiles();
  }, [requestNumber]);

  const handleFileInput = async (event: ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(event.target.files || []);
    event.target.value = "";
    if (!selected.length || !requestNumber) return;

    const oversized = selected.filter((file) => file.size > MAX_FILE_SIZE);
    const incoming = selected.filter((file) => file.size <= MAX_FILE_SIZE);
    const existingNames = new Set(files.map((file) => file.org_file_name.toLowerCase()));
    const unique = incoming.filter((file) => !existingNames.has(file.name.toLowerCase()));

    if (oversized.length) {
      setNotice({ type: "error", message: `Skipped files over 5 MB: ${oversized.map((file) => file.name).join(", ")}` });
    }
    if (!unique.length) {
      if (!oversized.length) setNotice({ type: "error", message: "Selected files are already attached." });
      return;
    }

    setUploading(true);
    try {
      const rows = [];
      for (const file of unique) {
        const fileUrl = await uploadHrEmployeeAttachment(requestNumber, file);
        rows.push(makeHrFileRow({ file, fileUrl, requestNumber, companyCode, loginId }));
      }
      await saveHrLeaveFiles(requestNumber, rows);
      await loadFiles();
      setNotice({ type: "success", message: "Attachments uploaded successfully. You can now submit the request." });
    } catch (error) {
      setNotice({ type: "error", message: error instanceof Error ? error.message : "Unable to upload attachments" });
    } finally {
      setUploading(false);
    }
  };

  const beginRename = (file: HrFile) => {
    setEditingKey(fileKey(file));
    setEditName(file.user_file_name || file.org_file_name);
  };

  const saveRename = async (file: HrFile) => {
    if (!requestNumber || !file.aws_file_locn || !editName.trim()) return;
    try {
      await renameHrEmployeeFile(requestNumber, file.aws_file_locn, editName.trim());
      setFiles((current) =>
        current.map((item) => (fileKey(item) === fileKey(file) ? { ...item, user_file_name: editName.trim() } : item))
      );
      setEditingKey("");
      setEditName("");
      setNotice({ type: "success", message: "File name updated." });
    } catch (error) {
      setNotice({ type: "error", message: error instanceof Error ? error.message : "Unable to rename file" });
    }
  };

  const removeFile = async (file: HrFile) => {
    if (!requestNumber) {
      setNotice({ type: "error", message: "The leave request number is missing." });
      return;
    }
    if (file.sr_no === null || file.sr_no === undefined || !Number.isFinite(Number(file.sr_no))) {
      setNotice({ type: "error", message: "This attachment has no valid file number and cannot be deleted." });
      return;
    }
    if (!window.confirm(`Delete ${file.user_file_name || file.org_file_name || "this attachment"}?`)) return;
    const key = fileKey(file);
    setDeletingKey(key);
    try {
      await deleteHrEmployeeFile(requestNumber, file.sr_no, file.aws_file_locn || undefined);
      const remaining = files.filter((item) => fileKey(item) !== key);
      setFiles(remaining);
      onCountChange?.(remaining.length);
      setNotice({ type: "success", message: "Attachment deleted." });
    } catch (error) {
      setNotice({ type: "error", message: error instanceof Error ? error.message : "Unable to delete file" });
    } finally {
      setDeletingKey("");
    }
  };

  return (
    <>
      <div className="hr-attachment-dialog overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
        <div className="hr-attachment-toolbar">
          <div className="hr-attachment-title">
            <span>
              <Paperclip size={18} />
            </span>
            <div>
              <h3>Supporting Documents</h3>
              <p>{requestNumber ? `${files.length} file${files.length === 1 ? "" : "s"}` : "No request number available"}</p>
            </div>
          </div>
          {!readOnly && (
            <>
              <input ref={inputRef} className="hidden" multiple type="file" onChange={handleFileInput} />
              <Button disabled={!requestNumber || uploading} type="button" onClick={() => inputRef.current?.click()}>
                {uploading ? <Loader2 className="animate-spin" size={15} /> : <UploadCloud size={15} />}
                {uploading ? "Uploading..." : "Upload Files"}
              </Button>
            </>
          )}
        </div>

        <NoticeToast notice={notice} onClose={() => setNotice(null)} />

        {!requestNumber ? (
          <EmptyAttachmentState title="Save Required" message="Save as draft first to generate a request number." />
        ) : loading ? (
          <div className="hr-attachment-empty">Loading attachments...</div>
        ) : files.length === 0 ? (
          <EmptyAttachmentState
            title="No Attachments"
            message="Upload a supporting document. Submit is available once at least one file is attached."
          />
        ) : (
          <div className="hr-attachment-table-wrap">
            <table className="hr-attachment-table">
              <thead>
                <tr>
                  <th>File</th>
                  <th>Display Name</th>
                  <th>Type</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {files.map((file) => {
                  const key = fileKey(file);
                  const editing = editingKey === key;
                  return (
                    <tr key={key}>
                      <td>
                        <div className="hr-attachment-file">
                          <span>
                            <FileText size={15} />
                          </span>
                          <div>
                            <strong>{file.org_file_name || file.file_name || "Attachment"}</strong>
                            <small>{file.aws_file_locn}</small>
                          </div>
                        </div>
                      </td>
                      <td>
                        {editing ? (
                          <Input className="h-8" value={editName} onChange={(event) => setEditName(event.target.value)} />
                        ) : (
                          file.user_file_name || file.org_file_name
                        )}
                      </td>
                      <td>
                        <Badge variant="outline">{file.extensions || "file"}</Badge>
                      </td>
                      <td>
                        <div className="hr-attachment-actions">
                          {file.aws_file_locn ? (
                            <>
                              <Button size="icon" variant="ghost" type="button" title="Preview file" onClick={() => setPreviewFile(file)}>
                                <Eye size={14} />
                              </Button>
                              <Button asChild size="icon" variant="ghost" title="Download file">
                                <a href={file.aws_file_locn} target="_blank" rel="noreferrer">
                                  <Download size={14} />
                                </a>
                              </Button>
                            </>
                          ) : null}
                          {!readOnly &&
                            (editing ? (
                              <>
                                <Button size="sm" type="button" onClick={() => void saveRename(file)}>
                                  Save
                                </Button>
                                <Button size="icon" type="button" variant="ghost" onClick={() => setEditingKey("")}>
                                  <X size={14} />
                                </Button>
                              </>
                            ) : (
                              <>
                                <Button size="icon" type="button" variant="ghost" onClick={() => beginRename(file)} title="Rename">
                                  <Pencil size={14} />
                                </Button>
                                <Button
                                  size="icon"
                                  type="button"
                                  variant="ghost"
                                  disabled={deletingKey === key}
                                  onClick={() => void removeFile(file)}
                                  title="Delete"
                                >
                                  {deletingKey === key ? <Loader2 className="animate-spin" size={14} /> : <Trash2 size={14} />}
                                </Button>
                              </>
                            ))}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Dialog
        open={Boolean(previewFile)}
        title={previewFile ? getFileName(previewFile) : "Attachment Preview"}
        description={previewFile ? getFileType(previewFile) : undefined}
        contentClassName="vendor-attachment-preview-dialog"
        onClose={() => setPreviewFile(null)}
        footer={
          <>
            {previewFile?.aws_file_locn ? (
              <Button type="button" onClick={() => window.open(previewFile.aws_file_locn, "_blank", "noopener,noreferrer")}>
                <Download size={15} /> Download
              </Button>
            ) : null}
            <Button variant="outline" onClick={() => setPreviewFile(null)}>
              Close
            </Button>
          </>
        }
      >
        {previewFile ? (
          <div className="min-h-[520px] max-h-[78vh] overflow-hidden rounded-md border bg-background text-sm">
            {getPreviewType(previewFile) === "pdf" ? (
              <iframe title="attachment-preview" src={previewFile.aws_file_locn} className="h-[78vh] w-full" />
            ) : getPreviewType(previewFile) === "image" ? (
              <img src={previewFile.aws_file_locn} alt={getFileName(previewFile)} className="h-[78vh] w-full object-contain" />
            ) : (
              <div className="grid min-h-[260px] place-items-center p-6 text-center text-sm text-muted-foreground">
                <div>
                  <p>No preview available for this file type.</p>
                  <a
                    href={previewFile.aws_file_locn}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-4 inline-flex rounded-md bg-primary px-4 py-2 text-sm text-primary-foreground"
                  >
                    Open in new tab
                  </a>
                </div>
              </div>
            )}
          </div>
        ) : null}
      </Dialog>
    </>
  );
}

/* ------------------------------------------------------------------ */
/*  7. Leave Log                                                       */
/* ------------------------------------------------------------------ */

/** Log content: summary cards + activity timeline. Used inside the dialog tab and the full log page. */
export function LeaveLogPanel({
  requestNumber,
  loginId,
  height = "calc(100dvh - 330px)",
}: {
  requestNumber: string;
  loginId: string;
  height?: string;
}) {
  const [rows, setRows] = useState<LogRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!requestNumber) {
      setRows([]);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError("");
    getLeaveLog({ loginId, requestNumber })
      .then((data) => {
        if (!cancelled) setRows(data);
      })
      .catch((err) => {
        if (!cancelled) {
          setRows([]);
          setError(err instanceof Error ? err.message : "Unable to load leave log");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [requestNumber, loginId]);

  // Rows come back oldest first, so the last row is the current state.
  const latest = rows[rows.length - 1];
  const currentStatus = str(latest, "LAST_ACTION") || "N/A";
  const lastUpdated = latest ? formatDateTime(latest.UPDATED_AT) : "N/A";
  const leaveType = str(latest, "LEAVE_TYPE_DESC") || str(latest, "LEAVE_TYPE") || "N/A";

  const columns = useMemo<ColumnDef<LogRow>[]>(
    () => [
      {
        accessorKey: "REQUEST_NUMBER",
        header: "Request Number",
        size: 130,
        cell: ({ row }) => (
          <span className="text-[11.5px] font-semibold text-[#00378C]">{str(row.original, "REQUEST_NUMBER") || "-"}</span>
        ),
      },
      {
        accessorKey: "LAST_ACTION",
        header: "Last Action",
        size: 130,
        cell: ({ row }) => {
          const action = str(row.original, "LAST_ACTION") || "-";
          return <span className={actionBadgeClass(action)}>{action}</span>;
        },
      },
      {
        accessorKey: "LEAVE_TYPE_DESC",
        header: "Leave Type",
        size: 150,
        cell: ({ row }) => (
          <span className="text-[11.5px] text-foreground">
            {str(row.original, "LEAVE_TYPE_DESC") || str(row.original, "LEAVE_TYPE") || "-"}
          </span>
        ),
      },
      {
        accessorKey: "UPDATED_BY_DISPLAY",
        header: "Updated By",
        minSize: 200,
        cell: ({ row }) => {
          const v = str(row.original, "UPDATED_BY_DISPLAY") || str(row.original, "UPDATED_BY") || "-";
          return (
            <div className="truncate" title={v}>
              <span className="text-[11.5px] text-foreground">{v}</span>
            </div>
          );
        },
      },
      {
        accessorKey: "UPDATED_AT",
        header: "Updated At",
        size: 150,
        cell: ({ row }) => <span className="text-[11.5px] text-foreground">{formatDateTime(row.original.UPDATED_AT)}</span>,
      },
      {
        accessorKey: "NEXT_ACTION_BY_DISPLAY",
        header: "Next Action By",
        minSize: 200,
        cell: ({ row }) => {
          const v = str(row.original, "NEXT_ACTION_BY_DISPLAY") || str(row.original, "NEXT_ACTION_BY") || "-";
          return (
            <div className="truncate" title={v}>
              <span className="text-[11.5px] text-foreground">{v}</span>
            </div>
          );
        },
      },
    ],
    []
  );

  return (
    <div className="flex flex-col gap-2.5">
      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        <SummaryCard label="Current Status" value={currentStatus} tone="bg-blue-50 text-blue-600" icon={<UserRound size={16} />} />
        <SummaryCard label="Last Updated" value={lastUpdated} tone="bg-emerald-50 text-emerald-600" icon={<History size={16} />} />
        <SummaryCard label="Leave Type" value={leaveType} tone="bg-violet-50 text-violet-600" icon={<FileText size={16} />} />
      </div>

      {error && (
        <p className="m-0 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">{error}</p>
      )}

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
        <div className="border-b border-slate-200 bg-slate-50/60 px-3 py-1.5">
          <h3 className="m-0 text-sm font-semibold text-slate-900">Activity Timeline</h3>
        </div>
        <DataTable
          columns={columns}
          data={rows}
          loading={loading}
          height={height}
          density="grid"
          enablePagination
          pageSize={100}
          getRowId={(row, index) => `${str(row, "REQUEST_NUMBER")}_${str(row, "UPDATED_AT")}_${index}`}
        />
      </div>

      <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-center text-xs font-medium text-slate-600">
        Last Updated: {lastUpdated} &bull; Total Records: {rows.length}
      </div>
    </div>
  );
}

/** Full page version (opened from the grid), styled like the editor page header. */
export function LeaveLogPage({
  requestNumber,
  loginId,
  onClose,
}: {
  requestNumber: string;
  loginId: string;
  onClose: () => void;
}) {
  return (
    <section className="flex flex-col gap-2 p-1">
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
        <div className="h-1 w-full bg-[#00378C]" />
        <div className="flex items-center gap-2.5 px-3 py-1.5">
          <Button
            type="button"
            variant="outline"
            size="icon"
            onClick={onClose}
            aria-label="Back to list"
            title="Back to list"
            className="h-8 w-8 shrink-0 rounded-lg cursor-pointer"
          >
            <ArrowLeft size={15} />
          </Button>
          <h1 className="m-0 truncate text-sm font-semibold text-slate-900">Log Report</h1>
          <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">{requestNumber}</span>
        </div>
      </div>
      <LeaveLogPanel requestNumber={requestNumber} loginId={loginId} />
    </section>
  );
}

/* ------------------------------------------------------------------ */
/*  8. Leave Request dialog / editor page                              */
/* ------------------------------------------------------------------ */

export function LeaveRequestDialog({
  open,
  initialRow,
  readOnly = false,
  inline = false,
  onClose,
  onSaved,
}: LeaveRequestDialogProps) {
  const { user } = useAuth();
  const [form, setForm] = useState<LeaveForm>(initialForm);
  const [employees, setEmployees] = useState<HrEmployee[]>([]);
  const [leaveTypes, setLeaveTypes] = useState<HrLeaveEntitlement[]>([]);
  const [loadingEmployees, setLoadingEmployees] = useState(false);
  const [loadingLeaveTypes, setLoadingLeaveTypes] = useState(false);
  const [savingAction, setSavingAction] = useState<SaveAction | null>(null);
  const [validating, setValidating] = useState(false);
  const [approverInfo, setApproverInfo] = useState<Record<string, unknown> | null>(null);
  const [requestNumber, setRequestNumber] = useState("");
  const [activeTab, setActiveTab] = useState<"details" | "attachments" | "log">("details");
  const [attachmentCount, setAttachmentCount] = useState<number | null>(null);
  const [notice, setNotice] = useState<ToastNotice>(null);
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<keyof LeaveForm, string>>>({});
  const [fetchingLeaveDays, setFetchingLeaveDays] = useState(false);

  const [sendBackOpen, setSendBackOpen] = useState(false);
  const [rejectOpen, setRejectOpen] = useState(false);

  const [sentBackParams, setSentBackParams] = useState<{
    LOGIN_ID: string;
    USERNAME: string;
    SENTBACK_HISTORY: string;
  }>({ LOGIN_ID: "", USERNAME: "", SENTBACK_HISTORY: "" });

  const [rejectParams, setRejectParams] = useState<{ CANCEL_REMARK: string }>({
    CANCEL_REMARK: "",
  });

  const [userFlowData, setUserFlowData] = useState<{ LOGIN_ID: string; USERNAME: string }[]>([]);
  const [loadingFlowUsers, setLoadingFlowUsers] = useState(false);
  const [workflowRow, setWorkflowRow] = useState<Record<string, any> | null>(null);
  const [workflowActor, setWorkflowActor] = useState("");
  const [workflowLoading, setWorkflowLoading] = useState(false);
  const [workflowError, setWorkflowError] = useState("");

  const loginId = workflowActor || String(user?.LOGINID1 || user?.loginid1 || "");
  const companyCode = String(user?.company_code || user?.COMPANY_CODE || "BSG");
  const userRecord = (user || {}) as Record<string, unknown>;
  const fallbackEmployeeName = String(
    userRecord.RPT_NAME || userRecord.rpt_name || user?.username || user?.USERNAME || loginId || "Current User"
  );
  const LOGINUSER = String(user?.LOGINID || user?.loginid || "");
  const tenantName = /[A-Za-z]/.test(LOGINUSER.trim()) ? "MHDL" : "ALMS";
  const isAlms = tenantName === "ALMS";
  const isCreator = isAlms
    ? !initialRow || String(workflowRow?.CREATED_BY || initialRow.CREATED_BY || "").trim() === loginId
    : initialRow?.CREATED_BY === user?.loginid1 ||
      initialRow?.CREATED_BY === undefined ||
      initialRow?.CREATED_BY === null ||
      initialRow?.CREATED_BY === "";
  const createMode = !requestNumber;
  const permissions = (isAlms ? workflowRow?.WORKFLOW_PERMISSIONS || {} : { canApprove: !isCreator }) as Record<string, any>;
  const canPrimary = !isAlms || Boolean(permissions.canSubmit || permissions.canApprove);
  const fieldsDisabled = readOnly || !isCreator || workflowLoading || Boolean(workflowError);

  // Sick leave (e.g. "002 - SICK LEAVE") needs a supporting attachment before it can be submitted.
  // For every other leave type the attachment is optional.
  const isSickLeave = form.leaveType === "002" || (form.leaveTypeDesc || "").toUpperCase().includes("SICK");
  const sickLeaveNeedsAttachment = isCreator && isSickLeave && (attachmentCount ?? 0) === 0;

  // Resumption is waiting for approval: DUTY_RESUME_DATE and ACTUAL_RESUME_DATE are both filled
  // and RESUME_DATE_APPROVED is "NO". Read from the saved row (not the editable form) so that
  // unsaved edits in the date pickers do not make the Approve button appear.
  const resumeRow = { ...(initialRow || {}), ...(workflowRow || {}) };
  const resumeApprovalPending =
    Boolean(getRowString(resumeRow, "DUTY_RESUME_DATE", "duty_resume_date").trim()) &&
    Boolean(getRowString(resumeRow, "ACTUAL_RESUME_DATE", "actual_resume_date").trim()) &&
    getRowString(resumeRow, "RESUME_DATE_APPROVED", "resume_date_approved").trim().toUpperCase() === "NO";

  // Always start on the details tab when the dialog / page opens.
  useEffect(() => {
    if (open) setActiveTab("details");
  }, [open]);

  const refreshAttachmentCount = async (reqNo: string = requestNumber): Promise<number> => {
    if (!reqNo) {
      setAttachmentCount(0);
      return 0;
    }
    const count = await countLeaveAttachments(reqNo);
    setAttachmentCount(count);
    return count;
  };

  // Attachment count is tracked for every leave type (required for sick leave, optional for the rest).
  useEffect(() => {
    if (!open) return;
    if (!requestNumber) {
      setAttachmentCount(0);
      return;
    }
    let cancelled = false;
    countLeaveAttachments(requestNumber)
      .then((count) => {
        if (!cancelled) setAttachmentCount(count);
      })
      .catch(() => {
        if (!cancelled) setAttachmentCount(null);
      });
    return () => {
      cancelled = true;
    };
  }, [open, requestNumber]);

  // Workflow identity + current request permissions (ALMS tenant only)
  useEffect(() => {
    if (!open) return;
    if (!isAlms) {
      setWorkflowRow(null);
      setWorkflowActor("");
      setWorkflowLoading(false);
      setWorkflowError("");
      return;
    }
    let current = true;
    setWorkflowLoading(true);
    setWorkflowError("");
    setWorkflowRow(null);
    setWorkflowActor("");
    const request = getRowString(initialRow, "REQUEST_NUMBER", "requestNumber");
    Promise.all([getHrWorkflowIdentity(), request ? getHrWorkflowRequest(request) : Promise.resolve(null)])
      .then(([actor, row]) => {
        if (current) {
          setWorkflowActor(actor);
          setWorkflowRow(row);
          if (row) setForm(formFromRow({ ...initialRow, ...row }));
        }
      })
      .catch((error) => {
        if (current) {
          const message = error instanceof Error ? error.message : "Workflow verification failed.";
          setWorkflowError(message);
          setNotice({ type: "error", message });
        }
      })
      .finally(() => {
        if (current) setWorkflowLoading(false);
      });
    return () => {
      current = false;
    };
  }, [open, initialRow, isAlms]);

  // Initial form + employees + leave types
  useEffect(() => {
    if (!open) return;
    const initialRequestNumber = getRowString(initialRow, "REQUEST_NUMBER", "requestNumber");
    setForm(initialRow ? formFromRow(initialRow) : { ...initialForm, requestDate: today() });
    setLeaveTypes([]);
    setRequestNumber(initialRequestNumber);
    setNotice(null);
    setLoadingEmployees(true);
    loadEmployees(loginId, companyCode)
      .then((rows) => {
        const safeRows = rows.length
          ? rows
          : [{ EMPLOYEE_ID: loginId, EMPLOYEE_CODE: loginId, RPT_NAME: fallbackEmployeeName }];
        setEmployees(safeRows);
        const rowEmployeeCode = getRowString(initialRow, "EMPLOYEE_CODE", "EMPLOYEE_ID", "employeeCode", "employeeId");
        const self = safeRows.find((employee) => getEmployeeCode(employee) === (rowEmployeeCode || loginId)) || safeRows[0];
        if (self && !initialRow) {
          handleEmployeeChange(getEmployeeCode(self), safeRows);
        }
        const entitlementEmployee = rowEmployeeCode || (self ? getEmployeeCode(self) : "");
        if (entitlementEmployee) {
          setLoadingLeaveTypes(true);
          loadLeaveEntitlement(entitlementEmployee, companyCode, loginId)
            .then(setLeaveTypes)
            .catch((error) =>
              setNotice({ type: "error", message: error instanceof Error ? error.message : "Unable to load leave types" })
            )
            .finally(() => setLoadingLeaveTypes(false));
        }
      })
      .catch((error) =>
        setNotice({ type: "error", message: error instanceof Error ? error.message : "Unable to load employees" })
      )
      .finally(() => setLoadingEmployees(false));
  }, [open, initialRow, loginId, fallbackEmployeeName, companyCode]);

  const selectedEmployee = useMemo(
    () => employees.find((employee) => getEmployeeCode(employee) === form.employeeCode),
    [employees, form.employeeCode]
  );

  const lastAction = getRowString(initialRow, "LAST_ACTION", "lastAction").toUpperCase();

  const sendBackRemark = getRowString(initialRow, "SENTBACK_HISTORY", "sendBackHistory");
  const rejectRemark = getRowString(
    initialRow,
    "CANCEL_REMARK",
    "REJECT_REMARKS",
    "REJECT_REMARK",
    "REJECTED_REMARKS",
    "REJECTED_REMARK",
    "cancelRemark",
    "rejectRemarks"
  );

  const showSendBackRemark = lastAction === "SENTBACK" && sendBackRemark.trim() !== "";
  const showRejectRemark = lastAction === "REJECTED" && rejectRemark.trim() !== "";

  const uniqueLeaveTypes = useMemo(() => {
    const map = new Map<string, HrLeaveEntitlement>();
    leaveTypes.forEach((leaveType) => {
      const code = String(leaveType.LEAVE_TYPE || "");
      if (code && !map.has(code)) map.set(code, leaveType);
    });
    return Array.from(map.values()).sort((a, b) => getLeaveTypeLabel(a).localeCompare(getLeaveTypeLabel(b)));
  }, [leaveTypes]);

  // ---------- Rows + display text for the LookupFields ----------
  const employeeRows = useMemo<LookupRow[]>(
    () =>
      employees.map((employee) => ({
        CODE: getEmployeeCode(employee),
        ALTERNATE_ID: String(employee.ALTERNATE_ID || (employee as any).alternate_id || ""),
        NAME: getEmployeeName(employee),
      })),
    [employees]
  );

  const leaveTypeRows = useMemo<LookupRow[]>(
    () =>
      uniqueLeaveTypes.map((leaveType) => ({
        CODE: String(leaveType.LEAVE_TYPE || ""),
        DESC: String(leaveType.LEAVE_DESC || leaveType.LEAVE_TYPE_DESC || ""),
      })),
    [uniqueLeaveTypes]
  );

  const employeeDisplay = selectedEmployee ? getEmployeeName(selectedEmployee) : form.employeeName;

  const leaveTypeDisplay = useMemo(() => {
    if (!form.leaveType) return "";
    const match = uniqueLeaveTypes.find((leaveType) => String(leaveType.LEAVE_TYPE || "") === form.leaveType);
    return match ? getLeaveTypeLabel(match) : form.leaveTypeDesc || form.leaveType;
  }, [uniqueLeaveTypes, form.leaveType, form.leaveTypeDesc]);

  const update = (key: keyof LeaveForm, value: string) => {
    setFieldErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
    setForm((current) => {
      const next = { ...current, [key]: value };
      // Local first guess of the days; the API result (below) then corrects the end date and days.
      if ((key === "leaveStartDate" || key === "leaveEndDate") && next.leaveStartDate && next.leaveEndDate) {
        next.leaveDays = String(calculateInclusiveDays(next.leaveStartDate, next.leaveEndDate));
      }
      if (key === "leaveType") {
        const selected = leaveTypes.find((leaveType) => String(leaveType.LEAVE_TYPE || "") === value);
        next.leaveTypeDesc = selected ? getLeaveTypeLabel(selected) : "";
      }
      return next;
    });
  };

  // Approver names (supervisor / dept head / HOD) for the selected employee
  useEffect(() => {
    if (!form.employeeCode) {
      setApproverInfo(null);
      return;
    }
    let cancelled = false;
    executeHrRawSql<Record<string, unknown>>(
      `SELECT * FROM VW_HR_EMPLOYEE_NEW WHERE EMPLOYEE_ID = '${escapeSql(form.employeeCode)}'`
    )
      .then((rows) => {
        if (!cancelled) setApproverInfo(rows?.[0] ?? null);
      })
      .catch(() => {
        if (!cancelled) setApproverInfo(null);
      });
    return () => {
      cancelled = true;
    };
  }, [form.employeeCode]);

  const supervisorName = getApproverDisplay(approverInfo, "SUPERVISOR_NAME", form.supervisor);
  const deptHeadName = getApproverDisplay(approverInfo, "DEPT_HEAD_NAME", form.deptHead);
  const hodName = getApproverDisplay(approverInfo, "MANAGER_NAME", form.hod);

  // Flow: user picks start date + end date -> API returns the leave days ->
  // end date is recalculated as (start date + leave days) and shown in the Leave End Date field.
  const syncedKeyRef = useRef("");
  useEffect(() => {
    if (!open) return;
    if (!form.leaveStartDate || !form.leaveEndDate || !form.employeeCode || !form.leaveType) {
      return;
    }
    // Skip when these exact values are what we last synced (prevents a call loop).
    const key = [form.leaveStartDate, form.leaveEndDate, form.leaveType, form.employeeCode, form.halfDay].join("|");
    if (key === syncedKeyRef.current) return;

    let cancelled = false;
    const timer = setTimeout(() => {
      setFetchingLeaveDays(true);
      getleavedaycount(
        {
          leaveStartDate: toBackendDate(form.leaveStartDate),
          leaveEndDate: toBackendDate(form.leaveEndDate),
          leaveType: form.leaveType,
          company_code: companyCode,
          employee_code: form.employeeCode,
          half_day: form.halfDay,
        },
        tenantName
      )
        .then((response) => {
          if (cancelled) return;

          const apiDays = extractLeaveDays(response);

          // End date = start date + leave days (from API). Day 1 is the start date itself,
          // so N days end on start + (N - 1). Falls back to the API end date, then to the user's pick.
          const endDate =
            apiDays !== null && apiDays > 0
              ? calculateEndDate(form.leaveStartDate, apiDays)
              : extractLeaveEndDate(response) || form.leaveEndDate;

          // Remember this combination so setting the new end date doesn't trigger the API again.
          syncedKeyRef.current = [form.leaveStartDate, endDate, form.leaveType, form.employeeCode, form.halfDay].join("|");

          setForm((current) => ({
            ...current,
            leaveEndDate: endDate,
            leaveDays: apiDays !== null ? String(apiDays) : current.leaveDays,
          }));
        })
        .catch((error) => {
          if (cancelled) return;
          console.warn("getleavedaycount failed, using local calculation", error);
        })
        .finally(() => {
          if (!cancelled) setFetchingLeaveDays(false);
        });
    }, 300);

    return () => {
      cancelled = true;
      clearTimeout(timer);
      setFetchingLeaveDays(false);
    };
  }, [open, form.leaveStartDate, form.leaveEndDate, form.employeeCode, form.leaveType, form.halfDay, companyCode, tenantName]);

  const handleEmployeeChange = (employeeCode: string, sourceEmployees = employees) => {
    const employee = sourceEmployees.find((item) => getEmployeeCode(item) === employeeCode);
    setFieldErrors((prev) => ({ ...prev, employeeCode: undefined, leaveType: undefined }));
    setLeaveTypes([]);
    setForm((current) => ({
      ...current,
      employeeCode,
      employeeName: employee ? getEmployeeName(employee) : "",
      leaveType: "",
      leaveTypeDesc: "",
      supervisor: String(employee?.SUPERVISOR_EMPID || employee?.IMMEDIATE_SUPERVISOR || ""),
      deptHead: String(employee?.DEPT_HEAD_EMPID || employee?.DEPT_HEAD || ""),
      hod: String(employee?.MANGR_EMPID || employee?.HOD || ""),
    }));

    if (!employeeCode) return;
    setLoadingLeaveTypes(true);
    loadLeaveEntitlement(employeeCode, companyCode, loginId)
      .then(setLeaveTypes)
      .catch((error) =>
        setNotice({ type: "error", message: error instanceof Error ? error.message : "Unable to load leave types" })
      )
      .finally(() => setLoadingLeaveTypes(false));
  };

  const runLeaveValidation = async (requestedDays: number): Promise<LeaveValidationResult> => {
    setValidating(true);
    try {
      const response = await validateHrLeave(
        {
          companyCode,
          employeeId: form.employeeCode,
          leaveStartDate: toBackendDate(form.leaveStartDate),
          leaveEndDate: toBackendDate(form.leaveEndDate),
          leaveType: form.leaveType,
          leaveDays: requestedDays,
        },
        tenantName
      );

      const record = (response || {}) as Record<string, unknown>;
      const isValid = Boolean(record.isValid);
      const balanceRaw = record.availableBalance;
      const availableBalance = balanceRaw === null || balanceRaw === undefined ? null : Number(balanceRaw);
      const message = String(record.message || (isValid ? "Leave validation passed" : "Leave validation failed"));

      const result: LeaveValidationResult = { success: Boolean(record.success), isValid, availableBalance, message };
      setNotice({ type: isValid ? "success" : "error", message });
      return result;
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to validate leave";
      const result: LeaveValidationResult = { isValid: false, availableBalance: null, message };
      setNotice({ type: "error", message });
      return result;
    } finally {
      setValidating(false);
    }
  };

  // Marks invalid fields in red and raises one alert. Returns true when something is invalid.
  const flagErrors = (): boolean => {
    const found = getFieldErrors(form);
    setFieldErrors(found);
    const messages = Object.values(found).filter(Boolean) as string[];
    if (!messages.length) return false;
    setNotice({
      type: "error",
      message: messages.length > 1 ? `${messages[0]} (and ${messages.length - 1} more field${messages.length > 2 ? "s" : ""})` : messages[0],
    });
    return true;
  };

  const validate = async () => {
    if (flagErrors()) return false;

    if (LEAVE_TYPES_SKIP_VALIDATION.has(form.leaveType)) {
      setNotice({ type: "info", message: "Validation skipped for this leave type" });
      return true;
    }

    const result = await runLeaveValidation(Number(form.leaveDays || 0));
    return result.isValid;
  };

  // Users the request can be sent back to
  useEffect(() => {
    if (!sendBackOpen || !requestNumber) return;
    let cancelled = false;

    setLoadingFlowUsers(true);

    getRequestFlowUsers({ doc_id: requestNumber, loginId }, tenantName)
      .then((payload: any) => {
        if (cancelled) return;
        const rows = Array.isArray(payload)
          ? payload
          : Array.isArray(payload?.data)
          ? payload.data
          : Array.isArray(payload?.rows)
          ? payload.rows
          : payload?.data
          ? [payload.data]
          : payload
          ? [payload]
          : [];

        setUserFlowData(
          rows
            .map((r: any) => ({
              LOGIN_ID: r.LOGIN_ID ?? r.login_id ?? r.LOGINID1 ?? "",
              USERNAME: r.USERNAME ?? r.username ?? "",
            }))
            .filter((u: any) => u.LOGIN_ID)
        );
      })
      .catch((err) => {
        if (cancelled) return;
        console.warn("getRequestFlowUsers failed", err);
        setUserFlowData([]);
      })
      .finally(() => {
        if (!cancelled) setLoadingFlowUsers(false);
      });

    return () => {
      cancelled = true;
    };
  }, [sendBackOpen, requestNumber, loginId, tenantName]);

  const save = async (action: SaveAction): Promise<string | undefined> => {
    if (isAlms && (workflowLoading || workflowError || !workflowActor || readOnly)) {
      setNotice({ type: "error", message: workflowError || "Please wait for workflow verification before saving." });
      return;
    }

    if (flagErrors()) return;

    // Sick leave cannot be submitted until at least one attachment is uploaded.
    // Other leave types may submit with or without attachments.
    if (action === "SUBMITTED" && isCreator && isSickLeave) {
      if (!requestNumber) {
        setNotice({ type: "error", message: "Please attach a supporting document before submitting sick leave." });
        return;
      }
      try {
        const count = await refreshAttachmentCount();
        if (count === 0) {
          setNotice({ type: "error", message: "Please attach a supporting document before submitting sick leave." });
          return;
        }
      } catch (error) {
        setNotice({
          type: "error",
          message: error instanceof Error ? error.message : "Unable to verify attachments. Please try again.",
        });
        return;
      }
    }

    const isExemptFromValidation = LEAVE_TYPES_SKIP_VALIDATION.has(form.leaveType);
    const hasResumptionDates = Boolean(form.actualresumedate || form.dutyresumedate);

    if (!isExemptFromValidation && (action === "SAVEASDRAFT" || action === "SUBMITTED") && !hasResumptionDates) {
      const requestedDays = Number(form.leaveDays || 0);
      if (requestedDays > 0) {
        const { isValid, availableBalance } = await runLeaveValidation(requestedDays);
        const hasInsufficientBalance =
          availableBalance !== null && !Number.isNaN(availableBalance) && availableBalance < requestedDays;

        if (!isValid || hasInsufficientBalance) {
          return;
        }
      }
    }

    if (action === "REJECTED" && !rejectParams.CANCEL_REMARK.trim()) {
      setNotice({ type: "error", message: "Reject remarks are required" });
      return;
    }

    if (action === "SENTBACK" && (!sentBackParams.LOGIN_ID || !sentBackParams.SENTBACK_HISTORY.trim())) {
      setNotice({ type: "error", message: "Please select a user and add remarks" });
      return;
    }

    setSavingAction(action);
    setNotice(null);
    try {
      const payload: Record<string, unknown> = {
        COMPANY_CODE: companyCode,
        EMPLOYEE_NAME: form.employeeName,
        CREATED_BY: isAlms ? workflowRow?.CREATED_BY || loginId : loginId,
        UPDATED_BY: loginId,
        LAST_ACTION: action,
        REQUEST_NUMBER: requestNumber,
        REQUEST_DATE: toIsoDate(form.requestDate),
        EMPLOYEE_CODE: form.employeeCode,
        LEAVE_TYPE: form.leaveType,
        LEAVE_TYPE_DESC: form.leaveTypeDesc,
        LEAVE_START_DATE: toIsoDate(form.leaveStartDate),
        LEAVE_END_DATE: toIsoDate(form.leaveEndDate),
        LEAVE_DAYS: Number(form.leaveDays || 0),
        REMARKS: form.remarks,
        FLOW_CODE: "004",
        HOD: form.hod,
        IMMEDIATE_SUPERVISOR: form.supervisor,
        DEPT_HEAD: form.deptHead,
        LEAVE_ALLOWANCE: form.leaveAllowance,
        ADV_PAYMENT: form.advancePayment,
        CAUSE_TYPE: form.causeType,
        AIR_TICKET: form.airTicket,
        AIR_ROUTE: form.airRoute,
        TRAVEL_DATE: toIsoDate(form.travelDate),
        TRAVEL_END_DATE: toIsoDate(form.travelEndDate),
        NAME_OF_REPLACEMENT: form.replacementName,
        CONTACT_DETAILS_DURING_LEAVE: form.contactDuringLeave,
        RESUME_DATE: "",
        HALF_DAY: form.halfDay,
        RESUME_WORK: "No",
        ACTUAL_RESUME_DATE: toIsoDate(form.actualresumedate),
        DUTY_RESUME_DATE: toIsoDate(form.dutyresumedate),
        UUID: getUuid(),
      };

      if (action === "SENTBACK") {
        payload.SENTBACK_HISTORY = sentBackParams.SENTBACK_HISTORY;
        payload.NEXT_ACTION_BY = sentBackParams.LOGIN_ID;
      }

      if (action === "REJECTED") {
        payload.CANCEL_REMARK = rejectParams.CANCEL_REMARK;
      }

      const saveResult = await saveLeaveRequestFlow(payload, loginId);

      let savedRequestNumber = getSavedRequestNumber(saveResult);
      // Procedure generates the number on insert; fall back to a lookup by the UUID of this save.
      if (!savedRequestNumber && !requestNumber) {
        const rows = await executeHrRawSql<Record<string, unknown>>(
          `SELECT REQUEST_NUMBER FROM HR_REQUEST_FLOW WHERE UUID = '${escapeSql(String(payload.UUID))}'`
        );
        savedRequestNumber = String(rows?.[0]?.REQUEST_NUMBER ?? "");
      }

      if (savedRequestNumber) {
        setRequestNumber(savedRequestNumber);
        if (isAlms && action === "SAVEASDRAFT") setWorkflowRow(await getHrWorkflowRequest(savedRequestNumber));
      }

      if (action === "SAVEASDRAFT") {
        setNotice({
          type: "success",
          message: savedRequestNumber
            ? `Draft saved. Request ${savedRequestNumber} is ready for attachments.`
            : "Draft saved. Attachments will enable after request number is available.",
        });
        // Sick leave: take the user straight to the Attachments tab after the draft is saved.
        // Other leave types stay on the details tab (attachments are optional).
        if (isSickLeave && (savedRequestNumber || requestNumber)) setActiveTab("attachments");
        onSaved();
        return savedRequestNumber || requestNumber || undefined;
      }

      if (action === "SENTBACK") {
        setSendBackOpen(false);
        setSentBackParams({ LOGIN_ID: "", USERNAME: "", SENTBACK_HISTORY: "" });
      }
      if (action === "REJECTED") {
        setRejectOpen(false);
        setRejectParams({ CANCEL_REMARK: "" });
      }

      setNotice({ type: "success", message: "Leave request submitted" });
      onSaved();
      onClose();
    } catch (error) {
      setNotice({ type: "error", message: error instanceof Error ? error.message : "Unable to save leave request" });
    } finally {
      setSavingAction(null);
    }
  };

  /* ---------------- Shared pieces (modal + inline page) ---------------- */

  const dialogTitle = readOnly ? "View Leave Request" : initialRow ? "Edit Leave Request" : "Add Leave Request";
  const pageTitle = readOnly ? "View Leave Request" : createMode ? "New Leave Request" : "Edit Leave Request";
  const statusLabel = createMode ? "Draft" : getRowString(initialRow, "STATUS", "status") || lastAction || "Draft";

  // Validation / info / error messages are shown with the shared alert component
  const alertNotice = notice ? ({ ...notice, type: notice.type === "info" ? "success" : notice.type } as any) : null;

  const actionBtn = "!w-auto shrink-0 whitespace-nowrap h-8 gap-1.5 text-xs font-semibold px-3 rounded-lg cursor-pointer";
  const dangerBtn = `${actionBtn} !text-red-600 !border-red-200 hover:!bg-red-50`;

  // View Log: only once the request exists (there is nothing to log before the first save).
  const viewLogButton = requestNumber ? (
    <Button
      type="button"
      variant="outline"
      onClick={() => setActiveTab("log")}
      className={`${actionBtn} ${activeTab === "log" ? "!border-[#00378C] !text-[#00378C]" : ""}`}
      title="View Log"
    >
      <History size={14} />
      <span>View Log</span>
    </Button>
  ) : null;

  // All action buttons in one flat group (rendered in the page header, or in the modal footer)
  const actionButtons =
    readOnly || (!createMode && !canPrimary && !resumeApprovalPending) ? (
      <>
        {!inline && (
          <Button type="button" variant="outline" onClick={onClose} className={actionBtn}>
            <X size={14} />
            <span>Close</span>
          </Button>
        )}
      </>
    ) : (
      <>
        {/* Order: Save As Draft, Attachments, Submit/Approve, then the rest */}
        {(isCreator || createMode) && (
          <Button
            type="button"
            variant="outline"
            onClick={() => void save("SAVEASDRAFT")}
            disabled={Boolean(savingAction) || Boolean(requestNumber)}
            title={requestNumber ? "Draft already saved" : undefined}
            className={actionBtn}
          >
            {savingAction === "SAVEASDRAFT" ? <Loader2 className="animate-spin" size={14} /> : <Save size={14} />}
            <span>Save As Draft</span>
          </Button>
        )}

        {/* Before the first save only "Save As Draft" is shown. Once the request number exists,
            Submit/Approve appears for other leave types straight away, and for sick leave only
            after at least one file is uploaded in the Attachments tab.
            When a leave resumption is pending approval (duty + actual resume dates filled and
            RESUME_DATE_APPROVED = NO) the "Approve Resumption" button is always shown. */}
        {requestNumber && (!sickLeaveNeedsAttachment || resumeApprovalPending) && (
          <Button
            type="button"
            onClick={() => void save("SUBMITTED")}
            disabled={Boolean(savingAction) || workflowLoading || Boolean(workflowError)}
            className={`${actionBtn} bg-[#00378C] text-white hover:bg-[#002d72]`}
          >
            {savingAction === "SUBMITTED" ? <Loader2 className="animate-spin" size={14} /> : <Send size={14} />}
            <span>
              {resumeApprovalPending || permissions.mode === "resumption"
                ? "Approve Resumption"
                : isCreator
                ? "Submit"
                : "Approve"}
            </span>
          </Button>
        )}

        {!createMode && isCreator && !hasActualResumeDate(initialRow) && (
          <Button type="button" variant="outline" onClick={() => void save("CANCEL")} disabled={Boolean(savingAction)} className={dangerBtn}>
            {savingAction === "CANCEL" ? <Loader2 className="animate-spin" size={14} /> : <Trash2 size={14} />}
            <span>Cancel Request</span>
          </Button>
        )}

        {!createMode && !isCreator && permissions.canApprove && (
          <>
            <Button type="button" variant="outline" onClick={() => setRejectOpen(true)} disabled={Boolean(savingAction)} className={dangerBtn}>
              <X size={14} />
              <span>Reject</span>
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => setSendBackOpen(true)}
              disabled={Boolean(savingAction) || !requestNumber}
              className={actionBtn}
              title="Send Back"
            >
              <Undo2 size={14} />
              <span>Send Back</span>
            </Button>
          </>
        )}
      </>
    );

  const footerNode = (
    <div className="flex w-full flex-wrap items-center justify-end gap-2 p-2">
      {viewLogButton}
      {actionButtons}
    </div>
  );

  /* ---------------- main (left) column: the form ---------------- */
  const mainNode = (
    <>
      {/* Popup layout has no page header, so the request date is shown here; the page layout shows it in the header */}
      {!inline && (
        <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-white p-3 shadow-xs sm:grid-cols-2 lg:grid-cols-4">
          <Field label="Request Date">
            <Input
              value={formatDisplayDate(form.requestDate)}
              disabled
              readOnly
              tabIndex={-1}
              className="pointer-events-none select-none"
            />
          </Field>
        </div>
      )}

      {workflowLoading && (
        <p className="m-0 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-500">
          Checking the current approver and available actions…
        </p>
      )}
      {!readOnly && (permissions.mode === "resumption" || resumeApprovalPending) && (
        <p className="m-0 rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-medium text-blue-800">
          This request is waiting for your leave-resumption approval.
        </p>
      )}
      {!readOnly && isCreator && isSickLeave && (attachmentCount ?? 0) === 0 && (
        <p className="m-0 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800">
          {requestNumber
            ? "Sick leave requires a supporting attachment. Open the Attachments tab and upload one; Submit appears once it is uploaded."
            : "Sick leave requires a supporting attachment. Save As Draft first, then upload one in the Attachments tab."}
        </p>
      )}

      {/* Tabs: Attachments is required for sick leave and optional for every other leave type.
          The Log tab is also opened by the View Log button. */}
      <div className="flex gap-1 border-b border-slate-200">
        {(
          [
            { id: "details", label: "Leave Details" },
            { id: "attachments", label: "Attachments" },
            { id: "log", label: "Log" },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`-mb-px flex cursor-pointer items-center gap-1.5 border-b-2 px-3 py-1.5 text-xs font-semibold ${
              activeTab === tab.id
                ? "border-[#00378C] text-[#00378C]"
                : "border-transparent text-slate-500 hover:text-slate-700"
            }`}
          >
            {tab.id === "attachments" && <Paperclip size={13} />}
            {tab.id === "log" && <History size={13} />}
            {tab.label}
            {tab.id === "attachments" && (
              <span className={`text-[10px] font-medium ${isSickLeave ? "text-red-500" : "text-slate-400"}`}>
                {isSickLeave ? "(Required)" : ""}
              </span>
            )}
            {tab.id === "attachments" && attachmentCount !== null && attachmentCount > 0 && (
              <span className="rounded-full bg-emerald-100 px-1.5 text-[10px] font-bold text-emerald-700">{attachmentCount}</span>
            )}
          </button>
        ))}
      </div>

      {activeTab === "attachments" &&
        (requestNumber ? (
          <HrLeaveAttachmentPanel
            requestNumber={requestNumber}
            companyCode={companyCode}
            loginId={loginId}
            //readOnly={fieldsDisabled}
            onCountChange={setAttachmentCount}
          />
        ) : (
          <p className="m-0 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600">
            Save As Draft first, then you can upload attachments here.
          </p>
        ))}

      {activeTab === "log" &&
        (requestNumber ? (
          <LeaveLogPanel requestNumber={requestNumber} loginId={loginId} height="calc(100dvh - 430px)" />
        ) : (
          <p className="m-0 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600">
            Save As Draft first, then the activity log will be available here.
          </p>
        ))}

      {showSendBackRemark && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2">
          <p className="m-0 text-[11px] font-semibold uppercase tracking-wide text-amber-800">Sent back with remarks</p>
          <p className="m-0 mt-0.5 text-sm text-amber-900">{sendBackRemark}</p>
        </div>
      )}
      {showRejectRemark && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2">
          <p className="m-0 text-[11px] font-semibold uppercase tracking-wide text-red-800">Rejected with remarks</p>
          <p className="m-0 mt-0.5 text-sm text-red-900">{rejectRemark}</p>
        </div>
      )}

      {hasActualResumeDate(initialRow) && activeTab === "details" && (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
          <div className="border-b border-slate-200 bg-slate-50/60 px-3 py-1.5">
            <h3 className="m-0 text-sm font-semibold text-slate-900">Leave Resumption</h3>
          </div>
          <div className="grid grid-cols-1 gap-x-3 gap-y-2.5 p-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="flex flex-col justify-end">
              <label className="flex h-8 items-center gap-2 rounded-md border border-slate-200 bg-[#f8f9fb] px-2.5 text-xs font-semibold text-slate-700">
                <input
                  type="checkbox"
                  className="h-3.5 w-3.5 accent-[#00378C]"
                  checked={form.actualresumedate ? true : form.resumework === "Y"}
                  onChange={(event) => update("resumework", event.target.checked ? "Y" : "N")}
                  disabled={fieldsDisabled}
                />
                Resume Work
              </label>
            </div>
            <Field label="Actual Resume Date">
              <BiscDatePicker
                value={form.actualresumedate}
                onChange={(value) => update("actualresumedate", value)}
                disabled={fieldsDisabled}
              />
            </Field>
            {tenantName === "ALMS" && (
              <Field label="Duty Resume Date">
                <BiscDatePicker
                  value={form.dutyresumedate}
                  onChange={(value) => update("dutyresumedate", value)}
                  disabled={fieldsDisabled}
                />
              </Field>
            )}
          </div>
        </div>
      )}

      {/* Three columns side-by-side with bordered section cards */}
      <div className={`grid grid-cols-1 gap-3 lg:grid-cols-3 ${activeTab !== "details" ? "hidden" : ""}`}>
        {/* ---------- Column 1: Leave Details ---------- */}
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
          <div className="border-b border-slate-200 bg-slate-50/60 px-3 py-1.5">
            <h3 className="m-0 text-sm font-semibold text-slate-900">Leave Details</h3>
          </div>
          <div className="flex flex-col gap-2.5 p-3">
            {/* Employee lookup */}
            <LookupWrap error={fieldErrors.employeeCode}>
              <LookupField
                label="Employee"
                value={form.employeeCode}
                displayValue={employeeDisplay}
                columns={[
                  { field: "ALTERNATE_ID", header: "Emp ID", width: 110 },
                  { field: "NAME", header: "Name" },
                ]}
                valueField="CODE"
                displayFields={["NAME"]}
                loadOptions={loadStatic(employeeRows)}
                onChange={(code) => handleEmployeeChange(code)}
                disabled={fieldsDisabled || loadingEmployees}
                placeholder={loadingEmployees ? "Loading employees" : "Select employee"}
              />
            </LookupWrap>

            {/* Leave type lookup */}
            <LookupWrap error={fieldErrors.leaveType}>
              <LookupField
                label="Leave Type *"
                value={form.leaveType}
                displayValue={leaveTypeDisplay}
                columns={[
                  { field: "CODE", header: "Code", width: 90 },
                  { field: "DESC", header: "Description" },
                ]}
                valueField="CODE"
                displayFields={["DESC"]}
                loadOptions={loadStatic(leaveTypeRows)}
                onChange={(code) => update("leaveType", code)}
                disabled={fieldsDisabled || !form.employeeCode || loadingLeaveTypes}
                placeholder={loadingLeaveTypes ? "Loading" : "Select leave type"}
              />
            </LookupWrap>

            <Field label="Leave Start Date *" error={fieldErrors.leaveStartDate}>
              <BiscDatePicker
                value={form.leaveStartDate}
                onChange={(value) => update("leaveStartDate", value)}
                disabled={fieldsDisabled}
                error={Boolean(fieldErrors.leaveStartDate)}
              />
            </Field>
            {/* User picks the end date; after the API call it is replaced by start date + leave days */}
            <Field label="Leave End Date *" error={fieldErrors.leaveEndDate}>
              <BiscDatePicker
                value={form.leaveEndDate}
                min={form.leaveStartDate || undefined}
                onChange={(value) => update("leaveEndDate", value)}
                disabled={fieldsDisabled}
                error={Boolean(fieldErrors.leaveEndDate)}
              />
            </Field>

            <div className="grid grid-cols-[1fr_auto] items-end gap-3">
              <Field label={fetchingLeaveDays ? "Leave Days (calculating…)" : "Leave Days"} error={fieldErrors.leaveDays}>
                <Input type="number" value={form.leaveDays} disabled readOnly tabIndex={-1} />
              </Field>
              <label
                className={`mb-0 flex h-8 select-none items-center gap-2 text-xs font-medium text-slate-700 ${
                  fieldsDisabled ? "opacity-60" : "cursor-pointer"
                }`}
              >
                <input
                  type="checkbox"
                  className="h-3.5 w-3.5 accent-[#00378C]"
                  checked={form.halfDay === "Y"}
                  onChange={(event) => update("halfDay", event.target.checked ? "Y" : "N")}
                  disabled={fieldsDisabled}
                />
                Half Day
              </label>
            </div>

            {tenantName === "MHDL" && (
              <Field label="Duty Resume Date *">
                <BiscDatePicker
                  value={form.dutyresumedate}
                  onChange={(value) => update("dutyresumedate", value)}
                  disabled={fieldsDisabled}
                />
              </Field>
            )}

            <Button
              type="button"
              variant="outline"
              onClick={() => void validate()}
              disabled={validating}
              className="mt-1 h-9 w-full justify-center gap-2 rounded-full text-xs font-semibold"
            >
              {validating ? <Loader2 className="animate-spin" size={14} /> : <ShieldCheck size={14} />}
              {validating ? "Checking..." : "Validate"}
            </Button>
          </div>
        </div>

        {/* ---------- Column 2: Request Notes ---------- */}
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
          <div className="border-b border-slate-200 bg-slate-50/60 px-3 py-1.5">
            <h3 className="m-0 text-sm font-semibold text-slate-900">Request Notes</h3>
          </div>
          <div className="flex flex-col gap-2.5 p-3">
            <LookupWrap>
              <LookupField
                label="Leave Allowance"
                value={form.leaveAllowance}
                displayValue={yesNoText(form.leaveAllowance)}
                columns={YES_NO_COLUMNS}
                valueField="CODE"
                displayFields={["NAME"]}
                loadOptions={loadStatic(YES_NO_ROWS)}
                onChange={(code) => update("leaveAllowance", code as "N" | "Y" | "")}
                disabled={fieldsDisabled}
                placeholder="Select"
                popoverWidth={260}
              />
            </LookupWrap>

            <LookupWrap>
              <LookupField
                label="Advance Payment"
                value={form.advancePayment}
                displayValue={yesNoText(form.advancePayment)}
                columns={YES_NO_COLUMNS}
                valueField="CODE"
                displayFields={["NAME"]}
                loadOptions={loadStatic(YES_NO_ROWS)}
                onChange={(code) => update("advancePayment", code as "N" | "Y" | "")}
                disabled={fieldsDisabled}
                placeholder="Select"
                popoverWidth={260}
              />
            </LookupWrap>

            <Field label="Cause Type">
              <Input
                value={form.causeType}
                onChange={(event) => update("causeType", event.target.value)}
                disabled={fieldsDisabled}
              />
            </Field>

            <Field label="Remarks *" error={fieldErrors.remarks}>
              <textarea
                className="min-h-[72px] w-full resize-y rounded-md border border-gray-300 p-2 text-sm"
                rows={3}
                value={form.remarks}
                onChange={(event) => update("remarks", event.target.value)}
                disabled={fieldsDisabled}
              />
            </Field>

            <Field label="Contact Details During Leave">
              <textarea
                className="min-h-[72px] w-full resize-y rounded-md border border-gray-300 p-2 text-sm"
                rows={3}
                value={form.contactDuringLeave}
                onChange={(event) => update("contactDuringLeave", event.target.value)}
                disabled={fieldsDisabled}
              />
            </Field>
          </div>
        </div>

        {/* ---------- Column 3: Approver Details ---------- */}
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
          <div className="border-b border-slate-200 bg-slate-50/60 px-3 py-1.5">
            <h3 className="m-0 text-sm font-semibold text-slate-900">Approver Details</h3>
          </div>
          <div className="flex flex-col gap-2.5 p-3">
            <Field label="Immediate Supervisor">
              <Input value={supervisorName} disabled readOnly />
            </Field>

            <Field label="Department Head">
              <Input value={deptHeadName} disabled readOnly />
            </Field>

            <Field label="HR. Head Of Department">
              <Input value={hodName} disabled readOnly />
            </Field>

            <LookupWrap>
              <LookupField
                label="Air Ticket"
                value={form.airTicket}
                displayValue={yesNoText(form.airTicket)}
                columns={YES_NO_COLUMNS}
                valueField="CODE"
                displayFields={["NAME"]}
                loadOptions={loadStatic(YES_NO_ROWS)}
                onChange={(code) => update("airTicket", code as "N" | "Y" | "")}
                disabled={fieldsDisabled}
                placeholder="Select"
                popoverWidth={260}
              />
            </LookupWrap>

            <div className="grid grid-cols-2 gap-2">
              <Field label="Travel Start Date">
                <BiscDatePicker
                  value={form.travelDate}
                  onChange={(value) => update("travelDate", value)}
                  disabled={fieldsDisabled}
                />
              </Field>
              <Field label="Travel End Date">
                <BiscDatePicker
                  value={form.travelEndDate}
                  min={form.travelDate || undefined}
                  onChange={(value) => update("travelEndDate", value)}
                  disabled={fieldsDisabled}
                />
              </Field>
            </div>

            <Field label="Air Route">
              <Input
                value={form.airRoute}
                onChange={(event) => update("airRoute", event.target.value)}
                disabled={fieldsDisabled}
              />
            </Field>
          </div>
        </div>
      </div>
    </>
  );

  // Send Back / Reject stay as small popups on top of either layout.
  const nestedDialogs = (
    <>
      {/* -------------------- SEND BACK DIALOG -------------------- */}
      <LmsDialog
        open={sendBackOpen}
        title="Send Back Request"
        onClose={() => setSendBackOpen(false)}
        footer={
          <div className="flex w-full justify-end gap-2 p-1">
            <Button variant="outline" onClick={() => setSendBackOpen(false)} disabled={savingAction === "SENTBACK"}>
              Close
            </Button>
            <Button
              onClick={() => void save("SENTBACK")}
              disabled={
                savingAction === "SENTBACK" || !sentBackParams.LOGIN_ID || !sentBackParams.SENTBACK_HISTORY.trim()
              }
              className="!w-auto shrink-0"
            >
              {savingAction === "SENTBACK" ? <Loader2 className="animate-spin" size={16} /> : <Undo2 size={16} />}
              <span>Send Back</span>
            </Button>
          </div>
        }
      >
        <div className="flex flex-col gap-3">
          <LookupField
            label="Employee *"
            value={sentBackParams.LOGIN_ID}
            displayValue={
              sentBackParams.LOGIN_ID
                ? `${sentBackParams.LOGIN_ID}${sentBackParams.USERNAME ? ` - ${sentBackParams.USERNAME}` : ""}`
                : ""
            }
            columns={[
              { field: "LOGIN_ID", header: "Login ID", width: 120 },
              { field: "USERNAME", header: "Name" },
            ]}
            valueField="LOGIN_ID"
            displayFields={["LOGIN_ID", "USERNAME"]}
            loadOptions={loadStatic(userFlowData as LookupRow[])}
            onChange={(id, row) =>
              setSentBackParams((prev) => ({
                ...prev,
                LOGIN_ID: id,
                USERNAME: row ? String((row as Record<string, unknown>).USERNAME ?? "") : "",
              }))
            }
            disabled={loadingFlowUsers}
            placeholder={loadingFlowUsers ? "Loading" : "Select employee"}
          />

          <Field label="Remarks *">
            <textarea
              className="w-full rounded-md border border-gray-300 p-2 text-sm"
              rows={3}
              value={sentBackParams.SENTBACK_HISTORY}
              onChange={(e) => setSentBackParams((prev) => ({ ...prev, SENTBACK_HISTORY: e.target.value }))}
            />
          </Field>
        </div>
      </LmsDialog>

      {/* -------------------- REJECT DIALOG -------------------- */}
      <LmsDialog
        open={rejectOpen}
        title="Reject Request"
        onClose={() => setRejectOpen(false)}
        footer={
          <div className="flex w-full justify-end gap-2 p-1">
            <Button variant="outline" onClick={() => setRejectOpen(false)} disabled={savingAction === "REJECTED"}>
              Close
            </Button>
            <Button
              onClick={() => void save("REJECTED")}
              disabled={savingAction === "REJECTED" || !rejectParams.CANCEL_REMARK.trim()}
              className="!w-auto shrink-0"
            >
              {savingAction === "REJECTED" ? <Loader2 className="animate-spin" size={16} /> : <X size={16} />}
              <span>Reject</span>
            </Button>
          </div>
        }
      >
        <Field label="Reject Remarks *">
          <textarea
            className="w-full rounded-md border border-gray-300 p-2 text-sm"
            rows={3}
            value={rejectParams.CANCEL_REMARK}
            onChange={(e) => setRejectParams({ CANCEL_REMARK: e.target.value })}
          />
        </Field>
      </LmsDialog>
    </>
  );

  /* ---------------- Layouts ---------------- */

  // Page layout: fixed header, alert, scrollable form column.
  // Sized to the window so the page itself never scrolls.
  if (inline) {
    if (!open) return null;
    return (
      <section className="leave-request-page flex h-[calc(100dvh-150px)] flex-col gap-2 overflow-hidden p-1">
        <div className="shrink-0 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
          <div className="h-1 w-full bg-[#00378C]" />
          <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-1.5">
            <div className="flex min-w-0 items-center gap-2.5">
              <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={onClose}
                disabled={Boolean(savingAction)}
                aria-label="Back to list"
                title="Back to list"
                className="h-8 w-8 shrink-0 rounded-lg cursor-pointer"
              >
                <ArrowLeft size={15} />
              </Button>
              <h1 className="m-0 truncate text-sm font-semibold text-slate-900">{pageTitle}</h1>
              {requestNumber && (
                <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">{requestNumber}</span>
              )}
              <span className="select-none rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
                Request Date: {formatDisplayDate(form.requestDate)}
              </span>
              <span className={statusBadgeTone(statusLabel)}>{statusLabel}</span>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2">
              {viewLogButton}
              {actionButtons}
            </div>
          </div>
        </div>

        <AutoDismissAlert notice={alertNotice} onClose={() => setNotice(null)} />

        <div className="min-h-0 flex-1 overflow-y-auto">
          <div className="flex min-h-0 flex-col gap-2.5 pr-1">{mainNode}</div>
        </div>

        {nestedDialogs}
      </section>
    );
  }

  // Modal layout (default behaviour)
  return (
    <LmsDialog
      open={open}
      title={dialogTitle}
      wide
      contentClassName={`leave-request-dialog${readOnly ? " is-readonly" : ""}`}
      onClose={onClose}
      footer={footerNode}
    >
      <div className="leave-request-form flex flex-col gap-2.5">
        <NoticeToast notice={notice} onClose={() => setNotice(null)} />
        {mainNode}
      </div>
      {nestedDialogs}
    </LmsDialog>
  );
}

/* ------------------------------------------------------------------ */
/*  9. Main page: HR Request Flow                                      */
/* ------------------------------------------------------------------ */

export function HrRequestFlowPage({ initialTab = "request" }: { initialTab?: LeaveFlowKey }) {
  const { user } = useAuth();
  const loginId = String(user?.loginid1 || user?.LOGINID1 || "");
  const isMhdl = /[a-z]/i.test(String(user?.LOGINID || user?.loginid || ""));
  const companyCode = String(user?.company_code || "");

  const [activeTab, setActiveTab] = useState<LeaveTabKey>(initialTab);
  const [dataByTab, setDataByTab] = useState<Record<LeaveFlowKey, Row[]>>({
    request: [],
    inProgress: [],
    closed: [],
    sentBack: [],
    cancelled: [],
    rejected: [],
  });
  const [counts, setCounts] = useState<Record<LeaveTabKey, number>>({
    request: 0,
    inProgress: 0,
    closed: 0,
    sentBack: 0,
    cancelled: 0,
    rejected: 0,
    all: 0,
  });
  const [loading, setLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [notice, setNotice] = useState<ToastNotice>(null);

  // Page state: "list" shows the grid, "editor" shows the leave form as a full page (like WMS masters),
  // "log" shows the activity log of one request as a full page.
  const [view, setView] = useState<"list" | "editor" | "log">("list");
  const [selectedRow, setSelectedRow] = useState<Row | null>(null);
  const [isReadOnly, setIsReadOnly] = useState(false);

  // Load all tab data and counts
  const loadAllData = useCallback(
    async (showNotice = false) => {
      if (!loginId || !companyCode) {
        setNotice({ type: "error", message: "User login ID or company code is missing." });
        return;
      }
      setLoading(true);
      if (showNotice) setNotice(null);

      try {
        const keys: LeaveFlowKey[] = isMhdl
          ? ["request", "inProgress", "closed", "cancelled", "rejected"]
          : ALL_FLOW_KEYS;
        const results = await Promise.allSettled(
          keys.map((key) =>
            getLeaveFlowBucket({ companyCode, loginId, parameter: tabEndpoints[key], legacy: isMhdl })
          )
        );

        const nextData: Record<LeaveFlowKey, Row[]> = {
          request: [],
          inProgress: [],
          closed: [],
          sentBack: [],
          cancelled: [],
          rejected: [],
        };

        let totalCount = 0;
        const nextCounts: Record<LeaveTabKey, number> = {
          request: 0,
          inProgress: 0,
          closed: 0,
          sentBack: 0,
          cancelled: 0,
          rejected: 0,
          all: 0,
        };

        results.forEach((res, index) => {
          const key = keys[index];
          if (res.status === "fulfilled") {
            const rows = res.value;
            nextData[key] = rows;
            const count = rows.length;
            nextCounts[key] = count;
            totalCount += count;
          } else {
            console.warn(`Failed to load ${key}:`, res.reason);
          }
        });

        nextCounts.all = totalCount;
        setDataByTab(nextData);
        setCounts(nextCounts);
      } catch (error) {
        setNotice({
          type: "error",
          message: error instanceof Error ? error.message : "Unable to load leave requests",
        });
      } finally {
        setLoading(false);
      }
    },
    [loginId, companyCode, isMhdl]
  );

  useEffect(() => {
    void loadAllData(false);
  }, [loadAllData]);

  // Rows currently active based on selected status pill tab
  const currentRows = useMemo(() => {
    if (activeTab === "all") {
      const allRows: Row[] = [];
      const seenIds = new Set<string>();
      ALL_FLOW_KEYS.forEach((k) => {
        dataByTab[k].forEach((row, i) => {
          const id = String(row.REQUEST_NUMBER ?? row.requestNumber ?? `${k}_${i}`);
          if (!seenIds.has(id)) {
            seenIds.add(id);
            allRows.push({ ...row, _inferredTab: k });
          }
        });
      });
      return allRows;
    }
    return dataByTab[activeTab] || [];
  }, [activeTab, dataByTab]);

  const closeEditor = () => {
    setView("list");
    setSelectedRow(null);
    setIsReadOnly(false);
  };

  const handleOpenView = (row: Row) => {
    setSelectedRow(row);
    setIsReadOnly(true);
    setView("editor");
  };

  const handleOpenEdit = (row: Row) => {
    setSelectedRow(row);
    setIsReadOnly(false);
    setView("editor");
  };

  const handleOpenLog = (row: Row) => {
    setSelectedRow(row);
    setIsReadOnly(false);
    setView("log");
  };

  const handleStartNew = () => {
    setSelectedRow(null);
    setIsReadOnly(false);
    setView("editor");
  };

  const handlePrint = (row: Row) => {
    const reqNo = String(row.REQUEST_NUMBER || row.requestNumber || "-");
    const empName = String(row.EMPLOYEE_NAME_DISPLAY || row.EMPLOYEE_NAME || row.employeeName || "-");
    const leaveType = String(row.LEAVE_TYPE_DESC || row.LEAVE_TYPE || "-");
    const startDate = formatDate(row.LEAVE_START_DATE);
    const endDate = formatDate(row.LEAVE_END_DATE);
    const days = String(row.LEAVE_DAYS || "-");
    const reason = String(row.REASON || "-");
    const status = String(row.STATUS || activeTab);

    const printWindow = window.open("", "_blank", "width=800,height=600");
    if (!printWindow) return;
    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>Leave Request - ${reqNo}</title>
          <style>
            body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; padding: 30px; color: #1e293b; }
            .header { border-bottom: 2px solid #00378C; padding-bottom: 12px; margin-bottom: 20px; }
            h2 { color: #00378C; margin: 0 0 6px; font-size: 22px; }
            .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; font-size: 13px; }
            .label { font-weight: bold; color: #64748b; text-transform: uppercase; font-size: 11px; margin-bottom: 2px; }
            .value { font-weight: 500; }
            .box { padding: 10px; border: 1px solid #e2e8f0; border-radius: 6px; background: #f8fafc; }
            @media print { body { padding: 0; } }
          </style>
        </head>
        <body>
          <div class="header">
            <h2>Leave Request Details</h2>
            <div style="font-size: 12px; color: #64748b;">Printed on ${new Date().toLocaleDateString("en-GB")}</div>
          </div>
          <div class="grid">
            <div class="box"><div class="label">Request Number</div><div class="value">${reqNo}</div></div>
            <div class="box"><div class="label">Employee</div><div class="value">${empName}</div></div>
            <div class="box"><div class="label">Leave Type</div><div class="value">${leaveType}</div></div>
            <div class="box"><div class="label">Duration</div><div class="value">${startDate} to ${endDate} (${days} days)</div></div>
            <div class="box" style="grid-column: span 2;"><div class="label">Reason</div><div class="value">${reason}</div></div>
            <div class="box"><div class="label">Status</div><div class="value">${status}</div></div>
          </div>
        </body>
      </html>
    `);
    printWindow.document.close();
    printWindow.focus();
    setTimeout(() => {
      printWindow.print();
    }, 250);
  };

  const columns = useMemo<ColumnDef<Row>[]>(
    () => [
      {
        accessorKey: "REQUEST_NUMBER",
        header: "REQUEST NO",
        size: 130,
        cell: ({ row }) => {
          const reqNo = String(row.original.REQUEST_NUMBER ?? row.original.requestNumber ?? "-");
          return (
            <button
              className="font-semibold text-[#00378C] hover:underline text-left text-[11.5px] cursor-pointer"
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                const tabKey = String(row.original._inferredTab || activeTab);
                if (canReviewLeave(row.original, tabKey)) handleOpenEdit(row.original);
                else handleOpenView(row.original);
              }}
              title="View Leave Request"
            >
              {reqNo}
            </button>
          );
        },
      },
      {
        accessorKey: "REQUEST_DATE",
        header: "DATE",
        size: 100,
        cell: ({ row }) => (
          <span className="text-[11.5px] text-foreground">
            {formatDate(row.original.REQUEST_DATE ?? row.original.requestDate)}
          </span>
        ),
      },
      {
        accessorKey: "EMPLOYEE_NAME",
        header: "EMPLOYEE NAME",
        minSize: 180,
        cell: ({ row }) => {
          const name = String(
            row.original.EMPLOYEE_NAME_DISPLAY ?? row.original.EMPLOYEE_NAME ?? row.original.employeeName ?? "-"
          );
          return (
            <div className="truncate" title={name}>
              <span className="text-[11.5px] text-foreground">{name}</span>
            </div>
          );
        },
      },
      {
        accessorKey: "LEAVE_TYPE_DESC",
        header: "LEAVE TYPE",
        size: 130,
        cell: ({ row }) => (
          <span className="text-[11.5px] text-foreground">
            {String(row.original.LEAVE_TYPE_DESC ?? row.original.LEAVE_TYPE ?? row.original.leaveType ?? "-")}
          </span>
        ),
      },
      {
        accessorKey: "LEAVE_START_DATE",
        header: "START DATE",
        size: 100,
        cell: ({ row }) => (
          <span className="text-[11.5px] text-foreground">
            {formatDate(row.original.LEAVE_START_DATE ?? row.original.leaveStartDate)}
          </span>
        ),
      },
      {
        accessorKey: "LEAVE_END_DATE",
        header: "END DATE",
        size: 100,
        cell: ({ row }) => (
          <span className="text-[11.5px] text-foreground">
            {formatDate(row.original.LEAVE_END_DATE ?? row.original.leaveEndDate)}
          </span>
        ),
      },
      {
        accessorKey: "LEAVE_DAYS",
        header: "DAYS",
        size: 70,
        cell: ({ row }) => (
          <span className="text-[11.5px] text-foreground font-semibold">
            {String(row.original.LEAVE_DAYS ?? row.original.leaveDays ?? "-")}
          </span>
        ),
      },
      {
        accessorKey: "REMARKS",
        header: "REASON",
        minSize: 160,
        cell: ({ row }) => {
          const reason = String(row.original.REMARKS ?? row.original.remarks ?? "-");
          return (
            <div className="truncate" title={reason}>
              <span className="text-[11.5px] text-muted-foreground">{reason}</span>
            </div>
          );
        },
      },
      {
        accessorKey: "STATUS",
        header: "STATUS",
        size: 110,
        cell: ({ row }) => {
          const tabKey = (row.original._inferredTab as LeaveFlowKey) || activeTab;
          const status = String(row.original.STATUS ?? row.original.status ?? getStatusText(tabKey));
          return <span className={statusBadgeClass(status, tabKey)}>{status}</span>;
        },
      },
      {
        accessorKey: "NEXT_ACTION_BY_NAME",
        header: "Next Action By",
        size: 90,
        cell: ({ row }) => (
          <span className="text-[11.5px] text-foreground font-medium">
            {String(row.original.NEXT_ACTION_BY_NAME ?? row.original.next_action_by_name ?? "-")}
          </span>
        ),
      },
      {
        id: "actions",
        header: "ACTIONS",
        size: 140,
        enableColumnFilter: false,
        cell: ({ row }) => {
          const tabKey = (row.original._inferredTab as LeaveFlowKey) || activeTab;
          const isPending = isMhdl
            ? tabKey === "request" || activeTab === "all"
            : canReviewLeave(row.original, tabKey);
          return (
            <div className="flex items-center justify-center gap-1">
              <button
                type="button"
                className="h-6 w-6 grid place-items-center text-slate-500 hover:text-[#00378C] hover:bg-blue-50 rounded-lg transition-colors cursor-pointer"
                title="View Leave Request"
                onClick={(e) => {
                  e.stopPropagation();
                  handleOpenView(row.original);
                }}
              >
                <Eye size={13} />
              </button>
              {isPending && (
                <button
                  type="button"
                  className="h-6 w-6 grid place-items-center text-slate-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors cursor-pointer"
                  title="Review Leave Request"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleOpenEdit(row.original);
                  }}
                >
                  <Pencil size={13} />
                </button>
              )}
              <button
                type="button"
                className="h-6 w-6 grid place-items-center text-slate-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors cursor-pointer"
                title="View Log"
                onClick={(e) => {
                  e.stopPropagation();
                  handleOpenLog(row.original);
                }}
              >
                <History size={13} />
              </button>
              <button
                type="button"
                className="h-6 w-6 grid place-items-center text-slate-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors cursor-pointer"
                title="Print Leave Request"
                onClick={(e) => {
                  e.stopPropagation();
                  handlePrint(row.original);
                }}
              >
                <Printer size={13} />
              </button>
            </div>
          );
        },
      },
    ],
    [activeTab, isMhdl]
  );

  const editorOpen = view === "editor";
  const logOpen = view === "log";

  return (
    <section className="leave-workspace-freight-view grid gap-2">
      {logOpen ? (
        /* ---------- LOG (full page, replaces the list) ---------- */
        <LeaveLogPage
          requestNumber={String(selectedRow?.REQUEST_NUMBER ?? selectedRow?.requestNumber ?? "")}
          loginId={loginId}
          onClose={closeEditor}
        />
      ) : editorOpen ? (
        /* ---------- EDITOR (full page, replaces the list like WMS masters) ---------- */
        <LeaveRequestDialog
          inline
          open
          initialRow={selectedRow}
          readOnly={isReadOnly}
          onClose={closeEditor}
          onSaved={() => void loadAllData(false)}
        />
      ) : (
        <>
          {/* Top Header Row */}
          <div className="flex flex-wrap items-center justify-between gap-3 py-1">
            <div className="flex items-center gap-2.5">
              <h2
                className="text-foreground m-0"
                style={{ fontSize: "18px", letterSpacing: "-0.01em", fontWeight: 600 }}
              >
                HR Request Flow
              </h2>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {notice && (
                <span
                  className={`rounded-md border px-2.5 py-1 text-xs font-medium ${
                    notice.type === "success"
                      ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                      : "border-red-200 bg-red-50 text-red-700"
                  }`}
                >
                  {notice.message}
                </span>
              )}
            </div>
          </div>

          {/* Freight-style Status Pill Tabs */}
          <div className="flex flex-wrap items-center gap-1.5 pb-1">
            {statusTabs
              .filter((tab) => !isMhdl || tab.key !== "sentBack")
              .map((tab) => {
                const count = counts[tab.key] || 0;
                const active = activeTab === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setActiveTab(tab.key)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium transition-all cursor-pointer ${
                      active
                        ? "bg-[#00378C] text-white shadow-sm font-semibold"
                        : "border border-border bg-card text-foreground hover:bg-secondary"
                    }`}
                  >
                    <span>{tab.label}</span>
                    <span
                      className={`rounded-full px-1.5 py-0.2 text-[10px] font-bold ${
                        active ? "bg-white/20 text-white" : "bg-muted text-muted-foreground"
                      }`}
                    >
                      {count}
                    </span>
                  </button>
                );
              })}
          </div>

          {/* Main DataTable */}
          <DataTable
            columns={columns}
            data={currentRows}
            toolbar={
              <button
                type="button"
                onClick={handleStartNew}
                className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-primary text-primary-foreground hover:opacity-90 transition-all text-xs font-medium shadow-sm cursor-pointer"
              >
                <Plus size={14} />
                Add Leave Request
              </button>
            }
            searchValue={searchQuery}
            onSearchChange={setSearchQuery}
            searchPlaceholder="Search request number, employee, leave type, reason..."
            loading={loading}
            height="calc(100dvh - 180px)"
            density="grid"
            enablePagination
            pageSize={25}
            enableExport
            exportFilename={`hr-request-${activeTab}.csv`}
            getRowId={(row, index) =>
              String(row.REQUEST_NUMBER ?? row.requestNumber ?? row.SR_NO ?? index)
            }
            // onRowClick={handleOpenView}
          />
        </>
      )}
    </section>
  );
}

// Backwards-compatible alias so existing imports of the old name keep working.
export { HrRequestFlowPage as HrRequestFlow };

export default HrRequestFlowPage;