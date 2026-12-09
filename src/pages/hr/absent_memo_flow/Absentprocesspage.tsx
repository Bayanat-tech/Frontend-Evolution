import { Download, Edit2, Plus, Printer } from "lucide-react";
import type { ColumnDef, ColumnFiltersState } from "@tanstack/react-table";
import { useEffect, useMemo, useState } from "react";
import { Button } from "../../../components/ui/Button";
import { Badge } from "../../../components/ui/Badge";
import { DataTable } from "../../../components/ui/DataTable";
import { AutoDismissAlert } from "../../../components/ui/AutoDismissAlert";
import { getDynamicLookup } from "../../../api/lookups";
import { useAuth } from "../../../state/AuthContext";
import { AbsentProcessEditor } from "./AbsentProcessEditor";
import { AbsentProcessEditorState, AbsentProcessRow } from "./Absentprocesstypes";
import { formatDate } from "../../../utils/date";

type RequestTab = "PENDING" | "INPROGRESS" | "CLOSED" | "CANCELED" | "REJECTED" | "SENDBACK";
type TabCountResponse = {
  tab_name: RequestTab;
  tab_count: number;
};
const ABSENT_TABS: { value: RequestTab; label: string }[] = [
  { value: "PENDING", label: "Pending" },
  { value: "INPROGRESS", label: "In Progress" },
  { value: "CLOSED", label: "Closed" },
  { value: "CANCELED", label: "Canceled" },
  { value: "REJECTED", label: "Rejected" },
  { value: "SENDBACK", label: "Send Back" },
];

function statusClass(value: string) {
  const v = value.toUpperCase();
  if (v.includes("REJECT") || v.includes("CANCEL"))
    return "border-red-200 bg-red-50 text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-300";
  if (v.includes("CLOSE") || v.includes("APPROV"))
    return "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950 dark:text-emerald-300";
  if (v.includes("SEND") || v.includes("BACK"))
    return "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-300";
  return "border-blue-200 bg-blue-50 text-blue-700 dark:border-blue-900 dark:bg-blue-950 dark:text-blue-300";
}

export function AbsentProcessPage() {
  const { user } = useAuth();
  const [rows, setRows] = useState<AbsentProcessRow[]>([]);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<RequestTab>("PENDING");
  const [pageIndex, setPageIndex] = useState(0);
  const [pageSize, setPageSize] = useState(100);
  const [totalRows, setTotalRows] = useState(0);
  const [notice, setNotice] = useState<{ type: "success" | "error"; message: string } | null>(null);
  const [editor, setEditor] = useState<AbsentProcessEditorState>(null);
  const [columnFilters, setColumnFilters] = useState<ColumnFiltersState>([]);
  const [tabCounts, setTabCounts] = useState<Record<string, number>>({
    PENDING: 0,
    INPROGRESS: 0,
    CLOSED: 0,
    CANCELED: 0,
    REJECTED: 0,
    SENDBACK: 0,
  });

  const fetchTab = async (tabValue: RequestTab) => {
    const response = await getDynamicLookup({
      parameter: "ABSENT_MEMO_ENTRY_TAB_List",
      code1: user?.company_code,
      code2: user?.loginid || user?.username || "ADMIN",
      code3: tabValue,
    });
    return response as unknown as AbsentProcessRow[];
  };

  const loadRows = async (clearNotice = true) => {
    setLoading(true);
    if (clearNotice) setNotice(null);
    try {
      const data = await fetchTab(tab);
      setRows(data);
      setTotalRows(data.length);
      setTabCounts((prev) => ({ ...prev, [tab]: data.length }));
    } catch (error) {
      setNotice({ type: "error", message: error instanceof Error ? error.message : "Unable to load absent process documents" });
    } finally {
      setLoading(false);
    }
  };



const loadTabCounts = async () => {
  try {
    const response = await getDynamicLookup({
      parameter: "ABSENT_MEMO_ENTRY_TAB_COUNTS",
      code1: user?.company_code,
      code2: user?.loginid || user?.username || "ADMIN",
    });

    const data = response as unknown as TabCountResponse[];

    setTabCounts((prev) => {
      const next = { ...prev };

      data.forEach((item) => {
        next[item.tab_name] = Number(item.tab_count) || 0;
      });

      return next;
    });
  } catch (error) {
    console.error("Unable to load absent memo tab counts:", error);
  }
};


  useEffect(() => {
    if (!user?.company_code) return;
    void loadTabCounts();
  }, [user?.company_code, user?.loginid, user?.username]);

  useEffect(() => {
    void loadRows();
  }, [tab]);

  const columns = useMemo<ColumnDef<AbsentProcessRow>[]>(
    () => [
      {
        accessorKey: "request_number",
        header: "Request Number",
        cell: ({ row }) => <span className="font-semibold">{row.original.request_number}</span>,
      },
      { accessorKey: "absent_date", header: "Absent Date", cell: ({ getValue }) => formatDate(getValue()) },
      {
        id: "employee",
        header: "Employee",
        accessorFn: (row) => `${row.employee_code ?? ""} - ${row.employee_name ?? ""}`,
        cell: ({ row }) => (
          <span>
            {row.original.employee_code}
            {row.original.employee_name ? ` - ${row.original.employee_name}` : ""}
          </span>
        ),
      },
      { accessorKey: "supervisor_name", header: "Supervisor" },
      { accessorKey: "dept_head_name", header: "Department Head" },
      { accessorKey: "hod_name", header: "Head of Department" },
      {
        accessorKey: "last_action",
        header: () => <div className="text-center font-bold">Status</div>,
        cell: ({ getValue }) => {
          const v = String(getValue() ?? "");
          return v ? (
            <div className="flex justify-center">
              <Badge variant="outline" className={`font-medium ${statusClass(v)}`}>
                {v}
              </Badge>
            </div>
          ) : null;
        },
      },
      {
        id: "reason",
        header: "Reason",
        accessorFn: (row) => {
          const a = String(row.last_action ?? "").toUpperCase();
          if (a === "SENTBACK") return row.sentback_reason ?? "";
          if (a === "REJECTED") return row.reject_reason ?? "";
          return "";
        },
        cell: ({ getValue }) => getValue() || null,
      },
      {
        id: "next_action_by",
        header: "Next Action By",
        accessorFn: (row) => `${row.next_action_by ?? ""} - ${row.next_action_by_name ?? ""}`,
        cell: ({ row }) => (
          <span>
            {row.original.next_action_by}
            {row.original.next_action_by_name ? ` - ${row.original.next_action_by_name}` : ""}
          </span>
        ),
      },
      {
        id: "actions",
        header: "Actions",
        enableSorting: false,
        cell: ({ row }) => (
          <div className="flex items-center gap-1">
            <Button size="icon" variant="ghost" onClick={() => setEditor({ mode: "edit", row: row.original })} title="Edit">
              <Edit2 size={15} />
            </Button>
            <Button size="icon" variant="ghost" title="Print / PDF">
              <Printer size={15} />
            </Button>
            <Button size="icon" variant="ghost" title="Excel">
              <Download size={15} />
            </Button>
          </div>
        ),
      },
    ],
    [],
  );

  return (
    <section className="finance-list-page grid gap-4">
      <div className="finance-list-title">
        <h6 className="m-0 text-xl font-semibold tracking-tight">Absent Process</h6>
      </div>

      <AutoDismissAlert notice={notice} onClose={() => setNotice(null)} />

      <div
        style={{
          display: "flex",
          alignItems: "flex-end",
          gap: "4px",
          padding: "3px 7px 0 8px",
          overflowX: "auto",
          background: "#f1f5f9",
          border: "1px solid #e2e8f0",
          borderBottom: "1px solid #cbd5e1",
          borderRadius: "10px",
        }}
      >
        {ABSENT_TABS.map((item) => {
          const active = tab === item.value;
          return (
            <button
              key={item.value}
              type="button"
              onClick={() => {
                setTab(item.value);
                setPageIndex(0);
                void loadTabCounts();
              }}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "8px",
                padding: "10px 16px",
                fontSize: "12.5px",
                fontWeight: active ? 700 : 500,
                color: active ? "#082A89" : "#475569",
                background: active ? "#e8f0ff" : "transparent",
                border: "none",
                borderBottom: active ? "2px solid #082A89" : "2px solid transparent",
                borderRadius: "10px 10px 0 0",
                cursor: "pointer",
                whiteSpace: "nowrap",
                transition: "background 0.15s, color 0.15s",
              }}
              onMouseEnter={(e) => {
                if (!active) e.currentTarget.style.background = "#e8eef7";
              }}
              onMouseLeave={(e) => {
                if (!active) e.currentTarget.style.background = "transparent";
              }}
            >
              <span>{item.label}</span>
              <span
                style={{
                  minWidth: "20px",
                  padding: "1px 7px",
                  borderRadius: "999px",
                  fontSize: "11px",
                  fontWeight: 700,
                  textAlign: "center",
                  background: active ? "#082A89" : "#cbd5e1",
                  color: active ? "#fff" : "#334155",
                }}
              >
                {tabCounts[item.value] ?? 0}
              </span>
            </button>
          );
        })}
      </div>

      <div className="min-h-[650px]">
        <DataTable
          columns={columns}
          data={rows}
          // toolbar={
          //   tab === "PENDING" && (
          //     <button
          //       title="Add Absent Process"
          //       onClick={() => setEditor({ mode: "create" })}
          //       className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-primary text-primary-foreground hover:opacity-90 transition-all text-xs font-medium shadow-sm cursor-pointer"
          //     >
          //       <Plus size={14} />
          //       Add Absent Process
          //     </button>
          //   )
          // }
          searchValue={query}
          onSearchChange={(value) => {
            setQuery(value);
            setPageIndex(0);
          }}
          searchPlaceholder="Search doc no, employee..."
          loading={loading}
          emptyText="No absent process documents found"
          height={620}
          minWidth={1000}
          density="grid"
          enablePagination
          manualPagination
          enableExport
          exportFilename="absent-process.csv"
          initialSorting={[{ id: "doc_date", desc: true }]}
          pageIndex={pageIndex}
          pageSize={pageSize}
          totalRows={totalRows}
          columnFilters={columnFilters}
          onColumnFiltersChange={(filters) => {
            setColumnFilters(filters);
            setPageIndex(0);
          }}
          onPageChange={setPageIndex}
          onPageSizeChange={(nextPageSize) => {
            setPageSize(nextPageSize);
            setPageIndex(0);
          }}
          getRowId={(row, index) => `${row.request_number}_${index}`}
        />
      </div>

      {editor && (
        <div className="fixed inset-0 z-50 bg-background">
          <AbsentProcessEditor
            key={editor?.mode === "edit" ? editor.row.request_number : editor?.mode || "create"}
            editor={editor}
            isPendingTab={tab === "PENDING"}
            onClose={() => setEditor(null)}
            onSaved={async (message) => {
              setEditor(null);
              setNotice({ type: "success", message });

              await loadRows(false);
              await loadTabCounts();
            }}
          />
        </div>
      )}
    </section>
  );
}

