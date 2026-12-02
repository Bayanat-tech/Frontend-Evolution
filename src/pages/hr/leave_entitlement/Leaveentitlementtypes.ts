export interface LeaveEntitlementHeader {
  company_name: string;
  div_code: string;
  div_name: string;
  dept_code: string;
  dept_name: string;
  section_code: string;
  section_name: string;
  employee_code: string;
  employee_name: string;
  employee_id?: string;
}

export interface LeaveEntitlementRow {
  id: string;
  leave_type_code: string;
  leave_type_name: string;
  leave_days: number;
  service_days: number;
  status: string;
  remarks: string;
  leave_type?: string;
  leave_type_desc?: string;
  leave_type_short_desc?: string;
  leave_slab_id?: number;
}

// TODO: confirm the real status codes used by the backend
export const LEAVE_STATUS_OPTIONS = [
  { value: "A", label: "Active" },
  { value: "I", label: "Inactive" },
];

export const emptyLeaveHeader = (companyName = ""): LeaveEntitlementHeader => ({
  company_name: companyName,
  div_code: "",
  div_name: "",
  dept_code: "",
  dept_name: "",
  section_code: "",
  section_name: "",
  employee_code: "",
  employee_name: "",
});

let rowSeq = 0;
export const emptyLeaveRow = (): LeaveEntitlementRow => ({
  id: `LE-${Date.now()}-${rowSeq++}`,
  leave_type_code: "",
  leave_type_name: "",
  leave_days: 0,
  service_days: 0,
  status: "A",
  remarks: "",
});