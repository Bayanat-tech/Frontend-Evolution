import {api} from "../../api/client";
import { CompanyLogoField } from "./CompanyLogoField";
import { CompanyDesignationsTab } from "./CompanyDesignationsTab";
import { LookupField } from "../../components/ui/LookupField";
import { loadInboundCountryLookup, loadInboundCurrencyLookup } from "../../utils/lookupLoaders";
import { Calendar, Check, ChevronDown, ChevronLeft, ChevronRight, Edit2, Eye, EyeOff, FileText, Plus, Save, Search, Trash2, X } from "lucide-react";
import { FormEvent, ReactNode, useEffect, useMemo, useRef, useState } from "react";
import type { ColumnDef, ColumnFiltersState } from "@tanstack/react-table";
import { deleteSecurityMaster, getSecurityMaster, saveSecurityMaster } from "../../api/security";
import { freightSelect } from "../../api/freight";
import { Button } from "../../components/ui/Button";
import { DataTable } from "../../components/ui/DataTable";
import { Dialog } from "../../components/ui/Dialog";
import { AutoDismissAlert } from "../../components/ui/AutoDismissAlert";
import { FinanceListActionsMenu } from "../../components/finance/FinanceListActionsMenu";
import { exportToCsv } from "../../components/ui/ExportCSVButton";
import { useAuth } from "../../state/AuthContext";
import { DynamicMutationParams, executeDynamicMutationColumn90, getDynamicLookup } from "../../api/lookups";


type SecurityField = {
  name: string;
  label: string;
  required?: boolean;
  requiredOnCreate?: boolean;
  disabledOnAdd?: boolean;
  disabledOnEdit?: boolean;
  type?: "text" | "number" | "email" | "password" | "select" | "date" | "year" | "textarea" | "checkbox";
  options?: { label: string; value: string }[];
  optionsFromMaster?: string;
  optionValue?: string;
  optionLabelFields?: string[];
  optionFilter?: Record<string, string>;
  placeholder?: string;
  editPlaceholder?: string;
  table?: boolean;
  width?: number;
  maxLength?: number;
  // ---- optional additions (other masters ignore these) ----
  section?: string; // groups fields under a heading in the editor
  fullWidth?: boolean; // spans the whole grid row
  nullable?: boolean; // number field: empty stays empty (NULL) instead of 0
  clearOnEdit?: boolean; // blank this field when opening edit (e.g. passwords)
  param?: string; // procedure slot, e.g. "val1s2" / "val1n1" (Column90 saves)
  // when this field changes, returns other form values to set (e.g. payroll date -> pay month/year)
  onChangeSet?: (value: unknown, form: Record<string, unknown>) => Record<string, unknown>;
};

export type SecurityMutationContext = {
  fields: SecurityField[];
  loginId: string;
  companyCode: string;
  editMode: boolean;
};
export type SecurityMutation = (form: Record<string, unknown>, ctx: SecurityMutationContext) => Promise<unknown>;
export type SecurityListParams = { page: number; limit: number; search: string; loginId?: string };
export type SecurityListFn = (params: SecurityListParams) => Promise<{ tableData: Record<string, unknown>[]; count?: number }>;

export type SecurityMasterConfig = {
  title: string;
  subtitle: string;
  master: string;
  gmEndpoint: string;
  routeKeys: string[];
  keyField: string;
  fields: SecurityField[];
  defaults?: Record<string, unknown>;
  deleteEnabled?: boolean;
  createEndpoint?: string;
  updateEndpoint?: string;
  createMethod?: "post" | "put" | "patch";
  updateMethod?: "post" | "put" | "patch";
  // ---- optional custom APIs: omit them and the legacy getSecurityMaster/saveSecurityMaster path is used ----
  getApi?: SecurityListFn;
  saveApi?: SecurityMutation; // create (also used for update when updateApi is not set)
  updateApi?: SecurityMutation;
};

/* ------------------------------------------------------------------ */
/*  Config helpers                                                     */
/* ------------------------------------------------------------------ */

const YN = [
  { label: "Yes", value: "Y" },
  { label: "No", value: "N" },
];

const CALC_TYPE = [
  { label: "Monthly", value: "M" },
  { label: "Weekly", value: "W" },
];

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
].map((label, index) => ({ label, value: String(index + 1) })); // shows name, sends month number

const withSection = (section: string, fields: SecurityField[]): SecurityField[] =>
  fields.map((field) => ({ ...field, section }));

const DAYS = [
  "Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday",
].map((label, index) => ({ label, value: String(index) })); // shows name, sends 0 (Sunday) .. 6 (Saturday)
/**
 * Reads month/year out of a date value.
 * Accepts "YYYY-MM-DD" (also ISO with time), "DD/MM/YYYY", "DD-MM-YYYY" or a Date.
 * Month is returned as "1".."12" to match the MONTHS option values.
 */
const getMonthYear = (value: unknown): { month: string; year: string } | null => {
  if (!value) return null;
  if (value instanceof Date && !isNaN(value.getTime())) {
    return { month: String(value.getMonth() + 1), year: String(value.getFullYear()) };
  }
  const s = String(value).trim();
  let m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return { month: String(Number(m[2])), year: m[1] };
  m = s.match(/^(\d{2})[\/-](\d{2})[\/-](\d{4})/);
  if (m) return { month: String(Number(m[2])), year: m[3] };
  return null;
};

/** Maps form fields -> procedure slots (field.param) for executeDynamicMutationColumn90. */
function buildColumn90Params(
  parameter: string,
  loginid: string,
  fields: SecurityField[],
  form: Record<string, unknown>,
): DynamicMutationParams {
  const payload: Record<string, unknown> = { parameter, loginid };
  fields.forEach((field) => {
    if (!field.param) return;
    const raw = form[field.name];
    if (raw === undefined || raw === null || String(raw).trim() === "") return; // omitted -> NULL in proc
    if (field.param.startsWith("val1n")) payload[field.param] = Number(raw);
    else if (field.type === "date") payload[field.param] = String(raw).slice(0, 10);
    else payload[field.param] = String(raw);
  });
  return payload as DynamicMutationParams;
}

const saveCompanyViaProc: SecurityMutation = (form, ctx) =>
  executeDynamicMutationColumn90(buildColumn90Params("ms_company_ins_upd", ctx.loginId, ctx.fields, form));

/** Company list: calls the dynamic lookup procedure SECURITY_MASTER_COMPANY and returns every column on each row. */
const getCompanyViaProc: SecurityListFn = async ({ page, limit, search, loginId }) => {
  const data = (await getDynamicLookup({
    parameter: "SECURITY_MASTER_COMPANY",
    loginid: loginId,
  })) as Record<string, unknown>[];

  // the procedure returns all rows, so search and paging are done here
  const needle = search.trim().toLowerCase();
  const filtered = needle
    ? data.filter((row) => Object.values(row).some((value) => String(value ?? "").toLowerCase().includes(needle)))
    : data;

  const start = (page - 1) * limit;
  return { tableData: filtered.slice(start, start + limit), count: filtered.length };
};

/** Keeps only rows of the given company. Rows without a company_code column are returned untouched. */
function filterRowsByCompany(rows: Record<string, unknown>[], companyCode: string): Record<string, unknown>[] {
  if (!Array.isArray(rows) || !companyCode) return rows;
  const codeOf = (row: Record<string, unknown>) => row.company_code ?? row.COMPANY_CODE ?? row.companyCode;
  if (!rows.some((row) => codeOf(row) !== undefined)) return rows;
  const wanted = companyCode.trim().toUpperCase();
  return rows.filter((row) => String(codeOf(row) ?? "").trim().toUpperCase() === wanted);
}

function getLoginId(user: unknown) {
  const u = (user ?? {}) as Record<string, unknown>;
  return String(u.loginid ?? u.login_id ?? u.loginId ?? u.username ?? ""); // <- match your AuthContext user shape
}

export const securityMasterConfigs: Record<string, SecurityMasterConfig> = {
  flowMaster: {
    title: "Flow Master",
    subtitle: "Maintain workflow codes used by approvals and business processes.",
    master: "flow_master",
    gmEndpoint: "flowmaster",
    routeKeys: ["flow_master", "flowmaster", "flow-master", "flowmaster-sec", "flowmaster-sec-types", "flow master"],
    keyField: "flow_code",
    fields: [
      { name: "flow_code", label: "Flow Code", disabledOnEdit: true, table: true, width: 120 },
      { name: "flow_description", label: "Flow Description", required: true, table: true, width: 280 },
      { name: "company_code", label: "Company", disabledOnEdit: true, table: true, width: 110 },
    ],
    deleteEnabled: true,
  },
  roleMaster: {
    title: "Role Master",
    subtitle: "Maintain security roles used for screen and operation access.",
    master: "role_master",
    gmEndpoint: "rolemaster",
    routeKeys: ["role_master", "rolemaster", "role-master", "secrollmaster", "sec-roll-master", "role master", "roll master"],
    keyField: "role_id",
    fields: [
      { name: "role_id", label: "Role ID", type: "number", disabledOnEdit: true, table: true, width: 110 },
      { name: "role_desc", label: "Role Description", required: true, table: true, width: 260 },
      { name: "remarks", label: "Remarks", table: true, width: 260 },
      { name: "company_code", label: "Company", disabledOnEdit: true, table: true, width: 110 },
    ],
    deleteEnabled: true,
  },
  userLogin: {
    title: "User Login",
    subtitle: "Create and maintain login users, contact details, and active status.",
    master: "sec_login",
    gmEndpoint: "secmaster",
    routeKeys: ["sec_login", "seclogin", "sec-login", "user_login", "user-login", "secmaster", "sec master", "user login", "login master"],
    keyField: "id",
    fields: [
      { name: "id", label: "User ID", type: "number", disabledOnAdd: true, disabledOnEdit: true, placeholder: "Auto generated", table: true, width: 100 },
      { name: "username", label: "User Name", required: true, table: true, width: 220 },
      { name: "loginid", label: "Login ID", requiredOnCreate: true, disabledOnEdit: true, table: true, width: 140 },
      { name: "userpass", label: "Password", type: "password", requiredOnCreate: true, maxLength: 20, placeholder: "8 to 20 characters", editPlaceholder: "Leave blank to keep current password", table: false },
      { name: "contact_no", label: "Contact No", table: true, width: 150 },
      { name: "email_id", label: "Email", type: "email", requiredOnCreate: true, table: true, width: 260 },
      { name: "active_flag", label: "Active", type: "select", options: [{ label: "Yes", value: "Y" }, { label: "No", value: "N" }], table: true, width: 100 },
      { name: "company_code", label: "Company", disabledOnEdit: true, table: true, width: 110 },
      { name: "user_type", label: "User Type", type: "select", required: true, options: [{label:"Internal",value:"INTERNAL"},{label:"Customer",value:"CUSTOMER"}], table:true, width:130 },
      { name: "prin_code", label: "Principal", type: "select", optionsFromMaster: "customer_principals", optionValue: "prin_code", optionLabelFields: ["prin_code", "prin_name"], table: true, width: 160 },
      { name: "cust_code", label: "Customer", type: "select", optionsFromMaster: "login_customers", optionValue: "cust_code", optionLabelFields: ["cust_code", "cust_name"], table: true, width: 200 },
    ],
    defaults: { active_flag: "Y", user_type: "INTERNAL" },
    deleteEnabled: true,
  },
  moduleData: {
    title: "Screen Module",
    subtitle: "Maintain menu hierarchy, route paths, ordering, and application module mapping.",
    master: "sec_module_data",
    gmEndpoint: "secmoduledata",
    routeKeys: [
      "sec_module_data",
      "sec_module_date",
      "secmoduledata",
      "secmoduledate",
      "sec-module-data",
      "sec-module-date",
      "screen_module",
      "screen-module",
      "secmodulemaster",
      "sec module data",
      "sec module date",
      "module data",
      "module date",
      "screen module",
    ],
    keyField: "serial_no",
    fields: [
      { name: "serial_no", label: "Serial No", type: "number", disabledOnAdd: true, disabledOnEdit: true, placeholder: "Auto generated", table: true, width: 110 },
      { name: "app_code", label: "App Code", required: true, table: true, width: 110 },
      { name: "level1", label: "Level 1", required: true, table: true, width: 170 },
      { name: "level2", label: "Level 2", table: true, width: 180 },
      { name: "level3", label: "Level 3", table: true, width: 220 },
      { name: "position", label: "Position", type: "number", required: true, placeholder: "Sequence within this app", table: true, width: 110 },
      { name: "url_path", label: "Route Path", placeholder: "Auto built from App Code and levels", table: true, width: 320 },
      { name: "icon", label: "Icon", table: true, width: 120 },
      { name: "company_code", label: "Company", disabledOnEdit: true, table: true, width: 110 },
    ],
    deleteEnabled: true,
  },
  company: {
    title: "Company Master",
    subtitle: "Maintain tenant company identity, address and HR/payroll settings.",
    master: "sec_company",
    gmEndpoint: "seccompany",
    routeKeys: ["sec_company", "seccompany", "company", "company_master", "company-master", "companymaster", "company master"],
    keyField: "company_code",
    getApi: getCompanyViaProc, // list: dynamic lookup SECURITY_MASTER_COMPANY
    saveApi: saveCompanyViaProc, // create
    updateApi: saveCompanyViaProc, // update (procedure upserts on COMPANY_CODE)
    defaults: {
      cola_threshold_val: 500,
      cola_low_val: 25,
      cola_high_val: 35,
      emp_prefix: "0",
      default_div: "10",
      payroll_lock: "N",
      sal_reg_fmt: "V1",
      jv_pass_mandatory: "N",
      lve_resume_validate: "Y",
      multi_currency: "N",
      lve_days_calc: "Y",
      ot_format: "V2",
      current_payroll_run: "N",
    },
    fields: [
      ...withSection("Company Details", [
        // the original 7 list columns stay first and keep table: true
        { name: "company_code", param: "val1s1", maxLength: 7, label: "Company Code", required: true, disabledOnEdit: true, table: true, width: 130 },
        { name: "company_name", param: "val1s2", maxLength: 30, label: "Company Name", table: true, width: 260 },
        { name: "address1", param: "val1s3", maxLength: 50, label: "Address 1", table: true, width: 220 },
        { name: "address2", param: "val1s4", maxLength: 20, label: "Address 2", table: true, width: 220 },
        { name: "address3", param: "val1s5", maxLength: 20, label: "Address 3", table: true, width: 220 },
        { name: "city", param: "val1s6", maxLength: 20, label: "City", table: true, width: 140 },
        { name: "country", param: "val1s7", maxLength: 5, label: "Country", table: true, width: 140 },
        { name: "comp_short_name", param: "val1s20", maxLength: 10, label: "Short Name", table: false },
        { name: "emp_document_path", param: "val1s39", maxLength: 200, label: "Employee Document Path", table: false },
        { name: "contact_number", param: "val1s19", maxLength: 30, label: "Contact Number", table: false },
        { name: "phone", param: "val1s21", maxLength: 25, label: "Phone", table: false },
        { name: "fax", param: "val1s22", maxLength: 25, label: "Fax", table: false },
        { name: "email", param: "val1s23", maxLength: 50, type: "email", label: "Email", table: false },
        { name: "enterprice_code", param: "val1s31", maxLength: 5, label: "Enterprise Code", table: false },
        { name: "default_div", param: "val1s44", maxLength: 3, label: "Default Division", table: false },
        { name: "emp_prefix", param: "val1s43", maxLength: 1, label: "Employee Prefix", table: false },
        { name: "status", param: "val1s30", type: "select", options: [{ label: "Active", value: "A" }, { label: "Inactive", value: "I" }], label: "Status", table: false },
        { name: "remarks", param: "val1s29", maxLength: 100, label: "Remarks", table: false },
        { name: "company_logo", param: "val1s17", label: "Company Logo", maxLength: 225, table: false }, // rendered by CompanyLogoField
        { name: "company_logo_awsurl", param: "val1s18", maxLength: 500, label: "Company Logo AWS URL", table: false },
      ]),
      // ---- Payroll Setup: only the fields shown on the original screen ----
      ...withSection("Payroll Setup", [
        { name: "fin_year_start", param: "val1s37", type: "date", label: "Financial Year Start", table: false },
        { name: "fin_year_end", param: "val1s38", type: "date", label: "Financial Year End", table: false },
        { name: "curr_code", param: "val1s24", maxLength: 3, label: "Currency", table: false },
        {
          name: "payroll_date",
          param: "val1s25",
          type: "date",
          label: "Payroll Date",
          table: false,
          // picking a payroll date auto-fills Pay Month and Pay Year (both stay editable under "Others")
          onChangeSet: (value) => {
            const my = getMonthYear(value);
            return my ? { pay_month: my.month, pay_year: my.year } : {};
          },
        },
        { name: "normal_working_hrs", param: "val1n4", type: "number", nullable: true, label: "Normal Working Hrs", table: false },
        { name: "probation_period", param: "val1n3", type: "number", nullable: true, label: "Probation Days", table: false },
        { name: "payroll_calc_type", param: "val1s34", type: "select", options: CALC_TYPE, label: "Payroll Calculation Type", table: false },
        { name: "day_off1", param: "val1s32", type: "select", options: DAYS, label: "Day Off 1", table: false },
        { name: "day_off1_half_day", param: "val1s35", type: "checkbox", label: "Day Off 1 Half Day", table: false },
        { name: "day_off2", param: "val1s33", type: "select", options: DAYS, label: "Day Off 2", table: false },
        { name: "day_off2_half_day", param: "val1s36", type: "checkbox", label: "Day Off 2 Half Day", table: false },
        { name: "tax_included", param: "val1s27", type: "select", options: YN, label: "Tax Applicable (Y/N)", table: false },
        { name: "midmonth_payroll", param: "val1s28", type: "select", options: YN, label: "Midmonth Payroll Applicable (Y/N)", table: false },
        { name: "payroll_status", param: "val1s26", type: "select", options: [{ label: "Draft", value: "D" }, { label: "Final", value: "F" }], label: "Payroll Status", table: false },
      ]),
      ...withSection("SIF Details", [
        { name: "employer_cr_no", param: "val1s45", maxLength: 20, label: "Employer CR No", table: false },
        { name: "pay_cr_no", param: "val1s46", maxLength: 20, label: "Payer CR No", table: false },
        { name: "wips_file_path", param: "val1s47", maxLength: 500, label: "WPS File Path", table: false },
      ]),
      ...withSection("Billing & Licence", [
        { name: "bl_section_1", param: "val1s8", type: "textarea", fullWidth: true, maxLength: 4000, label: "BL Section 1", table: false },
        { name: "bl_section_2", param: "val1s9", type: "textarea", fullWidth: true, maxLength: 4000, label: "BL Section 2", table: false },
        { name: "stmt_of_accounts", param: "val1s10", type: "textarea", fullWidth: true, maxLength: 500, label: "Statement of Accounts", table: false },
        { name: "picking_path", param: "val1s12", type: "textarea", fullWidth: true, maxLength: 4000, label: "Picking Path", table: false },
        { name: "app_license_001", param: "val1s11", maxLength: 30, label: "App Licence", table: false },
      ]),
      ...withSection("Mail Settings", [
        { name: "mail_server", param: "val1s13", maxLength: 250, label: "Mail Server", table: false },
        { name: "mail_email", param: "val1s14", maxLength: 250, label: "Mail Email", table: false },
        { name: "mail_pwd", param: "val1s15", maxLength: 50, type: "password", clearOnEdit: true, placeholder: "Enter password", editPlaceholder: "Leave blank to keep current password", label: "Mail Password", table: false },
        { name: "bill_auth_pwd", param: "val1s16", maxLength: 20, type: "password", clearOnEdit: true, placeholder: "Enter password", editPlaceholder: "Leave blank to keep current password", label: "Bill Auth Password", table: false },
      ]),
      ...withSection("HR Payroll E-mail", [
        { name: "hr_payroll_email", param: "val1s40", maxLength: 50, label: "HR Payroll Email", table: false },
        { name: "hr_payroll_email_pwd", param: "val1s53", maxLength: 15, type: "password", clearOnEdit: true, placeholder: "Enter password", editPlaceholder: "Leave blank to keep current password", label: "HR Payroll Email Password", table: false },
        { name: "hr_payroll_email_subject", param: "val1s54", maxLength: 50, label: "Email Subject", table: false },
        { name: "hr_payroll_email_mesg", param: "val1s55", maxLength: 50, label: "Email Message", table: false },
        { name: "hr_payroll_email_filepath", param: "val1s56", maxLength: 250, label: "Email File Path", table: false },
        { name: "hr_payroll_email_cc", param: "val1s57", maxLength: 155, label: "Email CC", table: false },
      ]),
      // ---- Everything else from the old Payroll / Working Time sections ----
      ...withSection("Others", [
        // auto-filled from Payroll Date, still editable
        { name: "pay_month", param: "val1n1", type: "select", options: MONTHS, label: "Pay Month", table: false },
        { name: "pay_year", param: "val1n2", type: "year", label: "Pay Year", table: false },
        //{ name: "month_payroll_calc", param: "val1s50", type: "select", options: CALC_TYPE, label: "Month Payroll Calc", table: false },
        { name: "payroll_day", param: "val1n6", type: "number", nullable: true, label: "Payroll Day", table: false },
        //{ name: "payroll_cutoff_date", param: "val1s42", type: "date", label: "Payroll Cutoff Date", table: false },
        //{ name: "prev_payroll_month", param: "val1n7", type: "select", options: MONTHS, label: "Prev Payroll Month", table: false },
        //{ name: "prev_payroll_year", param: "val1n8", type: "year", label: "Prev Payroll Year", table: false },
        { name: "prev_payroll_day", param: "val1s63", type: "number", nullable: true, label: "Prev Payroll Day", table: false },
        { name: "payroll_lock", param: "val1s48", type: "select", options: YN, label: "Payroll Lock", table: false },
        { name: "current_payroll_run", param: "val1s61", type: "select", options: YN, label: "Current Payroll Run", table: false },
        { name: "jv_pass_mandatory", param: "val1s51", type: "select", options: YN, label: "JV Pass Mandatory", table: false },
        { name: "multi_currency", param: "val1s58", type: "select", options: YN, label: "Multi Currency", table: false },
        { name: "sal_reg_fmt", param: "val1s49", maxLength: 2, label: "Salary Register Format", table: false },
        { name: "ot_format", param: "val1s60", maxLength: 2, label: "OT Format", table: false },
        { name: "cola_threshold_val", param: "val1n9", type: "number", nullable: true, label: "COLA Threshold", table: false },
        { name: "cola_low_val", param: "val1n10", type: "number", nullable: true, label: "COLA Low", table: false },
        { name: "cola_high_val", param: "val1s62", type: "number", nullable: true, label: "COLA High", table: false },
        { name: "lieu_days_extra_hours", param: "val1n5", type: "number", nullable: true, label: "Lieu Days Extra Hours", table: false },
        { name: "lve_resume_validate", param: "val1s52", type: "select", options: YN, label: "Leave Resume Validate", table: false },
        { name: "lve_days_calc", param: "val1s59", type: "select", options: YN, label: "Leave Days Calc", table: false },
        { name: "annvy_leave_dt", param: "val1s41", type: "date", label: "Anniversary Leave Date", table: false },
      ]),
    ],
    deleteEnabled: true,
  },
  reportMaster: {
    title: "Report Master",
    subtitle: "Maintain report identifiers and module mapping used by the reporting engine.",
    master: "report_master",
    gmEndpoint: "reportmaster/create",
    createEndpoint: "reportmaster/create",
    updateEndpoint: "reportmaster/modify",
    updateMethod: "patch",
    routeKeys: ["report_master", "reportmaster", "report-master", "report master"],
    keyField: "report_no",
    fields: [
      { name: "report_no", label: "Report No", type: "number", disabledOnEdit: true, table: true, width: 110 },
      { name: "module", label: "Module", required: true, table: true, width: 140 },
      { name: "reportname", label: "Report Name", required: true, table: true, width: 260 },
      { name: "reportid", label: "Report ID", required: true, table: true, width: 220 },
      { name: "company_code", label: "Company", disabledOnEdit: true, table: true, width: 110 },
    ],
    deleteEnabled: true,
  },
  queryMaster: {
    title: "Query Master",
    subtitle: "Maintain dynamic query parameters used by lookup and report screens.",
    master: "query_master",
    gmEndpoint: "query_master",
    routeKeys: ["query_master", "querymaster", "query-master", "query master"],
    keyField: "SR_NO",
    fields: [
      { name: "SR_NO", label: "Sr No", type: "number", disabledOnEdit: true, table: true, width: 100 },
      { name: "COMPANY_CODE", label: "Company", required: true, table: true, width: 110 },
      { name: "PARAMETER", label: "Parameter", required: true, table: true, width: 240 },
      { name: "SQL_STRING", label: "SQL String", required: true, table: true, width: 420 },
      { name: "STRING1", label: "String 1", table: true, width: 140 },
      { name: "STRING2", label: "String 2", table: true, width: 140 },
      { name: "STRING3", label: "String 3", table: true, width: 140 },
      { name: "STRING4", label: "String 4", table: true, width: 140 },
      { name: "ORDER_BY", label: "Order By", table: true, width: 160 },
      { name: "USTRING1", label: "U String 1", table: false },
      { name: "USTRING2", label: "U String 2", table: false },
      { name: "USTRING3", label: "U String 3", table: false },
      { name: "USTRING4", label: "U String 4", table: false },
      { name: "USTRING5", label: "U String 5", table: false },
      { name: "USTRING6", label: "U String 6", table: false },
    ],
    deleteEnabled: true,
  },
  tenantUser: {
    title: "Tenant User",
    subtitle: "Create and maintain root-schema users used for tenant login and mapping.",
    master: "tenant_user",
    gmEndpoint: "tenant-user",
    routeKeys: ["tenant_user", "tenant-user", "tenant user", "tenantuser"],
    keyField: "LOGINID",
    fields: [
      { name: "ID", label: "User ID", type: "number", disabledOnAdd: true, disabledOnEdit: true, placeholder: "Auto generated", table: true, width: 100 },
      { name: "USERNAME", label: "User Name", required: true, table: true, width: 220 },
      { name: "LOGINID", label: "Login ID", required: true, disabledOnEdit: true, table: true, width: 150 },
      { name: "USERPASS", label: "Password", type: "password", requiredOnCreate: true, placeholder: "Enter password", editPlaceholder: "Leave blank to keep current password", table: false },
      { name: "CONTACT_NO", label: "Contact No", table: true, width: 150 },
      { name: "EMAIL_ID", label: "Email", type: "email", table: true, width: 260 },
      { name: "ACTIVE_FLAG", label: "Active", type: "select", options: [{ label: "Yes", value: "Y" }, { label: "No", value: "N" }], table: true, width: 100 },
      { name: "COMPANY_CODE", label: "Company", required: true, table: true, width: 110 },
    ],
    defaults: { ACTIVE_FLAG: "Y", COMPANY_CODE: "BSG" },
    deleteEnabled: true,
  },
  tenantRegistry: {
    title: "Tenant Registry",
    subtitle: "Maintain root tenant database/schema connection registry records.",
    master: "tenant_registry",
    gmEndpoint: "tenant-registry",
    routeKeys: ["tenant_registry", "tenant-registry", "tenant registry", "tenantregistry"],
    keyField: "TENANT_ID",
    fields: [
      { name: "TENANT_ID", label: "Tenant ID", required: true, disabledOnEdit: true, table: true, width: 180 },
      { name: "TENANT_NAME", label: "Tenant Name", required: true, table: true, width: 240 },
      { name: "CONNECTION_TYPE", label: "Connection Type", type: "select", options: [{ label: "Schema", value: "SCHEMA" }, { label: "Database", value: "DATABASE" }], table: true, width: 150 },
      { name: "SCHEMA_NAME", label: "Schema Name", required: true, table: true, width: 150 },
      { name: "DB_HOST", label: "DB Host", required: true, table: true, width: 180 },
      { name: "DB_PORT", label: "DB Port", type: "number", table: true, width: 110 },
      { name: "DB_SERVICE", label: "DB Service", required: true, table: true, width: 220 },
      { name: "DB_USER", label: "DB User", required: true, table: true, width: 150 },
      { name: "DB_PASSWORD", label: "DB Password", type: "password", requiredOnCreate: true, placeholder: "Enter password", editPlaceholder: "Leave blank to keep current password", table: false },
      { name: "CONNECTION_STRING", label: "Connection String", table: false },
      { name: "COMPANY_CODE", label: "Company", required: true, table: true, width: 110 },
      { name: "IS_ACTIVE", label: "Active", type: "select", options: [{ label: "Yes", value: "Y" }, { label: "No", value: "N" }], table: true, width: 100 },
      { name: "MAX_CONNECTIONS", label: "Max Connections", type: "number", table: true, width: 140 },
    ],
    defaults: { CONNECTION_TYPE: "SCHEMA", DB_PORT: 1521, IS_ACTIVE: "Y", MAX_CONNECTIONS: 10, COMPANY_CODE: "BSG" },
    deleteEnabled: true,
  },
  tenantMapping: {
    title: "Tenant Mapping",
    subtitle: "Map root users to tenant registry entries and default tenant access.",
    master: "tenant_mapping",
    gmEndpoint: "tenant-mapping",
    routeKeys: ["tenant_mapping", "tenant-mapping", "tenant mapping", "tenantmapping"],
    keyField: "USER_MAP_ID",
    fields: [
      { name: "USER_MAP_ID", label: "Map ID", type: "number", disabledOnAdd: true, disabledOnEdit: true, placeholder: "Auto generated", table: true, width: 110 },
      {
        name: "LOGINID",
        label: "Login ID",
        required: true,
        type: "select",
        optionsFromMaster: "tenant_user",
        optionValue: "LOGINID",
        optionLabelFields: ["LOGINID"],
        optionFilter: { ACTIVE_FLAG: "Y" },
        table: true,
        width: 180,
      },
      {
        name: "TENANT_ID",
        label: "Tenant",
        required: true,
        type: "select",
        optionsFromMaster: "tenant_registry",
        optionValue: "TENANT_ID",
        optionLabelFields: ["TENANT_ID"],
        table: true,
        width: 260,
      },
      { name: "IS_DEFAULT", label: "Default", type: "select", options: [{ label: "Yes", value: "Y" }, { label: "No", value: "N" }], table: true, width: 110 },
    ],
    defaults: { IS_DEFAULT: "Y" },
    deleteEnabled: true,
  },
};

const inputClass =
  "h-7 w-full rounded-md border border-slate-200 bg-white px-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#00378C] focus:outline-none focus:ring-1 focus:ring-[#00378C]/30 disabled:bg-slate-50 disabled:text-slate-500";

const textareaClass = inputClass.replace("h-7", "min-h-[72px] py-1");

// Company Master: extra tab (not field-based) shown after the field tabs
const DESIGNATIONS_TAB = "Add Designations";

/* ------------------------------------------------------------------ */
/*  Page                                                               */
/* ------------------------------------------------------------------ */

export function SecurityMasterPage({ config }: { config: SecurityMasterConfig }) {
  const { user } = useAuth();
  const ownCompanyOnly = config.master === "sec_company" && user?.isPlatformAdmin !== true;
  const authCompanyCode = String(user?.company_code ?? "");

  // Country dropdown: existing loader, limited to the logged-in company
  const loadCountryOptions = useMemo(
    () => async (...args: Parameters<typeof loadInboundCountryLookup>) => {
      const rows = (await loadInboundCountryLookup(...args)) as unknown as Record<string, unknown>[];
      return filterRowsByCompany(rows, authCompanyCode) as any;
    },
    [authCompanyCode],
  );

  // Currency dropdown: same pattern as country, loader lives in utils/lookupLoaders
  const loadCurrencyOptions = useMemo(
    () => async () => {
      const rows = (await loadInboundCurrencyLookup(authCompanyCode)) as unknown as Record<string, unknown>[];
      return rows as any; // already filtered by company_code in the SQL
    },
    [authCompanyCode],
  );
  const [rows, setRows] = useState<Record<string, unknown>[]>([]);
  const [query, setQuery] = useState("");
  const [columnFilters, setColumnFilters] = useState<ColumnFiltersState>([]);
  const [pageIndex, setPageIndex] = useState(0);
  const [pageSize, setPageSize] = useState(100);
  const [totalRows, setTotalRows] = useState(0);
  const [loading, setLoading] = useState(true);
  const [logoUploading, setLogoUploading] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [editMode, setEditMode] = useState(false);
  const [form, setForm] = useState<Record<string, unknown>>({});
  const [moduleDropdownRows, setModuleDropdownRows] = useState<Record<string, unknown>[]>([]);
  const [masterOptionRows, setMasterOptionRows] = useState<Record<string, Record<string, unknown>[]>>({});
  const [openOptionField, setOpenOptionField] = useState<string | null>(null);
  const [selectSearch, setSelectSearch] = useState<Record<string, string>>({});
  const [deleteTarget, setDeleteTarget] = useState<Record<string, unknown> | null>(null);
  const [saving, setSaving] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [activeSection, setActiveSection] = useState(0);
  const [notice, setNotice] = useState<{ type: "success" | "error"; message: string } | null>(null);

  const tableFields = config.fields.filter((field) => field.table !== false);
  const hasSearch = Boolean(query.trim() || columnFilters.some((filter) => String(filter.value ?? "").trim()));
  const isModuleData = config.gmEndpoint === "secmoduledata";
  const positionImpact = isModuleData
    ? getPositionImpact(form, moduleDropdownRows, editMode)
    : null;

  const makeEmpty = () => ({
    ...Object.fromEntries(
      config.fields.map((field) => [
        field.name,
        field.disabledOnAdd ? "" : field.type === "number" ? (field.nullable ? "" : 0) : "",
      ]),
    ),
    ...config.defaults,
    company_code: user?.company_code || "",
  });

  const loadRows = async (nextPageIndex = pageIndex, nextPageSize = pageSize, clearNotice = true) => {
    setLoading(true);
    if (clearNotice) setNotice(null);
    try {
      // optional custom GET; otherwise the legacy getSecurityMaster call
      const fetchRows: SecurityListFn = config.getApi ?? ((params) => getSecurityMaster(config.master, params));
      const response = await fetchRows({
        page: hasSearch ? 1 : nextPageIndex + 1,
        limit: hasSearch ? 100000 : nextPageSize,
        search: query.trim(),
        loginId: getLoginId(user),
      });
      setRows(response.tableData.map(normalizeRow));
      setTotalRows(response.count || response.tableData.length);
    } catch (error) {
      setNotice({ type: "error", message: error instanceof Error ? error.message : `Unable to load ${config.title}` });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadRows();
  }, [config.master, pageIndex, pageSize, query, columnFilters]);

  useEffect(() => {
    if (!isModuleData) {
      setModuleDropdownRows([]);
      return;
    }
    void loadModuleDropdownRows();
  }, [isModuleData]);

  useEffect(() => {
    const masters = Array.from(new Set(config.fields.map((field) => field.optionsFromMaster).filter(Boolean))) as string[];
    if (!masters.length) {
      setMasterOptionRows({});
      return;
    }
    let cancelled = false;
    void Promise.all(
      masters.map(async (master) => {
        try {
          if (master === "customer_principals" || master === "login_customers") {
            const response=await api.get('/api/security/gm/secmaster/customer-options');
            return [master,(master === "customer_principals" ? response.data.data.principals : []).map(normalizeRow)] as const;
          }
          if (master === "principal") {
            const pRows = await freightSelect({
              parameter: "freight_principal",
              code1: String(user?.company_code || "BSG"),
              code2: "NULL",
              code3: "NULL",
              code4: "NULL",
              number1: 1000,
            });
            return [master, pRows.map(normalizeRow)] as const;
          }
          const response = await getSecurityMaster(master, { page: 1, limit: 100000 });
          return [master, response.tableData.map(normalizeRow)] as const;
        } catch {
          return [master, []] as const;
        }
      }),
    ).then((entries) => {
      if (!cancelled) setMasterOptionRows(Object.fromEntries(entries));
    });
    return () => {
      cancelled = true;
    };
  }, [config.master, config.fields, user?.company_code]);

  useEffect(() => {
    if (!isModuleData || !formOpen) return;
    if (editMode) return;
    const nextPath = buildModuleUrlPath(form);
    if (nextPath && nextPath !== form.url_path) {
      setForm((current) => ({ ...current, url_path: nextPath }));
    }
  }, [editMode, isModuleData, formOpen, form.app_code, form.level1, form.level2, form.level3, form.url_path]);

  const loadModuleDropdownRows = async () => {
    try {
      const response = await getSecurityMaster("sec_module_dropdown", { page: 1, limit: 100000 });
      setModuleDropdownRows(response.tableData.map(normalizeRow));
    } catch {
      setModuleDropdownRows([]);
    }
  };

  const columns = useMemo<ColumnDef<Record<string, unknown>>[]>(
    () => [
      ...tableFields.map((field, index) => ({
        accessorKey: field.name,
        header: field.label,
        size: field.width || 160,
        cell: ({ row }: { row: { original: Record<string, unknown> } }) =>
          index === 0 ? (
            <button
              type="button"
              onClick={() => openEdit(row.original)}
              className="font-semibold text-[#00378C] hover:underline cursor-pointer text-left bg-transparent border-none p-0"
              title="Click to edit"
            >
              {formatValue(row.original[field.name])}
            </button>
          ) : (
            formatValue(row.original[field.name])
          ),
      })),
      {
        id: "actions",
        header: () => <div className="text-center">Actions</div>,
        size: 90,
        enableSorting: false,
        cell: ({ row }) => (
          <div className="flex items-center justify-center gap-1">
            <Button
              size="icon"
              variant="ghost"
              className="h-7 w-7 text-slate-600 hover:text-[#00378C] hover:bg-[#eff6ff] rounded-md"
              onClick={() => openEdit(row.original)}
              title="Edit"
            >
              <Edit2 size={15} />
            </Button>
            <Button
              size="icon"
              variant="ghost"
              className="h-7 w-7 text-red-700 hover:text-red-800 hover:bg-red-50 rounded-md"
              disabled={!config.deleteEnabled || ownCompanyOnly}
              onClick={() => setDeleteTarget(row.original)}
              title="Delete"
            >
              <Trash2 size={15} />
            </Button>
          </div>
        ),
      },
    ],
    [config, tableFields],
  );

  const openAdd = () => {
    if (ownCompanyOnly) { setNotice({ type: "error", message: "You can edit your own company. Contact PRODADMIN or QAADMIN to create another company." }); return; }
    setEditMode(false);
    setActiveSection(0);
    setShowPassword(false);
    setOpenOptionField(null);
    setSelectSearch({});
    setForm(makeEmpty());
    setFormOpen(true);
    setNotice(null);
  };

  const openEdit = (row: Record<string, unknown>) => {
    setEditMode(true);
    setActiveSection(0);
    setShowPassword(false);
    setOpenOptionField(null);
    setSelectSearch({});
    setForm({
      ...makeEmpty(),
      ...normalizeRow(row),
      ...(config.gmEndpoint === "secmaster" ? { userpass: "" } : {}),
      // only fields that opt in (e.g. company passwords) are blanked on edit
      ...Object.fromEntries(config.fields.filter((field) => field.clearOnEdit).map((field) => [field.name, ""])),
    });
    setFormOpen(true);
    setNotice(null);
  };

  useEffect(() => {
    if(config.master!=='sec_login')return;
    let cancelled=false;
    setMasterOptionRows(current=>({...current,login_customers:[]}));
    if(!form.prin_code || form.user_type!=='CUSTOMER')return;
    void api.get('/api/security/gm/secmaster/customer-options',{params:{prin_code:form.prin_code}}).then(response=>{
      if(!cancelled)setMasterOptionRows(current=>({...current,login_customers:response.data.data.customers.map(normalizeRow)}));
    }).catch(()=>{if(!cancelled)setNotice({type:'error',message:'Unable to load customers. Retry selecting the principal.'});});
    return ()=>{cancelled=true;};
  },[config.master,form.prin_code,form.user_type,user?.company_code]);

  const saveRecord = async (event: FormEvent) => {
    event.preventDefault();
    if (logoUploading) return;
    if(config.master==='sec_login' && form.user_type==='CUSTOMER' && (!form.prin_code || !form.cust_code)) {
      setNotice({type:'error',message:'Select a Principal and Customer for this Customer login'});return;
    }
    const missing = config.fields.find((field) => isRequiredField(field, editMode) && !String(form[field.name] ?? "").trim());
    if (missing) {
      const sectionTitles = Array.from(new Set(config.fields.filter((f) => f.name !== "company_logo").map((f) => f.section)));
      const tabIndex = sectionTitles.indexOf(missing.section);
      if (tabIndex >= 0) setActiveSection(tabIndex);
      setNotice({ type: "error", message: `${missing.label} is required` });
      return;
    }
    if (isModuleData && (!Number.isInteger(Number(form.position)) || Number(form.position) < 1)) {
      setNotice({ type: "error", message: "Position must be a whole number starting from 1" });
      return;
    }
    if (positionImpact?.affected.length) {
      const confirmed = window.confirm(positionImpact.confirmation);
      if (!confirmed) return;
    }
    setSaving(true);
    setNotice(null);
    try {
      const ctx: SecurityMutationContext = {
        fields: config.fields,
        loginId: getLoginId(user),
        companyCode: user?.company_code || "",
        editMode,
      };
      // optional custom save/update; otherwise the legacy saveSecurityMaster call
      const customSave = editMode ? config.updateApi ?? config.saveApi : config.saveApi;
      if (customSave) {
        await customSave(form, ctx);
      } else {
        const endpoint = editMode ? config.updateEndpoint || config.gmEndpoint : config.createEndpoint || config.gmEndpoint;
        const method = editMode ? config.updateMethod || "put" : config.createMethod || "post";
        await saveSecurityMaster(endpoint, buildSecurityPayload(config, form, user?.company_code), method as "post" | "put");
      }
      setFormOpen(false);
      setNotice({ type: "success", message: config.master === "sec_login" && !editMode ? (form.user_type === "CUSTOMER" ? "Customer login created with portal access. No workflow assignment is required." : "User created. Assign an application module and screen permissions before sign-in.") : `${config.title} ${editMode ? "updated" : "added"} successfully` });
      await loadRows(pageIndex, pageSize, false);
      if (isModuleData) await loadModuleDropdownRows();
    } catch (error) {
      setNotice({ type: "error", message: error instanceof Error ? error.message : `Unable to save ${config.title}` });
    } finally {
      setSaving(false);
    }
  };

  const updateFormField = (field: SecurityField, value: unknown) => {
    setForm((current) => {
      const next = { ...current, [field.name]: value };
      if(config.master==='sec_login') {
        if(field.name==='user_type') {next.prin_code='';next.cust_code='';}
        if(field.name==='prin_code')next.cust_code='';
      }
      // generic hook: a field can set other fields when it changes (e.g. payroll date -> pay month/year)
      if (field.onChangeSet) Object.assign(next, field.onChangeSet(value, next));
      if (isModuleData) {
        if (field.name === "app_code") {
          next.app_code = String(value ?? "").toUpperCase();
          next.level1 = "";
          next.level2 = "";
          next.level3 = "";
          next.position = getNextModulePosition(next.app_code, moduleDropdownRows, editMode ? form.serial_no : undefined);
        }
        if (field.name === "level1") {
          next.level2 = "";
          next.level3 = "";
        }
        if (field.name === "level2") {
          next.level3 = "";
        }
        if (field.name === "level3") {
          next.level3 = String(value ?? "").toUpperCase();
        }
        if (!editMode) {
          next.url_path = buildModuleUrlPath(next);
        }
      }
      return next;
    });
  };

  const showLockedScreenKeyNotice = () => {
    setNotice({
      type: "error",
      message: "Screen Key is locked after creation. To change page mapping, update the frontend route or use Component Name for the new screen.",
    });
  };

  const confirmDelete = async () => {
    if (!deleteTarget || !config.deleteEnabled) return;
    setSaving(true);
    setNotice(null);
    try {
      await deleteSecurityMaster(config.master, [deleteTarget[config.keyField] as string | number]);
      setDeleteTarget(null);
      setNotice({ type: "success", message: `${config.title} deleted successfully` });
      await loadRows(pageIndex, pageSize, false);
    } catch (error) {
      setNotice({ type: "error", message: error instanceof Error ? error.message : `Unable to delete ${config.title}` });
    } finally {
      setSaving(false);
    }
  };

  const pageTitle = formOpen ? (editMode ? `Edit ${config.title}` : `New ${config.title}`) : config.title;

  // ---- editor layout: group fields by optional `section` (no sections => one untitled group, as before) ----
  const formFields = config.fields.filter((field) => field.name !== "company_logo" && !(config.master === "sec_login" && ["prin_code","cust_code"].includes(field.name) && form.user_type !== "CUSTOMER"));
  const formSections = formFields.reduce<{ title?: string; fields: SecurityField[] }[]>((groups, field) => {
    const last = groups[groups.length - 1];
    if (last && last.title === field.section) last.fields.push(field);
    else groups.push({ title: field.section, fields: [field] });
    return groups;
  }, []);
  // extra tabs that are not built from fields (they render their own component); appended after the field tabs
  const extraTabs = config.master === "sec_company" ? [DESIGNATIONS_TAB] : [];
  const tabTitles = [...formSections.map((section) => section.title ?? ""), ...extraTabs];
  const hasTabs = tabTitles.length > 1 && formSections.every((section) => Boolean(section.title));
  const currentSection = Math.min(activeSection, Math.max(tabTitles.length - 1, 0));
  const isExtraTab = hasTabs && currentSection >= formSections.length;
  const gridClass =
    config.master === "sec_company"
      ? "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-4 gap-y-3"
      : config.master === "sec_login" ? "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-x-3 gap-y-2.5" : "grid grid-cols-2 lg:grid-cols-4 gap-x-3 gap-y-2.5";

  const renderField = (field: SecurityField) => (
    <Field
      label={field.label}
      required={isRequiredField(field, editMode) || (config.master === "sec_login" && form.user_type === "CUSTOMER" && ["prin_code","cust_code"].includes(field.name))}
      key={field.name}
      className={field.fullWidth ? "col-span-full" : undefined}
    >
      {config.master === "sec_company" && field.name === "curr_code" ? (
        <LookupField
          compact
          value={String(form.curr_code || "")}
          valueField="curr_code"
          displayFields={["curr_code", "curr_name"]}
          columns={[{ field: "curr_code", header: "Code" }, { field: "curr_name", header: "Currency" }]}
          loadOptions={loadCurrencyOptions}
          onChange={(value) => updateFormField(field, value)}
          disabled={saving || logoUploading}
        />
      ) : config.master === "sec_company" && field.name === "country" ? (
        <LookupField
          compact
          value={String(form.country || "")}
          valueField="country_code"
          displayFields={["country_code", "country_name"]}
          columns={[{ field: "country_code", header: "Code" }, { field: "country_name", header: "Country" }]}
          loadOptions={loadCountryOptions}
          onChange={(value) => updateFormField(field, value)}
          disabled={saving || logoUploading}
        />
      ) : (
        renderInput(
          field,
          form[field.name],
          Boolean((config.master === "sec_login" && field.name === "company_code") || (config.master === "sec_login" && field.name === "cust_code" && !form.prin_code) || (editMode && field.disabledOnEdit) || (!editMode && field.disabledOnAdd) || (field.name === "company_code" && user?.isPlatformAdmin !== true) || (isModuleData && field.name === "url_path")),
          editMode,
          showPassword,
          getFieldOptions(field.name, form, moduleDropdownRows, isModuleData),
          getSelectOptions(field, masterOptionRows, form[field.name]),
          selectSearch[field.name] || "",
          openOptionField === field.name,
          (open) => {
            setOpenOptionField(open ? field.name : null);
            if (!open) setSelectSearch((current) => ({ ...current, [field.name]: "" }));
          },
          (nextSearch) => setSelectSearch((current) => ({ ...current, [field.name]: nextSearch })),
          () => setShowPassword((current) => !current),
          (value) => updateFormField(field, value),
        )
      )}
    </Field>
  );

  return (
    <section className="grid gap-2 p-1">
      {/* ---------- Top Header (compact) ---------- */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 shadow-sm">
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="flex h-7 w-7 items-center justify-center rounded-md bg-[#00378C]/10 text-[#00378C]">
            <FileText size={14} />
          </div>
          <h1 className="m-0 truncate text-[15px] font-semibold tracking-tight text-slate-900">
            {pageTitle}
          </h1>
        </div>

        {formOpen && (
          <div className="flex items-center gap-1.5">
            <Button
              type="submit"
              form="security-master-form"
              disabled={saving || logoUploading}
              className="h-7 gap-1 bg-[#00378C] text-white hover:bg-[#002d72] shadow-sm text-xs font-semibold px-3 rounded-md"
            >
              <Save size={13} /> {saving ? "Saving..." : "Save"}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="icon"
              onClick={() => setFormOpen(false)}
              disabled={saving || logoUploading}
              aria-label="Close"
              title="Close"
              className="h-7 w-7 rounded-md"
            >
              <X size={14} />
            </Button>
          </div>
        )}
      </div>

      <AutoDismissAlert notice={notice} onClose={() => setNotice(null)} />

      {/* ---------- EDITOR ---------- */}
      {formOpen && (
        <form id="security-master-form" className="flex flex-col gap-2" onSubmit={saveRecord}>
          <div className="rounded-lg border border-slate-200 bg-white shadow-sm">
            {/* Section Header – very compact */}
            <div className="flex items-center gap-2 border-b border-slate-100 bg-slate-50/70 px-3 py-1.5 rounded-t-lg">
              <div className="flex h-5 w-5 items-center justify-center rounded bg-[#00378C]/10 text-[#00378C]">
                <FileText size={12} />
              </div>
              <h3 className="m-0 text-xs font-semibold text-slate-800">{config.title} Details</h3>
            </div>

            <div className="p-3">
              {hasTabs && (
                <div className="mb-3 flex flex-wrap gap-1 border-b border-slate-200" role="tablist">
                  {tabTitles.map((title, index) => (
                    <button
                      type="button"
                      role="tab"
                      aria-selected={index === currentSection}
                      key={title || index}
                      onClick={() => setActiveSection(index)}
                      className={`-mb-px rounded-t-md border px-3 py-1.5 text-xs font-semibold transition-colors ${
                        index === currentSection
                          ? "border-slate-200 border-b-white bg-white text-[#00378C]"
                          : "border-transparent text-slate-500 hover:bg-slate-50 hover:text-slate-800"
                      }`}
                    >
                      {title}
                    </button>
                  ))}
                </div>
              )}
              {isExtraTab && tabTitles[currentSection] === DESIGNATIONS_TAB && (
                <CompanyDesignationsTab
                  companyCode={String(form.company_code ?? "")}
                  loginId={getLoginId(user)}
                  editMode={editMode}
                  disabled={saving || logoUploading}
                  onNotice={setNotice}
                />
              )}
              {!isExtraTab && (hasTabs ? [formSections[currentSection]] : formSections).map((section, index) => (
                <div key={section.title ?? index}>
                  <div className={gridClass}>{section.fields.map(renderField)}</div>
                  {config.master === "sec_company" && currentSection === 0 && (
                    <CompanyLogoField value={String(form.company_logo || "")} disabled={saving} busy={logoUploading} onBusy={setLogoUploading} onChange={(url) => setForm((current) => ({ ...current, company_logo: url }))} onError={(message) => setNotice({ type: "error", message })} />
                  )}
                </div>
              ))}
              {positionImpact ? (
                <div className="mt-2.5 rounded-md border border-slate-200 bg-slate-50/70 px-2.5 py-1.5 text-xs text-slate-600 text-left">
                  <strong className="text-slate-900">Position preview:</strong>{" "}
                  {positionImpact.summary}
                </div>
              ) : null}
            </div>
          </div>
        </form>
      )}

      {/* ---------- LIST ---------- */}
      {!formOpen && (
        <DataTable
          columns={columns}
          data={rows}
          title={loading ? "Loading" : `${totalRows.toLocaleString()} Records`}
          searchValue={query}
          onSearchChange={(value) => {
            setQuery(value);
            setPageIndex(0);
          }}
          searchPlaceholder={`Search ${config.title.toLowerCase()}...`}
          loading={loading}
          emptyText={`No ${config.title.toLowerCase()} records found`}
          height="calc(100dvh - 150px)"
          minWidth={Math.max(900, tableFields.reduce((sum, field) => sum + (field.width || 160), 160))}
          density="grid"
          enablePagination
          enableExport={false}
          manualPagination={!hasSearch}
          manualFiltering={false}
          pageIndex={pageIndex}
          pageSize={pageSize}
          totalRows={totalRows}
          columnFilters={columnFilters}
          onColumnFiltersChange={(filters) => {
            setColumnFilters(filters);
            setPageIndex(0);
          }}
          onPageChange={setPageIndex}
          onPageSizeChange={(nextPageSize) => {
            setPageSize(nextPageSize);
            setPageIndex(0);
          }}
          actionButton={
            <div className="flex items-center gap-2">
              {!ownCompanyOnly && <Button
                type="button"
                onClick={openAdd}
                disabled={saving || logoUploading}
                className="h-8 gap-1.5 bg-[#00378C] text-white hover:bg-[#002d72] shadow-xs text-xs font-semibold px-3.5 rounded-lg"
              >
                <Plus size={14} strokeWidth={2.5} /> Add
              </Button>}
              <FinanceListActionsMenu
                fyPeriod=""
                fyPeriods={[]}
                onFyPeriodChange={() => {}}
                onExport={() =>
                  exportToCsv(
                    rows,
                    columns,
                    `${config.master}-${new Date().toISOString().slice(0, 10)}.csv`,
                  )
                }
                onRefresh={() => void loadRows()}
              />
            </div>
          }
          getRowId={(row, index) => `${String(row[config.keyField] ?? row[config.keyField.toLowerCase()] ?? config.master)}_${index}`}
        />
      )}

      {/* ---------- DELETE CONFIRM ---------- */}
      <Dialog
        open={Boolean(deleteTarget)}
        title={`Delete ${config.title}`}
        description="This action cannot be undone."
        compact
        tone="danger"
        onClose={() => setDeleteTarget(null)}
        footer={
          <>
            <Button variant="outline" onClick={() => setDeleteTarget(null)}>Close</Button>
            <Button disabled={saving || logoUploading} variant="destructive" onClick={confirmDelete}>Delete</Button>
          </>
        }
      >
        <p className="m-0 text-sm text-muted-foreground">
          Delete <strong>{deleteTarget ? formatValue(deleteTarget[config.keyField]) : ""}</strong>?
        </p>
      </Dialog>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/*  Form Field – ultra compact                                         */
/* ------------------------------------------------------------------ */

function Field({ label, required, children, className }: { label: string; required?: boolean; children: ReactNode; className?: string }) {
  return (
    <div className={`flex flex-col ${className ?? ""}`}>
      <label className="mb-0.5 block text-[11px] font-medium text-slate-600 text-left">
        {label}
        {required && <span className="ml-0.5 text-red-500">*</span>}
      </label>
      {children}
    </div>
  );
}

/** Year-only picker: date-style input that opens a year grid (12 years per page, no fixed range). */
function YearPicker({ value, disabled, placeholder, onChange }: { value: unknown; disabled: boolean; placeholder?: string; onChange: (value: unknown) => void }) {
  const [open, setOpen] = useState(false);
  const [page, setPage] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);
  const selected = Number(String(value ?? "").match(/\d{4}/)?.[0]) || undefined;
  const base = selected ?? new Date().getFullYear();
  const start = base - (base % 12) + page * 12;

  useEffect(() => {
    if (!open) return;
    const close = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);

  return (
    <div className="relative" ref={containerRef}>
      <input
        readOnly
        disabled={disabled}
        value={selected ? String(selected) : ""}
        placeholder={placeholder || "Select year"}
        className={`${inputClass} cursor-pointer pr-8`}
        onClick={() => {
          setPage(0);
          setOpen((current) => !current);
        }}
        onKeyDown={(event) => {
          if (event.key === "Escape") setOpen(false);
        }}
      />
      <Calendar size={14} className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-slate-500" />
      {open && !disabled && (
        <div className="absolute left-0 top-[calc(100%+4px)] z-[140] w-56 rounded-lg border border-slate-200 bg-white p-2 text-sm shadow-xl">
          <div className="mb-1.5 flex items-center justify-between">
            <button type="button" className="grid h-6 w-6 place-items-center rounded hover:bg-slate-100" onClick={() => setPage((current) => current - 1)} aria-label="Previous years">
              <ChevronLeft size={14} />
            </button>
            <span className="text-xs font-semibold text-slate-700">{start} - {start + 11}</span>
            <button type="button" className="grid h-6 w-6 place-items-center rounded hover:bg-slate-100" onClick={() => setPage((current) => current + 1)} aria-label="Next years">
              <ChevronRight size={14} />
            </button>
          </div>
          <div className="grid grid-cols-3 gap-1">
            {Array.from({ length: 12 }, (_, index) => start + index).map((year) => (
              <button
                type="button"
                key={year}
                className={`h-7 rounded-md text-xs font-medium ${
                  year === selected ? "bg-[#00378C] text-white" : "text-slate-800 hover:bg-[#eff6ff] hover:text-[#00378C]"
                }`}
                onClick={() => {
                  onChange(String(year));
                  setOpen(false);
                }}
              >
                {year}
              </button>
            ))}
          </div>
          <div className="mt-1.5 flex justify-end border-t border-slate-100 pt-1.5">
            <button
              type="button"
              className="rounded px-2 py-0.5 text-xs text-slate-500 hover:bg-slate-100 hover:text-slate-900"
              onClick={() => {
                onChange("");
                setOpen(false);
              }}
            >
              Clear
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function isRequiredField(field: SecurityField, editMode: boolean) {
  return Boolean(field.required || (field.requiredOnCreate && !editMode));
}

function renderInput(
  field: SecurityField,
  value: unknown,
  disabled: boolean,
  editMode: boolean,
  showPassword: boolean,
  fieldOptions: string[],
  selectOptions: { label: string; value: string }[],
  selectSearch: string,
  optionsOpen: boolean,
  onOptionsOpenChange: (open: boolean) => void,
  onSelectSearchChange: (value: string) => void,
  onTogglePassword: () => void,
  onChange: (value: unknown) => void,
) {
  if (fieldOptions.length) {
    const currentValue = String(value ?? "");
    const visibleOptions = fieldOptions
      .filter((option) => !currentValue || option.toLowerCase().includes(currentValue.toLowerCase()))
      .slice(0, 12);
    return (
      <div className="relative">
        <input
          disabled={disabled}
          maxLength={field.maxLength}
          type={field.type === "number" ? "number" : "text"}
          value={disabled && !value ? "" : String(value ?? "")}
          placeholder={editMode && field.editPlaceholder ? field.editPlaceholder : field.placeholder}
          className={`${inputClass} pr-8`}
          onFocus={() => onOptionsOpenChange(true)}
          onChange={(event) => {
            onChange(field.type === "number" ? Number(event.target.value || 0) : event.target.value);
            onOptionsOpenChange(true);
          }}
          onKeyDown={(event) => {
            if (event.key === "Escape") onOptionsOpenChange(false);
          }}
        />
        <button
          type="button"
          disabled={disabled}
          className="absolute right-1 top-1/2 grid h-5 w-5 -translate-y-1/2 place-items-center rounded text-slate-500 hover:bg-slate-100 hover:text-slate-900 disabled:pointer-events-none"
          onClick={() => onOptionsOpenChange(!optionsOpen)}
          aria-label={`Show ${field.label} options`}
        >
          <span className="text-[9px]">▼</span>
        </button>
        {optionsOpen && !disabled && (
          <div
            className="absolute left-0 right-0 top-[calc(100%+4px)] z-[90] overflow-hidden rounded-md border border-slate-200 bg-white text-sm shadow-xl"
            onMouseDown={(event) => event.preventDefault()}
          >
            <div className="max-h-56 overflow-auto p-1">
              {visibleOptions.length ? (
                visibleOptions.map((option) => (
                  <button
                    type="button"
                    className="flex w-full items-center rounded px-2.5 py-1.5 text-left text-sm font-medium hover:bg-[#eff6ff] hover:text-[#00378C]"
                    onClick={() => {
                      onChange(field.type === "number" ? Number(option || 0) : option);
                      onOptionsOpenChange(false);
                    }}
                    key={option}
                  >
                    <span className="min-w-0 truncate">{option}</span>
                  </button>
                ))
              ) : (
                <div className="px-3 py-2 text-xs text-slate-500">No matching options</div>
              )}
            </div>
          </div>
        )}
      </div>
    );
  }
  if (field.type === "year") {
    return <YearPicker value={value} disabled={disabled} placeholder={field.placeholder} onChange={onChange} />;
  }
  if (field.type === "checkbox") {
    // stored as "Y" / "N"
    return (
      <label className="flex h-7 items-center gap-2 text-sm text-slate-700">
        <input
          type="checkbox"
          disabled={disabled}
          checked={String(value ?? "").trim().toUpperCase() === "Y"}
          onChange={(event) => onChange(event.target.checked ? "Y" : "N")}
          className="h-4 w-4 rounded border-slate-300 accent-[#00378C]"
        />
        Half Day
      </label>
    );
  }
  if (field.type === "select") {
    const options = selectOptions.length ? selectOptions : field.options || [];
    if (field.optionsFromMaster) {
      const currentValue = String(value ?? "");
      const selectedOption = options.find((option) => option.value === currentValue);
      const visibleOptions = options
        .filter((option) => {
          const needle = selectSearch.trim().toLowerCase();
          if (!needle) return true;
          return option.label.toLowerCase().includes(needle) || option.value.toLowerCase().includes(needle);
        })
        .slice(0, 200);

      return (
        <div className="relative">
          <button
            type="button"
            disabled={disabled}
            className="flex h-7 w-full items-center justify-between gap-2 rounded-md border border-slate-200 bg-white px-2 text-left text-sm text-slate-900 focus:border-[#00378C] focus:outline-none focus:ring-1 focus:ring-[#00378C]/30 disabled:bg-slate-50 disabled:text-slate-500 disabled:cursor-not-allowed"
            onClick={() => onOptionsOpenChange(!optionsOpen)}
            onKeyDown={(event) => {
              if (event.key === "Escape") onOptionsOpenChange(false);
            }}
            aria-haspopup="listbox"
            aria-expanded={optionsOpen}
          >
            <span className={selectedOption ? "min-w-0 truncate" : "min-w-0 truncate text-slate-400"}>
              {selectedOption?.label || `Select ${field.label}`}
            </span>
            <ChevronDown size={14} className="shrink-0 text-slate-500" />
          </button>
          {optionsOpen && !disabled && (
            <div
              className="absolute left-0 top-[calc(100%+4px)] z-[140] w-full min-w-[260px] overflow-hidden rounded-lg border border-slate-200 bg-white text-sm shadow-xl"
              onMouseDown={(event) => event.preventDefault()}
            >
              <div className="border-b border-slate-100 bg-white p-1.5">
                <div className="relative">
                  <Search size={13} className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    className="h-7 w-full rounded-md border border-slate-200 bg-white py-1 pl-7 pr-2 text-sm outline-none focus:border-[#00378C] focus:ring-1 focus:ring-[#00378C]/30"
                    placeholder={`Search ${field.label.toLowerCase()}...`}
                    value={selectSearch}
                    autoFocus
                    onChange={(event) => onSelectSearchChange(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === "Escape") onOptionsOpenChange(false);
                    }}
                  />
                </div>
              </div>
              <div className="max-h-48 overflow-y-auto p-1" role="listbox">
                {visibleOptions.length ? (
                  visibleOptions.map((option) => {
                    const selected = option.value === currentValue;
                    return (
                      <button
                        type="button"
                        className="flex h-7 w-full items-center justify-between gap-2 rounded-md px-2.5 text-left text-sm font-medium hover:bg-[#eff6ff] hover:text-[#00378C]"
                        onClick={() => {
                          onChange(option.value);
                          onSelectSearchChange("");
                          onOptionsOpenChange(false);
                        }}
                        key={option.value}
                        role="option"
                        aria-selected={selected}
                      >
                        <span className="min-w-0 truncate">{option.label}</span>
                        {selected && <Check size={14} className="shrink-0 text-[#00378C]" />}
                      </button>
                    );
                  })
                ) : (
                  <div className="px-3 py-2 text-xs text-slate-500">No matching options</div>
                )}
              </div>
            </div>
          )}
        </div>
      );
    }
    const rawValue = String(value ?? "").trim();
    const matched = options.find((option) => option.value.toLowerCase() === rawValue.toLowerCase());
    const selectValue = matched ? matched.value : rawValue;
    // a stored code that is not in the list is still shown (never silently lost)
    const finalOptions = rawValue && !matched ? [...options, { label: rawValue, value: rawValue }] : options;
    return (
      <select
        disabled={disabled}
        value={selectValue}
        onChange={(event) => onChange(event.target.value)}
        className={inputClass}
      >
        <option value="">Select {field.label}</option>
        {finalOptions.map((option) => (
          <option value={option.value} key={option.value}>{option.label}</option>
        ))}
      </select>
    );
  }
  if (field.type === "password") {
    return (
      <div className="relative">
        <input
          disabled={disabled}
          minLength={field.name.toLowerCase() === "userpass" ? 8 : undefined}
          maxLength={field.name.toLowerCase() === "userpass" ? 20 : field.maxLength}
          type={showPassword ? "text" : "password"}
          value={String(value ?? "")}
          placeholder={editMode && field.editPlaceholder ? field.editPlaceholder : field.placeholder}
          className={`${inputClass} pr-9`}
          onChange={(event) => onChange(event.target.value)}
        />
        <button
          type="button"
          className="absolute right-1 top-1/2 grid h-5 w-5 -translate-y-1/2 place-items-center rounded text-slate-500 hover:bg-slate-100 hover:text-slate-900"
          onClick={onTogglePassword}
          aria-label={showPassword ? "Hide password" : "Show password"}
          title={showPassword ? "Hide password" : "Show password"}
        >
          {showPassword ? <EyeOff size={14} /> : <Eye size={14} />}
        </button>
      </div>
    );
  }
  if (field.type === "textarea") {
    return (
      <textarea
        disabled={disabled}
        rows={3}
        maxLength={field.maxLength}
        value={String(value ?? "")}
        placeholder={field.placeholder}
        className={textareaClass}
        onChange={(event) => onChange(event.target.value)}
      />
    );
  }
  return (
    <input
      disabled={disabled}
      maxLength={field.maxLength}
      type={field.type === "number" ? "number" : field.type === "email" ? "email" : field.type === "date" ? "date" : "text"}
      value={field.type === "date" ? String(value ?? "").slice(0, 10) : disabled && !value ? "" : String(value ?? "")}
      placeholder={editMode && field.editPlaceholder ? field.editPlaceholder : field.placeholder}
      className={inputClass}
      onChange={(event) =>
        onChange(
          field.type === "number"
            ? field.nullable && event.target.value === "" ? "" : Number(event.target.value || 0)
            : event.target.value,
        )
      }
    />
  );
}

/* ------------------------------------------------------------------ */
/*  Helpers (unchanged)                                                */
/* ------------------------------------------------------------------ */

function getFieldOptions(fieldName: string, form: Record<string, unknown>, rows: Record<string, unknown>[], isModuleData: boolean) {
  if (!isModuleData) return [];
  const appCode = String(form.app_code ?? "");
  const level1 = String(form.level1 ?? "");
  const level2 = String(form.level2 ?? "");
  const filtered = rows.filter((row) => {
    if (fieldName === "app_code") return true;
    if (appCode && String(row.app_code ?? "") !== appCode) return false;
    if (fieldName === "level1") return true;
    if (level1 && String(row.level1 ?? "") !== level1) return false;
    if (fieldName === "level2") return true;
    if (level2 && String(row.level2 ?? "") !== level2) return false;
    return fieldName === "level3";
  });
  const optionKey = fieldName === "app_code" ? "app_code" : fieldName;
  return uniqueStrings(filtered.map((row) => row[optionKey]));
}

function getSelectOptions(field: SecurityField, optionRows: Record<string, Record<string, unknown>[]>, currentValue: unknown) {
  if (!field.optionsFromMaster) return [];
  const valueKey = field.optionValue || field.name;
  const rows = (optionRows[field.optionsFromMaster] || []).filter((row) => matchesOptionFilter(row, field.optionFilter));
  const options = rows
    .map((row) => {
      const value = String(row[valueKey] ?? row[valueKey.toLowerCase()] ?? "").trim();
      if (!value) return null;
      const labelParts = (field.optionLabelFields?.length ? field.optionLabelFields : [valueKey])
        .map((key) => String(row[key] ?? row[key.toLowerCase()] ?? "").trim())
        .filter(Boolean);
      return { value, label: labelParts.length ? labelParts.join(" - ") : value };
    })
    .filter((option): option is { label: string; value: string } => Boolean(option));
  const uniqueOptions = Array.from(new Map(options.map((option) => [option.value, option])).values());
  const value = String(currentValue ?? "").trim();
  if (value && !uniqueOptions.some((option) => option.value === value)) {
    uniqueOptions.unshift({ value, label: value });
  }
  return uniqueOptions.sort((a, b) => a.label.localeCompare(b.label));
}

function matchesOptionFilter(row: Record<string, unknown>, optionFilter?: Record<string, string>) {
  if (!optionFilter) return true;
  return Object.entries(optionFilter).every(([key, expected]) => {
    const value = row[key] ?? row[key.toLowerCase()];
    return String(value ?? "").trim().toUpperCase() === expected.toUpperCase();
  });
}

function uniqueStrings(values: unknown[]) {
  return Array.from(new Set(values.map((value) => String(value ?? "").trim()).filter(Boolean))).sort((a, b) => a.localeCompare(b));
}

function getNextModulePosition(appCode: unknown, rows: Record<string, unknown>[], excludeSerial?: unknown) {
  const app = String(appCode ?? "").trim().toUpperCase();
  if (!app) return 1;
  const moduleRows = rows
    .filter((row) =>
      String(row.app_code ?? "").trim().toUpperCase() === app &&
      Number(row.serial_no) !== Number(excludeSerial),
    );
  // Positions are maintained as a compact 1..N sequence. Count-based next
  // position stays correct even while legacy data still contains gaps.
  return moduleRows.length + 1;
}

function getPositionImpact(
  form: Record<string, unknown>,
  rows: Record<string, unknown>[],
  editMode: boolean,
) {
  const appCode = String(form.app_code ?? "").trim().toUpperCase();
  const requested = Math.trunc(Number(form.position));
  if (!appCode || !Number.isFinite(requested) || requested < 1) return null;

  const serialNo = Number(form.serial_no);
  const current = editMode ? rows.find((row) => Number(row.serial_no) === serialNo) : undefined;
  const oldAppCode = String(current?.app_code ?? "").trim().toUpperCase();
  const currentAppRows = rows
    .filter((row) => String(row.app_code ?? "").trim().toUpperCase() === oldAppCode)
    .sort((left, right) => Number(left.position) - Number(right.position));
  const oldOrdinal = currentAppRows.findIndex((row) => Number(row.serial_no) === serialNo) + 1;
  const targetRows = rows
    .filter((row) => String(row.app_code ?? "").trim().toUpperCase() === appCode && Number(row.serial_no) !== serialNo)
    .sort((left, right) => Number(left.position) - Number(right.position));
  const finalPosition = Math.min(requested, targetRows.length + 1);

  let affected: Record<string, unknown>[] = [];
  let direction = "";
  if (!current || oldAppCode !== appCode) {
    affected = targetRows.slice(finalPosition - 1);
    direction = "down by one";
  } else if (finalPosition < oldOrdinal) {
    affected = targetRows.slice(finalPosition - 1, oldOrdinal - 1);
    direction = "down by one";
  } else if (finalPosition > oldOrdinal) {
    affected = targetRows.slice(oldOrdinal - 1, finalPosition - 1);
    direction = "up by one";
  }

  const screenName = getMenuScreenName(form) || "This screen";
  const detail = affected.length
    ? ` ${affected.length} existing ${appCode} screen${affected.length === 1 ? "" : "s"} will move ${direction}.`
    : " No existing screen will move.";

  return {
    affected,
    summary: `${screenName} will be position ${finalPosition} of ${targetRows.length + 1}.${detail}`,
    confirmation: `Change ${screenName} to position ${finalPosition} in ${appCode}?${detail}`,
  };
}

function getMenuScreenName(row: Record<string, unknown>) {
  return [row.level3, row.level2, row.level1]
    .map((value) => String(value ?? "").trim())
    .find((value) => value && value.toLowerCase() !== "null") || "";
}

function buildModuleUrlPath(form: Record<string, unknown>) {
  return [form.app_code, form.level1, form.level2, form.level3]
    .map((part) => String(part ?? "").trim())
    .filter(Boolean)
    .join("/")
    .toLowerCase();
}

function buildSecurityPayload(config: SecurityMasterConfig, form: Record<string, unknown>, companyCode?: string) {
  const fieldNames = new Set(config.fields.map((field) => field.name));
  const payload: Record<string, unknown> = {};
  config.fields.forEach((field) => {
    if (config.gmEndpoint === "secmaster" && field.name === "id" && !String(form.id ?? "").trim()) return;
    if (config.gmEndpoint === "secmaster" && field.name === "userpass" && !String(form.userpass ?? "").trim()) return;
    if (config.gmEndpoint === "secmoduledata" && field.name === "serial_no" && !String(form.serial_no ?? "").trim()) return;
    payload[field.name] = form[field.name];
  });
  if (fieldNames.has("company_code")) {
    payload.company_code = form.company_code || companyCode || "";
  }
  if (fieldNames.has("COMPANY_CODE")) {
    payload.COMPANY_CODE = form.COMPANY_CODE || companyCode || "";
  }
  return payload;
}

function normalizeRow(row: Record<string, unknown>) {
  const normalized: Record<string, unknown> = { ...row };
  Object.entries(row).forEach(([key, value]) => {
    normalized[key.toLowerCase()] = value;
    normalized[toSnakeCase(key)] = value;
  });
  alias(normalized, "app_code", ["appcode", "appCode", "APP_CODE"]);
  alias(normalized, "serial_no", ["serialno", "serialNo", "SERIAL_NO"]);
  alias(normalized, "level1", ["LEVEL1"]);
  alias(normalized, "level2", ["LEVEL2"]);
  alias(normalized, "level3", ["LEVEL3"]);
  alias(normalized, "url_path", ["urlpath", "urlPath", "URL_PATH"]);
  alias(normalized, "company_code", ["companycode", "companyCode", "COMPANY_CODE"]);
  return normalized;
}

function toSnakeCase(value: string) {
  return value
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/[\s-]+/g, "_")
    .toLowerCase();
}

function alias(row: Record<string, unknown>, target: string, sources: string[]) {
  if (row[target] !== undefined) return;
  const source = sources.find((key) => row[key] !== undefined);
  if (source) row[target] = row[source];
}

function formatValue(value: unknown) {
  if (value === null || value === undefined) return "";
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  return String(value);
}