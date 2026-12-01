import type { ReactNode, ChangeEvent } from "react";
import { Input } from "../../../components/ui/Input";
import { toApiDateInput } from "../../../hooks/apiDate";
import { AbsentHeaderData } from "./Absentprocesstypes";

interface AbsentProcessHeaderFormProps {
    header: AbsentHeaderData;
    onChange: (field: keyof AbsentHeaderData, value: string) => void;
    onEmployeeLookup?: () => void;
    readOnly?: boolean;
}

// Label above the control.
function CField({ label, className, children }: { label: string; className?: string; children: ReactNode }) {
    return (
        <label className={`flex flex-col gap-1 ${className || ""}`}>
            <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">{label}</span>
            {children}
        </label>
    );
}

// Editable control
const inputClass =
    "h-9 text-sm text-slate-900 border-slate-300 bg-white focus-visible:ring-1 focus-visible:ring-[#00378C]";

// Read-only value: solid text, light background, no faded look
const readOnlyClass =
    "h-9 text-sm font-medium text-slate-800 border-slate-200 bg-slate-50 disabled:opacity-100 disabled:cursor-default";

const textareaClass =
    "w-full resize-none rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-[#00378C] disabled:cursor-default disabled:bg-slate-50 disabled:opacity-100";

export function AbsentProcessHeaderForm({
    header,
    onChange,
    readOnly = false,
}: AbsentProcessHeaderFormProps) {
    const field = (key: keyof AbsentHeaderData) => ({
        value: (header[key] as string) ?? "",
        disabled: readOnly,
        onChange: (e: ChangeEvent<HTMLInputElement>) => onChange(key, e.target.value),
    });

    return (
        <div className="rounded-lg border border-slate-200 bg-white shadow-sm overflow-hidden">
            <div className="flex items-center gap-2 border-b border-slate-200 bg-slate-50 px-4 py-2">
                <span className="h-4 w-1 rounded-full bg-[#00378C]" />
                <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-700">Absence Details</h3>
            </div>

            <div className="grid grid-cols-4 max-lg:grid-cols-2 max-md:grid-cols-1 gap-x-4 gap-y-3 p-4">

                <CField label="Doc Date">
                    <Input
                        className={inputClass}
                        type="date"
                        value={toApiDateInput(header.absent_date)}
                        disabled={readOnly}
                        onChange={(e) => onChange("absent_date", e.target.value)}
                    />
                </CField>

                <CField label="Employee Code">
                    <Input className={readOnlyClass} {...field("employee_code")} disabled placeholder="-" />
                </CField>

                <CField label="Employee Name">
                    <Input className={readOnlyClass} {...field("employee_name")} disabled placeholder="-" />
                </CField>

                <CField label="Next Action By">
                    <Input className={readOnlyClass} {...field("next_action_by")} disabled placeholder="-" />
                </CField>

                <CField label="Remarks" className="col-span-4 max-lg:col-span-2 max-md:col-span-1">
                    <textarea
                        className={`${textareaClass} h-20`}
                        maxLength={250}
                        value={header.remarks ?? ""}
                        disabled={readOnly}
                        onChange={(e) => onChange("remarks", e.target.value)}
                        placeholder="Enter remarks"
                    />
                </CField>

            </div>
        </div>
    );
}