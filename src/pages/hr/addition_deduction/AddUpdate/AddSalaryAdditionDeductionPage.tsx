import { useFormik } from "formik";
import {
  ChevronDown,
  ChevronUp,
  FileText,
  ListChecks,
  Plus,
  StickyNote,
  Trash2,
  Upload,
  UserCheck,
} from "lucide-react";
import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type ReactNode,
} from "react";
import * as XLSX from "xlsx";
import type { ColumnDef } from "@tanstack/react-table";
import hrSalaryAdvDedServiceInstance from "../../../../api/hr/upsertHrSalaryAdvDed";
import { api } from "../../../../api/client";
import { getDynamicLookup } from "../../../../api/lookups";
import { useToast } from "../../../../components/ui/AlertToast";
import { Button } from "../../../../components/ui/Button";
import { DataTable } from "../../../../components/ui/DataTable";
import { Input } from "../../../../components/ui/Input";
import { LookupField } from "../../../../components/ui/LookupField";
import { Select } from "../../../../components/ui/Select";
import { useAuth } from "../../../../state/AuthContext";
import type { SalaryAdditionDeductionDetailRow } from "./types";

export type SalaryFormHandle = {
  save: () => Promise<void>;
};

export type FormMode = "add" | "edit" | "view";

type Props = {
  mode: FormMode;
  existingData?: any;
  onClose: (shouldRefetch?: boolean) => void;
};

/* ───────────────────────── helpers ───────────────────────── */

const CTL = "h-7 text-xs";
const TEXTAREA =
  "h-[68px] w-full resize-none rounded-md border border-input bg-background px-2 py-1 text-xs outline-none transition-colors focus:border-ring focus:ring-1 focus:ring-ring disabled:cursor-not-allowed disabled:opacity-60";

/* Header column sizes (matches DB DDL) */
const HEADER_LIMITS = {
  refNo: 30,
  nameFrom: 100,
  nameTo: 100,
  addrFrom: 250,
  addrTo: 250,
  lettrSubject: 250,
  remarks1: 1000,
  remarks2: 1000,
  signatoryName: 100,
  signatoryPosition: 100,
} as const;

/* Detail column sizes (matches DB DDL) */
const DETAIL_LIMITS = {
  employeeId: 5, // EMPLOYEE_ID  VARCHAR2(5)
  employeeCode: 15, // EMPLYEE_CODE VARCHAR2(15)
  payUnit: 5, // PAY_COMP_ID  VARCHAR2(5)
} as const;

/* Default Letter Subject for each Doc Type */
const SUBJECT_BY_DOC_TYPE: Record<string, string> = {
  ADD: "Salary Addition",
  DED: "Salary Deduction",
};

/* Follows the Doc Type, but keeps a subject the user typed themselves */
const subjectForDocType = (current: string, docType: string) => {
  const subject = current.trim();
  const isDefault = subject === "" || Object.values(SUBJECT_BY_DOC_TYPE).includes(subject);
  return isDefault ? SUBJECT_BY_DOC_TYPE[docType] ?? current : current;
};

/* NUMBER(18,4) → 14 integer digits + 4 decimals */
const AMOUNT_MAX = 99999999999999.9999;
const AMOUNT_DECIMALS = 4;

const normalizeValue = (value: any) =>
  value === null || value === undefined ? "" : String(value);

const normalizeDateValue = (value: any) => {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toISOString().slice(0, 10);
};

const formatDisplayDate = (val: string | null | undefined) => {
  if (!val) return "";
  try {
    return new Date(val).toLocaleDateString("en-GB");
  } catch {
    return val;
  }
};

/* Initial values come only from the saved row. In add mode, the From / To / Signatory
   fields start empty and are filled from HR_DUTY_IN_CHARGE (see the effect in the form). */
const getInitialFormValues = (rowData: any) => {
  const isNew = !rowData;

  return {
    docNo: normalizeValue(rowData?.docNo ?? rowData?.doc_no),
    docType: normalizeValue(rowData?.docType ?? rowData?.doc_type ?? "ADD"),
    docDate:
      normalizeDateValue(rowData?.doc_date) ||
      (isNew ? normalizeDateValue(new Date()) : ""),
    refNo: normalizeValue(rowData?.refNo ?? rowData?.ref_no),

    nameFrom: normalizeValue(rowData?.nameFrom ?? rowData?.name_from),
    nameTo: normalizeValue(rowData?.nameTo ?? rowData?.name_to),
    addrFrom: normalizeValue(rowData?.addrFrom ?? rowData?.addr_from),
    addrTo: normalizeValue(rowData?.addrTo ?? rowData?.addr_to),

    lettrSubject: isNew
      ? SUBJECT_BY_DOC_TYPE.ADD
      : normalizeValue(rowData?.lettrSubject ?? rowData?.lettr_subject),
    remarks1: normalizeValue(rowData?.remarks1 ?? rowData?.remarks_1),
    remarks2: normalizeValue(rowData?.remarks2 ?? rowData?.remarks_2),

    signatoryName: normalizeValue(rowData?.signatoryName ?? rowData?.signatory_name),
    signatoryPosition: normalizeValue(
      rowData?.signatoryPosition ?? rowData?.signatory_position,
    ),
  };
};

const mapDetailApiRow = (row: any, index: number): SalaryAdditionDeductionDetailRow => {
  const deductFromLeave = String(
    row?.DEDUCT_FROM_LEAVE ?? row?.deduct_from_leave ?? "N",
  ).toUpperCase();
  return {
    srNo: row?.SERIAL_NO ?? row?.serial_no ?? row?.SR_NO ?? row?.sr_no ?? index + 1,
    employeeId: normalizeValue(row?.EMPLOYEE_ID ?? row?.employee_id),
    employeeCode: normalizeValue(
      row?.EMPLYEE_CODE ??
        row?.emplyee_code ??
        row?.EMPLOYEE_CODE ??
        row?.employee_code,
    ),
    employee: normalizeValue(row?.EMP_NAME ?? row?.emp_name),
    payUnit: normalizeValue(row?.PAY_COMP_ID ?? row?.pay_comp_id),
    description: normalizeValue(row?.DESCRIPTION ?? row?.description),
    amount: normalizeValue(row?.AMOUNT ?? row?.amount),
    effectiveFrom: normalizeDateValue(row?.RECOVER_FROM_DT ?? row?.recover_from_dt),
    cancel: deductFromLeave === "Y" || deductFromLeave === "YES" ? "Yes" : "No",
  };
};

/* ───────────────────────── OT import helpers ───────────────────────── */

const OT_PAY_UNIT = "008";
const OT_DESCRIPTION = "OVER TIME PAY";
const OT_WORKING_HOURS = 9;
const OT_HOLIDAY_RATE = 1.5;

/* Possible field names for the gross salary in the lookup response */
const GROSS_KEYS = [
  "gross_sal",
  "GROSS_SAL",
  "fixed_gross_sal",
  "FIXED_GROSS_SAL",
  "gross_salary",
  "GROSS_SALARY",
  "gross",
  "GROSS",
];

/* Picks the gross value from the lookup response; falls back to the first numeric column */
const extractGross = (response: any): number => {
  const row = Array.isArray(response) ? response[0] : response;
  if (!row || typeof row !== "object") return NaN;
  for (const k of GROSS_KEYS) {
    if (row[k] !== null && row[k] !== undefined && row[k] !== "") return Number(row[k]);
  }
  for (const v of Object.values(row)) {
    if (v !== null && v !== undefined && v !== "" && Number.isFinite(Number(v))) {
      return Number(v);
    }
  }
  return NaN;
};

/* Header matching ignores case, spaces and punctuation: "EMP CODE" → "empcode" */
const normKey = (k: string) => k.toLowerCase().replace(/[^a-z0-9]/g, "");

const pickCell = (row: Record<string, any>, aliases: string[]) => {
  for (const [k, v] of Object.entries(row)) {
    if (aliases.includes(normKey(k))) return v;
  }
  return undefined;
};

const toHours = (v: any) => {
  const s = String(v ?? "").trim();
  if (s === "") return 0;
  return Number(s);
};

/* "00766" and 766 match; letters+digits like "AM092" are only upper-cased */
const normCode = (v: any) => {
  const s = String(v ?? "").trim().toUpperCase();
  return /^\d+$/.test(s) ? s.replace(/^0+/, "") || "0" : s;
};

const EMP_ID_FIELDS = [
  ["employee_id", "EMPLOYEE_ID"],
  ["employee_code", "EMPLOYEE_CODE"],
  ["alternate_id", "ALTERNATE_ID"],
] as const;

const indexEmployees = (employees: any[]) => {
  const map = new Map<string, any>();
  for (const [lower, upper] of EMP_ID_FIELDS) {
    employees.forEach((emp) => {
      const n = normCode(emp?.[lower] ?? emp?.[upper]);
      if (n && !map.has(n)) map.set(n, emp);
    });
  }
  return map;
};

const CODE_HEADER_ALIASES = ["empcode", "employeecode", "code"];

/* Finds the header row (the one containing EMP CODE) on any sheet and
   returns the rows below it as objects keyed by header text */
const readOtSheetRows = (wb: XLSX.WorkBook): Record<string, any>[] => {
  for (const name of wb.SheetNames) {
    const grid = XLSX.utils.sheet_to_json<any[]>(wb.Sheets[name], {
      header: 1,
      defval: "",
      blankrows: false,
    });
    const headerIdx = grid.findIndex((r) =>
      r.some((c) => CODE_HEADER_ALIASES.includes(normKey(String(c)))),
    );
    if (headerIdx === -1) continue;

    const headers = grid[headerIdx].map((c) => String(c));
    return grid.slice(headerIdx + 1).map((r) => {
      const obj: Record<string, any> = {};
      headers.forEach((h, i) => {
        if (h.trim()) obj[h] = r[i] ?? "";
      });
      return obj;
    });
  }
  return [];
};

const daysInMonthOf = (ymd: string) => {
  const [y, m] = ymd.split("-").map(Number);
  return new Date(y, m, 0).getDate();
};

/* (gross / days / 9) * normalHrs  +  (gross / days / 9) * 1.5 * holidayHrs */
const calcOtPay = (
  gross: number,
  daysInMonth: number,
  normalHrs: number,
  holidayHrs: number,
) => {
  const hourly = gross / daysInMonth / OT_WORKING_HOURS;
  const pay = hourly * normalHrs + hourly * OT_HOLIDAY_RATE * holidayHrs;
  return Math.round(pay * 10000) / 10000; // NUMBER(18,4)
};

/* ───────────────────── UI building blocks ───────────────────── */

function HeaderBlock({
  label,
  icon,
  children,
  actions,
  gridCols = "grid-cols-2",
  bodyClass,
  className = "",
}: {
  label: string;
  icon: ReactNode;
  children: ReactNode;
  actions?: ReactNode;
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
        {actions && <span className="ml-auto">{actions}</span>}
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
  label,
  required,
  error,
  className = "",
  children,
}: {
  label: string;
  required?: boolean;
  error?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <label className={`flex min-w-0 flex-col gap-0.5 ${className}`}>
      <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-600">
        {label}
        {required && <span className="ml-1 text-destructive">*</span>}
      </span>
      {children}
      {error && <span className="text-[10px] text-destructive">{error}</span>}
    </label>
  );
}

function SummaryItem({ label, value }: { label: string; value: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 truncate">
      <span className="font-semibold text-[#00378C]">{label}:</span>
      <span className="truncate font-medium">{value}</span>
    </span>
  );
}

/* ─────────────────────────────────────────────────────────────
   Main Form (forwardRef so parent can trigger save)
   ───────────────────────────────────────────────────────────── */
export const AddSalaryAdditionDeductionForm = forwardRef<SalaryFormHandle, Props>(
  function AddSalaryAdditionDeductionForm({ mode, existingData, onClose }, ref) {
    const { user } = useAuth();
    const { toast } = useToast();
    const readonly = mode === "view";
    const isEdit = mode === "edit";

    const [detailRows, setDetailRows] = useState<SalaryAdditionDeductionDetailRow[]>([]);
    const [errors, setErrors] = useState<{ docDate?: string }>({});
    const [showHeader, setShowHeader] = useState(true);

    const otFileRef = useRef<HTMLInputElement>(null);
    const [otImporting, setOtImporting] = useState(false);

    const initialValues = useMemo(
      () => getInitialFormValues(existingData),
      [existingData],
    );

    const formik = useFormik({
      enableReinitialize: true,
      initialValues,
      onSubmit: () => undefined,
    });

    /* ── Add mode: pre-fill from HR_DUTY_IN_CHARGE ──
         From / Signatory  ← HR Manager      (ASSIGNED_USER, USER_DESIGNATION)
         To                ← Finance Manager (ASSIGNED_USER, USER_DESIGNATION)
       Only empty fields are filled, so anything already typed is kept.
       Edit / view modes keep the saved values. */
    useEffect(() => {
      if (mode !== "add" || !user?.company_code) return;

      let cancelled = false;
      (async () => {
        try {
          const company = String(user.company_code).replace(/'/g, "''");
          const res = await api.post("/api/wms/inbound/executeRawSql", {
            raw_sql: `SELECT ASSIGNED_POSITION, ASSIGNED_USER, USER_DESIGNATION FROM HR_DUTY_IN_CHARGE WHERE COMPANY_CODE = '${company}' AND UPPER(TRIM(USER_DESIGNATION)) IN ('HR MANAGER', 'FINANCE MANAGER')`,
          });
          const rows: any[] = Array.isArray(res.data?.data)
            ? res.data.data
            : Array.isArray(res.data)
              ? res.data
              : [];
          if (cancelled || rows.length === 0) return;

          const desigOf = (r: any) =>
            normalizeValue(r?.USER_DESIGNATION ?? r?.user_designation).trim().toUpperCase();
          const nameOf = (r: any) => normalizeValue(r?.ASSIGNED_USER ?? r?.assigned_user);
          const positionOf = (r: any) =>
            normalizeValue(r?.USER_DESIGNATION ?? r?.user_designation);

          const hr = rows.find((r) => desigOf(r) === "HR MANAGER");
          const fin = rows.find((r) => desigOf(r) === "FINANCE MANAGER");

          formik.setValues((prev) => ({
            ...prev,
            nameFrom: prev.nameFrom || (hr ? nameOf(hr) : ""),
            addrFrom: prev.addrFrom || (hr ? positionOf(hr) : ""),
            signatoryName: prev.signatoryName || (hr ? nameOf(hr) : ""),
            signatoryPosition: prev.signatoryPosition || (hr ? positionOf(hr) : ""),
            nameTo: prev.nameTo || (fin ? nameOf(fin) : ""),
            addrTo: prev.addrTo || (fin ? positionOf(fin) : ""),
          }));
        } catch (error) {
          console.error("HR / Finance manager lookup failed:", error);
        }
      })();

      return () => {
        cancelled = true;
      };
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [mode, user?.company_code]);

    const payCompType = formik.values.docType === "DED" ? "D" : "E";

    /* ── lookups ── */
    const loadEmployees = useCallback(async () => {
      const response = await getDynamicLookup({
        parameter: "HR_ADDITION_DEDUCTION_EMPLOYEE_DROP_DOWN",
        loginid: user?.loginid ?? "",
        code1: user?.company_code ?? "",
      });
      return Array.isArray(response) ? response : [];
    }, [user?.loginid, user?.company_code]);

    const loadPayUnits = useCallback(async () => {
      const response = await getDynamicLookup({
        parameter: "PAY_COMPONENT_PAY_UNIT_SAL",
        loginid: user?.loginid ?? "",
        code1: user?.company_code ?? "",
        code2: payCompType,
      });
      return Array.isArray(response) ? response : [];
    }, [user?.loginid, user?.company_code, payCompType]);

    /* ── load detail lines on edit / view ── */
    useEffect(() => {
      if (mode === "add") {
        setDetailRows([]);
        return;
      }
      const docNo = Number(existingData?.doc_no ?? existingData?.docNo);
      if (!docNo || Number.isNaN(docNo)) return;

      let cancelled = false;
      (async () => {
        try {
          const response = await getDynamicLookup({
            parameter: "HR_ADDITION_DEDUCTION_DETAIL",
            loginid: user?.loginid ?? "",
            code1: user?.company_code ?? "",
            number1: docNo,
          });
          const rows = Array.isArray(response) ? response : [];
          if (!cancelled) setDetailRows(rows.map(mapDetailApiRow));
        } catch (error) {
          console.error("Failed to fetch detail rows:", error);
          if (!cancelled) {
            setDetailRows([]);
            toast.error("Unable to load detail lines");
          }
        }
      })();
      return () => {
        cancelled = true;
      };
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [mode, existingData, user?.loginid, user?.company_code]);

    /* ── line handlers ── */
    const updateRow = (
      rowKey: number | string,
      patch: Partial<SalaryAdditionDeductionDetailRow>,
    ) => {
      setDetailRows((prev) =>
        prev.map((row) =>
          String(row.srNo) === String(rowKey) ? { ...row, ...patch } : row,
        ),
      );
    };

    const handleAddDetailRow = () => {
      setDetailRows((prev) => [
        ...prev,
        {
          srNo: prev.length > 0 ? Number(prev[prev.length - 1]?.srNo || 0) + 1 : 1,
          employeeId: "",
          employeeCode: "",
          employee: "",
          payUnit: "",
          description: "",
          amount: "",
          effectiveFrom: "",
          cancel: "No",
        },
      ]);
    };

    const handleRemoveDetailRow = (rowKey: number | string) => {
      setDetailRows((prev) => prev.filter((row) => String(row.srNo) !== String(rowKey)));
    };

    /* ── OT import (Excel: EMP CODE | EMPLOYEE NAME (FULL) | POSITION | Normal Hours | Holiday Hours) ── */
    const handleOtFile = async (e: ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      e.target.value = ""; // allow re-selecting the same file
      if (!file) return;

      if (formik.values.docType !== "ADD") {
        toast.warning("OT import is only available for Addition documents");
        return;
      }
      const effective = formik.values.docDate;
      if (!effective) {
        toast.warning("Set the Doc Date first (it decides the month and Effective From)");
        return;
      }
      const daysInMonth = daysInMonthOf(effective);

      setOtImporting(true);
      try {
        /* 1. read sheet */
        const wb = XLSX.read(await file.arrayBuffer(), { type: "array" });
        const sheetRows = readOtSheetRows(wb);
        console.log("[OT] sheet rows:", sheetRows.length, "first row:", sheetRows[0]);
        if (sheetRows.length === 0) {
          toast.warning("Could not find a header row containing EMP CODE in the file");
          return;
        }

        /* 2. employee master, indexed by every identifier field */
        let employees: any[] = [];
        try {
          employees = await loadEmployees();
        } catch (err) {
          console.error("[OT] employee lookup failed:", err);
        }
        const empMap = indexEmployees(employees);
        console.log("[OT] employees from lookup:", employees.length);
        console.log("[OT] employee field names:", Object.keys(employees[0] ?? {}));
        console.log("[OT] employee sample:", employees.slice(0, 3));

        /* 3. parse rows */
        const parsed = sheetRows
          .map((r, i) => ({
            line: i + 2,
            code: String(pickCell(r, ["empcode", "employeecode", "code"]) ?? "").trim(),
            name: String(
              pickCell(r, ["employeenamefull", "employeename", "name"]) ?? "",
            ).trim(),
            normal: toHours(pickCell(r, ["normalhours", "normalhrs", "normal"])),
            holiday: toHours(pickCell(r, ["holidayhours", "holidayhrs", "holiday"])),
          }))
          .filter((p) => p.code !== "");
        console.log("[OT] sheet codes:", parsed.map((p) => p.code));

        if (parsed.length === 0) {
          toast.warning("No rows with an EMP CODE were found");
          return;
        }

        /* 4. resolve employees + fetch gross once per unique sheet code */
        const resolved = parsed.map((p) => {
          const key = normCode(p.code);
          return { ...p, key, emp: empMap.get(key) };
        });
        resolved.forEach((p) =>
          console.log(`[OT] match ${p.code} ->`, p.emp ? "FOUND" : "NOT IN DROPDOWN", p.emp ?? ""),
        );

        const grossMap = new Map<string, number>();
        const seen = new Map<string, (typeof resolved)[number]>();
        resolved.forEach((p) => {
          if (!seen.has(p.key)) seen.set(p.key, p);
        });
        await Promise.all(
          [...seen.entries()].map(async ([key, p]) => {
            const lookupCode = String(
              p.emp?.employee_code ?? p.emp?.EMPLOYEE_CODE ?? p.code,
            );
            try {
              const res = await getDynamicLookup({
                parameter: "HR_ABSENT_MEMO_FIXED_GROSS_SAL",
                loginid: user?.loginid ?? "",
                code1: user?.company_code ?? "",
                code2: lookupCode,
              });
              const gross = extractGross(res);
              console.log(`[OT] gross for ${lookupCode}:`, res, "->", gross);
              grossMap.set(key, gross);
            } catch (err) {
              console.error(`[OT] gross failed for ${lookupCode}`, err);
              grossMap.set(key, NaN);
            }
          }),
        );

        /* 5. build lines */
        const skipped: string[] = [];
        const newRows: SalaryAdditionDeductionDetailRow[] = [];
        let fallbackCount = 0;
        let nextSr =
          detailRows.length > 0
            ? Number(detailRows[detailRows.length - 1].srNo || 0)
            : 0;
        const alreadyInGrid = new Set(
          detailRows.flatMap((r) => [normCode(r.employeeCode), normCode(r.employeeId)]),
        );

        for (const p of resolved) {
          const { key, emp } = p;
          const gross = grossMap.get(key);

          if (
            !Number.isFinite(p.normal) ||
            !Number.isFinite(p.holiday) ||
            p.normal < 0 ||
            p.holiday < 0
          ) {
            skipped.push(`Row ${p.line}: invalid hours for ${p.code}`);
            continue;
          }
          if (p.normal === 0 && p.holiday === 0) {
            skipped.push(`Row ${p.line}: no OT hours for ${p.code}`);
            continue;
          }
          if (gross === undefined || !Number.isFinite(gross) || gross <= 0) {
            skipped.push(`Row ${p.line}: gross salary not found for ${p.code}`);
            continue;
          }

          /* Identity: dropdown record if found, otherwise the sheet value + sheet name */
          const employeeId = emp
            ? String(emp?.employee_id ?? emp?.EMPLOYEE_ID ?? p.code)
            : p.code;
          const employeeCode = emp
            ? String(emp?.employee_code ?? emp?.EMPLOYEE_CODE ?? p.code)
            : p.code;
          const employeeName = emp
            ? String(
                emp?.rpt_name ??
                  emp?.RPT_NAME ??
                  emp?.employee_name ??
                  emp?.EMPLOYEE_NAME ??
                  p.name ??
                  "",
              )
            : p.name;

          if (employeeId.length > DETAIL_LIMITS.employeeId) {
            skipped.push(
              `Row ${p.line}: ${p.code} not in lookup and longer than ${DETAIL_LIMITS.employeeId} chars`,
            );
            continue;
          }

          const idKey = normCode(employeeId);
          const codeKey = normCode(employeeCode);
          if (alreadyInGrid.has(idKey) || alreadyInGrid.has(codeKey)) {
            skipped.push(`Row ${p.line}: ${p.code} already in the grid`);
            continue;
          }
          alreadyInGrid.add(idKey);
          alreadyInGrid.add(codeKey);

          if (!emp) {
            fallbackCount += 1;
            console.warn(
              `[OT] ${p.code} not in dropdown lookup, using sheet value as ID/code`,
            );
          }

          const amount = calcOtPay(gross, daysInMonth, p.normal, p.holiday);
          console.log(
            `[OT] ${p.code}: gross=${gross} days=${daysInMonth} normal=${p.normal} holiday=${p.holiday} -> ${amount}`,
          );

          newRows.push({
            srNo: ++nextSr,
            employeeId,
            employeeCode,
            employee: employeeName,
            payUnit: OT_PAY_UNIT,
            description: OT_DESCRIPTION,
            amount: String(amount),
            effectiveFrom: effective,
            cancel: "No",
          });
        }

        if (newRows.length > 0) setDetailRows((prev) => [...prev, ...newRows]);

        const fallbackNote =
          fallbackCount > 0
            ? ` ${fallbackCount} line(s) were not in the employee dropdown; the sheet value was used as ID and code, so please verify them.`
            : "";

        if (skipped.length === 0) {
          const msg = `${newRows.length} OT line(s) imported.${fallbackNote}`;
          fallbackCount > 0 ? toast.warning(msg) : toast.success(msg);
        } else {
          toast.warning(
            `${newRows.length} imported, ${skipped.length} skipped. ${skipped
              .slice(0, 3)
              .join(" | ")}${skipped.length > 3 ? " …" : ""}${fallbackNote}`,
          );
          console.warn("[OT] skipped rows:", skipped);
        }
      } catch (err) {
        console.error("[OT] import failed:", err);
        toast.error("Unable to read the Excel file");
      } finally {
        setOtImporting(false);
      }
    };

    const totalAmount = detailRows.reduce(
      (sum, row) => sum + (Number(row.amount) || 0),
      0,
    );

    /* ── validation ── */
    const validate = (): string | null => {
      /* ── Header: required ── */
      const next: { docDate?: string } = {};
      if (!formik.values.docDate) next.docDate = "Doc Date is required";
      setErrors(next);
      if (next.docDate) return next.docDate;

      /* ── Header: max length ── */
      const v = formik.values;
      const headerChecks: Array<[string, string | undefined, number]> = [
        ["Ref No", v.refNo, HEADER_LIMITS.refNo],
        ["Name From", v.nameFrom, HEADER_LIMITS.nameFrom],
        ["Name To", v.nameTo, HEADER_LIMITS.nameTo],
        ["Addr From", v.addrFrom, HEADER_LIMITS.addrFrom],
        ["Addr To", v.addrTo, HEADER_LIMITS.addrTo],
        ["Letter Subject", v.lettrSubject, HEADER_LIMITS.lettrSubject],
        ["Remarks 1", v.remarks1, HEADER_LIMITS.remarks1],
        ["Remarks 2", v.remarks2, HEADER_LIMITS.remarks2],
        ["Signatory Name", v.signatoryName, HEADER_LIMITS.signatoryName],
        ["Signatory Position", v.signatoryPosition, HEADER_LIMITS.signatoryPosition],
      ];
      for (const [label, val, max] of headerChecks) {
        if ((val || "").length > max) return `${label} must be ≤ ${max} characters`;
      }

      /* ── Detail: at least one line ── */
      if (detailRows.length === 0) return "Please add at least one detail line";

      /* ── Detail: per-line required + length + numeric ── */
      for (const row of detailRows) {
        const at = `Row ${row.srNo}`;

        // Employee (id + code together, both from the lookup)
        if (!row.employeeId) return `${at}: Employee is required`;
        if (!row.employeeCode) return `${at}: Employee Code is required`;
        if (row.employeeId.length > DETAIL_LIMITS.employeeId)
          return `${at}: Employee ID must be ≤ ${DETAIL_LIMITS.employeeId} characters`;
        if (row.employeeCode.length > DETAIL_LIMITS.employeeCode)
          return `${at}: Employee Code must be ≤ ${DETAIL_LIMITS.employeeCode} characters`;

        // Pay Unit
        if (!row.payUnit) return `${at}: Pay Unit is required`;
        if (row.payUnit.length > DETAIL_LIMITS.payUnit)
          return `${at}: Pay Unit must be ≤ ${DETAIL_LIMITS.payUnit} characters`;

        // Effective From
        if (!row.effectiveFrom) return `${at}: Effective From is required`;

        // Amount — NUMBER(18,4)
        const amtRaw = String(row.amount ?? "").trim();
        if (!amtRaw) return `${at}: Amount is required`;
        const amt = Number(amtRaw);
        if (!Number.isFinite(amt)) return `${at}: Amount is not a valid number`;
        if (amt < 0) return `${at}: Amount cannot be negative`;
        if (amt > AMOUNT_MAX) return `${at}: Amount exceeds allowed size`;
        const [intPart = "", decPart = ""] = amtRaw.split(".");
        if (intPart.replace(/^-/, "").length > 14)
          return `${at}: Amount can have at most 14 integer digits`;
        if (decPart.length > AMOUNT_DECIMALS)
          return `${at}: Amount can have at most ${AMOUNT_DECIMALS} decimals`;

        // Cancel (defaults to "No", kept for safety)
        if (!row.cancel) return `${at}: Cancel is required`;
      }

      return null;
    };

    /* ── submit (called by the page header Save button) ── */
    const handleSubmit = async () => {
      const error = validate();
      if (error) {
        toast.warning(error);
        return;
      }

      const values = formik.values;

      try {
        const header = {
          company_code: user?.company_code ?? "",
          doc_type: values.docType,
          doc_no: values.docNo ? Number(values.docNo) : null,
          doc_date: values.docDate
            ? new Date(values.docDate).toISOString()
            : new Date().toISOString(),
          ref_no: values.refNo || "",
          name_from: values.nameFrom || "",
          addr_from: values.addrFrom || "",
          name_to: values.nameTo || "",
          addr_to: values.addrTo || "",
          lettr_subject: values.lettrSubject || "",
          remarks_1: values.remarks1 || "",
          remarks_2: values.remarks2 || "",
          signatory_name: values.signatoryName || "",
          signatory_position: values.signatoryPosition || "",
          amount: totalAmount,
          user_id: user?.loginid || "",
        };

        const details = detailRows.map((row, index) => ({
          company_code: user?.company_code ?? "",
          doc_type: values.docType,
          doc_no: values.docNo ? Number(values.docNo) : null,
          sr_no: Number(row.srNo) || index + 1,
          employee_id: row.employeeId || "",
          emplyee_code: row.employeeCode || "",
          pay_comp_id: row.payUnit || "",
          amount: Number(row.amount || 0),
          recover_mth_amt: Number(row.amount || 0),
          recover_from_dt: row.effectiveFrom
            ? new Date(row.effectiveFrom).toISOString()
            : undefined,
          cancel_status: row.cancel === "Yes" ? "Y" : "N",
        }));

        const success = await hrSalaryAdvDedServiceInstance.upsertHrSalaryAdvDed({
          header,
          details,
          loginid: user?.loginid || "",
        });

        if (!success) throw new Error(isEdit ? "Update Failed" : "Save Failed");
        toast.success(isEdit ? "Updated Successfully" : "Saved Successfully");
        onClose(true);
      } catch (error) {
        console.error("Salary Addition/Deduction save error:", error);
        toast.error(error instanceof Error ? error.message : "Error while saving data");
      }
    };

    useImperativeHandle(ref, () => ({
      save: handleSubmit,
    }));

    const text = (name: keyof typeof initialValues) => ({
      name,
      value: formik.values[name] ?? "",
      onChange: formik.handleChange,
      disabled: readonly,
    });

    /* ── detail grid columns (DataTable) ── */
    const detailColumns = useMemo<ColumnDef<SalaryAdditionDeductionDetailRow>[]>(
      () => [
        {
          id: "sno",
          header: "No",
          size: 55,
          enableSorting: false,
          enableColumnFilter: false,
          cell: ({ row }) => (
            <span className="text-xs font-medium text-muted-foreground">
              {row.index + 1}
            </span>
          ),
        },
        {
          accessorKey: "employeeId",
          header: "Employee",
          size: 220,
          enableSorting: false,
          enableColumnFilter: false,
          cell: ({ row }) => (
            <LookupField
              label="Employee"
              compact
              dense
              disabled={readonly}
              value={row.original.employeeCode}
              displayValue={row.original.employee}
              columns={[
                { field: "employee_code", header: "Employee Code" },
                { field: "employee_id", header: "Employee ID" },
                { field: "rpt_name", header: "Employee Name" },
              ]}
              valueField="employee_code"
              displayFields={["rpt_name"]}
              loadOptions={loadEmployees}
              onChange={(value: any, opt: any) =>
                updateRow(row.original.srNo, {
                  employeeId: String(opt?.employee_id ?? opt?.EMPLOYEE_ID ?? ""),
                  employeeCode: String(
                    opt?.employee_code ?? opt?.EMPLOYEE_CODE ?? value ?? "",
                  ),
                  employee: String(
                    opt?.rpt_name ??
                      opt?.RPT_NAME ??
                      opt?.employee_name ??
                      opt?.EMPLOYEE_NAME ??
                      "",
                  ),
                })
              }
            />
          ),
        },
        {
          accessorKey: "payUnit",
          header: "Pay Unit",
          size: 200,
          enableSorting: false,
          enableColumnFilter: false,
          cell: ({ row }) => (
            <LookupField
              label="Pay Unit"
              compact
              dense
              disabled={readonly}
              value={row.original.payUnit}
              columns={[
                { field: "value_code", header: "Value Code" },
                { field: "value_desc", header: "Description" },
              ]}
              valueField="value_code"
              displayFields={["value_code", "value_desc"]}
              loadOptions={loadPayUnits}
              onChange={(value: any, selected: any) =>
                updateRow(row.original.srNo, {
                  payUnit: String(value ?? ""),
                  description: String(
                    selected?.value_desc ??
                      selected?.VALUE_DESC ??
                      row.original.description ??
                      "",
                  ),
                })
              }
            />
          ),
        },
        {
          accessorKey: "description",
          header: "Description",
          size: 240,
          enableSorting: false,
          enableColumnFilter: false,
          cell: ({ row }) => (
            <Input
              className="h-7 px-2 text-sm"
              disabled={readonly}
              value={row.original.description}
              onChange={(e) =>
                updateRow(row.original.srNo, { description: e.target.value })
              }
            />
          ),
        },
        {
          accessorKey: "amount",
          header: "Amount",
          size: 130,
          enableSorting: false,
          enableColumnFilter: false,
          cell: ({ row }) => (
            <Input
              type="number"
              step="0.0001"
              min="0"
              max={String(AMOUNT_MAX)}
              className="h-7 px-2 text-right font-mono text-sm"
              disabled={readonly}
              value={String(row.original.amount ?? "")}
              onChange={(e) => updateRow(row.original.srNo, { amount: e.target.value })}
            />
          ),
        },
        {
          accessorKey: "effectiveFrom",
          header: "Effective From",
          size: 150,
          enableSorting: false,
          enableColumnFilter: false,
          cell: ({ row }) => (
            <Input
              type="date"
              className="h-7 px-2 text-sm"
              disabled={readonly}
              value={row.original.effectiveFrom}
              onChange={(e) =>
                updateRow(row.original.srNo, { effectiveFrom: e.target.value })
              }
            />
          ),
        },
        {
          accessorKey: "cancel",
          header: "Cancel",
          size: 100,
          enableSorting: false,
          enableColumnFilter: false,
          cell: ({ row }) => (
            <Select
              className="h-7 px-2 text-sm"
              disabled={readonly}
              value={row.original.cancel}
              onChange={(e) => updateRow(row.original.srNo, { cancel: e.target.value })}
            >
              <option value="No">No</option>
              <option value="Yes">Yes</option>
            </Select>
          ),
        },
        ...(readonly
          ? []
          : ([
              {
                id: "actions",
                header: "",
                size: 50,
                enableSorting: false,
                enableColumnFilter: false,
                cell: ({ row }: { row: { original: SalaryAdditionDeductionDetailRow } }) => (
                  <div className="flex justify-center">
                    <button
                      type="button"
                      className="h-6 w-6 grid place-items-center text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
                      onClick={() => handleRemoveDetailRow(row.original.srNo)}
                      title="Remove row"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                ),
              } as ColumnDef<SalaryAdditionDeductionDetailRow>,
            ])),
      ],
      // eslint-disable-next-line react-hooks/exhaustive-deps
      [readonly, loadEmployees, loadPayUnits],
    );

    // ── UI ──────────────────────────────────────────────────
    return (
      <div className="freight-workspace-ui freight-enquiry-editor freight-dense-form freight-ui-standard grid gap-2">
        {!showHeader ? (
          /* Collapsed: one-line summary */
          <div className="flex items-center justify-between rounded-lg border border-blue-200 bg-blue-50/70 px-3.5 py-1.5 text-xs shadow-xs">
            <div className="flex min-w-0 flex-wrap items-center gap-4 text-slate-700">
              <SummaryItem label="Doc No" value={formik.values.docNo || "Auto"} />
              <SummaryItem
                label="Doc Date"
                value={formatDisplayDate(formik.values.docDate) || "-"}
              />
              <SummaryItem label="Doc Type" value={formik.values.docType} />
              <SummaryItem label="Lines" value={String(detailRows.length)} />
              <SummaryItem label="Total" value={totalAmount.toFixed(4)} />
            </div>
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="ml-2 h-6 shrink-0 cursor-pointer border-[#00378C] text-xs font-semibold text-[#00378C] hover:bg-blue-100/60"
              onClick={() => setShowHeader(true)}
            >
              Show Header Fields <ChevronDown size={13} className="ml-1" />
            </Button>
          </div>
        ) : (
          <div className="overflow-hidden rounded-md border-2 border-gray-100 bg-card">
            <div className="grid items-stretch gap-1.5 p-1.5 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)_minmax(0,1.3fr)]">
              {/* ══ Block 1: Document Details ══ */}
              <HeaderBlock
                label="Document Details"
                icon={<FileText size={11} />}
                actions={
                  <button
                    type="button"
                    onClick={() => setShowHeader(false)}
                    className="inline-flex cursor-pointer items-center gap-1 text-[11px] font-semibold text-[#00378C] hover:underline"
                  >
                    Hide <ChevronUp size={12} />
                  </button>
                }
              >
                <CField label="Doc No">
                  <Input
                    className={CTL}
                    {...text("docNo")}
                    disabled={readonly || isEdit}
                    placeholder={isEdit ? "" : "Auto"}
                  />
                </CField>

                <CField
                  label="Doc Date"
                  required
                  error={errors.docDate}
                  className="max-w-[150px]"
                >
                  <Input type="date" className={CTL} {...text("docDate")} />
                </CField>

                <CField label="Doc Type">
                  <Select
                    className={CTL}
                    name="docType"
                    value={formik.values.docType}
                    onChange={(e) => {
                      const docType = e.target.value;
                      formik.setValues((prev) => ({
                        ...prev,
                        docType,
                        lettrSubject: subjectForDocType(prev.lettrSubject, docType),
                      }));
                      setDetailRows((prev) =>
                        prev.map((row) => ({ ...row, payUnit: "", description: "" })),
                      );
                    }}
                    disabled={readonly}
                  >
                    <option value="ADD">Addition</option>
                    <option value="DED">Deduction</option>
                  </Select>
                </CField>

                <CField label="Ref No">
                  <Input className={CTL} {...text("refNo")} maxLength={HEADER_LIMITS.refNo} />
                </CField>
              </HeaderBlock>

              {/* ══ Block 2: From, To & Signatory ══ */}
              <HeaderBlock label="From, To & Signatory" icon={<UserCheck size={11} />}>
                <CField label="Name From">
                  <Input
                    className={CTL}
                    {...text("nameFrom")}
                    maxLength={HEADER_LIMITS.nameFrom}
                  />
                </CField>
                <CField label="Name To">
                  <Input
                    className={CTL}
                    {...text("nameTo")}
                    maxLength={HEADER_LIMITS.nameTo}
                  />
                </CField>
                <CField label="Addr From">
                  <Input
                    className={CTL}
                    {...text("addrFrom")}
                    maxLength={HEADER_LIMITS.addrFrom}
                  />
                </CField>
                <CField label="Addr To">
                  <Input
                    className={CTL}
                    {...text("addrTo")}
                    maxLength={HEADER_LIMITS.addrTo}
                  />
                </CField>
                <CField label="Signatory Name">
                  <Input
                    className={CTL}
                    {...text("signatoryName")}
                    maxLength={HEADER_LIMITS.signatoryName}
                  />
                </CField>
                <CField label="Signatory Position">
                  <Input
                    className={CTL}
                    {...text("signatoryPosition")}
                    maxLength={HEADER_LIMITS.signatoryPosition}
                  />
                </CField>
              </HeaderBlock>

              {/* ══ Block 3: Letter Details ══ */}
              <HeaderBlock label="Letter Details" icon={<StickyNote size={11} />}>
                <CField label="Letter Subject" className="col-span-2">
                  <Input
                    className={CTL}
                    {...text("lettrSubject")}
                    maxLength={HEADER_LIMITS.lettrSubject}
                  />
                </CField>
                <CField label="Remarks 1">
                  <textarea
                    className={TEXTAREA}
                    {...text("remarks1")}
                    maxLength={HEADER_LIMITS.remarks1}
                  />
                </CField>
                <CField label="Remarks 2">
                  <textarea
                    className={TEXTAREA}
                    {...text("remarks2")}
                    maxLength={HEADER_LIMITS.remarks2}
                  />
                </CField>
              </HeaderBlock>
            </div>
          </div>
        )}

        {/* ══ Lines card: toolbar (title · count · OT Import · Add Row), grid, total chip ══ */}
        <div className="min-w-0 overflow-hidden rounded-md border border-[#cbd5e1] bg-card shadow-sm">
          <div className="flex items-center justify-between border-b border-[#cbd5e1] bg-slate-50 px-3 py-1.5">
            <div className="flex items-center gap-2">
              <span className="grid h-5 w-5 place-items-center rounded bg-[#00378C] text-white">
                <ListChecks size={11} />
              </span>
              <h3 className="m-0 text-xs font-bold uppercase tracking-wider text-[#00378C]">
                Detail Lines
              </h3>
              <span className="inline-flex items-center rounded-full border border-blue-200 bg-blue-50 px-2 py-0.5 text-[11px] font-semibold text-[#00378C]">
                {detailRows.length} {detailRows.length === 1 ? "line" : "lines"}
              </span>
            </div>

            {!readonly && (
              <div className="flex items-center gap-2">
                <input
                  ref={otFileRef}
                  type="file"
                  accept=".xlsx,.xls,.csv"
                  className="hidden"
                  onChange={handleOtFile}
                />
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-7 gap-1 px-2.5 text-xs"
                  title="Import overtime from Excel"
                  disabled={otImporting || formik.values.docType !== "ADD"}
                  onClick={() => otFileRef.current?.click()}
                >
                  <Upload size={13} /> {otImporting ? "Importing…" : "OT Import"}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  className="h-7 gap-1 px-2.5 text-xs"
                  title="Add row"
                  onClick={handleAddDetailRow}
                >
                  <Plus size={13} /> Add Row
                </Button>
              </div>
            )}
          </div>

          <div className="p-2">
            <DataTable
              columns={detailColumns}
              data={detailRows}
              emptyText={readonly ? "No lines" : "No lines — click Add Row to start."}
              height={240}
              minWidth={1000}
              density="grid"
              getRowId={(_row, index) => String(index)}
            />
          </div>

          <div className="flex flex-wrap items-center justify-end gap-3 border-t border-[#cbd5e1] bg-slate-50/95 px-4 py-2">
            <div className="flex min-h-9 items-center gap-3 rounded-md border-2 border-[#00378c]/50 bg-blue-50 px-4 py-1.5 shadow-2xs">
              <span className="text-xs font-bold uppercase tracking-wider text-[#00378c]">
                Total Amount
              </span>
              <strong className="font-mono text-base font-black tabular-nums text-[#00378c]">
                {totalAmount.toFixed(4)}
              </strong>
            </div>
          </div>
        </div>
      </div>
    );
  },
);

export default AddSalaryAdditionDeductionForm;