// src/pages/hr/Reports/HrEmployeeWiseCostReport.tsx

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

export type HrEmployeeWiseCostReportHandle = {
  run: () => Promise<void>;
  print: () => void;
};

type Props = {
  onClose?: (shouldRefetch?: boolean) => void;
};

const PRINT_IFRAME_ID = "hr-emp-cost-print-iframe";
const REPORT_TITLE = "Employee Wise Cost Report";
const REPORT_URL = "/api/wms/reports/hr/employee-wise-cost/html";

const PARAM_DIVISION_LIST      = "EDUCATION_QUALIFICATION_DIVISION_LIST";
const PARAM_DEPARTMENT_LIST    = "MS_EMP_HR_LEAVE_ENTITLEMENT_DEPARTMENT";
const PARAM_SECTION_LIST       = "EDUCATION_QUALIFICATION_MS_HR_SECTION";
const PARAM_EMPLOYEE_LIST      = "MS_EMP_HR_LEAVE_ENTITLEMENT_EMPLOYEE_LIST";

const PAY_MONTHS = [
  { code: "1", name: "JAN" }, { code: "2", name: "FEB" }, { code: "3", name: "MAR" },
  { code: "4", name: "APR" }, { code: "5", name: "MAY" }, { code: "6", name: "JUN" },
  { code: "7", name: "JUL" }, { code: "8", name: "AUG" }, { code: "9", name: "SEP" },
  { code: "10", name: "OCT" }, { code: "11", name: "NOV" }, { code: "12", name: "DEC" },
];

const SOURCE_OPTIONS = [
  { code: "Payroll", name: "Payroll" },
  { code: "Timesheet", name: "Timesheet" },
  { code: "Both", name: "Both" },
];

const REPORT_TYPES = [
  "Employee Wise Cost",
  "PASI",
  "PASI Comparison",
  "Accrual"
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

export const HrEmployeeWiseCostReport = forwardRef<HrEmployeeWiseCostReportHandle, Props>(
  function HrEmployeeWiseCostReport(_props, ref) {
    const { user } = useAuth() as any;
    const loginid: string = user?.loginId ?? user?.loginid ?? user?.userId ?? user?.username ?? "";
    const companyCode: string = user?.companyCode ?? user?.company_code ?? "";

    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const [reportPreviewOpen, setReportPreviewOpen] = useState(false);
    const [reportHtml, setReportHtml] = useState<string | null>(null);
    const [reportPreviewError, setReportPreviewError] = useState("");

    // Hierarchy Filters
    const [divCode, setDivCode] = useState("");
    const [divDisplay, setDivDisplay] = useState("");
    const [deptCode, setDeptCode] = useState("");
    const [deptDisplay, setDeptDisplay] = useState("");
    const [sectionCode, setSectionCode] = useState("");
    const [sectionDisplay, setSectionDisplay] = useState("");
    const [employeeId, setEmployeeId] = useState("");
    const [employeeDisplay, setEmployeeDisplay] = useState("");

    // New Inputs from Screenshot
    const [payMonth, setPayMonth] = useState<string>(currentMonth());
    const [payYear, setPayYear] = useState<string>(currentYear());
    const [source, setSource] = useState("Payroll");
    const [historyReport, setHistoryReport] = useState(false);
    const [reportType, setReportType] = useState("Employee Wise Cost");

    const loadDivisions = useCallback(async (q?: string) => {
      if (!companyCode) return [];
      const data = await getDynamicLookup(buildPayload(PARAM_DIVISION_LIST, loginid, { code1: companyCode }));
      return matches(data, q);
    }, [companyCode, loginid]);

    const loadDepartments = useCallback(async (q?: string) => {
      if (!companyCode) return [];
      const data = await getDynamicLookup(buildPayload(PARAM_DEPARTMENT_LIST, loginid, { code1: companyCode, code2: divCode || undefined }));
      return matches(data, q);
    }, [companyCode, loginid, divCode]);

    const loadSections = useCallback(async (q?: string) => {
      if (!companyCode) return [];
      const data = await getDynamicLookup(buildPayload(PARAM_SECTION_LIST, loginid, { code1: companyCode, code2: divCode || undefined, code3: deptCode || undefined }));
      return matches(data, q);
    }, [companyCode, loginid, divCode, deptCode]);

    const loadEmployees = useCallback(async (q?: string) => {
      if (!companyCode) return [];
      const data = await getDynamicLookup(buildPayload(PARAM_EMPLOYEE_LIST, loginid, { code1: companyCode, code2: divCode || undefined, code3: deptCode || undefined, code4: sectionCode || undefined }));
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

    const handleDivisionChange = (value: string, row: LookupRow | null) => {
      setDivCode(value); setDivDisplay(row ? `${val(row, "DIV_CODE")} ${val(row, "DIV_NAME")}`.trim() : "");
      setDeptCode(""); setDeptDisplay(""); setSectionCode(""); setSectionDisplay(""); setEmployeeId(""); setEmployeeDisplay("");
    };
    const handleDepartmentChange = (value: string, row: LookupRow | null) => {
      setDeptCode(value); setDeptDisplay(row ? `${val(row, "DEPT_CODE")} ${val(row, "DEPT_NAME")}`.trim() : "");
      setSectionCode(""); setSectionDisplay(""); setEmployeeId(""); setEmployeeDisplay("");
    };
    const handleSectionChange = (value: string, row: LookupRow | null) => {
      setSectionCode(value); setSectionDisplay(row ? `${val(row, "SECTION_CODE")} ${val(row, "SECTION_NAME")}`.trim() : "");
      setEmployeeId(""); setEmployeeDisplay("");
    };
    const handleEmployeeChange = (value: string, row: LookupRow | null) => {
      setEmployeeId(value);
      setEmployeeDisplay(row ? `${val(row, "employee_code", "EMPLOYEE_CODE")} ${val(row, "employee_name", "EMPLOYEE_NAME", "rpt_name", "RPT_NAME")}`.trim() : "");
    };

    const buildReportQuery = () => ({
      company_code: companyCode || "All",
      div_code: divCode || "All",
      dept_code: deptCode || "All",
      section_code: sectionCode || "All",
      employee_id: employeeId || "All",
      pay_month: payMonth,
      pay_year: payYear,
      source: source,
      history_report: historyReport ? "Y" : "N",
      report_type: reportType,
      print: "false",
    });

    const fetchReport = useCallback(async () => {
      setReportHtml(null); setReportPreviewError(""); setReportPreviewOpen(true); setLoading(true); setError("");
      try {
        const qs = new URLSearchParams(buildReportQuery() as any).toString();
        const res = await api.get(`${REPORT_URL}?${qs}`, { responseType: "text" });
        setReportHtml(res.data);
      } catch (e: any) {
        const message = e?.response?.data?.message ?? "Failed to load report.";
        setReportPreviewError(message); setError(message);
      } finally {
        setLoading(false);
      }
    }, [companyCode, divCode, deptCode, sectionCode, employeeId, payMonth, payYear, source, historyReport, reportType]);

    const handleRun = useCallback(async () => {
      if (!companyCode) { setError("Company is required"); return; }
      if (!payMonth) { setError("Pay Month is required"); return; }
      if (!/^\d{4}$/.test(payYear)) { setError("Pay Year must be a 4-digit year"); return; }
      await fetchReport();
    }, [companyCode, payMonth, payYear, fetchReport]);

    useImperativeHandle(ref, () => ({ run: handleRun, print: () => void handleRun() }));

    const handleReset = () => {
      setDivCode(""); setDivDisplay(""); setDeptCode(""); setDeptDisplay("");
      setSectionCode(""); setSectionDisplay(""); setEmployeeId(""); setEmployeeDisplay("");
      setPayMonth(currentMonth()); setPayYear(currentYear()); setSource("Payroll"); 
      setHistoryReport(false); setReportType("Employee Wise Cost"); setError("");
    };

    const closeReportPreview = () => { setReportPreviewOpen(false); setReportHtml(null); setReportPreviewError(""); };
    const handleOpenReportInNewWindow = () => {
      if (!reportHtml) return;
      const blob = new Blob([reportHtml], { type: "text/html;charset=utf-8" });
      const url = window.URL.createObjectURL(blob);
      const win = window.open(url, "_blank");
      if (win) setTimeout(() => window.URL.revokeObjectURL(url), 60_000);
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
      { key: "payMonth", label: "Pay Month", type: "select", options: PAY_MONTHS.map((m) => ({ value: m.code, label: m.name })), colSpan: 3 },
      { key: "payYear", label: "Pay Year", type: "text", colSpan: 3 },
      { key: "source", label: "Source", type: "select", options: SOURCE_OPTIONS.map((o) => ({ value: o.code, label: o.name })), colSpan: 3 },
      { key: "reportType", label: "Report Type", type: "select", options: REPORT_TYPES.map((type) => ({ value: type, label: type })), colSpan: 3 },
      { key: "historyReport", label: "History Report", type: "checkbox", colSpan: 3 },
    ];

    const reportValues = {
      divCode: divCode || "All",
      deptCode: deptCode || "All",
      sectionCode: sectionCode || "All",
      employeeId: employeeId || "All",
      payMonth,
      payYear,
      source,
      reportType,
      historyReport,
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
      } else if (key === "payMonth") setPayMonth(code);
      else if (key === "payYear") setPayYear(selected);
      else if (key === "source") setSource(code);
      else if (key === "reportType") setReportType(code);
      else if (key === "historyReport") setHistoryReport(Boolean(value));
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

export default HrEmployeeWiseCostReport;