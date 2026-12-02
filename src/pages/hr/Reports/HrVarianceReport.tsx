// src/pages/hr/Reports/HrVarianceReport.tsx

import React, {
  useCallback,
  useImperativeHandle,
  useState,
  forwardRef,
} from "react";
import { api } from "../../../api/client";
import { DynamicQueryParams, getDynamicLookup, LookupRow } from "../../../api/lookups";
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

export type HrVarianceReportHandle = {
  run: () => Promise<void>;
  print: () => void;
};

type Props = {
  onClose?: (shouldRefetch?: boolean) => void;
};

const PRINT_IFRAME_ID = "hr-variance-report-print-iframe";
const REPORT_TITLE = "HR Payroll Comparison & Variance Report";
// Replace this with your actual backend route for the variance report
const VARIANCE_REPORT_URL = "/api/wms/reports/hr/variance-report/html"; 

const PAY_MONTHS = [
  { code: "1", name: "JAN" }, { code: "2", name: "FEB" }, { code: "3", name: "MAR" },
  { code: "4", name: "APR" }, { code: "5", name: "MAY" }, { code: "6", name: "JUN" },
  { code: "7", name: "JUL" }, { code: "8", name: "AUG" }, { code: "9", name: "SEP" },
  { code: "10", name: "OCT" }, { code: "11", name: "NOV" }, { code: "12", name: "DEC" },
];

const currentMonth = (): string => String(new Date().getMonth() + 1);
const currentYear = (): string => String(new Date().getFullYear());

const buildPayload = (
  parameter: string,
  loginid: string,
  extra: Partial<Omit<DynamicQueryParams, "parameter" | "loginid">> = {},
): DynamicQueryParams => ({ parameter, loginid, ...extra });

const matches = (rows: LookupRow[], q?: string) => {
  const term = (q || "").trim().toLowerCase();
  if (!term) return rows;
  return rows.filter((r) => Object.values(r).some((v) => String(v ?? "").toLowerCase().includes(term)));
};

const val = (row: LookupRow | null | undefined, ...keys: string[]): string => {
  if (!row) return "";
  for (const k of keys) {
    const v = row[k] ?? row[k.toUpperCase()] ?? row[k.toLowerCase()];
    if (v != null && String(v).trim() !== "") return String(v).trim();
  }
  return "";
};

export const HrVarianceReport = forwardRef<HrVarianceReportHandle, Props>(
  function HrVarianceReport(_props, ref) {
    const { user } = useAuth() as any;
    const loginid: string = user?.loginId ?? user?.loginid ?? user?.userId ?? user?.username ?? "";
    const companyCode: string = user?.companyCode ?? user?.company_code ?? "";

    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const [reportPreviewOpen, setReportPreviewOpen] = useState(false);
    const [reportHtml, setReportHtml] = useState<string | null>(null);
    const [reportPreviewError, setReportPreviewError] = useState("");

    // Filter State
    const [divCode, setDivCode] = useState("");
    const [divDisplay, setDivDisplay] = useState("");
    const [deptCode, setDeptCode] = useState("");
    const [deptDisplay, setDeptDisplay] = useState("");
    const [sectionCode, setSectionCode] = useState("");
    const [sectionDisplay, setSectionDisplay] = useState("");
    const [employeeId, setEmployeeId] = useState("");
    const [employeeDisplay, setEmployeeDisplay] = useState("");

    // New specific states from your screenshot
    const [currentPayMonth, setCurrentPayMonth] = useState<string>(currentMonth());
    const [previousPayMonth, setPreviousPayMonth] = useState<string>(String(Number(currentMonth()) - 1 || 12));
    const [payYear, setPayYear] = useState<string>(currentYear());
    
    const [reportType, setReportType] = useState<"Payroll comparison" | "Salary Amendment">("Payroll comparison");
    const [historyReport, setHistoryReport] = useState(false);
    const [showDifferenceOnly, setShowDifferenceOnly] = useState(false);

    const loadDivisions = useCallback(async (q?: string) => {
      if (!companyCode) return [];
      const data = await getDynamicLookup(buildPayload("EDUCATION_QUALIFICATION_DIVISION_LIST", loginid, { code1: companyCode }));
      return matches(data, q);
    }, [companyCode, loginid]);

    const loadDepartments = useCallback(async (q?: string) => {
      if (!companyCode) return [];
      const data = await getDynamicLookup(buildPayload("MS_EMP_HR_LEAVE_ENTITLEMENT_DEPARTMENT", loginid, { code1: companyCode, code2: divCode || undefined }));
      return matches(data, q);
    }, [companyCode, loginid, divCode]);

    const loadSections = useCallback(async (q?: string) => {
      if (!companyCode) return [];
      const data = await getDynamicLookup(buildPayload("EDUCATION_QUALIFICATION_MS_HR_SECTION", loginid, { code1: companyCode, code2: divCode || undefined, code3: deptCode || undefined }));
      return matches(data, q);
    }, [companyCode, loginid, divCode, deptCode]);

    const loadEmployees = useCallback(async (q?: string) => {
      if (!companyCode) return [];
      const data = await getDynamicLookup(buildPayload("MS_EMP_HR_LEAVE_ENTITLEMENT_EMPLOYEE_LIST", loginid, { code1: companyCode, code2: divCode || undefined, code3: deptCode || undefined, code4: sectionCode || undefined }));
      return matches(data, q);
    }, [companyCode, loginid, divCode, deptCode, sectionCode]);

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

    const resetMessages = () => setError("");

    const handleDivisionChange = (value: string, row: LookupRow | null) => {
      resetMessages(); setDivCode(value); setDivDisplay(row ? `${val(row, "DIV_CODE")} ${val(row, "DIV_NAME")}`.trim() : "");
      setDeptCode(""); setDeptDisplay(""); setSectionCode(""); setSectionDisplay(""); setEmployeeId(""); setEmployeeDisplay("");
    };
    const handleDepartmentChange = (value: string, row: LookupRow | null) => {
      resetMessages(); setDeptCode(value); setDeptDisplay(row ? `${val(row, "DEPT_CODE")} ${val(row, "DEPT_NAME")}`.trim() : "");
      const parentDiv = val(row, "DIV_CODE"); if (parentDiv) { setDivCode(parentDiv); setDivDisplay(`${parentDiv} ${val(row, "DIV_NAME")}`.trim() || parentDiv); }
      setSectionCode(""); setSectionDisplay(""); setEmployeeId(""); setEmployeeDisplay("");
    };
    const handleSectionChange = (value: string, row: LookupRow | null) => {
      resetMessages(); setSectionCode(value); setSectionDisplay(row ? `${val(row, "SECTION_CODE")} ${val(row, "SECTION_NAME")}`.trim() : "");
      const parentDiv = val(row, "DIV_CODE"); if (parentDiv) { setDivCode(parentDiv); setDivDisplay(`${parentDiv} ${val(row, "DIV_NAME")}`.trim() || parentDiv); }
      const parentDept = val(row, "DEPT_CODE"); if (parentDept) { setDeptCode(parentDept); setDeptDisplay(`${parentDept} ${val(row, "DEPT_NAME")}`.trim() || parentDept); }
      setEmployeeId(""); setEmployeeDisplay("");
    };
    const handleEmployeeChange = (value: string, row: LookupRow | null) => {
      resetMessages(); setEmployeeId(value);
      setEmployeeDisplay(row ? `${val(row, "employee_code", "EMPLOYEE_CODE")} ${val(row, "employee_name", "EMPLOYEE_NAME", "rpt_name", "RPT_NAME")}`.trim() : "");
      if (row) {
        const empDiv = val(row, "div_code", "DIV_CODE"); if (empDiv) { setDivCode(empDiv); setDivDisplay(`${empDiv} ${val(row, "div_name", "DIV_NAME")}`.trim() || empDiv); }
        const empDept = val(row, "dept_code", "DEPT_CODE"); if (empDept) { setDeptCode(empDept); setDeptDisplay(`${empDept} ${val(row, "dept_name", "DEPT_NAME")}`.trim() || empDept); }
        const empSec = val(row, "section_code", "SECTION_CODE"); if (empSec) { setSectionCode(empSec); setSectionDisplay(`${empSec} ${val(row, "section_name", "SECTION_NAME")}`.trim() || empSec); }
      }
    };

    const buildReportQuery = () => ({
      company_code: companyCode || "All",
      div_code: divCode || "All",
      dept_code: deptCode || "All",
      section_code: sectionCode || "All",
      employee_code: employeeId || "All",
      curr_pay_month: currentPayMonth,
      prev_pay_month: previousPayMonth,
      pay_year: payYear,
      report_type: reportType === "Payroll comparison" ? "PAYROLL" : "AMENDMENT",
      history_report: historyReport ? "Y" : "N",
      as_difference_only: showDifferenceOnly ? "Y" : "N",
      print: "false",
    });

    const fetchReport = useCallback(async () => {
      setReportHtml(null); setReportPreviewError(""); setReportPreviewOpen(true); setLoading(true); setError("");
      try {
        const qs = new URLSearchParams(buildReportQuery() as any).toString();
        const res = await api.get(`${VARIANCE_REPORT_URL}?${qs}`, { responseType: "text" });
        setReportHtml(res.data);
      } catch (e: any) {
        const message = e?.response?.data?.message ?? "Failed to load report. Please try again.";
        setReportPreviewError(message); setError(message);
      } finally {
        setLoading(false);
      }
    }, [companyCode, divCode, deptCode, sectionCode, employeeId, currentPayMonth, previousPayMonth, payYear, reportType, historyReport, showDifferenceOnly]);

    const validate = (): string | null => {
      if (!companyCode) return "Company is required";
      if (!currentPayMonth || !previousPayMonth) return "Both Pay Months are required";
      if (!/^\d{4}$/.test(payYear)) return "Pay Year must be a 4-digit year";
      return null;
    };

    const handleRun = useCallback(async () => {
      const err = validate();
      if (err) { setError(err); return; }
      await fetchReport();
    }, [fetchReport]);

    useImperativeHandle(ref, () => ({
      run: handleRun,
      print: () => void handleRun(),
    }));

    const handleReset = () => {
      setDivCode(""); setDivDisplay(""); setDeptCode(""); setDeptDisplay("");
      setSectionCode(""); setSectionDisplay(""); setEmployeeId(""); setEmployeeDisplay("");
      setCurrentPayMonth(currentMonth()); setPreviousPayMonth(String(Number(currentMonth()) - 1 || 12));
      setPayYear(currentYear()); setReportType("Payroll comparison"); setHistoryReport(false); setShowDifferenceOnly(false); setError("");
    };

    const closeReportPreview = () => { setReportPreviewOpen(false); setReportHtml(null); setReportPreviewError(""); };
    const handleOpenReportInNewWindow = () => {
      if (!reportHtml) return;
      const blob = new Blob([reportHtml], { type: "text/html;charset=utf-8" });
      const url = window.URL.createObjectURL(blob);
      const win = window.open(url, "_blank");
      if (win) setTimeout(() => window.URL.revokeObjectURL(url), 60_000);
      else window.URL.revokeObjectURL(url);
    };

    const handleDownloadReportPdf = () => {
      if (!reportHtml) return;
      let iframe = document.getElementById(PRINT_IFRAME_ID) as HTMLIFrameElement | null;
      if (!iframe) {
        iframe = document.createElement("iframe"); iframe.id = PRINT_IFRAME_ID;
        iframe.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0;opacity:0;pointer-events:none;";
        document.body.appendChild(iframe);
      }
      const doc = iframe.contentDocument || iframe.contentWindow?.document;
      if (!doc) return;
      doc.open(); doc.write(reportHtml); doc.close();
      const doPrint = () => { try { iframe?.contentWindow?.focus(); iframe?.contentWindow?.print(); } catch {} };
      if (iframe.contentDocument?.readyState === "complete") setTimeout(doPrint, 300);
      else { iframe.onload = () => setTimeout(doPrint, 300); setTimeout(doPrint, 700); }
    };

    const reportFields: ReportFieldConfig[] = [
      { key: "divCode", label: "Division", type: "multiselect", options: divisionLookup.options, colSpan: 3 },
      { key: "deptCode", label: "Department", type: "multiselect", options: departmentLookup.options, colSpan: 3 },
      { key: "sectionCode", label: "Section", type: "multiselect", options: sectionLookup.options, colSpan: 3 },
      { key: "employeeId", label: "Employee", type: "multiselect", options: employeeLookup.options, colSpan: 3 },
      {
        key: "currentPayMonth",
        label: "Current Pay Month",
        type: "select",
        required: true,
        colSpan: 3,
        options: PAY_MONTHS.map((month) => ({ value: month.code, label: month.name })),
      },
      {
        key: "previousPayMonth",
        label: "Previous Pay Month",
        type: "select",
        required: true,
        colSpan: 3,
        options: PAY_MONTHS.map((month) => ({ value: month.code, label: month.name })),
      },
      { key: "payYear", label: "Pay Year", type: "text", required: true, colSpan: 3 },
      {
        key: "reportType",
        label: "Report Type",
        type: "select",
        colSpan: 3,
        options: [
          { value: "Payroll comparison", label: "Payroll Comparison" },
          { value: "Salary Amendment", label: "Salary Amendment" },
        ],
      },
      { key: "historyReport", label: "History Report", type: "checkbox", colSpan: 3 },
      { key: "showDifferenceOnly", label: "Show Difference Only", type: "checkbox", colSpan: 3 },
    ];

    const reportValues = {
      divCode: divCode || "All",
      deptCode: deptCode || "All",
      sectionCode: sectionCode || "All",
      employeeId: employeeId || "All",
      currentPayMonth,
      previousPayMonth,
      payYear,
      reportType,
      historyReport,
      showDifferenceOnly,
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
      } else if (key === "currentPayMonth") setCurrentPayMonth(code);
      else if (key === "previousPayMonth") setPreviousPayMonth(code);
      else if (key === "payYear") setPayYear(selected);
      else if (key === "reportType") setReportType(selected as "Payroll comparison" | "Salary Amendment");
      else if (key === "historyReport") setHistoryReport(Boolean(value));
      else if (key === "showDifferenceOnly") setShowDifferenceOnly(Boolean(value));
      setError("");
    };

    const optionsLoading =
      divisionLookup.loading ||
      departmentLookup.loading ||
      sectionLookup.loading ||
      employeeLookup.loading;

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

export default HrVarianceReport;