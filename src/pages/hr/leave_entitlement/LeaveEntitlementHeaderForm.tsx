import type { ReactNode } from "react";
import { ArrowLeftRight, Building2 } from "lucide-react";
import { Input } from "../../../components/ui/Input";
import { Button } from "../../../components/ui/Button";
import { LookupField } from "../../../components/ui/LookupField";
import { getDynamicLookup, getLookupValue } from "../../../api/lookups";

import { LeaveEntitlementHeader } from "./Leaveentitlementtypes";
import { text } from "../../purchase_sales/purchase/Purchaseorderutils";

interface Props {
    header: LeaveEntitlementHeader;
    setHeader: (updater: (current: LeaveEntitlementHeader) => LeaveEntitlementHeader) => void;
    companyCode?: string;
    loginid?: string;
    readOnly?: boolean;
    onEmployeeSelected: (employeeId: string) => void;
    onLeaveTypeTransfer: () => void;
}

function CField({ label, required, children }: { label: string; required?: boolean; children: ReactNode }) {
    return (
        <label className="flex flex-col gap-1">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                {label}
                {required && <span className="ml-1 text-red-600">*</span>}
            </span>
            {children}
        </label>
    );
}

const readOnlyClass =
    "h-9 text-sm font-medium text-slate-800 border-slate-200 bg-slate-50 disabled:opacity-100 disabled:cursor-default";

export function LeaveEntitlementHeaderForm({
    header,
    setHeader,
    companyCode,
    loginid,
    readOnly = false,
    onEmployeeSelected,
    onLeaveTypeTransfer,
}: Props) {
    const login = loginid || "ADMIN";

    return (
        <div className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm">
            <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-4 py-2">
                <div className="flex items-center gap-2">
                    <span className="h-4 w-1 rounded-full bg-[#00378C]" />
                    <Building2 size={14} className="text-slate-500" />
                    <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-700">Employee Selection</h3>
                </div>
                <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-7 border-[#00378C] text-xs font-semibold text-[#00378C] hover:bg-blue-50"
                    onClick={onLeaveTypeTransfer}
                    disabled={readOnly || !header.employee_id}
                >
                    <ArrowLeftRight size={13} className="mr-1" /> Leave Type Transfer
                </Button>
            </div>

            <div className="grid grid-cols-2 gap-x-4 gap-y-3 p-4 max-md:grid-cols-1">
                {/* <CField label="Company">
          <Input className={readOnlyClass} value={header.company_name} disabled readOnly />
        </CField> */}

                {/* Division */}
                <LookupField
                    label="Division"
                    value={header.div_code}
                    displayValue={header.div_name ? `${header.div_code} - ${header.div_name}` : header.div_code}
                    columns={[{ field: "div_code", header: "Code" }, { field: "div_name", header: "Name" }]}
                    valueField="div_code"
                    displayFields={["div_code", "div_name"]}
                    // TODO: confirm lookup parameter for divisions
                    loadOptions={() => getDynamicLookup({ parameter: "HR_DROPDOWN_MS_DIVISION", code1: companyCode, loginid: login })}
                    disabled={readOnly}
                    onChange={(value, row) =>
                        setHeader((c) => ({
                            ...c,
                            div_code: value,
                            div_name: text(getLookupValue(row || {}, "div_name")),
                            dept_code: "",
                            dept_name: "",
                            section_code: "",
                            section_name: "",
                            employee_id: "",
                            employee_name: "",
                        }))
                    }
                />

                {/* Department */}
                <LookupField
                    label="Department"
                    value={header.dept_code}
                    displayValue={header.dept_name ? `${header.dept_code} - ${header.dept_name}` : header.dept_code}
                    columns={[{ field: "dept_code", header: "Code" }, { field: "dept_name", header: "Name" }]}
                    valueField="dept_code"
                    displayFields={["dept_code", "dept_name"]}
                    loadOptions={() =>
                        getDynamicLookup({ parameter: "HR_DROPDOWN_MS_DEPARTMENT", code1: companyCode, code2: header.div_code, loginid: login })
                    }
                    disabled={readOnly}
                    onChange={(value, row) =>
                        setHeader((c) => ({
                            ...c,
                            dept_code: value,
                            dept_name: text(getLookupValue(row || {}, "dept_name")),
                            section_code: "",
                            section_name: "",
                            employee_id: "",
                            employee_name: "",
                        }))
                    }
                />

                {/* Section */}
                <LookupField
                    label="Section"
                    value={header.section_code}
                    displayValue={header.section_name ? `${header.section_code} - ${header.section_name}` : header.section_code}
                    columns={[{ field: "section_code", header: "Code" }, { field: "section_name", header: "Name" }]}
                    valueField="section_code"
                    displayFields={["section_code", "section_name"]}
                    // TODO: confirm lookup parameter for sections
                    loadOptions={() =>
                        getDynamicLookup({ parameter: "HR_DROPDOWN_MS_SECTION", code1: companyCode,code2: header.div_code, code3: header.dept_code, loginid: login })
                    }
                    disabled={readOnly}
                    onChange={(value, row) =>
                        setHeader((c) => ({
                            ...c,
                            section_code: value,
                            section_name: text(getLookupValue(row || {}, "section_name")),
                            employee_id: "",
                            employee_name: "",
                        }))
                    }
                />

                {/* Employee */}
                <LookupField
                    label="Employee *"
                    value={header.employee_id || ""}
                    displayValue={header.employee_name ? `${header.employee_id} - ${header.employee_name}` : header.employee_id}
                    columns={[{ field: "employee_id", header: "ID" }, { field: "employee_code", header: "Code" }, { field: "rpt_name", header: "Name" }, { field: "dept_code", header: "Department" }, { field: "section_code", header: "Section" }]}
                    valueField="employee_id"
                    displayFields={["employee_id", "employee_code", "rpt_name"]}
                    // TODO: confirm lookup parameter for employees (filtered by div / dept / section)
                    loadOptions={() =>
                        getDynamicLookup({
                            parameter: "MSEHR_TRANSACTIONS_MS_HR_EMPLOYEE",
                            loginid,
                            code1: companyCode,
                            code2: header.div_code,
                            code3: header.dept_code,
                            code4: header.section_code,
                        })
                    }
                    disabled={readOnly}
                    onChange={(value, row) => {
                        setHeader((c) => ({
                            ...c,
                            employee_id: value,
                            employee_name: text(getLookupValue(row || {}, "rpt_name")),
                        }));
                        onEmployeeSelected(value);
                    }}
                />
            </div>
        </div>
    );
}