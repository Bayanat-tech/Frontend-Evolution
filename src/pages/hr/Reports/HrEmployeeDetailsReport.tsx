// src/pages/hr/Reports/HrEmployeeDetailsReport.tsx

import React, {
  useCallback,
  useImperativeHandle,
  useState,
  forwardRef,
} from "react";
import { CalendarDays, Filter, Package, UserRound, Users } from "lucide-react";
import { api } from "../../../api/client";
import { DynamicQueryParams, getDynamicLookup, LookupRow } from "../../../api/lookups";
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

export type HrEmployeeDetailsReportHandle = {
  run: () => Promise<void>;
  print: () => void;
};

type Props = {
  onClose?: (shouldRefetch?: boolean) => void;
};

const PRINT_IFRAME_ID = "hr-employee-details-print-iframe";
const REPORT_TITLE = "HR Employee Details Report";
const REPORT_URL = "/api/wms/reports/hr/employee-details/html";

const EMP_STATUS_OPTIONS = [
  { code: "All", name: "All" },
  { code: "C", name: "Confirmed" },
  { code: "P", name: "Probation" },
  { code: "S", name: "Separated" },
];

// ── Lookup Parameter Names (Matching Labour Card) ─────────────
const PARAM_DIVISION_LIST      = "EDUCATION_QUALIFICATION_DIVISION_LIST";
const PARAM_DEPARTMENT_LIST    = "MS_EMP_HR_LEAVE_ENTITLEMENT_DEPARTMENT";
const PARAM_SECTION_LIST       = "EDUCATION_QUALIFICATION_MS_HR_SECTION";
const PARAM_GRADE_LIST         = "MST_HR_MS_HR_Grade_Page";          
const PARAM_DESIGNATION_LIST   = "MST_HR_MS_HR_DESIGNATION_LIST";    
const PARAM_EMPLOYEE_LIST      = "MS_EMP_HR_LEAVE_ENTITLEMENT_EMPLOYEE_LIST";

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

function FloatLabel({ label, required, children, bgColor = "#fff" }: { label: string; required?: boolean; children: React.ReactNode; bgColor?: string; }) {
  return (
    <div style={{ position: "relative", marginTop: 6 }}>
      <span style={{ position: "absolute", top: -8, left: 10, fontSize: 11, color: "#6b7280", background: bgColor, padding: "0 4px", zIndex: 1, textTransform: "uppercase", letterSpacing: "0.05em", fontWeight: 500 }}>
        {label} {required && <span style={{ color: "#dc2626" }}>*</span>}
      </span>
      {children}
    </div>
  );
}

function SummaryStripItem({ icon: Icon, label, value }: { icon: typeof CalendarDays; label: string; value: string; }) {
  return (
    <div className="flex min-w-0 items-center gap-2.5 rounded-lg bg-white px-3.5 py-2">
      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-md bg-primary/10 text-primary">
        <Icon size={14} />
      </span>
      <div className="min-w-0 leading-tight">
        <div className="text-[9.5px] font-bold uppercase tracking-wider text-primary/70">{label}</div>
        <div className="truncate text-[12.5px] font-semibold text-slate-800" title={value}>{value}</div>
      </div>
    </div>
  );
}

export const HrEmployeeDetailsReport = forwardRef<HrEmployeeDetailsReportHandle, Props>(
  function HrEmployeeDetailsReport(_props, ref) {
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
    const [gradeCode, setGradeCode] = useState("");
    const [gradeDisplay, setGradeDisplay] = useState("");
    const [desgCode, setDesgCode] = useState("");
    const [desgDisplay, setDesgDisplay] = useState("");
    const [employeeId, setEmployeeId] = useState("");
    const [employeeDisplay, setEmployeeDisplay] = useState("");

    // Specific inputs
    const [joinFrom, setJoinFrom] = useState("");
    const [joinTo, setJoinTo] = useState("");
    const [empStatus, setEmpStatus] = useState("Confirmed");
    const [empAmendment, setEmpAmendment] = useState(false);

    // Lookups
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

    // Grade Lookup (with fallback)
    const loadGrades = useCallback(async (q?: string) => {
      if (!companyCode) return [];
      let data: LookupRow[] = [];
      try {
        data = await getDynamicLookup(buildPayload(PARAM_GRADE_LIST, loginid, { code1: companyCode }));
      } catch { data = []; }
      
      if (!data || data.length === 0) {
        try {
          data = await getDynamicLookup(buildPayload("EDUCATION_QUALIFICATION_GRADE_LIST", loginid, { code1: companyCode }));
        } catch { data = []; }
      }
      return matches(data, q);
    }, [companyCode, loginid]);

    // Designation Lookup (with fallback)
    const loadDesignations = useCallback(async (q?: string) => {
      if (!companyCode) return [];
      let data: LookupRow[] = [];
      try {
        data = await getDynamicLookup(buildPayload(PARAM_DESIGNATION_LIST, loginid, { code1: companyCode }));
      } catch { data = []; }
      
      if (!data || data.length === 0) {
        try {
          data = await getDynamicLookup(buildPayload("EDUCATION_QUALIFICATION_DESIGNATION_LIST", loginid, { code1: companyCode }));
        } catch { data = []; }
      }
      return matches(data, q);
    }, [companyCode, loginid]);

    const loadEmployees = useCallback(async (q?: string) => {
      if (!companyCode) return [];
      const data = await getDynamicLookup(buildPayload(PARAM_EMPLOYEE_LIST, loginid, { code1: companyCode, code2: divCode || undefined, code3: deptCode || undefined, code4: sectionCode || undefined }));
      return matches(data, q);
    }, [companyCode, loginid, divCode, deptCode, sectionCode]);

    const divisionLookup = useHrReportLookupOptions(loadDivisions, ["DIV_CODE"], ["DIV_CODE", "DIV_NAME"], setError);
    const departmentLookup = useHrReportLookupOptions(loadDepartments, ["DEPT_CODE"], ["DEPT_CODE", "DEPT_NAME"], setError);
    const sectionLookup = useHrReportLookupOptions(loadSections, ["SECTION_CODE"], ["SECTION_CODE", "SECTION_NAME"], setError);
    const gradeLookup = useHrReportLookupOptions(loadGrades, ["GRADE_CODE"], ["GRADE_CODE", "GRADE_NAME"], setError);
    const designationLookup = useHrReportLookupOptions(loadDesignations, ["DESG_CODE"], ["DESG_CODE", "DESG_NAME"], setError);
    const employeeLookup = useHrReportLookupOptions(loadEmployees, ["EMPLOYEE_ID"], ["EMPLOYEE_CODE", "RPT_NAME"], setError);

    // Handlers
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
    const handleGradeChange = (value: string, row: LookupRow | null) => {
      setGradeCode(value); setGradeDisplay(row ? `${val(row, "GRADE_CODE")} ${val(row, "GRADE_NAME")}`.trim() : "");
    };
    const handleDesgChange = (value: string, row: LookupRow | null) => {
      setDesgCode(value); setDesgDisplay(row ? `${val(row, "DESG_CODE")} ${val(row, "DESG_NAME")}`.trim() : "");
    };
    const handleEmployeeChange = (value: string, row: LookupRow | null) => {
      setEmployeeId(value);
      setEmployeeDisplay(row ? `${val(row, "employee_code", "EMPLOYEE_CODE")} ${val(row, "employee_name", "EMPLOYEE_NAME", "rpt_name", "RPT_NAME")}`.trim() : "");
    };

    const reportFields: ReportFieldConfig[] = [
      { key: "divCode", label: "Division", type: "multiselect", options: divisionLookup.options, colSpan: 3 },
      { key: "deptCode", label: "Department", type: "multiselect", options: departmentLookup.options, colSpan: 3 },
      { key: "sectionCode", label: "Section", type: "multiselect", options: sectionLookup.options, colSpan: 3 },
      { key: "gradeCode", label: "Grade", type: "multiselect", options: gradeLookup.options, colSpan: 3 },
      { key: "desgCode", label: "Designation", type: "multiselect", options: designationLookup.options, colSpan: 3 },
      { key: "employeeId", label: "Employee Code", type: "multiselect", options: employeeLookup.options, colSpan: 3 },
      { key: "joinFrom", label: "Join Date Range", type: "daterange", toKey: "joinTo", colSpan: 6 },
      {
        key: "empStatus",
        label: "Employee Status",
        type: "select",
        colSpan: 3,
        options: EMP_STATUS_OPTIONS.map((option) => ({ value: option.name, label: option.name })),
      },
      { key: "empAmendment", label: "Employee Amendment", type: "checkbox", placeholder: "Include amendments", colSpan: 3 },
    ];
    const reportValues = {
      divCode: divCode || "All",
      deptCode: deptCode || "All",
      sectionCode: sectionCode || "All",
      gradeCode: gradeCode || "All",
      desgCode: desgCode || "All",
      employeeId: employeeId || "All",
      joinFrom,
      joinTo,
      empStatus,
      empAmendment,
    };
    const handleFilterChange = (key: string, value: any) => {
      const selected = Array.isArray(value) ? String(value[0] ?? "All") : String(value ?? "");
      const code = selected === "All" ? "" : selected;
      if (key === "divCode") handleDivisionChange(code, findHrReportLookupRow(divisionLookup.rows, code, ["DIV_CODE"]));
      else if (key === "deptCode") handleDepartmentChange(code, findHrReportLookupRow(departmentLookup.rows, code, ["DEPT_CODE"]));
      else if (key === "sectionCode") handleSectionChange(code, findHrReportLookupRow(sectionLookup.rows, code, ["SECTION_CODE"]));
      else if (key === "gradeCode") handleGradeChange(code, findHrReportLookupRow(gradeLookup.rows, code, ["GRADE_CODE"]));
      else if (key === "desgCode") handleDesgChange(code, findHrReportLookupRow(designationLookup.rows, code, ["DESG_CODE"]));
      else if (key === "employeeId") handleEmployeeChange(code, findHrReportLookupRow(employeeLookup.rows, code, ["EMPLOYEE_ID"]));
      else if (key === "joinFrom") setJoinFrom(value);
      else if (key === "joinTo") setJoinTo(value);
      else if (key === "empStatus") setEmpStatus(value);
      else if (key === "empAmendment") setEmpAmendment(value);
      setError("");
    };
    const optionsLoading =
      divisionLookup.loading ||
      departmentLookup.loading ||
      sectionLookup.loading ||
      gradeLookup.loading ||
      designationLookup.loading ||
      employeeLookup.loading;

    const buildReportQuery = () => {
      // Convert "Confirmed" to 'C' for the DB
      let statusVal = empStatus;
      if (statusVal === "Confirmed") statusVal = "C";
      else if (statusVal === "Probation") statusVal = "P";
      else if (statusVal === "Separated") statusVal = "S";

      return {
        company_code: companyCode || "All",
        div_code: divCode || "All",
        dept_code: deptCode || "All",
        section_code: sectionCode || "All",
        grade_code: gradeCode || "All",
        desg_code: desgCode || "All",
        employee_id: employeeId || "All",
        join_from: joinFrom,
        join_to: joinTo,
        emp_status: statusVal,
        emp_amendment: empAmendment ? "Y" : "N",
        print: "false",
      };
    };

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
    }, [companyCode, divCode, deptCode, sectionCode, gradeCode, desgCode, employeeId, joinFrom, joinTo, empStatus, empAmendment]);

    const validate = (): string | null => {
      if (!companyCode) return "Company is required";
      return null;
    };

    const handleRun = useCallback(async () => {
      const err = validate();
      if (err) { setError(err); return; }
      await fetchReport();
    }, [fetchReport]);

    useImperativeHandle(ref, () => ({ run: handleRun, print: () => void handleRun() }));

    const handleReset = () => {
      setDivCode(""); setDivDisplay(""); setDeptCode(""); setDeptDisplay("");
      setSectionCode(""); setSectionDisplay(""); setGradeCode(""); setGradeDisplay("");
      setDesgCode(""); setDesgDisplay(""); setEmployeeId(""); setEmployeeDisplay("");
      setJoinFrom(""); setJoinTo(""); setEmpStatus("Confirmed"); setEmpAmendment(false); setError("");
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

    const labelFor = (v: string | undefined): string => v || "All";
    
    // Changed BG to white to remove the grey/dark container background
    const BG = "#ffffff";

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

export default HrEmployeeDetailsReport;