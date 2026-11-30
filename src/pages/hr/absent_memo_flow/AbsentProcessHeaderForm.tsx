import type { ReactNode, ChangeEvent } from "react";
import { Input } from "../../../components/ui/Input";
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
        <label className={`field flex flex-col gap-0.5 ${className || ""}`}>
            <span className="text-[10px] font-semibold">{label}</span>
            {children}
        </label>
    );
}

const textareaClass =
    "w-full resize-none rounded-md border border-input bg-background px-2 py-1 text-xs disabled:cursor-not-allowed disabled:opacity-50";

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
        <div className="rounded-md border-2 border-gray-100 bg-card overflow-hidden">
            <div className="grid grid-cols-2 max-md:grid-cols-1 gap-x-2 gap-y-1.5 p-2.5">

                <CField label="Doc Date">
                    <Input className="h-7 text-xs" type="date" {...field("absent_date")} />
                </CField>

                <CField label="Next Action By">
                    <Input className="h-7 text-xs" {...field("next_action_by")} disabled />
                </CField>

                <CField label="Employee Code">
                    <Input className="h-7 text-xs" {...field("employee_code")} disabled placeholder="Employee code" />
                </CField>

                <CField label="Employee Name">
                    <Input className="h-7 text-xs" {...field("employee_name")} disabled placeholder="Employee name" />
                </CField>

                <CField label="Remarks" className="col-span-2 max-md:col-span-1">
                    <textarea
                        className={`${textareaClass} h-[70px]`}
                        value={header.remarks_2 ?? ""}
                        disabled={readOnly}
                        onChange={(e) => onChange("remarks_2", e.target.value)}
                        placeholder="Remarks"
                    />
                </CField>

            </div>
        </div>
    );
}