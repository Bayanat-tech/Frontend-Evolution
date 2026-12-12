import { ColumnDef } from "@tanstack/react-table";
import { Edit2, Plus, RefreshCw, Send, Trash2 } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { pamsDelete, pamsSave, pamsSelect } from "../../api/pams";
import { Button } from "../../components/ui/Button";
import { DataTable } from "../../components/ui/DataTable";
import { Dialog } from "../../components/ui/Dialog";
import { useToast } from "../../components/ui/AlertToast";
import { useAuth } from "../../state/AuthContext";
import { PeriodFormModal } from "./KpiAssignmentpage";

type Row = Record<string, unknown>;

function text(value: unknown): string {
  if (value === null || value === undefined) return "";
  return String(value);
}

// API keys kabhi upper, kabhi lower case mein aa sakti hain
function field(row: Row, key: string): unknown {
  return row[key] ?? row[key.toLowerCase()];
}

function formatDate(value: unknown): string {
  if (!value) return "-";
  const parsed = new Date(String(value));
  if (Number.isNaN(parsed.getTime())) return text(value);
  return parsed.toLocaleDateString("en-GB");
}

// Period HOD notification button
function PeriodProcessButton() {
  const { user } = useAuth();
  const loginid = user?.loginid || user?.username || "";
  const companyCode = user?.company_code || "";
  const { toast } = useToast();
  const [notifying, setNotifying] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const notifyHods = async () => {
    setNotifying(true);
    try {
      const result = await pamsSave({
        parameter: "proc_notify_hod_for_period",
        loginid,
        val1s1: companyCode,
        val1s2: "ALL",
        val1s3: loginid,
      });
      const msg =
        (result as Record<string, unknown>)?.out_msg ||
        (result as Record<string, unknown>)?.message ||
        "Notification sent successfully for all periods";
      toast.success(String(msg));
      setConfirmOpen(false);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to send HOD notifications");
    } finally {
      setNotifying(false);
    }
  };

  return (
    <>
      <Button
        variant="default"
        disabled={notifying}
        onClick={() => setConfirmOpen(true)}
        title="Send notification to all HODs for all periods"
      >
        {notifying
          ? <><RefreshCw size={15} className="animate-spin" /> Sending...</>
          : <><Send size={15} /> Process</>}
      </Button>

      <Dialog
        open={confirmOpen}
        compact
        title="Notify HODs"
        onClose={() => setConfirmOpen(false)}
        footer={
          <>
            <Button variant="outline" onClick={() => setConfirmOpen(false)}>Cancel</Button>
            <Button disabled={notifying} onClick={() => void notifyHods()}>
              <Send size={14} /> {notifying ? "Sending..." : "Yes, Send Notification"}
            </Button>
          </>
        }
      >
        <div className="grid gap-3 text-sm text-muted-foreground">
          <p className="m-0">
            This will send an email to <strong>all Department Heads</strong> to generate
            KPI appraisal documents for their employees across <strong>all active periods</strong>.
          </p>
          <p className="m-0">Do you want to proceed?</p>
        </div>
      </Dialog>
    </>
  );
}

export function PeriodMasterPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const loginid = user?.loginid || user?.username || "";
  const companyCode = user?.company_code || "";

  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(false);
  const [query, setQuery] = useState("");
  const [periodFormOpen, setPeriodFormOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<Row | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Row | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadPeriods = async () => {
    setLoading(true);
    try {
      const data = await pamsSelect({ parameter: "period", loginid, code1: companyCode });
      setRows(data as Row[]);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to load periods");
      setRows([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadPeriods();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loginid, companyCode]);

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    const periodNumber = text(field(deleteTarget, "PERIOD_NUMBER"));
    setDeleting(true);
    try {
      await pamsDelete({
        parameter: "delete_kpi_period",
        loginid,
        code1: companyCode,
        code2: periodNumber,
      });
      setDeleteTarget(null);
      toast.success(`Period ${periodNumber} deleted`);
      await loadPeriods();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Delete failed");
    } finally {
      setDeleting(false);
    }
  };

  const closeForm = () => {
    setPeriodFormOpen(false);
    setEditTarget(null);
  };

  const columns = useMemo<ColumnDef<Row>[]>(() => [
    {
      id: "sno",
      header: "S.No",
      size: 70,
      enableSorting: false,
      cell: ({ row }) => row.index + 1,
    },
    {
      accessorKey: "PERIOD_NUMBER",
      header: "Period Number",
      size: 180,
      cell: ({ row }) => text(field(row.original, "PERIOD_NUMBER")) || "-",
    },
    {
      accessorKey: "PERIOD_TYPE",
      header: "Type",
      size: 120,
      cell: ({ row }) => text(field(row.original, "PERIOD_TYPE")) || "-",
    },
    {
      accessorKey: "PERIOD_FROM_DATE",
      header: "From Date",
      size: 160,
      cell: ({ row }) => formatDate(field(row.original, "PERIOD_FROM_DATE")),
    },
    {
      accessorKey: "PERIOD_TO_DATE",
      header: "To Date",
      size: 160,
      cell: ({ row }) => formatDate(field(row.original, "PERIOD_TO_DATE")),
    },
    {
      id: "actions",
      header: "Actions",
      size: 110,
      enableSorting: false,
      cell: ({ row }) => (
        <div className="flex items-center gap-1">
          <Button size="icon" variant="ghost" title="Edit period" onClick={() => setEditTarget(row.original)}>
            <Edit2 size={14} />
          </Button>
          <Button size="icon" variant="ghost" title="Delete period" onClick={() => setDeleteTarget(row.original)}>
            <Trash2 size={14} />
          </Button>
        </div>
      ),
    },
  ], []);

  return (
    <section className="flex h-full min-h-0 flex-col gap-4">
      <div className="flex shrink-0 flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="m-0 text-2xl font-semibold text-foreground">Appraisal Period Setup</h1>
          <p className="mt-1 text-sm text-muted-foreground">Maintain appraisal period dates.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" onClick={() => setPeriodFormOpen(true)}>
            <Plus size={15} /> Add New Period
          </Button>
          <PeriodProcessButton />
        </div>
      </div>

      <DataTable
        columns={columns}
        data={rows}
        title={`${rows.length.toLocaleString()} Records`}
        subtitle="Period List"
        searchValue={query}
        onSearchChange={setQuery}
        searchPlaceholder="Search periods..."
        loading={loading}
        emptyText="No periods found."
        height={620}
        minWidth={900}
        density="grid"
        enablePagination
        pageSize={100}
        getRowId={(row, index) => `${text(field(row, "PERIOD_NUMBER"))}_${index}`}
      />

      <PeriodFormModal
        open={periodFormOpen || Boolean(editTarget)}
        onClose={closeForm}
        existingPeriod={editTarget}
        companyCode={companyCode}
        loginid={loginid}
        onSave={() => {
          closeForm();
          void loadPeriods();
        }}
      />

      <Dialog
        open={Boolean(deleteTarget)}
        compact
        tone="danger"
        title="Delete Period"
        onClose={() => setDeleteTarget(null)}
        footer={
          <>
            <Button variant="outline" onClick={() => setDeleteTarget(null)}>Cancel</Button>
            <Button variant="destructive" disabled={deleting} onClick={confirmDelete}>Delete</Button>
          </>
        }
      >
        <p className="m-0 text-sm text-muted-foreground">
          Delete period <strong>{text(deleteTarget ? field(deleteTarget, "PERIOD_NUMBER") : "")}</strong>?
          <br />
          <span className="text-xs">This cannot be undone.</span>
        </p>
      </Dialog>
    </section>
  );
}