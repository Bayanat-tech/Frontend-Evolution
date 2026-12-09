import { TEmployeeDetailsUpdatePayload } from "../pages/hr/Employee Details/EmployeeDetails.types";
import { TEmployeeHr } from "../pages/hr/Employee Master/employee-hr.types";
import { IHrEmployee, IValidateLeaveResponse } from "../pages/hr/leave/leave-approval-types";
import { TManReqHr } from "../pages/hr/ManReqMasterPage";
import { api } from "./client";
import { LookupRow } from "./lookups";

const HR_API_PREFIX = "/api/hr";
const EMS_API_PREFIX = "/api/ems";

type ApiResponse<T> = {
  success: boolean;
  data?: T;
  message?: string;
};

export type HrMasterResponse = {
  tableData: Record<string, unknown>[];
  count: number;
};

type LeaveValidationResult = {
  success?: boolean;
  isValid: boolean;
  availableBalance: number | null;
  message: string;
};
export interface ILeaveDaysParams {
  leaveStartDate: string;
  leaveEndDate: string;
  leaveType?: string;
  company_code: string;
  employee_code: string;
  half_day?: string;
}

export async function getHrMaster(master: string, options: Record<string, unknown> = {}) {
  const response = await withHrFallback((prefix) => api.get<ApiResponse<HrMasterResponse>>(`${prefix}/${master}`, { params: options }));
  if (!response.data.success) throw new Error(response.data.message || `Unable to load ${master}`);
  return response.data.data || { tableData: [], count: 0 };
}

export async function saveHrGm(
  endpoint: string,
  payload: Record<string, unknown>,
  method: "post" | "put" = "post",
  options: { omitUser?: boolean } = {},
) {
  let requestPayload = payload;
  if (options.omitUser) {
    requestPayload = { ...payload };
    delete requestPayload.user_id;
    delete requestPayload.user_dt;
    delete requestPayload.loginid;
    delete requestPayload._edit_key;
  }

  const response = await withHrFallback((prefix) => api[method]<ApiResponse<unknown>>(`${prefix}/gm/${endpoint}`, requestPayload));
  if (!response.data.success) throw new Error(response.data.message || `Unable to save ${endpoint}`);
  return response.data;
}

export async function deleteHrMaster(master: string, ids: unknown[]) {
  const response = await withHrFallback((prefix) => api.post<ApiResponse<unknown>>(`${prefix}/${master}`, { ids }));
  if (!response.data.success) throw new Error(response.data.message || `Unable to delete ${master}`);
  return response.data;
}

export async function deleteHrGm(endpoint: string, ids: unknown[]) {
  const response = await withHrFallback((prefix) => api.post<ApiResponse<unknown>>(`${prefix}/gm/${endpoint}/delete`, ids));
  if (!response.data.success) throw new Error(response.data.message || `Unable to delete ${endpoint}`);
  return response.data;
}


export async function getHrReportHtml(
  endpoint: string,
  params: Record<string, unknown>,
): Promise<string> {
  const cleanParams = Object.fromEntries(
    Object.entries(params).filter(([, v]) => v !== undefined && v !== null),
  );
  // "/hr/reports/contract" -> "/api/hr/reports/contract"
  const url = endpoint.startsWith("/api") ? endpoint : `/api${endpoint}`;

  const response = await api.get<string>(url, {
    params: cleanParams,
    responseType: "text",
    transformResponse: (d) => d,
  });
  if (!response.data) throw new Error("Unable to fetch report");
  return response.data;
}

export type HrLeaveFlowResponse = {
  tableData: LookupRow[];
  count: number;
  workflowLoginId?: string;
};

export type HrEmployee = {
  EMPLOYEE_ID?: string;
  EMPLOYEE_CODE?: string;
  ALTERNATE_ID?: string;
  RPT_NAME?: string;
  EMPLOYEE_NAME?: string;
  SUPERVISOR_EMPID?: string;
  DEPT_HEAD_EMPID?: string;
  MANGR_EMPID?: string;
  IMMEDIATE_SUPERVISOR?: string;
  DEPT_HEAD?: string;
  HOD?: string;
  [key: string]: unknown;
};

export type HrLeaveEntitlement = {
  LEAVE_TYPE?: string;
  LEAVE_DESC?: string;
  LEAVE_TYPE_DESC?: string;
  [key: string]: unknown;
};

export async function getHrLeaveCancel(loginid: string, page = 1, limit = 100) {
  const response = await withHrFallback((prefix) => api.get<ApiResponse<HrLeaveFlowResponse>>(`${prefix}/Pg_leave_flow_cancel`, {
    params: { code: loginid, page, limit },
  }));
  if (!response.data.success) throw new Error(response.data.message || "Unable to load leave cancel requests");
  return response.data.data || { tableData: [], count: 0 };
}

export async function getHrLeaveFlow(master: string, loginid: string, page = 1, limit = 1000, tenantName?: string) {
  const buckets: Record<string, string> = { Pg_Leave_flow: 'pending', Pg_leave_flow_InProgress: 'inProgress', Pg_leave_flow_close: 'closed', Pg_leave_flow_cancel: 'cancelled', Pg_leave_flow_Rejected: 'rejected', Pg_leave_flow_SentBack: 'sentBack' };
  const endpoint = tenantName === 'ALMS' && buckets[master] ? `/workflow/leave/${buckets[master]}` : `/${master}`;
  const response = await withHrFallback((prefix) => api.get<ApiResponse<HrLeaveFlowResponse>>(`${prefix}${endpoint}`, {
    params: { code: loginid, page, limit },
  }));
  if (!response.data.success) throw new Error(response.data.message || `Unable to load ${master}`);
  return response.data.data || { tableData: [], count: 0 };
}

export async function getHrWorkflowIdentity(): Promise<string> {
  const response = await withHrFallback(prefix => api.get<ApiResponse<{ workflowLoginId: string }>>(`${prefix}/workflow/identity`));
  if (!response.data.data?.workflowLoginId) throw new Error('Your HR workflow identity could not be verified.');
  return response.data.data.workflowLoginId;
}
export async function getHrWorkflowRequest(request: string): Promise<Record<string, any>> {
  const response = await withHrFallback(prefix => api.get<ApiResponse<Record<string, any>>>(`${prefix}/workflow/leave/request/${encodeURIComponent(request)}`));
  if (!response.data.success || !response.data.data) throw new Error(response.data.message || 'Leave request could not be verified.');
  return response.data.data;
}
export async function saveHrWorkflowAction(row: Record<string, any>, action: string, reason: string, recipient: string, changes?: Record<string, unknown>) {
  const response = await withHrFallback(prefix => api.post<ApiResponse<unknown> & { request_number?: unknown }>(`${prefix}/workflow/leave/${encodeURIComponent(String(row.REQUEST_NUMBER))}/action`, {
    action, reason, recipient, changes, version: row.WORKFLOW_VERSION,
  }));
  if (!response.data.success) throw new Error(response.data.message || 'Leave action could not be saved.');
  return response.data;
}

export async function getHrEmployees(supervisor_empid?: string) {
  const response = await withHrFallback((prefix) => api.get<ApiResponse<HrEmployee[]> | HrEmployee[]>(`${prefix}/gm/employees`, {
    params: supervisor_empid ? { supervisor_empid: supervisor_empid } : undefined,
  }));
  return normalizeApiRows<HrEmployee>(response.data, "Unable to load employees");
}

export async function getEmployees(loginId?: string): Promise<IHrEmployee[]> {

  const config = loginId ? { params: { loginid: loginId } } : {};
  const response = await api.get('/api/hr/gm/employees', config);
  console.log('Full API response:', response);

  if (response.data && Array.isArray(response.data?.data)) {
    return response.data;
  }

  if (Array.isArray(response.data)) {
    return response.data;
  }

  console.warn('Unexpected response structure:', response.data);
  return [];

}

export async function getHrLeaveEntitlement(employeeId: string) {
  const response = await withHrFallback((prefix) => api.get<ApiResponse<HrLeaveEntitlement[]> | HrLeaveEntitlement[]>(`${prefix}/gm/leaveentitle/${employeeId}`));
  return normalizeApiRows<HrLeaveEntitlement>(response.data, "Unable to load leave entitlement");
}

export type ValidateLeavePayload = {
  companyCode: string;
  employeeId: string;
  leaveStartDate: string;
  leaveEndDate: string;
  leaveType: string;
  leaveDays: number;
};

// export async function validateHrLeave(payload: ValidateLeavePayload, tenantName?: string) {
//   if (tenantName === "ALMS" || tenantName === "WMSTST" || tenantName === 'WMSDEV' || tenantName === 'WMSDEV Development') {
//     const response = await withHrFallback((prefix) => api.get<LeaveValidationResult>(`${prefix}/gm/validateleave`, {
//       params: payload,
//     }));
//     return response.data;
//   } else {
//     const response = await withHrFallback((prefix) => api.get<LeaveValidationResult>(`${prefix}/gm/mhvalidateleave`, {
//       params: payload,
//     }));
//     return response.data;
//   }
// }
import type { AxiosError } from "axios";

export interface IValidateLeaveParams {
  companyCode: string;
  employeeId: string;
  leaveStartDate: string;
  leaveEndDate: string;
  leaveType: string;
  leaveDays: number;
}

export interface IValidateLeaveResult {
  validationResult: any;
  success: boolean;
  isValid: boolean;
  message?: string;
  validationErrors?: string[];
  availableBalance?: number;
  requiredBalance?: number;
  overlappingLeaves?: Array<{
    leaveDocNo: string;
    leaveType: string;
    startDate: string;
    endDate: string;
  }>;
}

export async function validateHrLeave(
  params: IValidateLeaveParams,
  _tenantName?: string
): Promise<IValidateLeaveResult> {
  // Extract leaveDays from params before try-catch
  const { companyCode, employeeId, leaveStartDate, leaveEndDate, leaveType, leaveDays } = params;
  const requestedDays = leaveDays; // Store in local variable

  try {
    // Format dates to dd-mm-yyyy format
    const formatDate = (dateInput: string | Date): string => {
      try {
        // Return as is if already in correct format
        if (typeof dateInput === "string" && /^\d{2}-\d{2}-\d{4}$/.test(dateInput)) {
          return dateInput;
        }

        // Convert from YYYY-MM-DD to DD-MM-YYYY
        if (typeof dateInput === "string" && /^\d{4}-\d{2}-\d{2}$/.test(dateInput)) {
          const [year, month, day] = dateInput.split("-");
          return `${day}-${month}-${year}`;
        }

        // Handle Date objects and other formats
        const date = new Date(dateInput);
        if (isNaN(date.getTime())) {
          throw new Error(`Invalid date: ${dateInput}`);
        }

        const day = date.getDate().toString().padStart(2, "0");
        const month = (date.getMonth() + 1).toString().padStart(2, "0");
        const year = date.getFullYear();

        return `${day}-${month}-${year}`;
      } catch (error) {
        console.error("Date formatting error:", error);
        throw new Error(`Failed to format date: ${dateInput}`);
      }
    };

    // Build query parameters
    const queryParams = {
      companyCode,
      employeeId,
      leaveStartDate: formatDate(leaveStartDate),
      leaveEndDate: formatDate(leaveEndDate),
      leaveType,
      leaveDays: requestedDays.toString(),
    };

    console.log("Validate leave request:", { queryParams, leaveType });

    const response = await withHrFallback((prefix) =>
      api.get(`${prefix}/gm/validateleave`, {
        params: queryParams,
        timeout: 30000,
      })
    );

    console.log("Validate leave response for", leaveType, ":", response.data);

    // Parse the response based on different formats
    return parseValidationResponse(response.data, leaveType, requestedDays);
  } catch (error: unknown) {
    console.error("Error validating leave:", error);
    return handleValidationError(error, requestedDays);
  }
}

function parseValidationResponse(responseData: any, leaveType: string, requestedDays: number): IValidateLeaveResult {
  // Handle string format response (e.g., "S$$$24.06")
  if (responseData?.validationResult && typeof responseData.validationResult === "string") {
    return parseStringFormatResponse(responseData.validationResult, leaveType, requestedDays);
  }

  // Handle direct string response
  if (typeof responseData === "string") {
    return parseStringFormatResponse(responseData, leaveType, requestedDays);
  }

  // Handle structured object response
  if (responseData && typeof responseData === "object") {
    return parseStructuredResponse(responseData, leaveType, requestedDays);
  }

  // Handle boolean response
  if (typeof responseData === "boolean") {
    return {
      success: true,
      isValid: responseData,
      message: responseData ? "Leave validation passed" : "Leave validation failed",
      availableBalance: responseData ? requestedDays : 0,
      validationErrors: responseData ? [] : ["Validation failed"],
      requiredBalance: requestedDays,
      overlappingLeaves: [],
      validationResult: responseData,
    };
  }

  console.warn("Unexpected response format:", responseData);
  return {
    success: false,
    isValid: false,
    message: "Unexpected response format from server",
    availableBalance: 0,
    validationErrors: ["Cannot parse validation response"],
    requiredBalance: requestedDays,
    overlappingLeaves: [],
    validationResult: responseData,
  };
}

function parseStringFormatResponse(responseString: string, leaveType: string, requestedDays: number): IValidateLeaveResult {
  // Handle formats like: "S$$$24.06", "E$$$0", "SUCCESS", "FAILED"
  const isValid = responseString.startsWith("S") || responseString.includes("SUCCESS");

  // Extract balance from format: "S$$$24.06" or similar
  const balanceMatch = responseString.match(/\d+\.?\d*/);
  const availableBalance = balanceMatch ? parseFloat(balanceMatch[0]) : 0;

  return {
    success: true,
    isValid,
    message: isValid
      ? `Available ${leaveType} balance: ${availableBalance} days`
      : `Insufficient ${leaveType} balance: ${availableBalance} days`,
    availableBalance,
    validationErrors: isValid ? [] : ["Insufficient leave balance"],
    requiredBalance: requestedDays,
    overlappingLeaves: [],
    validationResult: responseString,
  };
}

function parseStructuredResponse(responseObj: any, leaveType: string, requestedDays: number): IValidateLeaveResult {
  // Extract data from nested structure or direct properties
  const data = responseObj.data || responseObj;

  const availableBalance = data.availableBalance ?? data.balance ?? data.leaveBalance ?? data.remainingBalance ?? 0;

  const isValid = data.isValid ?? responseObj.isValid ?? responseObj.success ?? availableBalance >= requestedDays;

  const message =
    data.message ??
    responseObj.message ??
    (isValid
      ? `Available ${leaveType} balance: ${availableBalance} days`
      : `Insufficient ${leaveType} balance: ${availableBalance} days`);

  const validationErrors = data.validationErrors ?? responseObj.validationErrors ?? (isValid ? [] : ["Validation failed"]);

  const overlappingLeaves = data.overlappingLeaves ?? responseObj.overlappingLeaves ?? [];

  return {
    success: true,
    isValid,
    message,
    availableBalance,
    validationErrors: Array.isArray(validationErrors) ? validationErrors : [validationErrors],
    requiredBalance: data.requiredBalance ?? requestedDays,
    overlappingLeaves: Array.isArray(overlappingLeaves) ? overlappingLeaves : [],
    validationResult: responseObj,
  };
}

function handleValidationError(error: unknown, requestedDays: number): IValidateLeaveResult {
  const axiosError = error as AxiosError;

  if (axiosError.response) {
    // Server responded with error status
    const status = axiosError.response.status;
    const errorData = axiosError.response.data as any;

    const errorMessage = errorData?.message || errorData?.error || errorData?.details || `Server error: ${status}`;

    return {
      success: false,
      isValid: false,
      message: errorMessage,
      availableBalance: 0,
      validationErrors: [errorMessage],
      requiredBalance: requestedDays,
      overlappingLeaves: [],
      validationResult: null,
    };
  }

  if (axiosError.request) {
    // No response received
    return {
      success: false,
      isValid: false,
      message: "No response received from validation server",
      availableBalance: 0,
      validationErrors: ["Network connection error"],
      requiredBalance: requestedDays,
      overlappingLeaves: [],
      validationResult: null,
    };
  }

  // Other errors
  return {
    success: false,
    isValid: false,
    message: axiosError.message || "Failed to validate leave request",
    availableBalance: 0,
    validationErrors: ["Validation service unavailable"],
    requiredBalance: requestedDays,
    overlappingLeaves: [],
    validationResult: null,
  };
}

export async function saveHrLeaveApproval(payload: Record<string, unknown>, tenantName?: string) {
  if (tenantName === "ALMS" || tenantName === "WMSTST") {
    console.log('hit ALMS savehrleaveapproval route', payload);
    const response = await withHrFallback((prefix) => api.put<ApiResponse<unknown> & { request_number?: unknown }>(`${prefix}/gm/upsertLeaveApprovalHandler`, payload));
    if (!response.data.success) throw new Error(response.data.message || "Unable to save leave request");
    return response.data;
  } else {
    console.log('hit mhdl savehrleaveapproval route', payload);
    const response = await withHrFallback((prefix) => api.put<ApiResponse<unknown> & { request_number?: unknown }>(`${prefix}/gm/mhupsertLeaveApprovalHandler`, payload));
    if (!response.data.success) throw new Error(response.data.message || "Unable to save leave request");
    return response.data;
  }
}

export async function getleavedaycount(payload: Record<string, unknown>, tenantName?: string) {
  if (tenantName === 'ALMS') {
    console.log('hit Alms getleavedayscount', payload, tenantName)
    const response = await withHrFallback((prefix) => api.get<ILeaveDaysParams>(`${prefix}/gm/leavedayscount`, { params: payload, }))
    return response.data;
  } else {
    console.log('hit Alms getleavedayscount', payload, tenantName)
    const response = await withHrFallback((prefix) => api.get<ILeaveDaysParams>(`${prefix}/gm/msleavedayscount`, { params: payload, }))
    return response.data;
  }
}

export async function getRequestFlowUsers(payload: Record<string, unknown>, tenantName?: string) {
  if (tenantName === 'ALMS' && payload.doc_id) {
    const response = await withHrFallback(prefix => api.get(`${prefix}/workflow/leave/${encodeURIComponent(String(payload.doc_id))}/targets`));
    return response.data;
  }
  if (tenantName === 'ALMS') {
    console.log('hit Alms getRequestFlowUsers', payload, tenantName)
    const response = await withHrFallback((prefix) => api.get(`${prefix}/gm/getRequestFlowUsers`, { params: payload, }))
    return response.data;
  } else {
    console.log('hit Alms mhgetRequestFlowUsers', payload, tenantName)
    const response = await withHrFallback((prefix) => api.get(`${prefix}/gm/mhgetRequestFlowUsers`, { params: payload, }))
    return response.data;
  }
}

export async function getPayslipreport(params: { loginid: string | undefined, employeeId: string; month: string; year: string; embed?: boolean }) {
  const response = await withHrFallback((prefix) =>
    api.get<string>(`${prefix}/gm/reports/payslip`, {
      params: {
        logind: params.loginid,
        employeeId: params.employeeId,
        month: Number(params.month),
        year: params.year,
        embed: params.embed ? 1 : undefined,
      },
      responseType: "text",
      transformResponse: (d) => d,
    })
  );
  if (!response.data) throw new Error("Unable to fetch payslip report");
  return response.data;
}


export async function uploadHrEmployeeAttachment(requestNumber: string, file: File) {
  const formData = new FormData();
  formData.append("file", file);
  formData.append("request_number", requestNumber);
  formData.append("type", "Employees");
  const response = await api.post<ApiResponse<string>>("/api/files/uploadEmployeeAttachment", formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  if (!response.data.success) throw new Error(response.data.message || `Unable to upload ${file.name}`);
  return response.data.data || "";
}

export async function saveHrLeaveFiles(requestNumber: string, files: Record<string, unknown>[]) {
  const response = await withHrFallback((prefix) => api.post<ApiResponse<unknown>>(`${prefix}/gm/saveFile`, {
    request_number: requestNumber,
    files,
  }));
  if (!response.data.success) throw new Error(response.data.message || "Unable to save leave attachments");
  return response.data;
}

export type HrAttachmentFile = {
  company_code?: string;
  companyCode?: string;
  request_number?: string;
  requestNumber?: string;
  sr_no?: number;
  srNo?: number;
  file_name?: string;
  fileName?: string;
  org_file_name?: string;
  orgFileName?: string;
  aws_file_locn?: string;
  awsFileLocn?: string;
  flow_level?: number;
  flowLevel?: number;
  modules?: string;
  updated_by?: string;
  updatedBy?: string;
  created_by?: string;
  createdBy?: string;
  extensions?: string;
  user_file_name?: string;
  userFileName?: string;
  type?: string;
};

export async function getHrEmployeeFiles(requestNumber: string) {
  if (!requestNumber) return [];
  const response = await api.get<ApiResponse<HrAttachmentFile[]>>(`/api/files/employees/${encodeURIComponent(requestNumber)}`, {
    params: { modules: "hr" },
  });
  if (!response.data.success) throw new Error(response.data.message || "Unable to load leave attachments");
  return (response.data.data || []).map(normalizeHrAttachment);
}

export async function renameHrEmployeeFile(requestNumber: string, awsFileLocn: string, userFileName: string) {
  const response = await api.put<ApiResponse<unknown>>("/api/files/editEmployeeFile", {
    request_number: requestNumber,
    aws_file_locn: awsFileLocn,
    user_file_name: userFileName,
  });
  if (!response.data.success) throw new Error(response.data.message || "Unable to rename leave attachment");
  return response.data;
}

export async function deleteHrEmployeeFile(requestNumber: string, srNo: number, awsFileLocn?: string) {
  const query = awsFileLocn ? `?aws_file_locn=${encodeURIComponent(awsFileLocn)}` : "";
  const response = await api.delete<ApiResponse<unknown>>(`/api/files/deleteEmployeeFiles/${encodeURIComponent(requestNumber)}/${encodeURIComponent(String(srNo))}${query}`);
  if (!response.data.success) throw new Error(response.data.message || "Unable to delete leave attachment");
  return response.data;
}

export async function executeHrRawSql<T = Record<string, unknown>>(rawSql: string) {
  const response = await withHrFallback((prefix) => api.post<ApiResponse<T[]> | { data?: T[]; success?: boolean; error?: string }>(`${prefix}/gm/executeRawSql`, {
    raw_sql: rawSql,
  }));
  const payload = response.data;
  if (payload.success === false) throw new Error(("error" in payload && payload.error) || "Unable to execute HR query");
  return normalizeApiRows<T>(payload, "Unable to execute HR query");
}


export async function executeRawSql(rawSql: string): Promise<any[] | null> {
  try {
    if (!rawSql) {
      console.warn('Missing raw SQL input.');
      return null;
    }

    console.log('Executing raw SQL:', rawSql);

    const response = await api.post('api/HR/gm/executeRawSql', { raw_sql: rawSql });

    if (response.data?.success && response.data?.data) {
      console.log('Raw SQL execution result:', response.data.data);
      return response.data.data;
    } else {
      console.error('SQL execution failed:', response.data?.error);
      return null;
    }
  } catch (error: unknown) {
    console.error('Error in executeRawSql:', (error as { message: string }).message);
    return null;
  }
};

export async function getHrLeaveHistory(params: {
  employeeId: string;
  leaveType?: string;
  leaveStartDateFrom?: string;
  leaveEndDateTo?: string;
}) {
  const response = await withHrFallback((prefix) => api.get<ApiResponse<Record<string, unknown>[]> | Record<string, unknown>[]>(`${prefix}/gm/leavehistory`, {
    params,
  }));
  return normalizeApiRows<Record<string, unknown>>(response.data, "Unable to load leave history");
}

async function withHrFallback<T>(request: (prefix: string) => Promise<T>) {
  try {
    return await request(HR_API_PREFIX);
  } catch (error) {
    if (isNotFound(error)) return request(EMS_API_PREFIX);
    throw error;
  }
}

function isNotFound(error: unknown) {
  return Boolean(error && typeof error === "object" && "response" in error && (error as { response?: { status?: number } }).response?.status === 404);
}

function normalizeApiRows<T>(payload: unknown, fallbackMessage: string): T[] {
  if (Array.isArray(payload)) return payload as T[];
  if (!payload || typeof payload !== "object") return [];

  const record = payload as Record<string, unknown>;
  if (record.success === false) throw new Error(String(record.message || record.error || fallbackMessage));

  const data = record.data;
  if (Array.isArray(data)) return data as T[];
  if (data && typeof data === "object") {
    const nested = data as Record<string, unknown>;
    if (Array.isArray(nested.data)) return nested.data as T[];
    if (Array.isArray(nested.rows)) return nested.rows as T[];
    if (Array.isArray(nested.tableData)) return nested.tableData as T[];
  }

  if (Array.isArray(record.rows)) return record.rows as T[];
  if (Array.isArray(record.tableData)) return record.tableData as T[];
  return [];
}

function normalizeHrAttachment(file: HrAttachmentFile) {
  return {
    company_code: text(file.company_code ?? file.companyCode),
    request_number: text(file.request_number ?? file.requestNumber),
    sr_no: numberValue(file.sr_no ?? file.srNo) ?? 0,
    file_name: text(file.file_name ?? file.fileName),
    org_file_name: text(file.org_file_name ?? file.orgFileName),
    aws_file_locn: text(file.aws_file_locn ?? file.awsFileLocn),
    flow_level: numberValue(file.flow_level ?? file.flowLevel) ?? 0,
    modules: text(file.modules),
    updated_by: text(file.updated_by ?? file.updatedBy),
    created_by: text(file.created_by ?? file.createdBy),
    extensions: text(file.extensions),
    user_file_name: text(file.user_file_name ?? file.userFileName ?? file.org_file_name ?? file.orgFileName),
    type: text(file.type),
  };
}

function text(value: unknown) {
  return value === null || value === undefined ? "" : String(value);
}

function numberValue(value: unknown) {
  const next = Number(value);
  return Number.isFinite(next) ? next : undefined;
}

export async function saveHrPayComponent(payload: { header: Record<string, unknown>; details: Record<string, unknown>[] }) {
  const response = await api.post<ApiResponse<unknown>>("/api/finance/insUpdHrPayComponent", payload);
  if (!response.data.success) throw new Error(response.data.message || "Unable to save pay unit");
  return response.data;
}

export async function saveHrPayCompDepend(payload: { header: Record<string, unknown>[]; details: Record<string, unknown>[] }) {
  const response = await api.post<ApiResponse<unknown>>("/api/finance/insUpdHrPayCompDepend", payload);
  if (!response.data.success) throw new Error(response.data.message || "Unable to save pay units dependant");
  return response.data;
};

export async function insUpdHrEmployee(employee: TEmployeeHr): Promise<boolean> {
  try {
    const response = await api.post('/api/finance/insUpdHrEmployee', { employee });
    return response.data?.success === true;
  } catch (err) {
    console.error('Failed to save employee:', err);
    return false;
  }
};

export async function insUpdHrManReq(form: TManReqHr): Promise<boolean> {
  try {
    const response = await api.post('/api/finance/man-req', { requisition: form });
    return response.data?.success === true;
  } catch (err) {
    console.error('Failed to manpower requisition form', err);
    return false;
  }
};

export async function UpdHrEmployee(employee: TEmployeeDetailsUpdatePayload): Promise<boolean> {
  try {
    const response = await api.post('/api/finance/UpdHrEmployeeDetail', { employee });
    return response.data?.success === true;
  } catch (err) {
    console.error('Failed to save employee:', err);
    return false;
  }
};

export async function uploadFile(file: Blob | File, filename?: string) {
  const chatFileUpload = new FormData();
  chatFileUpload.append(`file`, file);
  const response = await api.post<ApiResponse<unknown>>('api/files/upload', chatFileUpload, { headers: { 'Content-Type': 'multipart/form-data' } })
  if (!response.data.success) throw new Error(response.data.message || "Unable to save Image");
  return response.data;
};

export type TAccrualAcctSetupPayload = {
  company_code: string;
  div_code: string;
  dept_code: string;
  section_code: string;
  pay_comp_id: string;
  ac_code_db?: string | null;
  ac_code_cr?: string | null;
  exp_type_code?: string | null;
  exp_subtype_code?: string | null;
  pay_comp_type?: string | null;
  pay_comp_earn_ded?: string | null;
  sepn_flag?: "Y" | "N";
  remarks?: string | null;
  user_id?: string | null;
  user_dt?: string | null;
};

export interface TGenerateAbsentMemoPayload {
  company_code?: string;
  user_id?: string;
  doc_type?: string;
  record_date?: string;
}


export async function upsertAccrualAcctSetupApi(paycompAc: TAccrualAcctSetupPayload) {
  const response = await api.post<ApiResponse<unknown>>("/api/hr/insUpdAccrualAcctSetup", {
    paycomp_ac: paycompAc,
  });
  if (!response.data.success) throw new Error(response.data.message || "Unable to save accrual account setup");
  return response.data;
}

// api/absentProcess.ts
export async function generateAbsentMemoDaily(params: TGenerateAbsentMemoPayload) {
  const response = await api.post<ApiResponse<unknown>>("/api/hr/absentmemo", params);
  if (!response.data.success) throw new Error(response.data.message || "Failed to generate Absent Memo documents");
  return response.data;
}


export async function saveAbsentMemo(params: {
  company_code?: string;
  user_id?: string;
  header: Record<string, unknown>;
  details: Record<string, unknown>[];
}) {
  const response = await api.post<ApiResponse<unknown> & { doc_no?: number }>("/api/hr/insUpdAbsentMemo", params);
  if (!response.data.success) throw new Error(response.data.message || "Unable to save document");
  return response.data;
}


export async function saveLeaveEntitlement(params: {
  company_code?: string;
  user_id?: string;
  header: Record<string, unknown>;
}) {
  const response = await api.post<ApiResponse<unknown> & { employee_id?: string }>(
    "/api/hr/insUpdLeaveEntitlement",
    params
  );

  if (!response.data.success) {
    throw new Error(response.data.message || "Unable to save leave entitlement");
  }

  return response.data;
}

