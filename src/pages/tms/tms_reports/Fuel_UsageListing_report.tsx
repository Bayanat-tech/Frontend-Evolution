
import { useEffect, useState, type ReactNode } from "react";
import { ChevronDown, Loader2, Search, X } from "lucide-react";
import { Button } from "../../../components/ui/Button";
import { Input } from "../../../components/ui/Input";
import { getDynamicLookup } from "../../../api/lookups";
import { useAuth } from "../../../state/AuthContext";
import { ReportFilterHeader } from "../../../components/reports/ReportFilterHeader";
import {
  getFuelUsageReportHtml,
  getFuelUsageReportExcel,
} from "../../../api/transactions";
import { BiscDatePicker } from "../../../components/ui/BiscDatePicker";
import { openPurchaseReport } from "../../purchase_sales/Reports/PurchaseReportPreviewState";
import { PurchaseReportPreview } from "../../purchase_sales/Reports/Purchasereportpreview";

// Multi-select filters. An empty list means "All".
const LISTS = [
  {
    key: "vehicle",
    label: "Vehicle Code",
    parameter: "TMS_VEHICLE_MST",
    code: "VEHICLE_NO",
    name: "VEHICLE_REGNO",
  },
  {
    key: "driver",
    label: "Driver Code",
    parameter: "TMS_DRIVER_MST",
    code: "EMP_ID",
    name: "EMP_NAME",
  },
  {
    key: "fuel_type",
    label: "Fuel Type",
    parameter: "TMS_FUEL_TYPE_MST",
  },
  {
    key: "payment_mode",
    label: "Payment Mode",
    parameter: "TMS_PAYMENT_TYPE_MST",
  },
  {
    key: "doc_no",
    label: "Doc No",
    parameter: "TMS_OP_TRIP_TICKET_LIST",
    code: "DOC_NO",
    name: "VEHICLE_CODE",
  },
  {
    key: "cost_centre",
    label: "Cost Centre",
    parameter: "TMS_COST_CENTRE_MST",
    code: "COST_CENTER_CODE",
    name: "COST_CENTRE_DESC",
  },
] as const;

type ListKey = (typeof LISTS)[number]["key"];

type DateKey =
  | "doc_date_from"
  | "doc_date_to"
  | "filling_date_from"
  | "filling_date_to";

type Option = {
  value: string;
  label: string;
};

export type FuelReportFilters = Record<ListKey, string[]> &
  Record<DateKey, string> & {
    station: string;
    group_by: string;
    report_type: string;
  };

const initialFilters: FuelReportFilters = {
  vehicle: [],
  driver: [],
  fuel_type: [],
  payment_mode: [],
  doc_no: [],
  cost_centre: [],

  doc_date_from: "",
  doc_date_to: "",
  filling_date_from: "",
  filling_date_to: "",

  station: "",
  group_by: "Vehicle Wise",
  report_type: "Detail",
};

const selectClass =
  "h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm";

const row = {
  display: "flex",
  flexDirection: "row",
  alignItems: "center",
  gap: 8,
} as const;

const box = {
  width: 14,
  height: 14,
  margin: 0,
  flexShrink: 0,
} as const;

// No data response handler
const noDataMessage = (payload: any): string | null => {
  let data = payload;

  if (typeof data === "string") {
    if (!data.trim().startsWith("{")) return null;

    try {
      data = JSON.parse(data);
    } catch {
      return null;
    }
  }

  return data?.success === false
    ? data.message || "No records found for the selected filters."
    : null;
};

// Common field wrapper
function Field({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <div className="grid min-w-0 content-start gap-1 text-[11px] font-semibold uppercase text-muted-foreground">
      {label}
      {children}
    </div>
  );
}

// Convert selected date into yyyy-mm-dd
const pickValue = (v: any): string => {
  const pad = (n: number | string) => String(n).padStart(2, "0");

  if (!v) return "";

  if (v instanceof Date) {
    return `${v.getFullYear()}-${pad(v.getMonth() + 1)}-${pad(
      v.getDate()
    )}`;
  }

  if (typeof v === "object") {
    return pickValue(v.target?.value);
  }

  const s = String(v).trim();

  let m = s.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);

  if (m) {
    return `${m[1]}-${pad(m[2])}-${pad(m[3])}`;
  }

  m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/);

  return m ? `${m[3]}-${pad(m[2])}-${pad(m[1])}` : "";
};

// Multi-select component
function MultiSelect({
  options,
  value,
  onChange,
}: {
  options: Option[];
  value: string[];
  onChange: (value: string[]) => void;
}) {
  const toggle = (v: string) =>
    onChange(
      value.includes(v)
        ? value.filter((x) => x !== v)
        : [...value, v]
    );

  const item = (
    key: string,
    text: string,
    checked: boolean,
    onClick: () => void
  ) => (
    <div
      key={key}
      onClick={onClick}
      style={row}
      className="cursor-pointer rounded px-2 py-1 text-xs hover:bg-slate-100"
    >
      <input
        type="checkbox"
        aria-label={text}
        style={box}
        checked={checked}
        readOnly
      />
      <span>{text}</span>
    </div>
  );

  return (
    <details
      className="relative"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
          e.currentTarget.open = false;
        }
      }}
    >
      <summary
        className={`${selectClass} flex cursor-pointer list-none items-center justify-between`}
      >
        <span className="truncate">
          {!value.length
            ? "All"
            : value.length === 1
            ? options.find((o) => o.value === value[0])?.label
            : `${value.length} selected`}
        </span>

        <ChevronDown size={14} className="shrink-0 text-slate-500" />
      </summary>

      <div
        tabIndex={-1}
        className="absolute z-20 mt-1 max-h-56 w-full overflow-auto rounded-lg border border-slate-300 bg-white p-1 shadow-lg"
      >
        {item("__all", "All", !value.length, () => onChange([]))}

        {options.map((o) =>
          item(
            o.value,
            o.label,
            value.includes(o.value),
            () => toggle(o.value)
          )
        )}
      </div>
    </details>
  );
}

export function FuelUsageListingReport() {
  const { user } = useAuth();

  const [filters, setFilters] =
    useState<FuelReportFilters>(initialFilters);

  const [options, setOptions] = useState<
    Partial<Record<ListKey, Option[]>>
  >({});

  const [message, setMessage] = useState(
    "Select filters and run the report."
  );

  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const set = <K extends keyof FuelReportFilters>(
    key: K,
    value: FuelReportFilters[K]
  ) => {
    setFilters((f) => ({
      ...f,
      [key]: value,
    }));
  };

  const isDocNoWise = filters.group_by === "Doc No Wise";

  // Load dropdown options
  useEffect(() => {
    LISTS.forEach(async (list) => {
      try {
        const rows = await getDynamicLookup({
          loginid: user?.loginid,
          code1: user?.company_code,
          parameter: list.parameter,
        });

        const loaded = ((rows as object[]) || []).map((item) => {
          const r: Record<string, unknown> = Object.fromEntries(
            Object.entries(item).map(([k, v]) => [
              k.toUpperCase(),
              v,
            ])
          );

          const keys = Object.keys(r).filter(
            (k) => k !== "COMPANY_CODE"
          );

          const code =
            "code" in list
              ? list.code
              : keys.find(
                  (k) =>
                    /CODE|TYPE|MODE/.test(k) &&
                    !/NAME|DESC/.test(k)
                ) || keys[0];

          const name =
            "name" in list
              ? list.name
              : keys.find((k) => /NAME|DESC/.test(k)) || "";

          return {
            value: String(r[code] ?? ""),
            label: [r[code], r[name]]
              .filter(Boolean)
              .join(" - "),
          };
        });

        setOptions((all) => ({
          ...all,
          [list.key]: loaded,
        }));
      } catch {
        setMessage(`Unable to load ${list.label} list.`);
      }
    });
  }, [user?.loginid, user?.company_code]);

  // Date validation
  const errors: Partial<Record<DateKey, string>> = {};

  const {
    doc_date_from: from,
    doc_date_to: to,
    filling_date_from: fillFrom,
    filling_date_to: fillTo,
  } = filters;

  if (!from) {
    errors.doc_date_from = "Doc Date From is required";
  }

  if (!to) {
    errors.doc_date_to = "Doc Date To is required";
  } else if (from && from > to) {
    errors.doc_date_to = "Must be on or after Doc Date From";
  }

  if (fillTo && !fillFrom) {
    errors.filling_date_from = "Select Filling Date From";
  }

  if (fillFrom && !fillTo) {
    errors.filling_date_to = "Select Filling Date To";
  } else if (fillFrom && fillTo && fillFrom > fillTo) {
    errors.filling_date_to =
      "Must be on or after Filling Date From";
  }

  // Generate report
  const generate = async () => {
    setSubmitted(true);

    if (!user?.company_code) {
      setMessage("Company code not found. Please log in again.");
      return;
    }

    if (Object.keys(errors).length) {
      setMessage("Please correct the highlighted fields.");
      return;
    }

    const all = (list: string[]) => list.join(",") || "All";

    const params = {
      loginid: user?.loginid || "",
      company_code: user.company_code,

      fromdate: from,
      todate: to,

      filling_fromdate: fillFrom || "All",
      filling_todate: fillTo || "All",

      vehicle_codes: all(filters.vehicle),
      driver_codes: all(filters.driver),
      fuel_types: all(filters.fuel_type),
      payment_modes: all(filters.payment_mode),
      doc_nos: all(filters.doc_no),
      cost_centres: all(filters.cost_centre),

      station: filters.station.trim() || "All",

      group_by: filters.group_by,
      report_type:
        filters.report_type === "Summary"
          ? "SUMMARY"
          : "DETAILS",
    };

    setLoading(true);
    setMessage("");

    const preview = openPurchaseReport("Fuel Usage Report");

    try {
      const html = await getFuelUsageReportHtml(params);
      

      const noData = noDataMessage(html);

      if (noData) {
        preview.fail(new Error(noData));
        setMessage(noData);
        return;
      }

    
const htmlWithLogo = html;

      preview.ready({
        html: htmlWithLogo,
        filename: `fuel_usage_report_${new Date()
          .toISOString()
          .slice(0, 10)}`,
        orientation: "landscape",

        onExcel: async () => {
          await getFuelUsageReportExcel(params);
        },
      });

      setMessage("Report generated.");
    } catch (err: any) {
      const error =
        err?.response?.data?.details ||
        err?.response?.data?.message ||
        err?.message ||
        "Failed to load report.";

      preview.fail(new Error(error));
      setMessage(error);
    } finally {
      setLoading(false);
    }
  };

  // Date field
  const date = (label: string, key: DateKey) => (
    <Field label={label}>
      <div className="relative">
        <BiscDatePicker
          value={filters[key]}
          onChange={(v: any) => set(key, pickValue(v))}
        />

        {filters[key] && (
          <button
            type="button"
            aria-label="Clear date"
            title="Clear"
            onClick={() => set(key, "")}
            className="absolute right-9 top-1/2 z-10 grid h-5 w-5 -translate-y-1/2 place-items-center rounded-full hover:bg-slate-200"
          >
            <X size={14} />
          </button>
        )}
      </div>

      {submitted && errors[key] && (
        <span className="normal-case text-red-600">
          {errors[key]}
        </span>
      )}
    </Field>
  );

  return (
    <section className="freight-ui-standard freight-report-screen">
      <div className="freight-report-card">
        <div className="freight-report-titlebar">
          <h1>Fuel Usage Report</h1>
          <span
            className="freight-report-title-dot"
            aria-hidden="true"
          />
        </div>

        <ReportFilterHeader
          onClear={() => {
            setFilters(initialFilters);
            setSubmitted(false);
            setMessage("Select filters and run the report.");
          }}
        />

        {/* Report Filters */}
        <div className="freight-report-fields grid grid-cols-1 gap-4 p-4 sm:grid-cols-2 lg:grid-cols-4">
          {LISTS.map((list) => (
            <Field key={list.key} label={list.label}>
              <MultiSelect
                options={options[list.key] || []}
                value={filters[list.key]}
                onChange={(v) => set(list.key, v)}
              />
            </Field>
          ))}

          <Field label="Station Name">
            <Input
              className="h-9 text-sm"
              placeholder="All"
              value={filters.station}
              onChange={(e) => set("station", e.target.value)}
            />
          </Field>
        </div>

        {/* Date and Report Options */}
        <div className="freight-report-fields grid grid-cols-1 gap-4 p-4 sm:grid-cols-2 lg:grid-cols-4">
          {date("Doc Date From *", "doc_date_from")}
          {date("Doc Date To *", "doc_date_to")}
          {date("Filling Date From", "filling_date_from")}
          {date("Filling Date To", "filling_date_to")}

          <Field label="Group By">
            <select
              className={selectClass}
              value={filters.group_by}
              onChange={(e) => {
                const groupBy = e.target.value;

                setFilters((f) => ({
                  ...f,
                  group_by: groupBy,
                  // Doc No Wise supports Detail only
                  report_type:
                    groupBy === "Doc No Wise"
                      ? "Detail"
                      : f.report_type,
                }));
              }}
            >
              {[
                "Vehicle Wise",
                "Fuel Card Wise",
                "Driver Wise",
                "Doc No Wise",
              ].map((o) => (
                <option key={o} value={o}>
                  {o}
                </option>
              ))}
            </select>
          </Field>

          {/* Report Type */}
          <Field label="Report Type">
            <div className="flex h-9 items-center gap-6 rounded-lg border border-slate-300 bg-slate-50 px-4">
              {(isDocNoWise ? ["Detail"] : ["Summary", "Detail"]).map(
                (option) => (
                  <div
                    key={option}
                    onClick={() => set("report_type", option)}
                    style={row}
                    className="cursor-pointer text-sm"
                  >
                    <input
                      type="radio"
                      name="report_type"
                      aria-label={option}
                      className="accent-blue-600"
                      style={{
                        ...box,
                        width: 16,
                        height: 16,
                      }}
                      checked={filters.report_type === option}
                      onChange={() =>
                        set("report_type", option)
                      }
                    />

                    <span
                      className={
                        filters.report_type === option
                          ? "text-blue-700"
                          : "text-slate-800"
                      }
                    >
                      {option === "Detail" ? "Details" : option}
                    </span>
                  </div>
                )
              )}
            </div>
          </Field>
        </div>

        {/* Generate Button */}
        <div className="freight-report-actions">
          <Button
            type="button"
            size="sm"
            onClick={() => void generate()}
            disabled={loading}
          >
            {loading ? (
              <Loader2 size={15} className="animate-spin" />
            ) : (
              <Search size={15} />
            )}
            Generate Report
          </Button>
        </div>

        <p className="m-0 px-3 py-3 text-sm text-slate-500">
          {message}
        </p>
      </div>

      <PurchaseReportPreview />
    </section>
  );
}

export default FuelUsageListingReport;
