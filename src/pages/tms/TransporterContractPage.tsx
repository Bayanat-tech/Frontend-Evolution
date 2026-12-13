import { useEffect, useState } from "react";
import { Save, Plus, Trash2 } from "lucide-react";
import { getDynamicLookup, getLookupValue } from "../../api/lookups";
import { Button } from "../../components/ui/Button";
import { AutoDismissAlert } from "../../components/ui/AutoDismissAlert";
import { useAuth } from "../../state/AuthContext";

type ContractRow = {
  act_code: string;
  activity: string;
  group_code: string;
  amount: number;
  cost: number;
  wip_code: string;
  income_code: string;
  freeze_flag: string;
};

type Transporter = { code: string; name: string };
type Notice = { type: "success" | "error"; message: string } | null;

const str = (v: unknown) => (v == null ? "" : String(v));
const num = (v: unknown) => {
  const x = Number(v);
  return Number.isFinite(x) ? x : 0;
};

export default function TransporterContractPage() {
  const { user } = useAuth();
  const company = user?.company_code || "";
  const loginid = user?.loginid || "";

  const [transporters, setTransporters] = useState<Transporter[]>([]);
  const [transporter, setTransporter] = useState("");
  const [rows, setRows] = useState<ContractRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<Notice>(null);

  // Transporter dropdown
  useEffect(() => {
    (async () => {
      try {
        const data = await getDynamicLookup({
          parameter: "TMS_TRANSPORTER_LIST",
          loginid,
          code1: company,
        });
        setTransporters(
          data.map((r) => ({
            code: str(getLookupValue(r, "TRANSPORTER_CODE")),
            name: str(getLookupValue(r, "TRANSPORTER_NAME")),
          })),
        );
      } catch (e) {
        setNotice({ type: "error", message: (e as Error).message });
      }
    })();
  }, [company, loginid]);

  // Contract rows when transporter changes
  useEffect(() => {
    if (!transporter) {
      setRows([]);
      return;
    }
    (async () => {
      setLoading(true);
      try {
        const data = await getDynamicLookup({
          parameter: "TMS_TRANSPORTER_CONTRACT",
          loginid,
          code1: company,
          code2: transporter,
        });
        setRows(
          data.map((r) => ({
            act_code: str(getLookupValue(r, "ACT_CODE")),
            activity: str(getLookupValue(r, "ACTIVITY")),
            group_code: str(getLookupValue(r, "ACTIVITY_GROUP_CODE")),
            amount: num(getLookupValue(r, "BILL_AMOUNT")),
            cost: num(getLookupValue(r, "COST")),
            wip_code: str(getLookupValue(r, "WIP_CODE")),
            income_code: str(getLookupValue(r, "INCOME_CODE")),
            freeze_flag: str(getLookupValue(r, "FREEZE_FLAG")) || "N",
          })),
        );
      } catch (e) {
        setRows([]);
        setNotice({ type: "error", message: (e as Error).message });
      } finally {
        setLoading(false);
      }
    })();
  }, [transporter, company, loginid]);

  // "Populate Activity": add transport activities not already in the contract
  const populateActivity = async () => {
    if (!transporter) {
      setNotice({ type: "error", message: "Select a transporter first" });
      return;
    }
    try {
      const data = await getDynamicLookup({
        parameter: "TMS_TRANS_ACTIVITIES_MST",
        loginid,
        code1: company,
      });
      const existing = new Set(rows.map((r) => r.act_code));
      const added: ContractRow[] = data
        .map((r) => ({
          act_code: str(getLookupValue(r, "ACTIVITY_CODE")),
          activity: str(getLookupValue(r, "ACTIVITY")),
          group_code: str(getLookupValue(r, "ACTIVITY_GROUP_CODE")),
          amount: num(getLookupValue(r, "BILL")),
          cost: 0,
          wip_code: "",
          income_code: str(getLookupValue(r, "INCOME_CODE")),
          freeze_flag: "N",
        }))
        .filter((r) => r.act_code && !existing.has(r.act_code));
      setRows((prev) => [...prev, ...added]);
      setNotice({ type: "success", message: `${added.length} activities added` });
    } catch (e) {
      setNotice({ type: "error", message: (e as Error).message });
    }
  };

  const setAmount = (index: number, value: string) =>
    setRows((prev) => prev.map((r, i) => (i === index ? { ...r, amount: num(value) } : r)));

  const removeRow = (index: number) =>
    setRows((prev) => prev.filter((_, i) => i !== index));

  const save = async () => {
    if (!transporter) {
      setNotice({ type: "error", message: "Select a transporter first" });
      return;
    }
    const bad = rows.find((r) => !r.act_code || r.amount < 0);
    if (bad) {
      setNotice({ type: "error", message: "Code is required and Amount cannot be negative" });
      return;
    }
    setSaving(true);
    try {
      await saveContract(company, loginid, transporter, rows);
      setNotice({ type: "success", message: "Contract saved" });
    } catch (e) {
      setNotice({ type: "error", message: (e as Error).message });
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="grid gap-2 p-1">
      <div className="flex items-center justify-between rounded-lg bg-blue-100 px-3 py-2">
        <h1 className="m-0 text-lg font-bold text-emerald-800">Transporter Contract</h1>
        <div className="flex gap-2">
          <Button type="button" variant="outline" onClick={populateActivity} className="h-8 gap-1.5 text-xs font-semibold">
            <Plus size={14} /> Populate Activity
          </Button>
          <Button
            type="button"
            onClick={save}
            disabled={saving || !transporter}
            className="h-8 gap-1.5 bg-[#00378C] text-xs font-semibold text-white hover:bg-[#002d72]"
          >
            <Save size={14} /> {saving ? "Saving..." : "Save"}
          </Button>
        </div>
      </div>

      <AutoDismissAlert notice={notice} onClose={() => setNotice(null)} />

      <div className="flex flex-wrap items-center gap-3 rounded-lg border bg-white p-3">
        <label className="text-sm font-medium">
          Transporter <span className="text-red-600">*</span>
        </label>
        <select
          value={transporter}
          onChange={(e) => setTransporter(e.target.value)}
          className="h-8 min-w-[320px] rounded border px-2 text-sm"
        >
          <option value="">Select transporter...</option>
          {transporters.map((t) => (
            <option key={t.code} value={t.code}>
              {t.code} - {t.name}
            </option>
          ))}
        </select>
      </div>

      <div className="overflow-auto rounded-lg border bg-white" style={{ maxHeight: "calc(100dvh - 260px)" }}>
        <table className="w-full border-collapse text-sm">
          <thead className="sticky top-0 bg-slate-100">
            <tr>
              <th className="w-16 border px-2 py-1.5 text-left">Sr.No.</th>
              <th className="w-32 border px-2 py-1.5 text-left">Code *</th>
              <th className="border px-2 py-1.5 text-left">Description</th>
              <th className="w-36 border px-2 py-1.5 text-right">Amount *</th>
              <th className="w-32 border px-2 py-1.5 text-left">Group Code</th>
              <th className="w-14 border px-2 py-1.5" />
            </tr>
          </thead>
          <tbody>
            {loading && (
              <tr><td colSpan={6} className="p-4 text-center text-slate-500">Loading...</td></tr>
            )}
            {!loading && rows.length === 0 && (
              <tr>
                <td colSpan={6} className="p-4 text-center text-slate-500">
                  {transporter ? "No contract rows. Use Populate Activity." : "Select a transporter"}
                </td>
              </tr>
            )}
            {rows.map((r, i) => (
              <tr key={r.act_code} className="hover:bg-slate-50">
                <td className="border px-2 py-1">{i + 1}</td>
                <td className="border px-2 py-1 font-medium">{r.act_code}</td>
                <td className="border px-2 py-1">{r.activity}</td>
                <td className="border px-1 py-0.5">
                  <input
                    type="number"
                    min={0}
                    value={r.amount}
                    onChange={(e) => setAmount(i, e.target.value)}
                    className="h-7 w-full rounded border px-2 text-right"
                  />
                </td>
                <td className="border px-2 py-1">{r.group_code}</td>
                <td className="border px-1 py-0.5 text-center">
                  <button type="button" onClick={() => removeRow(i)} title="Remove" className="text-slate-500 hover:text-red-600">
                    <Trash2 size={15} />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

// Save is not connected yet: it needs a save procedure for MS_ACTIVITY_TRANSPORTER.
async function saveContract(
  _company: string,
  _loginid: string,
  _transporter: string,
  _rows: ContractRow[],
): Promise<void> {
  throw new Error("Save procedure is not connected yet.");
}