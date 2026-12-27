// src/api/employeeDocuments.ts
import axios from "axios";

// Base URL comes from .env  ->  VITE_API_URL=http://localhost:3500
const baseURL = ((import.meta.env.VITE_API_URL as string | undefined) ?? "").replace(/\/+$/, "");

// Backend route: {VITE_API_URL}/api/hr/employee-document
const BASE = "/api/hr/employee-document";

// The HR routes are behind passport-jwt, so every call must carry the login token,
// which the app keeps in localStorage under "bayanat_service_token".
const TOKEN_KEY = "bayanat_service_token";

const getAuthToken = (): string | null => {
  const value = localStorage.getItem(TOKEN_KEY);
  return value ? value.replace(/^"|"$/g, "").replace(/^Bearer\s+/i, "") : null;
};

const api = axios.create({ baseURL });

api.interceptors.request.use((config) => {
  const token = getAuthToken();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

export type EmployeeDocument = {
  documentId: number;
  companyCode: string;
  employeeId: string;
  docType: string;
  docNo: string;
  docName: string;
  issueAuthority: string;
  issuePlace: string;
  issueCountry: string;
  issueDate: string; // yyyy-mm-dd or ""
  expiryDate: string; // yyyy-mm-dd or ""
  docStatus: string; // A | E | C | R
  isPrimary: boolean;
  reminderDays: number;
  fileName: string;
  filePath: string;
  fileType: string;
  fileSize: number;
  remarks: string;
};

export type EmployeeDocumentFields = {
  docType: string;
  docNo: string;
  docName: string;
  issuePlace: string;
  issueDate: string;
  expiryDate: string;
  docStatus: string;
  isPrimary: boolean;
  remarks: string;
};

// Oracle returns UPPER_CASE column names; accept either casing
const pick = (r: Record<string, unknown>, key: string): unknown => r[key] ?? r[key.toUpperCase()];
const str = (v: unknown) => (v === null || v === undefined ? "" : String(v));

// ISO date/time -> yyyy-mm-dd in local time
const toDateInput = (v: unknown): string => {
  if (!v) return "";
  const d = new Date(String(v));
  if (isNaN(d.getTime())) return str(v).slice(0, 10);
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${mm}-${dd}`;
};

const mapRow = (r: Record<string, unknown>): EmployeeDocument => ({
  documentId: Number(pick(r, "document_id")),
  companyCode: str(pick(r, "company_code")),
  employeeId: str(pick(r, "employee_id")),
  docType: str(pick(r, "doc_type")),
  docNo: str(pick(r, "doc_no")),
  docName: str(pick(r, "doc_name")),
  issueAuthority: str(pick(r, "issue_authority")),
  issuePlace: str(pick(r, "issue_place")),
  issueCountry: str(pick(r, "issue_country")),
  issueDate: toDateInput(pick(r, "issue_date")),
  expiryDate: toDateInput(pick(r, "expiry_date")),
  docStatus: str(pick(r, "doc_status")) || "A",
  isPrimary: str(pick(r, "is_primary")).toUpperCase() === "Y",
  reminderDays: Number(pick(r, "reminder_days") ?? 30),
  fileName: str(pick(r, "file_name")),
  filePath: str(pick(r, "file_path")),
  fileType: str(pick(r, "file_type")),
  fileSize: Number(pick(r, "file_size") ?? 0),
  remarks: str(pick(r, "remarks")),
});

/** Pulls the backend's `message` out of an axios error */
export const apiErrorMessage = (error: unknown, fallback: string): string => {
  const e = error as { response?: { data?: { message?: string } }; message?: string };
  return e?.response?.data?.message || e?.message || fallback;
};

export const listEmployeeDocuments = async (employeeId: string, companyCode: string): Promise<EmployeeDocument[]> => {
  const res = await api.get(BASE, { params: { employeeId, companyCode } });
  const rows = (res.data?.data ?? []) as Record<string, unknown>[];
  return rows.map(mapRow);
};

type SaveArgs = {
  documentId?: number; // present = update, absent = new upload
  employeeId: string;
  companyCode: string;
  fields: EmployeeDocumentFields;
  file?: File | null; // required for a new upload, optional on update (replaces the scan)
};

export const saveEmployeeDocument = async ({ documentId, employeeId, companyCode, fields, file }: SaveArgs) => {
  const fd = new FormData();
  fd.append("companyCode", companyCode);
  fd.append("employeeId", employeeId);
  fd.append("docType", fields.docType);
  fd.append("docNo", fields.docNo);
  fd.append("docName", fields.docName);
  fd.append("issuePlace", fields.issuePlace);
  fd.append("issueDate", fields.issueDate);
  fd.append("expiryDate", fields.expiryDate);
  fd.append("docStatus", fields.docStatus);
  fd.append("isPrimary", fields.isPrimary ? "Y" : "N");
  fd.append("remarks", fields.remarks);
  if (file) fd.append("file", file);

  const res = documentId ? await api.put(`${BASE}/${documentId}`, fd) : await api.post(BASE, fd);
  return res.data?.data as { documentId: number; filePath?: string; fileName?: string };
};

export const deleteEmployeeDocument = async (documentId: number, companyCode: string) => {
  await api.delete(`${BASE}/${documentId}`, { params: { companyCode } });
};