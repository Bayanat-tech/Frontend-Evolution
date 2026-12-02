// src/pages/hr/Reports/HrLabourCardExpiry.tsx
//
// HR Labour Card Expiry Listing Report — full-width page matching the
// HR Retirement Report layout.
//
// Filter cascade mirrors HREmployeeLeaveEntitlement / HrRetirementReport:
//   Division → Department → Section → Employee
// Plus two independent filters:
//   • Grade        → MST_HR_MS_HR_Grade_Page
//   • Designation  → MST_HR_MS_HR_DESIGNATION_LIST
//
// Checkboxes (same style as HrDocumentReport):
//   • Active Employees       → emp_status = 'A'
//   • Cancelled Transactions → cancelled = 'Y'
//   • Listing                → listing = 'Y'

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
export type HrLabourCardExpiryReportHandle = {
  run: () => Promise<void>;
  print: () => void;
};

type Props = {
  onClose?: (shouldRefetch?: boolean) => void;
};

/* ───────────────────────── constants ───────────────────────── */

const PRINT_IFRAME_ID = "hr-labour-card-expiry-report-print-iframe";
const REPORT_TITLE = "HR Labour Card Expiry Listing";
const LABOUR_CARD_REPORT_URL = "/api/wms/reports/hr/labour-card-expiry/html";

/* ── Dynamic-lookup parameter names ─────────────────────────────
   These MUST match the WHEN branches in
   WMSTST.PROC_BUILD_DYNAMIC_SQL_MST_HR.
   ─────────────────────────────────────────────────────────────── */
const PARAM_DIVISION_LIST      = "EDUCATION_QUALIFICATION_DIVISION_LIST";
const PARAM_DEPARTMENT_LIST    = "MS_EMP_HR_LEAVE_ENTITLEMENT_DEPARTMENT";
const PARAM_SECTION_LIST       = "EDUCATION_QUALIFICATION_MS_HR_SECTION";
const PARAM_GRADE_LIST         = "MST_HR_MS_HR_Grade_Page";          // ✅ was MS_HR_GRADE_LIST
const PARAM_DESIGNATION_LIST   = "MST_HR_MS_HR_DESIGNATION_LIST";    // ✅ was MS_HR_DESIGNATION_LIST
const PARAM_EMPLOYEE_LIST      = "MS_EMP_HR_LEAVE_ENTITLEMENT_EMPLOYEE_LIST";

/* ───────────────────────── helpers ───────────────────────── */

const firstOfMonth = (): string => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-01`;
};

const endOfNextYear = (): string => {
  const now = new Date();
  return `${now.getFullYear() + 1}-12-31`;
};

/** Identical to HrRetirementReport's buildPayload. */
const buildPayload = (
  parameter: string,
  loginid: string,
  extra: Partial<Omit<DynamicQueryParams, "parameter" | "loginid">> = {},
): DynamicQueryParams => ({ parameter, loginid, ...extra });

/** Identical to HrRetirementReport's `matches`. */
const matches = (rows: LookupRow[], q?: string) => {
  const term = (q || "").trim().toLowerCase();
  if (!term) return rows;
  return rows.filter((r) =>
    Object.values(r).some((v) => String(v ?? "").toLowerCase().includes(term)),
  );
};

/** Identical to HrRetirementReport's `val`. */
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

/* ── CheckBox — exactly the same as HrDocumentReport ─────────────────── */

function CheckBox({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <label
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 8,
        cursor: "pointer",
        userSelect: "none",
        fontSize: 12,
        color: "#1e293b",
        fontWeight: 500,
        // Added paddingTop to clear the floating label above if necessary
        padding: "12px 0 6px 0", 
      }}
    >
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        style={{ width: 14, height: 14, cursor: "pointer", marginTop: 0 }}
      />
      {label}
    </label>
  );
}

/* ─────────────────────────────────────────────────────────────
   Main Page
   ───────────────────────────────────────────────────────────── */
export const HrLabourCardExpiryReport = forwardRef<
  HrLabourCardExpiryReportHandle,
  Props
>(function HrLabourCardExpiryReport(_props, ref) {
  const { user } = useAuth() as any;
  const loginid: string =
    user?.loginId ?? user?.loginid ?? user?.userId ?? user?.username ?? "";
  const companyCode: string = user?.companyCode ?? user?.company_code ?? "";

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
  const [gradeCode, setGradeCode] = useState("");
  const [gradeDisplay, setGradeDisplay] = useState("");
  const [desgCode, setDesgCode] = useState("");
  const [desgDisplay, setDesgDisplay] = useState("");
  const [employeeId, setEmployeeId] = useState("");
  const [employeeDisplay, setEmployeeDisplay] = useState("");

  // Labour Card expiry range
  const [fromDate, setFromDate] = useState<string>(firstOfMonth());
  const [toDate, setToDate] = useState<string>(endOfNextYear());

  /* ── Checkbox state — mirrors HrDocumentReport ──────────────────────── */

  // Active Employees (checked = 'A', unchecked = 'All')
  const [activeOnly, setActiveOnly] = useState(true);
  // Cancelled Transactions
  const [cancelledTxn, setCancelledTxn] = useState(false);
  // Listing
  const [listing, setListing] = useState(false);

  // Derived emp_status — same convention as the SQL proc
  const empStatus: "A" | "All" = activeOnly ? "A" : "All";

  // ── Lookup loaders — IDENTICAL STRUCTURE to HrRetirementReport ────────────
  const loadDivisions = useCallback(
    async (q?: string) => {
      if (!companyCode) return [];
      const data = await getDynamicLookup(
        buildPayload(PARAM_DIVISION_LIST, loginid, {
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
        buildPayload(PARAM_DEPARTMENT_LIST, loginid, {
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
        buildPayload(PARAM_SECTION_LIST, loginid, {
          code1: companyCode,
          code2: divCode || undefined,
          code3: deptCode || undefined,
        }),
      );
      return matches(data, q);
    },
    [companyCode, loginid, divCode, deptCode],
  );

  /**
   * Grade loader — now calls the parameter that actually exists in
   * PROC_BUILD_DYNAMIC_SQL_MST_HR (returns SELECT * FROM MS_HR_GRADE).
   * Fallback retained for older environments.
   */
  const loadGrades = useCallback(
    async (q?: string) => {
      if (!companyCode) return [];
      let data: LookupRow[] = [];
      try {
        data = await getDynamicLookup(
          buildPayload(PARAM_GRADE_LIST, loginid, {   // ✅ MST_HR_MS_HR_Grade_Page
            code1: companyCode,
          }),
        );
      } catch {
        data = [];
      }
      if (!data || data.length === 0) {
        try {
          data = await getDynamicLookup(
            buildPayload("EDUCATION_QUALIFICATION_GRADE_LIST", loginid, {
              code1: companyCode,
            }),
          );
        } catch {
          data = [];
        }
      }
      return matches(data, q);
    },
    [companyCode, loginid],
  );

  /**
   * Designation loader — now calls the parameter that actually exists in
   * PROC_BUILD_DYNAMIC_SQL_MST_HR (returns from MS_HR_DESIGNATION).
   * Fallback retained for older environments.
   */
  const loadDesignations = useCallback(
    async (q?: string) => {
      if (!companyCode) return [];
      let data: LookupRow[] = [];
      try {
        data = await getDynamicLookup(
          buildPayload(PARAM_DESIGNATION_LIST, loginid, {  // ✅ MST_HR_MS_HR_DESIGNATION_LIST
            code1: companyCode,
          }),
        );
      } catch {
        data = [];
      }
      if (!data || data.length === 0) {
        try {
          data = await getDynamicLookup(
            buildPayload("EDUCATION_QUALIFICATION_DESIGNATION_LIST", loginid, {
              code1: companyCode,
            }),
          );
        } catch {
          data = [];
        }
      }
      return matches(data, q);
    },
    [companyCode, loginid],
  );

  const loadEmployees = useCallback(
    async (q?: string) => {
      if (!companyCode) return [];
      const data = await getDynamicLookup(
        buildPayload(PARAM_EMPLOYEE_LIST, loginid, {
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
  const gradeLookup = useHrReportLookupOptions(loadGrades, ["GRADE_CODE"], ["GRADE_CODE", "GRADE_NAME"], setError);
  const designationLookup = useHrReportLookupOptions(loadDesignations, ["DESG_CODE"], ["DESG_CODE", "DESG_NAME"], setError);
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

  const handleGradeChange = (value: string, row: LookupRow | null) => {
    resetMessages();
    setGradeCode(value);
    setGradeDisplay(
      row ? `${val(row, "GRADE_CODE")} ${val(row, "GRADE_NAME")}`.trim() : "",
    );
  };

  const handleDesignationChange = (value: string, row: LookupRow | null) => {
    resetMessages();
    setDesgCode(value);
    setDesgDisplay(
      row ? `${val(row, "DESG_CODE")} ${val(row, "DESG_NAME")}`.trim() : "",
    );
  };

  const handleEmployeeChange = (value: string, row: LookupRow | null) => {
    resetMessages();
    setEmployeeId(value);

   const code = val(row, "EMPLOYEE_CODE", "employee_code", "EMPLOYEE_ID", "employee_id");
const name = val(row, "employee_name", "EMPLOYEE_NAME", "rpt_name", "RPT_NAME");

setEmployeeId(row ? code || value : "");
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
        setSectionDisplay(
          `${empSec} ${val(row, "section_name", "SECTION_NAME")}`.trim() || empSec,
        );
      }
    }
  };

  // ── Build payload for the report endpoint ────────────────────────────────
  const buildReportQuery = () => ({
    company_code: companyCode || "All",
    div_code: divCode || "All",
    dept_code: deptCode || "All",
    section_code: sectionCode || "All",
    grade_code: gradeCode || "All",
    desg_code: desgCode || "All",
    employee_code: employeeId || "All",
    from_date: fromDate || "",
    to_date: toDate || "",
    emp_status: empStatus,
    listing: listing ? "Y" : "N",
    cancelled: cancelledTxn ? "Y" : "N",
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
      const res = await api.get(`${LABOUR_CARD_REPORT_URL}?${qs}`, {
        responseType: "text",
      });
      const raw = res.data;

if (typeof raw !== "string" || raw.trim().startsWith("{")) {
  const json = typeof raw === "string" ? JSON.parse(raw) : raw;
  const message = json?.message ?? "No data found.";
  setReportPreviewError(message);
  setError(message);
  return;
}

setReportHtml(raw);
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
    gradeCode,
    desgCode,
    employeeId,
    fromDate,
    toDate,
    empStatus,
    listing,
    cancelledTxn,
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
    if (!fromDate) return "Labour Card Expiry From date is required";
    if (!toDate) return "Labour Card Expiry To date is required";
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
    setGradeCode("");
    setGradeDisplay("");
    setDesgCode("");
    setDesgDisplay("");
    setEmployeeId("");
    setEmployeeDisplay("");
    setFromDate(firstOfMonth());
    setToDate(endOfNextYear());
    setActiveOnly(true);
    setCancelledTxn(false);
    setListing(false);
    setError("");
  };

  const reportFields: ReportFieldConfig[] = [
    { key: "divCode", label: "Division", type: "multiselect", options: divisionLookup.options, colSpan: 3 },
    { key: "deptCode", label: "Department", type: "multiselect", options: departmentLookup.options, colSpan: 3 },
    { key: "sectionCode", label: "Section", type: "multiselect", options: sectionLookup.options, colSpan: 3 },
    { key: "gradeCode", label: "Grade", type: "multiselect", options: gradeLookup.options, colSpan: 3 },
    { key: "desgCode", label: "Designation", type: "multiselect", options: designationLookup.options, colSpan: 3 },
    { key: "employeeId", label: "Employee Code", type: "multiselect", options: employeeLookup.options, colSpan: 3 },
    { key: "fromDate", label: "Labour Card Expiry Range", type: "daterange", toKey: "toDate", required: true, colSpan: 6 },
    { key: "activeOnly", label: "Employee Status", type: "checkbox", placeholder: "Active employees only", colSpan: 3 },
    { key: "cancelledTxn", label: "Cancelled Transactions", type: "checkbox", placeholder: "Include cancelled", colSpan: 3 },
    { key: "listing", label: "Listing", type: "checkbox", placeholder: "Include listing", colSpan: 3 },
  ];
  const reportValues = {
    divCode: divCode || "All",
    deptCode: deptCode || "All",
    sectionCode: sectionCode || "All",
    gradeCode: gradeCode || "All",
    desgCode: desgCode || "All",
    employeeId: employeeId || "All",
    fromDate,
    toDate,
    activeOnly,
    cancelledTxn,
    listing,
  };
  const handleFilterChange = (key: string, value: any) => {
    const selected = Array.isArray(value) ? String(value[0] ?? "All") : String(value ?? "");
    const code = selected === "All" ? "" : selected;
    if (key === "divCode") handleDivisionChange(code, findHrReportLookupRow(divisionLookup.rows, code, ["DIV_CODE"]));
    else if (key === "deptCode") handleDepartmentChange(code, findHrReportLookupRow(departmentLookup.rows, code, ["DEPT_CODE"]));
    else if (key === "sectionCode") handleSectionChange(code, findHrReportLookupRow(sectionLookup.rows, code, ["SECTION_CODE"]));
    else if (key === "gradeCode") handleGradeChange(code, findHrReportLookupRow(gradeLookup.rows, code, ["GRADE_CODE"]));
    else if (key === "desgCode") handleDesignationChange(code, findHrReportLookupRow(designationLookup.rows, code, ["DESG_CODE"]));
    else if (key === "employeeId") handleEmployeeChange(code, findHrReportLookupRow(employeeLookup.rows, code, ["EMPLOYEE_CODE"]));
    else if (key === "fromDate") setFromDate(value);
    else if (key === "toDate") setToDate(value);
    else if (key === "activeOnly") setActiveOnly(value);
    else if (key === "cancelledTxn") setCancelledTxn(value);
    else if (key === "listing") setListing(value);
    setError("");
  };
  const optionsLoading =
    divisionLookup.loading ||
    departmentLookup.loading ||
    sectionLookup.loading ||
    gradeLookup.loading ||
    designationLookup.loading ||
    employeeLookup.loading;

  const labelFor = (v: string | undefined): string => v || "All";
  const divShow = labelFor(divDisplay);
  const deptShow = labelFor(deptDisplay);
  const sectShow = labelFor(sectionDisplay);
  const gradeShow = labelFor(gradeDisplay);
  const desgShow = labelFor(desgDisplay);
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
});

export default HrLabourCardExpiryReport;