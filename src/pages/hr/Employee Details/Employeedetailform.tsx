import {
  Car, Home, MapPin, ShieldAlert, User,
} from "lucide-react";
import type { ReactNode } from "react";
import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { clearEmployeeParams, readEmployeeParams } from "./employeeNameParams";
import { useAuth } from "../../../state/AuthContext";
import { useToast } from "../../../components/ui/AlertToast";
import { Input } from "../../../components/ui/Input";
import { Select } from "../../../components/ui/Select";
import { LookupField } from "../../../components/ui/LookupField";
import { getDynamicLookup } from "../../../api/lookups";
import type { TEmployeeDetails } from "./EmployeeDetails.types";
import { UpdHrEmployee } from "../../../api/hr";

export type EmployeeFormHandle = {
  /** Resolves true only when the details were saved. false = stay on this tab. */
  save: () => Promise<boolean>;
  toggleAll: () => void;
};

interface EditEmployeeDetailsFormProps {
  existingData: TEmployeeDetails;
  onClose: (refetch?: boolean) => void;
  onAllOpenChange?: (allOpen: boolean) => void;
}

const OT_APPLICABLE_OPTIONS = [
  { label: "Yes", value: "Y" },
  { label: "No", value: "N" },
];

const LOOKUP_PARAMS = {
  title: "MS_HR_EMPDETAIL_TITLE",
  gender: "MS_HR_EMPDETAIL_GENDER",
  blood: "MS_HR_EMPDETAIL_BLOOD",
  religion: "MS_HR_EMPDETAIL_RELIGION",
  caste: "MS_HR_EMPDETAIL_CASTE",
  marital: "MS_HR_EMPDETAIL_MARITAL",
  supervisor: "HR_DROPDOWN_MS_HR_EMPLOYEE",
} as const;

type LookupKey = keyof typeof LOOKUP_PARAMS;
type LookupRow = Record<string, unknown>;

type TextKey = {
  [K in keyof TEmployeeDetails]-?: [NonNullable<TEmployeeDetails[K]>] extends [never]
    ? never
    : [NonNullable<TEmployeeDetails[K]>] extends [string]
      ? K
      : never;
}[keyof TEmployeeDetails];

/** field key -> error message */
type FormErrors = Record<string, string>;

const CTL = "h-7 text-xs";

/** Required fields, in on-screen order (this is also the order used to pick the first one to focus). */
const REQUIRED_FIELDS: { key: keyof TEmployeeDetails; message: string }[] = [
  { key: "title", message: "Title is required" },
  { key: "first_name", message: "First Name is required" },
  { key: "gender", message: "Gender is required" },
  { key: "supervisor_empid", message: "Supervisor is required" },
  { key: "dept_head_emp_id", message: "Dept Head is required" },
  { key: "manager_code", message: "Manager Code is required" },
];

/** Reporting-line fields: the employee being edited must never be picked here. */
const SELF_EXCLUDED_FIELDS: { key: keyof TEmployeeDetails; message: string }[] = [
  { key: "supervisor_empid", message: "Supervisor cannot be the employee themselves" },
  { key: "dept_head_emp_id", message: "Dept Head cannot be the employee themselves" },
  { key: "manager_code", message: "Manager Code cannot be the employee themselves" },
];

const isBlank = (v: unknown) => String(v ?? "").trim() === "";

/* ── date helpers ─────────────────────────────────────────────── */
function toInputDate(value: Date | null): string {
  if (!value) return "";
  const d = value instanceof Date ? value : new Date(value);
  if (isNaN(d.getTime())) return "";
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

function fromInputDate(value: string): Date | null {
  if (!value) return null;
  const d = new Date(value);
  return isNaN(d.getTime()) ? null : d;
}

/* ── UI primitives (mirrors AddEmployeeHrForm) ────────────────── */
function HeaderBlock({
  label, icon, children, gridCols = "grid-cols-2", bodyClass, className = "",
}: {
  label: string;
  icon: ReactNode;
  children: ReactNode;
  gridCols?: string;
  bodyClass?: string;
  className?: string;
}) {
  return (
    <div className={`overflow-hidden rounded-md border border-[#cbd5e1] bg-card ${className}`}>
      <div className="flex items-center gap-2 border-b border-[#cbd5e1] bg-slate-50 px-2.5 py-1">
        <span className="grid h-5 w-5 place-items-center rounded bg-[#00378C] text-white">
          {icon}
        </span>
        <span className="text-xs font-bold text-[#00378C]">{label}</span>
      </div>
      <div
        className={
          bodyClass ?? `grid gap-x-2 gap-y-1.5 px-2.5 py-2 ${gridCols} max-md:grid-cols-1`
        }
      >
        {children}
      </div>
    </div>
  );
}

function CField({
  label, required, className = "", error, fieldKey, children,
}: {
  label: string;
  required?: boolean;
  className?: string;
  error?: string;
  fieldKey?: string;
  children: ReactNode;
}) {
  return (
    <label
      data-field={fieldKey}
      className={`flex min-w-0 flex-col gap-0.5 ${
        error ? "[&_input]:!border-destructive [&_button]:!border-destructive [&_select]:!border-destructive" : ""
      } ${className}`}
    >
      <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-600">
        {label}
        {required && <span className="ml-1 text-destructive">*</span>}
      </span>
      {children}
      {error && <span className="text-[10px] font-medium leading-tight text-destructive">{error}</span>}
    </label>
  );
}

/* ─────────────────────────────────────────────────────────────
   Main Form
   ───────────────────────────────────────────────────────────── */
export const EditEmployeeDetailsForm = forwardRef<EmployeeFormHandle, EditEmployeeDetailsFormProps>(
  function EditEmployeeDetailsForm({ existingData, onClose, onAllOpenChange }, ref) {
    const { user } = useAuth();
    const { toast } = useToast();
    const [form, setForm] = useState<TEmployeeDetails>(existingData);
    const [errors, setErrors] = useState<FormErrors>({});
    const rootRef = useRef<HTMLDivElement | null>(null);

    /** The employee being edited — hidden from the Supervisor / Dept Head / Manager lookups. */
    const selfId = String(existingData.employee_id ?? "").trim();
    const selfCode = String(existingData.employee_code ?? "").trim();

    const [lookupOptions, setLookupOptions] = useState<Record<LookupKey, LookupRow[]>>({
      title: [], gender: [], blood: [], religion: [], caste: [], marital: [], supervisor: [],
    });

    useEffect(() => {
      let cancelled = false;
      (async () => {
        try {
          const entries = await Promise.all(
            (Object.entries(LOOKUP_PARAMS) as [LookupKey, string][]).map(async ([key, parameter]) => {
              const res = await getDynamicLookup({
                parameter,
                loginid: user?.loginid ?? "",
                code1: user?.company_code ?? "",
              });
              return [key, Array.isArray(res) ? (res as LookupRow[]) : []] as const;
            }),
          );
          if (!cancelled) {
            setLookupOptions(Object.fromEntries(entries) as Record<LookupKey, LookupRow[]>);
          }
        } catch (error) {
          toast.error(error instanceof Error ? error.message : "Unable to load dropdown options");
        }
      })();
      return () => { cancelled = true; };
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    /* ── Values handed over from the Employee Master tab (URL params) ──
       Name split → First / Middle / Last (Third + Fourth cleared, they're no longer on screen).
       Applied whenever the params change (this form can stay mounted in a hidden tab), but only
       when the value is new, so switching tabs doesn't overwrite what HR typed here.
       The params are removed from the URL only after this tab saves successfully. */
    const [searchParams, setSearchParams] = useSearchParams();
    const appliedNameRef = useRef("");
    const appliedGenderRef = useRef("");
    const [pendingGender, setPendingGender] = useState<string | undefined>(undefined);

    useEffect(() => {
      const incoming = readEmployeeParams(searchParams);
      if (!incoming) return;

      if (incoming.name) {
        const sig = JSON.stringify(incoming.name);
        if (sig !== appliedNameRef.current) {
          appliedNameRef.current = sig;
          const { first, middle, last } = incoming.name;
          setForm((prev) => ({
            ...prev,
            first_name: first,
            second_name: middle,
            last_name: last,
            third_name: "",
            fourth_name: "",
          }));
          setErrors((prev) => {
            if (!prev.first_name) return prev;
            const next = { ...prev };
            delete next.first_name;
            return next;
          });
        }
      }

      if (incoming.gender && incoming.gender !== appliedGenderRef.current) {
        appliedGenderRef.current = incoming.gender;
        setPendingGender(incoming.gender);
      }
    }, [searchParams]);

    // Gender from the scan ("M"/"F") is matched to the gender lookup once it has loaded.
    useEffect(() => {
      const rows = lookupOptions.gender;
      if (!pendingGender || !rows.length) return;
      setPendingGender(undefined);
      const desc = pendingGender === "M" ? "MALE" : "FEMALE";
      const match =
        rows.find((r) => String(r.value_code ?? "").trim().toUpperCase() === pendingGender) ??
        rows.find((r) => String(r.value_desc ?? "").trim().toUpperCase() === desc);
      if (match) set("gender", String(match.value_code) as TEmployeeDetails["gender"]);
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [pendingGender, lookupOptions.gender]);

    // Notify parent once — sections are always visually open now.
    useEffect(() => {
      onAllOpenChange?.(true);
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const loadCached = (key: LookupKey) => async () => {
      const rows = lookupOptions[key];
      // Supervisor, Dept Head and Manager Code all use the "supervisor" employee lookup:
      // drop the employee being edited from it.
      if (key !== "supervisor") return rows;
      return rows.filter((r) => {
        const id = String(r.employee_id ?? "").trim();
        const code = String(r.employee_code ?? "").trim();
        const isSelf = (selfId !== "" && id === selfId) || (selfCode !== "" && code === selfCode);
        return !isSelf;
      });
    };

    const set = <K extends keyof TEmployeeDetails>(key: K, value: TEmployeeDetails[K]) => {
      setForm((prev) => ({ ...prev, [key]: value }));
      // clear this field's error as soon as the user edits it
      setErrors((prev) => {
        if (!(key in prev)) return prev;
        const next = { ...prev };
        delete next[key as string];
        return next;
      });
    };

    /* ── Field builders (add-form visual language) ──────────── */
    const textField = (
      key: TextKey,
      label: string,
      opts?: { required?: boolean; className?: string; type?: string },
    ) => (
      <CField
        label={label}
        required={opts?.required}
        className={opts?.className}
        error={errors[key]}
        fieldKey={key}
      >
        <Input
          type={opts?.type}
          className={CTL}
          value={String(form[key] ?? "")}
          onChange={(e) => set(key, e.target.value as never)}
        />
      </CField>
    );

    const dateField = (
      key: "health_expiry" | "ppt_valid_from" | "ppt_valid_to" | "dl_issue_date" | "dl_valid_upto",
      label: string,
      className?: string,
    ) => (
      <CField label={label} className={className} fieldKey={key}>
        <Input
          type="date"
          className={CTL}
          value={toInputDate(form[key])}
          onChange={(e) => set(key, fromInputDate(e.target.value))}
        />
      </CField>
    );

    const lookupField = (
      key: TextKey,
      label: string,
      lookupKey: LookupKey,
      codeField: string,
      nameField: string,
      required?: boolean,
      className?: string,
    ) => (
      <CField label={label} required={required} className={className} error={errors[key]} fieldKey={key}>
        <LookupField
          compact
          dense
          value={String(form[key] ?? "")}
          valueField={codeField}
          displayFields={[codeField, nameField]}
          columns={[
            { field: codeField, header: "Code" },
            { field: nameField, header: label },
          ]}
          loadOptions={loadCached(lookupKey)}
          onChange={(value) => set(key, value as never)}
          placeholder={`Select ${label.toLowerCase()}`}
        />
      </CField>
    );

    /* ── Validation ─────────────────────────────────────────── */
    const validate = (): FormErrors => {
      const errs: FormErrors = {};
      for (const { key, message } of REQUIRED_FIELDS) {
        if (isBlank(form[key])) errs[key as string] = message;
      }
      // safety net: the lookup hides the employee, but an old saved value could still point to self
      for (const { key, message } of SELF_EXCLUDED_FIELDS) {
        const v = String(form[key] ?? "").trim();
        if (v !== "" && !errs[key as string] && ((selfId !== "" && v === selfId) || (selfCode !== "" && v === selfCode))) {
          errs[key as string] = message;
        }
      }
      return errs;
    };

    const focusFirstInvalid = (errs: FormErrors) => {
      requestAnimationFrame(() => {
        const root = rootRef.current;
        if (!root) return;
        for (const { key } of REQUIRED_FIELDS) {
          if (!errs[key as string]) continue;
          const wrapper = root.querySelector<HTMLElement>(`[data-field="${String(key)}"]`);
          if (!wrapper) continue;
          wrapper.scrollIntoView({ block: "center", behavior: "smooth" });
          wrapper.querySelector<HTMLElement>("input, button, select")?.focus({ preventScroll: true });
          break;
        }
      });
    };

    /* ── Save ───────────────────────────────────────────────── */
    /** Returns true only if the employee details were actually saved. */
    const handleSubmit = async (): Promise<boolean> => {
      const errs = validate();
      setErrors(errs);
      const messages = Object.values(errs);
      if (messages.length > 0) {
        toast.warning(messages.length > 1 ? `${messages[0]} (+${messages.length - 1} more)` : messages[0]);
        focusFirstInvalid(errs);
        return false; // stay on this tab
      }

      try {
        const finalPayload = {
          COMPANY_CODE: user?.company_code,
          EMPLOYEE_CODE: form.employee_code,
          ALTERNATE_ID: form.alternate_id,
          TITLE: form.title,
          FIRST_NAME: form.first_name,
          SECOND_NAME: form.second_name,
          THIRD_NAME: form.third_name,
          FOURTH_NAME: form.fourth_name,
          LAST_NAME: form.last_name,
          FAMILY_NAME: form.family_name,
          ALIAS_NAME: form.alias_name,

          GENDER: form.gender,
          BIRTH_DATE: form.birth_date,
          BIRTH_PLACE: form.birth_place,
          FATHER_NAME: form.father_name,
          MOTHER_NAME: form.mother_name,
          MARRITAL_STATUS: form.marrital_status,
          SPOUSE_NAME: form.spouse_name,
          NO_OF_CHILDREN: form.no_of_children,
          BLOOD_GROUP: form.blood_group,
          // NATIONALITY: form.nationality,
          RELIGION_CODE: form.religion_code,
          CASTE_CODE: form.caste_code,
          // COUNTRY_CODE: form.country_code,
          // COUNTRY_LIVING_IN: form.country_living_in,

          PPT_NAME: form.ppt_name,
          PPT_NO: form.ppt_no,
          PPT_COUNTRY: form.ppt_country,
          PPT_VALID_FROM: form.ppt_valid_from,
          PPT_VALID_TO: form.ppt_valid_to,
          PPT_STATUS: form.ppt_status,
          PASSPORT_WITH: form.passport_with,

          PHONE_OFFICE: form.phone_office,
          PHONE_OFFICE_EXTN: form.phone_office_extn,
          MOBILE_NO: form.mobile_no,
          MOBILE_NO2: form.mobile_no2,
          EMAIL_OFFICIAL: form.email_official,
          EMAIL_PERSONAL: form.email_personal,

          PERM_ADDRESS1: form.perm_address1,
          PERM_ADDRESS2: form.perm_address2,
          PERM_ADDRESS3: form.perm_address3,
          PERM_PHONE: form.perm_phone,
          PERM_MOBILE: form.perm_mobile,

          LOCAL_ADDRESS1: form.local_address1,
          LOCAL_ADDRESS2: form.local_address2,
          LOCAL_ADDRESS3: form.local_address3,
          LOCAL_PHONE: form.local_phone,
          LOCAL_MOBILE: form.local_mobile,

          EMGR_ADDRESS1: form.emgr_address1,
          EMGR_ADDRESS2: form.emgr_address2,
          EMGR_ADDRESS3: form.emgr_address3,
          EMGR_PHONE: form.emgr_phone,
          EMGR_MOBILE: form.emgr_mobile,
          EMGR_CONTACT_PERSON: form.emgr_contact_person,

          DRIVING_LICENSE_NO: form.driving_license_no,
          DL_ISSUE_PLACE: form.dl_issue_place,
          DL_ISSUE_DATE: form.dl_issue_date,
          DL_VALID_UPTO: form.dl_valid_upto,

          EMP_STATUS: form.emp_status,
          OT_APPLICABLE: form.ot_applicable,
          HEALTH_EXPIRY: form.health_expiry,
          DEPT_HEAD_EMP_ID: form.dept_head_emp_id,
          SUPERVISOR_EMPID: form.supervisor_empid,
          MANAGER_CODE: form.manager_code,
        };

        await UpdHrEmployee(finalPayload);
        // Hand-off is done: drop first_name / middle_name / last_name / gender from the URL.
        setSearchParams(clearEmployeeParams(new URLSearchParams(window.location.search)), { replace: true });
        toast.success("Employee details updated successfully");
        onClose(true);
        return true;
      } catch (error) {
        toast.error(error instanceof Error ? error.message : "Unable to update employee details");
        return false; // API failed — don't advance to the next tab
      }
    };

    useImperativeHandle(ref, () => ({
      save: handleSubmit,
      toggleAll: () => {}, // no-op — sections are always open now
    }));

    /* ── Render ─────────────────────────────────────────────── */
    return (
      <div
        ref={rootRef}
        style={{ zoom: 0.8 }}
        className="freight-workspace-ui freight-dense-form freight-ui-standard grid items-start gap-1.5"
      >
        {/* ══════════ TOP HALF ══════════ */}
        <div className="grid items-start gap-1.5 xl:grid-cols-2">
          {/* Personal Information (2 cols) */}
          <div className="xl:col-span-2">
            <HeaderBlock
              label="Personal Information"
              icon={<User size={11} />}
              bodyClass="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-x-3 gap-y-2 p-2"
            >
              {/* Row 1 — second_name is shown as Middle Name (backend column unchanged) */}
              {lookupField("title", "Title", "title", "value_code", "value_desc", true)}
              {textField("first_name", "First Name", { required: true })}
              {textField("second_name", "Middle Name")}
              {textField("last_name", "Last Name")}
              {textField("family_name", "Family Name")}

              {/* Row 2 */}
              {lookupField("gender", "Gender", "gender", "value_code", "value_desc", true)}
              {lookupField("religion_code", "Religion", "religion", "religion_code", "religion_name")}
              {textField("birth_place", "Place of Birth")}
              {lookupField("blood_group", "Blood Group", "blood", "value_code", "value_desc")}
              {lookupField("caste_code", "Caste", "caste", "caste_code", "caste_name")}

              {/* Row 3 */}
              {textField("father_name", "Father's Name")}
              {textField("mother_name", "Mother's Name")}
              {lookupField("marrital_status", "Marital Status", "marital", "value_code", "value_desc")}
              {textField("spouse_name", "Spouse Name")}
              <CField label="Children">
                <Input
                  type="number"
                  className={CTL}
                  value={String(form.no_of_children)}
                  onChange={(e) => set("no_of_children", Number(e.target.value) || 0)}
                />
              </CField>
              {dateField("health_expiry", "Health Card Expiry")}
              {textField("mobile_no", "Mobile No")}
              {textField("mobile_no2", "Mobile Alt")}
              {textField("email_official", "Email", { type: "email" })}
              <CField label="OT Applicable">
                <Select
                  className={CTL}
                  value={form.ot_applicable}
                  onChange={(e) => set("ot_applicable", e.target.value)}
                >
                  <option value="">Select...</option>
                  {OT_APPLICABLE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>{opt.label}</option>
                  ))}
                </Select>
              </CField>
              {lookupField("supervisor_empid", "Supervisor", "supervisor", "employee_id", "rpt_name", true)}
              {lookupField("dept_head_emp_id", "Dept Head", "supervisor", "employee_id", "rpt_name", true)}
              {lookupField("manager_code", "Manager Code", "supervisor", "employee_id", "rpt_name", true)}
            </HeaderBlock>
          </div>
        </div>

        {/* ══════════ BOTTOM HALF (4 Columns) ══════════ */}
        <div className="grid gap-1.5 xl:grid-cols-4">

          {/* Col 1: Permanent Address */}
          <div className="flex h-full flex-col gap-1.5">
            <HeaderBlock
              className="flex-1"
              label="Permanent Address"
              icon={<Home size={11} />}
              gridCols="grid-cols-1 sm:grid-cols-2"
            >
              {textField("perm_address1", "Address Line 1", { className: "sm:col-span-2" })}
              {textField("perm_address2", "", { className: "sm:col-span-2" })}
              {textField("perm_address3", "", { className: "sm:col-span-2" })}
              {textField("perm_phone", "Phone")}
              {textField("perm_mobile", "Mobile")}
            </HeaderBlock>
          </div>

          {/* Col 2: Local Address */}
          <div className="flex h-full flex-col gap-1.5">
            <HeaderBlock
              className="flex-1"
              label="Local Address"
              icon={<MapPin size={11} />}
              gridCols="grid-cols-1 sm:grid-cols-2"
            >
              {textField("local_address1", "Address Line 1", { className: "sm:col-span-2" })}
              {textField("local_address2", "", { className: "sm:col-span-2" })}
              {textField("local_address3", "", { className: "sm:col-span-2" })}
              {textField("local_phone", "Phone")}
              {textField("local_mobile", "Mobile")}
            </HeaderBlock>
          </div>

          {/* Col 3: Emergency Contact */}
          <div className="flex h-full flex-col gap-1.5">
            <HeaderBlock
              className="flex-1"
              label="Emergency Contact"
              icon={<ShieldAlert size={11} />}
              gridCols="grid-cols-1 sm:grid-cols-2"
            >
              {textField("emgr_address1", "Address Line 1", { className: "sm:col-span-2" })}
              {textField("emgr_address2", "", { className: "sm:col-span-2" })}
              {textField("emgr_address3", "", { className: "sm:col-span-2" })}
              {textField("emgr_phone", "Phone")}
              {textField("emgr_mobile", "Mobile")}
              {textField("emgr_contact_person", "Contact Person", { className: "sm:col-span-2" })}
            </HeaderBlock>
          </div>

          {/* Col 4: Driving Licence */}
          <HeaderBlock
            className="flex-1"
            label="Driving Licence"
            icon={<Car size={11} />}
            gridCols="grid-cols-1 sm:grid-cols-2"
          >
            {textField("driving_license_no", "Licence No", { className: "sm:col-span-2" })}
            {textField("dl_issue_place", "Place of Issue", { className: "sm:col-span-2" })}
            {dateField("dl_issue_date", "Date of Issue")}
            {dateField("dl_valid_upto", "Valid Upto")}
          </HeaderBlock>

        </div>
      </div>
    );
  },
);

export default EditEmployeeDetailsForm;