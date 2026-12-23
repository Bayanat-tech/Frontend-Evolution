import { useEffect, useState } from "react";
import { Plus, Save, Trash2 } from "lucide-react";
import { Button } from "../../components/ui/Button";
import { LookupField } from "../../components/ui/LookupField";
import { freightSelect } from "../../api/freight";
import { executeDynamicMutationColumn90, getDynamicLookup, type LookupRow } from "../../api/lookups";
import { useAuth } from "../../state/AuthContext";

type Line = Record<string, any>; // keys are DB column names, upper case
type Props = {
  docNo: number;
  docType: string;
  vehicleNo?: string;
  readOnly?: boolean;
  transporters: any[];
  locations: any[];
};

const num = (v: unknown) => Number(v) || 0;
const round3 = (v: number) => Math.round((v + Number.EPSILON) * 1000) / 1000;
const upper = (row: object): Line =>
  Object.fromEntries(Object.entries(row).map(([k, v]) => [k.toUpperCase(), v]));
const newKey = () => Math.random().toString(36).slice(2);

// Recalculate amounts after a qty, rate or tax % change
function recalc(l: Line, field: string): Line {
  const n = { ...l };
  const qty = num(n.QUANTITY) || 1;
  const ex = num(n.EX_RATE) || 1;
  if (field === "QUANTITY" || field === "BILL_RATE") {
    n.BILL = round3(qty * num(n.BILL_RATE));
    n.FC_BILL_RATE = round3(num(n.BILL_RATE) / ex);
    n.FC_BILL = round3(n.BILL / ex);
  }
  if (field === "QUANTITY" || field === "COST_RATE") n.COST = round3(qty * num(n.COST_RATE));
  if (field === "TX_COMPNT_PERC_1") n.TX_COMPNT_1_EXPMT = num(n.TX_COMPNT_PERC_1) > 0 ? "S" : "N";
  for (const [x, amount] of [["", "BILL"], ["_COST", "COST"]]) {
    if (n[`TX_COMPNT_1_EXPMT${x}`] !== "S") {
      if (!x && field === "TX_COMPNT_PERC_1") n.TX_COMPNT_AMT_1 = n.TX_COMPNT_LCURAMT_1 = 0;
      continue;
    }
    const tax = round3((num(n[amount]) * num(n[`TX_COMPNT_PERC_1${x}`])) / 100);
    n[`TX_COMPNT_LCURAMT_1${x}`] = tax;
    n[`TX_COMPNT_AMT_1${x}`] = round3(tax / ex);
  }
  return n;
}

const GROUPS: [string, number][] = [["Service & Activity Details", 3], ["Income (Billing)", 2],
  ["Expense (Cost & Transport)", 5], ["Tax", 1], ["Invoice", 1], ["", 1]];
const HEADS: [string, number][] = [["#", 30], ["Activity / Description", 220], ["Qty", 60], ["Bill Rate", 80],
  ["Bill Amt", 90], ["Cost Rate", 80], ["Cost Amt", 90], ["Transporter", 180], ["From", 130], ["To", 130],
  ["Tax %", 80], ["Invoice No", 100], ["Action", 50]];
const input = "h-7 w-full min-w-0 px-1.5 text-xs border border-slate-300 rounded bg-white disabled:bg-slate-50";
const cell = "px-1 py-1 border-r border-b border-slate-200";

export function TripActivityPage({ docNo, docType, vehicleNo, readOnly, transporters, locations }: Props) {
  const { user } = useAuth();
  const company = user?.company_code || "";
  const [lines, setLines] = useState<Line[]>([]);
  const [status, setStatus] = useState<"loading" | "ready" | "saving" | "failed">("loading");
  const [dirty, setDirty] = useState(false);
  const [message, setMessage] = useState("");

  const load = async () => {
    setStatus("loading");
    try {
      const res = await getDynamicLookup({
        loginid: user?.loginid, parameter: "TMS_OP_TRIP_ACTIVITY_DET",
        code1: company, code2: String(docNo), code3: docType,
      });
      setLines(((res as object[]) || []).map((r) => ({ ...upper(r), _key: newKey() })));
      setDirty(false);
      setStatus("ready");
    } catch (e: any) {
      setMessage(e.message || "Unable to load activities");
      setStatus("failed"); // Save stays disabled, so existing rows are not deleted
    }
  };

  useEffect(() => { if (docNo > 0) void load(); }, [docNo, docType, company]);

  const change = (key: string, patch: Line, field = "") => {
    setLines((all) => all.map((l) => (l._key === key ? recalc({ ...l, ...patch }, field) : l)));
    setDirty(true);
  };

  const addLine = () => {
    setLines((all) => [...all, { _key: newKey(), QUANTITY: 1, EX_RATE: 1, VEHICLE_NO: vehicleNo }]);
    setDirty(true);
  };

  const save = async () => {
    if (lines.some((l) => !l.ACT_CODE || num(l.QUANTITY) <= 0)) {
      setMessage("Every line needs an activity and a quantity above 0.");
      return;
    }
    // lower-case keys, blank values dropped; all loaded fields are sent back
    const json = JSON.stringify(lines.map(({ _key, ...l }) =>
      Object.fromEntries(Object.entries(l)
        .filter(([, v]) => v !== null && v !== undefined && v !== "")
        .map(([k, v]) => [k.toLowerCase(), v]))));
    if (json.length > 14000) {
      setMessage("Too many lines to save at once.");
      return;
    }
    const part = (n: number) => json.slice(n * 3500, (n + 1) * 3500) || undefined;
    setStatus("saving");
    try {
      await executeDynamicMutationColumn90({
        loginid: user?.loginid || "", parameter: "tms_op_trip_activity_ins_upd",
        val1s1: company, val1s2: docType, val1s3: String(docNo),
        val1s61: part(0), val1s62: part(1), val1s63: part(2), val1s64: part(3),
      } as any);
      await load();
      setMessage("Activities saved.");
    } catch (e: any) {
      setMessage(e.message || "Unable to save activities");
      setStatus("ready");
    }
  };

  if (!(docNo > 0)) return <p className="p-4 text-xs">Save the Trip Ticket first, then add activities.</p>;

  const total = (f: string) => lines.reduce((s, l) => s + num(l[f]), 0);
  const money = (v: number) => v.toLocaleString(undefined, { minimumFractionDigits: 2 });
  const busy = status !== "ready";

  return (
    <div className="border border-slate-300 rounded-lg overflow-hidden bg-white mt-1">
      <div className="flex items-center justify-between gap-2 px-3 py-2 bg-slate-100">
        <span className="text-xs font-bold uppercase">Trip Activity ({lines.length} lines)</span>
        <span className="text-xs">{status === "loading" ? "Loading..." : message}{dirty && " (unsaved)"}</span>
        <div className="flex gap-1.5">
          <Button type="button" size="sm" variant="outline" onClick={addLine} disabled={readOnly || busy}>
            <Plus size={12} /> Add Line
          </Button>
          <Button type="button" size="sm" onClick={() => void save()} disabled={readOnly || busy || !dirty}>
            <Save size={12} /> Save Activities
          </Button>
        </div>
      </div>

      <div className="overflow-auto max-h-[360px]">
        <table className="min-w-[1320px] w-full table-fixed text-xs border-separate border-spacing-0">
          <colgroup>{HEADS.map(([h, w]) => <col key={h} style={{ width: w }} />)}</colgroup>
          <thead className="sticky top-0 z-10 text-white text-[11px] uppercase">
            <tr className="bg-[#002d72]">
              {GROUPS.map(([g, span]) => <th key={g} colSpan={span} className="py-1 border-r border-white/20">{g}</th>)}
            </tr>
            <tr className="bg-[#00378C]">
              {HEADS.map(([h]) => <th key={h} className="px-1 py-1.5 border-r border-white/15">{h}</th>)}
            </tr>
          </thead>
          <tbody>
            {lines.map((l, i) => {
              const locked = readOnly || busy || Boolean(l.CONSOLIDATED_INVNO);
              const number = (f: string) => (
                <input type="number" step="any" className={`${input} text-right font-mono`} disabled={locked}
                  value={l[f] ?? ""} onChange={(e) => change(l._key, { [f]: e.target.value }, f)} />
              );
              const select = (f: string, rows: any[], code: string, name: string) => (
                <select className={input} disabled={locked} value={l[f] ?? ""}
                  onChange={(e) => change(l._key, { [f]: e.target.value })}>
                  <option value="">-- Select --</option>
                  {rows.map((r) => <option key={r[code]} value={r[code]}>{r[name]}</option>)}
                </select>
              );
              return (
                <tr key={l._key} className="hover:bg-blue-50/40">
                  <td className={`${cell} text-center`}>{i + 1}</td>
                  <td className={cell}>
                    <LookupField compact value={l.ACT_CODE || ""} disabled={locked}
                      placeholder="Select Act..." valueField="ACT_CODE" displayFields={["ACT_CODE", "ACTIVITY"]}
                      columns={[{ field: "ACT_CODE", header: "Code" }, { field: "ACTIVITY", header: "Activity Name" }]}
                      loadOptions={async (q?: string) => (await freightSelect<LookupRow>({
                        parameter: "freight_activity", code1: company, code2: q || "NULL", number1: 5000,
                      })).map(upper) as LookupRow[]}
                      onChange={(code: string, row: any) => change(l._key, {
                        ACT_CODE: code, INV_DESC: row?.ACTIVITY || l.INV_DESC,
                      })} />
                    <input className={`${input} mt-1`} disabled={locked} placeholder="Description"
                      value={l.INV_DESC || ""} onChange={(e) => change(l._key, { INV_DESC: e.target.value })} />
                  </td>
                  <td className={cell}>{number("QUANTITY")}</td>
                  <td className={cell}>{number("BILL_RATE")}</td>
                  <td className={`${cell} text-right font-mono font-bold`}>{money(num(l.BILL))}</td>
                  <td className={`${cell} bg-amber-50`}>{number("COST_RATE")}</td>
                  <td className={`${cell} text-right font-mono font-bold bg-amber-50`}>{money(num(l.COST))}</td>
                  <td className={cell}>{select("TRANSPORTER_CODE", transporters, "TRANSPORTER_CODE", "TRANSPORTER_NAME")}</td>
                  <td className={cell}>{select("FROM_POINT", locations, "POINT_CODE", "POINT_NAME")}</td>
                  <td className={cell}>{select("TO_POINT", locations, "POINT_CODE", "POINT_NAME")}</td>
                  <td className={cell}>{number("TX_COMPNT_PERC_1")}</td>
                  <td className={`${cell} text-center font-mono text-rose-800`}>{l.CONSOLIDATED_INVNO || "—"}</td>
                  <td className={`${cell} text-center`}>
                    <button type="button" title="Remove line" disabled={locked} className="p-1 text-slate-400 hover:text-rose-600"
                      onClick={() => { setLines((all) => all.filter((x) => x._key !== l._key)); setDirty(true); }}>
                      <Trash2 size={14} />
                    </button>
                  </td>
                </tr>
              );
            })}
            {!lines.length && status === "ready" && (
              <tr><td colSpan={13} className="py-8 text-center text-slate-400">No activities yet. Click Add Line.</td></tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="flex flex-wrap justify-end gap-6 px-4 py-2 bg-slate-900 text-white text-xs font-semibold">
        <span>INCOME: {money(total("BILL"))}</span>
        <span>SALES TAX: {money(total("TX_COMPNT_LCURAMT_1"))}</span>
        <span>COST: {money(total("COST"))}</span>
        <span>PROFIT: {money(total("BILL") - total("COST"))}</span>
      </div>
    </div>
  );
}