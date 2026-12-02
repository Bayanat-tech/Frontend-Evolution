// src/pages/hr/Reports/HrRetirementReport.tsx
//
// HR Retirement Report — full-width page matching Freight Revenue layout.
//
// Filter dropdowns follow the SAME pattern as HREmployeeLeaveEntitlement.tsx.
// This page intentionally mirrors that file's structure field-for-field so the
// cascade behaves identically (Division → Department → Section → Employee).
//
// Lookup parameter names:
//   • Division   → EDUCATION_QUALIFICATION_DIVISION_LIST
//                  (code1 = company)                              → div_code, div_name
//   • Department → MS_EMP_HR_LEAVE_ENTITLEMENT_DEPARTMENT
//                  (code1 = company, code2 = div_code)            → dept_code, dept_name
//   • Section    → EDUCATION_QUALIFICATION_MS_HR_SECTION
//                  (code1 = company, code2 = div_code, code3 = dept_code)
//                                                                 → section_code, section_name
//   • Employee   → MS_EMP_HR_LEAVE_ENTITLEMENT_EMPLOYEE_LIST
//                  (code1 = company, code2 = div_code, code3 = dept_code, code4 = section_code)
//                  DIV / DEPT / SECTION are all OPTIONAL in this proc, so the
//                  employee list loads with any combination of filters
//                                                                 → EMPLOYEE_ID, EMPLOYEE_CODE, RPT_NAME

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
export type HrRetirementReportHandle = {
  run: () => Promise<void>;
  print: () => void;
};

type Props = {
  onClose?: (shouldRefetch?: boolean) => void;
};

/* ───────────────────────── constants ───────────────────────── */

const PRINT_IFRAME_ID = "hr-retirement-report-print-iframe";
const REPORT_TITLE = "HR Retirement Report";
const RETIREMENT_REPORT_URL = "/api/wms/reports/hr/retirement/html";

/* ───────────────────────── helpers ───────────────────────── */

const firstOfYear = (): string => {
  const now = new Date();
  return `${now.getFullYear() - 20}-01-01`;
};
const lastOfYear = (): string => {
  const now = new Date();
  return `${now.getFullYear() + 60}-12-31`;
};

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
export const HrRetirementReport = forwardRef<HrRetirementReportHandle, Props>(
  function HrRetirementReport(_props, ref) {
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
    const [employeeDisplay, setEmployeeDisplay] = useState("");

    const [fromDate, setFromDate] = useState<string>(firstOfYear());
    const [toDate, setToDate] = useState<string>(lastOfYear());

    // ── Lookup loaders — IDENTICAL STRUCTURE to HREmployeeLeaveEntitlement ───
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

    // Employee list uses the Leave Entitlement proc: DIV / DEPT / SECTION are
    // all optional there, so employees load with any filter combination.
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

    const divisionLookup = useHrReportLookupOptions(
      loadDivisions,
      ["DIV_CODE"],
      ["DIV_CODE", "DIV_NAME"],
      setError,
    );
    const departmentLookup = useHrReportLookupOptions(
      loadDepartments,
      ["DEPT_CODE"],
      ["DEPT_CODE", "DEPT_NAME"],
      setError,
    );
    const sectionLookup = useHrReportLookupOptions(
      loadSections,
      ["SECTION_CODE"],
      ["SECTION_CODE", "SECTION_NAME"],
      setError,
    );
    const employeeLookup = useHrReportLookupOptions(
      loadEmployees,
      ["EMPLOYEE_ID"],
      ["EMPLOYEE_CODE", "RPT_NAME"],
      setError,
    );

    // ── Selection handlers — IDENTICAL to HREmployeeLeaveEntitlement ─────────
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
      setEmployeeDisplay("");
    };

    const handleEmployeeChange = (value: string, row: LookupRow | null) => {
      resetMessages();
      setEmployeeId(value);

      // Leave Entitlement proc returns EMPLOYEE_CODE + RPT_NAME (uppercase).
      // Read both cases tolerantly.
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
      employee_code: employeeId || "All",
      from_date: fromDate || "",
      to_date: toDate || "",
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
        const res = await api.get(`${RETIREMENT_REPORT_URL}?${qs}`, {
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
    }, [companyCode, divCode, deptCode, sectionCode, employeeId, fromDate, toDate]);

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
      if (!fromDate) return "Retirement From date is required";
      if (!toDate) return "Retirement To date is required";
      if (new Date(fromDate) > new Date(toDate))
        return "'From Date' cannot be greater than 'To Date'";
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
    }, [fromDate, toDate, fetchReport]);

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
      setEmployeeDisplay("");
      setFromDate(firstOfYear());
      setToDate(lastOfYear());
      setError("");
    };

    const reportFields: ReportFieldConfig[] = [
      { key: "divCode", label: "Division", type: "multiselect", options: divisionLookup.options, colSpan: 3 },
      { key: "deptCode", label: "Department", type: "multiselect", options: departmentLookup.options, colSpan: 3 },
      { key: "sectionCode", label: "Section", type: "multiselect", options: sectionLookup.options, colSpan: 3 },
      { key: "employeeId", label: "Employee", type: "multiselect", options: employeeLookup.options, colSpan: 3 },
      { key: "fromDate", label: "From", type: "date", required: true, colSpan: 3 },
      { key: "toDate", label: "To", type: "date", required: true, colSpan: 3 },
    ];
    const reportValues = {
      divCode: divCode || "All",
      deptCode: deptCode || "All",
      sectionCode: sectionCode || "All",
      employeeId: employeeId || "All",
      fromDate,
      toDate,
    };
    const handleFilterChange = (key: string, value: any) => {
      const selected = Array.isArray(value) ? String(value[0] ?? "All") : String(value ?? "");
      const code = selected === "All" ? "" : selected;
      if (key === "divCode") {
        handleDivisionChange(code, findHrReportLookupRow(divisionLookup.rows, code, ["DIV_CODE"]));
      } else if (key === "deptCode") {
        handleDepartmentChange(code, findHrReportLookupRow(departmentLookup.rows, code, ["DEPT_CODE"]));
      } else if (key === "sectionCode") {
        handleSectionChange(code, findHrReportLookupRow(sectionLookup.rows, code, ["SECTION_CODE"]));
      } else if (key === "employeeId") {
        handleEmployeeChange(code, findHrReportLookupRow(employeeLookup.rows, code, ["EMPLOYEE_ID"]));
      } else if (key === "fromDate") {
        setFromDate(value);
        setError("");
      } else if (key === "toDate") {
        setToDate(value);
        setError("");
      }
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

export default HrRetirementReport;