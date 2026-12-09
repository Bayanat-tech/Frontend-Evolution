import { Download, Edit2, Eye, Plus, Printer, RefreshCw } from "lucide-react";
import type { ColumnDef, ColumnFiltersState } from "@tanstack/react-table";
import { useEffect, useMemo, useState } from "react";
import { Division, getDivisions, getSalesReturnReportExcel, getSalesReturnReportHtml } from "../../../api/transactions";
import { Badge } from "../../../components/ui/Badge";
import { Button } from "../../../components/ui/Button";
import { DataTable } from "../../../components/ui/DataTable";
import { Dialog } from "../../../components/ui/Dialog";
import { DivisionPickerDialog } from "../../../components/ui/DivisionPickerDialog";
import { AutoDismissAlert } from "../../../components/ui/AutoDismissAlert";
import { NewReportDialog } from "../../../components/new_report_format";

import { getDynamicLookup } from "../../../api/lookups";
import { useAuth } from "../../../state/AuthContext";
import { TabStrip } from "../../../components/commonComponents";
import { PurchaseOrderEditor, PurchaseOrderEditorState } from "../../purchase_sales/purchase/Purchaseordereditor";
import { LPO_CONFIG, PO_DOC_TYPE, SOR_CONFIG } from "../../purchase_sales/purchase/Purchaseordertypes";
import { openPurchaseReport } from "../Reports/PurchaseReportPreviewState";
import { PurchaseReportPreview } from "../Reports/Purchasereportpreview";
import { SalesReturnEditor } from "./SalesReturnEditor";

// TODO: replace with the real purchase-order row shape once the backend contract is confirmed.
export interface PurchaseOrderRow {
  doc_type: "LPO";
  doc_no: string;
  doc_date: string;
  quotn_no?: string;
  purchase_actype?: any;
  quotn_date?: string;
  ref_no?: string;
  ref_date?: string;
  dept_name?: string;
  uppp?: number;
  div_code: string;
  div_name?: string;
  ac_code: string;
  ac_name?: string;
  party_address?: string;
  address?: string;
  credit_period?: number;
  dept_code?: string;
  party_phone?: string;
  party_fax?: string;
  buyer?: string;
  tel?: string;
  fax?: string;
  pay_terms?: string;
  delivery_term?: string;
  delivery_contact?: string;
  delivery_tel?: string;
  delivery_email?: string;
  party_name?: string;
  wo_no?: string;
  curr_code?: string;
  curr_name?: string;
  ex_rate?: number;
  payment_terms?: string;
  dlvr_term?: string;
  dlvr_contact?: string;
  dlvr_mobile?: string;
  dlvr_email?: string;
  remarks?: string;
  disc_hdr_price?: number;
  disc_hdr_percent?: number;
  tx_cat_code?: string;
  tx_cat_name?: string;
  disc_price?: number;
  disc_pct?: number;
  tax_category?: string;
  tax_code?: string;
  tx_compntcat_code_1?: string;
  tax_code_name?: string;
  expense_ac_post?: string;
  print_on_letterhead?: string;
  project_name?: string;
  pr_no?: string;
  scope_of_work?: string;
  disc_percent?: number;
  status?: string;
  canceled?: string;
  flow_level_running?: number;
  flow_level?: number;
  sentback_reason?: string;
  reject_reason?: string; // added for reject action
  last_action?: "SENTBACK" | "REJECTED" | "APPROVED" | "CANCELED" | "PENDING" | string;
  wo_number?: string;
}

// TODO: swap for a real API call, e.g. cancelPurchaseOrderApi(docNo)
async function cancelPurchaseOrderApi(_docNo: string): Promise<void> {
  return;
}

type RequestTab = "PENDING" | "INPROGRESS" | "CLOSED" | "CANCELED" | "REJECTED" | "SENDBACK";



export function SalesReturnPage({ onClose , }: { onClose?: () => void } = {}) {
  const { user } = useAuth();
  const [rows, setRows] = useState<PurchaseOrderRow[]>([]);
  const [divisions, setDivisions] = useState<Division[]>([]);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<RequestTab>("PENDING");
  const [pageIndex, setPageIndex] = useState(0);
  const [pageSize, setPageSize] = useState(100);
  const [totalRows, setTotalRows] = useState(0);
  const [approvalLevel, setApprovalLevel] = useState<number>(0);
  const isPendingTab = tab === "PENDING";
  const isViewOnlyTab = tab === "CLOSED" || tab === "CANCELED";
  const canViewCanceledTab = approvalLevel <= 1;
  const [notice, setNotice] = useState<{ type: "success" | "error"; message: string } | null>(null);
  const [editor, setEditor] = useState<PurchaseOrderEditorState>(null);
  const [cancelTarget, setCancelTarget] = useState<PurchaseOrderRow | null>(null);
  const [divisionPicker, setDivisionPicker] = useState(false);
  const [columnFilters, setColumnFilters] = useState<ColumnFiltersState>([]);

  // ── Row-level report preview dialog state (backed by NewReportDialog: raw HTML, no blob URL) ──
  const [reportPreviewOpen, setReportPreviewOpen] = useState(false);
  const [reportHtml, setReportHtml] = useState<string | null>(null);
  const [reportPreviewError, setReportPreviewError] = useState("");
  const [reportPreviewLoading, setReportPreviewLoading] = useState(false);
  const [reportPreviewDocNo, setReportPreviewDocNo] = useState("");
  const [reportPreviewRow, setReportPreviewRow] = useState<PurchaseOrderRow | null>(null);
  const [reportPreviewExporting, setReportPreviewExporting] = useState(false);
  const [tabCounts, setTabCounts] = useState<Record<string, number>>({
  PENDING: 0,
  INPROGRESS: 0,
  CLOSED: 0,
  CANCELED: 0,
  REJECTED: 0,
  SENDBACK: 0,
});

  const loadLookups = async () => {
    const divisionData = await getDivisions();
    setDivisions(divisionData);
  };

  const purchaseOrderTabs = [
  { value: "PENDING", label: "Pending" },
  { value: "INPROGRESS", label: "In Progress" },
  { value: "CLOSED", label: "Closed" },
  { value: "CANCELED", label: "Canceled" },
  { value: "REJECTED", label: "Rejected" },
];
const getTabCount = (tabValue: string) => {
  return tabCounts[tabValue] ?? 0;
};

const loadRows = async (clearNotice = true) => {
  setLoading(true);

  if (clearNotice) setNotice(null);

  try {
    const response = await fetchPurchaseOrders();

    setRows(response);
    setTotalRows(response.length);

    setTabCounts((prev) => ({
      ...prev,
      [tab]: response.length,
    }));
  } catch (error) {
    setNotice({
      type: "error",
      message:
        error instanceof Error
          ? error.message
          : "Unable to load sales returns",
    });
  } finally {
    setLoading(false);
  }
};
  // TODO: confirm lookup parameter name against your Oracle package (mirrors MS_BUDGET_ACCOUNT_TAB__List).
  const fetchPurchaseOrders = async () => {
    const response = await getDynamicLookup({
      parameter: "PS_POORDER_ENTRY_TAB_List",
      code1: user?.company_code,
      code2: user?.loginid || user?.username || "ADMIN",
      code3: tab,
      code4: PO_DOC_TYPE.SOR
    });

    return response as unknown as PurchaseOrderRow[];
  };

  const loadTabCounts = async () => {
  const visibleTabs: RequestTab[] =
    approvalLevel === 0
      ? ["PENDING", "CLOSED", "CANCELED"]
      : [
          "PENDING",
          "INPROGRESS",
          "CLOSED",
          ...(canViewCanceledTab ? ["CANCELED" as RequestTab] : []),
          "REJECTED",
        ];

  const results = await Promise.all(
    visibleTabs.map(async (tabValue) => {
      const response = await getDynamicLookup({
        parameter: "PS_POORDER_ENTRY_TAB_List",
        code1: user?.company_code,
        code2: user?.loginid || user?.username || "ADMIN",
        code3: tabValue,
        code4: PO_DOC_TYPE.SOR
      });

      return {
        tab: tabValue,
        count: response.length,
      };
    })
  );

  setTabCounts((prev) => {
    const next = { ...prev };

    results.forEach(({ tab, count }) => {
      next[tab] = count;
    });

    return next;
  });
};

useEffect(() => {
  if (!user?.company_code || approvalLevel === undefined) return;

  void loadTabCounts();
}, [
  user?.company_code,
  user?.loginid,
  user?.username,
  approvalLevel,
  canViewCanceledTab,
]);

  // ── Row-level print handler ───────────────────────────────────────────────
//  const handlePrintPurchaseOrder = async (row: PurchaseOrderRow) => {
//   if (!row.doc_no) return;

//   const params = {
//     company_code: user?.company_code,
//     doc_type: row.doc_type,
//     doc_no: row.doc_no,
//   };
//   const preview = openPurchaseReport(`Purchase Order ${row.doc_no}`.trim());

//   try {
//     const html = await getPoOrderReportHtml(params);
//     preview.ready({
//       html,
//       filename: `purchase_order_${row.doc_no}_${new Date().toISOString().slice(0, 10)}`,
//       orientation: "portrait",
//       onExcel: async () => {
//         await getPoOrderReportExcel(params);
//       },
//     });
//   } catch (error) {
//     preview.fail(error instanceof Error ? error : new Error("Unable to load report"));
//   }
// };

// const handleExportPurchaseOrder = async (row: PurchaseOrderRow) => {
//     try {
//       await getPoOrderReportExcel({
//         company_code: user?.company_code,
//         doc_type: row.doc_type,
//         doc_no: row.doc_no,
//       });
//     } catch (error) {
//       setNotice({ type: "error", message: error instanceof Error ? error.message : "Unable to export report" });
//   }};


  // ── Row-level print handler ───────────────────────────────────────────────
  const buildSalesReturnReportParams = (row: PurchaseOrderRow) => ({
    company_code: user?.company_code,
    doc_type: row.doc_type || PO_DOC_TYPE.SOR,
    doc_no: row.doc_no,
  });

  const handlePrintSalesReturn = async (row: PurchaseOrderRow) => {
    if (!row.doc_no) return;

    const params = buildSalesReturnReportParams(row);
    const preview = openPurchaseReport(`Sales Return ${row.doc_no}`.trim());

    try {
      const html = await getSalesReturnReportHtml(params);
      preview.ready({
        html,
        filename: `sales_return_${row.doc_no}_${new Date().toISOString().slice(0, 10)}`,
        orientation: "portrait",
        onExcel: async () => {
          await getSalesReturnReportExcel(params);
        },
      });
    } catch (error) {
      preview.fail(error instanceof Error ? error : new Error("Unable to load report"));
    }
  };

  const handleExportSalesReturn = async (row: PurchaseOrderRow) => {
    if (!row.doc_no) return;

    try {
      await getSalesReturnReportExcel(buildSalesReturnReportParams(row));
    } catch (error) {
      setNotice({
        type: "error",
        message: error instanceof Error ? error.message : "Unable to export report",
      });
    }
  };
  useEffect(() => {
    if (approvalLevel === 0 && !["PENDING", "CLOSED", "CANCELED"].includes(tab)) {
      setTab("PENDING");
    }
  }, [approvalLevel, tab]);

  useEffect(() => {
    void loadLookups().catch((error) => {
      setNotice({ type: "error", message: error instanceof Error ? error.message : "Unable to load lookups" });
      setLoading(false);
    });

    let mounted = true;
    (async () => {
      try {
        const rows = await getDynamicLookup({
          parameter: "PS_POORDER_ENTRY_FUN_CHECK_GLOBAL_APPR_LEVEL",
          code1: user?.company_code,
          code2: user?.loginid || user?.username || "ADMIN",
          code3: "purchase_order",
        });
        if (!mounted) return;
        const first = (rows || [])[0] as Record<string, unknown> | undefined;
        const level = first ? Number(first.level ?? first.flow_level ?? first.flow_level_running ?? Object.values(first)[0]) : 0;
        setApprovalLevel(Number.isFinite(level) ? level : 0);
      } catch {
        if (mounted) setApprovalLevel(0);
      }
    })();

    return () => {
      mounted = false;
    };
  }, [user?.company_code, user?.loginid, user?.username]);

  useEffect(() => {
    void loadRows();
  }, [tab, query, pageIndex, pageSize, columnFilters]);

  const columns = useMemo<ColumnDef<PurchaseOrderRow>[]>(() => [
    {
      accessorKey: "doc_no",
      header: "Doc No",
      cell: ({ row }) => <span className="font-semibold">{row.original.doc_no}</span>,
    },
    { accessorKey: "doc_date", header: "Doc Date", cell: ({ getValue }) => formatDate(getValue()) },
    { accessorKey: "div_code", header: "Div" },
    { accessorKey: "ac_code", header: "A/c Code" },
    { accessorKey: "ac_name", header: "A/c Name" },
    { accessorKey: "curr_code", header: "Currency" },
    {
      accessorKey: "canceled",
      header: "Status",
      cell: ({ getValue }) => String(getValue() || "N") === "Y" ? <Badge variant="outline" className="border-destructive text-destructive">Cancelled</Badge> : <Badge>Active</Badge>,
    },
    {
      id: "reason",
      header: "Reason",
      accessorFn: (row) =>
        row.last_action === "SENTBACK" ? row.sentback_reason : row.reject_reason,
    },
    { accessorKey: "last_action", header: "Last Action" },
    {
      id: "actions",
      header: "Actions",
      enableSorting: false,
      cell: ({ row }) => (
        <div className="flex items-center gap-1">
          

          <Button
            size="icon"
            variant="ghost"
            onClick={() => setEditor({ mode: "edit", row: row.original })}
            title={isViewOnlyTab ? "View" : "Edit"}
          >
            {isViewOnlyTab ? <Eye size={15} /> : <Edit2 size={15} />}
          </Button>
          <Button size="icon" variant="ghost" title="Print / PDF" onClick={() => void handlePrintSalesReturn(row.original)}>
            <Printer size={15} />
          </Button>
          <Button size="icon" variant="ghost" title="Excel" onClick={() => void handleExportSalesReturn(row.original)}>
            <Download size={15} />
          </Button>
        </div>
      ),
    },
  ], [isViewOnlyTab , user?.company_code]);

  const openCreateForDivision = (division: Division) => {
    setDivisionPicker(false);
    setEditor({ mode: "create", divCode: division.div_code, divName: division.div_name });
  };

  // ADDED: one division -> open the editor directly, otherwise show the division picker
  const handleAddClick = () => {
    if (divisions.length === 1) {
      openCreateForDivision(divisions[0]);
      return;
    }
    setDivisionPicker(true);
  };

  return (
    <section className="finance-list-page grid gap-4">
      {/* <div className="finance-list-heading">
        <div className="finance-list-title">
          <h1 className="m-0 text-2xl font-semibold tracking-tight">Purchase Order</h1>
          <p className="m-0 mt-1 text-sm text-muted-foreground">Purchase order document</p>
        </div>
        <div className="finance-list-actions">
          <Button variant="outline" size="icon" title="Refresh" aria-label="Refresh" onClick={() => void loadRows()}>
            <RefreshCw size={15} />
          </Button>
          {tab === "PENDING" && (
            <Button title="Add Purchase Order" onClick={() => setDivisionPicker(true)}>
              <Plus size={15} /> Add
            </Button>
          )}
        </div>
      </div> */}
            <div className="finance-list-title">
          <h6 className="m-0 text-xl font-semibold tracking-tight">Sales Return</h6>
        </div>

   <AutoDismissAlert
  notice={notice}
  onClose={() => setNotice(null)}
/>

<div className="flex flex-wrap items-center gap-1.5 pb-1">
  {purchaseOrderTabs
    .filter((item) => {
      if (approvalLevel === 0) {
        return ["PENDING", "CLOSED", "CANCELED"].includes(item.value);
      }

      if (item.value === "CANCELED" && !canViewCanceledTab) {
        return false;
      }

      return true;
    })
    .map((item) => {
      const active = tab === item.value;

      return (
        <button
          key={item.value}
          type="button"
          onClick={() => {
            setTab(item.value as RequestTab);
            setPageIndex(0);
          }}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium transition-all cursor-pointer ${
            active
              ? "bg-[#00378C] text-white shadow-sm font-semibold"
              : "border border-border bg-card text-foreground hover:bg-secondary"
          }`}
        >
          <span>{item.label}</span>

          <span
            className={`rounded-full px-1.5 py-0.2 text-[10px] font-bold ${
              active
                ? "bg-white/20 text-white"
                : "bg-muted text-muted-foreground"
            }`}
          >
            {getTabCount(item.value)}
          </span>
        </button>
      );
    })}
</div>

      <div className="min-h-[650px]">
        <DataTable
          columns={columns}
          data={rows}
          toolbar={
            tab === "PENDING" && (
              <button
                title="Add Sales Return"
                onClick={handleAddClick} // CHANGED: was () => setDivisionPicker(true)
                className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-primary text-primary-foreground hover:opacity-90 transition-all text-xs font-medium shadow-sm cursor-pointer"
              >
                <Plus size={14} />
                Add Return
              </button>
            )
          }
          searchValue={query}
          onSearchChange={(value) => {
            setQuery(value);
            setPageIndex(0);
          }}

          searchPlaceholder="Search doc no, division, vendor..."
          loading={loading}
          emptyText="No sales returns found"
          height={620}
          minWidth={1000}
          density="grid"
          enablePagination
          manualPagination
          enableExport
          exportFilename="sales-returns.csv"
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
          getRowId={(row, index) => `${row.doc_no}_${index}`}
        />
      </div>

      {editor && (
        <div className="fixed inset-0 z-50 bg-background">
          <SalesReturnEditor
            key={editor?.mode === "edit" ? editor.row.doc_no : editor?.mode || "create"}
            config={SOR_CONFIG}
            editor={editor}
            isPendingTab={isPendingTab}
            onClose={() => setEditor(null)}
            onSaved={async (message) => {
              setEditor(null);
              setNotice({ type: "success", message });
              await loadRows(false);
            }}
          />
        </div>
      )}

      <PurchaseReportPreview />

      <DivisionPickerDialog
        open={divisionPicker}
        divisions={divisions}
        description="Choose the division before opening the sales return form."
        onSelect={(division) => openCreateForDivision(division)}
        onClose={() => setDivisionPicker(false)}
      />
    </section>
  );
}

function formatDate(value: unknown) {
  if (!value) return "";
  const date = new Date(String(value));
  if (Number.isNaN(date.getTime())) return String(value).slice(0, 10);
  return date.toISOString().slice(0, 10);
}