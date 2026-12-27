import { Briefcase, FileText, ListChecks } from "lucide-react";
import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from "react";
import { getDynamicLookup } from "../../api/lookups";
import { useToast } from "../../components/ui/AlertToast";
import { Field, SectionPanel } from "../../components/ui/Formblocks";
import { ParamLookup } from "../../components/ui/HrLookups";
import { Input } from "../../components/ui/Input";
import { useAuth } from "../../state/AuthContext";
import { insUpdHrApptLetter } from "../../api/wms";

export type ApptLetterFormHandle = {
  save: () => Promise<void>;
};

export type FormMode = "add" | "edit" | "view";

export type PayUnitRow = {
  _rowId: string;
  pay_comp_id: string;
  pay_comp_desc: string;
  pay_comp_amt: number;
  currency: string;
};

export type THrApptLetter = {
  doc_no?: number | string;
  doc_type?: string;
  doc_date?: string;
  emp_code?: string;
  emp_id?: string;
  emp_name?: string;
  desig?: string;
  dept_code?: string;
  appoint_date?: string;
  ppt_no?: string;
  remarks?: string;
  signatory_name?: string;
  signatory_position?: string;
  payComponents?: PayUnitRow[];
};

type Props = {
  mode: FormMode;
  existingData?: Partial<THrApptLetter> | null;
  onClose: (shouldRefetch?: boolean) => void;
};

type EmpDetail = {
  emp_code: string;
  emp_id: string;
  emp_name: string;
  desig: string;
  dept_code: string;
  join_date: string;
  ppt_no: string;
};

// ── Helpers ──────────────────────────────────────────────────────────────────

const MAX_EARNINGS = 7;

const DEFAULT_DOC_TYPE = "APPT"; // TODO: confirm the real DOC_TYPE value
const DEFAULT_REMARKS =
  "WITH REFERENCE TO THE OFFER LETTER AND THE JOINING REPORT THE BELOW EMPLOYEE HAS BEEN APPOINTED BY AMLS WITH FOLLOWING DETAILS.";

/* Login user se naam / designation (sirf naye document ke liye).
   Keys alag hon to yahin badlein. Check: console.log("auth user:", user) */
const getUserName = (user?: any): string =>
  String(user?.name ?? user?.full_name ?? user?.username ?? "");
const getUserDesignation = (user?: any): string =>
  String(user?.designation ?? user?.desg_name ?? "");

const normalizeKey = (k: string) => k.toLowerCase().replace(/[_\s]/g, "");

const pick = (obj: Record<string, unknown>, ...aliases: string[]): unknown => {
  if (!obj) return undefined;
  const wanted = aliases.map(normalizeKey);
  for (const rawKey of Object.keys(obj)) {
    if (wanted.includes(normalizeKey(rawKey))) {
      const v = obj[rawKey];
      if (v !== undefined && v !== null && v !== "") return v;
    }
  }
  return undefined;
};

const toRows = (res: unknown): Record<string, unknown>[] => {
  if (Array.isArray(res)) return res as Record<string, unknown>[];
  const inner = (res as { data?: unknown } | null)?.data;
  return Array.isArray(inner) ? (inner as Record<string, unknown>[]) : [];
};

function toDate(value: unknown): string {
  if (!value) return "";
  const date = new Date(String(value).trim());
  return Number.isNaN(date.getTime()) ? "" : date.toISOString().slice(0, 10);
}

const today = () => new Date().toISOString().slice(0, 10);

const EMPTY: THrApptLetter = {
  doc_no: undefined,
  doc_type: DEFAULT_DOC_TYPE,
  doc_date: "",
  emp_code: "",
  emp_id: "",
  emp_name: "",
  desig: "",
  dept_code: "",
  appoint_date: "",
  ppt_no: "",
  remarks: DEFAULT_REMARKS,
  signatory_name: "",
  signatory_position: "",
  payComponents: [],
};

// `user` sirf add mode mein use hota hai
const buildInitial = (
  mode: FormMode,
  existing?: Partial<THrApptLetter> | null,
  user?: any,
): THrApptLetter =>
  mode !== "add" && existing
    ? {
        ...EMPTY,
        ...existing,
        doc_type: existing.doc_type || DEFAULT_DOC_TYPE,
        doc_date: toDate(existing.doc_date),
        appoint_date: toDate(existing.appoint_date),
      }
    : {
        ...EMPTY,
        doc_date: today(),
        signatory_name: getUserName(user),
        signatory_position: getUserDesignation(user),
      };

const fmtAmount = (n: number) =>
  n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** Rebuild pay rows from the EARNING_n / EARNING_n_AMT columns of a saved record */
export const earningsFromRecord = (r: Record<string, unknown>): PayUnitRow[] => {
  const out: PayUnitRow[] = [];
  for (let i = 1; i <= MAX_EARNINGS; i++) {
    const desc = pick(r, `earning_${i}`);
    const amt = Number(pick(r, `earning_${i}_amt`) ?? 0);
    if (desc === undefined && !amt) continue;
    out.push({
      _rowId: `saved_${i}`,
      pay_comp_id: String(desc ?? ""),
      pay_comp_desc: String(desc ?? ""),
      pay_comp_amt: amt,
      currency: "",
    });
  }
  return out;
};

// ── Form ─────────────────────────────────────────────────────────────────────

export const AddHrAppointmentLetterForm = forwardRef<ApptLetterFormHandle, Props>(
  function AddHrAppointmentLetterForm({ mode, existingData, onClose }, ref) {
    const { user } = useAuth();
    const { toast } = useToast();
    const loginid = user?.loginid ?? "";
    const companyCode = user?.company_code ?? "";
    const readonly = mode === "view";
    const isEdit = mode === "edit";

    const [form, setForm] = useState<THrApptLetter>(() =>
      buildInitial(mode, existingData, user),
    );
    const [payUnits, setPayUnits] = useState<PayUnitRow[]>(() => {
      if (mode === "add") return [];
      if (existingData?.payComponents?.length) {
        return existingData.payComponents.map((r, i) => ({
          ...r,
          _rowId: r._rowId || `existing_${i}`,
        }));
      }
      return earningsFromRecord((existingData ?? {}) as Record<string, unknown>);
    });
    const [payUnitsLoading, setPayUnitsLoading] = useState(false);
    const [empList, setEmpList] = useState<EmpDetail[]>([]);
    const [errors, setErrors] = useState<{ doc_date?: string; emp_code?: string }>({});

    const payUnitReq = useRef(0); // guards against out-of-order responses

    // Add mode: agar user object form banne ke baad load ho, to khali signatory fields bhar do
    useEffect(() => {
      if (mode !== "add" || !user) return;
      setForm((prev) => ({
        ...prev,
        signatory_name: prev.signatory_name || getUserName(user),
        signatory_position: prev.signatory_position || getUserDesignation(user),
      }));
    }, [mode, user]);

    const baseParams = useCallback(
      (parameter: string, code2 = "") => ({
        parameter,
        loginid,
        code1: companyCode,
        code2,
        code3: "",
        code4: "",
        number1: 0, number2: 0, number3: 0, number4: 0,
        date1: null, date2: null, date3: null, date4: null,
      }),
      [loginid, companyCode],
    );

    useEffect(() => {
      const load = async () => {
        try {
          const res = await getDynamicLookup(baseParams("HR_CAM_APP_LETTER_EMPDETAILS"));
          setEmpList(
            toRows(res).map((r) => ({
              emp_code: String(pick(r, "employee_code", "emp_code") ?? ""),
              emp_id: String(pick(r, "employee_id", "emp_id") ?? ""),
              emp_name: String(pick(r, "emp_name", "employee_name", "rpt_name") ?? ""),
              desig: String(pick(r, "desgnation", "desig", "desg_code", "designation") ?? ""),
              dept_code: String(pick(r, "dept", "dept_code") ?? ""),
              join_date: String(pick(r, "join_date", "joining_date") ?? ""),
              ppt_no: String(pick(r, "ppt_no", "passport_no") ?? ""),
            })),
          );
        } catch {
          // lookup still works; auto-fill just won't happen
        }
      };
      void load();
    }, [baseParams]);

    // ── Employee pay units (keyed by employee_id) ──────────────────────────
    const loadPayUnits = useCallback(
      async (empId: string) => {
        const reqId = ++payUnitReq.current;
        if (!empId) {
          setPayUnits([]);
          return;
        }
        setPayUnitsLoading(true);
        try {
          const res = await getDynamicLookup(
            baseParams("MST_HR_EMPLOYEE_APPTDET_PAY_UNITS", empId),
          );
          if (reqId !== payUnitReq.current) return;

        const mapped = toRows(res)
        .filter((r) => String(pick(r, "pay_comp_earn_ded") ?? "E").toUpperCase() === "E")
        .map((r, i) => ({
            _rowId: `pu_${i}`,
            pay_comp_id: String(pick(r, "pay_unit_code", "pay_comp_id", "pay_unit_id") ?? "").trim(),
            pay_comp_desc: String(
            pick(r, "pay_unit_name", "pay_comp_desc", "pay_unit_desc", "pay_comp_name") ?? "",
            ).trim(),
            pay_comp_amt: Number(pick(r, "amount", "pay_comp_amt", "amt") ?? 0),
            currency: String(pick(r, "curr_code", "currency", "curr") ?? "").trim(),
        }))
        .filter((r) => r.pay_comp_id || r.pay_comp_desc);

          if (mapped.length > MAX_EARNINGS) {
            toast.warning(
              `Employee has ${mapped.length} pay components; only the first ${MAX_EARNINGS} will be saved`,
            );
          }
          setPayUnits(mapped.slice(0, MAX_EARNINGS));
        } catch (error) {
          if (reqId !== payUnitReq.current) return;
          setPayUnits([]);
          toast.error(error instanceof Error ? error.message : "Unable to load pay components");
        } finally {
          if (reqId === payUnitReq.current) setPayUnitsLoading(false);
        }
      },
      [baseParams, toast],
    );

    const set = (field: keyof THrApptLetter, value: unknown) =>
      setForm((prev) => ({ ...prev, [field]: value }));

    const handleEmployeeChange = (empCode: string) => {
      const e = empList.find((r) => r.emp_code === empCode);
      const empId = e?.emp_id || empCode; // fall back to the code if no separate ID

      setForm((prev) => ({
        ...prev,
        emp_code: empCode,
        emp_id: empCode ? empId : "",
        emp_name: e?.emp_name ?? "",
        desig: e?.desig ?? "",
        dept_code: e?.dept_code ?? "",
        appoint_date: toDate(e?.join_date),
        ppt_no: e?.ppt_no ?? "",
      }));
      setErrors((p) => ({ ...p, emp_code: undefined }));
      void loadPayUnits(empCode ? empId : "");
    };

    const lockClass = readonly ? "pointer-events-none opacity-70" : "";

    const text = (key: keyof THrApptLetter, type: "text" | "date" = "text") => ({
      type,
      disabled: readonly,
      value: String(form[key] ?? ""),
      onChange: (e: React.ChangeEvent<HTMLInputElement>) => set(key, e.target.value),
    });

    const totalAmount = payUnits.reduce((s, r) => s + (Number(r.pay_comp_amt) || 0), 0);

    // ── Validation ─────────────────────────────────────────────────────────
    const validate = (): string | null => {
      const next: typeof errors = {};
      if (!form.doc_date) next.doc_date = "Doc Date is required";
      if (!form.emp_code?.toString().trim()) next.emp_code = "Employee Code is required";
      setErrors(next);
      return Object.values(next)[0] ?? null;
    };

    // ── Save ───────────────────────────────────────────────────────────────
    const handleSubmit = async () => {
      const error = validate();
      if (error) {
        toast.warning(error);
        return;
      }
      if (payUnits.length > MAX_EARNINGS) {
        toast.warning(`Only ${MAX_EARNINGS} pay components can be saved`);
        return;
      }

      // flatten pay units into EARNING_1..7 / EARNING_1_AMT..7_AMT
      const earnings: Record<string, string | number | undefined> = {};
      for (let i = 1; i <= MAX_EARNINGS; i++) {
        const row = payUnits[i - 1];
        earnings[`earning_${i}`] = row ? row.pay_comp_desc || row.pay_comp_id : undefined;
        earnings[`earning_${i}_amt`] = row ? Number(row.pay_comp_amt) || 0 : undefined;
      }

      try {
        await insUpdHrApptLetter({
          company_code: companyCode,
          doc_no: form.doc_no ? Number(form.doc_no) : undefined,
          doc_type: form.doc_type || DEFAULT_DOC_TYPE,
          doc_date: form.doc_date || undefined,
          employee_code: form.emp_code || undefined,
          employee_id: form.emp_id ? String(form.emp_id) : undefined,
          rpt_name: form.emp_name || undefined,
          desgnation: form.desig || undefined,
          dept: form.dept_code || undefined,
          appoint_date: form.appoint_date || undefined,
          ppt_no: form.ppt_no || undefined,
          remarks: form.remarks || undefined,
          ...earnings,
          signatory_name: form.signatory_name || undefined,
          signatory_position: form.signatory_position || undefined,
          user_id: loginid,
        });
        toast.success(
          isEdit
            ? "Appointment letter updated successfully"
            : "Appointment letter saved successfully",
        );
        onClose(true);
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "Unable to save appointment letter");
      }
    };

    useImperativeHandle(ref, () => ({ save: handleSubmit }));

    // ── Render ─────────────────────────────────────────────────────────────
    return (
      <div className="freight-workspace-ui freight-dense-form freight-ui-standard flex flex-col gap-2">
        <SectionPanel title="Document Information" icon={FileText}>
          <div className="grid gap-3 md:grid-cols-4">
            <Field label="Doc No">
              <Input disabled value={String(form.doc_no ?? "Autogenerated")} />
            </Field>
            <Field label="Doc Date" required error={errors.doc_date}>
              <Input {...text("doc_date", "date")} />
            </Field>
            <Field label="Employee Code" required error={errors.emp_code}>
              <div className={lockClass}>
                <ParamLookup
                  parameter="HR_CAM_APP_LETTER_EMPDETAILS"
                  valueField="employee_code"
                  descField="rpt_name"
                  descHeader="Employee"
                  value={String(form.emp_code ?? "")}
                  onChange={(v) => handleEmployeeChange(String(v ?? ""))}
                />
              </div>
            </Field>
            <Field label="Employee Name">
              <Input disabled value={form.emp_name ?? ""} />
            </Field>
          </div>
        </SectionPanel>

        <SectionPanel title="Appointment Details" icon={Briefcase}>
          <div className="grid gap-3 md:grid-cols-4">
            <Field label="Designation">
              <div className={lockClass}>
                <ParamLookup
                  parameter="MS_EMP_HR_EMPLOYEE_DESIGNATION"
                  valueField="desg_code"
                  descField="desg_name"
                  descHeader="Designation"
                  value={form.desig ?? ""}
                  onChange={(v) => set("desig", String(v ?? ""))}
                />
              </div>
            </Field>
            <Field label="Dept">
              <div className={lockClass}>
                <ParamLookup
                  parameter="HR_DROPDOWN_MS_DEPARTMENT"
                  valueField="dept_code"
                  descField="dept_name"
                  descHeader="Department"
                  value={form.dept_code ?? ""}
                  onChange={(v) => set("dept_code", String(v ?? ""))}
                />
              </div>
            </Field>
            <Field label="Appoint Date">
              <Input {...text("appoint_date", "date")} />
            </Field>
            <Field label="Ppt No">
              <Input {...text("ppt_no")} />
            </Field>
            <Field label="Remarks" className="md:col-span-4">
              <textarea
                rows={3}
                disabled={readonly}
                value={form.remarks ?? ""}
                onChange={(e) => set("remarks", e.target.value)}
                className="w-full rounded-md border bg-background px-2 py-1.5 text-[12px] disabled:opacity-70"
              />
            </Field>
          </div>
        </SectionPanel>

        <SectionPanel title={`Pay Components (${payUnits.length})`} icon={ListChecks}>
          <div className="overflow-auto rounded-md border">
            <table className="w-full min-w-[600px] text-[12px]">
              <thead className="bg-secondary/60">
                <tr>
                  <th className="px-2 py-2 text-left w-16">Sl.No</th>
                  <th className="px-2 py-2 text-left">Pay Components</th>
                  <th className="px-2 py-2 text-right w-44">Amount</th>
                  <th className="px-2 py-2 text-left w-28">Currency</th>
                </tr>
              </thead>
              <tbody>
                {payUnitsLoading ? (
                  <tr>
                    <td className="px-3 py-6 text-center text-muted-foreground" colSpan={4}>
                      Loading pay components...
                    </td>
                  </tr>
                ) : payUnits.length === 0 ? (
                  <tr>
                    <td className="px-3 py-6 text-center text-muted-foreground" colSpan={4}>
                      {readonly ? "No components" : "Select an employee to load pay components"}
                    </td>
                  </tr>
                ) : (
                  payUnits.map((row, index) => (
                    <tr className="border-t" key={row._rowId}>
                      <td className="px-2 py-1.5 text-xs text-muted-foreground">{index + 1}</td>
                      <td className="px-2 py-1.5">{row.pay_comp_desc || row.pay_comp_id}</td>
                      <td className="px-2 py-1.5 text-right tabular-nums">
                        {fmtAmount(Number(row.pay_comp_amt))}
                      </td>
                      <td className="px-2 py-1.5">{row.currency}</td>
                    </tr>
                  ))
                )}
              </tbody>
              {payUnits.length > 0 && !payUnitsLoading && (
                <tfoot className="border-t bg-secondary/40">
                  <tr>
                    <td className="px-2 py-2 text-right font-medium" colSpan={2}>
                      Total Amount
                    </td>
                    <td className="px-2 py-2 text-right font-semibold text-primary tabular-nums">
                      {fmtAmount(totalAmount)}
                    </td>
                    <td />
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        </SectionPanel>

        <SectionPanel title="Signatory" icon={FileText}>
          <div className="grid gap-3 md:grid-cols-2">
            <Field label="Signatory Name">
              <Input {...text("signatory_name")} />
            </Field>
            <Field label="Signatory Position">
              <Input {...text("signatory_position")} />
            </Field>
          </div>
        </SectionPanel>
      </div>
    );
  },
);