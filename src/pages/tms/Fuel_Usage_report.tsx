import { useEffect, useState, type ReactNode } from "react";
import { ChevronDown, Filter, RefreshCw, Search } from "lucide-react";
import { Button } from "../../components/ui/Button";
import { Input } from "../../components/ui/Input";
import { FreightDatePicker } from "../../components/freight/FreightDatePicker";
import { getDynamicLookup } from "../../api/lookups";
import { useAuth } from "../../state/AuthContext";

export type FuelReportFilters = {
  vehicle: string[];
  driver: string[];
  fuel_type: string;
  payment_mode: string;
  station: string;
  doc_no: string;
  cost_centre: string;
  doc_date_from: string;
  doc_date_to: string;
  filling_date_from: string;
  filling_date_to: string;
  group_by: string;
  report_type: string;
};

const initialFilters: FuelReportFilters = {
  vehicle: [], driver: [], fuel_type: "", payment_mode: "", station: "", doc_no: "", cost_centre: "",
  doc_date_from: "", doc_date_to: "", filling_date_from: "", filling_date_to: "",
  group_by: "Vehicle Wise", report_type: "Detail",
};

type Option = { value: string; label: string };
const selectClass = "h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm";

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <span className="text-xs font-semibold text-slate-700">{label}</span>
      {children}
    </div>
  );
}

function MultiSelect({ options, value, onChange }: {
  options: Option[]; value: string[]; onChange: (value: string[]) => void;
}) {
  const toggle = (v: string) => onChange(value.includes(v) ? value.filter((x) => x !== v) : [...value, v]);
  return (
    <>
      <details className="relative">
        <summary className={`${selectClass} flex cursor-pointer list-none items-center justify-between`}>
          <span className="truncate">{value.length ? `${value.length} selected` : "All"}</span>
          <ChevronDown size={14} className="text-slate-500" />
        </summary>
        <div className="absolute z-20 mt-1 max-h-56 w-full overflow-auto rounded-lg border border-slate-300 bg-white p-1 shadow-lg">
          {options.map((o) => (
            <label key={o.value} className="flex cursor-pointer items-center gap-2 rounded px-2 py-1 text-xs hover:bg-slate-100">
              <input type="checkbox" checked={value.includes(o.value)} onChange={() => toggle(o.value)} />
              {o.label}
            </label>
          ))}
          {!options.length && <p className="m-0 p-2 text-xs text-slate-400">No options</p>}
        </div>
      </details>
      <span className="text-[11px] text-slate-400">Click to select multiple</span>
    </>
  );
}

export function FuelUsageReport({ onView }: { onView?: (filters: FuelReportFilters) => void }) {
  const { user } = useAuth();
  const [filters, setFilters] = useState<FuelReportFilters>(initialFilters);
  const [vehicles, setVehicles] = useState<Option[]>([]);
  const [drivers, setDrivers] = useState<Option[]>([]);
  const [message, setMessage] = useState("Select filters and run the report.");

  const set = <K extends keyof FuelReportFilters>(key: K, value: FuelReportFilters[K]) =>
    setFilters((f) => ({ ...f, [key]: value }));

  useEffect(() => {
    const load = async (parameter: string, code: string, name: string): Promise<Option[]> => {
      const rows = await getDynamicLookup({ loginid: user?.loginid, code1: user?.company_code, parameter });
      return ((rows as object[]) || []).map((row) => {
        const r: Record<string, unknown> = Object.fromEntries(
          Object.entries(row).map(([k, v]) => [k.toUpperCase(), v]));
        return { value: String(r[code] ?? ""), label: [r[code], r[name]].filter(Boolean).join(" - ") };
      });
    };
    const fail = () => setMessage("Unable to load vehicle or driver list.");
    load("TMS_VEHICLE_MST", "VEHICLE_NO", "VEHICLE_REGNO").then(setVehicles).catch(fail);
    load("TMS_DRIVER_MST", "EMP_ID", "EMP_NAME").then(setDrivers).catch(fail);
  }, [user?.loginid, user?.company_code]);

  const generate = () => {
    const invalid = (from: string, to: string) => from && to && from > to;
    if (invalid(filters.doc_date_from, filters.doc_date_to) ||
        invalid(filters.filling_date_from, filters.filling_date_to)) {
      setMessage("The From date must not be after the To date.");
    } else if (onView) {
      onView(filters);
    } else {
      setMessage("Report data is not connected yet.");
    }
  };

  const date = (label: string, key: "doc_date_from" | "doc_date_to" | "filling_date_from" | "filling_date_to") => (
    <Field label={label}>
      <FreightDatePicker value={filters[key]} onChange={(v) => set(key, v)} className="w-full" />
    </Field>
  );

  const text = (label: string, key: "fuel_type" | "payment_mode" | "station" | "doc_no" | "cost_centre") => (
    <Field label={label}>
      <Input className="h-9 text-sm" placeholder="All" value={filters[key]} onChange={(e) => set(key, e.target.value)} />
    </Field>
  );

  const select = (label: string, key: "group_by", options: string[]) => (
    <Field label={label}>
      <select className={selectClass} value={filters[key]} onChange={(e) => set(key, e.target.value)}>
        {options.map((o) => <option key={o}>{o}</option>)}
      </select>
    </Field>
  );

  return (
    <section className="freight-workspace-ui rounded-xl border border-slate-300 bg-white shadow-sm">
      <header className="border-b border-slate-300 px-4 py-3">
        <h1 className="m-0 text-lg font-bold text-slate-900">Fuel Usage Report</h1>
      </header>

      <div className="flex items-center justify-between border-b border-slate-300 bg-slate-50 px-4 py-2">
        <span className="flex items-center gap-2 text-xs font-bold"><Filter size={15} className="text-[#00378C]" /> Report Filters</span>
        <button type="button" className="flex items-center gap-1 text-xs text-slate-500 hover:text-slate-800"
          onClick={() => { setFilters(initialFilters); setMessage("Select filters and run the report."); }}>
          <RefreshCw size={13} /> Clear All
        </button>
      </div>

      <div className="grid grid-cols-4 gap-3 p-4">
        <Field label="Vehicle"><MultiSelect options={vehicles} value={filters.vehicle} onChange={(v) => set("vehicle", v)} /></Field>
        <Field label="Driver"><MultiSelect options={drivers} value={filters.driver} onChange={(v) => set("driver", v)} /></Field>
        {text("Fuel Type", "fuel_type")}
        {text("Payment Mode", "payment_mode")}
        {date("Doc Date From", "doc_date_from")}
        {date("Doc Date To", "doc_date_to")}
        {date("Filling Date From", "filling_date_from")}
        {date("Filling Date To", "filling_date_to")}
        {text("Station Name", "station")}
        {text("Doc No", "doc_no")}
        {text("Cost Centre", "cost_centre")}
        {select("Group By", "group_by", ["Vehicle Wise", "Fuel Card Wise", "Driver Wise", "Doc No Wise"])}
        <Field label="Report Type">
          <div className="flex h-9 items-center gap-5">
            {["Summary", "Detail"].map((option) => (
              <label key={option} className="flex cursor-pointer items-center gap-1.5 text-sm">
                <input type="radio" name="report_type" checked={filters.report_type === option}
                  onChange={() => set("report_type", option)} />
                {option}
              </label>
            ))}
          </div>
        </Field>
      </div>

      <div className="flex justify-end border-t border-slate-200 bg-slate-50 px-4 py-3">
        <Button type="button" onClick={generate}>
          <Search size={15} /> Generate Report
        </Button>
      </div>
      <p className="m-0 px-4 py-3 text-sm text-slate-500">{message}</p>
    </section>
  );
}

export default FuelUsageReport;