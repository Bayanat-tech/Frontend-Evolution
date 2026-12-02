// src/pages/hr/Reports/HrSalaryRegister.tsx
//
// HR Salary Register — mirrors HrRetirementReport.tsx (Freight report layout).
//
// Filter cascade is identical to HrRetirementReport / HREmployeeLeaveEntitlement:
//   Division → Department → Section → Employee
// Company comes from the logged-in user (no company dropdown).
// The report itself is rendered server-side as HTML and shown in NewReportDialog.

import React, {
  useCallback,
  useImperativeHandle,
  useState,
  forwardRef,
} from "react";
import {
  CalendarDays,
  Filter,
  Package,
  UserRound,
  Users,
} from "lucide-react";
import { api } from "../../../api/client";
import {
  DynamicQueryParams,
  getDynamicLookup,
  LookupRow,
} from "../../../api/lookups";
import { ReportFilterHeader } from "../../../components/reports/ReportFilterHeader";
import { Button } from "../../../components/ui/Button";
import { Input } from "../../../components/ui/Input";
import { Select } from "../../../components/ui/Select";
import { LookupField } from "../../../components/ui/LookupField";
import {
  NewReportDialog,
  type ReportFieldConfig,
} from "../../../components/new_report_format";
import { useAuth } from "../../../state/AuthContext";
import {
  findHrReportLookupRow,
  HrEmployeeReportLayout,
  useHrReportLookupOptions,
} from "./HrEmployeeReportLayout";

/* ✅ Expose run()/print() to the parent (header buttons) */
export type HrSalaryRegisterHandle = {
  run: () => Promise<void>;
  print: () => void;
};

type Props = {
  onClose?: (shouldRefetch?: boolean) => void;
};

type ReportMode =
  | "TIMESHEET"
  | "PAYROLL"
  | "VACATION"
  | "SEPARATION"
  | "LEAVE_ENCASHMENT"
  | "ALL";

/* ───────────────────────── constants ───────────────────────── */

const PRINT_IFRAME_ID = "hr-salary-register-print-iframe";
const REPORT_TITLE = "HR Salary Register";
// ⚠️ Must match the backend route that returns the Salary Register HTML.
const SALARY_REGISTER_REPORT_URL = "/api/wms/reports/hr/salary-register/html";

const PAY_MONTHS = [
  { code: "1", name: "JAN" },
  { code: "2", name: "FEB" },
  { code: "3", name: "MAR" },
  { code: "4", name: "APR" },
  { code: "5", name: "MAY" },
  { code: "6", name: "JUN" },
  { code: "7", name: "JUL" },
  { code: "8", name: "AUG" },
  { code: "9", name: "SEP" },
  { code: "10", name: "OCT" },
  { code: "11", name: "NOV" },
  { code: "12", name: "DEC" },
];

const EARN_DED_OPTIONS = [
  { code: "All", name: "All" },
  { code: "Earnings", name: "Earnings" },
  { code: "Deductions", name: "Deductions" },
];

const REPORT_MODES: { key: ReportMode; label: string }[] = [
  { key: "TIMESHEET", label: "Time Sheet" },
  { key: "PAYROLL", label: "Pay Roll" },
  { key: "VACATION", label: "Vacation Settlement" },
  { key: "SEPARATION", label: "Separation" },
  { key: "LEAVE_ENCASHMENT", label: "Leave Encashment" },
  { key: "ALL", label: "All" },
];

/* ───────────────────────── helpers ───────────────────────── */

const currentMonth = (): string => String(new Date().getMonth() + 1);
const currentYear = (): string => String(new Date().getFullYear());

/** Identical to HREmployeeLeaveEntitlement's buildPayload. */
const buildPayload = (
  parameter: string,
  loginid: string,
  extra: Partial<Omit<DynamicQueryParams, "parameter" | "loginid">> = {},
): DynamicQueryParams => ({ parameter, loginid, ...extra });

/** Identical to HREmployeeLeaveEntitlement's `matches`. */
const matches = (rows: LookupRow[], q?: string) => {
  const term = (q || "").trim().toLowerCase();
  if (!term) return rows;
  return rows.filter((r) =>
    Object.values(r).some((v) => String(v ?? "").toLowerCase().includes(term)),
  );
};

/** Identical to HREmployeeLeaveEntitlement's `val`. */
const val = (row: LookupRow | null | undefined, ...keys: string[]): string => {
  if (!row) return "";
  for (const k of keys) {
    const v = row[k] ?? row[k.toUpperCase()] ?? row[k.toLowerCase()];
    if (v != null && String(v).trim() !== "") return String(v).trim();
  }
  return "";
};

/* ───────────────────────── shared styles ───────────────────────── */

function FloatLabel({
  label,
  required,
  children,
  bgColor = "#fff",
}: {
  label: string;
  required?: boolean;
  children: React.ReactNode;
  bgColor?: string;
}) {
  return (
    <div style={{ position: "relative", marginTop: 6 }}>
      <span
        style={{
          position: "absolute",
          top: -8,
          left: 10,
          fontSize: 11,
          color: "#6b7280",
          background: bgColor,
          padding: "0 4px",
          zIndex: 1,
          textTransform: "uppercase",
          letterSpacing: "0.05em",
          fontWeight: 500,
        }}
      >
        {label} {required && <span style={{ color: "#dc2626" }}>*</span>}
      </span>
      {children}
    </div>
  );
}

function SummaryStripItem({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof CalendarDays;
  label: string;
  value: string;
}) {
  return (
    <div className="flex min-w-0 items-center gap-2.5 rounded-lg bg-white px-3.5 py-2">
      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-md bg-primary/10 text-primary">
        <Icon size={14} />
      </span>
      <div className="min-w-0 leading-tight">
        <div className="text-[9.5px] font-bold uppercase tracking-wider text-primary/70">
          {label}
        </div>
        <div className="truncate text-[12.5px] font-semibold text-slate-800" title={value}>
          {value}
        </div>
      </div>
    </div>
  );
}

/* ─────────────────────────────────────────────────────────────
   Main Page
   ───────────────────────────────────────────────────────────── */
export const HrSalaryRegister = forwardRef<HrSalaryRegisterHandle, Props>(
  function HrSalaryRegister(_props, ref) {
    const { user } = useAuth() as any;
    const loginid: string =
      user?.loginId ?? user?.loginid ?? user?.userId ?? user?.username ?? "";
    const companyCode: string =
      user?.companyCode ?? user?.company_code ?? "";

    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");

    const [reportPreviewOpen, setReportPreviewOpen] = useState(false);
    const [reportHtml, setReportHtml] = useState<string | null>(null);
    const [reportPreviewError, setReportPreviewError] = useState("");

    // ── Filter state ─────────────────────────────────────────────────────────
    const [divCode, setDivCode] = useState("");
    const [divDisplay, setDivDisplay] = useState("");
    const [deptCode, setDeptCode] = useState("");
    const [deptDisplay, setDeptDisplay] = useState("");
    const [sectionCode, setSectionCode] = useState("");
    const [sectionDisplay, setSectionDisplay] = useState("");
    const [employeeId, setEmployeeId] = useState("");
    const [employeeCode, setEmployeeCode] = useState("");
    const [employeeDisplay, setEmployeeDisplay] = useState("");

    const [payMonth, setPayMonth] = useState<string>(currentMonth());
    const [payYear, setPayYear] = useState<string>(currentYear());
    const [earnDed, setEarnDed] = useState<string>("All");
    const [historyReport, setHistoryReport] = useState(false);
    const [reportMode, setReportMode] = useState<ReportMode>("PAYROLL");

    // ── Lookup loaders — IDENTICAL STRUCTURE to HrRetirementReport ───────────
    const loadDivisions = useCallback(
      async (q?: string) => {
        if (!companyCode) return [];
        const data = await getDynamicLookup(
          buildPayload("EDUCATION_QUALIFICATION_DIVISION_LIST", loginid, {
            code1: companyCode,
          }),
        );
        return matches(data, q);
      },
      [companyCode, loginid],
    );

    const loadDepartments = useCallback(
      async (q?: string) => {
        if (!companyCode) return [];
        const data = await getDynamicLookup(
          buildPayload("MS_EMP_HR_LEAVE_ENTITLEMENT_DEPARTMENT", loginid, {
            code1: companyCode,
            code2: divCode || undefined,
          }),
        );
        return matches(data, q);
      },
      [companyCode, loginid, divCode],
    );

    const loadSections = useCallback(
      async (q?: string) => {
        if (!companyCode) return [];
        const data = await getDynamicLookup(
          buildPayload("EDUCATION_QUALIFICATION_MS_HR_SECTION", loginid, {
            code1: companyCode,
            code2: divCode || undefined,
            code3: deptCode || undefined,
          }),
        );
        return matches(data, q);
      },
      [companyCode, loginid, divCode, deptCode],
    );

    const loadEmployees = useCallback(
      async (q?: string) => {
        if (!companyCode) return [];
        const data = await getDynamicLookup(
          buildPayload("MS_EMP_HR_LEAVE_ENTITLEMENT_EMPLOYEE_LIST", loginid, {
            code1: companyCode,
            code2: divCode || undefined,
            code3: deptCode || undefined,
            code4: sectionCode || undefined,
          }),
        );
        return matches(data, q);
      },
      [companyCode, loginid, divCode, deptCode, sectionCode],
    );

    const divisionLookup = useHrReportLookupOptions(loadDivisions, ["DIV_CODE"], ["DIV_CODE", "DIV_NAME"], setError);
    const departmentLookup = useHrReportLookupOptions(loadDepartments, ["DEPT_CODE"], ["DEPT_CODE", "DEPT_NAME"], setError);
    const sectionLookup = useHrReportLookupOptions(loadSections, ["SECTION_CODE"], ["SECTION_CODE", "SECTION_NAME"], setError);
    const employeeLookup = useHrReportLookupOptions(loadEmployees, ["EMPLOYEE_CODE"], ["EMPLOYEE_CODE", "RPT_NAME"], setError);

    // ── Selection handlers — IDENTICAL to HrRetirementReport ─────────────────
    const resetMessages = () => {
      setError("");
    };

    const handleDivisionChange = (value: string, row: LookupRow | null) => {
      resetMessages();
      setDivCode(value);
      setDivDisplay(row ? `${val(row, "DIV_CODE")} ${val(row, "DIV_NAME")}`.trim() : "");
      setDeptCode("");
      setDeptDisplay("");
      setSectionCode("");
      setSectionDisplay("");
      setEmployeeId("");
      setEmployeeCode("");
      setEmployeeDisplay("");
    };

    const handleDepartmentChange = (value: string, row: LookupRow | null) => {
      resetMessages();
      setDeptCode(value);
      setDeptDisplay(row ? `${val(row, "DEPT_CODE")} ${val(row, "DEPT_NAME")}`.trim() : "");

      const parentDiv = val(row, "DIV_CODE");
      if (parentDiv) {
        setDivCode(parentDiv);
        setDivDisplay(`${parentDiv} ${val(row, "DIV_NAME")}`.trim() || parentDiv);
      }

      setSectionCode("");
      setSectionDisplay("");
      setEmployeeId("");
      setEmployeeCode("");
      setEmployeeDisplay("");
    };

    const handleSectionChange = (value: string, row: LookupRow | null) => {
      resetMessages();
      setSectionCode(value);
      setSectionDisplay(
        row ? `${val(row, "SECTION_CODE")} ${val(row, "SECTION_NAME")}`.trim() : "",
      );

      const parentDiv = val(row, "DIV_CODE");
      if (parentDiv) {
        setDivCode(parentDiv);
        setDivDisplay(`${parentDiv} ${val(row, "DIV_NAME")}`.trim() || parentDiv);
      }
      const parentDept = val(row, "DEPT_CODE");
      if (parentDept) {
        setDeptCode(parentDept);
        setDeptDisplay(`${parentDept} ${val(row, "DEPT_NAME")}`.trim() || parentDept);
      }

      setEmployeeId("");
      setEmployeeCode("");
      setEmployeeDisplay("");
    };

    const handleEmployeeChange = (value: string, row: LookupRow | null) => {
      resetMessages();
      setEmployeeId(value);
      setEmployeeCode(val(row, "EMPLOYEE_CODE", "employee_code"));

      const code = val(row, "employee_id", "EMPLOYEE_ID", "employee_code", "EMPLOYEE_CODE");
      const name = val(row, "employee_name", "EMPLOYEE_NAME", "rpt_name", "RPT_NAME");
      setEmployeeDisplay(row ? `${code} ${name}`.trim() : "");

      if (row) {
        const empDiv = val(row, "div_code", "DIV_CODE");
        if (empDiv) {
          setDivCode(empDiv);
          setDivDisplay(`${empDiv} ${val(row, "div_name", "DIV_NAME")}`.trim() || empDiv);
        }
        const empDept = val(row, "dept_code", "DEPT_CODE");
        if (empDept) {
          setDeptCode(empDept);
          setDeptDisplay(`${empDept} ${val(row, "dept_name", "DEPT_NAME")}`.trim() || empDept);
        }
        const empSec = val(row, "section_code", "SECTION_CODE");
        if (empSec) {
          setSectionCode(empSec);
          setSectionDisplay(`${empSec} ${val(row, "section_name", "SECTION_NAME")}`.trim() || empSec);
        }
      }
    };

    // ── Build payload for the report endpoint ────────────────────────────────
    const buildReportQuery = () => ({
      company_code: companyCode || "All",
      div_code: divCode || "All",
      dept_code: deptCode || "All",
      section_code: sectionCode || "All",
      employee_code: employeeCode || "All",
      pay_month: payMonth,
      pay_year: payYear,
      earn_ded: earnDed,
      history_report: historyReport ? "Y" : "N",
      report_mode: reportMode,
      print: "false",
    });

    // ── Report fetch ─────────────────────────────────────────────────────────
    const fetchReport = useCallback(async () => {
      setReportHtml(null);
      setReportPreviewError("");
      setReportPreviewOpen(true);
      setLoading(true);
      setError("");

      try {
        const payload = buildReportQuery();
        const qs = new URLSearchParams(payload as any).toString();
        const res = await api.get(`${SALARY_REGISTER_REPORT_URL}?${qs}`, {
          responseType: "text",
        });
        setReportHtml(res.data);
      } catch (e: any) {
        const message =
          e?.response?.data?.message ?? "Failed to load report. Please try again.";
        setReportPreviewError(message);
        setError(message);
      } finally {
        setLoading(false);
      }
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [
      companyCode,
      divCode,
      deptCode,
      sectionCode,
      employeeId,
      payMonth,
      payYear,
      earnDed,
      historyReport,
      reportMode,
    ]);

    const closeReportPreview = () => {
      setReportPreviewOpen(false);
      setReportHtml(null);
      setReportPreviewError("");
    };

    const handleOpenReportInNewWindow = () => {
      if (!reportHtml) return;
      const blob = new Blob([reportHtml], { type: "text/html;charset=utf-8" });
      const url = window.URL.createObjectURL(blob);
      const win = window.open(url, "_blank");
      if (win) {
        setTimeout(() => window.URL.revokeObjectURL(url), 60_000);
      } else {
        window.URL.revokeObjectURL(url);
      }
    };

    const handleDownloadReportPdf = () => {
      if (!reportHtml) return;
      let iframe = document.getElementById(PRINT_IFRAME_ID) as HTMLIFrameElement | null;

      if (!iframe) {
        iframe = document.createElement("iframe");
        iframe.id = PRINT_IFRAME_ID;
        iframe.setAttribute(
          "sandbox",
          "allow-same-origin allow-scripts allow-modals",
        );
        iframe.style.cssText =
          "position:fixed;right:0;bottom:0;width:0;height:0;border:0;opacity:0;pointer-events:none;";
        document.body.appendChild(iframe);
      }

      const doc = iframe.contentDocument || iframe.contentWindow?.document;
      if (!doc) return;

      doc.open();
      doc.write(reportHtml);
      doc.close();

      const doPrint = () => {
        try {
          iframe?.contentWindow?.focus();
          iframe?.contentWindow?.print();
        } catch {
          /* ignore */
        }
      };

      if (iframe.contentDocument?.readyState === "complete") {
        setTimeout(doPrint, 300);
      } else {
        iframe.onload = () => setTimeout(doPrint, 300);
        setTimeout(doPrint, 700);
      }
    };

    const validate = (): string | null => {
      if (!companyCode) return "Company is required";
      if (!payMonth) return "Pay Month is required";
      if (!/^\d{4}$/.test(payYear)) return "Pay Year must be a 4-digit year";
      return null;
    };

    const handleRun = useCallback(async () => {
      const err = validate();
      if (err) {
        setError(err);
        return;
      }
      await fetchReport();
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [companyCode, payMonth, payYear, fetchReport]);

    const handlePrint = useCallback(() => {
      void handleRun();
    }, [handleRun]);

    useImperativeHandle(ref, () => ({
      run: handleRun,
      print: handlePrint,
    }));

    const handleReset = () => {
      setDivCode("");
      setDivDisplay("");
      setDeptCode("");
      setDeptDisplay("");
      setSectionCode("");
      setSectionDisplay("");
      setEmployeeId("");
      setEmployeeCode("");
      setEmployeeDisplay("");
      setPayMonth(currentMonth());
      setPayYear(currentYear());
      setEarnDed("All");
      setHistoryReport(false);
      setReportMode("PAYROLL");
      setError("");
    };

    const reportFields: ReportFieldConfig[] = [
      { key: "divCode", label: "Division", type: "multiselect", options: divisionLookup.options, colSpan: 3 },
      { key: "deptCode", label: "Department", type: "multiselect", options: departmentLookup.options, colSpan: 3 },
      { key: "sectionCode", label: "Section", type: "multiselect", options: sectionLookup.options, colSpan: 3 },
      { key: "employeeId", label: "Employee Code", type: "multiselect", options: employeeLookup.options, colSpan: 3 },
      {
        key: "payMonth",
        label: "Pay Month",
        type: "select",
        colSpan: 3,
        options: PAY_MONTHS.map((month) => ({ value: month.code, label: month.name })),
      },
      { key: "payYear", label: "Pay Year", type: "text", colSpan: 3 },
      {
        key: "earnDed",
        label: "Earn / Ded",
        type: "select",
        colSpan: 3,
        options: EARN_DED_OPTIONS.map((option) => ({ value: option.code, label: option.name })),
      },
      {
        key: "reportMode",
        label: "Report Type",
        type: "select",
        colSpan: 3,
        options: REPORT_MODES.map((mode) => ({ value: mode.key, label: mode.label })),
      },
      { key: "historyReport", label: "History Report", type: "checkbox", placeholder: "Include history", colSpan: 3 },
    ];
    const reportValues = {
      divCode: divCode || "All",
      deptCode: deptCode || "All",
      sectionCode: sectionCode || "All",
      employeeId: employeeCode || "All",
      payMonth,
      payYear,
      earnDed,
      reportMode,
      historyReport,
    };
    const handleFilterChange = (key: string, value: any) => {
      const selected = Array.isArray(value) ? String(value[0] ?? "All") : String(value ?? "");
      const code = selected === "All" ? "" : selected;
      if (key === "divCode") handleDivisionChange(code, findHrReportLookupRow(divisionLookup.rows, code, ["DIV_CODE"]));
      else if (key === "deptCode") handleDepartmentChange(code, findHrReportLookupRow(departmentLookup.rows, code, ["DEPT_CODE"]));
      else if (key === "sectionCode") handleSectionChange(code, findHrReportLookupRow(sectionLookup.rows, code, ["SECTION_CODE"]));
      else if (key === "employeeId") handleEmployeeChange(code, findHrReportLookupRow(employeeLookup.rows, code, ["EMPLOYEE_CODE"]));
      else if (key === "payMonth") setPayMonth(value);
      else if (key === "payYear") setPayYear(value);
      else if (key === "earnDed") setEarnDed(value);
      else if (key === "reportMode") setReportMode(value as ReportMode);
      else if (key === "historyReport") setHistoryReport(value);
      setError("");
    };
    const optionsLoading =
      divisionLookup.loading ||
      departmentLookup.loading ||
      sectionLookup.loading ||
      employeeLookup.loading;

    const labelFor = (v: string | undefined): string => v || "All";
    const divShow = labelFor(divDisplay);
    const deptShow = labelFor(deptDisplay);
    const sectShow = labelFor(sectionDisplay);
    const empShow = labelFor(employeeDisplay);
    const periodShow = `${
      PAY_MONTHS.find((m) => m.code === payMonth)?.name ?? payMonth
    } ${payYear}`;

    // Changed BG to white to remove the grey/dark container background
    const BG = "#ffffff";

    // ── UI ────────────────────────────────────────────────────────────────────
    return (
      <>
        <HrEmployeeReportLayout
          title={REPORT_TITLE}
          fields={reportFields}
          values={reportValues}
          onChange={handleFilterChange}
          onClearAll={handleReset}
          onGenerate={() => void handleRun()}
          loading={loading}
          optionsLoading={optionsLoading}
          error={error || null}
          onClearError={() => setError("")}
        />
        <NewReportDialog
          open={reportPreviewOpen}
          onClose={closeReportPreview}
          title={REPORT_TITLE}
          htmlContent={reportHtml}
          loading={loading}
          error={reportPreviewError || null}
          onOpenInNewWindow={handleOpenReportInNewWindow}
          onDownloadPdf={handleDownloadReportPdf}
        />
      </>
    );
  },
);

export default HrSalaryRegister;