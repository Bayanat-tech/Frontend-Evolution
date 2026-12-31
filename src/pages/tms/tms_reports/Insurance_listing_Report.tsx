import { useEffect, useState, type ReactNode } from "react";
import { ChevronDown, Loader2, Search, X } from "lucide-react";
import { Button } from "../../../components/ui/Button";
import { Input } from "../../../components/ui/Input";
import { getDynamicLookup } from "../../../api/lookups";
import { useAuth } from "../../../state/AuthContext";
import { ReportFilterHeader } from "../../../components/reports/ReportFilterHeader";
import { getInsuranceReportHtml, getInsuranceReportExcel } from "../../../api/transactions";
import { BiscDatePicker } from "../../../components/ui/BiscDatePicker";
import { openPurchaseReport } from "../../purchase_sales/Reports/PurchaseReportPreviewState";
import { PurchaseReportPreview } from "../../purchase_sales/Reports/Purchasereportpreview";

// Multi-select filters. An empty list means "All".
const LISTS = [
  { key: "vehicle", label: "Vehicle Code", parameter: "TMS_VEHICLE_MST", code: "VEHICLE_NO", name: "VEHICLE_REGNO" },
  { key: "ins_company", label: "INS Company", parameter: "TMS_INS_COMPANY_MST", code: "INS_COMPANY_CODE", name: "INS_COMPANY_NAME" },
  { key: "policy_type", label: "Policy Type", parameter: "TMS_POLICY_TYPES_MST", code: "POLICY_TYPE", name: "POLICY_TYPE_NAME" },
  { key: "doc_no", label: "Doc No", parameter: "TMS_INSURANCE_DOC_NO_MST", code: "DOC_NO", name: "VEHICLE_CODE" },
  { key: "cost_centre", label: "Cost Centre", parameter: "TMS_COST_CENTRE_MST", code: "COST_CENTER_CODE", name: "COST_CENTRE_DESC" },
] as const;

type ListKey = (typeof LISTS)[number]["key"];
type Option = { value: string; label: string };
type Filters = Record<ListKey, string[]> & { doc_date_from: string; doc_date_to: string; policy_no: string };

const initialFilters: Filters = {
  vehicle: [], ins_company: [], policy_type: [], doc_no: [], cost_centre: [],
  doc_date_from: "", doc_date_to: "", policy_no: "",
};

// inline styles, because a global label rule stacks the checkbox above its text
const row = { display: "flex", flexDirection: "row", alignItems: "center", gap: 8 } as const;
const box = { width: 14, height: 14, margin: 0, flexShrink: 0 } as const;

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid min-w-0 content-start gap-1 text-[11px] font-semibold uppercase text-muted-foreground">
      {label}
      {children}
    </div>
  );
}

// BiscDatePicker may give a string, Date or event: convert to yyyy-mm-dd
const pickValue = (v: any): string => {
  const pad = (n: number | string) => String(n).padStart(2, "0");
  if (!v) return "";
  if (v instanceof Date) return `${v.getFullYear()}-${pad(v.getMonth() + 1)}-${pad(v.getDate())}`;
  if (typeof v === "object") return pickValue(v.target?.value);
  const s = String(v).trim();
  let m = s.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (m) return `${m[1]}-${pad(m[2])}-${pad(m[3])}`;
  m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/);
  return m ? `${m[3]}-${pad(m[2])}-${pad(m[1])}` : "";
};

function MultiSelect({ options, value, onChange }: {
  options: Option[]; value: string[]; onChange: (value: string[]) => void;
}) {
  const toggle = (v: string) => onChange(value.includes(v) ? value.filter((x) => x !== v) : [...value, v]);
  const item = (key: string, text: string, checked: boolean, onClick: () => void) => (
    <div key={key} onClick={onClick} style={row} className="cursor-pointer rounded px-2 py-1 text-xs normal-case hover:bg-slate-100">
      <input type="checkbox" aria-label={text} style={box} checked={checked} readOnly />
      <span>{text}</span>
    </div>
  );
  return (
    <details className="relative" onBlur={(e) => {
      if (!e.currentTarget.contains(e.relatedTarget)) e.currentTarget.open = false;
    }}>
      <summary className="flex h-9 w-full cursor-pointer list-none items-center justify-between rounded-lg border border-slate-300 bg-white px-3 text-sm">
        <span className="truncate normal-case">
          {!value.length ? "All" : value.length === 1
            ? options.find((o) => o.value === value[0])?.label : `${value.length} selected`}
        </span>
        <ChevronDown size={14} className="shrink-0 text-slate-500" />
      </summary>
      <div tabIndex={-1} className="absolute z-20 mt-1 max-h-56 w-full overflow-auto rounded-lg border border-slate-300 bg-white p-1 shadow-lg">
        {item("__all", "All", !value.length, () => onChange([]))}
        {options.map((o) => item(o.value, o.label, value.includes(o.value), () => toggle(o.value)))}
      </div>
    </details>
  );
}

export function InsuranceListingReport() {
  const { user } = useAuth();
  const [filters, setFilters] = useState<Filters>(initialFilters);
  const [options, setOptions] = useState<Partial<Record<ListKey, Option[]>>>({});
  const [message, setMessage] = useState("Select filters and run the report.");
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const set = <K extends keyof Filters>(key: K, value: Filters[K]) =>
    setFilters((f) => ({ ...f, [key]: value }));

  useEffect(() => {
    LISTS.forEach(async (list) => {
      try {
        const rows = await getDynamicLookup({
          loginid: user?.loginid, code1: user?.company_code, parameter: list.parameter,
        });
        const loaded = ((rows as object[]) || []).map((item) => {
          const r: Record<string, unknown> = Object.fromEntries(
            Object.entries(item).map(([k, v]) => [k.toUpperCase(), v]));
          return { value: String(r[list.code] ?? ""), label: [r[list.code], r[list.name]].filter(Boolean).join(" - ") };
        });
        setOptions((all) => ({ ...all, [list.key]: loaded }));
      } catch {
        setMessage(`Unable to load ${list.label} list.`);
      }
    });
  }, [user?.loginid, user?.company_code]);

  const { doc_date_from: from, doc_date_to: to } = filters;
  const errors = {
    doc_date_from: !from ? "Doc Date From is required" : "",
    doc_date_to: !to ? "Doc Date To is required" : from > to ? "Must be on or after Doc Date From" : "",
  };

  const generate = async () => {
    setSubmitted(true);
    if (!user?.company_code) return setMessage("Company code not found. Please log in again.");
    if (errors.doc_date_from || errors.doc_date_to) return setMessage("Please correct the highlighted fields.");

    const all = (list: string[]) => list.join(",") || "All";
    const params = {
      loginid: user?.loginid || "",
      company_code: user.company_code,
      fromdate: from,
      todate: to,
      vehicle_codes: all(filters.vehicle),
      ins_companies: all(filters.ins_company),
      policy_types: all(filters.policy_type),
      policy_nos: filters.policy_no.replace(/\s/g, "") || "All",
      doc_nos: all(filters.doc_no),
      cost_centres: all(filters.cost_centre),
    };

    setLoading(true);
    setMessage("");
    const preview = openPurchaseReport("Insurance Report");
    try {
      const html = await getInsuranceReportHtml(params);
      // backend errors / no data come as JSON instead of HTML
      if (typeof html !== "string" || html.trim().startsWith("{")) {
        throw new Error("No records found for the selected filters.");
      }
      preview.ready({
        // images are removed because the PDF preview stays loading with them
        html: html.replace(/<img\b[^>]*>/gi, ""),
        filename: `insurance_report_${new Date().toISOString().slice(0, 10)}`,
        orientation: "landscape",
        onExcel: async () => { await getInsuranceReportExcel(params); },
      });
      setMessage("Report generated.");
    } catch (err: any) {
      const error = err?.response?.data?.message || err?.message || "Failed to load report.";
      preview.fail(new Error(error));
      setMessage(error);
    } finally {
      setLoading(false);
    }
  };

  const date = (label: string, key: "doc_date_from" | "doc_date_to") => (
    <Field label={label}>
      <div className="relative">
        <BiscDatePicker value={filters[key]} onChange={(v: any) => set(key, pickValue(v))} />
        {filters[key] && (
          <button type="button" aria-label="Clear date" title="Clear" onClick={() => set(key, "")}
            className="absolute right-9 top-1/2 z-10 grid h-5 w-5 -translate-y-1/2 place-items-center rounded-full hover:bg-slate-200">
            <X size={14} />
          </button>
        )}
      </div>
      {submitted && errors[key] && <span className="normal-case text-red-600">{errors[key]}</span>}
    </Field>
  );

  return (
    <section className="freight-ui-standard freight-report-screen">
      <div className="freight-report-card">
        <div className="freight-report-titlebar">
          <h1>Insurance Report</h1>
          <span className="freight-report-title-dot" aria-hidden="true" />
        </div>

        <ReportFilterHeader onClear={() => {
          setFilters(initialFilters);
          setSubmitted(false);
          setMessage("Select filters and run the report.");
        }} />

        <div className="freight-report-fields grid gap-4 p-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-4">
          {date("Doc Date From *", "doc_date_from")}
          {date("Doc Date To *", "doc_date_to")}
          {LISTS.map((list) => (
            <Field key={list.key} label={list.label}>
              <MultiSelect options={options[list.key] || []} value={filters[list.key]}
                onChange={(v) => set(list.key, v)} />
            </Field>
          ))}
          <Field label="Policy No">
            <Input className="h-9 text-sm" placeholder="All (e.g. 12,13)" value={filters.policy_no}
              onChange={(e) => set("policy_no", e.target.value)} />
          </Field>
        </div>

        <div className="freight-report-actions">
          <Button type="button" size="sm" onClick={() => void generate()} disabled={loading}>
            {loading ? <Loader2 size={15} className="animate-spin" /> : <Search size={15} />} Generate Report
          </Button>
        </div>
        <p className="m-0 px-3 py-3 text-sm text-slate-500">{message}</p>
      </div>
      <PurchaseReportPreview />
    </section>
  );
}

export default InsuranceListingReport;