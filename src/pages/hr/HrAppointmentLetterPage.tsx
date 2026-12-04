import type { ColumnDef } from "@tanstack/react-table";
import { Edit2, Eye, FileSignature, Loader2, Plus, Save, Trash2, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { executeDynamicDelete, getDynamicLookup } from "../../api/lookups";
import { useToast } from "../../components/ui/AlertToast";
import { Button } from "../../components/ui/Button";
import { DataTable } from "../../components/ui/DataTable";
import { Dialog } from "../../components/ui/Dialog";
import { useAuth } from "../../state/AuthContext";
import {
  AddHrAppointmentLetterForm,
  type ApptLetterFormHandle,
  type FormMode,
} from "./AddHrAppointmentLetterForm";

type ApptLetterRow = {
  doc_no: string | number;
  doc_date?: string;
  emp_code?: string;
  emp_name?: string;
  desig?: string;
  desg_name?: string;
  dept_code?: string;
  appoint_date?: string;
  ppt_no?: string;
  remarks?: string;
  signatory_name?: string;
  signatory_position?: string;
  created_at?: string;
};

// TODO: confirm the delete parameter name with your DB team
const DELETE_PARAM = "HR_CAM_APPOINTMENT_LETTER_DELETE";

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

const parseTime = (input: unknown): number => {
  const t = Date.parse(String(input ?? "").trim());
  return Number.isNaN(t) ? -Infinity : t;
};

const formatDate = (val: unknown) => {
  if (!val) return "-";
  const d = new Date(String(val));
  return Number.isNaN(d.getTime()) ? String(val) : d.toLocaleDateString("en-GB");
};

export function HrAppointmentLetterPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const loginid = user?.loginid ?? "";
  const companyCode = user?.company_code ?? "";

  const [rows, setRows] = useState<ApptLetterRow[]>([]);
  const [loading, setLoading] = useState(false);

  const [formOpen, setFormOpen] = useState(false);
  const [formMode, setFormMode] = useState<FormMode>("add");
  const [activeRow, setActiveRow] = useState<ApptLetterRow | null>(null);
  const [formKey, setFormKey] = useState(0);
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<ApptLetterRow | null>(null);
  const [deleting, setDeleting] = useState(false);

  const formRef = useRef<ApptLetterFormHandle>(null);
  const readonly = formMode === "view";
  const editing = formMode === "edit";

  // ── Main grid ────────────────────────────────────────────────────────────
  const loadRows = useCallback(async () => {
    if (!companyCode) return;
    setLoading(true);
    try {
      const data = await getDynamicLookup({
        parameter: "HR_CAM_APPOINTMENT_LETTER",
        loginid,
        code1: companyCode,
        code2: "",
        code3: "",
        code4: "",
        number1: 0, number2: 0, number3: 0, number4: 0,
        date1: null, date2: null, date3: null, date4: null,
      });
      const raw = Array.isArray(data) ? (data as Record<string, unknown>[]) : [];
      const list: ApptLetterRow[] = raw.map((r) => ({
        doc_no: pick(r, "doc_no") as string | number,
        doc_date: String(pick(r, "doc_date") ?? ""),
        emp_code: String(pick(r, "emp_code", "employee_code", "employee_id") ?? ""),
        emp_name: String(pick(r, "rpt_name", "employee_name") ?? ""),
        desig: String(pick(r, "desgnation", "desgi") ?? ""),
        earning_1: String(pick(r, "earning_1") ?? ""),
        earning_2: String(pick(r, "earning_2") ?? ""),
        earning_3: String(pick(r, "earning_3") ?? ""),
        earning_4: String(pick(r, "earning_4") ?? ""),
        earning_5: String(pick(r, "earning_5") ?? ""),
        earning_6: String(pick(r, "earning_6") ?? ""),
        earning_7: String(pick(r, "earning_7") ?? ""),
        earning_1_amt: Number(pick(r, "earning_1_amt") ?? 0),
        earning_2_amt : Number(pick(r, "earning_2_amt") ?? 0),
        earning_3_amt : Number(pick(r, "earning_3_amt") ?? 0),
        earning_4_amt : Number(pick(r, "earning_4_amt") ?? 0),
        earning_5_amt : Number(pick(r, "earning_5_amt") ?? 0),
        earning_6_amt : Number(pick(r, "earning_6_amt") ?? 0),
        earning_7_amt : Number(pick(r, "earning_7_amt") ?? 0),
        dept_code: String(pick(r, "dept_code", "dept") ?? ""),
        appoint_date: String(pick(r, "appoint_date", "appointment_date") ?? ""),
        ppt_no: String(pick(r, "ppt_no") ?? ""),
        remarks: String(pick(r, "remarks") ?? ""),
        signatory_name: String(pick(r, "signatory_name", "sign_name") ?? ""),
        signatory_position: String(pick(r, "signatory_position", "sign_position") ?? ""),
        created_at: String(pick(r, "user_dt") ?? ""),
      }));
      setRows([...list].sort((a, b) => parseTime(b.created_at) - parseTime(a.created_at)));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to load appointment letters");
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loginid, companyCode]);

  useEffect(() => {
    void loadRows();
  }, [loadRows]);

  // ── Form open / close ────────────────────────────────────────────────────
  const openForm = useCallback((mode: FormMode, row: ApptLetterRow | null = null) => {
    setFormMode(mode);
    setActiveRow(row);
    setFormKey((k) => k + 1);
    setFormOpen(true);
  }, []);

  const closeForm = () => {
    if (saving) return;
    setFormOpen(false);
    setFormMode("add");
    setActiveRow(null);
  };

  const handleFormClosed = (shouldRefetch?: boolean) => {
    setFormOpen(false);
    setFormMode("add");
    setActiveRow(null);
    if (shouldRefetch) void loadRows();
  };

  const handleHeaderSave = async () => {
    setSaving(true);
    try {
      await formRef.current?.save();
    } finally {
      setSaving(false);
    }
  };

  // ── Delete ───────────────────────────────────────────────────────────────
  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await executeDynamicDelete({
        parameter: DELETE_PARAM,
        loginid,
        code1: companyCode,
        code2: String(deleteTarget.doc_no),
      });
      toast.success(`Appointment letter ${deleteTarget.doc_no} deleted successfully`);
      setDeleteTarget(null);
      await loadRows();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to delete record");
    } finally {
      setDeleting(false);
    }
  };

  // ── Columns ──────────────────────────────────────────────────────────────
  const columns = useMemo<ColumnDef<ApptLetterRow>[]>(
    () => [
      { accessorKey: "doc_no", header: "Doc No", size: 100, enableSorting: false },
      {
        accessorKey: "doc_date",
        header: "Doc Date",
        size: 120,
        enableSorting: false,
        cell: ({ getValue }) => formatDate(getValue()),
      },
      { accessorKey: "emp_code", header: "Employee Code", size: 140, enableSorting: false },
      { accessorKey: "emp_name", header: "Employee Name", size: 220, enableSorting: false },
      { accessorKey: "desig", header: "Designation", size: 160, enableSorting: false },
      { accessorKey: "dept_code", header: "Dept", size: 120, enableSorting: false },
      {
        accessorKey: "appoint_date",
        header: "Appoint Date",
        size: 130,
        enableSorting: false,
        cell: ({ getValue }) => formatDate(getValue()),
      },
      { accessorKey: "ppt_no", header: "Ppt No", size: 130, enableSorting: false },
      {
        id: "actions",
        header: "Actions",
        size: 110,
        enableSorting: false,
        enableColumnFilter: false,
        cell: ({ row }) => (
          <div className="flex items-center justify-center gap-1">
            <button
              type="button"
              className="h-6 w-6 grid place-items-center text-slate-500 hover:text-[#00378C] hover:bg-blue-50 rounded-lg transition-colors cursor-pointer"
              onClick={() => openForm("edit", row.original)}
              title="Edit"
            >
              <Edit2 size={13} />
            </button>
            <button
              type="button"
              className="h-6 w-6 grid place-items-center text-slate-500 hover:text-[#00378C] hover:bg-blue-50 rounded-lg transition-colors cursor-pointer"
              onClick={() => openForm("view", row.original)}
              title="View"
            >
              <Eye size={13} />
            </button>
            <button
              type="button"
              className="h-6 w-6 grid place-items-center text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
              onClick={() => setDeleteTarget(row.original)}
              title="Delete"
            >
              <Trash2 size={13} />
            </button>
          </div>
        ),
      },
    ],
    [openForm],
  );

  const formBadge = formMode === "add" ? "Draft" : editing ? "Editing" : "View only";

  return (
    <section className="freight-workspace-ui freight-enquiry-editor freight-dense-form freight-ui-standard grid gap-2">
      <div className="freight-transaction-header flex flex-wrap items-center justify-between gap-1.5 rounded-md border bg-card px-2.5 py-1.5 shadow-sm">
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="grid h-7 w-7 shrink-0 place-items-center rounded-md bg-primary/10 text-primary">
            <FileSignature size={15} />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="m-0 text-lg font-semibold leading-tight text-foreground">
              HR Appointment Letter
            </h1>
            <span className="text-xs text-muted-foreground">
              {rows.length.toLocaleString()} Row{rows.length === 1 ? "" : "s"}
            </span>
            {formOpen && (
              <>
                <span className="inline-flex items-center rounded border border-amber-200 bg-amber-50 px-2 py-0 text-[10.5px] leading-tight font-medium text-amber-700">
                  {formBadge}
                </span>
                {activeRow?.doc_no && (
                  <span className="text-xs text-muted-foreground">
                    Doc No: {String(activeRow.doc_no)}
                    {activeRow.emp_name ? ` - ${activeRow.emp_name}` : ""}
                  </span>
                )}
              </>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-1.5">
          <Button type="button" size="sm" variant="outline" onClick={() => openForm("add")} disabled={saving}>
            <Plus size={14} /> Add
          </Button>
          {formOpen && (
            <>
              <Button type="button" size="sm" variant="outline" onClick={closeForm} disabled={saving}>
                <X size={14} /> Close
              </Button>
              {!readonly && (
                <Button type="button" size="sm" onClick={() => void handleHeaderSave()} disabled={saving}>
                  {saving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}{" "}
                  {saving ? "Saving" : editing ? "Update" : "Save"}
                </Button>
              )}
            </>
          )}
        </div>
      </div>

      {formOpen ? (
        <AddHrAppointmentLetterForm
          key={formKey}
          ref={formRef}
          mode={formMode}
          existingData={activeRow}
          onClose={handleFormClosed}
        />
      ) : (
        <DataTable
          columns={columns}
          data={rows}
          title={loading ? "Loading..." : `${rows.length.toLocaleString()} Records`}
          subtitle="HR Appointment Letter List"
          searchPlaceholder="Search doc no, employee, department..."
          loading={loading}
          emptyText="No appointment letters found. Click Add to create one."
          height={520}
          minWidth={1100}
          density="grid"
          enablePagination
          pageSize={100}
          getRowId={(row) => String(row.doc_no)}
        />
      )}

      <Dialog
        open={Boolean(deleteTarget)}
        title="Delete Appointment Letter"
        description="This action cannot be undone."
        compact
        tone="danger"
        onClose={() => setDeleteTarget(null)}
        footer={
          <>
            <Button variant="outline" onClick={() => setDeleteTarget(null)}>
              Cancel
            </Button>
            <Button variant="destructive" disabled={deleting} onClick={() => void confirmDelete()}>
              {deleting ? "Deleting..." : "Delete"}
            </Button>
          </>
        }
      >
        <p className="m-0 text-sm text-muted-foreground">
          Confirm delete for document <strong>{String(deleteTarget?.doc_no ?? "")}</strong>?
        </p>
      </Dialog>
    </section>
  );
}