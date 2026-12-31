import { api } from "./client";

type ApiResponse<T> = {
  success: boolean;
  data?: T;
  message?: string;
};

export type TransactionType = "BP" | "BR" | "CR" | "CP" | "CN" | "DN" | "PO" | "PI" | "SI" | "SV" | "JV" | "RJV" | "EJV" | "PJV";

export type TransactionDocumentRow = {
  company_code?: string;
  doc_type: TransactionType;
  doc_no: string;
  doc_date?: string;
  div_code: string;
  div_name?: string;
  ac_code?: string;
  ac_name?: string;
  ac_payee?: string;
  remarks?: string;
  cheque_no?: string;
  cheque_date?: string;
  cheque_bank?: string;
  amount?: number;
  net_amount?: number;
  canceled?: string;
  fy_period?: string;
};

export type TransactionHeader = {
  doc_no?: string;
  doc_type: TransactionType;
  doc_date: string;
  inv_no?: string;
  inv_date?: string;
  ref_no?: string;
  ref_date?: string;
  ac_code: string;
  ac_name?: string;
  party_address?: string;
  party_phone?: string;
  party_fax?: string;
  party_name?: string;
  payment_terms?: string;
  lpo_no?: string;
  lpo_date?: string;
  cash_ind?: string;
  inv_generated?: string;
  sys_gen?: string;
  bank_ac_code?: string;
  bank_ac_name?: string;
  curr_code: string;
  curr_name?: string;
  ex_rate: number;
  div_code: string;
  div_name?: string;
  remarks?: string;
  cheque_no?: string;
  cheque_date?: string;
  cheque_bank?: string;
  ac_payee?: string;
  tx_compntcat_code_1?: string;
  tx_compntcat_name_1?: string;
  tx_compnt_1_expmt?: string;
  files?: unknown[];
  detail: TransactionDetail[];
  children: Record<string, unknown[]>;
  canceled?: string;
};

export type TransactionDetail = {
  id: string;
  isEditMode?: boolean;
  company_code?: string;
  doc_type: TransactionType;
  doc_no: string;
  serial_no: number;
  doc_date: string;
  ac_code: string;
  ac_name?: string;
  remarks?: string;
  curr_code: string;
  curr_name?: string;
  ex_rate: number;
  amount: number;
  qty?: number;
  price?: number;
  sign_ind: 1 | -1;
  div_code: string;
  tx_compntcat_code_1?: string;
  tx_cat_code?: string;
  tx_compnt_1_expmt?: string;
  tx_compnt_lcuramt_1?: number | null;
  tx_compnt_perc_1?: number | null;
  tx_compnt_amt_1?: number | null;
  job_no?: string;
  dept_code?: string;
  dept_name?: string;
  lcur_amount?: number;
  child_table?: "invoice" | "job" | "expense" | "";
  child_code?: string;
};

export type TransactionChildRow = Record<string, unknown> & {
  id: string;
  dtl_sr_no: number;
  serial_no: number;
  doc_no: string;
  doc_type: TransactionType;
  div_code: string;
  doc_date: string;
  company_code?: string;
  ac_code: string;
  sign_ind: 1 | -1;
  amount: number;
  lcur_amount?: number;
  isEditMode?: boolean;
  IsDeletable?: boolean;
  inv_no?: string;
  ref_no?: string;
  inv_date?: string;
  inv_amt?: number | null;
  c_bal_amt_org?: number | null;
  c_curr_amt?: number | null;
  job_no?: string;
  doc_refno?: string;
  doc_refno_2?: string;
  exp_type_code?: string;
  exp_subtype_code?: string;
  exp_code?: string;
  exp_description?: string;
};

export type TransactionDefaultData = {
  ac_code?: string;
  ac_name?: string;
  Account?: { ac_code?: string; ac_name?: string };
  curr_code?: string;
  curr_name?: string;
  Currency?: { curr_code?: string; curr_name?: string };
  div_code?: string;
  div_name?: string;
  Division?: { div_code?: string; div_name?: string };
  ex_rate?: number;
  Accountsetup?: { tax_perc?: number; lcur_decimal_nos?: number };
  lcur_decimal_nos?: number;
  decimals?: number;
  MS_AC_BANKCODE?: { ac_code?: string; ac_name?: string; Account?: { ac_name?: string } };
  bank_ac_code?: string;
  bank_ac_name?: string;
};

export type FyPeriod = {
  fy_period: string;
  date_from?: string;
  date_to?: string;
  sort_order?: number;
};

export type Division = {
  div_code: string;
  div_name: string;
};

export type CompanyInfo = {
  tax_treatment_labels?: Partial<Record<'N' | 'S' | 'Z' | 'E', string>>;
  company_code?: string;
  company_name?: string;
  currency?: string;
  base_curr_code?: string;
  decimals?: number;
  lcur_decimal_nos?: number;
  amount_decimal_nos?: number;
  ac_fy_period?: string;
  financial_yr_start?: string;
  financial_yr_end?: string;
  doc_edit_from?: string;
  doc_edit_to?: string;
  doc_date_editable?: string;
  current_fy_start?: string;
  current_fy_end?: string;
  setup_required?: boolean;
  message?: string;
};

export type FinanceOutstandingBalance = {
  inv_no: string;
  doc_no?: string;
  ref_no?: string;
  original_amount: number;
  paid_amount: number;
  outstanding_amount: number;
  payment_percentage: number;
  is_fully_paid: boolean;
  is_cancelled?: boolean;
  error?: string;
};

export async function getCompanyInfo() {
  const response = await api.get<ApiResponse<CompanyInfo>>("/api/finance/transactions/company_info");
  if (!response.data.success) throw new Error(response.data.message || "Unable to load company settings");
  return response.data.data || {};
}

export type CompanyFinanceSetupData = {
  company_info: {
    COMPANY_CODE: string;
    COMPANY_NAME: string;
    AC_FY_PERIOD: string;
    OPN_FY_PERIOD: string;
    CURRENCY: string;
    COMPANY_SHORT_NAME?: string;
    TRN_NO?: string;
  } | null;
  ac_setup: {
    COMPANY_CODE: string;
    BASE_CURR_CODE: string;
    PRICE_DECIMAL_NOS: number;
    AMOUNT_DECIMAL_NOS: number;
    LCUR_DECIMAL_NOS: number;
    QTY_DECIMAL_NOS: number;
    FINANCIAL_YR_START: string;
    FINANCIAL_YR_END: string;
    DOC_EDIT_FROM: string;
    DOC_EDIT_TO: string;
    DOC_DATE_EDITABLE: string;
    DOCNO_TYPE?: string;
    MULTY_DIV_ACCOUNTING?: string;
    BILL_SETTLE_LCUR?: string;
    DEFAULT_TAX_BSTYPE?: string;
    TAX_PERC?: number;
    UPDATED_BY?: string;
    UPDATED_AT?: string;
  } | null;
  fy_periods: {
    COMPANY_CODE: string;
    FY_PERIOD: string;
    DATE_FROM: string;
    DATE_TO: string;
    SORT_ORDER: number;
  }[];
  currencies?: {
    CURR_CODE: string;
    CURR_NAME: string;
  }[];
  tax_setup?: {
    std_sales_tax_perc?: number;
    std_purchase_tax_perc?: number;
  };
};

export type SaveCompanyFinanceSetupPayload = {
  company_code?: string;
  ac_fy_period?: string;
  opn_fy_period?: string;
  doc_edit_from?: string | null;
  doc_edit_to?: string | null;
  doc_date_editable?: string;
  base_curr_code?: string;
  amount_decimal_nos?: number;
  price_decimal_nos?: number;
  lcur_decimal_nos?: number;
  std_sales_tax_perc?: number;
  std_purchase_tax_perc?: number;
};

export type SaveFyPeriodPayload = {
  company_code?: string;
  fy_period: string;
  date_from: string;
  date_to: string;
  sort_order?: number;
  action: "INS" | "UPD" | "DEL";
};

export async function getCompanyFinanceSetup(companyCode?: string) {
  const response = await api.get<ApiResponse<CompanyFinanceSetupData>>(
    "/api/finance/transactions/company-setup",
    { params: { company_code: companyCode } }
  );
  if (!response.data.success) {
    throw new Error(response.data.message || "Failed to load company finance setup");
  }
  return response.data.data;
}

export async function saveCompanyFinanceSetup(payload: SaveCompanyFinanceSetupPayload) {
  try {
  const response = await api.post<ApiResponse<void>>(
    "/api/finance/transactions/company-setup",
    payload
  );
  if (!response.data.success) {
    throw new Error(response.data.message || "Failed to save company finance setup");
  }
  return response.data;
  } catch (err: any) {
    throw new Error(err?.response?.data?.message || err?.message || "Failed to save company finance setup");
  }
}

export async function saveFyPeriod(payload: SaveFyPeriodPayload) {
  try {
  const response = await api.post<ApiResponse<void>>(
    "/api/finance/transactions/company-setup/fy-period",
    payload
  );
  if (!response.data.success) {
    throw new Error(response.data.message || "Failed to save financial period");
  }
  return response.data;
} catch (err: any) {
  throw new Error(err?.response?.data?.message || err?.message || "Failed to save financial period");
}
}

export async function initializeCompanyFinance(companyCode?: string) {
  const response = await api.post<ApiResponse<Record<string, unknown>>>(
    "/api/finance/transactions/initialize_company_finance",
    { company_code: companyCode }
  );
  if (!response.data.success) throw new Error(response.data.message || "Failed to initialize company finance setup");
  return response.data;
}

export function getDefaultFyPeriod(periods: FyPeriod[], companyInfo?: CompanyInfo) {
  const companyPeriod = String(companyInfo?.ac_fy_period || "").trim();
  if (companyPeriod && periods.some((period) => String(period.fy_period) === companyPeriod)) {
    return companyPeriod;
  }

  const today = new Date();
  const currentPeriod = periods.find((period) => {
    if (!period.date_from || !period.date_to) return false;
    const from = new Date(period.date_from);
    const to = new Date(period.date_to);
    return !Number.isNaN(from.getTime()) && !Number.isNaN(to.getTime()) && today >= from && today <= to;
  });
  if (currentPeriod?.fy_period) return currentPeriod.fy_period;

  const yearSuffix = String(today.getFullYear()).slice(-2);
  const matchingYear = periods.find((period) => String(period.fy_period).endsWith(yearSuffix));
  return matchingYear?.fy_period || periods[periods.length - 1]?.fy_period || periods[0]?.fy_period || "";
}

export async function getTransactionDocuments(docType: TransactionType, fyPeriod?: string, search?: string, page = 1, limit = 100, columnFilters?: { field: string; values: string | { from?: string; to?: string } }[]) {
  const filters: unknown[] = [[{ field_name: "doc_type", field_value: docType, operator: "exactmatch" }]];
  if (fyPeriod) filters.push([{ field_name: "fy_period", field_value: fyPeriod, operator: "exactmatch" }]);
  if (search?.trim()) {
    filters.push([
      { field_name: "doc_no", field_value: search.trim(), operator: "contains" },
      { field_name: "ac_name", field_value: search.trim(), operator: "contains" },
      { field_name: "ref_no", field_value: search.trim(), operator: "contains" },
      { field_name: "ac_payee", field_value: search.trim(), operator: "contains" },
      { field_name: "cheque_no", field_value: search.trim(), operator: "contains" },
    ]);
  }

  if (columnFilters?.length) {
    columnFilters.forEach(({ field, values }) => {
      if (typeof values === "object" && values !== null) {
        const { from, to } = values as { from?: string; to?: string };
        if (from || to) {
          filters.push([{ field_name: field, field_value: { from, to }, operator: "datebetween" }]);
        }
      } else if (typeof values === "string" && values.trim()) {
        try {
          const parsed = JSON.parse(values);
          if (parsed && typeof parsed === "object" && (parsed.from || parsed.to)) {
            filters.push([{ field_name: field, field_value: parsed, operator: "datebetween" }]);
            return;
          }
        } catch {
          // not JSON, regular string
        }
        filters.push([{ field_name: field, field_value: values.trim(), operator: "contains" }]);
      }
    });
  }

  const response = await api.get<ApiResponse<{ tableData: TransactionDocumentRow[]; count: number }>>("/api/finance/doc", {
    params: {
      page,
      limit,
      filter: JSON.stringify({ search: filters }),
    },
  });
  if (!response.data.success) throw new Error(response.data.message || "Unable to load documents");
  return response.data.data || { tableData: [], count: 0 };
}

export async function getFyPeriods() {
  const response = await api.get<ApiResponse<{ tableData: FyPeriod[]; count: number }>>("/api/finance/fy_period", {
    params: { page: 1, limit: 50 },
  });
  if (!response.data.success) throw new Error(response.data.message || "Unable to load fiscal periods");
  return response.data.data?.tableData || [];
}

export async function getDivisions() {
  const response = await api.get<ApiResponse<{ tableData: Division[]; count: number }>>("/api/wms/division", {
    params: { page: 1, limit: 1000 },
  });
  if (!response.data.success) throw new Error(response.data.message || "Unable to load divisions");
  return response.data.data?.tableData || [];
}

export async function getTransactionDefaultData(docType: TransactionType, isEditMode = false) {
  const response = await api.get<ApiResponse<TransactionDefaultData>>("/api/finance/transactions/default_details", {
    params: { doc_id: docType, isEditMode },
  });
  if (!response.data.success) throw new Error(response.data.message || "Unable to load defaults");
  return response.data.data || {};
}

export async function getTransactionHeader(docNo: string, docType: TransactionType, divCode?: string) {
  const response = await api.get<ApiResponse<Record<string, unknown>>>(`/api/finance/transactions/header/${encodeURIComponent(docNo)}`, {
    params: { doc_type: docType, ...(divCode ? { div_code: divCode } : {}) },
  });
  if (!response.data.success) throw new Error(response.data.message || "Unable to load document header");
  return response.data.data || {};
}

export async function getInvoicesTransactionHeader(docNo: string, docType: TransactionType, divCode?: string) {
  const response = await api.get<ApiResponse<Record<string, unknown>>>(`/api/finance/transactions/header/${encodeURIComponent(docNo)}`, {
    params: { doc_type: docType, ...(divCode ? { div_code: divCode } : {}) },
  });
  if (!response.data.success) throw new Error(response.data.message || "Unable to load document header");
  return response.data.data || {};
}

export async function getTransactionDetail(docNo: string, divCode: string, docType: TransactionType) {
  const response = await api.get<ApiResponse<Record<string, unknown>[]>>(`/api/finance/transactions/detail/${encodeURIComponent(docNo)}`, {
    params: { div_code: divCode, doc_type: docType },
  });
  if (!response.data.success) throw new Error(response.data.message || "Unable to load document details");
  return (response.data.data || []).filter(row => { const serial = Number(row.serial_no ?? row.SERIAL_NO); return serial < 9011 || serial > 9999; });
}

export async function getAccountLiveBalance(acCode: string, divCode?: string) {
  const response = await api.get<ApiResponse<{ ac_code: string; balance: number; formatted: string; sign: string }>>(
    "/api/finance/transactions/account_balance",
    { params: { ac_code: acCode, div_code: divCode } }
  );
  if (!response.data.success) return { ac_code: acCode, balance: 0, formatted: "0.000", sign: "Dr" };
  return response.data.data;
}

export async function getDocAccounts(docType: TransactionType, hdrDtl: "H" | "D" | "HDR" | "DTL", divCode: string) {
  const normalizedHdrDtl = hdrDtl === "HDR" ? "H" : hdrDtl === "DTL" ? "D" : hdrDtl;
  const response = await api.get<ApiResponse<Record<string, unknown>[]>>("/api/finance/transactions/doc_accounts", {
    params: { doc_id: docType, hdr_dtl: normalizedHdrDtl, div_code: divCode },
  });
  if (!response.data.success) throw new Error(response.data.message || "Unable to load accounts");
  return response.data.data || [];
}

export async function getTransactionChildren(docNo: string, divCode: string, docType: TransactionType) {
  const response = await api.get<ApiResponse<{ invoice: Record<string, unknown>[]; job: Record<string, unknown>[]; expense: Record<string, unknown>[] }>>(
    `/api/finance/transactions/children/${encodeURIComponent(docNo)}`,
    { params: { div_code: divCode, doc_type: docType } },
  );
  if (!response.data.success) throw new Error(response.data.message || "Unable to load child allocations");
  return response.data.data || { invoice: [], job: [], expense: [] };
}

export async function getFinanceOutstanding(
  divCode: string,
  invNos: string | string[],
  acCode?: string,
  docType?: string,
  excludeDocNo?: string
) {
  const response = await api.get<ApiResponse<{ balances: FinanceOutstandingBalance[]; count: number }>>(
    "/api/finance/transactions/invoice_outstanding",
    {
      params: {
        div_code: divCode,
        inv_nos: Array.isArray(invNos) ? invNos.join(",") : invNos,
        ...(acCode ? { ac_code: acCode } : {}),
        ...(docType ? { doc_type: docType } : {}),
        ...(excludeDocNo ? { exclude_doc_no: excludeDocNo } : {}),
      },
    },
  );
  if (!response.data.success) throw new Error(response.data.message || "Unable to load invoice outstanding balances");
  return response.data.data || { balances: [], count: 0 };
}

export async function getCheque(acCode: string) {
  const response = await api.get<ApiResponse<Record<string, unknown>>>("/api/finance/transactions/cheque_detail", {
    params: { ac_code: acCode },
  });
  if (!response.data.success) throw new Error(response.data.message || "Unable to load cheque detail");
  return response.data.data || {};
}

export async function getChildTableName(acCode: string) {
  const response = await api.get<ApiResponse<{ table: "invoice" | "job" | "expense"; code?: string }>>(
    `/api/finance/transactions/table_name/${encodeURIComponent(acCode)}`,
  );
  if (!response.data.success) throw new Error(response.data.message || "Account has no child allocation");
  return response.data.data;
}

export async function getFinanceMasterRows(
  master: string,
  options: {
    filter?: Record<string, unknown>;
    code?: string;
    extra_param1?: string;
    extra_param2?: string;
    extra_param3?: string;
    extra_param4?: string;
    page?: number;
    limit?: number;
  } = {},
) {
  const response = await api.get<ApiResponse<{ tableData: Record<string, unknown>[]; count: number }>>(`/api/finance/${master}`, {
    params: {
      page: options.page || 1,
      limit: options.limit || 100,
      ...(options.filter && { filter: JSON.stringify(options.filter) }),
      ...(options.code && { code: options.code }),
      ...(options.extra_param1 && { extra_param1: options.extra_param1 }),
      ...(options.extra_param2 && { extra_param2: options.extra_param2 }),
      ...(options.extra_param3 && { extra_param3: options.extra_param3 }),
      ...(options.extra_param4 && { extra_param4: options.extra_param4 }),
    },
  });
  if (!response.data.success) throw new Error(response.data.message || `Unable to load ${master}`);
  return response.data.data?.tableData || [];
}

export async function getLpoDocuments(
  fyPeriod?: string,
  search?: string,
  page = 1,
  limit = 100,
) {
  const response = await api.get<
    ApiResponse<TransactionDocumentRow[]>
  >("/api/finance/transactions/lpo", {
    params: {
      fy_period: fyPeriod,
      search,
      page,
      limit,
    },
  });

  if (!response.data.success) {
    throw new Error(response.data.message || "Unable to load LPO documents");
  }

  const list = response.data.data || [];

  // backend may or may not send pagination → handle safely
  const pagination = (response as any).data?.pagination;

  return {
    tableData: list,
    count: pagination?.total ?? list.length ?? 0,
  };
}
export async function getLpoHeader(docNo: string, docType: string) {
  const response = await api.get<ApiResponse<Record<string, unknown>>>(
    `/api/finance/transactions/lpo/${encodeURIComponent(docNo)}`,
    {
      params: { doc_type: docType },
    },
  );

  if (!response.data.success) {
    throw new Error(response.data.message || "Unable to load LPO header");
  }

  return response.data.data || {};
}

export async function getLpoDetail(docNo: string, docType: string) {
  const response = await api.get<ApiResponse<Record<string, unknown>[]>>(
    `/api/finance/transactions/lpo/${encodeURIComponent(docNo)}/detail`,
    {
      params: { doc_type: docType },
    },
  );

  if (!response.data.success) {
    throw new Error(response.data.message || "Unable to load LPO details");
  }

  return response.data.data || [];
}


// Get lpo (Ref_Doc) in PI
export async function getPurchaseHeader(docNo: string, docType: string) {
  const normalizedDocType = docType.trim().toUpperCase() === "PIREQUEST"
    ? "PI"
    : docType.trim().toUpperCase();
  const response = await api.get<ApiResponse<Record<string, unknown>>>(
    `/api/finance/transactions/purchaseheader/${encodeURIComponent(docNo)}`,
    { params: { doc_type: normalizedDocType } }
  );
  if (!response.data.success) throw new Error(response.data.message || "Unable to load purchase header");
  return response.data.data || {};
}

export async function saveTransactionDocument(payload: TransactionHeader, editMode: boolean) {
  const response = editMode
    ? await api.put<ApiResponse<{ doc_no: string; doc_type: TransactionType }>>("/api/finance/transactions/document", payload)
    : await api.post<ApiResponse<{ doc_no: string; doc_type: TransactionType }>>("/api/finance/transactions/document", payload);
  if (!response.data.success) throw new Error(response.data.message || "Unable to save document");
  return response.data.data;
}

export async function upsertBulkAccountEntryApi(payload: {
  header: Record<string, unknown>;
  details: Record<string, unknown>[];
  invoiceDetails?: Record<string, unknown>[];
  expenseDetails: Record<string, unknown>[];
  jobDetails: Record<string, unknown>[];
  loginid: string;
}) {
  try {
  const response = await api.post<ApiResponse<unknown>>("/api/finance/transactions/account-entry/bulk", payload);
  const details = (response.data as ApiResponse<unknown> & { details?: string }).details;
  if (!response.data.success) throw new Error(response.data.message || details || "Unable to save transaction");
  return response.data;
  } catch (err: any) {
    const data = err?.response?.data;
    throw new Error(data?.message || data?.details || err?.message || "Unable to save transaction");
  } 
}
export async function upsertBulkAccountBudgetEntryApi(
  payload: {
    header: Record<string, unknown>;
    details: Record<string, unknown>[];
    company_code: string;
    loginid: string;
  },
  action: "SAVEASDRAFT" | "SUBMITTED" | "REJECTED" | "SENTBACK" | "CLOSED" | "CANCELED"
) {
  const response = await api.post<ApiResponse<unknown>>(
    "/api/finance/insUpdBudgetRequestBulk",
    {
      ...payload,
      header: {
        ...payload.header,
        last_action: action,
      },
    }
  );

  if (!response.data.success) {
    throw new Error(response.data.message || "Unable to perform budget request action");
  }

  return response.data;
}

export async function upsertBulkExcelBudgetEntryApi(
  payload: {
     details: Record<string, unknown>[];
   
  },
  ) {
  const response = await api.post<ApiResponse<unknown>>(
    "/api/finance/insLoadBudgetData",
    {
      ...payload,
      details: payload.details,
      
    }
  );

  if (!response.data.success) {
    throw new Error(response.data.message || "Unable to perform budget request ");
  }

  return response.data;
}

export async function cancelTransactionDocument(docNo: string, docType: TransactionType) {
  const response = await api.put<ApiResponse<null>>("/api/finance/transactions/cancel_cheque", {}, {
    params: { doc_no: docNo, doc_type: docType },
  });
  if (!response.data.success) throw new Error(response.data.message || "Unable to cancel document");
  return response.data;
}

export async function cancelLpoDocument(docNo: string, docType: TransactionType) {
  const response = await api.put<ApiResponse<null>>("/api/finance/transactions/cancel_LPO", {}, {
    params: { doc_no: docNo, doc_type: docType },
  });
  if (!response.data.success) throw new Error(response.data.message || "Unable to cancel LPO");
  return response.data;
}

export async function deleteTransactionDocument(docNos: string[], docType: TransactionType) {
  const response = await api.delete<ApiResponse<unknown>>(`/api/finance/transactions/document/${docType}`, {
    params: { doc_no: JSON.stringify(docNos) },
  });
  if (!response.data.success) throw new Error(response.data.message || "Unable to delete document");
  return response.data;
}

export function getDocumentReportUrl(docType: TransactionType | string, docNo: string, format: "pdf" | "excel" = "pdf") {
  const baseUrl = String(api.defaults.baseURL || "").replace(/\/$/, "");
  const encodedType = encodeURIComponent(docType);
  const encodedNo = encodeURIComponent(docNo);
  if (format === "excel") {
    return `${baseUrl}/api/finance/transactions/report/${encodedType}/${encodedNo}/excel`;
  }
  return `${baseUrl}/api/finance/transactions/report/${encodedType}/${encodedNo}`;
}

export async function openDocumentReport(docType: TransactionType | string, docNo: string) {
  if (!docNo) return;
  const response = await api.get(`/api/finance/transactions/report/${encodeURIComponent(docType)}/${encodeURIComponent(docNo)}`, {
    responseType: "blob",
  });
  const blob = new Blob([response.data], { type: "text/html;charset=utf-8" });
  const url = window.URL.createObjectURL(blob);
  window.open(url, "_blank", "noopener,noreferrer");
  window.setTimeout(() => window.URL.revokeObjectURL(url), 60_000);
}

export async function openDocumentReportv1(
  docType: TransactionType | string,
  docNo: string
): Promise<string> {
  if (!docNo) {
    throw new Error("Document number is required");
  }
  const response = await api.get(
    `/api/finance/transactions/report/${encodeURIComponent(docType)}/${encodeURIComponent(docNo)}`,
    {
      responseType: "text",
    }
  );
  if (typeof response.data === "string") {
    return response.data;
  }
  if (response.data instanceof Blob) {
    return await response.data.text();
  }
  throw new Error("Unexpected report response format");
}

/**
 * Opens the Cheque Book Monitoring Report in a new tab
 */
/**
 * Opens the Cheque Book Monitoring Report using common code parameters
 */


interface ReportParams {
  parameter: string;
  loginid: string;
  code1?: string;
  code2?: string;
  code3?: string;
  code4?: string;
  code5?: string;
  code6?: string;
  code7?: string | number;
  code8?: string | number;
  code9?: string;
  code10?: string;
  code20?: string;
  [key: string]: any;
}

// ── generic helper (same blob → new tab pattern) ──────────────────────────
async function openReportInTab(endpoint: string, params: ReportParams): Promise<string> {
  try {
    const response = await api.post(endpoint, params, {
      responseType: "blob",
    });

    // Convert the blob to an HTML string
    const html = await response.data.text();
    return html;
  } catch (error) {
    console.error(`Failed to open report [${endpoint}]:`, error);
    throw error;
  }
}




// ── GRN Print Report ───────────────────────────────────────────────────────
export async function openGrnPrintReport(params: ReportParams) {
  const html = await openReportInTab(
    `/api/finance/transactions/reports/getGrnPrintReport/html`,
    params
  );
  return html;
}

export async function getGrnPrintReportPreviewUrl(params: ReportParams): Promise<string> {
  const response = await api.post(
    `/api/finance/transactions/reports/getGrnPrintReport/html`,
    params,
    { responseType: "blob" }
  );
  const blob = new Blob([response.data], { type: "text/html;charset=utf-8" });
  return window.URL.createObjectURL(blob);
}


export async function exportGrnPrintReportExcel(params: ReportParams): Promise<void> {
  const response = await api.post(
    `/api/finance/transactions/reports/getGrnPrintReport/excel`,
    params,
    { responseType: "blob" }
  );
  const blob = new Blob([response.data], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "GRN_Report.xlsx";
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
}
 

// ── 1. Cheque Book Monitoring ─────────────────────────────────────────────
// export async function openChequeMonitoringReport(params: ReportParams) {
//     await openReportInTab(
//         `/api/finance/transactions/reports/cheque-monitoring/html`,
//         params
//     );
// }

export async function openChequeDateWiseReport(params: ReportParams) {
  const html = await openReportInTab(
    `/api/finance/transactions/reports/cheque-date-wise/html`,
    params
  );
  return html;
}

// ── 2. Detail Dump ────────────────────────────────────────────────────────
// export async function openDetailDumpReport(params: ReportParams) {
//     await openReportInTab(
//         `/api/finance/transactions/reports/detail-dump/html`,
//         params
//     );
// }

// ── 3. Ledger With Details ────────────────────────────────────────────────
export async function openLedgerWithDetailsReport(params: ReportParams) {
  const html = await openReportInTab(
    `/api/finance/transactions/reports/ledger-with-details/html`,
    params
  );
  return html;
}

// ── 4. Ledger With Opposite Entry ─────────────────────────────────────────
export async function openLedgerOppositeEntryReport(params: ReportParams) {
  const html = await openReportInTab(
    `/api/finance/transactions/reports/ledger-opposite-entry/html`,
    params
  );
  return html;
}

// // ── 5. Summary Dump ───────────────────────────────────────────────────────
// export async function openSummaryDumpReport(params: ReportParams) {
//     await openReportInTab(
//         `/api/finance/transactions/reports/summary-dump/html`,
//         params
//     );
// }

// ── 6. Account Payee Wise ─────────────────────────────────────────────────
export async function openAccountPayeeWiseReport(params: ReportParams) {
  const html = await openReportInTab(
    `/api/finance/transactions/reports/account-payee-wise/html`,
    params
  );
  return html;
}
// -------Ageing Report----------------------
export async function openInvdatewiseDetailReport(params: ReportParams) {
  const html = await openReportInTab(
    `/api/finance/transactions/reports/InvdatewiseDetail/html`,
    params
  );
  return html;
}

export async function openInvdatewiseSummaryReport(params: ReportParams) {
  const html = await openReportInTab(
    `/api/finance/transactions/reports/InvdatewiseSummary/html`,
    params
  );
  return html;
}

export async function openDuedatewiseDetailReport(params: ReportParams) {
  const html = await openReportInTab(

    `/api/finance/transactions/reports/DuedatewiseDetail/html`,
    params
  );
  return html;
}

export async function openDuedatewiseSummaryReport(params: ReportParams) {
  const html = await openReportInTab(
    "/api/finance/transactions/reports/DuedatewiseSummary/html",
    params
  );
  return html;
}

// ─── PeriodWise Excel Export Functions ───────────────────────────────────────

export async function exportInvDetailExcel(params: ReportParams): Promise<void> {
  const response = await api.post(
    `/api/finance/transactions/reports/InvdatewiseDetail/excel`,
    params,
    { responseType: "blob" }
  );
  const blob = new Blob([response.data], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "PeriodWise_InvDetail.xlsx";
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
}

export async function exportInvSummaryExcel(params: ReportParams): Promise<void> {
  const response = await api.post(
    `/api/finance/transactions/reports/InvdatewiseSummary/excel`,
    params,
    { responseType: "blob" }
  );
  const blob = new Blob([response.data], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "PeriodWise_InvSummary.xlsx";
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
}

export async function exportDueDetailExcel(params: ReportParams): Promise<void> {
  const response = await api.post(
    `/api/finance/transactions/reports/DuedatewiseDetail/excel`,
    params,
    { responseType: "blob" }
  );
  const blob = new Blob([response.data], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "PeriodWise_DueDetail.xlsx";
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
}

export async function exportDueSummaryExcel(params: ReportParams): Promise<void> {
  const response = await api.post(
    `/api/finance/transactions/reports/DuedatewiseSummary/excel`,
    params,
    { responseType: "blob" }
  );
  const blob = new Blob([response.data], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "PeriodWise_DueSummary.xlsx";
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
}

export async function exportOutstandingListExcel(params: ReportParams): Promise<void> {
  const response = await api.post(
    `/api/finance/transactions/reports/OutstandingList/excel`,
    params,
    { responseType: "blob" }
  );
  const blob = new Blob([response.data], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "PeriodWise_OutstandingList.xlsx";
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
}

export async function exportLedgerWithDetailsExcel(params: ReportParams): Promise<void> {
  const response = await api.post(
    `/api/finance/transactions/reports/ledger-with-details/excel`,
    params,
    { responseType: "blob" }
  );
  const blob = new Blob([response.data], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "ledgerbasicwithdetails.xlsx";
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
}





export async function openOutstandingListReport(params: ReportParams) {
  const html = await openReportInTab(
    "/api/finance/transactions/reports/OutstandingList/html",
    params
  );
  return html;
}

export async function taxOutInReport(params: ReportParams) {
  const html = await openReportInTab(
    "/api/finance/transactions/reports/tax-vat-out-ledger/html",
    params

  )
  return html;
}

// ---------AC_statement report-----
export async function openAcStatementReport(params: ReportParams) {
  const html = await openReportInTab(
    "/api/finance/transactions/reports/AcStatementReport/html",
    params
  );
  return html;
}

// Capex Approval Report and Excel route
export async function openCapexApprovalReport(params: ReportParams) {
  const html = await openReportInTab(
    "/api/finance/transactions/reports/CapexApprovalReport/html", 
    params
  );
  return html;
}

export async function exportCapexApprovalExcel(params: ReportParams): Promise<void> {
  const response = await api.post(
    `/api/finance/transactions/reports/CapexApprovalReport/excel`,
    params,
    { responseType: "blob" }
  );
  const blob = new Blob([response.data], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `CapexApproval_${params.code2 || "Report"}.xlsx`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
}


export async function openPRPurchaseReport(params: ReportParams) {
  const html = await openReportInTab(
    "/api/finance/transactions/reports/PRPurchaseReport/html",
    params
  );
  return html;
}

// PrRegisterReport report and Excel route
export async function getPRRegisterReportHtml(params: ReportParams): Promise<string> {
  const response = await api.post(
    "/api/finance/transactions/reports/PrRegisterReport/html",
    params,
    { responseType: "text" }
  );
  return response.data as string;
}

export async function exportPRPurchaseSummaryExcel(params: ReportParams): Promise<void> {
  const response = await api.post(
    `/api/finance/transactions/reports/PrRegisterReport/excel`,
    params,
    { responseType: "blob" }
  );
  const blob = new Blob([response.data], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `PR_Register_Report_${new Date().toISOString().slice(0, 10)}.xlsx`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
}







// AC Statement Excel Export
export async function exportAcStatementExcel(params: ReportParams): Promise<void> {
  const response = await api.post(
    `/api/finance/transactions/reports/AcStatement/excel`,
    params,
    { responseType: "blob" }
  );
  const blob = new Blob([response.data], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "AcStatement.xlsx";
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
}



export async function taxOutInSummaryReport(params: ReportParams) {
  const html =  await openReportInTab(
    "/api/finance/transactions/reports/tax-vat-out-ledger-summary/html",
    params
  );

  return html;
}
export async function openOutstandingStatementDetailReport(params: ReportParams) {
  const html = await openReportInTab(
    "/api/finance/transactions/reports/OutstandingDetailReport/html",
    params
  );
  return html;
}


export async function openOutstandingStatementSummaryReport(params: ReportParams) {
  const html = await openReportInTab(
    "/api/finance/transactions/reports/OutstandingSummaryReport/html",
    params
  );
  return html
}

// Outstanding Statement Excel Export
export async function exportOutstandingDetailExcel(params: ReportParams): Promise<void> {
  const response = await api.post(
    `/api/finance/transactions/reports/OutstandingDetail/excel`,
    params, { responseType: "blob" }
  );
  const blob = new Blob([response.data], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url; link.download = "OutstandingDetail.xlsx";
  document.body.appendChild(link); link.click();
  link.remove(); window.URL.revokeObjectURL(url);
}

export async function exportOutstandingSummaryExcel(params: ReportParams): Promise<void> {
  const response = await api.post(
    `/api/finance/transactions/reports/OutstandingSummary/excel`,
    params, { responseType: "blob" }
  );
  const blob = new Blob([response.data], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url; link.download = "OutstandingSummary.xlsx";
  document.body.appendChild(link); link.click();
  link.remove(); window.URL.revokeObjectURL(url);
}



export async function jobListingReport(params: ReportParams) {
  const html = await openReportInTab(
    "/api/finance/transactions/reports/wms-joblisting/html",
    params
  );
  return html;
}

export async function exportJobListingExcel(params: ReportParams): Promise<void> {
  const response = await api.post(
    `/api/finance/transactions/reports/wms-joblisting`,
    params,
    { responseType: "blob" }
  );
  const blob = new Blob([response.data], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "DN_Summary.xlsx";
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
}

export async function getBalanceSheetReportHtml(params: ReportParams): Promise<string> {
  const response = await api.post(
    `/api/finance/transactions/report/balancesheet/html`,
    params,
    { responseType: "text" }
  );
  return response.data as string;
}


export async function getBalanceSheetReportExcelDownload(params: ReportParams): Promise<void> {
  const response = await api.post(
    `/api/finance/transactions/report/balancesheet/excel`,
    params,
    { responseType: "blob" }
  );
  const blob = new Blob([response.data], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "BalanceSheet.xlsx";
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
}



// ─── Purchase Invoice ────────────────────────────────────────────────────

export async function getPurchaseInvoiceReportHtml(params: Record<string, any>): Promise<string> {
  const response = await api.post(
    `/api/finance/transactions/reports/PurchaseInvoice/html`,
    params,
    { responseType: "text" }
  );
  return response.data as string;
}

export async function getPurchaseInvoiceReportExcel(params: Record<string, any>): Promise<void> {
  const response = await api.post(
    `/api/finance/transactions/reports/PurchaseInvoice/excel`,
    params,
    { responseType: "blob" }
  );
  const blob = response.data as Blob;
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "Purchase_Invoice.xlsx";
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.URL.revokeObjectURL(url);
}


//Purchase Quotation Report HTML and Excel route

export async function getPurchaseQuotationReportHtml(params: Record<string, any>): Promise<string> {
  const response = await api.post(
    `/api/finance/transactions/reports/PurchaseQuotation/html`,
    params,
    { responseType: "text" }
  );
  return response.data as string;
}

export async function getPurchaseQuotationReportExcel(params: Record<string, any>): Promise<void> {
  const response = await api.post(
    `/api/finance/transactions/reports/PurchaseQuotation/excel`,
    params,
    { responseType: "blob" }
  );
  const blob = response.data as Blob;
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "Purchase_Quotation.xlsx";
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.URL.revokeObjectURL(url);
}


export async function getPurchaseQuotationWithRatesReportHtml(params: Record<string, any>): Promise<string> {
  const response = await api.post(
    `/api/finance/transactions/reports/PurchaseQuotationWithRates/html`,
    params,
    { responseType: "text" }
  );
  return response.data as string;
}

export async function getPurchaseQuotationWithRatesReportExcel(params: Record<string, any>): Promise<void> {
  const response = await api.post(
    `/api/finance/transactions/reports/PurchaseQuotationWithRates/excel`,
    params,
    { responseType: "blob" }
  );
  const blob = response.data as Blob;
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "Purchase_Quotation_With_Rates.xlsx";
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.URL.revokeObjectURL(url);
}


export async function getPurchaseQuotationCompareReportHtml(params: Record<string, any>): Promise<string> {
  const response = await api.post(
    `/api/finance/transactions/reports/PurchaseQuotationCompare/html`,
    params,
    { responseType: "text" }
  );
  return response.data as string;
}

export async function getPurchaseQuotationCompareReportExcel(params: Record<string, any>): Promise<void> {
  const response = await api.post(
    `/api/finance/transactions/reports/PurchaseQuotationCompare/excel`,
    params,
    { responseType: "blob" }
  );
  const blob = response.data as Blob;
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "Purchase_Quotation_Compare.xlsx";
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.URL.revokeObjectURL(url);
}


export async function getPurchaseQuotationRegisterReportHtml(params: Record<string, any>): Promise<string> {
  const response = await api.post(
    `/api/finance/transactions/reports/PurchaseQuotationRegister/html`,
    params,
    { responseType: "text" }
  );
  return response.data as string;
}

export async function getPurchaseQuotationRegisterReportExcel(params: Record<string, any>): Promise<void> {
  const response = await api.post(
    `/api/finance/transactions/reports/PurchaseQuotationRegister/excel`,
    params,
    { responseType: "blob" }
  );
  const blob = response.data as Blob;
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "Purchase_Quotation_Register.xlsx";
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.URL.revokeObjectURL(url);
}







// ─── Purchase Invoice Tax ────────────────────────────────────────────────

export async function getPurchaseInvoiceTaxReportHtml(params: Record<string, any>): Promise<string> {
  const response = await api.post(
    `/api/finance/transactions/reports/PurchaseInvoiceTax/html`,
    params,
    { responseType: "text" }
  );
  return response.data as string;
}

export async function getPurchaseInvoiceTaxReportExcel(params: Record<string, any>): Promise<void> {
  const response = await api.post(
    `/api/finance/transactions/reports/PurchaseInvoiceTax/excel`,
    params,
    { responseType: "blob" }
  );
  const blob = response.data as Blob;
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "Purchase_Invoice_Tax.xlsx";
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.URL.revokeObjectURL(url);
}


//Purchase GRN Listing Report HTML and Excel route
export async function getPurchaseGrnListingReportHtml(params: Record<string, any>): Promise<string> {
  const response = await api.post(
    `/api/finance/transactions/reports/getPurchaseGrnListingReport/html`,
    params,
    { responseType: "text" }
  );
  return response.data as string;
}

export async function getPurchaseGrnListingReportExcel(params: Record<string, any>): Promise<void> {
  const response = await api.post(
    `/api/finance/transactions/reports/getPurchaseGrnListingReport/excel`,
    params,
    { responseType: "blob" }
  );
  const blob = response.data as Blob;
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "Purchase_GRN_Listing.xlsx";
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.URL.revokeObjectURL(url);
} 




//sales DN Listing Report HTML and Excel route



export async function getSalesDnListingReportHtml(params: Record<string, any>): Promise<string> {
  const response = await api.post(
    `/api/finance/transactions/reports/SalesDNListingReport/html`,
    params,
    { responseType: "text" }
  );
  return response.data as string;
}

export async function getSalesDnListingReportExcel(params: Record<string, any>): Promise<void> {
  const response = await api.post(
    `/api/finance/transactions/reports/SalesDNListingReport/excel`,
    params,
    { responseType: "blob" }
  );
  const blob = response.data as Blob;
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "Sales_DN_Listing.xlsx";
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.URL.revokeObjectURL(url);
} 




// Sales order Listing Report HTML and Excel route

export async function getSalesOrderListingReportHtml(params: Record<string, any>): Promise<string> {
  const response = await api.post(
    `/api/finance/transactions/reports/SalesOrderRegisterReport/html`,
    params,
    { responseType: "text" }
  );
  return response.data as string;
}

export async function getSalesOrderListingReportExcel(params: Record<string, any>): Promise<void> {
  const response = await api.post(
    `/api/finance/transactions/reports/SalesOrderRegisterReport/excel`,
    params,
    { responseType: "blob" }
  );
  const blob = response.data as Blob;
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "Sales_DN_Listing.xlsx";
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.URL.revokeObjectURL(url);
} 








// ─── Purchase Invoice - Account Details ─────────────────────────────────

export async function getPurchaseInvoiceAccountDetailsReportHtml(params: Record<string, any>): Promise<string> {
  const response = await api.post(
    `/api/finance/transactions/reports/PurchaseInvoiceAccountDetails/html`,
    params,
    { responseType: "text" }
  );
  return response.data as string;
}

export async function getPurchaseInvoiceAccountDetailsReportExcel(params: Record<string, any>): Promise<void> {
  const response = await api.post(
    `/api/finance/transactions/reports/PurchaseInvoiceAccountDetails/excel`,
    params,
    { responseType: "blob" }
  );
  const blob = response.data as Blob;
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "Purchase_Invoice_Account_Details.xlsx";
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.URL.revokeObjectURL(url);
}




// purchase invoice listing report 



export async function getPurchaseInvoiceListingReportHtml(params: Record<string, any>): Promise<string> {
  const response = await api.post(
    `/api/finance/transactions/reports/PurchaseInvoiceListingReport/html`,
    params,
    { responseType: "text" }
  );
  return response.data as string;
}

export async function getPurchaseInvoiceListingReportExcel(params: Record<string, any>): Promise<void> {
  const response = await api.post(
    `/api/finance/transactions/reports/PurchaseInvoiceListingReport/excel`,
    params,
    { responseType: "blob" }
  );
  const blob = response.data as Blob;
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "Purchase_Invoice_Listing.xlsx";
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.URL.revokeObjectURL(url);
}




// Sales Invoice Report HTML and Excel route


export async function getSalesInvoiceReportHtml(params: Record<string, any>): Promise<string> {
  const response = await api.post(
    `/api/finance/transactions/reports/SalesInvoiceReport/html`,
    params,
    { responseType: "text" }
  );
  return response.data as string;
}

export async function getSalesInvoiceReportExcel(params: Record<string, any>): Promise<void> {
  const response = await api.post(
    `/api/finance/transactions/reports/SalesInvoiceReport/excel`,
    params,
    { responseType: "blob" }
  );
  const blob = response.data as Blob;
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "Sales_Invoice.xlsx";
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.URL.revokeObjectURL(url);
}

// sales invoice tax report html and excel route


export async function getSalesInvoiceTaxReportHtml(params: Record<string, any>): Promise<string> {
  const response = await api.post(
    `/api/finance/transactions/reports/SalesInvoiceTaxReport/html`,
    params,
    { responseType: "text" }
  );
  return response.data as string;
}

export async function getSalesInvoiceTaxReportExcel(params: Record<string, any>): Promise<void> {
  const response = await api.post(
    `/api/finance/transactions/reports/SalesInvoiceTaxReport/excel`,
    params,
    { responseType: "blob" }
  );
  const blob = response.data as Blob;
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "Sales_Invoice_Tax.xlsx";
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.URL.revokeObjectURL(url);
}

// sales invoice account details report html and excel route


export async function getSalesAccountDetailsReportHtml(params: Record<string, any>): Promise<string> {
  const response = await api.post(
    `/api/finance/transactions/reports/SalesAccountDetailsReport/html`,
    params,
    { responseType: "text" }
  );
  return response.data as string;
}

export async function getSalesAccountDetailsReportExcel(params: Record<string, any>): Promise<void> {
  const response = await api.post(
    `/api/finance/transactions/reports/SalesAccountDetailsReport/excel`,
    params,
    { responseType: "blob" }
  );
  const blob = response.data as Blob;
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "Sales_Invoice_Account_Details.xlsx";
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.URL.revokeObjectURL(url);
}


// Sales DN Report HTML and Excel route
export async function getSalesDNReportHtml(params: Record<string, any>): Promise<string> {
  const response = await api.post(
    `/api/finance/transactions/reports/SalesDNReport/html`,
    params,
    { responseType: "text" }
  );
  return response.data as string;
}

export async function getSalesDNReportExcel(params: Record<string, any>): Promise<void> {
  const response = await api.post(
    `/api/finance/transactions/reports/SalesDNReport/excel`,
    params,
    { responseType: "blob" }
  );
  const blob = response.data as Blob;
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "Delivery_Note.xlsx";
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.URL.revokeObjectURL(url);
}





export async function getPoOrderRegisterReportHtml(params: Record<string, any>): Promise<string> {
  const response = await api.post(
    `/api/finance/transactions/reports/PoOrderRegisterReport/html`,
    params,
    { responseType: "text" }
  );
  return response.data as string;
}

export async function getPoOrderRegisterReportExcel(params: Record<string, any>): Promise<void> {
  const response = await api.post(
    `/api/finance/transactions/reports/PoOrderRegisterReport/excel`,
    params,
    { responseType: "blob" }
  );
  const blob = response.data as Blob;
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "PO_Order_Register_Report.xlsx";
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.URL.revokeObjectURL(url);
}



export async function getPoOrderReportHtml(params: Record<string, any>): Promise<string> {
  const response = await api.post(
    `/api/finance/transactions/reports/PurchaseOrderReport/html`,
    params,
    { responseType: "text" }
  );
  return response.data as string;
}

export async function getPoOrderReportExcel(params: Record<string, any>): Promise<void> {
  const response = await api.post(
    `/api/finance/transactions/reports/PurchaseOrderReport/excel`,
    params,
    { responseType: "blob" }
  );
  const blob = response.data as Blob;
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "PO_Order_Report.xlsx";
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.URL.revokeObjectURL(url);
}

export async function getPurchaseOrderReportCopyHtml(params: Record<string, any>): Promise<string> {
  const response = await api.post(
    `/api/finance/transactions/reports/PurchaseOrderReportCopy/html`,
    params,
    { responseType: "text" }
  );
  return response.data as string;
}

export async function getPurchaseOrderReportCopyExcel(params: Record<string, any>): Promise<void> {
  const response = await api.post(
    `/api/finance/transactions/reports/PurchaseOrderReportCopy/excel`,
    params,
    { responseType: "blob" }
  );
  const blob = response.data as Blob;
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "PO_Order_Report.xlsx";
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.URL.revokeObjectURL(url);
}



// ─── Add these to api/transactions.ts, alongside getPoOrderRegisterReportHtml/Excel ───

export async function getPrRegisterOldSummaryReportHtml(params: Record<string, any>): Promise<string> {
  const response = await api.post(
    `/api/finance/transactions/reports/PR_RegisterOld_Summary/html`,
    params,
    { responseType: "text" }
  );
  return response.data as string;
}

export async function getPrRegisterOldSummaryReportExcel(params: Record<string, any>): Promise<void> {
  const response = await api.post(
    `/api/finance/transactions/reports/PR_RegisterOld_Summary/excel`,
    params,
    { responseType: "blob" }
  );
  const blob = response.data as Blob;
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "PR_Register_Old_Summary_Report.xlsx";
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.URL.revokeObjectURL(url);
}

export async function getPrRegisterOldDetailReportHtml(params: Record<string, any>): Promise<string> {
  const response = await api.post(
    `/api/finance/transactions/reports/PR_RegisterOld_Details/html`,
    params,
    { responseType: "text" }
  );
  return response.data as string;
}

export async function getPrRegisterOldDetailReportExcel(params: Record<string, any>): Promise<void> {
  const response = await api.post(
    `/api/finance/transactions/reports/PR_RegisterOld_Details/excel`,
    params,
    { responseType: "blob" }
  );
  const blob = response.data as Blob;
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "PR_Register_Old_Details_Report.xlsx";
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.URL.revokeObjectURL(url);
}



export async function getPrRegisterSummaryReportHtml(params: Record<string, any>): Promise<string> {
  const response = await api.post(
    // `/api/alms/reports/PR_Register_Summary/html`,
    `/api/finance/transactions/reports/PR_Register_Summary/html`,
    params,
    { responseType: "text" }
  );
  return response.data as string;
}

export async function getPrRegisterSummaryReportExcel(params: Record<string, any>): Promise<void> {
  const response = await api.post(
    // `/api/alms/reports/PR_Register_Summary/excel`,
        `/api/finance/transactions/reports/PR_Register_Summary/excel`,
    params,
    { responseType: "blob" }
  );
  const blob = response.data as Blob;
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "PR_Register_Summary_Report.xlsx";
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.URL.revokeObjectURL(url);
}

export async function getPrRegisterDetailReportHtml(params: Record<string, any>): Promise<string> {
  const response = await api.post(
    // `/api/alms/reports/PR_Register_Details/html`,
     `/api/finance/transactions/reports/PR_Register_Details/html`,
    params,
    { responseType: "text" }
  );
  return response.data as string;
}

export async function getPrRegisterDetailReportExcel(params: Record<string, any>): Promise<void> {
  const response = await api.post(
    // `/api/alms/reports/PR_Register_Details/excel`,
        `/api/finance/transactions/reports/PR_Register_Details/excel`,
    params,
    { responseType: "blob" }
  );
  const blob = response.data as Blob;
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "PR_Register_Details_Report.xlsx";
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.URL.revokeObjectURL(url);
}
export async function getStockSummaryReportHtml(params: Record<string, any>): Promise<string> {
  const response = await api.post(
    `/api/finance/transactions/reports/PSStockSummary/html`,
    params,
    { responseType: "text" }
  );
  return response.data as string;
}

export async function getStockSummaryReportExcel(params: Record<string, any>): Promise<void> {
  const response = await api.post(
    `/api/finance/transactions/reports/PSStockSummary/excel`,
    params,
    { responseType: "blob" }
  );
  const blob = response.data as Blob;
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
 a.download = "Stock_Summary_Report.xlsx";
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.URL.revokeObjectURL(url);
}


export async function getPrRegisterFormReportHtml(params: Record<string, any>): Promise<string> {
  const response = await api.post(
    // `/api/alms/reports/PR_Register_Details/html`,
     `/api/finance/transactions/reports/PR_FormReport/html`,
    params,
    { responseType: "text" }
  );
  return response.data as string;
}

export async function getPrRegisterFormReportExcel(params: Record<string, any>): Promise<void> {
  const response = await api.post(
    // `/api/alms/reports/PR_Register_Details/excel`,
        `/api/finance/transactions//reports/PR_FormReport/excel`,
    params,
    { responseType: "blob" }
  );
  const blob = response.data as Blob;
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "PR_Register_Form_Report.xlsx";
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.URL.revokeObjectURL(url);
}


export async function getCreditRequestReportHtml(params: Record<string, any>): Promise<string> {
  const response = await api.post(
     `/api/finance/transactions/reports/CreditRequestReport/html`,
    params,
    { responseType: "text" }
  );
  return response.data as string;
}
export async function getCreditRequestReportExcel(params: Record<string, any>): Promise<void> {
  const response = await api.post(
    `/api/finance/transactions/reports/CreditRequestReport/excel`,
    params,
    { responseType: "blob" }
  );
  const blob = response.data as Blob;
 
  // JSON body = message from the backend, not an Excel file
  if (blob.type && blob.type.includes("application/json")) {
    let message = "Unable to generate Excel";
    try {
      const parsed = JSON.parse(await blob.text());
      if (parsed?.message) message = String(parsed.message);
    } catch {
      /* keep default message */
    }
    throw new Error(message);
  }
 
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `Credit_Request_${params.request_number || "Report"}.xlsx`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.URL.revokeObjectURL(url);
}


export async function getCRListingReportHtml(params: Record<string, any>): Promise<string> {
  const response = await api.post(
     `/api/finance/transactions/reports/CRListingReport/html`,
    params,
    { responseType: "text" }
  );
  return response.data as string;
}
export async function getCRListingReportExcel(params: Record<string, any>): Promise<void> {
  const response = await api.post(
    `/api/finance/transactions/reports/CRListingReport/excel`,
    params,
    { responseType: "blob" }
  );
  const blob = response.data as Blob;
 
  // JSON body = message from the backend, not an Excel file
  if (blob.type && blob.type.includes("application/json")) {
    let message = "Unable to generate Excel";
    try {
      const parsed = JSON.parse(await blob.text());
      if (parsed?.message) message = String(parsed.message);
    } catch {
      /* keep default message */
    }
    throw new Error(message);
  }
 
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `Credit_Request_${params.request_number || "Report"}.xlsx`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.URL.revokeObjectURL(url);
}

export async function getCreditRequestHistory(
  params: Record<string, any>
): Promise<any[]> {
  const response = await api.post(
    `/api/finance/transactions/reports/CreditRequestHistory`,
    params
  );
  const body = response.data;
  if (body?.success === false) {
    throw new Error(body.message || "Unable to load history");
  }
  return body?.data ?? [];
}




 




export async function getStockTransactionReportHtml(params: Record<string, any>): Promise<string> {
  const response = await api.post(
    `/api/finance/transactions/reports/PSStockTransaction/html`,
    params,
    { responseType: "text" }
  );
  return response.data as string;
}

export async function getStockTransactionReportExcel(params: Record<string, any>): Promise<void> {
  const response = await api.post(
    `/api/finance/transactions/reports/PSStockTransaction/excel`,
    params,
    { responseType: "blob" }
  );
  const blob = response.data as Blob;
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "Stock_Transaction_Report.xlsx";
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.URL.revokeObjectURL(url);
}



export async function getSOrderReportHtml(params: Record<string, any>): Promise<string> {
  const response = await api.post(
    `/api/finance/transactions/reports/SalesOrderReport/html`,
    params,
    { responseType: "text" }
  );
  return response.data as string;
}

export async function getSoOrderReportExcel(params: Record<string, any>): Promise<void> {
  const response = await api.post(
    `/api/finance/transactions/reports/SalesOrderReport/excel`,
    params,
    { responseType: "blob" }
  );
  const blob = response.data as Blob;
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "Sales_Order_Report.xlsx";
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.URL.revokeObjectURL(url);
}


export async function getPurchaseReturnReportHtml(params: Record<string, any>): Promise<string> {
  const response = await api.post(
    `/api/finance/transactions/reports/PurchaseReturnReport/html`,
    params,
    { responseType: "text" }
  );
  return response.data as string;
}

export async function getPurchaseReturnReportExcel(params: Record<string, any>): Promise<void> {
  const response = await api.post(
    `/api/finance/transactions/reports/PurchaseReturnReport/excel`,
    params,
    { responseType: "blob" }
  );
  const blob = response.data as Blob;
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "Purchase_Return_Report.xlsx";
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.URL.revokeObjectURL(url);
}


// Puchase Return Listing report 

export async function getPurchaseReturnListingReportHtml(params: Record<string, any>): Promise<string> {
  const response = await api.post(
    `/api/finance/transactions/reports/PurchaseReturnListingReport/html`,
    params,
    { responseType: "text" }
  );
  return response.data as string;
}

export async function getPurchaseReturnListingReportExcel(params: Record<string, any>): Promise<void> {
  const response = await api.post(
    `/api/finance/transactions/reports/PurchaseReturnListingReport/excel`,
    params,
    { responseType: "blob" }
  );
  const blob = response.data as Blob;
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "Purchase_Return_Listing_Report.xlsx";
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.URL.revokeObjectURL(url);
}



// Sales Return Listing report


export async function getSalesReturnListingReportHtml(params: Record<string, any>): Promise<string> {
  const response = await api.post(
    `/api/finance/transactions/reports/SalesReturnListingReport/html`,
    params,
    { responseType: "text" }
  );
  return response.data as string;
}

export async function getSalesReturnListingReportExcel(params: Record<string, any>): Promise<void> {
  const response = await api.post(
    `/api/finance/transactions/reports/SalesReturnListingReport/excel`,
    params,
    { responseType: "blob" }
  );
  const blob = response.data as Blob;
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "Sales_Return_Listing_Report.xlsx";
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.URL.revokeObjectURL(url);
}

export async function getSalesReturnReportHtml(params: Record<string, any>): Promise<string> {
  const response = await api.post(
    `/api/finance/transactions/reports/SalesReturnReport/html`,
    params,
    { responseType: "text" }
  );
  return response.data as string;
}

export async function getSalesReturnReportExcel(params: Record<string, any>): Promise<void> {
  const response = await api.post(
    `/api/finance/transactions/reports/SalesReturnReport/excel`,
    params,
    { responseType: "blob" }
  );
  const blob = response.data as Blob;
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "Sales_Return_Report.xlsx";
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.URL.revokeObjectURL(url);
}



// ---------Profit & Loss Report----------------

// transactions.ts

export async function getProfitLossReportHtml(params: ReportParams): Promise<string> {
  const response = await api.post(
    `/api/finance/transactions/reports/profitloss/html`,
    params,
    { responseType: "text" }

  )
  return response.data as string;
}
export async function getTaxInvoiceExcelReport(params: ReportParams): Promise<void> {
  const response = await api.post(
    `/api/finance/transactions/reports/tax-vat-out-ledger/excel`,
    params,
    { responseType: "blob" }
  );
  const blob = new Blob([response.data], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "Tax_Invoice_Report.xlsx";
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
}

export async function exportTaxInvoiceSummaryExcel(params: ReportParams): Promise<void> {
  const response = await api.post(
    `/api/finance/transactions/reports/tax-vat-out-ledger-summary/excel`,
    params,
    { responseType: "blob" }
  );
  const blob = new Blob([response.data], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "Tax_Invoice_summary_Report.xlsx";
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
}

export async function exportChequeDateWiseExcel(params: ReportParams): Promise<void> {
  const response = await api.post(
    `/api/finance/transactions/reports/cheque-date-wise/excel`,
    params,
    { responseType: "blob" }
  );
  const blob = new Blob([response.data], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "ChequeDateWiseReport.xlsx";
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
}

export async function exportAccountPayeeWiseExcel(params: ReportParams): Promise<void> {
  const response = await api.post(
    `/api/finance/transactions/reports/account-payee-wise/excel`,
    params,
    { responseType: "blob" }
  );
  const blob = new Blob([response.data], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "AccountPayeeWiseReport.xlsx";
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
}

// ── Sales Register Report & Excel ──
export async function openSalesRegisterReport(params: ReportParams) {
  return await openReportInTab(
    `/api/finance/transactions/reports/sales-register/html`,
    params
  );
}

export async function exportSalesRegisterExcel(params: ReportParams): Promise<void> {
  const response = await api.post(
    `/api/finance/transactions/reports/sales-register/excel`,
    params,
    { responseType: "blob" }
  );
  const blob = new Blob([response.data], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "Sales_Register.xlsx";
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
}

// ── Purchase Register Report & Excel ──
export async function openPurchaseRegisterReport(params: ReportParams) {
  return await openReportInTab(
    `/api/finance/transactions/reports/purchase-register/html`,
    params
  );
}

export async function exportPurchaseRegisterExcel(params: ReportParams): Promise<void> {
  const response = await api.post(
    `/api/finance/transactions/reports/purchase-register/excel`,
    params,
    { responseType: "blob" }
  );
  const blob = new Blob([response.data], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "Purchase_Register.xlsx";
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
}

// ── Debit Note Register Report & Excel ──
export async function openDebitNoteRegisterReport(params: ReportParams) {
  return await openReportInTab(
    `/api/finance/transactions/reports/debit-note-register/html`,
    params
  );
}

export async function exportDebitNoteRegisterExcel(params: ReportParams): Promise<void> {
  const response = await api.post(
    `/api/finance/transactions/reports/debit-note-register/excel`,
    params,
    { responseType: "blob" }
  );
  const blob = new Blob([response.data], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "Debit_Note_Register.xlsx";
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
}

// ── Credit Note Register Report & Excel ──
export async function openCreditNoteRegisterReport(params: ReportParams) {
  return await openReportInTab(
    `/api/finance/transactions/reports/credit-note-register/html`,
    params
  );
}

export async function exportCreditNoteRegisterExcel(params: ReportParams): Promise<void> {
  const response = await api.post(
    `/api/finance/transactions/reports/credit-note-register/excel`,
    params,
    { responseType: "blob" }
  );
  const blob = new Blob([response.data], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "Credit_Note_Register.xlsx";
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
}

// ── Day Book Report & Excel ──
export async function openDayBookReport(params: ReportParams) {
  return await openReportInTab(
    `/api/finance/transactions/reports/day-book/html`,
    params
  );
}

export async function exportDayBookExcel(params: ReportParams): Promise<void> {
  const response = await api.post(
    `/api/finance/transactions/reports/day-book/excel`,
    params,
    { responseType: "blob" }
  );
  const blob = new Blob([response.data], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "Day_Book.xlsx";
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
}

// ── Transaction Listing Report & Excel ──
export async function openTransactionListingReport(params: ReportParams) {
  return await openReportInTab(
    `/api/finance/transactions/reports/transaction-listing/html`,
    params
  );
}

export async function exportTransactionListingExcel(params: ReportParams): Promise<void> {
  const response = await api.post(
    `/api/finance/transactions/reports/transaction-listing/excel`,
    params,
    { responseType: "blob" }
  );
  const blob = new Blob([response.data], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "Transaction_Listing.xlsx";
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
}

// ── Ledger Basic Report & Excel ──
export async function openLedgerBasicReport(params: ReportParams) {
  return await openReportInTab(
    `/api/finance/transactions/reports/ledger-basic/html`,
    params
  );
}

export async function exportLedgerBasicExcel(params: ReportParams): Promise<void> {
  const response = await api.post(
    `/api/finance/transactions/reports/ledger-basic/excel`,
    params,
    { responseType: "blob" }
  );
  const blob = new Blob([response.data], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "Ledger_Basic.xlsx";
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
}

// ── Summary & Detail Dump Reports ──
export async function openSummaryDumpReport(params: ReportParams) {
  return await openReportInTab(
    `/api/finance/transactions/reports/summary-dump/html`,
    params
  );
}

export async function openDetailDumpReport(params: ReportParams) {
  return await openReportInTab(
    `/api/finance/transactions/reports/detail-dump/html`,
    params
  );
}

// export async function openProfitLossReport(params: ReportParams) {
//     await openReportInTab(
//         `/api/finance/transactions/reports/getProfitLossReport/html`,
//         params
//     );
//     return response.data as string;
// }

export async function getProfitLossReportExcelDownload(params: ReportParams): Promise<void> {
  const response = await api.post(
    `/api/finance/transactions/reports/profitloss/excel`,
    params,
    { responseType: "blob" }
  );
  const blob = new Blob([response.data], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "ProfitLoss.xlsx";
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
}



// ----------Visa Expiry Listing Report — HTML (returns string, used for inline preview)----------------
export async function getVisaExpiryReportHtml(params: ReportParams): Promise<string> {
  const response = await api.post(
    `/api/finance/transactions/reports/getVisaExpiryReport/html`,
    params,
    { responseType: "text" }
  );
  return response.data as string;
}

// ----------Visa Expiry Listing Report — Excel download----------------
export async function getVisaExpiryReportExcelDownload(params: ReportParams): Promise<void> {
  const response = await api.post(
    `/api/finance/transactions/reports/getVisaExpiryReport/excel`,
    params,
    { responseType: "blob" }
  );
  const blob = new Blob([response.data], { type: "application/vnd.ms-excel" });
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `VisaExpiryReport_${new Date().toISOString().slice(0, 10)}.xls`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
}


// ----------Applicant Info (Interview Evaluation Form II) — HTML (inline preview)----------------
export async function getApplicantInfoReportHtml(params: ReportParams): Promise<string> {
  const response = await api.post(
    `/api/finance/transactions/reports/getApplicantInfoReport/html?print=false`,
    params,
    { responseType: "text" }
  );
  return response.data as string;
}


//-------JOINING FORM----------------------------------------------
export async function getJoiningReportHtml(params:ReportParams):Promise<string>{
  const response = await api.post(
    `/api/finance/transactions/reports/getJoiningReport/html?print=false`,
    params,
    {responseType:"text"}
  );
  return response.data as string;
}


//-----Confirmation Review Form-------------
export async function getConfReviewReportHtml(params:ReportParams):Promise<string> {
  const response= await api.post(
    `/api/finance/transactions/reports/getConfReviewReport/html?print=false`,
   params,
    {responseType:"text"}
  );
   return response.data as string;
}
//-------Manpower Requisition------------
export async function getManpowerRequisitionReportHtml(params:ReportParams):Promise<string>{
  const response = await api.post(
    `/api/finance/transactions/reports/getManpowerRequisitionReport/html?print=false`,
    params,
    {responseType:"text"}
  );
  return response.data  as string;
}

// ----------Interview Evaluation Report — HTML (inline preview)----------------
export async function getInterviewEvalReportHtml(params: ReportParams): Promise<string> {
  const response = await api.post(
    `/api/finance/transactions/reports/getInterviewEvalReport/html?print=false`,
    params,
    { responseType: "text" }
  );
  return response.data as string;
}


// ----------Employee Assessment Report — HTML (inline preview)----------------
export async function getEmployeeAssessmentReportHtml(params: ReportParams): Promise<string> {
  const response = await api.post(
    `/api/finance/transactions/reports/getEmployeeAssessmentReport/html`,
    params,
    { responseType: "text" }
  );
  return response.data as string;
}

// ----------Employee Assessment Report — Excel download----------------
export async function getEmployeeAssessmentReportExcelDownload(params: ReportParams): Promise<void> {
  const response = await api.post(
    `/api/finance/transactions/reports/getEmployeeAssessmentReport/excel`,
    params,
    { responseType: "blob" }
  );
  const blob = new Blob([response.data], { type: "application/vnd.ms-excel" });
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `EmployeeAssessmentReport_${new Date().toISOString().slice(0, 10)}.xls`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
}


// ----------Employee Ticket Eligibility — HTML (inline preview)----------------
export async function getEmployeeTicketEligibilityReportHtml(params: ReportParams): Promise<string> {
  const response = await api.post(
    `/api/finance/transactions/reports/getEmployeeTicketEligibilityReport/html`,
    params,
    { responseType: "text" }
  );
  return response.data as string;
}

// ----------Employee Assessment Report — Excel download----------------
export async function getEmployeeTicketEligibilityReportExcelDownload(params: ReportParams): Promise<void> {
  const response = await api.post(
    `/api/finance/transactions/reports/getEmployeeTicketEligibilityReport/excel`,
    params,
    { responseType: "blob" }
  );
  const blob = new Blob([response.data], { type: "application/vnd.ms-excel" });
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `EmployeeTicketEligibility_${new Date().toISOString().slice(0, 10)}.xls`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
}



// ----------MONTHLY SALARY SUMMARY— HTML (inline preview)----------------
export async function getMonthlySalarySummaryReportHtml(params: ReportParams): Promise<string> {
  const response = await api.post(
    `/api/finance/transactions/reports/getMonthlySalarySummaryReportHtml/html`,
    params,
    { responseType: "text" }
  );
  return response.data as string;
}

// ----------Monthy salary Report — Excel download----------------
export async function getMonthlySalarySummaryReportExcelDownload(params: ReportParams): Promise<void> {
  const response = await api.post(
    `/api/finance/transactions/reports/getMonthlySalarySummaryReportExcel/excel`,
    params,
    { responseType: "blob" }
  );

  const raw = response.data as Blob;
  if (raw.type.includes("json")) {
    const msg = JSON.parse(await raw.text())?.message;
    throw new Error(msg || "No data found for the selected criteria.");
  }
  const blob = new Blob([response.data], { type: "application/vnd.ms-excel" });
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `MonthlySalarySummary_${new Date().toISOString().slice(0, 10)}.xls`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
}








// ----------Employee Salary Not Proceed— HTML (inline preview)----------------
export async function getEmployeeSalaryNotProcessedReportHtml(params: ReportParams): Promise<string> {
  const response = await api.post(
    `/api/finance/transactions/reports/getEmployeeSalaryNotProcessedReportHtml/html`,
    params,
    { responseType: "text" }
  );
  return response.data as string;
}

// ----------Employee Salary Not Proceed — Excel download----------------
export async function getEmployeeSalaryNotProcessedReportExcelDownload(params: ReportParams): Promise<void> {
  const response = await api.post(
    `/api/finance/transactions/reports/getEmployeeSalaryNotProcessedReportExcel/excel`,
    params,
    { responseType: "blob" }
  );
  const blob = new Blob([response.data], { type: "application/vnd.ms-excel" });
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `EmployeePayrollProcessFail_${new Date().toISOString().slice(0, 10)}.xls`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
}






// ----------YEARLY LEAVE BALANCE— HTML (inline preview)----------------
export async function getYearlyLeaveBalanceReportHtml(params: ReportParams): Promise<string> {
  const response = await api.post(
    `/api/finance/transactions/reports/getYearlyLeaveBalanceReportHtml/html`,
    params,
    { responseType: "text" }
  );
  return response.data as string;
}

// ----------YEARLY LEAVE BALANCE — Excel download----------------
export async function getYearlyLeaveBalanceReportExcelDownload(params: ReportParams): Promise<void> {
  const response = await api.post(
    `/api/finance/transactions/reports/getYearlyLeaveBalanceReportExcel/excel`,
    params,
    { responseType: "blob" }
  );

  // Data na ho to controller JSON bhejta hai, usko file mat banao
  const raw = response.data as Blob;
  if (raw.type.includes("json")) {
    const msg = JSON.parse(await raw.text())?.message;
    throw new Error(msg || "No data found for the selected criteria.");
  }

  const blob = new Blob([raw], { type: "application/vnd.ms-excel" });
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;

  // code7 = LIST | CURRENT (controller ke filename se match)
  const prefix =
    String(params.code7).toUpperCase() === "CURRENT"
      ? "CurrentLeaveBalance"
      : "YearlyLeaveBalanceList";
  link.download = `${prefix}_${new Date().toISOString().slice(0, 10)}.xls`;

  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
}







// ----------LEAVE RESUMPTION REPORT— HTML (inline preview)----------------
export async function getLeaveResumptionReportHtml (params: ReportParams): Promise<string> {
  const response = await api.post(
    `/api/finance/transactions/reports/getLeaveResumptionReportHtml/html`,
    params,
    { responseType: "text" }
  );
  return response.data as string;
}

// ---------- LEAVE RESUMPTION REPORT — Excel download----------------
export async function getLeaveResumptionReportExcelDownload(params: ReportParams): Promise<void> {
  const response = await api.post(
    `/api/finance/transactions/reports/getLeaveResumptionReportExcel/excel`,
    params,
    { responseType: "blob" }
  );
  const blob = new Blob([response.data], { type: "application/vnd.ms-excel" });
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `LeaveResumption_${new Date().toISOString().slice(0, 10)}.xls`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
}








// ----------Employee Address List— HTML (inline preview)----------------
export async function getEmployeeAddressListReportHtml(params: ReportParams): Promise<string> {
  const response = await api.post(
    `/api/finance/transactions/reports/getEmployeeAddressListReportHtml/html`,
    params,
    { responseType: "text" }
  );
  return response.data as string;
}

// ----------Employee Address List — Excel download----------------
export async function getEmployeeAddressListReportExcelDownload(params: ReportParams): Promise<void> {
  const response = await api.post(
    `/api/finance/transactions/reports/getEmployeeAddressListReportExcel/excel`,
    params,
    { responseType: "blob" }
  );
  const blob = new Blob([response.data], { type: "application/vnd.ms-excel" });
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `EmployeeAddressList_${new Date().toISOString().slice(0, 10)}.xls`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
}



// ----------VACATION SEPARATION DETAILS — HTML (inline preview)----------------
export async function getVacationSeparationReportHtml(params: ReportParams): Promise<string> {
  const response = await api.post(
    `/api/finance/transactions/reports/getVacationSeparationReportHtml/html`,
    params,
    { responseType: "text" }
  );
  return response.data as string;
}

// ----------VACATION SEPARATION List — Excel download----------------
export async function getVacationSeparationReportExcelDownload(params: ReportParams): Promise<void> {
  const response = await api.post(
    `/api/finance/transactions/reports/getVacationSeparationReportExcel/excel`,
    params,
    { responseType: "blob" }
  );
  const blob = new Blob([response.data], { type: "application/vnd.ms-excel" });
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${
    String(params.code2).toUpperCase() === "SEPARATION" ? "SeparationReport" : "VacationReport"
  }_${new Date().toISOString().slice(0, 10)}.xls`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
}


export async function TransationReport(params: ReportParams) {
  const html = await openReportInTab(
    "/api/finance/transactions/reports/wms-TransactionProductReport/html",
    params
  );
  return html;
}


export async function TransationReportwithoutTransafer(params: ReportParams) {
  const html = await openReportInTab(
    "/api/finance/transactions/reports/wms-TransactionProductWithoutTransfersReport/html",
    params
  );
  return html;
}

export async function exportTransactionProductExcel(params: ReportParams): Promise<void> {
  const response = await api.post(
    `/api/finance/transactions/reports/wms-exportTransactionProductExcel/excel`,
    params,
    { responseType: "blob" }
  );
  const blob = new Blob([response.data], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "TransactionProduct.xlsx";
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
}


export async function exportTransactionWithoutTransfersExcel(params: ReportParams): Promise<void> {
  const response = await api.post(
    `/api/finance/transactions/reports/wms-exportTransactionWithoutTransfersExcel/excel`,
    params,
    { responseType: "blob" }
  );
  const blob = new Blob([response.data], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "TransactionWithoutTransfers.xlsx";
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
}

//----------PL(Profit/Loss) analysis summary Report----------------

export async function getPLSummaryReportHtml(params: ReportParams): Promise<string> {
  const response = await api.post(
    `/api/finance/transactions/reports/getPLSummaryReport/html`,      
    params,
    { responseType: "text" }
  );
  return response.data as string;
}

export async function getPLSummaryReportExcel(params: ReportParams): Promise<void> {
  const response = await api.post(
    `/api/finance/transactions/reports/getPLSummaryReport/excel`,
    params,
    { responseType: "blob" }
  );
  const blob = new Blob([response.data], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "PL_Summary_Report.xlsx";
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
}

// ---------DN Summary Report----------------


export async function getDnSummaryReportHtml(params: ReportParams): Promise<string> {
  const response = await api.post(
    `/api/finance/transactions/reports/getDnSummaryReport/html`,
    params,
    { responseType: "text" }
  );
  return response.data as string;
}

export async function getDnSummaryReportExcelDownload(params: ReportParams): Promise<void> {
  const response = await api.post(
    `/api/finance/transactions/reports/getDnSummaryReport/excel`,
    params,
    { responseType: "blob" }
  );
  const blob = new Blob([response.data], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "DN_Summary.xlsx";
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
}


// export async function exportTransactionProductExcel(params: ReportParams): Promise<void> {
//     const response = await api.post(
//         `/api/finance/transactions/reports/wms-exportTransactionProductExcel/excel`,
//         params,
//         { responseType: "blob" }
//     );
//     const blob = new Blob([response.data], {
//         type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
//     });
//     const url = window.URL.createObjectURL(blob);
//     const link = document.createElement("a");
//     link.href = url;
//     link.download = "DN_Summary.xlsx";
//     document.body.appendChild(link);
//     link.click();
//     link.remove();
//     window.URL.revokeObjectURL(url);
// }


// export const openInvdatewiseDetailReport = async (params: any): Promise<void> => {
//     const response = await fetch("/api/finance/transactions/reports/InvdatewiseDetail/html", {
//         method: "POST",
//         headers: { "Content-Type": "application/json" },
//         body: JSON.stringify(params),
//     });
//     if (!response.ok) throw new Error(`Report failed: ${response.statusText}`);
//     const html = await response.text();
//     const win = window.open("", "_blank");
//     if (win) { win.document.write(html); win.document.close(); }
// };



export async function downloadDocumentReportExcel(docType: TransactionType | string, docNo: string) {
  if (!docNo) return;
  const response = await api.get(`/api/finance/transactions/report/${encodeURIComponent(docType)}/${encodeURIComponent(docNo)}/excel`, {
    responseType: "blob",
  });
  const blob = new Blob([response.data], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${docType}_${docNo}_report.xlsx`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
}


// -----TMS Reports Routs-------------------------


export async function getFuelUsageReportHtml(params: Omit<ReportParams, "parameter">): Promise<string> {
  const response = await api.post(
    `/api/finance/transactions/reports/getFuelUsageReport/html`,
    params,
    { responseType: "text" }
  );
  return response.data as string;
}

export async function getFuelUsageReportExcel(params: Omit<ReportParams, "parameter">): Promise<void> {
  const response = await api.post(
    `/api/finance/transactions/reports/getFuelUsageReport/excel`,
    params,
    { responseType: "blob" }
  );
  const blob = new Blob([response.data], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "Fuel_Usage_Report.xlsx";
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
}



export async function getInsuranceReportHtml(params: Record<string, string>): Promise<string> {
  const res = await api.post(`/api/finance/transactions/reports/getInsuranceReport/html`, params, { responseType: "text" });
  return res.data as string;
}

export async function getInsuranceReportExcel(params: Record<string, string>): Promise<void> {
  const res = await api.post(`/api/finance/transactions/reports/getInsuranceReport/excel`, params, { responseType: "blob" });
  const url = URL.createObjectURL(res.data as Blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "Insurance_Report.xlsx";
  link.click();
  URL.revokeObjectURL(url);
}