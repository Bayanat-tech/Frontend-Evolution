import { KeyboardEvent, useEffect, useState } from "react";
import { Edit2, Plus, Save, Trash2, X } from "lucide-react";
import { Button } from "../../components/ui/Button";
import { procBuildDynamicSqlCommonBase } from "../../api/wms";

/*
 * Company Master > "Add Designations" tab.
 * Maintains HR_DUTY_IN_CHARGE for the company being edited.
 * All calls go through the common route POST /api/wms/common/proc_build_dynamic_sql_common
 * -> PROC_BUILD_DYNAMIC_SQL_COMMON -> branch HR_DUTY_IN_CHARGE_ -> PROC_BUILD_DYNAMIC_HR_DUTY_IN_CHARGE.
 */

/* ------------------------------------------------------------------ */
/*  API (common route) — payloads match PROC_BUILD_DYNAMIC_HR_DUTY_IN_CHARGE */
/* ------------------------------------------------------------------ */
/*
 *  GET  { parameter: "HR_DUTY_IN_CHARGE_GET", loginid, code1: company }
 *  INS  { parameter: "HR_DUTY_IN_CHARGE_INS", loginid, code1: company, code2: position,
 *         code3: assigned user, code4: "USER_NAME|DESIGNATION" }
 *  UPD  same as INS + number1: doc no
 *  DEL  { parameter: "HR_DUTY_IN_CHARGE_DEL", loginid, code1: company, number1: doc no }
 *
 *  The proc has only code1..code4, so code4 carries user name and designation joined by "|".
 *  loginid is saved as ASSIGNED_BY.
 */

type DutyInChargeRow = {
  docNo: string;
  position: string;
  assignedUser: string;
  userName: string;
  designation: string;
  assignedBy: string;
  assignedOn: string;
};

type DutyInChargeInput = {
  companyCode: string;
  loginId: string;
  position: string;
  assignedUser: string;
  userName: string;
  designation: string;
};

type CommonParams = Parameters<typeof procBuildDynamicSqlCommonBase>[0];

const SEP = "|";

/** "|" separates user name and designation in code4, so it can't appear inside a value. */
const clean = (value?: string) => String(value ?? "").replace(/\|/g, "/").trim();

const readCol = (row: Record<string, unknown>, key: string) => {
  const value = row[key] ?? row[key.toLowerCase()];
  return value === null || value === undefined ? "" : String(value);
};

/** "ORA-20004: Position X is already assigned... ORA-06512: at ..." -> "Position X is already assigned..." */
function toError(error: unknown, fallback: string) {
  const text = error instanceof Error ? error.message : String(error ?? "");
  const match = text.match(/ORA-20\d{3}:\s*([^\n]+)/);
  const message = match ? match[1].split(/\s*ORA-\d{5}/)[0].trim() : text;
  return new Error(message || fallback);
}

async function callCommon(params: CommonParams, fallback: string) {
  try {
    return (await procBuildDynamicSqlCommonBase(params)) as Record<string, unknown>[];
  } catch (error) {
    throw toError(error, fallback);
  }
}

function toDocNumber(docNo: string) {
  const value = Number(docNo);
  if (!docNo || !Number.isFinite(value)) throw new Error(`Invalid doc no "${docNo}"`);
  return value;
}

/** code1..code3 + code4 ("USER_NAME|DESIGNATION") shared by create and edit */
const writeParams = (input: DutyInChargeInput) => ({
  loginid: input.loginId,
  code1: input.companyCode,
  code2: clean(input.position).toUpperCase(),
  code3: clean(input.assignedUser),
  code4: `${clean(input.userName)}${SEP}${clean(input.designation)}`,
});

async function getDutyInCharge(companyCode: string, loginId: string): Promise<DutyInChargeRow[]> {
  const rows = await callCommon(
    { parameter: "HR_DUTY_IN_CHARGE_GET", loginid: loginId, code1: companyCode },
    "Unable to load designations",
  );
  return (rows || []).map((row) => ({
    docNo: readCol(row, "DOC_NO"),
    position: readCol(row, "ASSIGNED_POSITION"),
    assignedUser: readCol(row, "ASSIGNED_USER"),
    userName: readCol(row, "USER_NAME"),
    designation: readCol(row, "USER_DESIGNATION"),
    assignedBy: readCol(row, "ASSIGNED_BY"),
    assignedOn: readCol(row, "ASSIGNED_ON"),
  }));
}

/** create — returns the new DOC_NO */
async function insertDutyInCharge(input: DutyInChargeInput): Promise<string> {
  const rows = await callCommon(
    { parameter: "HR_DUTY_IN_CHARGE_INS", ...writeParams(input) },
    "Unable to add designation",
  );
  return rows?.[0] ? readCol(rows[0], "DOC_NO") : "";
}

/** edit — same payload as create + number1 = doc no */
async function updateDutyInCharge(docNo: string, input: DutyInChargeInput): Promise<void> {
  await callCommon(
    { parameter: "HR_DUTY_IN_CHARGE_UPD", ...writeParams(input), number1: toDocNumber(docNo) },
    "Unable to update designation",
  );
}

async function deleteDutyInCharge(companyCode: string, loginId: string, docNo: string): Promise<void> {
  await callCommon(
    { parameter: "HR_DUTY_IN_CHARGE_DEL", loginid: loginId, code1: companyCode, number1: toDocNumber(docNo) },
    "Unable to delete designation",
  );
}

/* ------------------------------------------------------------------ */
/*  Tab                                                                */
/* ------------------------------------------------------------------ */

type Draft = { position: string; assignedUser: string; userName: string; designation: string };

type Props = {
  companyCode: string;
  loginId: string;
  editMode: boolean;
  disabled?: boolean;
  onNotice: (notice: { type: "success" | "error"; message: string } | null) => void;
};

const inputClass =
  "h-7 w-full rounded-md border border-slate-200 bg-white px-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#00378C] focus:outline-none focus:ring-1 focus:ring-[#00378C]/30 disabled:bg-slate-50 disabled:text-slate-500";

const EMPTY: Draft = { position: "", assignedUser: "", userName: "", designation: "" };

const errorText = (error: unknown, fallback: string) => (error instanceof Error && error.message ? error.message : fallback);

function Label({ text, required }: { text: string; required?: boolean }) {
  return (
    <span className="mb-0.5 text-left text-[11px] font-medium text-slate-600">
      {text}
      {required && <span className="ml-0.5 text-red-500">*</span>}
    </span>
  );
}

export function CompanyDesignationsTab({ companyCode, loginId, editMode, disabled, onNotice }: Props) {
  const [rows, setRows] = useState<DutyInChargeRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [draft, setDraft] = useState<Draft>(EMPTY);
  const [editingDoc, setEditingDoc] = useState<string | null>(null);

  const company = companyCode.trim().toUpperCase();
  const ready = editMode && Boolean(company);
  const locked = Boolean(disabled) || busy;

  const load = async () => {
    if (!ready) return;
    setLoading(true);
    try {
      setRows(await getDutyInCharge(company, loginId));
    } catch (error) {
      onNotice({ type: "error", message: errorText(error, "Unable to load designations") });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [company, ready]);

  const resetDraft = () => {
    setDraft(EMPTY);
    setEditingDoc(null);
  };

  const setField = (key: keyof Draft, value: string) => setDraft((current) => ({ ...current, [key]: value }));

  const save = async () => {
    const position = draft.position.trim().toUpperCase();
    if (!position || !draft.userName.trim()) {
      onNotice({ type: "error", message: "Position and User Name are required" });
      return;
    }
    // same rule as the procedure: one person in charge per position
    const clash = rows.find((row) => row.position.trim().toUpperCase() === position && row.docNo !== editingDoc);
    if (clash) {
      onNotice({ type: "error", message: `Position ${position} is already assigned to ${clash.assignedUser || clash.userName}` });
      return;
    }

    const input = { companyCode: company, loginId, ...draft, position };
    setBusy(true);
    onNotice(null);
    try {
      if (editingDoc) {
        await updateDutyInCharge(editingDoc, input);
        onNotice({ type: "success", message: `${position} updated` });
      } else {
        await insertDutyInCharge(input);
        onNotice({ type: "success", message: `${position} added` });
      }
      resetDraft();
      await load();
    } catch (error) {
      onNotice({ type: "error", message: errorText(error, "Unable to save designation") });
    } finally {
      setBusy(false);
    }
  };

  const remove = async (row: DutyInChargeRow) => {
    if (!window.confirm(`Delete ${row.position} (${row.assignedUser || row.userName})?`)) return;
    setBusy(true);
    onNotice(null);
    try {
      await deleteDutyInCharge(company, loginId, row.docNo);
      if (editingDoc === row.docNo) resetDraft();
      onNotice({ type: "success", message: `${row.position} deleted` });
      await load();
    } catch (error) {
      onNotice({ type: "error", message: errorText(error, "Unable to delete designation") });
    } finally {
      setBusy(false);
    }
  };

  // this tab sits inside the company <form>: Enter saves the row instead of submitting the company
  const onEnter = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key !== "Enter") return;
    event.preventDefault();
    void save();
  };

  if (!ready) {
    return (
      <div className="rounded-md border border-dashed border-slate-300 bg-slate-50/70 px-3 py-6 text-center text-sm text-slate-500">
        Save the company first, then open it again to add designations.
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {/* ---------- entry row ---------- */}
      <div className="grid grid-cols-1 items-end gap-x-4 gap-y-3 sm:grid-cols-2 lg:grid-cols-[1fr_1.4fr_1fr_1.4fr_auto]">
        <label className="flex flex-col">
          <Label text="Position" required />
          <input
            className={inputClass}
            maxLength={50}
            value={draft.position}
            disabled={locked}
            placeholder="e.g. FIN_MAN"
            onChange={(event) => setField("position", event.target.value.toUpperCase())}
            onKeyDown={onEnter}
          />
        </label>
        <label className="flex flex-col">
          <Label text="Assigned User" />
          <input
            className={inputClass}
            maxLength={50}
            value={draft.assignedUser}
            disabled={locked}
            placeholder="e.g. Sibu Mathew"
            onChange={(event) => setField("assignedUser", event.target.value)}
            onKeyDown={onEnter}
          />
        </label>
        <label className="flex flex-col">
          <Label text="User Name" required />
          <input
            className={inputClass}
            maxLength={50}
            value={draft.userName}
            disabled={locked}
            placeholder="e.g. SIBU"
            onChange={(event) => setField("userName", event.target.value)}
            onKeyDown={onEnter}
          />
        </label>
        <label className="flex flex-col">
          <Label text="Designation" />
          <input
            className={inputClass}
            maxLength={50}
            value={draft.designation}
            disabled={locked}
            placeholder="e.g. Finance Manager"
            onChange={(event) => setField("designation", event.target.value)}
            onKeyDown={onEnter}
          />
        </label>
        <div className="flex items-center gap-1.5">
          <Button
            type="button"
            onClick={() => void save()}
            disabled={locked}
            className="h-7 gap-1 rounded-md bg-[#00378C] px-3 text-xs font-semibold text-white shadow-sm hover:bg-[#002d72]"
          >
            {editingDoc ? <Save size={13} /> : <Plus size={13} />} {editingDoc ? "Update" : "Add"}
          </Button>
          {editingDoc && (
            <Button
              type="button"
              variant="outline"
              size="icon"
              onClick={resetDraft}
              disabled={locked}
              title="Cancel edit"
              aria-label="Cancel edit"
              className="h-7 w-7 rounded-md"
            >
              <X size={14} />
            </Button>
          )}
        </div>
      </div>

      {/* ---------- list ---------- */}
      <div className="overflow-x-auto rounded-md border border-slate-200">
        <table className="w-full min-w-[820px] text-left text-sm">
          <thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-3 py-1.5">Doc No</th>
              <th className="px-3 py-1.5">Position</th>
              <th className="px-3 py-1.5">Assigned User</th>
              <th className="px-3 py-1.5">User Name</th>
              <th className="px-3 py-1.5">Designation</th>
              <th className="px-3 py-1.5">Assigned By</th>
              <th className="px-3 py-1.5">Assigned On</th>
              <th className="w-24 px-3 py-1.5 text-center">Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={8} className="px-3 py-4 text-center text-xs text-slate-500">Loading designations...</td>
              </tr>
            ) : rows.length === 0 ? (
              <tr>
                <td colSpan={8} className="px-3 py-4 text-center text-xs text-slate-500">No designations yet for {company}</td>
              </tr>
            ) : (
              rows.map((row) => (
                <tr
                  key={row.docNo || `${row.position}-${row.userName}`}
                  className={`border-t border-slate-100 ${editingDoc === row.docNo ? "bg-[#eff6ff]" : ""}`}
                >
                  <td className="px-3 py-1.5 text-slate-500">{row.docNo}</td>
                  <td className="px-3 py-1.5 font-semibold text-[#00378C]">{row.position}</td>
                  <td className="px-3 py-1.5 text-slate-800">{row.assignedUser}</td>
                  <td className="px-3 py-1.5 text-slate-800">{row.userName}</td>
                  <td className="px-3 py-1.5 text-slate-800">{row.designation}</td>
                  <td className="px-3 py-1.5 text-slate-500">{row.assignedBy}</td>
                  <td className="px-3 py-1.5 text-slate-500">{row.assignedOn}</td>
                  <td className="px-3 py-1.5">
                    <div className="flex items-center justify-center gap-1">
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        disabled={locked || !row.docNo}
                        title="Edit"
                        className="h-7 w-7 rounded-md text-slate-600 hover:bg-[#eff6ff] hover:text-[#00378C]"
                        onClick={() => {
                          setEditingDoc(row.docNo);
                          setDraft({
                            position: row.position,
                            assignedUser: row.assignedUser,
                            userName: row.userName,
                            designation: row.designation,
                          });
                        }}
                      >
                        <Edit2 size={15} />
                      </Button>
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        disabled={locked || !row.docNo}
                        title="Delete"
                        className="h-7 w-7 rounded-md text-red-700 hover:bg-red-50 hover:text-red-800"
                        onClick={() => void remove(row)}
                      >
                        <Trash2 size={15} />
                      </Button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      <p className="m-0 text-left text-[11px] text-slate-500">
        Rows save on their own when you click Add / Update. The Save button at the top only saves the company details.
      </p>
    </div>
  );
}