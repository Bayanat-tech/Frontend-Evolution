import { api } from "./client";

type ApiResponse<T> = {
  success?: boolean;
  data?: T;
  message?: string;
  error?: string;
  details?: string;
  totalCount?: number;
};

export type VendorRow = Record<string, unknown>;

export type WaybillBillingSettings = {
  non_standard_base: "PER_WAYBILL" | "ONCE_PER_TRUCK_DAY" | null;
  rate_city: "FARTHEST_WELL" | "HIGHEST_NON_STANDARD_RATE" | null;
  non_standard_kms: "PAIR_ONLY" | "DIVERSION_PLUS_PAIR" | null;
  duqm_local_charge: number | null;
  duqm_frequency: "PER_WAYBILL" | "ONCE_PER_TRUCK_DAY" | null;
};
export type WaybillRevenueRow = {
  waybill_id: number; waybill_load_number: string; destination_name: string;
  scheduled_vehicle: string; pickup_date: string; vendor_name: string; rig_id: string;
  city: string | null; pickup_day: string | null; group_key: string; drop_count: number;
  trip_type: "STANDARD" | "NON_STANDARD" | "UNCLASSIFIED";
  base_revenue: number | null; kms_revenue: number | null; kms_chargeable: number | null;
  local_trip_revenue: number | null; total_revenue: number | null;
  status: "READY" | "NEEDS_REVIEW" | "VERIFIED" | "MANUAL_VERIFIED";
  source_hash: string; issues: string[]; calculation: string[];
  processed: boolean; stale: boolean;
  review_token?: string;
  reviewed_by?: string; reviewed_at?: string; review_note?: string;
};
export async function getWaybillBilling() {
  const { data } = await api.get<ApiResponse<{ settings: WaybillBillingSettings; rows: WaybillRevenueRow[] }>>("/api/vms/waybill-revenue");
  assertSuccess(data, "Unable to load revenue verification");
  if (!data.data) throw new Error("Revenue data was not returned.");
  return data.data;
}
export async function processWaybillBilling() {
  const { data } = await api.post<ApiResponse<{ count: number; updated: number }>>("/api/vms/waybill-revenue/process");
  assertSuccess(data, "Unable to process revenue");
  return data.data;
}
export async function saveWaybillBillingSettings(settings: WaybillBillingSettings) {
  const { data } = await api.put<ApiResponse<unknown>>("/api/vms/waybill-revenue/settings", settings);
  assertSuccess(data, "Unable to save billing settings");
}
export async function reviewWaybillRevenue(id: number, payload: Record<string, string>) {
  const { data } = await api.put<ApiResponse<unknown>>(`/api/vms/waybill-revenue/${id}/review`, payload);
  assertSuccess(data, "Unable to save revenue review");
}

export type WaybillMasterKind = "rates" | "wells" | "distances";
export type WaybillMasterRow = Record<string, string | number | null> & { id: number };

export async function getWaybillMaster(kind: WaybillMasterKind): Promise<WaybillMasterRow[]> {
  const { data } = await api.get<ApiResponse<Record<string, unknown>[]>>(`/api/vms/waybill-masters/${kind}`);
  assertSuccess(data, "Unable to load waybill master data");
  return (data.data || []).map((row) => Object.fromEntries(
    Object.entries(row).map(([key, value]) => [key.toLowerCase(), value]),
  ) as WaybillMasterRow);
}

export async function saveWaybillMaster(kind: WaybillMasterKind, payload: Record<string, string>, id?: number) {
  const url = `/api/vms/waybill-masters/${kind}`;
  const { data } = id
    ? await api.put<ApiResponse<unknown>>(`${url}/${id}`, payload)
    : await api.post<ApiResponse<unknown>>(url, payload);
  assertSuccess(data, "Unable to save waybill master data");
}

export async function deleteWaybillMaster(kind: WaybillMasterKind, id: number) {
  const { data } = await api.delete<ApiResponse<unknown>>(`/api/vms/waybill-masters/${kind}/${id}`);
  assertSuccess(data, "Unable to delete waybill master entry");
}

export async function importWaybillMaster(kind: WaybillMasterKind, rows: Record<string, string>[]) {
  const { data } = await api.post<ApiResponse<{ count: number }>>(`/api/vms/waybill-masters/${kind}/import`, { rows });
  assertSuccess(data, "Unable to import waybill master data");
  return data;
}

export type WaybillRequest = {
  id?: number;
  waybill_load_number: string;
  destination_name: string;
  scheduled_vehicle: string;
  pickup_date: string;
  vendor_name: string;
  rig_id: string;
  file_name?: string;
  status?: string;
  raw_text?: string;
  created_at?: string;
};

export type VendorRequestPayload = {
  COMPANY_CODE?: string;
  DOC_NO?: string;
  DOC_DATE?: string;
  AC_CODE?: string;
  AC_NAME?: string;
  AC_DESC?: string;
  DIV_CODE?: string;
  DIV_NAME?: string;
  DIVN_CODE?: string;
  REF_DOC_NO?: string;
  REF_DOC1?: string;
  REF_DOC2?: string;
  REF_DOC3?: string;
  INVOICE_NUMBER?: string;
  INVOICE_DATE?: string;
  REMARKS?: string;
  LAST_ACTION?: string;
  items?: VendorRow[];
  [key: string]: unknown;
};

function unwrapRows(payload: unknown): VendorRow[] {
  const data = (payload as { data?: unknown })?.data ?? payload;
  if (Array.isArray(data)) return data as VendorRow[];
  if (!data || typeof data !== "object") return [];
  const record = data as Record<string, unknown>;
  for (const key of ["tableData", "data", "Data", "rows", "Rows", "result", "Result"]) {
    if (Array.isArray(record[key])) return record[key] as VendorRow[];
  }
  return [];
}

function assertSuccess<T>(response: ApiResponse<T>, fallback: string) {
  if (response.success === false) {
    throw new Error(response.message || response.details || response.error || fallback);
  }
}

export async function getWaybillRequests() {
  const { data } = await api.get<ApiResponse<WaybillRequest[]>>("/api/vms/waybill-requests");
  assertSuccess(data, "Unable to load waybill requests");
  return (data.data || []).map((row) => {
    const normalized = { ...row } as WaybillRequest & Record<string, unknown>;
    Object.entries(row).forEach(([key, value]) => {
      normalized[key.toLowerCase()] = value;
    });
    return normalized;
  });
}

export async function saveWaybillRequest(payload: WaybillRequest) {
  const { data } = await api.post<ApiResponse<WaybillRequest>>("/api/vms/waybill-requests", payload);
  assertSuccess(data, "Unable to save waybill request");
  return data.data;
}

export async function updateWaybillRequest(id: number, payload: WaybillRequest) {
  const { data } = await api.put<ApiResponse<WaybillRequest>>(`/api/vms/waybill-requests/${id}`, payload);
  assertSuccess(data, "Unable to update waybill request");
  return data.data;
}

export async function deleteWaybillRequest(id: number) {
  const { data } = await api.delete<ApiResponse<unknown>>(`/api/vms/waybill-requests/${id}`);
  assertSuccess(data, "Unable to delete waybill request");
}

export type WaybillVendor = { loginid: string; username: string };

export async function getWaybillVendors(): Promise<WaybillVendor[]> {
  const { data } = await api.get<ApiResponse<Record<string, unknown>[]>>("/api/vms/waybill-vendors");
  assertSuccess(data, "Unable to load waybill vendors");
  return (data.data || []).map((row) => ({
    loginid: String(row.LOGINID ?? row.loginid ?? ""),
    username: String(row.USERNAME ?? row.username ?? ""),
  })).filter((item) => item.username);
}

export async function getVendorAccounts(search = "", companyCode?: string) {
  const { data } = await api.get<ApiResponse<VendorRow[]> | VendorRow[]>("/api/vendor/gm/accounts", {
    params: {
      ...(search ? { ac_code: search } : {}),
      ...(companyCode ? { company_code: companyCode } : {}),
    },
  });
  assertSuccess(data as ApiResponse<VendorRow[]>, "Unable to load vendor accounts");
  return unwrapRows(data);
}

export async function getVendorDivisions() {
  const { data } = await api.get<ApiResponse<VendorRow[]> | VendorRow[]>("/api/vendor/gm/divisions");
  assertSuccess(data as ApiResponse<VendorRow[]>, "Unable to load divisions");
  return unwrapRows(data);
}

export async function getPendingVendorLpo(params?: Record<string, string>) {
  const { data } = await api.get<ApiResponse<VendorRow[]> | VendorRow[]>("/api/vendor/gm/pending-lpo", { params });
  assertSuccess(data as ApiResponse<VendorRow[]>, "Unable to load pending ref documents");
  return unwrapRows(data);
}

export async function getPendingVendorLpoDetail(docNo: string, acCode?: string, companyCode?: string) {
  const { data } = await api.get<ApiResponse<VendorRow[]> | VendorRow[]>("/api/vendor/gm/pending-lpo-detail", {
    params: { doc_no: docNo, ac_code: acCode, company_code: companyCode },
  });
  assertSuccess(data as ApiResponse<VendorRow[]>, "Unable to load pending invoice details");
  return unwrapRows(data);
}

export async function getVendorRequest(docNo: string) {
  const { data } = await api.get<ApiResponse<VendorRequestPayload>>(`/api/vendor/gm/getVendorrequest/${encodeURIComponent(docNo)}`);
  assertSuccess(data, "Unable to load vendor request");
  return (data.data ?? data) as VendorRequestPayload;
}

export async function saveVendorRequest(payload: VendorRequestPayload) {
  const { data } = await api.post<ApiResponse<{ requestNumber?: string }> & { requestNumber?: string }>("/api/vendor/gm/postLpoRequestHandler", payload);
  assertSuccess(data, "Unable to save vendor request");
  return data;
}

export async function updateVendorLpoStatus(payload: {
  doc_no: string;
  company_code: string;
  flow_level: string | number;
  remarks: string;
  action: string;
  DOC_NO?: string;
  LAST_ACTION?: string;
  REMARKS?: string;
  COMPANY_CODE?: string;
  FLOW_LEVEL?: number | string;
}) {
  const normalizedPayload = {
    ...payload,
    flow_level: Number(payload.flow_level),
  };
  const { data } = await api.post<ApiResponse<unknown>>("/api/vendor/gm/updateLpoStatus", normalizedPayload);
  assertSuccess(data, "Unable to update vendor status");
  return data;
}

export async function createVendorRegistration(payload: VendorRow) {
  const { data } = await api.post<ApiResponse<unknown>>("/api/vendor/gm/createVendor", payload);
  assertSuccess(data, "Unable to save vendor");
  return data;
}

export async function executeVendorSql(rawSql: string) {
  const { data } = await api.post<ApiResponse<VendorRow[]> | VendorRow[]>("/api/vendor/gm/executeRawSql", { raw_sql: rawSql });
  assertSuccess(data as ApiResponse<VendorRow[]>, "Unable to load vendor data");
  return unwrapRows(data);
}

export async function executeVendorSqlBody(query_parameter: string, query_where: string, query_updatevalues = "") {
  const { data } = await api.post<ApiResponse<VendorRow[]> | VendorRow[]>("/api/vendor/gm/executeRawSqlbody", {
    query_parameter,
    query_where,
    query_updatevalues,
  });
  assertSuccess(data as ApiResponse<VendorRow[]>, "Unable to execute vendor update");
  return unwrapRows(data);
}

export async function saveVendorFiles(requestNumber: string, files: VendorRow[]) {
  const { data } = await api.post<ApiResponse<unknown>>("/api/vendor/gm/saveFile", { request_number: requestNumber, files });
  assertSuccess(data, "Unable to save vendor files");
  return data;
}

export async function uploadVendorAttachment(requestNumber: string, file: File) {
  const formData = new FormData();
  formData.append("file", file);
  formData.append("doc_no", requestNumber);
  formData.append("request_number", requestNumber);

  const { data } = await api.post<ApiResponse<string>>("/api/files/uploadVendorAttachment", formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  assertSuccess(data, "Unable to upload vendor attachment");
  return String(data.data || "");
}

export async function deleteVendorAttachment(requestNumber: string, srNo: number, attachmentSrNo?: number) {
  const url = attachmentSrNo !== undefined
    ? `/api/files/deleteVendorAttachment/${encodeURIComponent(requestNumber)}/${encodeURIComponent(String(srNo))}/${encodeURIComponent(String(attachmentSrNo))}`
    : `/api/files/deleteVendorAttachment/${encodeURIComponent(requestNumber)}/${encodeURIComponent(String(srNo))}`;
  const { data } = await api.delete<ApiResponse<unknown>>(url);
  assertSuccess(data, "Unable to delete vendor attachment");
  return data;
}

export async function getAllVendorFiles(requestNumber: string) {
  const { data } = await api.get<ApiResponse<VendorRow[]> | VendorRow[]>(`/api/files/getAllVendorFiles/${encodeURIComponent(requestNumber)}`);
  assertSuccess(data as ApiResponse<VendorRow[]>, "Unable to load vendor files");
  const payload = (data as ApiResponse<unknown>).data ?? data;
  if (payload && typeof payload === "object" && Array.isArray((payload as any).allFiles)) {
    return (payload as any).allFiles as VendorRow[];
  }
  return unwrapRows(data);
}

export async function getVendorOutstanding(acCode: string, companyCode?: string) {
  const { data } = await api.get<ApiResponse<VendorRow[]> | VendorRow[]>("/api/vendor/gm/party-outstanding", {
    params: { ac_code: acCode, company_code: companyCode },
  });
  assertSuccess(data as ApiResponse<VendorRow[]>, "Unable to load vendor outstanding");
  return unwrapRows(data);
}

export async function getVendorInvoiceStatus(acCode: string, fromDate?: string, toDate?: string, companyCode?: string) {
  const { data } = await api.get<ApiResponse<VendorRow[]> | VendorRow[]>("/api/vendor/gm/getInvoiceStatus", {
    params: { ac_code: acCode, company_code: companyCode, po_date_from: fromDate, po_date_to: toDate },
  });
  assertSuccess(data as ApiResponse<VendorRow[]>, "Unable to load invoice status");
  return unwrapRows(data);
}

export async function getVendorStatement(acCode: string, fromDate?: string, toDate?: string, companyCode?: string) {
  const { data } = await api.get<ApiResponse<VendorRow[]> | VendorRow[]>("/api/vendor/gm/party-account-statement", {
    params: { ac_code: acCode, company_code: companyCode, doc_date_from: fromDate, doc_date_to: toDate },
  });
  assertSuccess(data as ApiResponse<VendorRow[]>, "Unable to load vendor statement");
  return unwrapRows(data);
}

export async function getVendorClosedInvoices(loginid: string) {
  const { data } = await api.get<ApiResponse<VendorRow[]> | VendorRow[]>("/api/vendor/gm/tmp-ac-header-with-erp-doc", { params: { loginid } });
  assertSuccess(data as ApiResponse<VendorRow[]>, "Unable to load closed invoices");
  return unwrapRows(data);
}

export async function executeVendorInvoicePrint(companyCode: string, docNo: string, loginUser: string) {
  const { data } = await api.post<ApiResponse<unknown>>("/api/vendor/gm/executeVendorInvoicePrintHandler", {
    COMPANY_CODE: companyCode,
    DOC_NO: docNo,
    LOGIN_USER: loginUser,
  });
  assertSuccess(data, "Unable to execute vendor invoice print");
  return data;
}

export async function bulkVendorApproval(p: {
  company_code: string;
  loginid: string;
  docNos: string;
  action: "APPROVED" | "REJECTED";
}) {
  const { data } = await api.post<ApiResponse<unknown>>("/api/vendor/gm/bulkApprovalHandler", {
    company_code: p.company_code,
    loginid: p.loginid,
    doc_nos: p.docNos,
    action: p.action,
  });
  assertSuccess(data, "Unable to process bulk action");
  return data;
}
