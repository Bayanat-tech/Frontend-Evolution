import { ChevronDown, IdCard, ListChecks, StickyNote, UserCog } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import {
  forwardRef, useCallback, useEffect, useImperativeHandle, useState,
} from "react";
import { getDynamicLookup } from "../../api/lookups";
import { useToast } from "../../components/ui/AlertToast";
import { Field } from "../../components/ui/Formblocks";
import { ParamLookup } from "../../components/ui/HrLookups";
import { Input } from "../../components/ui/Input";
import { Select } from "../../components/ui/Select";
import { useAuth } from "../../state/AuthContext";
import hrIntEvalFormServiceInstance from "./upsertHrIntEvalFormApi";
import { getInterviewEvalReportHtml } from "../../api/transactions";
import { NewReportDialog } from "../../components/new_report_format";

export type InterviewEvalFormHandle = {
  save: () => Promise<void>;
  print: () => void;
};

// ── Evaluation options ──────────────────────────────────────────────────────
const EVAL_OPTIONS = [
  { value: "", label: "-- Select --" },
  { value: "P", label: "P - Poor" },
  { value: "F", label: "F - Fair" },
  { value: "S", label: "S - Satisfactory" },
  { value: "G", label: "G - Good" },
  { value: "E", label: "E - Excellent" },
];

export type TInterviewEval = {
  doc_no?: string | number | null;
  doc_type?: string;
  doc_date?: string;
  doc_ref_no?: string;
  cand_no?: string;
  cand_name?: string;
  pos_appl_for?: string;
  dept?: string;
  intvr_name?: string;
  intrvw_date?: string;
  hire_flag?: string;
  spec_job_skill?: string;
  rel_job_exp?: string;
  rel_edu_training?: string;
  initiative?: string;
  comm_skills?: string;
  attitude?: string;
  interest_comp_pos?: string;
  pos_points?: string;
  neg_points?: string;
  obs_comment?: string;
  sign_4?: string;
};

type ApplicantOption = {
  cand_no: string;
  cand_name: string;
  pos_appl_for: string;
  dept: string;
  intvr_name: string;
  intrvw_date: string;
};

type FormMode = "add" | "edit" | "view";

type Props = {
  mode: FormMode;
  existingData?: Partial<TInterviewEval>;
  onClose: (shouldRefetch?: boolean) => void;
};

function toDate(value: unknown): string {
  if (!value) return "";
  const normalized = String(value).trim();
  const date = new Date(normalized);
  return Number.isNaN(date.getTime()) ? "" : date.toISOString().slice(0, 10);
}

const today = new Date().toISOString().slice(0, 10);

const EMPTY: TInterviewEval = {
  doc_no: null,
  doc_type: "MRF",
  doc_date: today,
  doc_ref_no: "",
  cand_no: "",
  cand_name: "",
  pos_appl_for: "",
  dept: "",
  intvr_name: "",
  intrvw_date: "",
  hire_flag: "",
  spec_job_skill: "",
  rel_job_exp: "",
  rel_edu_training: "",
  initiative: "",
  comm_skills: "",
  attitude: "",
  interest_comp_pos: "",
  pos_points: "",
  neg_points: "",
  obs_comment: "",
  sign_4: "",
};

/* ─────────────────────────────────────────────────────────────
   Report (form aur list page dono isko use karte hain)
   ───────────────────────────────────────────────────────────── */
type LookupRow = Record<string, unknown>;

const clean = (v: unknown): string => (v === null || v === undefined ? "" : String(v).trim());

// lowercase aur UPPERCASE dono keys handle karta hai
const pick = (row: LookupRow, key: string): string => clean(row[key] ?? row[key.toUpperCase()]);

// code ke badle naam; lookup fail ho ya match na mile to code wapas
async function lookupName(
  parameter: string,
  loginid: string,
  companyCode: string,
  code: unknown,
  codeKey: string,
  nameKey: string,
): Promise<string> {
  const wanted = clean(code);
  if (!wanted) return "";
  try {
    const res: unknown = await getDynamicLookup({ parameter, loginid, code1: companyCode });
    const data = Array.isArray(res) ? res : (res as { data?: unknown } | null)?.data;
    const rows = Array.isArray(data) ? (data as LookupRow[]) : [];
    const match = rows.find((r) => pick(r, codeKey) === wanted);
    return (match && pick(match, nameKey)) || wanted;
  } catch {
    return wanted;
  }
}

/**
 * openReport(data, true)  -> saved record, backend DB se padhega (Actions column)
 * openReport(data)        -> screen ka data print hoga (Add / Edit / View)
 * reportDialog ko component ke JSX mein render karna zaroori hai.
 */
export function useInterviewEvalReport(loginid: string, companyCode: string) {
  const [open, setOpen] = useState(false);
  const [html, setHtml] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const openReport = useCallback(
    async (data: Record<string, unknown>, saved = false) => {
      setOpen(true);
      setHtml(null);
      setError("");
      setLoading(true);
      try {
        const [deptName, interviewerName] = await Promise.all([
          lookupName("HR_CAM_DEPARTMENT_DEPTCODE", loginid, companyCode, data.dept, "dept_code", "dept_name"),
          lookupName("HR_DROPDOWN_MS_HR_EMPLOYEE", loginid, companyCode, data.intvr_name, "employee_id", "rpt_name"),
        ]);
        setHtml(
          await getInterviewEvalReportHtml({
            parameter: "HR_INT_EVAL_FORM_REPORT",
            loginid,
            company_code: companyCode,
            dept_name: deptName,
            interviewer_name: interviewerName,
            ...(saved ? { doc_no: data.doc_no } : { record: data }),
          }),
        );
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load report. Please try again.");
      } finally {
        setLoading(false);
      }
    },
    [loginid, companyCode],
  );

  const openInNewWindow = () => {
    if (!html) return;
    const url = window.URL.createObjectURL(new Blob([html], { type: "text/html;charset=utf-8" }));
    const win = window.open(url, "_blank");
    if (win) setTimeout(() => window.URL.revokeObjectURL(url), 60_000);
    else window.URL.revokeObjectURL(url);
  };

  const downloadPdf = () => {
    if (!html) return;
    document.getElementById("interview-eval-print-iframe")?.remove();
    const frame = document.createElement("iframe");
    frame.id = "interview-eval-print-iframe";
    frame.setAttribute("sandbox", "allow-same-origin allow-scripts allow-modals");
    frame.style.cssText =
      "position:fixed;right:0;bottom:0;width:0;height:0;border:0;opacity:0;pointer-events:none;";
    frame.onload = () =>
      setTimeout(() => {
        frame.contentWindow?.focus();
        frame.contentWindow?.print();
      }, 300);
    frame.srcdoc = html;
    document.body.appendChild(frame);
  };

  const reportDialog = (
    <NewReportDialog
      open={open}
      onClose={() => {
        setOpen(false);
        setHtml(null);
      }}
      title="Interview Evaluation Form"
      htmlContent={html}
      loading={loading}
      error={error || null}
      meta={{
        companyName: companyCode,
        user: loginid,
        period: "-",
        status: "Interview Evaluation",
        generatedAt: new Date().toLocaleString(),
      }}
      onOpenInNewWindow={openInNewWindow}
      onDownloadPdf={downloadPdf}
    />
  );

  return { openReport, reportDialog };
}

/* ─────────────────────────────────────────────────────────────
   CollapsibleSection — Freight panel with a clickable title bar.
   The body stays mounted (just hidden) so form state is never lost.
   ───────────────────────────────────────────────────────────── */
function CollapsibleSection({
  title,
  icon: Icon,
  defaultOpen = true,
  children,
}: {
  title: string;
  icon: LucideIcon;
  defaultOpen?: boolean;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <section className="freight-panel overflow-hidden rounded-md border bg-background shadow-sm">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        title={open ? "Collapse section" : "Expand section"}
        className={`freight-panel-title flex w-full cursor-pointer items-center justify-between gap-2 bg-muted/35 px-3 py-2 text-left transition-colors hover:bg-muted/60 ${
          open ? "border-b" : ""
        }`}
      >
        <div className="flex min-w-0 items-center gap-2">
          <span className="freight-section-icon">
            <Icon size={16} />
          </span>
          <h3 className="m-0 truncate text-[11px] font-semibold text-foreground">{title}</h3>
        </div>
        <ChevronDown
          size={14}
          className={`shrink-0 text-muted-foreground transition-transform ${open ? "" : "-rotate-90"}`}
        />
      </button>
      <div className={`freight-panel-body p-3 ${open ? "" : "hidden"}`}>{children}</div>
    </section>
  );
}

/* ─────────────────────────────────────────────────────────────
   Main Form (forwardRef so parent can trigger save)
   ───────────────────────────────────────────────────────────── */
export const Addinterviewevalform = forwardRef<InterviewEvalFormHandle, Props>(
  function Addinterviewevalform({ mode, existingData, onClose }, ref) {
    const { user } = useAuth();
    const { toast } = useToast();
    const readonly = mode === "view";
    const isEdit = mode === "edit";

    // The page remounts this form each time it opens, so initialise from existingData directly.
    const [form, setForm] = useState<TInterviewEval>(() =>
      (isEdit || readonly) && existingData
        ? {
            ...EMPTY,
            ...existingData,
            doc_date: toDate(existingData.doc_date) || today,
            intrvw_date: toDate(existingData.intrvw_date),
          }
        : { ...EMPTY },
    );
    const [errors, setErrors] = useState<Partial<Record<keyof TInterviewEval, string>>>({});
    const [applicantList, setApplicantList] = useState<ApplicantOption[]>([]);

    // ── Load applicants — parameter "MST_HR_HR_APPLICANT_INFO" ────────────
    // Used only to autofill the candidate/interview fields when a Candidate No
    // is picked; the dropdown itself is rendered by ParamLookup.
    const loadApplicants = useCallback(async () => {
      try {
        const res = await getDynamicLookup({
          parameter: "MST_HR_HR_APPLICANT_INFO",
          loginid: user?.loginid ?? "",
          code1: user?.company_code ?? "",
        });
        // handle both `[...]` and `{ success, data: [...] }` response shapes
        const rows = Array.isArray(res)
          ? res
          : Array.isArray((res as { data?: unknown })?.data)
            ? (res as { data: unknown[] }).data
            : [];
        setApplicantList(
          (rows as Record<string, unknown>[]).map((r) => ({
            cand_no: String(r.cand_no ?? r.CAND_NO ?? ""),
            cand_name: String(r.cand_name ?? r.CAND_NAME ?? ""),
            pos_appl_for: String(r.pos_appl_for ?? r.POS_APPL_FOR ?? ""),
            dept: String(r.dept ?? r.DEPT ?? ""),
            intvr_name: String(r.intvr_name ?? r.INTVR_NAME ?? ""),
            intrvw_date: toDate(r.intrvw_date ?? r.INTRVW_DATE),
          })),
        );
      } catch {
        // non-critical; autofill simply won't happen
      }
    }, [user?.loginid, user?.company_code]);

    useEffect(() => {
      void loadApplicants();
    }, [loadApplicants]);

    const set = (key: keyof TInterviewEval, value: unknown) =>
      setForm((prev) => ({ ...prev, [key]: value }));

    // Selecting a candidate fills cand_name / pos_appl_for / dept / intvr_name / intrvw_date.
    // Clearing the lookup clears them again.
    const handleApplicantChange = (candNo: string) => {
      const a = applicantList.find((r) => r.cand_no === String(candNo));
      setForm((prev) => ({
        ...prev,
        cand_no: candNo,
        cand_name: a?.cand_name ?? "",
        pos_appl_for: a?.pos_appl_for ?? "",
        dept: a?.dept ?? "",
        intvr_name: a?.intvr_name ?? "",
        intrvw_date: a?.intrvw_date ?? "",
      }));
    };

    const lockClass = readonly ? "pointer-events-none opacity-70" : "";

    // ── Validation ────────────────────────────────────────────────────────
    const validate = (): string | null => {
      const next: Partial<Record<keyof TInterviewEval, string>> = {};
      if (!form.doc_date) next.doc_date = "Doc Date is required";
      if (!form.cand_name?.trim()) next.cand_name = "Candidate Name is required";
      if (!form.dept?.trim()) next.dept = "Department is required";
      setErrors(next);
      return Object.values(next)[0] ?? null;
    };

    // ── Submit (called by the page header Save button) ────────────────────
    const handleSubmit = async () => {
      const error = validate();
      if (error) {
        toast.warning(error);
        return;
      }
      try {
        const docDate = form.doc_date || today;
        const todayStr = new Date().toISOString().slice(0, 10);

        const data = {
          company_code: user?.company_code ?? "",
          doc_type: form.doc_type ?? "MRF",
          ...(isEdit && form.doc_no != null ? { doc_no: Number(form.doc_no) } : {}),
          doc_ref_no: form.doc_ref_no || undefined,
          cand_no: form.cand_no || undefined,
          cand_name: form.cand_name || undefined,
          pos_appl_for: form.pos_appl_for || undefined,
          dept: form.dept || undefined,
          intvr_name: form.intvr_name || undefined,
          intrvw_date: form.intrvw_date || null,
          doc_date: docDate,
          hire_flag: form.hire_flag || undefined,
          spec_job_skill: form.spec_job_skill || undefined,
          rel_job_exp: form.rel_job_exp || undefined,
          rel_edu_training: form.rel_edu_training || undefined,
          initiative: form.initiative || undefined,
          comm_skills: form.comm_skills || undefined,
          attitude: form.attitude || undefined,
          interest_comp_pos: form.interest_comp_pos || undefined,
          pos_points: form.pos_points || undefined,
          neg_points: form.neg_points || undefined,
          obs_comment: form.obs_comment || undefined,
          sign_4: form.sign_4 || undefined,
          user_id: user?.loginid ?? "ADMIN",
          user_dt: todayStr,
        };

        const success = await hrIntEvalFormServiceInstance.upsertHrIntEvalFormApi({
          data,
          loginid: user?.loginid ?? "ADMIN",
        });

        if (!success) throw new Error("Save failed");
        toast.success(
          isEdit ? "Interview evaluation updated successfully" : "Interview evaluation saved successfully",
        );
        onClose(true);
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "Unable to save interview evaluation");
      }
    };

    // Print — screen par jo data hai wahi report mein jata hai (Add / Edit / View)
    const { openReport, reportDialog } = useInterviewEvalReport(
      user?.loginid ?? "",
      user?.company_code ?? "",
    );

    /* ✅ Expose save() / print() to parent */
    useImperativeHandle(ref, () => ({
      save: handleSubmit,
      print: () => void openReport(form),
    }));

    // ── Field helpers ─────────────────────────────────────────────────────
    const textField = (
      label: string,
      key: keyof TInterviewEval,
      type: "text" | "date" = "text",
      required = false,
    ) => (
      <Field label={label} required={required} error={errors[key]} key={key}>
        <Input
          type={type}
          disabled={readonly}
          value={String(form[key] ?? "")}
          onChange={(e) => set(key, e.target.value)}
        />
      </Field>
    );

    const textareaField = (label: string, key: keyof TInterviewEval) => (
      <Field label={label} key={key}>
        <textarea
          className="input"
          rows={3}
          disabled={readonly}
          value={String(form[key] ?? "")}
          onChange={(e) => set(key, e.target.value)}
          style={{ resize: "vertical", fontFamily: "inherit" }}
        />
      </Field>
    );

    const evalField = (label: string, key: keyof TInterviewEval) => (
      <Field label={label} key={key}>
        <Select
          disabled={readonly}
          value={String(form[key] ?? "")}
          onChange={(e) => set(key, e.target.value)}
        >
          {EVAL_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </Select>
      </Field>
    );

    // ── UI ────────────────────────────────────────────────────────────────
    return (
      <div className="freight-workspace-ui freight-dense-form freight-ui-standard flex flex-col gap-2">
        <CollapsibleSection title="Document" icon={IdCard}>
          <div className="grid gap-3 md:grid-cols-4">
            <Field label="Doc No">
              <Input disabled value={form.doc_no != null ? String(form.doc_no) : "Autogenerated"} />
            </Field>

            {textField("Doc Date", "doc_date", "date", true)}
            {textField("Ref No", "doc_ref_no")}

            <Field label="Candidate No">
              {/* stores cand_no; the lookup displays the candidate name */}
              <div className={lockClass}>
                <ParamLookup
                  parameter="MST_HR_HR_APPLICANT_INFO"
                  valueField="cand_no"
                  descField="cand_name"
                  descHeader="Candidate No"
                  value={form.cand_no ?? ""}
                  onChange={(v) => handleApplicantChange(String(v ?? ""))}
                />
              </div>
            </Field>
          </div>
        </CollapsibleSection>

        <CollapsibleSection title="Candidate & Interview" icon={UserCog}>
          <div className="grid gap-3 md:grid-cols-3">
            {textField("Candidate Name", "cand_name", "text", true)}
            {textField("Position Applied For", "pos_appl_for")}

            <Field label="Department" required error={errors.dept}>
              <div className={lockClass}>
                <ParamLookup
                  parameter="HR_CAM_DEPARTMENT_DEPTCODE"
                  valueField="dept_code"
                  descField="dept_name"
                  descHeader="Department"
                  value={form.dept ?? ""}
                  onChange={(v) => set("dept", v)}
                />
              </div>
            </Field>

            <Field label="Interviewer Name">
              {/* stores employee_id; the lookup displays the employee name */}
              <div className={lockClass}>
                <ParamLookup
                  parameter="HR_DROPDOWN_MS_HR_EMPLOYEE"
                  valueField="employee_id"
                  descField="rpt_name"
                  descHeader="Interviewer Name"
                  value={form.intvr_name ?? ""}
                  onChange={(v) => set("intvr_name", v)}
                />
              </div>
            </Field>

            {textField("Interview Date", "intrvw_date", "date")}

            <Field label="Hired">
              <Select
                disabled={readonly}
                value={form.hire_flag ?? ""}
                onChange={(e) => set("hire_flag", e.target.value)}
              >
                <option value="">-- Select --</option>
                <option value="Y">Yes</option>
                <option value="N">No</option>
              </Select>
            </Field>
          </div>
        </CollapsibleSection>

        <CollapsibleSection title="Candidate Evaluation" icon={ListChecks}>
          <div className="grid gap-3 md:grid-cols-4">
            {evalField("Specific Job Skill", "spec_job_skill")}
            {evalField("Relevant Job Experience", "rel_job_exp")}
            {evalField("Relevant Edu / Training", "rel_edu_training")}
            {evalField("Initiative", "initiative")}
            {evalField("Communication Skills", "comm_skills")}
            {evalField("Attitude", "attitude")}
            {evalField("Interest in Company / Position", "interest_comp_pos")}
          </div>
        </CollapsibleSection>

        <CollapsibleSection title="Comments & Observations" icon={StickyNote}>
          <div className="grid gap-3 md:grid-cols-3">
            {textareaField("Positive Points", "pos_points")}
            {textareaField("Negative Points", "neg_points")}
            {textareaField("Overall Observation / Comment", "obs_comment")}
            {textField("Interviewer Signature / Name", "sign_4")}
          </div>
        </CollapsibleSection>

        {reportDialog}
      </div>
    );
  },
);