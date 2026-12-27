import type { HrMasterConfig } from "./HrMasterPage";
import type { WmsMasterField } from "../wms/WmsSimpleMasterPage";
import { DynamicMutationParams, executeDynamicMutationColumn90 } from "../../api/lookups";

/* ------------------------------------------------------------------ */
/*  Shared option lists                                                */
/* ------------------------------------------------------------------ */

const yesNo = [
  { label: "No", value: "N" },
  { label: "Yes", value: "Y" },
];

const activeInactive = [
  { label: "Active", value: "A" },
  { label: "Inactive", value: "I" },
];

const activeInactiveYN = [
  { label: "Active", value: "Y" },
  { label: "Inactive", value: "N" },
];

/* ------------------------------------------------------------------ */
/*  Shared dropdowns (WMS style: dropdownParam + display/value keys)   */
/*  WmsMasterForm adds loginid + code1 (company) automatically.        */
/* ------------------------------------------------------------------ */

const countryDropdown: Partial<WmsMasterField> = {
  dropdownParam: "DROP_DOWN_COUNTRY",
  dropdownDisplayFields: ["country_code", "country_name"],
  dropdownValueKey: "country_code",
  dropdownDisplaySeparator: " - ",
};

const mainBankDropdown: Partial<WmsMasterField> = {
  dropdownParam: "MST_HR_Main_Bank",
  dropdownDisplayFields: ["main_bank_code", "main_bank_name"],
  dropdownValueKey: "main_bank_code",
  dropdownDisplaySeparator: " - ",
};

const religionDropdown: Partial<WmsMasterField> = {
  dropdownParam: "MST_HR_MS_HR_RELIGION",
  dropdownDisplayFields: ["religion_code", "religion_name"],
  dropdownValueKey: "religion_code",
  dropdownDisplaySeparator: " - ",
};

const divisionDropdown: Partial<WmsMasterField> = {
  dropdownParam: "HR_DROPDOWN_MS_DIVISION",
  dropdownDisplayFields: ["div_code", "div_name"],
  dropdownValueKey: "div_code",
  dropdownDisplaySeparator: " - ",
};

/** Department list filtered by the selected division (div_code -> code2). */
const departmentByDivisionDropdown: Partial<WmsMasterField> = {
  dropdownParam: "HR_DROPDOWN_MS_DEPARTMENT",
  dropdownCodeMap: { div_code: "code2" },
  dropdownDisplayFields: ["dept_code", "dept_name"],
  dropdownValueKey: "dept_code",
  dropdownDisplaySeparator: " - ",
};

/** Section head list (employees with manager). */
const sectionHeadDropdown: Partial<WmsMasterField> = {
  dropdownParam: "EDUCATION_QUALIFICATION_HR_EMPLOYEE_LIST_WITH_MANAGER",
  dropdownDisplayFields: ["employee_id", "employee_name"],
  dropdownValueKey: "employee_id",
  dropdownDisplaySeparator: " - ",
};
/* ------------------------------------------------------------------ */
/*  Helpers                                                            */
/* ------------------------------------------------------------------ */

const dynamicList = (parameter: string, useCompany = false) => (context: { loginid: string; companyCode: string }) => ({
  parameter,
  loginid: context.loginid,
  code1: useCompany ? context.companyCode : "",
  code2: "",
});

/** Full list-query shape used by the column90 procedures. */
const fullList = (parameter: string) => (context: { loginid: string; companyCode: string }) => ({
  parameter,
  loginid: context.loginid,
  code1: context.companyCode,
  code2: "",
  code3: "",
  code4: "",
  number1: 0,
  number2: 0,
  number3: 0,
  number4: 0,
  date1: null,
  date2: null,
  date3: null,
  date4: null,
});

const text = (form: Record<string, unknown>, key: string, fallback = "") => String(form[key] ?? fallback);
const num = (form: Record<string, unknown>, key: string) => {
  const value = Number(form[key]);
  return Number.isFinite(value) ? value : undefined;
};
const dateText = (form: Record<string, unknown>, key: string) => text(form, key);

/* ------------------------------------------------------------------ */
/*  Configs                                                            */
/* ------------------------------------------------------------------ */

export const hrMasterConfigs: Record<string, HrMasterConfig> = {
  // department: {
  //   title: "Department Master",
  //   subtitle: "Maintain HR departments, division link, department head, address and contact details.",
  //   master: "hrDepartment",
  //   gmEndpoint: "department",
  //   routeKeys: ["hrdepartment", "hr_department", "department"],
  //   keyField: "dept_code",
  //   fields: [
  //     // General
  //     { name: "dept_code", label: "Department Code", required: true, disabledOnEdit: true, width: 160, section: "General" },
  //     { name: "dept_name", label: "Department Name", required: true, width: 260, colSpan: 2, section: "General" },
  //     { name: "dept_short_name", label: "Short Name", required: true, width: 140, section: "General" },
  //     { name: "div_code", label: "Division", required: true, width: 130, section: "General" },
  //     { name: "status", label: "Status", type: "select", options: yesNo, required: true, width: 120, section: "General" },
  //     { name: "dept_head_id", label: "Department Head", width: 160, section: "General" },
  //     { name: "enterprice_code", label: "Enterprise Code", table: false, section: "General" },

  //     // Contact
  //     { name: "phone", label: "Phone", width: 150, section: "Contact Details" },
  //     { name: "fax", label: "Fax", table: false, section: "Contact Details" },
  //     { name: "email", label: "Email", type: "email", width: 220, colSpan: 2, section: "Contact Details" },

  //     // Address
  //     { name: "dept_addr1", label: "Address 1", table: false, colSpan: 2, section: "Address Details" },
  //     { name: "dept_addr2", label: "Address 2", table: false, colSpan: 2, section: "Address Details" },
  //     { name: "dept_addr3", label: "Address 3", table: false, colSpan: 2, section: "Address Details" },

  //     // Remarks
  //     { name: "remarks", label: "Remarks", table: false, type: "textarea", colSpan: 3, section: "Remarks" },
  //   ],
  //   defaults: { status: "Y" },
  //   deleteMode: "master",
  // },

  division: {
    title: "Division Master",
    subtitle: "Maintain HR divisions, payroll settings, contacts and invoice bank details.",
    master: "hrDivision",
    gmEndpoint: "division",
    routeKeys: ["hrdivision", "hr_division", "division"],
    keyField: "div_code",
    fields: [
      // General
      { name: "div_code", label: "Division Code", required: true, disabledOnEdit: true, width: 150, section: "General" },
      { name: "div_name", label: "Division Name", required: true, width: 260, colSpan: 2, section: "General" },
      { name: "div_short_name", label: "Short Name", required: true, width: 140, section: "General" },
      { name: "country_code", label: "Country", width: 120, ...countryDropdown, section: "General" },
      { name: "div_head_id", label: "Division Head", width: 150, section: "General" },
      { name: "status", label: "Status", type: "select", options: yesNo, required: true, width: 120, section: "General" },

      // Contact
      { name: "phone", label: "Phone", width: 150, section: "Contact Details" },
      { name: "email", label: "Email", type: "email", width: 220, colSpan: 2, section: "Contact Details" },

      // Payroll
      { name: "payroll_status", label: "Payroll Status", width: 150, section: "Payroll" },
      { name: "pay_month", label: "Pay Month", type: "number", width: 120, section: "Payroll" },
      { name: "pay_year", label: "Pay Year", type: "number", width: 120, section: "Payroll" },
      { name: "normal_working_hrs", label: "Normal Working Hours", type: "number", table: false, section: "Payroll" },
      { name: "payroll_date", label: "Payroll Date", type: "date", table: false, section: "Payroll" },
      { name: "payroll_cutoff_date", label: "Payroll Cutoff Date", type: "date", table: false, section: "Payroll" },

      // Address
      { name: "div_address1", label: "Address 1", table: false, colSpan: 2, section: "Address Details" },
      { name: "div_address2", label: "Address 2", table: false, colSpan: 2, section: "Address Details" },
      { name: "div_address3", label: "Address 3", table: false, colSpan: 2, section: "Address Details" },

      // Invoice bank
      { name: "bank_name_inv", label: "Invoice Bank", table: false, colSpan: 2, section: "Invoice Bank" },
      { name: "ac_code_inv", label: "Invoice A/C Code", table: false, colSpan: 2, section: "Invoice Bank" },
      { name: "swift_code_inv", label: "Swift Code", table: false, colSpan: 2, section: "Invoice Bank" },

      { name: "remarks", label: "Remarks", table: false, type: "textarea", colSpan: 3, section: "Remarks" },
    ],
    defaults: { status: "Y" },
    deleteMode: "master",

  },

  airport: {
    title: "Airport Master",
    subtitle: "Maintain airport codes, fare class, ticket fares, currency and destination country.",
    master: "hrAirport",
    gmEndpoint: "airport",
    routeKeys: ["hrairport", "hr_airport", "airport"],
    keyField: "airport_code",
    fields: [
      // General
      { name: "airport_code", label: "Airport Code", required: true, disabledOnEdit: true, width: 150, section: "General" },
      { name: "airport_name", label: "Airport Name", required: true, width: 260, colSpan: 2, section: "General" },
      { name: "airport_short_name", label: "Short Name", width: 140, section: "General" },
      { name: "destination_country", label: "Destination Country", width: 170, colSpan: 2, section: "General" },
      { name: "status", label: "Status", type: "select", options: activeInactive, width: 120, section: "General" },

      // Fares
      { name: "fair_class", label: "Fare Class", required: true, width: 120, section: "Fare Details" },
      { name: "adult_ticket_fair", label: "Adult Fare", type: "number", required: true, width: 130, section: "Fare Details" },
      { name: "curr_code", label: "Currency", width: 120, section: "Fare Details" },
      { name: "ex_rate", label: "Exchange Rate", type: "number", width: 140, section: "Fare Details" },
      { name: "fc_adult_fair", label: "First Class Adult Fare", type: "number", table: false, section: "Fare Details" },
      { name: "fc_child_fair", label: "First Class Child Fare", type: "number", table: false, section: "Fare Details" },
      { name: "fc_infant_fair", label: "First Class Infant Fare", type: "number", table: false, section: "Fare Details" },

      { name: "remarks", label: "Remarks", table: false, type: "textarea", colSpan: 3, section: "Remarks" },
    ],
    defaults: { status: "A", fair_class: "E", adult_ticket_fair: 0, ex_rate: 1 },
    deleteMode: "master",
  },

  employeestatus: {
    title: "Employee Status Master",
    subtitle: "Maintain employee status codes used by employee and HR flow screens.",
    master: "hrEmployeeStatus",
    gmEndpoint: "employeestatus",
    routeKeys: ["hremployeestatus", "hr_employee_status", "employee_status", "empstatus"],
    keyField: "empstatus_code",
    fields: [
      { name: "empstatus_code", label: "Status Code", required: true, disabledOnEdit: true, width: 140, section: "General" },
      { name: "empstatus_name", label: "Status Name", required: true, width: 260, section: "General" },
      { name: "empstatus_short_desc", label: "Short Description", width: 170, section: "General" },
      { name: "remarks", label: "Remarks", width: 280, section: "General" },
    ],
    deleteMode: "master",
  },

  // ── Main Bank ──────────────────────────────────────────────────────────────
  bank: {
    title: "Bank Master",
    subtitle: "Maintain HR bank code, address, contact, company account and remarks.",
    master: "bank",
    gmEndpoint: "bank",
    routeKeys: ["bank", "bank_master", "banks_master", "main_bank", "main_banks", "hrbank", "hr_bank"],
    keyField: "main_bank_code",
    reportEndpoint: "/wms/main-bank/html",
    source: "dynamic",
    mutationMode: "column90",
    listQuery: fullList("MST_HR_Main_Bank"),
    buildSave: (form, context) => {
      const code = text(form, "main_bank_code").trim().toUpperCase();
      const oldCode = form._edit_key ? String(form._edit_key) : "";

      const duplicate = context.rows.some((row) => {
        const existing = text(row, "main_bank_code");
        return existing !== oldCode && existing.trim().toUpperCase() === code;
      });
      if (duplicate) throw new Error(`Bank code ${code} already exists`);

      return {
        parameter: "mst_hr_main_bank_ins_upd",
        loginid: context.loginid,
        val1s1: context.companyCode,
        val1s2: oldCode || code,
        val1s18: oldCode ? code : "",
        val1s3: text(form, "main_bank_name"),
        val1s4: text(form, "main_bank_short_name"),
        val1s5: text(form, "main_bank_addr1"),
        val1s6: text(form, "main_bank_addr2"),
        val1s7: text(form, "main_bank_addr3"),
        val1s8: text(form, "country_code"),
        val1s9: text(form, "phone"),
        val1s10: text(form, "fax"),
        val1s11: text(form, "email"),
        val1s12: text(form, "current_acc_code"),
        val1s13: text(form, "payer_bk_short_name"),
        val1s14: text(form, "remarks"),
        val1s15: text(form, "payer_ac_iban"),
        val1s16: text(form, "status", "A"),
        val1s17: text(form, "bk_bic_swift"),
      };
    },
    buildDelete: (row, context) => ({
      parameter: "MST_HR_DEL_MAIN_BANK",
      loginid: context.loginid,
      code1: context.companyCode,
      code2: text(row, "main_bank_code"),
    }),
    fields: [
      // General
      { name: "main_bank_code", label: "Bank Code", required: true, width: 140, maxLength: 10, section: "General" },
      { name: "main_bank_name", label: "Bank Name", required: true, width: 280, maxLength: 50, colSpan: 2, section: "General" },
      { name: "main_bank_short_name", label: "Short Name", width: 150, maxLength: 4, section: "General" },
      { name: "status", label: "Status", type: "select", options: activeInactive, required: true, table: false, section: "General" },

      // Bank identifiers
      { name: "payer_bk_short_name", label: "Bank Short Name", table: false, maxLength: 4, section: "Bank Identifiers" },
      { name: "payer_ac_iban", label: "Bank IBAN", table: false, maxLength: 34, colSpan: 2, section: "Bank Identifiers" },
      { name: "bk_bic_swift", label: "Bank BIC/Swift", table: false, maxLength: 11, section: "Bank Identifiers" },

      // Address
      { name: "main_bank_addr1", label: "Address", required: true, table: false, maxLength: 100, colSpan: 2, section: "Address Details" },
      { name: "main_bank_addr2", label: "Address 2", table: false, maxLength: 100, colSpan: 2, section: "Address Details" },
      { name: "main_bank_addr3", label: "Address 3", table: false, maxLength: 100, colSpan: 2, section: "Address Details" },
      { name: "country_code", label: "Country Code", required: true, table: false, colSpan: 2, ...countryDropdown, section: "Address Details" },

      // Contact
      { name: "phone", label: "Phone", table: false, maxLength: 20, section: "Contact Details" },
      { name: "fax", label: "Fax", table: false, maxLength: 20, section: "Contact Details" },
      { name: "email", label: "Email", type: "email", table: false, maxLength: 100, colSpan: 2, section: "Contact Details" },

      { name: "remarks", label: "Remarks", table: false, maxLength: 200, type: "textarea", colSpan: 3, section: "Remarks" },
    ],
    defaults: { status: "A" },
    deleteMode: "master",
    ediKey: "MAINBANK", // shows the Import button; must match a key in the procedure's table mapping
  },

  // ── Bank (branch) ──────────────────────────────────────────────────────────
hrbank: {
  title: "Bank",
  subtitle: "Maintain HR bank code, address, contact and remarks.",
  master: "hrbank",
  gmEndpoint: "hrbank",
  routeKeys: ["hrbank", "hr_bank", "bank", "banks"],
  keyField: "bank_code",
  reportEndpoint: "/wms/bank/html",
  source: "dynamic",
  mutationMode: "column90",
  listQuery: fullList("MST_HR_Bank"),

  // ── EDI import ──
  ediKey: "BANK", // shows the Import button; must match a key in the procedure's table mapping

  buildSave: (form, context) => ({
    parameter: "mst_hr_bank_ins_upd",
    loginid: context.loginid,
    val1s1: context.companyCode,
    val1s2: form._edit_key ? String(form._edit_key) : "",
    val1s3: text(form, "bank_name"),
    val1s4: text(form, "bank_short_name"),
    val1s5: text(form, "main_bank_code"),
    val1s6: text(form, "company_flag", "N"),
    val1s7: text(form, "bank_addr1"),
    val1s8: text(form, "bank_addr2"),
    val1s9: text(form, "bank_addr3"),
    val1s10: text(form, "country_code"),
    val1s11: text(form, "phone"),
    val1s12: text(form, "fax"),
    val1s13: text(form, "email"),
    val1s14: text(form, "comp_acct_code"),
    val1s15: text(form, "remarks"),
    val1s16: text(form, "status", "A"),
    val1s17: form._edit_key ? text(form, "bank_code") : "",
  }),
  buildDelete: (row, context) => ({
    parameter: "MST_HR_DEL_BANK",
    loginid: context.loginid,
    code1: context.companyCode,
    code2: text(row, "bank_code"),
  }),
  fields: [
    // General
    { name: "bank_code", label: "Bank Code", hideOnAdd: true, disabledOnEdit: true, width: 140, section: "General" },
    { name: "bank_name", label: "Bank Name", required: true, width: 280, maxLength: 50, colSpan: 2, section: "General" },
    { name: "bank_short_name", label: "Short Name", width: 150, maxLength: 10, section: "General" },
    { name: "main_bank_code", label: "Main Bank Code", required: true, width: 160, table: false, colSpan: 2, ...mainBankDropdown, section: "General" },
    { name: "company_flag", label: "Company Branch", type: "select", options: yesNo, width: 150, table: false, section: "General" },
    { name: "status", label: "Status", type: "select", options: activeInactive, required: true, table: false, section: "General" },

    // Address
    { name: "bank_addr1", label: "Address", required: true, table: false, maxLength: 100, colSpan: 2, section: "Address Details" },
    { name: "bank_addr2", label: "Address 2", table: false, maxLength: 100, colSpan: 2, section: "Address Details" },
    { name: "bank_addr3", label: "Address 3", table: false, maxLength: 100, colSpan: 2, section: "Address Details" },
    { name: "country_code", label: "Country Code", required: true, table: false, colSpan: 2, ...countryDropdown, section: "Address Details" },

    // Contact
    { name: "phone", label: "Phone", table: false, maxLength: 20, section: "Contact Details" },
    { name: "fax", label: "Fax", table: false, maxLength: 20, section: "Contact Details" },
    { name: "email", label: "Email", type: "email", table: false, maxLength: 100, colSpan: 2, section: "Contact Details" },

    { name: "remarks", label: "Remarks", table: false, maxLength: 200, type: "textarea", colSpan: 3, section: "Remarks" },
  ],
  defaults: { status: "A", company_flag: "N" },
  deleteMode: "master",
},

  sponsor: {
    title: "Sponsor Master",
    subtitle: "Maintain sponsor trade license, immigration, visa allocation and block status.",
    master: "hrSponsor",
    gmEndpoint: "sponsor",
    routeKeys: ["sponsor", "hrsponsor", "hr_sponsor"],
    keyField: "sponsor_code",
    reportEndpoint: "/wms/sponsor/html",
    source: "dynamic",
    mutationMode: "column90",
    listQuery: fullList("HR_SPONSOR_SELECT"),
    autoGenerateKey: true, // next number is filled in when the Add form opens
    buildSave: (form, context) => {
      const oldCode = form._edit_key ? String(form._edit_key) : "";
      const code = oldCode || text(form, "sponsor_code").trim();

      if (!code) throw new Error("Sponsor code is missing. Close the form and click Add again.");
      if (!oldCode) {
        // New codes must be a number above zero; older codes can still be edited
        if (!/^\d+$/.test(code) || Number(code) === 0) throw new Error("Sponsor code must be a valid number");

        const duplicate = context.rows.some((row) => {
          const existing = text(row, "sponsor_code").trim();
          return existing !== "" && (existing === code || Number(existing) === Number(code));
        });
        if (duplicate) throw new Error(`Sponsor code ${code} already exists`);
      }

      return {
        parameter: "hr_sponsor_ins_upd",
        loginid: context.loginid,
        val1s1: context.companyCode,
        val1s2: code,
        val1s3: text(form, "sponsor_name"),
        val1s4: text(form, "sponsor_short_name"),
        val1s5: text(form, "trade_license_no"),
        val1s6: dateText(form, "trade_license_exp_date"),
        val1s7: text(form, "sponsor_address1"),
        val1s8: text(form, "sponsor_address2"),
        val1s9: text(form, "country_code"),
        val1s10: text(form, "sponsor_labor_no"),
        val1s11: text(form, "sponsor_immgr_no"),
        val1s12: dateText(form, "sponsor_immgr_dt"),
        val1s13: text(form, "labour_card_blocked", "N"),
        val1s14: text(form, "blocked_reason"),
        val1s15: text(form, "remarks"),
        val1s16: text(form, "status", "A"),
        val1n1: num(form, "no_of_visa") || 0,
        val1n2: num(form, "no_of_visit_visa") || 0,
      };
    },
    buildDelete: (row, context) => ({
      parameter: "MST_HR_DEL_SPONSOR",
      loginid: context.loginid,
      code1: context.companyCode,
      code2: text(row, "sponsor_code"),
    }),
    fields: [
      // General
      { name: "sponsor_code", label: "Sponsor Code", required: true, autoGenerated: true, disabledOnEdit: true, width: 150, section: "General" },
      { name: "sponsor_name", label: "Sponsor Name", required: true, width: 280, colSpan: 2, section: "General" },
      { name: "sponsor_short_name", label: "Short Name", width: 140, section: "General" },
      { name: "country_code", label: "Country", width: 120, ...countryDropdown, section: "General" },
      { name: "status", label: "Status", type: "select", options: activeInactive, required: true, width: 120, section: "General" },

      // Trade license
      { name: "trade_license_no", label: "Trade License No", width: 160, colSpan: 2, section: "Trade License" },
      { name: "trade_license_exp_date", label: "License Expiry", type: "date", width: 150, colSpan: 2, section: "Trade License" },
      { name: "sponsor_address1", label: "Address 1", table: false, colSpan: 2, section: "Trade License" },
      { name: "sponsor_address2", label: "Address 2", table: false, colSpan: 2, section: "Trade License" },

      // Immigration / labour
      { name: "sponsor_labor_no", label: "Labor No", width: 140, section: "Immigration & Visa" },
      { name: "sponsor_immgr_no", label: "Immigration No", required: true, width: 160, section: "Immigration & Visa" },
      { name: "sponsor_immgr_dt", label: "Immigration Date", type: "date", width: 150, section: "Immigration & Visa" },
      { name: "no_of_visa", label: "No of Visa", type: "number", width: 130, section: "Immigration & Visa" },
      { name: "no_of_visit_visa", label: "Visit Visa", type: "number", width: 130, section: "Immigration & Visa" },

      // Block
      { name: "labour_card_blocked", label: "Blocked", type: "select", options: yesNo, width: 120, section: "Block Status" },
      { name: "blocked_reason", label: "Blocked Reason", table: false, colSpan: 3, section: "Block Status" },

      { name: "remarks", label: "Remarks", table: false, type: "textarea", colSpan: 3, section: "Remarks" },
    ],
    defaults: { status: "A", labour_card_blocked: "N", no_of_visa: 0, no_of_visit_visa: 0 },
    deleteMode: "master",
    ediKey:"SPONSOR"
  },

  contract: {
    title: "Contract Type Master",
    subtitle: "Maintain employee contract type descriptions and active status.",
    master: "hrContract",
    gmEndpoint: "contract",
    routeKeys: ["contract", "contracttype", "contract_type", "contract_types", "hrcontract"],
    keyField: "contract_type",
    reportEndpoint: "/hr/reports/contract",
    source: "dynamic",
    listQuery: fullList("HR_CONTRACT_TYPES_SELECT"),
    buildSave: (form, context) => ({
      parameter: "MST_HR_CONTRACT_TYPES",
      loginid: context.loginid,
      val1s1: context.companyCode,
      val1s2: text(form, "contract_type"),
      val1s3: text(form, "contract_type_desc"),
      val1s4: text(form, "contract_type_short_desc"),
      val1s5: text(form, "remarks"),
      val1s6: text(form, "status", "A"),
    }),
    buildDelete: (row, context) => ({
      parameter: "MST_HR_DEL_CONTRACT_TYPES",
      loginid: context.loginid,
      code1: context.companyCode,
      code2: text(row, "contract_type"),
    }),
    fields: [
      { name: "contract_type", label: "Contract Type", required: true, disabledOnEdit: true, width: 150, maxLength: 5, section: "General" },
      { name: "contract_type_desc", label: "Description", required: true, width: 280, colSpan: 2, section: "General" },
      { name: "contract_type_short_desc", label: "Short Description", width: 170, section: "General" },
      { name: "status", label: "Status", type: "select", options: activeInactive, required: true, width: 120, section: "General" },
      { name: "remarks", label: "Remarks", width: 260, colSpan: 2, section: "General" },
    ],
    defaults: { status: "A" },
    deleteMode: "master",
    ediKey : 'CONTRACT_TYPES'
  },

  religion: {
    title: "Religion Master",
    subtitle: "Maintain religion codes, names, short names, remarks, and active status.",
    master: "religion",
    gmEndpoint: "religion",
    routeKeys: ["religion", "hr_religion"],
    keyField: "religion_code",
    reportEndpoint: "/hr/reports/religion",
    source: "dynamic",
    listQuery: fullList("MST_HR_MS_HR_RELIGION"),
    buildSave: (form, context) => ({
      parameter: "MST_HR_RELIGION",
      loginid: context.loginid,
      val1s1: context.companyCode,
      val1s2: text(form, "religion_code", "0") || "0",
      val1s3: text(form, "religion_name"),
      val1s4: text(form, "religion_short_name"),
      val1s5: text(form, "remarks"),
      val1s6: text(form, "status", "A"),
    }),
    buildDelete: (row, context) => ({
      parameter: "MST_HR_DEL_RELIGION",
      loginid: context.loginid,
      code1: context.companyCode,
      code2: text(row, "religion_code"),
    }),
    fields: [
      { name: "religion_code", label: "Religion Code", autoGenerated: true, disabledOnEdit: true, width: 150, section: "General" },
      { name: "religion_name", label: "Religion Name", required: true, width: 260, maxLength: 50, colSpan: 2, section: "General" },
      { name: "religion_short_name", label: "Short Name", width: 140, section: "General" },
      { name: "status", label: "Status", type: "select", options: activeInactive, width: 120, section: "General" },
      { name: "remarks", label: "Remarks", width: 260, colSpan: 2, section: "General" },
    ],
    defaults: { status: "A" },
    deleteMode: "master",
    ediKey:"RELIGION"
  },

  caste: {
    title: "Caste Master",
    subtitle: "Maintain caste records linked to religion, with short name, remarks, and status.",
    master: "caste",
    gmEndpoint: "caste",
    routeKeys: ["caste", "hr_caste"],
    keyField: "caste_code",
    reportEndpoint: "/hr/reports/caste",
    source: "dynamic",
    listQuery: dynamicList("MST_HR_MS_HR_CASTE", true),
    autoGenerateKey: true,
    buildSave: (form, context) => ({
      parameter: "MST_HR_CASTE",
      loginid: context.loginid,
      val1s1: context.companyCode,
      val1s2: text(form, "caste_code", "0") || "0",
      val1s3: text(form, "religion_code"),
      val1s4: text(form, "caste_name"),
      val1s5: text(form, "caste_short_name"),
      val1s6: text(form, "remarks"),
      val1s7: text(form, "status", "A"),
    }),
    buildDelete: (row, context) => ({
      parameter: "MST_HR_DEL_CASTE",
      loginid: context.loginid,
      code1: context.companyCode,
      code2: text(row, "caste_code"),
      code3: text(row, "religion_code"),
    }),
    fields: [
      
      { name: "religion_code", label: "Religion", required: true, width: 150, colSpan: 2, ...religionDropdown, section: "General" },
      { name: "caste_code", label: "Caste Code", autoGenerated: true, disabledOnEdit: true, width: 140, section: "General" },
      { name: "caste_name", label: "Caste Name", required: true, width: 260, colSpan: 2, section: "General" },
      { name: "caste_short_name", label: "Short Name", width: 150, section: "General" },
      { name: "status", label: "Status", required: true, type: "select", options: activeInactive, width: 120, section: "General" },
      { name: "remarks", label: "Remarks", width: 280, colSpan: 2, section: "General" },
    ],
    defaults: { status: "A" },
    deleteMode: "master",
    ediKey : 'CASTE'
  },

  educational_level: {
    title: "Educational Level Master",
    subtitle: "Maintain education level descriptions used in HR employee profiles.",
    master: "educational_level",
    gmEndpoint: "educational_level",
    routeKeys: ["educational_level", "education_level", "edulevel", "edu_level"],
    keyField: "edu_level_code",
    reportEndpoint: "/wms/edu-level/html",
    source: "dynamic",
    listQuery: dynamicList("HR_EDUCATIONAL_LEVEL_SELECT", true),
    autoGenerateKey: true,
    buildSave: (form, context) => ({
      parameter: "MST_HR_EDU_LEVEL",
      loginid: context.loginid,
      val1s1: context.companyCode,
      val1s2: text(form, "edu_level_code"),
      val1s3: text(form, "edu_level_desc"),
      val1s4: text(form, "edu_level_short_desc"),
      val1s5: text(form, "remarks"),
      val1s6: text(form, "status", "A"),
    }),
    buildDelete: (row, context) => ({
      parameter: "MST_HR_DEL_EDU_LEVEL",
      loginid: context.loginid,
      code1: context.companyCode,
      code2: text(row, "edu_level_code"),
    }),
    fields: [
      { name: "edu_level_code", label: "Level Code", required: true, autoGenerated: true, disabledOnEdit: true, width: 140, section: "General" },
      { name: "edu_level_desc", label: "Level Description", required: true, width: 280, colSpan: 2, section: "General" },
      { name: "edu_level_short_desc", label: "Short Description", width: 170, section: "General" },
      { name: "status", label: "Status", required: true, type: "select", options: activeInactive, width: 120, section: "General" },
      { name: "remarks", label: "Remarks", width: 280, colSpan: 2, section: "General" },
    ],
    defaults: { status: "A" },
    deleteMode: "master",
    ediKey:"EDU_LEVEL"
  },

  educational_discipline: {
    title: "Educational Discipline Master",
    subtitle: "Maintain educational discipline codes, descriptions, remarks, and status.",
    master: "educational_discipline",
    gmEndpoint: "educational_discipline",
    routeKeys: ["educational_discipline", "education_discipline", "edu_discipline"],
    keyField: "edu_disc_code",
    reportEndpoint: "/hr/reports/educational_discipline",
    source: "dynamic",
    listQuery: dynamicList("MST_HR_MS_HR_EDU_DISCIPLINE", true),
    autoGenerateKey: true,
    buildSave: (form, context) => ({
      parameter: "MST_HR_EDU_DISCIPLINE",
      loginid: context.loginid,
      val1s1: text(form, "edu_disc_code"),
      val1s2: text(form, "edu_disc_desc"),
      val1s3: text(form, "edu_disc_short_desc"),
      val1s4: text(form, "remarks"),
      val1s5: text(form, "status", "A"),
      val1s6: context.companyCode,
    }),
    buildDelete: (row, context) => ({
      parameter: "MST_HR_DEL_EDU_DISCIPLINE",
      loginid: context.loginid,
      code1: context.companyCode,
      code2: text(row, "edu_disc_code"),
    }),
    fields: [
      { name: "edu_disc_code", label: "Discipline Code", required: true, autoGenerated: true, disabledOnEdit: true, width: 160, section: "General" },
      { name: "edu_disc_desc", label: "Discipline Description", required: true, width: 300, colSpan: 2, section: "General" },
      { name: "edu_disc_short_desc", label: "Short Description", width: 170, section: "General" },
      { name: "status", label: "Status", required:true, type: "select", options: activeInactive, width: 120, section: "General" },
      { name: "remarks", label: "Remarks", width: 280, colSpan: 2, section: "General" },
    ],
    defaults: { status: "A" },
    deleteMode: "master",
    ediKey:"EDU_DISCIPLINE"
  },

  languages: {
    title: "Language Master",
    subtitle: "Maintain language codes, descriptions, remarks, and active status.",
    master: "languages",
    gmEndpoint: "languages",
    routeKeys: ["languages", "language", "hr_languages"],
    keyField: "lang_code",
    reportEndpoint: "/hr/reports/languages",
    source: "dynamic",
    listQuery: dynamicList("MST_HR_MS_HR_LANGUAGES", true),
    autoGenerateKey: true,
    buildSave: (form, context) => ({
      parameter: "MST_HR_LANGUAGES",
      loginid: context.loginid,
      code1: context.companyCode,
      val1s1: text(form, "lang_code"),
      val1s2: text(form, "lang_desc"),
      val1s3: text(form, "lang_short_desc"),
      val1s4: text(form, "remarks"),
      val1s5: text(form, "status", "A"),
      val1s6: context.companyCode,
    }),
    buildDelete: (row, context) => ({
      parameter: "MST_HR_DEL_LANGUAGES",
      loginid: context.loginid,
      code1: context.companyCode,
      code2: text(row, "lang_code"),
    }),
    fields: [
{ name: "lang_code", label: "Language Code", required: true, autoGenerated: true, disabledOnEdit: true, width: 150, section: "General" },
{ name: "lang_desc", label: "Language Name", required: true, width: 280, maxLength: 50, colSpan: 2, section: "General" },
      { name: "lang_short_desc", label: "Short Name", width: 170, section: "General" },
      { name: "status", label: "Status", required:true, type: "select", options: activeInactive, width: 120, section: "General" },
      { name: "remarks", label: "Remarks", width: 280, colSpan: 2, section: "General" },
    ],
    defaults: { status: "A" },
    deleteMode: "master",
    ediKey:"LANGUAGES"
  },

  skills: {
    title: "Skill Master",
    subtitle: "Maintain HR skill codes, categories, descriptions, remarks, and status.",
    master: "skills",
    gmEndpoint: "skills",
    routeKeys: ["skills", "skill", "hr_skills"],
    keyField: "skill_code",
    reportEndpoint: "/hr/reports/skills",
    source: "dynamic",
    listQuery: dynamicList("MST_HR_MS_HR_SKILLS", true),
    autoGenerateKey: true,
    buildSave: (form, context) => {
      const normalize = (value: string) => value.trim().toUpperCase();
      const code = text(form, "skill_code");
      const desc = text(form, "skill_desc").trim();
      const oldCode = form._edit_key ? String(form._edit_key) : "";

      if (!code.trim()) throw new Error("Skill code is missing. Close the form and click Add again.");
      if (!desc) throw new Error("Skill description is required");

      // On edit, do not compare the record with itself
      const others = context.rows.filter((row) => !oldCode || text(row, "skill_code") !== oldCode);
      if (others.some((row) => normalize(text(row, "skill_code")) === normalize(code))) {
        throw new Error(`Skill code ${code} already exists`);
      }
      if (others.some((row) => normalize(text(row, "skill_desc")) === normalize(desc))) {
        throw new Error(`Skill "${desc}" already exists`);
      }

      return {
        parameter: "MST_HR_SKILLS",
        loginid: context.loginid,
        val1s1: context.companyCode,
        val1s2: code,
        val1s3: desc,
        val1s4: text(form, "skill_short_desc"),
        val1s5: text(form, "skill_category"),
        val1s6: text(form, "remarks"),
        val1s7: text(form, "status", "A"),
      };
    },
    buildDelete: (row, context) => ({
      parameter: "MST_HR_SKILLS_DELETE",
      loginid: context.loginid,
      code1: context.companyCode,
      code2: text(row, "skill_code"),
    }),
    fields: [
      { name: "skill_code", label: "Skill Code", required: true, autoGenerated: true, disabledOnEdit: true, width: 140, section: "General" },
      { name: "skill_desc", label: "Skill Description", required: true, width: 280, colSpan: 2, section: "General" },
      { name: "skill_short_desc", label: "Short Description", width: 170, section: "General" },
      {
        name: "skill_category",
        label: "Skill Category",
        type: "select",
        // required: true,
        options: [
          { label: "Professional", value: "P" },
          { label: "Other", value: "O" },
        ],
        width: 170,
        section: "General",
      },
      { name: "status", label: "Status",required:true, type: "select", options: activeInactive, width: 120, section: "General" },
      { name: "remarks", label: "Remarks", width: 280, colSpan: 2, section: "General" },
    ],
    defaults: { status: "A" },
    deleteMode: "master",
    ediKey: "SKILLS",
  },

  document_types: {
    title: "Document Type Master",
    subtitle: "Maintain HR document type rules, attachment settings, alerts, and active status.",
    master: "document_types",
    gmEndpoint: "document_types",
    routeKeys: ["document_types", "documenttypes", "doc_types", "doctypes"],
    keyField: "doc_type",
    reportEndpoint: "/hr/reports/document_types",
    source: "finance",
    financeSaveEndpoint: "upsertHrDocTypes",
    listQuery: dynamicList("MST_HR_MS_HR_DOCTYPES", true),
    buildSave: (form, context) => ({
      ...form,
      company_code: context.companyCode,
      loginid: context.loginid,
      renewal_period_days: num(form, "renewal_period_days"),
      renewal_chgs: num(form, "renewal_chgs"),
      alert_before: num(form, "alert_before"),
      user_id: context.loginid,
    }),
    buildDelete: (row, context) => ({
      parameter: "MST_HR_DEL_DOCTYPES",
      loginid: context.loginid,
      code1: context.companyCode,
      code2: text(row, "doc_type"),
    }),
    fields: [
      // General
      { name: "doc_type", label: "Doc Type", autoGenerated: true, disabledOnEdit: true, width: 120, section: "General" },
      { name: "doctype_name", label: "Document Name", required: true, width: 280, colSpan: 2, section: "General" },
      { name: "doctype_short_desc", label: "Short Description", width: 180, section: "General" },
      { name: "mand_flag", label: "Mandatory", type: "select", options: yesNo, width: 120, section: "General" },
      { name: "doc_editable", label: "Editable", type: "select", options: yesNo, width: 120, section: "General" },
      { name: "status_flag", label: "Status", type: "select", required:true, options: activeInactive, width: 120, section: "General" },

      // Renewal
      { name: "renewal_period_days", label: "Renewal Days", type: "number", width: 140, section: "Renewal & Alerts" },
      { name: "renewal_chgs", label: "Renewal Charges", type: "number", width: 150, section: "Renewal & Alerts" },
      { name: "alert_before", label: "Alert Before Days", type: "number", table: false, section: "Renewal & Alerts" },
      { name: "email_id_for_alerts", label: "Email Alerts", type: "email", table: false, colSpan: 2, section: "Renewal & Alerts" },

      // Attachments
      { name: "attach_folder", label: "Attach Folder", width: 220, colSpan: 2, section: "Attachment Settings" },
      { name: "attach_prefix", label: "Attach Prefix", width: 150, section: "Attachment Settings" },
      { name: "attach_type", label: "Attach Type", width: 140, section: "Attachment Settings" },

      { name: "doc_notes", label: "Notes", table: false, type: "textarea", colSpan: 3, section: "Notes" },
    ],
    defaults: { mand_flag: "N", doc_editable: "Y", status_flag: "A" },
    deleteMode: "master",
    ediKey :'DOCTYPES'
  },

  categorymaster: {
    title: "Category Master",
    subtitle: "Maintain employee category codes, short names, remarks, and active status.",
    master: "categorymaster",
    gmEndpoint: "categorymaster",
    routeKeys: ["categorymaster", "category", "appraisal categories"],
    keyField: "category_code",
    reportEndpoint: "/api/wms/reports/category/html",
    source: "dynamic",
    listQuery: dynamicList("MST_HR_MS_HR_CATEGORY", true),
    buildDelete: (row, context) => ({
      parameter: "MST_HR_DEL_CATEGORY",
      loginid: context.loginid,
      code1: context.companyCode,
      code2: text(row, "category_code"),
    }),
    fields: [
      { name: "category_code", label: "Category Code", required: true, autoGenerated: true, disabledOnEdit: true, width: 160, section: "General" },
      { name: "category_name", label: "Category Name", required: true, width: 260, colSpan: 2, section: "General" },
      { name: "category_short_name", label: "Short Name", width: 140, section: "General" },
      { name: "status", label: "Status", required:true, type: "select", options: activeInactive, width: 120, section: "General" },
      { name: "remarks", label: "Remarks", width: 260, colSpan: 2, section: "General" },
    ],
    defaults: { status: "A" },
    deleteMode: "master",
    ediKey : "CATEGORY",
  },

  // Grade Master lives in its own page (report endpoint: "/hr/reports/grade").

  designation: {
    title: "Designation Master",
    subtitle: "Maintain employee designation codes, descriptions, and status.",
    master: "designation",
    gmEndpoint: "designation",
    routeKeys: ["designation"],
    keyField: "desg_code",
    reportEndpoint: "/hr/reports/designation",
    stripEditKeyOnSave: true,
    fields: [
      { name: "desg_code", label: "Designation Code", required: true, disabledOnEdit: true, width: 170, section: "General" },
      { name: "desg_name", label: "Designation Name", required: true, width: 280, colSpan: 2, section: "General" },
      { name: "desg_short_name", label: "Short Name", width: 140, section: "General" },
      { name: "status", label: "Status", required:true, type: "select", options: activeInactive, width: 120, section: "General" },
      { name: "remarks", label: "Remarks", width: 260, colSpan: 2, section: "General" },
    ],
    defaults: { status: "A" },
    deleteMode: "gm",
    ediKey : 'DESIGNATION'
  },

formaldesignation: {
  title: "Formal Designation Master",
  subtitle: "Maintain labour/formal designation codes used on HR documents.",
  master: "formaldesignation",
  gmEndpoint: "formaldesignation",
  routeKeys: ["formaldesignation", "formal_designation", "labour_designation"],
  keyField: "labour_desg_code",
  source: "dynamic",
  // mutationMode omitted -> executeDynamicMutation (/proc_build_dynamic_ins_upd_common)
  listQuery: dynamicList("MST_HR_LABOUR_DESIGNATION", true),
  buildSave: (form, context) => ({
    parameter: "MST_HR_LABOUR_DESIGNATION",
    loginid: context.loginid,
    val1s1: context.companyCode,
    val1s2: text(form, "labour_desg_code"),
    val1s3: text(form, "labour_desg_name"),
    val1s4: text(form, "labour_desg_short_name"),
    val1s5: text(form, "remarks"),
    val1s6: text(form, "status", "A"),
  }),
  buildDelete: (row, context) => ({
    parameter: "MST_HR_DEL_LABOUR_DESIGNATION",
    loginid: context.loginid,
    code1: context.companyCode,
    code2: text(row, "labour_desg_code"),
  }),
  fields: [
    { name: "labour_desg_code", label: "Formal Code", required: true, disabledOnEdit: true, width: 150, maxLength: 5, section: "General" },
    { name: "labour_desg_name", label: "Formal Designation", required: true, width: 280, maxLength: 50, colSpan: 2, section: "General" },
    { name: "labour_desg_short_name", label: "Short Name", width: 140, maxLength: 10, section: "General" },
    { name: "status", label: "Status", type: "select", required: true, options: activeInactive, width: 120, section: "General" },
    { name: "remarks", label: "Remarks", width: 260, maxLength: 100, colSpan: 2, section: "General" },
  ],
  defaults: { status: "A" },
  deleteMode: "master",
  ediKey: "FORMALDESIGNATION"
},

  leavetype: {
    title: "Leave Type Master",
    subtitle: "Maintain leave type codes, carry-forward behavior, and half-day eligibility.",
    master: "leavetype",
    gmEndpoint: "leavetype",
    routeKeys: ["leavetype", "leave_type"],
    keyField: "leave_type",
    source: "dynamic",
    mutationMode: "column90",
    listQuery: dynamicList("MST_HR__LEAVE_TYPES_SELECT", true),
    buildSave: (form, context) => {
      const oldCode = form._edit_key ? String(form._edit_key) : "";
      const code = oldCode || text(form, "leave_type").trim().toUpperCase();

      if (!code) throw new Error("Leave code is required");
      if (!oldCode) {
        const duplicate = context.rows.some(
          (row) => text(row, "leave_type").trim().toUpperCase() === code,
        );
        if (duplicate) throw new Error(`Leave code ${code} already exists`);
      }

      return {
        parameter: "hr_mse_leave_types",
        loginid: context.loginid,
        val1s1: context.companyCode,
        val1s2: code,
        val1s3: text(form, "leave_type_desc"),
        val1s4: text(form, "leave_type_short_desc"),
        val1s5: text(form, "attend_type"),
        val1s6: text(form, "maximum_days_allow"),
        val1s7: text(form, "min_service_days_required"),
        val1s8: text(form, "carry_forward", "N"),
        val1s9: text(form, "half_day", "N"),
        val1s10: text(form, "all_employees"),
        val1s11: text(form, "back_dated_allow"),
        val1s12: text(form, "post_dated_allow"),
        val1s13: text(form, "encashable"),
        val1s14: text(form, "pay_comp_id"),
        val1s15: text(form, "with_pay"),
        val1s16: text(form, "remarks"),
        val1s17: text(form, "status", "A"),
      };
    },
    // NOTE: confirm the delete procedure name against your DB.
    buildDelete: (row, context) => ({
      parameter: "MST_HR_DEL_LEAVE_TYPES",
      loginid: context.loginid,
      code1: context.companyCode,
      code2: text(row, "leave_type"),
    }),
    fields: [ 
     { name: "leave_type", label: "Leave Code", required: true, disabledOnEdit: true, width: 150, maxLength: 5, section: "General" },
      { name: "leave_type_desc", label: "Leave Description", required: true, width: 280, maxLength:10,colSpan: 2, section: "General" },
     { name: "leave_type_short_desc", label: "Short Description", width: 170, maxLength: 10, section: "General" },
      { name: "status", label: "Status", type: "select", options: activeInactive, required: true, width: 120, section: "General" },

      { name: "carry_forward", label: "Carry Forward", type: "select", options: yesNo, width: 150, section: "Leave Rules" },
      { name: "half_day", label: "Half Day", type: "select", options: yesNo, width: 130, section: "Leave Rules" },

{ name: "remarks", label: "Remarks", table: false, maxLength: 100, type: "textarea", colSpan: 3, section: "Remarks" },
    ],
    defaults: { carry_forward: "N", half_day: "N", status: "A" },
    deleteMode: "master",
  },

  paycomponent: {
    title: "Pay Component Master",
    subtitle: "Maintain salary component codes and descriptions.",
    master: "paycomponent",
    gmEndpoint: "paycomponent",
    routeKeys: ["paycomponent", "pay_component", "hrpaycomponent"],
    keyField: "pay_comp_id",
    fields: [
      { name: "pay_comp_id", label: "Component ID", required: true, disabledOnEdit: true, width: 160, section: "General" },
      { name: "pay_comp_desc", label: "Component Description", required: true, width: 300, colSpan: 2, section: "General" },
      { name: "remarks", label: "Remarks", width: 280, colSpan: 2, section: "General" },
    ],
  },

  section: {
    title: "Section Master",
    subtitle: "Maintain HR sections with division, department, head, contact and account details.",
    master: "section",
    gmEndpoint: "section",
    routeKeys: ["section"],
    keyField: "section_code",
    fields: [
      // General
      { name: "section_code", label: "Section Code", required: true, disabledOnEdit: true, width: 150, section: "General" },
      { name: "section_name", label: "Section Name", required: true, width: 260, colSpan: 2, section: "General" },
      { name: "section_short_name", label: "Short Name", width: 140, section: "General" },
      { name: "status", label: "Status", type: "select", required: true, options: activeInactiveYN, width: 120, section: "General" },

      // Organization
      { name: "div_code", label: "Division", required: true, width: 130, colSpan: 2, ...divisionDropdown, section: "Organization" },
      {
        name: "dept_code",
        label: "Department",
        required: true,
        width: 140,
        colSpan: 2,
        disabledWhen: (form) => !form.div_code,
        ...departmentByDivisionDropdown,
        section: "Organization",
      },
      { name: "sect_head_id", label: "Section Head", width: 150, colSpan: 2, ...sectionHeadDropdown, section: "Organization" },

      // Contact
      { name: "phone", label: "Phone", width: 140, section: "Contact Details" },
      { name: "email", label: "Email", type: "email", width: 220, colSpan: 2, section: "Contact Details" },

      // Address
      { name: "sect_addr1", label: "Address 1", required: true, table: false, colSpan: 2, section: "Address Details" },
      { name: "sect_addr2", label: "Address 2", table: false, colSpan: 2, section: "Address Details" },
      { name: "sect_addr3", label: "Address 3", table: false, colSpan: 2, section: "Address Details" },

      // Accounts
      { name: "staff_cntrl_ac_group", label: "Staff Control A/C Group",  required: true,table: false, colSpan: 2, section: "Account Details" },
      { name: "staff_loan_ac_group", label: "Staff Loan A/C Group", table: false, colSpan: 2, section: "Account Details" },
      { name: "salary_expense_ac_code", label: "Salary Expense A/C", table: false, colSpan: 2, section: "Account Details" },
      { name: "expense_type", label: "Expense Type", table: false, colSpan: 2, section: "Account Details" },
      { name: "expense_sub_type", label: "Expense Sub Type", table: false, colSpan: 2, section: "Account Details" },

      { name: "remarks", label: "Remarks", table: false, type: "textarea", colSpan: 3, section: "Remarks" },
    ],
    defaults: { status: "Y" },
    buildSave(form) {
      return Object.fromEntries(this.fields.map((f) => [f.name, form[f.name]]));
    },
    deleteMode: "gm",
    ediKey:"SECTION"
  },

  kpiname: {
    title: "KPI Name Master",
    subtitle: "Maintain KPI display names and ordering used by HR KPI setup.",
    master: "kpiname",
    gmEndpoint: "kpiname",
    routeKeys: ["kpiname", "kpi_name"],
    keyField: "kpi_name",
    fields: [
      { name: "kpi_name", label: "KPI Name", required: true, disabledOnEdit: true, width: 280, colSpan: 2, section: "General" },
      { name: "serial_no", label: "Serial No", type: "number", required: true, width: 130, section: "General" },
    ],
    deleteMode: "master",
  },

  kpioperation: {
    title: "Operation Master",
    subtitle: "Maintain KPI operation names and ordering.",
    master: "kpioperation",
    gmEndpoint: "kpioperation",
    routeKeys: ["kpioperation", "operation"],
    keyField: "operation_name",
    fields: [
      { name: "operation_name", label: "Operation Name", required: true, disabledOnEdit: true, width: 320, colSpan: 2, section: "General" },
      { name: "serial_no", label: "Serial No", type: "number", required: true, width: 130, section: "General" },
    ],
    deleteMode: "master",
  },
};