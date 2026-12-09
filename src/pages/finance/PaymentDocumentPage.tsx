import { amountInWords } from "../../utils/amountInWords";
import { ColumnModeToggle } from "../../components/ui/ColumnModeToggle";
import { FinanceGstPanel, useFinanceGst } from "../../components/finance/FinanceGstPanel";
import { useFinanceTaxLabels } from "../../hooks/useFinanceTaxLabels";
import { taxTreatmentFromMaster } from "../../utils/financeTaxTreatment";
import { financeTaxAmounts } from "../../utils/financeTaxAmounts";
import { AlignCenter, Ban, ChevronDown, ChevronUp, Columns3, Download, Edit2, List, Paperclip, Plus, Printer, RefreshCw, Save, Search, Trash2, X, FileText, Building2, AlertCircle, CheckCircle2 } from "lucide-react";
import type { ColumnDef, ColumnFiltersState } from "@tanstack/react-table";
import { FormEvent, Fragment, ReactNode, useCallback, useEffect, useMemo, useState } from "react";
import { SmartInlineAllocationTable } from "../../components/finance/SmartInlineAllocationTable";
// import { formatDate } from "../../utils/date";
import { formatDate, getFyRange, fyDateProps, clampToFy, validateFyDate, localToday  } from "../../utils/date";
import type { FyRange } from "../../utils/date";
import { formatDocNo } from "../../utils/docNo";
import { BiscDatePicker } from "../../components/ui/BiscDatePicker";
import { api } from "../../api/client";
import {
  cancelTransactionDocument,
  Division,
  FyPeriod,
  CompanyInfo,
  getCompanyInfo,
  getDefaultFyPeriod,
  getCheque,
  getChildTableName,
  getDivisions,
  getDocAccounts,
  getAccountLiveBalance,
  getFinanceMasterRows,
  getFyPeriods,
  getTransactionChildren,
  getTransactionDefaultData,
  getTransactionDetail,
  getTransactionDocuments,
  getTransactionHeader,
  saveTransactionDocument,
  TransactionDetail,
  TransactionChildRow,
  TransactionDocumentRow,
  TransactionHeader,
  TransactionType,
  downloadDocumentReportExcel,
  openDocumentReportv1,
  upsertBulkAccountEntryApi,
  getFinanceOutstanding,
  FinanceOutstandingBalance,
} from "../../api/transactions";
import { getDynamicLookup, getDynamicFinanceLookup, getFinanceTaxList, getLookupValue, LookupRow } from "../../api/lookups";
import { Badge } from "../../components/ui/Badge";
import { AttachmentDialog } from "../../components/ui/AttachmentDialog";
import { Button } from "../../components/ui/Button";
import { CardContent, CardHeader } from "../../components/ui/Card";
import { FinanceDocumentIdentity } from "../../components/finance/FinanceDocumentIdentity";
import { ExchangeRateInput } from "../../components/finance/ExchangeRateInput";
import { FinanceListActionsMenu } from "../../components/finance/FinanceListActionsMenu";
import { FinanceDocumentActionButtons, FinanceStatusBadge } from "../../components/finance/FinanceDocumentActionButtons";
import { exportToCsv } from "../../components/ui/ExportCSVButton";
import { DataTable } from "../../components/ui/DataTable";
import { Dialog } from "../../components/ui/Dialog";
import { Input } from "../../components/ui/Input";
import { AutoDismissAlert } from "../../components/ui/AutoDismissAlert";
import { LookupField } from "../../components/ui/LookupField";
import { isValidPhoneNumber, sanitizePhoneNumber } from "../../utils/inputValidation";
import { Select } from "../../components/ui/Select";
import { QuickAddAccountModal, QuickAccountType, CreatedAccountResult } from "../../components/finance/QuickAddAccountModal";
import { useAuth } from "../../state/AuthContext";
import { NewReportDialog } from "../../components/new_report_format";
import { DivisionPickerDialog } from "../../components/finance/DivisionPickerDialog";
import { FinanceSetupAlert } from "../../components/finance/FinanceSetupAlert";

type EditorState =
  | { mode: "create"; divCode?: string; divName?: string }
  | { mode: "edit"; row: TransactionDocumentRow }
  | null;

const DOCUMENT_META: Record<TransactionType, { title: string; subtitle: string; addLabel: string }> = {
  BP: { title: "Bank Payment", subtitle: "Bank payment document", addLabel: "Add Payment" },
  BR: { title: "Bank Receipt", subtitle: "Bank receipt document", addLabel: "Add Receipt" },
  CR: { title: "Cash Receipt", subtitle: "Cash receipt document", addLabel: "Add Receipt" },
  CP: { title: "Cash Payment", subtitle: "Cash payment document", addLabel: "Add Payment" },
  CN: { title: "Credit Note", subtitle: "Customer credit adjustment", addLabel: "Add Credit Note" },
  DN: { title: "Debit Note", subtitle: "Debit adjustment document", addLabel: "Add Debit Note" },
  PO: { title: "Purchase Order", subtitle: "Purchase order document", addLabel: "Add LPO" },
  PI: { title: "Purchase Invoice", subtitle: "Purchase invoice document", addLabel: "Add Purchase" },
  SI: { title: "Sales Invoice", subtitle: "Sales invoice document", addLabel: "Add Sales" },
  SV: { title: "Service Invoice", subtitle: "Service billing document", addLabel: "Add Service" },
  JV: { title: "Journal Voucher", subtitle: "General ledger journal", addLabel: "Add Voucher" },
  RJV: { title: "Provisional / Reverse JV", subtitle: "Provisional & reverse ledger journal", addLabel: "Add Voucher" },
  EJV: { title: "Year End JV", subtitle: "Year end closing journal", addLabel: "Add Year End JV" },
  PJV: { title: "PDC Journal Voucher", subtitle: "Post dated cheque journal", addLabel: "Add PDC JV" },
};

// const today = () => new Date().toISOString().slice(0, 10);
const today = localToday;
const newId = () => `${Date.now()}_${Math.random().toString(36).slice(2)}`;

export function PaymentDocumentPage({ docType, menuTitle }: { docType: TransactionType; menuTitle?: string }) {
  const meta = DOCUMENT_META[docType];
  const rawTitle = menuTitle || meta.title;
  const pageTitle = rawTitle.replace(/[_]+/g, " ").trim();
  const categoryBadge =
    docType === "BP" || docType === "BR"
      ? "BANK"
      : docType === "CP" || docType === "CR"
      ? "CASH"
      : docType === "JV" || docType === "RJV"
      ? "JOURNAL"
      : docType === "CN" || docType === "DN"
      ? "MEMO"
      : "PAYMENT";
  const { user } = useAuth();
  const [rows, setRows] = useState<TransactionDocumentRow[]>([]);
  const [fyPeriods, setFyPeriods] = useState<FyPeriod[]>([]);
  const [divisions, setDivisions] = useState<Division[]>([]);
  const [fyPeriod, setFyPeriod] = useState("");
  const [companyInfo, setCompanyInfo] = useState<CompanyInfo | null>(null);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [pageIndex, setPageIndex] = useState(0);
  const [pageSize, setPageSize] = useState(100);
  const [totalRows, setTotalRows] = useState(0);
  const [notice, setNotice] = useState<{ type: "success" | "error"; message: string } | null>(null);
  const [editor, setEditor] = useState<EditorState>(null);
  const [cancelTarget, setCancelTarget] = useState<TransactionDocumentRow | null>(null);
  const [divisionPicker, setDivisionPicker] = useState(false);
  const [columnFilters, setColumnFilters] = useState<ColumnFiltersState>([{ id: "canceled", value: "N" }]);

  const [setupRequired, setSetupRequired] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [reportHtml, setReportHtml] = useState<string | null>(null);
  const [reportLoading, setReportLoading] = useState(false);
  const [reportError, setReportError] = useState<string | null>(null);
  const [reportTitle, setReportTitle] = useState("Document Report");
  
  const currentActiveFyPeriod = useMemo(
    () => getDefaultFyPeriod(fyPeriods, companyInfo || undefined),
    [fyPeriods, companyInfo]
  );

  const activeFyForEditor = editor?.mode === "create" ? currentActiveFyPeriod : fyPeriod;

  const fyRange = useMemo(
    () =>
      getFyRange(fyPeriods, activeFyForEditor, {
        docDate: editor?.mode === "edit" ? editor.row.doc_date : undefined,
        docEditFrom: companyInfo?.doc_edit_from,
        docEditTo: companyInfo?.doc_edit_to,
      }),
    [fyPeriods, activeFyForEditor, editor, companyInfo]
  );
  const handleOpenReport = async (docType: string, docNo: string, title?: string) => {
    if (!docNo) return;

    setReportTitle(title || `${docType} ${docNo}`);
    setReportOpen(true);
    setReportLoading(true);
    setReportError(null);
    setReportHtml(null);

    try {
      const html = await openDocumentReportv1(docType, docNo);
      setReportHtml(html);
    } catch (err) {
      setReportError(err instanceof Error ? err.message : "Unable to load report");
    } finally {
      setReportLoading(false);
    }
  };

  const loadLookups = async () => {
    try {
      const [fyData, divisionData, cInfo] = await Promise.all([getFyPeriods(), getDivisions(), getCompanyInfo()]);
      setFyPeriods(fyData);
      setDivisions(divisionData);
      setCompanyInfo(cInfo);
      setFyPeriod((current) => current || getDefaultFyPeriod(fyData, cInfo));
      if (companyInfo?.setup_required) {
        setSetupRequired(true);
      }
    } catch (err: any) {
      setNotice({ type: "error", message: err?.message || "Failed to load company finance settings" });
    }
  };

  const loadRows = async (nextFy = fyPeriod, nextQuery = query, nextPageIndex = pageIndex, nextPageSize = pageSize, nextColumnFilters = columnFilters, clearNotice = true) => {
    if (!nextFy) return;
    setLoading(true);
    if (clearNotice) setNotice(null);
    try {
      const activeFilters = nextColumnFilters
        .map((filter) => {
          const val = filter.value;
          if (val && typeof val === "object") {
            const range = val as { from?: string; to?: string };
            if (range.from || range.to) {
              return { field: filter.id, values: JSON.stringify(range) };
            }
            return null;
          }
          const strVal = String(val ?? "").trim();
          return strVal ? { field: filter.id, values: strVal } : null;
        })
        .filter((f): f is { field: string; values: string } => Boolean(f));
      const hasSearch = Boolean(query.trim() || activeFilters.length > 0);
      const requestPageIndex = hasSearch ? 0 : nextPageIndex;
      const requestPageSize = hasSearch ? 100000 : nextPageSize;
      const params: Record<string, any> = {};
      if (query.trim()) params.search = query.trim();
      if (activeFilters.length) params.filter = JSON.stringify({ search: activeFilters });
      const response = await getTransactionDocuments(docType, nextFy, nextQuery, requestPageIndex + 1, requestPageSize, activeFilters);
      setRows(response.tableData);
      setTotalRows(response.count || response.tableData.length);
    } catch (error) {
      setNotice({ type: "error", message: error instanceof Error ? error.message : "Unable to load documents" });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadLookups().catch((error) => {
      setNotice({ type: "error", message: error instanceof Error ? error.message : "Unable to load lookups" });
      setLoading(false);
    });
  }, []);

  useEffect(() => {
    void loadRows();
  }, [fyPeriod, docType, query, pageIndex, pageSize, columnFilters]);

  // Auto-open document if doc_no is passed in query params (e.g. from drilldown report)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const targetDocNo = params.get("doc_no") || params.get("docNo");
    if (!targetDocNo || editor !== null) return;

    const match = rows.find((r) => String(r.doc_no) === String(targetDocNo));
    if (match) {
      setEditor({ mode: "edit", row: match });
    } else if (!loading) {
      setEditor({
        mode: "edit",
        row: {
          doc_no: targetDocNo,
          doc_type: docType,
          doc_date: "",
          remarks: "",
          amount: 0,
          div_code: "",
        } as TransactionDocumentRow,
      });
    }
  }, [rows, loading, docType, editor]);



  const columns = useMemo<ColumnDef<TransactionDocumentRow>[]>(() => [
    {
      accessorKey: "doc_no",
      header: "Doc No",
      cell: ({ row }) => (
        <button
          type="button"
          onClick={() => {
            setNotice(null);
            setEditor({ mode: "edit", row: row.original });
          }}
          className="doc-no-link text-primary font-semibold hover:underline cursor-pointer text-left bg-transparent border-none p-0 inline-flex items-center"
          title={`Open ${row.original.doc_no}`}
        >
          {formatDocNo(row.original.doc_no)}
        </button>
      ),
    },
    {
      accessorKey: "doc_date",
      header: () => <div className="text-center font-bold">Date</div>,
      cell: ({ getValue }) => <div className="text-center">{formatDate(getValue())}</div>,
    },
    { accessorKey: "ac_name", header: "Account Name" },
    ...(docType === "BP" ? [{ accessorKey: "ac_payee", header: "Account Payee" } as ColumnDef<TransactionDocumentRow>] : []),
    { accessorKey: "remarks", header: "Description" },
    ...(docType === "BP" || docType === "BR" ? [{ accessorKey: "cheque_no", header: "Cheque No" } as ColumnDef<TransactionDocumentRow>] : []),
    ...(docType === "BR" ? [{ accessorKey: "cheque_bank", header: "Cheque Bank" } as ColumnDef<TransactionDocumentRow>] : []),
    {
      accessorKey: "amount",
      header: () => <div className="text-right font-bold">Amount</div>,
      cell: ({ getValue }) => {
        const val = Number(getValue() || 0);
        return <div className="text-right font-mono tabular-nums font-semibold text-slate-800">{val.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>;
      },
    },
    {
      accessorKey: "div_code",
      header: () => <div className="text-center font-bold">Div</div>,
      cell: ({ getValue }) => <div className="text-center">{String(getValue() || "")}</div>,
      size: 40,
    },
    {
      accessorKey: "canceled",
      header: () => <div className="text-center font-bold">Status</div>,
      cell: ({ getValue }) => (
        <div className="flex justify-center">
          <FinanceStatusBadge isCancelled={String(getValue() || "N") === "Y"} />
        </div>
      ),
    },
    {
      id: "actions",
      header: () => <div className="text-center font-bold">Actions</div>,
      enableSorting: false,
      size: 130,
      minSize: 130,
      cell: ({ row }) => (
        <FinanceDocumentActionButtons
          onEdit={() => {
            setNotice(null);
            setEditor({ mode: "edit", row: row.original });
          }}
          onPrint={() => void handleOpenReport(row.original.doc_type || docType, row.original.doc_no)}
          onExcel={() => void downloadDocumentReportExcel(row.original.doc_type || docType, row.original.doc_no)}
          onCancel={row.original.canceled !== "Y" ? () => setCancelTarget(row.original) : undefined}
          isCancelled={row.original.canceled === "Y"}
        />
      ),
    },
  ], [docType]);


  const openCreateForDivision = (division: Division) => {
    setNotice(null);
    setDivisionPicker(false);
    setEditor({ mode: "create", divCode: division.div_code, divName: division.div_name });
  };

  const confirmCancel = async () => {
    if (!cancelTarget) return;
    try {
      await cancelTransactionDocument(cancelTarget.doc_no, docType);
      setCancelTarget(null);
      setNotice({ type: "success", message: "Document cancelled successfully" });
      await loadRows(fyPeriod, query, pageIndex, pageSize, columnFilters, false);
    } catch (error) {
      setNotice({ type: "error", message: error instanceof Error ? error.message : "Unable to cancel document" });
    }
  };

  return (
    <section className={`finance-list-page grid gap-4 ${editor ? "finance-document-ui finance-document-editing" : ""}`}>
      {!editor && <>
      <div className="finance-list-heading flex items-center justify-between gap-3">
        <div className="finance-list-title flex items-center gap-2.5">
          <h1 className="m-0 text-xl font-bold tracking-tight text-foreground">{pageTitle}</h1>
          {fyPeriod && (
            <span className="inline-flex items-center gap-1 rounded-md bg-blue-50 px-2.5 py-0.5 text-xs font-bold text-[#00378C] border border-blue-200 shadow-2xs">
              FY {fyPeriod}
            </span>
          )}
        </div>
      </div>

      <AutoDismissAlert notice={notice} onClose={() => setNotice(null)} />

      {setupRequired && (
        <FinanceSetupAlert
          companyCode={user?.company_code}
          onSuccess={() => {
            setSetupRequired(false);
            void loadLookups();
            void loadRows();
          }}
        />
      )}

      {/* <div className="min-h-[650px]"> */}
      <div className="finance-list-table-wrap">  
        <DataTable
          columns={columns}
          data={rows}
          title={loading ? "Loading" : `${totalRows.toLocaleString()} Documents`}
          searchValue={query}
          onSearchChange={(value) => {
            setQuery(value);
            setPageIndex(0);
          }}
          searchPlaceholder="Search document, account, reference..."
          loading={loading}
          emptyText="No documents found"
          height={620}
          minWidth={1120}
          density="grid"
          enablePagination
          manualPagination
          enableExport={false}
          actionButton={
            <div className="flex items-center gap-2">
              <Button
                type="button"
                className="h-8 gap-1.5 px-3.5 rounded-lg bg-primary text-primary-foreground font-semibold text-xs hover:opacity-90 transition-all shadow-xs cursor-pointer"
                title={meta.addLabel}
                onClick={() => setDivisionPicker(true)}
              >
                <Plus size={14} /> Add
              </Button>
              <FinanceListActionsMenu
                fyPeriod={fyPeriod}
                fyPeriods={fyPeriods}
                onFyPeriodChange={(val) => {
                  setFyPeriod(val);
                  setPageIndex(0);
                }}
                onExport={() => exportToCsv(rows, columns, `${meta.title.toLowerCase().replace(/\s+/g, "-")}-${fyPeriod || "documents"}.csv`)}
                onRefresh={() => void loadRows(fyPeriod, query, pageIndex, pageSize, columnFilters, false)}
              />
            </div>
          }
          initialSorting={[{ id: "doc_no", desc: true }]}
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
          rowClassName={(row) => (row.canceled === "Y" ? "finance-row-cancelled" : "")}
          getRowId={(row, index) => `${row.doc_no}_${index}`}
        />
      </div>

      </>}
      {editor && (
        <div className="finance-document-editor finance-payment-editor finance-document-ui">
          <PaymentDocumentEditor
            fyRange={fyRange}
            companyInfo={companyInfo}
            docType={docType}
            editor={editor}
            onClose={() => {
              setNotice(null);
              setEditor(null);
            }}
            onCancelled={async () => {
              setEditor(null);
              setNotice({ type: "success", message: "Document cancelled successfully" });
              await loadRows(fyPeriod, query, pageIndex, pageSize, columnFilters, false);
            }}
            onSaved={async (message) => {
              setEditor(null);
              setNotice({ type: "success", message });
              await loadRows(fyPeriod, query, pageIndex, pageSize, columnFilters, false);
            }}
          />
        </div>
      )}

      <DivisionPickerDialog
        open={divisionPicker}
        divisions={divisions}
        onSelect={(division) => openCreateForDivision(division)}
        onClose={() => setDivisionPicker(false)}
      />

      <ConfirmDialog
        open={Boolean(cancelTarget)}
        tone="danger"
        title="Cancel Document"
        description="This will mark the selected document as cancelled."
        actionLabel="Cancel Document"
        onClose={() => setCancelTarget(null)}
        onConfirm={() => void confirmCancel()}
      />
    <NewReportDialog
      open={reportOpen}
      onClose={() => {
        setReportOpen(false);
        setReportHtml(null);
        setReportError(null);
      }}
      title={reportTitle}
      htmlContent={reportHtml}
      loading={reportLoading}
      error={reportError}
      // Optional – keep if you still want these actions
      // onExportExcel={...}
      // onOpenInNewWindow={...}   // you can remove this if you no longer want a new window
      // onDownloadPdf={...}
    />
    </section>
  );
}

function PaymentDocumentEditor({
  docType,
  editor,
  onClose,
  onCancelled,
  onSaved,
  fyRange,
  companyInfo,
}: {
  fyRange: FyRange;
  companyInfo?: CompanyInfo | null;
  docType: TransactionType;
  editor: EditorState;
  onClose: () => void;
  onCancelled: () => Promise<void>;
  onSaved: (message: string) => Promise<void>;
}) {
  const { user } = useAuth();
  const taxLabels = useFinanceTaxLabels(companyInfo);
  const editMode = editor?.mode === "edit";
  // const [form, setForm] = useState<TransactionHeader>(() => emptyHeader(docType, editor));
  const [form, setForm] = useState<TransactionHeader>(() => {
  const h = emptyHeader(docType, editor);
  return { ...h, doc_date: clampToFy(h.doc_date, fyRange) };
});
  const gst = useFinanceGst(form, docType, editMode);
  const [selectedDetailId, setSelectedDetailId] = useState<string>("");
  const [childLoading, setChildLoading] = useState(false);
  const [loading, setLoading] = useState(Boolean(editMode));
  const [saving, setSaving] = useState(false);
  const [attachmentOpen, setAttachmentOpen] = useState(false);
  const [cancelConfirmOpen, setCancelConfirmOpen] = useState(false);
  const [quickAddModal, setQuickAddModal] = useState<{
    open: boolean;
    accountType: QuickAccountType;
    targetDetailId: string | null;
  }>({
    open: false,
    accountType: "general",
    targetDetailId: null,
  });
  const [error, setError] = useState("");
  const [showHeaderDetails, setShowHeaderDetails] = useState(true);
  const [lineSearch, setLineSearch] = useState("");
  const [showAllColumns, setShowAllColumns] = useState(true);
  const [expandedRowIds, setExpandedRowIds] = useState<Record<string, boolean>>({});
  const [showPartyDetails, setShowPartyDetails] = useState(false);
  const [accountBalances, setAccountBalances] = useState<Record<string, { formatted: string; sign: string }>>({});
  const [invalidLineIds, setInvalidLineIds] = useState<Set<string>>(new Set());
  const [invalidChildRowIds, setInvalidChildRowIds] = useState<Set<string>>(new Set());
  const [invalidChildFields, setInvalidChildFields] = useState<Record<string, string[]>>({});

  const toggleRowExpanded = (id: string) => {
    setExpandedRowIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const [reportOpen, setReportOpen] = useState(false);
  const [reportHtml, setReportHtml] = useState<string | null>(null);
  const [reportLoading, setReportLoading] = useState(false);
  const [reportError, setReportError] = useState<string | null>(null);
  const [reportTitle, setReportTitle] = useState("Document Report");

  const handleOpenReport = async (docType: string, docNo: string, title?: string) => {
    if (!docNo) return;

    setReportTitle(title || `${docType} ${docNo}`);
    setReportOpen(true);
    setReportLoading(true);
    setReportError(null);
    setReportHtml(null);

    try {
      const html = await openDocumentReportv1(docType, docNo);
      setReportHtml(html);
    } catch (err) {
      setReportError(err instanceof Error ? err.message : "Unable to load report");
    } finally {
      setReportLoading(false);
    }
  };


  useEffect(() => {
    let mounted = true;
    async function loadForm() {
      setLoading(true);
      setError("");
      try {
        if (editMode && editor?.mode === "edit") {
          const [headerRaw, detailRaw, childrenRaw] = await Promise.all([
            getTransactionHeader(editor.row.doc_no, docType, editor.row.div_code),
            getTransactionDetail(editor.row.doc_no, editor.row.div_code, docType),
            getTransactionChildren(editor.row.doc_no, editor.row.div_code, docType),
          ]);
          if (!mounted) return;
          // map existing document first
          const mapped = mapExistingDocument(docType, headerRaw, detailRaw, childrenRaw);
          // for invoice children, fetch outstanding balances and update child rows before setting state
          try {
            await Promise.all(
              Object.entries(mapped.children || {}).map(async ([detailId, childRows]) => {
                // find corresponding detail to know child_table and party account
                const detail = mapped.detail.find((d) => d.id === detailId);
                if (!detail || detail.child_table !== "invoice") return;
                const targetRows = (childRows || []) as TransactionChildRow[];
                await Promise.all(
                  targetRows.map(async (child, idx) => {
                    const invNo = text((child as Record<string, unknown>).inv_no);
                    if (!invNo) return;
                    try {
                      const resp = await getFinanceOutstanding(mapped.div_code, invNo, detail.ac_code, docType, editor.row.doc_no);
                      const balance = resp?.balances?.[0];
                      if (balance) {
                        if (balance.error || (balance as any).is_cancelled) {
                          targetRows[idx] = {
                            ...child,
                            inv_no: balance.inv_no || child.inv_no,
                            ref_no: balance.doc_no || (balance as any).ref_no || child.ref_no || "",
                            inv_amt: 0,
                            c_bal_amt_org: 0,
                            paid_amt: 0,
                          } as TransactionChildRow;
                        } else if (balance.original_amount > 0) {
                          targetRows[idx] = {
                            ...child,
                            inv_no: balance.inv_no || child.inv_no,
                            ref_no: balance.doc_no || (balance as any).ref_no || child.ref_no || "",
                            inv_amt: balance.original_amount,
                  c_bal_amt_org: balance.outstanding_amount,
                  c_curr_code_origin: (balance as any).curr_code || (balance as any).c_curr_code_origin || (child as any).c_curr_code_origin,
                  c_ex_rate_origin: (balance as any).ex_rate || (balance as any).c_ex_rate_origin || (child as any).c_ex_rate_origin,
                  lcur_original_amount: (balance as any).lcur_original_amount,
                  lcur_outstanding: (balance as any).lcur_outstanding,
                            paid_amt: balance.paid_amount,
                          } as TransactionChildRow;
                        }
                      }
                    } catch {
                      // ignore individual failures
                    }
                  }),
                );
              }),
            );
          } catch {
            // ignore overall errors
          }
          if (!mounted) return;
          setForm(mapped);
        } else {
          const defaults = await getTransactionDefaultData(docType, false);
          if (!mounted) return;
          const defaultAcCode = text(defaults.ac_code ?? defaults.Account?.ac_code ?? "");
          const defaultDiv = text(defaults.div_code ?? defaults.Division?.div_code ?? "");
          const effectiveDiv = defaultDiv || (editor?.mode === "create" ? text(editor.divCode) : "") || text(form.div_code);
          let resolvedAcName = text(defaults.ac_name ?? defaults.Account?.ac_name ?? "");
          let resolvedCurrCode = text(defaults.curr_code ?? defaults.Currency?.curr_code ?? "");
          let resolvedCurrName = text(defaults.curr_name ?? defaults.Currency?.curr_name ?? "");
          let resolvedExRate = Number(defaults.ex_rate ?? 1);

          if (defaultAcCode && (!resolvedAcName || !resolvedCurrCode)) {
            if (effectiveDiv) {
              try {
                const headerAccounts = await getDocAccounts(docType, "H", effectiveDiv);
                const matched = (headerAccounts || []).find((a: Record<string, unknown>) => {
                  const code = text(a.ac_code ?? a.AC_CODE ?? "");
                  return code.toUpperCase() === defaultAcCode.toUpperCase();
                });
                if (matched) {
                  if (!resolvedAcName) resolvedAcName = text(matched.ac_name ?? matched.AC_NAME ?? "");
                  if (!resolvedCurrCode) resolvedCurrCode = text(matched.curr_code ?? matched.CURR_CODE ?? "");
                  if (!resolvedCurrName) resolvedCurrName = text(matched.curr_name ?? matched.CURR_NAME ?? "");
                  const matchedRate = Number(matched.ex_rate ?? matched.EX_RATE ?? 0);
                  if (matchedRate > 0) resolvedExRate = matchedRate;
                }
              } catch {
                // fallback
              }
            }

            if (!resolvedCurrCode || !resolvedAcName) {
              try {
                const acRows = await getDynamicFinanceLookup({
                  parameter: "Account_AC_CODE_Serach",
                  code1: user?.company_code || "",
                });
                const matched = (acRows || []).find((a: Record<string, unknown>) => {
                  const code = text(getLookupValue(a, "ac_code") || a.ac_code || "");
                  return code.toUpperCase() === defaultAcCode.toUpperCase();
                });
                if (matched) {
                  if (!resolvedAcName) resolvedAcName = text(getLookupValue(matched, "ac_name") || matched.ac_name || "");
                  if (!resolvedCurrCode) resolvedCurrCode = text(getLookupValue(matched, "curr_code") || matched.curr_code || "");
                  if (!resolvedCurrName) resolvedCurrName = text(getLookupValue(matched, "curr_name") || matched.curr_name || "");
                  const matchedRate = Number(getLookupValue(matched, "ex_rate") || matched.ex_rate || 0);
                  if (matchedRate > 0) resolvedExRate = matchedRate;
                }
              } catch {
                // fallback
              }
            }
          }

          if (resolvedCurrCode) {
            try {
              const currencyRows = await getDynamicFinanceLookup({
                parameter: "Account_Currency_CODE_Search",
                code1: user?.company_code || "",
              });
              const match = currencyRows.find(
                (currencyRow) =>
                  String(getLookupValue(currencyRow, "curr_code") || "").toUpperCase() ===
                  resolvedCurrCode.toUpperCase(),
              );
              if (match) {
                const rate = Number(getLookupValue(match, "ex_rate") || (match as any)?.ex_rate || 0);
                if (rate > 0) resolvedExRate = rate;
                if (!resolvedCurrName) resolvedCurrName = text(getLookupValue(match, "curr_name") || "");
              }
            } catch {}
          }

          let defaultChequeNo = "";
          if (docType !== "CR" && defaultAcCode) {
            try {
              const cheque: Record<string, unknown> = await getCheque(defaultAcCode).catch(() => ({}));
              defaultChequeNo = text(cheque.cheque_no ?? cheque.CHEQUE_NO ?? "");
            } catch {}
          }

          setForm((current) => ({
            ...current,
            ac_code: defaultAcCode || current.ac_code,
            ac_name: resolvedAcName || current.ac_name,
            curr_code: resolvedCurrCode || current.curr_code,
            curr_name: resolvedCurrName || current.curr_name,
            ex_rate: resolvedExRate > 0 ? resolvedExRate : (current.ex_rate || 1),
            div_code: effectiveDiv || current.div_code,
            ...(defaultChequeNo ? { cheque_no: defaultChequeNo } : {}),
            bank_ac_code: text(defaults.bank_ac_code ?? defaults.MS_AC_BANKCODE?.ac_code ?? current.bank_ac_code),
            bank_ac_name: text(defaults.bank_ac_name ?? defaults.MS_AC_BANKCODE?.Account?.ac_name ?? defaults.MS_AC_BANKCODE?.ac_name ?? current.bank_ac_name),
          }));
        }
      } catch (loadError) {
        setError(loadError instanceof Error ? loadError.message : "Unable to load form");
      } finally {
        if (mounted) setLoading(false);
      }
    }
    void loadForm();
    return () => {
      mounted = false;
    };
  }, [docType, editMode, editor]);

  const [taxRateMap, setTaxRateMap] = useState<Record<string, number>>({});
  const [taxTypeMap, setTaxTypeMap] = useState<Record<string, string>>({});

  const loadTaxOptions = useCallback(async () => {
    let rows: LookupRow[] = [];
    try {
      rows = await getFinanceTaxList();
    } catch {
      // fallback
    }
    if (!rows || rows.length === 0) {
      try {
        rows = await getDynamicFinanceLookup({
          parameter: "Account_Tax_Search",
          code1: user?.company_code || "",
          loginid: user?.loginid || user?.username || "ADMIN",
        });
      } catch {
        // fallback
      }
    }
    if (!rows || rows.length === 0) {
      try {
        rows = await getDynamicLookup({
          parameter: "DEBIT_NOTE_DROP_DOWN_TAX_CODE",
          code1: user?.company_code,
          loginid: user?.loginid || user?.username || "ADMIN",
        });
      } catch {
        rows = [];
      }
    }
    const rMap: Record<string, number> = {};
    const tMap: Record<string, string> = {};
    (rows || []).forEach((r) => {
      const code = String(getLookupValue(r, "tx_compntcat_code") || "").trim();
      const rawRate = Number(
        getLookupValue(r, "tx_percnt") ??
        getLookupValue(r, "tx_compnt_perc_1") ??
        getLookupValue(r, "perc") ??
        getLookupValue(r, "tax_percnt") ??
        getLookupValue(r, "tax_rate") ??
        getLookupValue(r, "rate") ??
        0
      );
      const rawType = String(getLookupValue(r, "tx_type") || "").trim().toUpperCase();
      if (code) {
        rMap[code] = rawRate;
        tMap[code] = taxTreatmentFromMaster(rawType, rawRate);
      }
    });
    setTaxRateMap((prev) => ({ ...prev, ...rMap }));
    setTaxTypeMap((prev) => ({ ...prev, ...tMap }));
    return rows;
  }, [user?.company_code, user?.loginid, user?.username]);

  useEffect(() => {
    if (user?.company_code) {
      void loadTaxOptions();
    }
  }, [user?.company_code, loadTaxOptions]);

  const getTaxPercForCode = useCallback((taxCode?: string, existingPerc?: number | null) => {
    // An assigned voucher rate survives later master-rate changes.
    if (existingPerc != null && Number.isFinite(Number(existingPerc))) return Number(existingPerc);
    const code = String(taxCode || "").trim();
    return code && taxRateMap[code] !== undefined ? taxRateMap[code] : 0;
  }, [taxRateMap]);

  useEffect(() => {
    if (editMode) return;
    setForm((current) => {
      let changed = false;
      const nextDetail = current.detail.map((d) => {
        const dynamicRate = getTaxPercForCode(d.tx_compntcat_code_1, d.tx_compnt_perc_1);
        const isTaxable = d.tx_compnt_1_expmt === "S";
        if (!isTaxable) {
          if (d.tx_compnt_amt_1 !== 0 && d.tx_compnt_amt_1 != null) {
            changed = true;
            return { ...d, tx_compnt_amt_1: 0, tx_compnt_perc_1: 0 };
          }
          return d;
        }
        const effectiveRate = dynamicRate > 0 ? dynamicRate : (Number(d.tx_compnt_perc_1) > 0 ? Number(d.tx_compnt_perc_1) : 0);
        const taxAmt = Number(((Number(d.amount) || 0) * (effectiveRate / 100)).toFixed(4));
        if (d.tx_compnt_amt_1 === taxAmt && d.tx_compnt_perc_1 === effectiveRate && d.tx_compnt_1_expmt === "S") {
          return d;
        }
        changed = true;
        return { ...d, tx_compnt_1_expmt: "S", tx_compnt_perc_1: effectiveRate, tx_compnt_amt_1: taxAmt };
      });
      return changed ? { ...current, detail: nextDetail } : current;
    });
  }, [editMode, form.detail.map((d) => `${d.amount}_${d.tx_compnt_perc_1}_${d.tx_compnt_1_expmt}_${d.tx_compntcat_code_1}`).join(","), getTaxPercForCode]);

  const disabled = form.canceled === "Y" || saving;

  const cancelCurrentDocument = async () => {
    if (!form.doc_no || form.doc_no === "0" || form.canceled === "Y") return;
    setSaving(true);
    setError("");
    try {
      await cancelTransactionDocument(form.doc_no, form.doc_type);
      setCancelConfirmOpen(false);
      await onCancelled();
    } catch (cancelError) {
      setError(cancelError instanceof Error ? cancelError.message : "Unable to cancel document");
    } finally {
      setSaving(false);
    }
  };
  const total = form.detail.reduce((sum, row) => sum + (Number(row.amount) || 0) * row.sign_ind, 0);

  const totalTax = form.detail.reduce((sum, row) => sum + (Number(row.tx_compnt_amt_1) || 0) * row.sign_ind, 0);
  const totalDr = form.detail.filter((d) => Number(d.sign_ind) === 1).reduce((sum, d) => sum + (Number(d.amount) || 0), 0);
  const totalCr = form.detail.filter((d) => Number(d.sign_ind) === -1).reduce((sum, d) => sum + (Number(d.amount) || 0), 0);
  const isCancelled = form.canceled === "Y";

  const filteredDetail = useMemo(() => {
    const q = lineSearch.trim().toLowerCase();
    if (!q) return form.detail;
    return form.detail.filter((d) =>
      String(d.serial_no).includes(q) ||
      (d.ac_code && d.ac_code.toLowerCase().includes(q)) ||
      (d.ac_name && d.ac_name.toLowerCase().includes(q)) ||
      (d.remarks && d.remarks.toLowerCase().includes(q)) ||
      (d.job_no && d.job_no.toLowerCase().includes(q)) ||
      (d.amount !== undefined && String(d.amount).includes(q))
    );
  }, [form.detail, lineSearch]);

  const updateField = (field: keyof TransactionHeader, value: string | number) => {
    if (field === "ex_rate") {
      const numRate = Number(value) || 0;
      setForm((current) => ({
        ...current,
        ex_rate: numRate,
        detail: current.detail.map((row) =>
          !row.curr_code || row.curr_code === current.curr_code
            ? { ...row, ex_rate: numRate }
            : row
        ),
      }));
      return;
    }
    setForm((current) => ({ ...current, [field]: value }));
  };

  const updateDetail = (id: string, patch: Partial<TransactionDetail>) => {
    setInvalidLineIds((prev) => {
      if (!prev.has(id)) return prev;
      const next = new Set(prev);
      next.delete(id);
      return next;
    });
    setForm((current) => ({
      ...current,
      detail: current.detail.map((row) => {
        if (row.id !== id) return row;
        const merged = { ...row, ...patch };
        if ("amount" in patch || "tx_compnt_perc_1" in patch || "tx_compnt_1_expmt" in patch || "tx_compntcat_code_1" in patch || "ex_rate" in patch) {
          const amt = Number(merged.amount) || 0;
          const dynamicRate = getTaxPercForCode(merged.tx_compntcat_code_1, merged.tx_compnt_perc_1);
          let taxType = merged.tx_compnt_1_expmt || (dynamicRate > 0 ? "S" : "N");

          if (taxType === "S") {
            merged.tx_compnt_perc_1 = dynamicRate;
            merged.tx_compnt_amt_1 = Number(((amt * dynamicRate) / 100).toFixed(4));
          } else {
            merged.tx_compnt_perc_1 = 0;
            merged.tx_compnt_amt_1 = 0;
          }
          if ("tx_compnt_amt_1" in patch) {
            merged.tx_compnt_amt_1 = Number(patch.tx_compnt_amt_1) || 0;
          }
          if (merged.tx_compntcat_code_1) {
            merged.tx_cat_code = String(merged.tx_compntcat_code_1).trim().slice(0, 2);
          }
          const lineExRate = Number(merged.ex_rate || current.ex_rate || 1);
          merged.tx_compnt_lcuramt_1 = Number((merged.tx_compnt_amt_1 * lineExRate).toFixed(4));
          merged.lcur_amount = Number((amt * lineExRate).toFixed(3));
        }
        return merged;
      }),
    }));
  };
  const updateDetailAmount = (id: string, newAmount: number) => {
    setInvalidLineIds((prev) => {
      if (!prev.has(id)) return prev;
      const next = new Set(prev);
      next.delete(id);
      return next;
    });
    setForm((current) => {
      const detail = current.detail.find((d) => d.id === id);
      if (!detail) return current;

      const calcTax = (row: TransactionDetail, amt: number) => {
        const dynamicRate = getTaxPercForCode(row.tx_compntcat_code_1, row.tx_compnt_perc_1);
        const isTaxable = row.tx_compnt_1_expmt === "S";
        if (!isTaxable) return { tx_compnt_amt_1: 0, tx_compnt_perc_1: 0 };
        return {
          tx_compnt_1_expmt: "S",
          tx_compnt_perc_1: dynamicRate,
          tx_compnt_amt_1: Number(((amt * dynamicRate) / 100).toFixed(4)),
        };
      };

      const taxPatch = calcTax(detail, newAmount);

      if (detail.child_table !== "invoice") {
        return {
          ...current,
          detail: current.detail.map((row) =>
            row.id === id ? { ...row, amount: newAmount, ...taxPatch } : row
          ),
        };
      }

      const childRows = (current.children[id] || []) as TransactionChildRow[];
      let remaining = newAmount;

      const updatedChildren = childRows.map((row) => {
        if (remaining <= 0) return { ...row, amount: 0 };
        const maxAllowed = Number(row.c_bal_amt_org || 0);
        const allocated = Math.min(remaining, maxAllowed);
        remaining -= allocated;
        return { ...row, amount: allocated };
      });

      return {
        ...current,
        // Keep user's typed amount, don't snap it
        detail: current.detail.map((row) =>
          row.id === id ? { ...row, amount: newAmount, ...taxPatch } : row
        ),
        children: { ...current.children, [id]: updatedChildren },
      };
    });
  };
  
  const selectDetailAccount = async (detail: TransactionDetail, value: string, row: LookupRow | null) => {
    setExpandedRowIds((prev) => ({ ...prev, [detail.id]: false }));
    const acName = text(getLookupValue(row || {}, "ac_name"));
    updateDetail(detail.id, { ac_code: value, ac_name: acName, child_table: "", child_code: "" });
    if (docType === "BP") {
      setForm((current) => ({ ...current, ac_payee: acName }));
    }
    if (!value) return;
    setSelectedDetailId(detail.id);
    try {
      const child = await getChildTableName(value);
      const childTable = child?.table || "";
      const childCode = child?.code || "";
      updateDetail(detail.id, { child_table: childTable, child_code: childCode });

      if (childTable === "invoice") {
        await loadChildrenForDetail({
          ...detail,
          ac_code: value,
          child_table: childTable,
          child_code: childCode,
        });
      }

      if (childTable === "job") {
        setForm((current) => {
          const updatedDetail = current.detail.find((d) => d.id === detail.id);
          if (!updatedDetail) return current;
          const existingRows = (current.children[detail.id] || []) as TransactionChildRow[];
          if (existingRows.length > 0) return current;
          const autoRow: TransactionChildRow = {
            id: newId(),
            dtl_sr_no: 1,
            serial_no: updatedDetail.serial_no,
            doc_no: current.doc_no || "1",
            doc_type: docType,
            div_code: current.div_code,
            doc_date: current.doc_date,
            company_code: updatedDetail.company_code || "",
            ac_code: value,
            sign_ind: updatedDetail.sign_ind,
            amount: Number(updatedDetail.amount) || 0,
            lcur_amount: Number(updatedDetail.lcur_amount) || Number(updatedDetail.amount) || 0,
            curr_code: current.curr_code,
            ex_rate: current.ex_rate,
            isEditMode: false,
            job_no: "",
            doc_refno: "",
            doc_refno_2: "",
          };
          return {
            ...current,
            children: { ...current.children, [detail.id]: [autoRow] },
          };
        });
      }

      if (childTable === "expense" && childCode) {
        setForm((current) => {
          const updatedDetail = current.detail.find((d) => d.id === detail.id);
          if (!updatedDetail) return current;
          const existingRows = (current.children[detail.id] || []) as TransactionChildRow[];
          const shouldAutoFill =
            existingRows.length === 0 ||
            (existingRows.length === 1 && !text((existingRows[0] as Record<string, unknown>).exp_type_code));
          if (!shouldAutoFill) return current;
          const autoRow: TransactionChildRow = {
            id: newId(),
            dtl_sr_no: 1,
            serial_no: updatedDetail.serial_no,
            doc_no: current.doc_no || "1",
            doc_type: docType,
            div_code: current.div_code,
            doc_date: current.doc_date,
            company_code: updatedDetail.company_code || "",
            ac_code: value,
            sign_ind: updatedDetail.sign_ind,
            amount: 0,
            lcur_amount: 0,
            curr_code: current.curr_code,
            ex_rate: current.ex_rate,
            isEditMode: false,
            exp_type_code: childCode,
            exp_subtype_code: "",
            exp_code: childCode,
            exp_type_description: "",
            job_no: "",
          };
          return {
            ...current,
            children: { ...current.children, [detail.id]: [autoRow] },
          };
        });
      }
    } catch {
      updateDetail(detail.id, { child_table: "", child_code: "" });
    }
  };

  const addDetailRow = () => {
    setForm((current) => ({
      ...current,
      detail: [
        ...current.detail,
        {
          ...emptyDetailRow({
            docType,
            docNo: current.doc_no || "1",
            docDate: current.doc_date,
            divCode: current.div_code,
            currCode: current.curr_code,
            currName: current.curr_name,
            companyCode: user?.company_code,
          }),
          serial_no: current.detail.length + 1,
        },
      ],
    }));
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (disabled || !form.div_code || !form.curr_code) return;
      if (e.key === "Insert" || (e.altKey && (e.key === "a" || e.key === "A"))) {
        e.preventDefault();
        addDetailRow();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [disabled, form.div_code, form.curr_code, form.detail.length, docType, user?.company_code]);

  const removeDetailRow = (id: string) => {
    setInvalidLineIds((prev) => {
      if (!prev.has(id)) return prev;
      const next = new Set(prev);
      next.delete(id);
      return next;
    });
    setForm((current) => ({
      ...current,
      detail: current.detail.filter((row) => row.id !== id).map((row, index) => ({ ...row, serial_no: index + 1 })),
      children: Object.fromEntries(Object.entries(current.children || {}).filter(([key]) => key !== id)),
    }));
    if (selectedDetailId === id) setSelectedDetailId("");
  };

  const selectedDetail = form.detail.find((row) => row.id === selectedDetailId) || form.detail[0];
  const selectedChildren = selectedDetail ? (form.children[selectedDetail.id] as TransactionChildRow[] | undefined) || [] : [];

  const loadChildrenForDetail = async (detail: TransactionDetail) => {
    if (!detail.child_table) return;
    setChildLoading(true);
    setError("");
    try {
      const divCode = detail.div_code || form.div_code;
      const rows = await getFinanceMasterRows(detail.child_table, {
        code: detail.ac_code,
        extra_param1: divCode,
        extra_param2: docType,
        extra_param3: form.doc_no || "0",
        extra_param4: String(detail.serial_no || 1),
      });
      const seenRowKeys = new Set<string>();
      const uniqueRows = rows.filter((row) => {
        const r = lowerRecord(row);
        const k = `${r.dtl_sr_no}_${r.inv_no || r.job_no || r.exp_code || ""}`;
        if (seenRowKeys.has(k)) return false;
        seenRowKeys.add(k);
        return true;
      });
      let mapped = uniqueRows.map((row, index) => {
        const m = mapChildRow(row, detail, form, docType, user?.company_code || "", index + 1);
        return {
          ...m,
          amount: 0,
        };
      });
      // if invoice child rows, fetch outstanding balances for each invoice and populate amounts
      if (detail.child_table === "invoice") {
        mapped = await Promise.all(
          mapped.map(async (m) => {
            try {
              const invNo = text((m as Record<string, unknown>).inv_no).trim();
              if (!invNo) return m;
              const resp = await getFinanceOutstanding(divCode, invNo, detail.ac_code, docType, editMode ? form.doc_no : undefined);
              const balance = resp?.balances?.[0];
              if (balance && !balance.error && !(balance as any).is_cancelled && balance.original_amount > 0) {
                return {
                  ...m,
                  inv_no: (balance.inv_no || (m as Record<string, unknown>).inv_no || "").toString().trim(),
                  ref_no: balance.doc_no || (balance as any).ref_no || (m as Record<string, unknown>).ref_no || "",
                  inv_amt: balance.original_amount,
                  c_bal_amt_org: balance.outstanding_amount,
                  is_fully_paid: (balance as any).is_fully_paid || balance.outstanding_amount <= 0.01,
                } as TransactionChildRow;
              }
              return {
                ...m,
                inv_amt: 0,
                c_bal_amt_org: 0,
                is_fully_paid: true,
              } as TransactionChildRow;
            } catch {
              return m;
            }
          }),
        );

        // Filter out fully paid or cancelled invoices (outstanding <= 0.01 and not allocated)
        mapped = mapped.filter((m) => {
          const bal = Number(m.c_bal_amt_org != null ? m.c_bal_amt_org : m.inv_amt ?? 0);
          const isFullyPaid = (m as any).is_fully_paid === true || bal <= 0.01;
          return !isFullyPaid || (editMode && Number(m.amount || 0) > 0.01);
        });

        // Auto-allocate if detail line already has an amount
        const parentAmt = Number(detail.amount || 0);
        if (parentAmt > 0) {
          let remaining = parentAmt;
          mapped = mapped.map((row) => {
            if (remaining <= 0) return { ...row, amount: 0 };
            const maxAllowed = Number(row.c_bal_amt_org != null ? row.c_bal_amt_org : row.inv_amt || 0);
            if (maxAllowed <= 0.001) return { ...row, amount: 0 };
            const allocated = Math.min(remaining, maxAllowed);
            remaining -= allocated;
            return { ...row, amount: allocated };
          });
        }
      }
      setForm((current) => ({ ...current, children: { ...current.children, [detail.id]: mapped } }));
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Unable to load allocations");
    } finally {
      setChildLoading(false);
    }
  };
  const addChildRow = (targetDetail?: TransactionDetail) => {
    const detail = targetDetail || selectedDetail;
    if (!detail) return;
    if (!detail.child_table) {
      updateDetail(detail.id, { child_table: "job" });
    }
    setForm((current) => {
      const currentRows = ((current.children[detail.id] || []) as TransactionChildRow[]);
      const nextRows = [
        ...currentRows,
        emptyChildRow(detail, current, docType, user?.company_code || "", currentRows.length + 1),
      ];
      return { ...current, children: { ...current.children, [detail.id]: nextRows } };
    });
    setExpandedRowIds((prev) => ({ ...prev, [detail.id]: true }));
  };

  const updateChildRow = (childId: string, patch: Partial<TransactionChildRow>, targetDetailId?: string) => {
    const dId = targetDetailId || selectedDetail?.id;
    if (!dId) return;
    setInvalidChildRowIds((prev) => {
      if (!prev.has(childId)) return prev;
      const next = new Set(prev);
      next.delete(childId);
      return next;
    });
    setInvalidChildFields((prev) => {
      if (!prev[childId]) return prev;
      const next = { ...prev };
      delete next[childId];
      return next;
    });
    setForm((current) => {
      const rows = ((current.children[dId] || []) as TransactionChildRow[]).map((row) =>
        row.id === childId ? { ...row, ...patch } : row,
      );
      const childTotal = rows.reduce((sum, row) => sum + (Number(row.amount) || 0), 0);
      return {
        ...current,
        children: { ...current.children, [dId]: rows },
        detail: current.detail.map((d) => {
          if (d.id !== dId) return d;
          const perc = d.tx_compnt_perc_1 != null ? Number(d.tx_compnt_perc_1) : null;
          const isTaxable = d.tx_compnt_1_expmt === "S" || (perc != null && perc > 0);
          const effectivePerc = perc != null ? perc : getTaxPercForCode(d.tx_compntcat_code_1 || "");
          const taxAmt = isTaxable ? Number(((childTotal * effectivePerc) / 100).toFixed(4)) : (Number(d.tx_compnt_amt_1) || 0);
          return { ...d, amount: childTotal, tx_compnt_amt_1: taxAmt };
        }),
      };
    });
    setExpandedRowIds((prev) => ({ ...prev, [dId]: true }));
  };

  const removeChildRow = (childId: string, targetDetailId?: string) => {
    const dId = targetDetailId || selectedDetail?.id;
    if (!dId) return;
    setInvalidChildRowIds((prev) => {
      if (!prev.has(childId)) return prev;
      const next = new Set(prev);
      next.delete(childId);
      return next;
    });
    setInvalidChildFields((prev) => {
      if (!prev[childId]) return prev;
      const next = { ...prev };
      delete next[childId];
      return next;
    });
    setForm((current) => {
      const rows = ((current.children[dId] || []) as TransactionChildRow[])
        .filter((row) => row.id !== childId)
        .map((row, index) => ({ ...row, dtl_sr_no: index + 1 }));
      const childTotal = rows.reduce((sum, row) => sum + (Number(row.amount) || 0), 0);
      return {
        ...current,
        children: { ...current.children, [dId]: rows },
        detail: current.detail.map((d) => {
          if (d.id !== dId) return d;
          const perc = d.tx_compnt_perc_1 != null ? Number(d.tx_compnt_perc_1) : null;
          const isTaxable = d.tx_compnt_1_expmt === "S" || (perc != null && perc > 0);
          const effectivePerc = perc != null ? perc : getTaxPercForCode(d.tx_compntcat_code_1 || "");
          const taxAmt = isTaxable ? Number(((childTotal * effectivePerc) / 100).toFixed(4)) : (Number(d.tx_compnt_amt_1) || 0);
          return { ...d, amount: childTotal, tx_compnt_amt_1: taxAmt };
        }),
      };
    });
    setExpandedRowIds((prev) => ({ ...prev, [dId]: true }));
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
   if (!form.doc_date) return setError("Doc Date is required");
   const fyErr = validateFyDate(form.doc_date, fyRange, "Doc Date");
   if (fyErr) return setError(fyErr);
   if (companyInfo?.doc_edit_from && dateInput(form.doc_date) < dateInput(companyInfo.doc_edit_from)) {
     return setError(`Account period is locked prior to ${formatDate(companyInfo.doc_edit_from)}. Backdated entry is not allowed.`);
   }
    if (!form.div_code) return setError("Division is required");
    for (const d of form.detail) {
      const lineDiv = d.div_code || form.div_code;
      if (lineDiv && form.div_code && lineDiv !== form.div_code) {
        return setError(`Division in Header (${form.div_code}) and Detail (${lineDiv}) not matching on line #${d.serial_no || 1}.`);
      }
    }
    if (!form.ac_code) return setError("Account is required");
    if (!form.curr_code) return setError("Currency is required");
    if (!form.ex_rate) return setError("Exchange Rate is required");

    const isBankDoc = docType === "BP" || docType === "BR";
    if (isBankDoc && !form.cheque_no?.trim()) return setError("Cheque No is required for bank documents");
    if (isBankDoc && !form.cheque_date) return setError("Cheque Date is required for bank documents");

    // Character limit validations
    if (form.ac_payee && form.ac_payee.length > 70) {
      return setError("You have exceeded the character limit for Account Payee.");
    }
    if (form.cheque_no && form.cheque_no.length > 20) {
      return setError("You have exceeded the character limit for Cheque No.");
    }
    if (form.ref_no && form.ref_no.length > 30) {
      return setError("You have exceeded the character limit for Ref No.");
    }
    if (form.cheque_bank && form.cheque_bank.length > 50) {
      return setError("You have exceeded the character limit for Cheque Bank.");
    }
    if (form.party_address && form.party_address.length > 250) {
      return setError("You have exceeded the character limit for Party Address (max 250 characters).");
    }
    if (form.party_phone && form.party_phone.length > 30) {
      return setError("You have exceeded the character limit for Party Phone (max 30 characters).");
    }
    if (form.party_phone && form.party_phone.trim() && !isValidPhoneNumber(form.party_phone)) {
      return setError("Party Phone must contain numbers only.");
    }
    if (form.party_fax && form.party_fax.length > 30) {
      return setError("You have exceeded the character limit for Party Fax (max 30 characters).");
    }
    if (form.party_fax && form.party_fax.trim() && !isValidPhoneNumber(form.party_fax)) {
      return setError("Party Fax must contain numbers only.");
    }
    if (form.remarks && form.remarks.length > 250) {
      return setError("You have exceeded the character limit for Remarks.");
    }

    if (!form.detail || form.detail.length === 0) {
      return setError("Kindly fill in the missing fields: Add at least one detail line.");
    }

    // Check line character limits
    for (const d of form.detail) {
      if (d.remarks && d.remarks.length > 250) {
        return setError("You have exceeded the character limit for Remarks.");
      }
    }

    setInvalidLineIds(new Set());
    setInvalidChildRowIds(new Set());
    setInvalidChildFields({});

    // Missing field validation on lines (new row without details / missing account or zero amount)
    const invalidLines = form.detail.filter((d) => !d.ac_code?.trim() || !d.amount || Number(d.amount) <= 0);
    if (invalidLines.length > 0) {
      setInvalidLineIds(new Set(invalidLines.map((d) => d.id)));
      const firstInvalid = invalidLines[0];
      const missingParts: string[] = [];
      if (!firstInvalid.ac_code?.trim()) missingParts.push("Account");
      if (!firstInvalid.amount || Number(firstInvalid.amount) <= 0) missingParts.push("Amount");
      return setError(`Kindly fill in the missing fields: ${missingParts.join(" and ")} on Line #${firstInvalid.serial_no || 1}.`);
    }

    // Validation on child allocations (Expense, Invoice, Job)
    for (const d of form.detail) {
      const children = (form.children[d.id] || []) as TransactionChildRow[];
      if (children.length > 0) {
        for (const [idx, c] of children.entries()) {
          const rowNum = c.dtl_sr_no || idx + 1;
          const missingFields: string[] = [];
          if (d.child_table === "expense") {
            if (!c.exp_type_code?.trim()) missingFields.push("Expense Type");
            if (!c.amount || Number(c.amount) <= 0) missingFields.push("Amount");
          } else if (d.child_table === "job") {
            if (!c.job_no?.trim()) missingFields.push("Job No");
            if (!c.amount || Number(c.amount) <= 0) missingFields.push("Amount");
          } else if (d.child_table === "invoice") {
            const amt = Number(c.amount || 0);
            if (amt < 0) {
              missingFields.push("Valid Allocated Amount");
            } else if (amt > 0) {
              if (!c.inv_no?.trim()) {
                missingFields.push("Invoice No");
              } else if (c.inv_amt == null) {
                missingFields.push(`Invoice "${c.inv_no}" not found or invalid for this account`);
              } else {
                const outstanding = Number(c.c_bal_amt_org != null ? c.c_bal_amt_org : c.inv_amt || 0);
                const maxAllowed = editMode ? Math.max(outstanding, Number(c.amount || 0)) : outstanding;
                if (maxAllowed <= 0.001) {
                  missingFields.push(`Invoice "${c.inv_no}" is already fully settled (0.000 outstanding)`);
                } else if (amt > maxAllowed + 0.001) {
                  missingFields.push(`Allocated Amount cannot exceed Outstanding Balance of ${maxAllowed.toFixed(3)}`);
                }
              }
            }
          }

          if (missingFields.length > 0) {
            setExpandedRowIds((prev) => ({ ...prev, [d.id]: true }));
            setSelectedDetailId(d.id);
            setInvalidChildRowIds(new Set([c.id]));
            setInvalidChildFields({ [c.id]: missingFields });
            return setError(
              `Kindly check allocation fields: ${missingFields.join("; ")} in Allocation row #${rowNum} on Line #${d.serial_no || 1}.`
            );
          }
        }

        const childSum = Number(children.reduce((s, c) => s + (Number(c.amount) || 0), 0).toFixed(3));
        const lineAmt = Number((Number(d.amount) || 0).toFixed(3));
        if (Math.abs(childSum - lineAmt) > 0.001) {
          setExpandedRowIds((prev) => ({ ...prev, [d.id]: true }));
          setSelectedDetailId(d.id);
          return setError(`Allocated amount (${childSum.toFixed(3)}) does not match line amount (${lineAmt.toFixed(3)}) on line #${d.serial_no || 1}. Please reconcile allocations before saving.`);
        }
      }
    }

    setSaving(true);
    setError("");
    try {
      const payload = buildPayload(form, docType, user?.company_code || "");
      console.log("detail child_table:", form.detail.map(d => ({ ac: d.ac_code, table: d.child_table, children: form.children[d.id] })));
      const bulkPayload = buildBulkAccountEntryPayload(form, docType, user?.company_code || "", user?.loginid || "");
      console.log("Bulk payload header:", bulkPayload.header);
      gst.attachToHeader(bulkPayload.header);
      // await upsertBulkAccountEntryApi(bulkPayload);
      // await onSaved(editMode ? "Document updated successfully" : "Document created successfully");
      const result: any = await upsertBulkAccountEntryApi(bulkPayload);
      console.log("save response:", result); 
      const savedDocNo = text(
       result?.doc_no ?? result?.data?.doc_no ?? result?.header?.doc_no ?? (editMode ? form.doc_no : "")
      );
      const shownDocNo = savedDocNo && savedDocNo !== "0" ? formatDocNo(savedDocNo) : "";
      await onSaved(`Document ${editMode ? "updated" : "created"} successfully${shownDocNo ? ` — Doc No: ${shownDocNo}` : ""}`
      );
    } catch (submitError:any) {
      setError(
        submitError?.response?.data?.message ||
        submitError?.response?.data?.details ||
        (submitError instanceof Error ? submitError.message : "Unable to save document")
      );
      // setError(submitError instanceof Error ? submitError.message : "Unable to save document");
    } finally {
      setSaving(false);
    }
  };

  const fetchOutstanding = async (invNo: string, acCode?: string) => {
    try {
      console.log("fetchOutstanding called", { div: form.div_code, invNo, acCode, docType });
      const response = await getFinanceOutstanding(form.div_code, invNo, acCode, docType, editMode ? form.doc_no : undefined);
      return response as { balances: FinanceOutstandingBalance[] };
    } catch (error) {
      setError(error instanceof Error ? error.message : "Unable to fetch outstanding details");
      return { balances: [] };
    }
  };

  const handleInvNoBlur = (childId: string, invNo: string, parentIdArg?: string) => {
    console.log("handleInvNoBlur called", { childId, invNo, selectedDetailId, parentIdArg });
    if (!invNo) return;
    // prefer provided parent id (from table) else find the parent detail id that contains this child row
    const parentDetailId = parentIdArg || Object.keys(form.children || {}).find((key) => ((form.children as Record<string, TransactionChildRow[]>)[key] || []).some((r) => r.id === childId));
    if (!parentDetailId) {
      console.log("handleInvNoBlur: parent detail not found for child", childId);
      return;
    }
    const parentDetail = form.detail.find((d) => d.id === parentDetailId);
    void fetchOutstanding(invNo, parentDetail?.ac_code).then((data) => {
      const balance = data?.balances?.[0];
      if (!balance || balance.error || (balance as any).is_cancelled || !(balance.original_amount > 0)) {
        // If invoice is not found, cancelled, or does not belong to this account, clear invalid invoice amount and notify
        const errMsg = balance?.error || (balance as any)?.is_cancelled
          ? (balance?.error || `Invoice "${invNo}" is CANCELLED and has no payable balance.`)
          : `Invoice "${invNo}" not found for account ${parentDetail?.ac_code || ""}.`;
        setError(errMsg);
        setForm((current) => {
          const rows = ((current.children[parentDetailId] || []) as TransactionChildRow[]).map((row) =>
            row.id === childId
              ? {
                  ...row,
                  inv_amt: null,
                  c_bal_amt_org: null,
                  ref_no: "",
                }
              : row,
          );
          return { ...current, children: { ...current.children, [parentDetailId]: rows } };
        });
        return;
      }
      setError("");
      setForm((current) => {
        const parentLine = current.detail.find((d) => d.id === parentDetailId);
        const lineTotal = Number(parentLine?.amount || 0);
        const currentChildren = (current.children[parentDetailId] || []) as TransactionChildRow[];
        const allocatedByOthers = currentChildren
          .filter((r) => r.id !== childId)
          .reduce((sum, r) => sum + (Number(r.amount) || 0), 0);
        const remainingOnLine = Math.max(0, lineTotal - allocatedByOthers);

        const rows = currentChildren.map((row) => {
          if (row.id !== childId) return row;
          const currentAmt = Number(row.amount || 0);
          const autoAmt = currentAmt > 0 ? currentAmt : (remainingOnLine > 0 ? Math.min(balance.outstanding_amount, remainingOnLine) : balance.outstanding_amount);
          return {
            ...row,
            inv_no: balance.inv_no || row.inv_no,
            ref_no: balance.doc_no || (balance as any).ref_no || row.ref_no || "",
            inv_amt: balance.original_amount,
            c_bal_amt_org: balance.outstanding_amount,
            amount: autoAmt,
          };
        });
        return { ...current, children: { ...current.children, [parentDetailId]: rows } };
      });
    });
  };

  const hasInvoiceExceedError = form.detail.some((detail) => {
    if (detail.child_table !== "invoice") return false;
    const childRows = (form.children[detail.id] || []) as TransactionChildRow[];
    if (childRows.length === 0) return false;

    // Check individual row ceilings: if any row exceeds its invoice ceiling, flag error
    const anyRowExceeds = childRows.some((r) => {
      const allocated = Number(r.amount || 0);
      if (allocated <= 0) return false;
      const outstanding = Number(r.c_bal_amt_org != null ? r.c_bal_amt_org : r.inv_amt || 0);
      const ceiling = editMode ? Math.max(outstanding, allocated) : outstanding;
      return allocated > ceiling + 0.001;
    });
    if (anyRowExceeds) return true;

    // Check total line ceiling vs detail amount
    const effectiveCeiling = childRows.reduce((sum, r) => {
      const outstanding = Number(r.c_bal_amt_org) || 0;
      const allocated = Number(r.amount) || 0;
      return sum + Math.max(outstanding, allocated);
    }, 0);

    return Number(detail.amount || 0) > effectiveCeiling + 0.001;
  });

  return (
    <form
      data-header-expanded={showHeaderDetails}
      className={`payment-workbench commercial-editor grid h-screen ${isCancelled ? "grid-rows-[auto_auto_minmax(0,1fr)] is-cancelled" : "grid-rows-[auto_minmax(0,1fr)]"}`}
      onSubmit={submit}
      onKeyDown={(e) => {
        if (e.key === "Enter" && (e.target as HTMLElement)?.tagName !== "TEXTAREA") {
          const targetType = (e.target as HTMLElement)?.getAttribute("type");
          if (targetType !== "submit" && (e.target as HTMLElement)?.tagName !== "BUTTON") {
            e.preventDefault();
          }
        }
      }}
    >
      <CardHeader className="commercial-command-header border-b bg-slate-100 px-4 py-1.5 text-foreground shadow-2xs">
        <div className="flex min-h-10 items-center justify-between gap-3">
          <FinanceDocumentIdentity
            title={DOCUMENT_META[docType]?.title || "Payment Voucher"}
            documentNo={form.doc_no}
            documentDate={form.doc_date}
            total={formatAmount(total + totalTax)}
            divCode={form.div_code}
            divName={form.div_name}
            onBack={onClose}
          headerExpanded={showHeaderDetails}
            onToggleHeader={() => setShowHeaderDetails(value => !value)}
          />
          <div className="flex items-center gap-2">
            {form.canceled === "Y" && <Badge variant="outline" className="border-primary-foreground/40 text-primary-foreground">Cancelled</Badge>}
            {form.doc_no && form.doc_no !== "0" && (
              <>
                <Button type="button" variant="secondary" onClick={() => void handleOpenReport(form.doc_type, form.doc_no || "")}>
                  <Printer size={15} /> Print
                </Button>
                <Button type="button" variant="secondary" title="Export to Excel" onClick={() => void downloadDocumentReportExcel(form.doc_type, form.doc_no || "")}>
                  <Download size={15} /> Excel
                </Button>
                {form.canceled !== "Y" && (
                  <Button type="button" variant="secondary" onClick={() => setCancelConfirmOpen(true)} disabled={saving}>
                    <Ban size={15} /> Cancel
                  </Button>
                )}
              </>
            )}
            <Button type="button" variant="secondary" onClick={() => setAttachmentOpen(true)}>
              <Paperclip size={15} /> Files
            </Button>
            <Button disabled={disabled || loading || form.detail.length === 0 || hasInvoiceExceedError} type="submit"><Save size={15} /> {saving ? "Saving..." : "Save"}</Button>
            <Button
              disabled={saving}
              aria-label="Close"
              type="button"
              variant="secondary"
              className="payment-header-close-btn !bg-[#00378C] !text-white !border-[#002d72] hover:!bg-[#002d72]"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                onClose();
              }}
            >
              Close
            </Button>
          </div>
        </div>
      <FinanceGstPanel editor={gst} disabled={saving || form.canceled === "Y"} />
      </CardHeader>
      {isCancelled && (
        <div className="cancelled-document-banner" role="status">
          <div>
            <span className="cancelled-document-kicker">Cancelled Document</span>
            <strong>{form.doc_no || DOCUMENT_META[docType].title}</strong>
          </div>
          <p>This document is cancelled and opened in read-only mode. You can still print, export, and view attachments.</p>
        </div>
      )}

      <CardContent className="commercial-editor-body min-h-0 overflow-auto p-1.5">
        {loading ? (
          <div className="grid min-h-[420px] place-items-center text-sm text-muted-foreground">Loading document...</div>
        ) : (
          <div className="commercial-editor-sections grid gap-2">
            <AutoDismissAlert notice={error ? { type: "error", message: error } : null} onClose={() => setError("")} />

            {/* Smart Collapsible Payment Header */}
            {!showHeaderDetails ? (
              <div className="flex items-center justify-between px-3.5 py-1.5 bg-blue-50/70 border border-blue-200 rounded-lg text-xs shadow-xs">
                <div className="flex items-center gap-4 text-slate-700 flex-wrap min-w-0">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="font-semibold text-[#00378C]">Doc Date:</span>
                    <span className="font-medium">{formatDate(form.doc_date)}</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="font-semibold text-[#00378C]">Division:</span>
                    <span className="font-medium">{form.div_code}{form.div_name ? ` - ${form.div_name}` : ""}</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5 truncate">
                    <span className="font-semibold text-[#00378C]">Account:</span>
                    <span className="font-medium truncate">{form.ac_name ? `${form.ac_code} - ${form.ac_name}` : form.ac_code || "Not selected"}</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="font-semibold text-[#00378C]">Currency:</span>
                    <span className="font-medium">{form.curr_code || "-"} ({Number(form.ex_rate || 1).toFixed(4)})</span>
                  </span>
                  {form.cheque_no && (
                    <span className="inline-flex items-center gap-1.5">
                      <span className="font-semibold text-[#00378C]">Cheque:</span>
                      <span className="font-medium">{form.cheque_no}</span>
                    </span>
                  )}
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-6 text-xs font-semibold text-[#00378C] border-[#00378C] hover:bg-blue-100/60 ml-2 shrink-0 cursor-pointer"
                  onClick={() => setShowHeaderDetails(true)}
                >
                  Show Header Fields <ChevronDown size={13} className="ml-1" />
                </Button>
              </div>
            ) : (
              <div className="flex flex-col gap-2">
                <div className="grid grid-cols-2 gap-2 max-xl:grid-cols-1">
                  {/* Section 1: Document & Payment Instrument Details */}
                  <div className="finance-payment-header-block">
                    <div className="finance-section-title">
                      <span className="finance-section-icon"><FileText size={11} /></span>
                      <span>Document & Payment Instrument</span>
                    </div>
                    <div className="finance-payment-header-fields">

                      <Field label="Doc Date" required><BiscDatePicker {...fyDateProps(fyRange)}  disabled={disabled || companyInfo?.doc_date_editable === 'N'} value={dateInput(form.doc_date)} onChange={(val) => updateField("doc_date", val)} /></Field>

                      {(docType === "BP" || docType === "BR") && (
                        <>
                          <Field
                            label="Cheque No"
                            required
                            error={form.cheque_no && form.cheque_no.length > 20 ? `Max 20 (${form.cheque_no.length})` : undefined}
                          >
                            <Input
                              disabled={disabled}
                              required
                              maxLength={20}
                              value={form.cheque_no || ""}
                              className={form.cheque_no && form.cheque_no.length > 20 ? "!border-rose-500 !ring-rose-400" : ""}
                              onChange={(event) => updateField("cheque_no", event.target.value)}
                            />
                          </Field>
                          <Field label="Cheque Date" required><BiscDatePicker disabled={disabled} value={dateInput(form.cheque_date)} onChange={(val) => updateField("cheque_date", val)} /></Field>
                        </>
                      )}
                      {docType === "BR" && (
                        <Field
                          label="Cheque Bank"
                          error={form.cheque_bank && form.cheque_bank.length > 50 ? `Max 50 (${form.cheque_bank.length})` : undefined}
                        >
                          <Input
                            disabled={disabled}
                            maxLength={50}
                            value={form.cheque_bank || ""}
                            className={form.cheque_bank && form.cheque_bank.length > 50 ? "!border-rose-500 !ring-rose-400" : ""}
                            onChange={(event) => updateField("cheque_bank", event.target.value)}
                          />
                        </Field>
                      )}
                      {docType === "BP" && (
                        <Field
                          label="Account Payee"
                          error={form.ac_payee && form.ac_payee.length > 70 ? `Exceeded limit (${form.ac_payee.length}/70)` : undefined}
                        >
                          <Input
                            disabled={disabled}
                            value={form.ac_payee || ""}
                            maxLength={70}
                            className={form.ac_payee && form.ac_payee.length > 70 ? "!border-rose-500 !ring-rose-400" : ""}
                            onChange={(event) => updateField("ac_payee", event.target.value)}
                            placeholder="Account Payee"
                          />
                        </Field>
                      )}
                      <Field
                        label="Ref No"
                        error={form.ref_no && form.ref_no.length > 30 ? `Max 30 (${form.ref_no.length})` : undefined}
                      >
                        <Input
                          disabled={disabled}
                          maxLength={30}
                          value={form.ref_no || ""}
                          className={form.ref_no && form.ref_no.length > 30 ? "!border-rose-500 !ring-rose-400" : ""}
                          onChange={(event) => updateField("ref_no", event.target.value)}
                        />
                      </Field>
                      <Field label="Ref Date"><BiscDatePicker max={dateInput(form.doc_date)} disabled={disabled} value={dateInput(form.ref_date)} onChange={(val) => updateField("ref_date", val)} /></Field>
                    </div>
                  </div>

                  {/* Section 2: Account & Currency Details */}
                  <div className="finance-payment-header-block">
                    <div className="finance-section-title">
                      <span className="finance-section-icon"><Building2 size={11} /></span>
                      <span>Account & Transaction Details</span>
                    </div>
                    <div className="finance-payment-header-fields">
                      <div className="col-span-2 max-md:col-span-1">
                        <LookupField
                          label="Account"
                          value={form.ac_code}
                          required
                          enforceRequired
                          displayValue={form.ac_name ? `${form.ac_code} - ${form.ac_name}` : form.ac_code}
                          columns={[{ field: "ac_code", header: "Code" }, { field: "ac_name", header: "Name" }]}
                          valueField="ac_code"
                          displayFields={["ac_code", "ac_name", 'curr_code']}
                          loadOptions={() => getDocAccounts(form.doc_type, "H", form.div_code)}
                          disabled={disabled || !form.div_code}
                          onQuickAdd={() => {
                            const isBankDoc = form.doc_type === "BP" || form.doc_type === "BR" || form.doc_type === "PJV";
                            const isCashDoc = form.doc_type === "CP" || form.doc_type === "CR";
                            setQuickAddModal({
                              open: true,
                              accountType: isBankDoc ? "bank" : isCashDoc ? "cash" : "general",
                              targetDetailId: null,
                            });
                          }}
                          quickAddTooltip="Quick Add Account"
                          onChange={async (value, row) => {
                            const expTypeCode = text(getLookupValue(row || {}, "exp_type_code"));
                            if (expTypeCode) {
                              setError("A/c codes which have link with Exp. Type are not allowed in header!");
                              return;
                            }
                            const selectedCurrency = text(getLookupValue(row || {}, "curr_code"));
                            const selectedCurrName = text(getLookupValue(row || {}, "curr_name"));
                            const selectedExRate = Number(getLookupValue(row || {}, "ex_rate") || row?.ex_rate || 0);
                            let resolvedExRate = selectedExRate;

                            if (!resolvedExRate && selectedCurrency) {
                              try {
                                const currencyRows = await getDynamicFinanceLookup({
                                  parameter: "Account_Currency_CODE_Search",
                                  code1: user?.company_code || "",
                                });
                                const match = currencyRows.find(
                                  (currencyRow) =>
                                    String(getLookupValue(currencyRow, "curr_code") || "").toUpperCase() ===
                                    selectedCurrency.toUpperCase(),
                                );
                                resolvedExRate = Number(getLookupValue(match || {}, "ex_rate") || match?.ex_rate || 0);
                              } catch {
                                resolvedExRate = 0;
                              }
                            }

                            setForm((current) => ({
                              ...current,
                              ac_code: value,
                              ac_name: text(getLookupValue(row || {}, "ac_name")),
                              curr_code: selectedCurrency,
                              curr_name: selectedCurrName,
                              ex_rate: resolvedExRate || current.ex_rate || 1,
                            }));

                            if (docType !== "CR" && value) {
                              const cheque: Record<string, unknown> = await getCheque(value).catch(() => ({}));
                              setForm((current) => ({
                                ...current,
                                cheque_no: text(cheque.cheque_no ?? cheque.CHEQUE_NO ?? current.cheque_no),
                              }));
                            }
                          }}
                        />
                      </div>
                      <LookupField
                        label="Currency"
                        required
                        enforceRequired
                        value={form.curr_code}
                        displayValue={form.curr_name ? `${form.curr_code} - ${form.curr_name}` : form.curr_code}
                        columns={[{ field: "curr_code", header: "Code" }, { field: "curr_name", header: "Name" }]}
                        valueField="curr_code"
                        displayFields={["curr_code", "curr_name"]}
                        loadOptions={() => getDynamicLookup({
                          parameter: "Account_Currency_CODE_Search",
                          code1: user?.company_code,
                          loginid: user?.loginid || user?.username || "ADMIN"
                        })}
                        disabled={disabled}
                        onChange={(value, row) => {
                          const newRate = Number(getLookupValue(row || {}, "ex_rate") || row?.ex_rate || form.ex_rate || 1);
                          const currName = text(getLookupValue(row || {}, "curr_name"));
                          setForm((current) => ({
                            ...current,
                            curr_code: value,
                            curr_name: currName,
                            ex_rate: newRate,
                            detail: current.detail.map((d) =>
                              !d.curr_code || d.curr_code === current.curr_code
                                ? { ...d, curr_code: value, curr_name: currName, ex_rate: newRate }
                                : d
                            ),
                          }));
                        }}
                      />
                      <Field label="Exchange Rate" required>
                        <ExchangeRateInput
                          disabled={disabled}
                          required
                          value={form.ex_rate}
                          onChange={(rate) => updateField("ex_rate", rate)}
                        />
                      </Field>
                      <div className="col-span-2 max-md:col-span-1">
                        <Field
                          label="Remarks"
                          error={form.remarks && form.remarks.length > 250 ? `Max 250 (${form.remarks.length})` : undefined}
                        >
                          <Input
                            disabled={disabled}
                            value={form.remarks || ""}
                            maxLength={250}
                            placeholder="Remarks"
                            className={form.remarks && form.remarks.length > 250 ? "!border-rose-500 !ring-rose-400" : ""}
                            onChange={(event) => updateField("remarks", event.target.value)}
                          />
                        </Field>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            <div className="commercial-lines-card rounded-md border bg-card">
              <div className="finance-line-actions">
                <div className="finance-line-actions-left">
                  <span className="finance-line-actions-icon"><List size={14} /></span>
                  <span className="finance-line-actions-title">Accounting Lines</span>
                  <span className="finance-line-actions-badge">
                    {lineSearch.trim()
                      ? `${filteredDetail.length} of ${form.detail.length} lines`
                      : `${form.detail.length} ${form.detail.length === 1 ? "line" : "lines"}`}
                  </span>
                  {lineSearch.trim() && (
                    <span className="inline-flex items-center rounded-full bg-amber-50 border border-amber-200 px-2 py-0.5 text-[10px] font-semibold text-amber-700">
                      Filtered ({filteredDetail.length})
                    </span>
                  )}
                  {form.detail.length > 0 && (
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 border border-slate-300 px-2.5 py-0.5 text-[11px] font-bold text-slate-700 shadow-2xs">
                      <span className="text-emerald-700">Dr: {formatAmount(totalDr)}</span>
                      <span className="text-slate-300">|</span>
                      <span className="text-[#00378c]">Cr: {formatAmount(totalCr)}</span>
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <ColumnModeToggle showAllColumns={showAllColumns} onChange={setShowAllColumns} />

                  <div className="bisc-table-search">
                    <Search size={13} className="bisc-table-search-icon" />
                    <input
                      className="bisc-search-input"
                      type="text"
                      value={lineSearch}
                      onChange={(e) => setLineSearch(e.target.value)}
                      placeholder="Search lines..."
                    />
                    {lineSearch && (
                      <button type="button" onClick={() => setLineSearch("")} className="bisc-table-search-clear" title="Clear">
                        <X size={11} />
                      </button>
                    )}
                  </div>
                  <Button disabled={disabled || !form.div_code || !form.curr_code} size="sm" type="button" onClick={addDetailRow} className="commercial-add-line-btn" title="Add detail line (Alt + A)">
                    <Plus size={14} /> Add Line
                  </Button>
                </div>
              </div>
              <div className="commercial-lines-scroll max-h-[56vh] min-h-[260px] overflow-auto">
                <table className={`finance-lines-table finance-detail-table w-full text-xs ${showAllColumns ? "min-w-[1980px]" : "min-w-full"}`}>
                  <thead className="sticky top-0 bg-slate-100 text-[11px] font-bold text-slate-700 uppercase tracking-wider shadow-xs z-10 border-b-2 border-slate-400">
                    <tr>
                      <th className="finance-sticky-col finance-col-no px-2 py-2 text-left">No</th>
                      <th className="finance-sticky-col finance-col-account px-2 py-2 text-left">Account</th>
                      <th className="px-1 py-2 text-center w-[92px] min-w-[92px] max-w-[92px]">Allocations</th>
                      <th className="px-2 py-2 text-left">Description</th>
                      {showAllColumns && <th className="px-2 py-2 text-left">Currency</th>}
                      <th className="finance-amount-cell px-2 py-2 text-right">Amount</th>
                      <th className="px-2 py-2 text-center w-24">Cr/Dr</th>
                      {showAllColumns && <th className="px-2 py-2 text-left">Tax Code</th>}
                      {showAllColumns && <th className="px-2 py-2 text-left">Tax Type</th>}
                      <th className="finance-th-tax px-2 py-2 text-right text-amber-800 bg-amber-50/70 border-b-2 border-amber-300">Tax %</th>
                      <th className="finance-th-tax finance-amount-cell px-2 py-2 text-right text-amber-800 bg-amber-100/70 border-b-2 border-amber-400 font-bold">Tax Amt</th>
                      {/* {showAllColumns && <th className="px-2 py-2 text-left">Job No</th>} */}
                      {showAllColumns && <th className="px-2 py-2 text-left">Ex Rate</th>}
                      {showAllColumns && <th className="finance-th-base-amt finance-amount-cell px-2 py-2 text-right">Base Amount</th>}
                      <th className="finance-sticky-col-right px-1 py-2 text-center w-[76px] min-w-[76px] max-w-[76px]">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {form.detail.length === 0 ? ( 
                      <tr><td className="px-3 py-8 text-center text-muted-foreground" colSpan={showAllColumns ? 15 : 9}>No detail lines yet — click "Add Line" to get started</td></tr>
                    ) : filteredDetail.length === 0 ? (
                      <tr><td className="px-3 py-8 text-center text-muted-foreground" colSpan={showAllColumns ? 15 : 9}>No lines match "<strong>{lineSearch}</strong>"</td></tr>
                    ) : filteredDetail.map((detail, index) => {
                      const childRows = (form.children[detail.id] || []) as TransactionChildRow[];
                      const allocatedTotal = childRows.reduce((sum, r) => sum + (Number(r.amount) || 0), 0);
                      const lineAmt = Number(detail.amount) || 0;
                      const hasChildren = childRows.length > 0;
                      const isAllocMatched = hasChildren && Math.abs(lineAmt - allocatedTotal) < 0.001;
                      const isPartial = hasChildren && !isAllocMatched;
                      const isExpanded = Boolean(expandedRowIds[detail.id]);

                      return (
                        <Fragment key={detail.id}>
                          <tr className={`${selectedDetail?.id === detail.id ? "bg-blue-50/70 border-l-4 border-l-[#00378C]" : invalidLineIds.has(detail.id) ? "bg-rose-50/40 border-l-4 border-l-rose-500" : "odd:bg-muted/10"} border-t border-slate-200 transition-colors hover:bg-blue-50/40`}>
                          <td className="finance-sticky-col finance-col-no px-2 py-1 text-xs">{detail.serial_no}</td>
                          <td className="finance-sticky-col finance-col-account finance-account-cell w-[260px] max-w-[260px] px-2 py-1">
                            <div className={`w-full max-w-[460px] truncate ${invalidLineIds.has(detail.id) && !detail.ac_code?.trim() ? "ring-2 ring-rose-400 rounded-md" : ""}`}>
                              <LookupField
                                label="Detail Account"
                                required
                                enforceRequired
                                compact
                                placeholder="A/c code"
                                value={detail.ac_code}
                                displayValue={detail.ac_name ? `${detail.ac_code} - ${detail.ac_name}` : detail.ac_code}
                                columns={[{ field: "ac_code", header: "Code" }, { field: "ac_name", header: "Name" }]}
                                valueField="ac_code"
                                displayFields={["ac_code", "ac_name", "curr_code", "exp_type_code"]}
                                loadOptions={() => getDocAccounts(form.doc_type, "D", form.div_code)}
                                disabled={disabled}
                                onQuickAdd={() => {
                                  const isPayment = form.doc_type === "BP" || form.doc_type === "CP";
                                  const isReceipt = form.doc_type === "BR" || form.doc_type === "CR";
                                  setQuickAddModal({
                                    open: true,
                                    accountType: isPayment ? "supplier" : isReceipt ? "customer" : "general",
                                    targetDetailId: detail.id,
                                  });
                                }}
                                quickAddTooltip="Quick Add Account"
                                onChange={(value, row) => {
                                  void selectDetailAccount(detail, value, row);
                                  if (value) {
                                    void getAccountLiveBalance(value, form.div_code)
                                      .then((b) => {
                                        if (b) setAccountBalances((p) => ({ ...p, [value]: { formatted: b.formatted, sign: b.sign } }));
                                      })
                                      .catch(() => {});
                                  }
                                }}
                              />
                            
                              {detail.ac_code && accountBalances[detail.ac_code] && (
                                <span className="text-[9.5px] font-mono font-semibold text-slate-500 mt-0.5 block truncate">
                                  Bal: {accountBalances[detail.ac_code].formatted} {accountBalances[detail.ac_code].sign}
                                </span>
                              )}</div>
                          </td>
                          <td className="w-[92px] min-w-[92px] max-w-[92px] px-1 py-1 text-center whitespace-nowrap">
                            {detail.ac_code ? (
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedDetailId(detail.id);
                                  toggleRowExpanded(detail.id);
                                }}
                                className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[10px] font-semibold transition-all cursor-pointer shadow-2xs border ${
                                  isExpanded
                                    ? "bg-[#00378C] text-white border-[#00378C]"
                                    : isAllocMatched
                                      ? "bg-emerald-50 text-emerald-700 border-emerald-300 hover:bg-emerald-100"
                                      : isPartial
                                        ? "bg-amber-50 text-amber-800 border-amber-300 hover:bg-amber-100"
                                        : hasChildren
                                          ? "bg-blue-50 text-[#00378C] border-blue-200 hover:bg-blue-100"
                                          : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100 hover:text-slate-900"
                                }`}
                                title={
                                  isExpanded
                                    ? "Collapse allocation"
                                    : isAllocMatched
                                      ? "Allocations 100% matched"
                                      : isPartial
                                        ? `Diff: ${formatAmount(Math.abs(lineAmt - allocatedTotal))}`
                                        : "Open allocations"
                                }
                              >
                                {isExpanded ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
                                <span>
                                  {detail.child_table === "invoice"
                                    ? `Inv (${childRows.length})`
                                    : detail.child_table === "job"
                                      ? `Job (${childRows.length})`
                                      : detail.child_table === "expense"
                                        ? `Exp (${childRows.length})`
                                        : hasChildren
                                          ? `Alloc (${childRows.length})`
                                          : "+ Alloc"}
                                </span>
                                {isAllocMatched && <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />}
                                {isPartial && <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />}
                              </button>
                            ) : (
                              <span className="text-xs text-muted-foreground">-</span>
                            )}
                          </td>
                          <td className="w-[200px] max-w-[240px] px-1 py-1">
                            <textarea
                              disabled={disabled}
                              className="commercial-line-description"
                              title={detail.remarks || ""}
                              rows={1}
                              value={detail.remarks || ""}
                              onChange={(event) => updateDetail(detail.id, { remarks: event.target.value })}
                              placeholder="Line remarks"
                            />
                          </td>

                          {showAllColumns && (
                            <td className="w-[180px] max-w-[210px] px-1 py-1">
                              <LookupField
                                label="Currency"
                                compact
                                placeholder="Currency"
                                value={detail.curr_code || form.curr_code}
                                displayValue={detail.curr_name ? `${detail.curr_code} - ${detail.curr_name}` : detail.curr_code || form.curr_code}
                                columns={[{ field: "curr_code", header: "Code" }, { field: "curr_name", header: "Name" }]}
                                valueField="curr_code"
                                displayFields={["curr_code", "curr_name"]}
                                loadOptions={() => getDynamicLookup({
                                  parameter: "Account_Currency_CODE_Search",
                                  code1: user?.company_code,
                                  loginid: user?.loginid || user?.username || "ADMIN"
                                })}
                                disabled={disabled}
                                onChange={(value, row) => updateDetail(detail.id, { curr_code: value, curr_name: text(getLookupValue(row || {}, "curr_name")), ex_rate: Number(row?.ex_rate ?? form.ex_rate ?? 1) })}
                              />
                            </td>
                          )}

                          <td className="finance-amount-cell w-24 px-1 py-1">
                            <div className="flex flex-col gap-1">
                              <Input
                                disabled={disabled}
                                type="number"
                                className={`commercial-number-input commercial-amount-input finance-money-input font-bold !text-slate-900 !bg-white border-slate-300 focus:!border-[#00378C] focus:!ring-1 focus:!ring-[#00378C]/20 !text-xs md:!text-[13px] text-right shadow-xs w-24 ${invalidLineIds.has(detail.id) && (!detail.amount || Number(detail.amount) <= 0) ? "!border-rose-500 !ring-1 !ring-rose-400 bg-rose-50/30" : ""}`}
                                step="0.001"
                                value={Number(detail.amount || 0)}
                                onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); e.stopPropagation(); if (index === filteredDetail.length - 1) { addDetailRow(); } } }}
                                onChange={(event) => {
                                  const newAmount = Number(event.target.value || 0);
                                  if (detail.child_table === "invoice" && childRows.length > 0) {
                                    updateDetailAmount(detail.id, newAmount);
                                  } else {
                                    updateDetail(detail.id, { amount: newAmount });
                                  }
                                }}
                              />
                              {(() => {
                                if (detail.child_table !== "invoice" || childRows.length === 0) return null;
                                const effectiveCeiling = childRows.reduce((sum, r) => {
                                  const outstanding = Number(r.c_bal_amt_org) || 0;
                                  const allocated = Number(r.amount) || 0;
                                  return sum + Math.max(outstanding, allocated);
                                }, 0);

                                return Number(detail.amount || 0) > effectiveCeiling + 0.001 ? (
                                  <span className="text-[10px] text-red-500 font-medium">
                                    Exceeds outst. ({formatAmount(effectiveCeiling)})
                                  </span>
                                ) : null;
                              })()}
                            </div>
                          </td>

                          <td className="w-24 px-1 py-1 text-center">
                            <div className="inline-flex items-center rounded-md border border-slate-200 bg-slate-100/90 p-0.5 shadow-2xs">
                              <button
                                type="button"
                                disabled={disabled}
                                onClick={() => updateDetail(detail.id, { sign_ind: 1 })}
                                className={`px-2.5 py-1 text-[11px] font-extrabold rounded transition-all cursor-pointer ${
                                  Number(detail.sign_ind) === 1
                                    ? "bg-emerald-600 text-white shadow-xs"
                                    : "text-slate-500 hover:text-slate-900 hover:bg-white/60"
                                }`}
                                title="Debit (Dr)"
                              >
                                Dr
                              </button>
                              <button
                                type="button"
                                disabled={disabled}
                                onClick={() => updateDetail(detail.id, { sign_ind: -1 })}
                                className={`px-2.5 py-1 text-[11px] font-extrabold rounded transition-all cursor-pointer ${
                                  Number(detail.sign_ind) === -1
                                    ? "bg-[#00378C] text-white shadow-xs"
                                    : "text-slate-500 hover:text-slate-900 hover:bg-white/60"
                                }`}
                                title="Credit (Cr)"
                              >
                                Cr
                              </button>
                            </div>
                          </td>

                          {showAllColumns && (
                            <td className="w-24 max-w-[90px] px-1 py-1">
                              <LookupField
                                label="Tax Code"
                                compact
                                placeholder="Tax code"
                                value={detail.tx_compntcat_code_1 || "N/A"}
                                displayValue={detail.tx_compntcat_code_1 || "N/A"}
                                columns={[
                                  { field: "tx_compntcat_code", header: "Code" },
                                  { field: "tx_compntcat_name", header: "Name" },
                                ]}
                                valueField="tx_compntcat_code"
                                displayFields={["tx_compntcat_code", "tx_compntcat_name"]}
                                loadOptions={loadTaxOptions}
                                disabled={disabled}
                                onChange={(value, row) => {
                                  const r = (row || {}) as Record<string, unknown>;
                                  const rowRate = Number(
                                    getLookupValue(r, "tx_percnt") ??
                                    getLookupValue(r, "tx_compnt_perc_1") ??
                                    getLookupValue(r, "perc") ??
                                    getLookupValue(r, "tax_percnt") ??
                                    getLookupValue(r, "tax_rate") ??
                                    getLookupValue(r, "rate") ??
                                    0
                                  );
                                  const rowName = String(getLookupValue(r, "tx_compntcat_name") || "").toUpperCase();
                                  const valStr = String(value || "").trim();
                                  const isZero = rowName.includes("ZERO") || valStr.startsWith("20") || valStr.startsWith("21");
                                  const isExempt = rowName.includes("EXEMPT") || valStr.startsWith("30") || valStr.startsWith("31");
                                  const isStd = rowName.includes("STD") || rowName.includes("STANDARD") || valStr.startsWith("10") || valStr.startsWith("11");

                                  let determinedTaxType: "S" | "Z" | "E" | "N" = "N";
                                  let perc = 0;

                                  if (isZero) {
                                    determinedTaxType = "Z";
                                    perc = 0;
                                  } else if (isExempt) {
                                    determinedTaxType = "E";
                                    perc = 0;
                                  } else if (rowRate > 0) {
                                    determinedTaxType = (taxTypeMap[value] as any) || "S";
                                    perc = rowRate;
                                  } else if (valStr && valStr !== "N/A") {
                                    const mappedRate = getTaxPercForCode(value);
                                    const mappedType = taxTypeMap[value] || (mappedRate > 0 ? "S" : "N");
                                    determinedTaxType = (mappedType as any) || (mappedRate > 0 ? "S" : "N");
                                    perc = mappedRate;
                                  }

                                  const lineAmt = Number(detail.amount) || 0;
                                  const taxAmt = determinedTaxType === "S" ? Number(((lineAmt * perc) / 100).toFixed(4)) : 0;

                                  if (valStr && perc > 0) {
                                    setTaxRateMap((prev) => ({ ...prev, [valStr]: perc }));
                                  }

                                  const lineCatCode = valStr ? valStr.slice(0, 2) : "";
                                  const lineExRate = Number(detail.ex_rate || form.ex_rate || 1);
                                  const lcurTax = Number((taxAmt * lineExRate).toFixed(4));
                                  updateDetail(detail.id, {
                                    tx_compntcat_code_1: value,
                                    tx_cat_code: lineCatCode,
                                    tx_compnt_1_expmt: determinedTaxType,
                                    tx_compnt_perc_1: perc,
                                    tx_compnt_amt_1: taxAmt,
                                    tx_compnt_lcuramt_1: lcurTax,
                                  });
                                }}
                              />
                            </td>
                          )}

                          {showAllColumns && (
                            <td className="w-24 max-w-[95px] px-1 py-1">
                              <Select
                                disabled={disabled}
                                value={detail.tx_compnt_1_expmt || "N"}
                                onChange={(event) => {
                                  const taxType = event.target.value;
                                  const lineAmt = Number(detail.amount) || 0;
                                  const taxPerc = taxType === "S"
                                    ? (detail.tx_compnt_perc_1 && detail.tx_compnt_perc_1 > 0
                                        ? detail.tx_compnt_perc_1
                                        : getTaxPercForCode(detail.tx_compntcat_code_1 || ""))
                                    : 0;
                                  const taxAmt = taxType === "S" ? Number(((lineAmt * taxPerc) / 100).toFixed(4)) : 0;
                                  updateDetail(detail.id, {
                                    tx_compnt_1_expmt: taxType,
                                    tx_compnt_perc_1: taxPerc,
                                    tx_compnt_amt_1: taxAmt,
                                  });
                                }}
                              >
                                <option value="N">{taxLabels.N}</option>
                                <option value="S">{taxLabels.S}</option>
                                <option value="Z">{taxLabels.Z}</option>
                                <option value="E">{taxLabels.E}</option>
                              </Select>
                            </td>
                          )}

                          <td className="w-16 min-w-[62px] px-1 py-1">
                            <Input
                              className="commercial-number-input commercial-tax-perc-input finance-money-input text-right font-semibold !bg-amber-50/50 !text-amber-800 !border-amber-200"
                              disabled={disabled}
                              type="number"
                              step="0.001"
                              value={detail.tx_compnt_perc_1 ?? 0}
                              onChange={(event) => {
                                const perc = Number(event.target.value || 0);
                                const lineAmt = Number(detail.amount) || 0;
                                const taxAmt = Number(((lineAmt * perc) / 100).toFixed(4));
                                updateDetail(detail.id, {
                                  tx_compnt_perc_1: perc,
                                  tx_compnt_amt_1: taxAmt,
                                  tx_compnt_1_expmt: perc > 0 ? "S" : "N",
                                });
                              }}
                            />
                          </td>
                          <td className="finance-amount-cell w-24 min-w-[80px] px-1 py-1">
                            <Input
                              className="commercial-number-input commercial-tax-amt-input finance-money-input font-bold !text-amber-900 !bg-amber-50/80 !border-amber-300 focus:!border-amber-500 focus:!ring-1 focus:!ring-amber-400/40 !text-xs md:!text-[13px] text-right shadow-xs"
                              disabled={disabled}
                              type="number"
                              step="0.001"
                              value={detail.tx_compnt_amt_1 ?? 0}
                              onChange={(event) => {
                                const newTaxAmt = Number(event.target.value || 0);
                                const lineAmt = Number(detail.amount) || 0;
                                const effectivePerc = lineAmt > 0 ? Number(((newTaxAmt / lineAmt) * 100).toFixed(2)) : detail.tx_compnt_perc_1;
                                updateDetail(detail.id, {
                                  tx_compnt_amt_1: newTaxAmt,
                                  tx_compnt_perc_1: effectivePerc,
                                  tx_compnt_1_expmt: newTaxAmt > 0 ? "S" : "N",
                                });
                              }}
                            />
                          </td>

                          {/* {showAllColumns && (
                            <td className="w-20 max-w-[80px] px-1 py-1">
                              <Input disabled={disabled} value={detail.job_no || ""} onChange={(event) => updateDetail(detail.id, { job_no: event.target.value })} />
                            </td>
                          )} */}

                          {showAllColumns && (
                            <td className="w-20 max-w-[85px] px-1 py-1">
                              <ExchangeRateInput
                                disabled={disabled}
                                className="commercial-number-input finance-money-input h-7 text-xs"
                                value={detail.ex_rate}
                                onChange={(rate) => updateDetail(detail.id, { ex_rate: rate })}
                              />
                            </td>
                          )}

                          {showAllColumns && (
                            <td className="finance-amount-cell w-24 px-1 py-1">
                              <Input className="commercial-number-input commercial-base-amount-input finance-money-input font-bold !text-[#00378c] !bg-blue-50/60 !border-blue-200 text-right" disabled value={formatAmount(Math.abs(Number(detail.amount || 0) * Number(detail.ex_rate || form.ex_rate || 1)))} />
                            </td>
                          )}

                          <td className="finance-sticky-col-right px-1 py-1 text-center w-[76px] min-w-[76px] max-w-[76px]">
                            <button
                              type="button"
                              disabled={disabled}
                              title="Delete row"
                              className="inline-flex items-center justify-center h-7 w-7 rounded-md border border-slate-200 bg-white text-slate-400 hover:text-rose-600 hover:border-rose-200 hover:bg-rose-50 transition-colors cursor-pointer"
                              onClick={() => removeDetailRow(detail.id)}
                            >
                              <Trash2 size={13} />
                            </button>
                          </td>
                        </tr>

                        {expandedRowIds[detail.id] && (
                          <tr key={`${detail.id}_alloc`} className="finance-allocation-row">
                            <td colSpan={showAllColumns ? 15 : 9} className="finance-allocation-cell">
                              <div className="finance-allocation-branch">
                                <SmartInlineAllocationTable
                                  detail={detail}
                                  rows={(form.children[detail.id] || []) as TransactionChildRow[]}
                                  loading={childLoading && selectedDetailId === detail.id}
                                  disabled={disabled}
                                  formatAmount={formatAmount}
                                  onChange={(childId, patch) => updateChildRow(childId, patch, detail.id)}
                                  onRemove={(childId) => removeChildRow(childId, detail.id)}
                                  onAdd={() => addChildRow(detail)}
                                  onSetChildTable={(table) => {
                                    updateDetail(detail.id, { child_table: table });
                                    if (table === 'job') {
                                      setForm((current) => {
                                        const currentRows = current.children[detail.id] || [];
                                        if (currentRows.length === 0) {
                                          const newRow = emptyChildRow(
                                            { ...detail, child_table: 'job' },
                                            current,
                                            docType,
                                            user?.company_code || '',
                                            1
                                          );
                                          newRow.amount = Number(detail.amount) || 0;
                                          newRow.lcur_amount = Number(detail.lcur_amount) || Number(detail.amount) || 0;
                                          return {
                                            ...current,
                                            children: { ...current.children, [detail.id]: [newRow] }
                                          };
                                        }
                                        return current;
                                      });
                                    } else if (table === 'invoice') {
                                      void loadChildrenForDetail({ ...detail, child_table: 'invoice' });
                                    }
                                  }}
                                  onRefreshInvoices={() => void loadChildrenForDetail(detail)}
                                  onInvNoBlur={handleInvNoBlur}
                                  onClose={() => toggleRowExpanded(detail.id)}
                                  invalidChildRowIds={invalidChildRowIds}
                                  invalidChildFields={invalidChildFields}
                                />
                              </div>
                            </td>
                          </tr>
                        )}
                      </Fragment>
                    );})}
                  </tbody>
                </table>
              </div>
              <div className="commercial-lines-footer flex flex-wrap items-center justify-end gap-3 border-t border-[#cbd5e1] bg-slate-50/80 px-3 py-2.5">
                <div className="commercial-line-totals flex items-center gap-3">
                  <div className="flex min-h-9 items-center gap-2.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 shadow-xs">
                    <span className="text-xs font-bold uppercase tracking-wider text-slate-600">Total Amount</span>
                    <strong className="font-mono text-sm md:text-base font-bold tabular-nums text-slate-900">{formatAmount(total)}</strong>
                  </div>
                  <div className="flex min-h-9 items-center gap-2.5 rounded-md border border-amber-300 bg-amber-50/90 px-3 py-1.5 shadow-xs">
                    <span className="text-xs font-bold uppercase tracking-wider text-amber-800">Tax Amount</span>
                    <strong className="font-mono text-sm md:text-base font-bold tabular-nums text-amber-700">{formatAmount(totalTax)}</strong>
                  </div>
                  <div className="flex min-h-10 items-center gap-3 rounded-md border-2 border-[#00378c]/60 bg-blue-50 px-4 py-1.5 shadow-xs">
                    <span className="text-xs font-bold uppercase tracking-wider text-[#00378c]">Net Total</span>
                    <strong className="font-mono text-base md:text-lg font-black tabular-nums text-[#00378c]">{formatAmount(total + totalTax)}</strong>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </CardContent>

      <AttachmentDialog
        open={attachmentOpen}
        onClose={() => setAttachmentOpen(false)}
        requestNumber={form.doc_no || ""}
        title={`${DOCUMENT_META[docType].title} Attachments`}
        module={docType}
        type={DOCUMENT_META[docType].title}
        companyCode={user?.company_code || ""}
        loginId={user?.loginid || user?.username || ""}
        flowLevel={2}
        readOnly={form.canceled === "Y"}
      />
      <QuickAddAccountModal
        open={quickAddModal.open}
        onClose={() => setQuickAddModal((prev) => ({ ...prev, open: false }))}
        accountType={quickAddModal.accountType}
        companyCode={user?.company_code}
        onAccountCreated={(newAcc: CreatedAccountResult) => {
          if (quickAddModal.targetDetailId) {
            updateDetail(quickAddModal.targetDetailId, {
              ac_code: newAcc.ac_code,
              ac_name: newAcc.ac_name,
              curr_code: newAcc.curr_code || form.curr_code,
            });
          } else {
            setForm((prev) => ({
              ...prev,
              ac_code: newAcc.ac_code,
              ac_name: newAcc.ac_name,
            }));
          }
        }}
      />
      <ConfirmDialog
        open={cancelConfirmOpen}
        tone="danger"
        title="Cancel Document"
        description={`Cancel ${form.doc_no || "this document"}?`}
        actionLabel="Cancel Document"
        onClose={() => setCancelConfirmOpen(false)}
        onConfirm={() => void cancelCurrentDocument()}
      />
      <NewReportDialog
        open={reportOpen}
        onClose={() => {
          setReportOpen(false);
          setReportHtml(null);
          setReportError(null);
        }}
        title={reportTitle}
        htmlContent={reportHtml}
        loading={reportLoading}
        error={reportError}
        // Optional – keep if you still want these actions
        // onExportExcel={...}
        // onOpenInNewWindow={...}   // you can remove this if you no longer want a new window
        // onDownloadPdf={...}
      />
    </form>
  );
}

function ConfirmDialog({
  open,
  title,
  description,
  actionLabel,
  tone,
  onClose,
  onConfirm,
}: {
  open: boolean;
  title: string;
  description: string;
  actionLabel: string;
  tone?: "default" | "danger";
  onClose: () => void;
  onConfirm: () => void;
}) {
  return (
    <Dialog
      compact
      open={open}
      tone={tone}
      title={title}
      description={description}
      onClose={onClose}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>Close</Button>
          <Button variant={tone === "danger" ? "destructive" : "default"} onClick={onConfirm}>{actionLabel}</Button>
        </>
      }
    >
      <p className="m-0 text-sm text-muted-foreground">Please confirm to continue.</p>
    </Dialog>
  );
}

function ChildAllocationTable({
  childTable,
  rows,
  loading,
  disabled,
  onChange,
  onRemove,
  onInvNoBlur,
  parentId,
}: {
  childTable: TransactionDetail["child_table"];
  rows: TransactionChildRow[];
  loading: boolean;
  disabled: boolean;
  onChange: (id: string, patch: Partial<TransactionChildRow>) => void;
  onRemove: (id: string) => void;
  onInvNoBlur?: (childId: string, invNo: string, parentId?: string) => void;
  parentId?: string;

}) {
  if (!childTable) {
    return (
      <div className="flex flex-col items-center justify-center gap-1.5 p-8 text-center bg-slate-50/50">
        <p className="text-xs font-semibold text-slate-600">
          Selected line does not require sub-ledger or invoice allocations.
        </p>
        <span className="text-[11px] text-slate-400">
          (Allocations apply automatically for Customer / Supplier party accounts).
        </span>
      </div>
    );
  }

  const headers =
    childTable === "invoice"
      ? ["No", "Invoice", "Invoice Date", "Invoice Amount", "Outstanding", "Amount", "Paid Amount", "Action"]
      : childTable === "job"
        ? ["No", "Job No", "Doc Ref", "Doc Ref 2", "Amount", "Action"]
        : ["No", "Expense Type Code", "Expense Subtype Code", "Description", "Job No", "Amount", "Action"];

  const user = useAuth()

  return (
    <div className="max-h-[31vh] overflow-auto">
      <table className="finance-lines-table w-full min-w-[1180px] text-xs">
        <thead className="sticky top-0 bg-[#00378C] text-xs font-semibold text-white shadow-sm z-10">
          <tr>{headers.map((header) => <th className="px-2.5 py-2 text-left text-white" key={header}>{header}</th>)}</tr>
        </thead>
        <tbody>
          {loading ? (
            <tr><td className="px-3 py-8 text-center text-muted-foreground" colSpan={headers.length}>Loading allocations...</td></tr>
          ) : rows.length === 0 ? (
            <tr><td className="px-3 py-8 text-center text-muted-foreground" colSpan={headers.length}>No allocation rows. Click &quot;Add Allocation&quot; above to create one.</td></tr>
          ) : rows.map((row) => (
            <tr className="border-t border-slate-200 odd:bg-muted/10 hover:bg-blue-50/30 transition-colors" key={row.id}>
              <td className="px-2 py-1 text-xs font-medium text-slate-700">{row.dtl_sr_no}</td>
              {childTable === "invoice" ? (
                <>
                  <td className="px-2 py-1">
                    <input
                      className="h-7 w-full rounded border border-[#94a3b8] bg-background px-2 py-0.5 text-xs font-medium text-slate-900 focus:border-[#00378C] focus:outline-none"
                      disabled={disabled}
                      value={text(row.inv_no)}
                      onChange={(event) => onChange(row.id, { inv_no: event.target.value })}
                      onBlur={(event) => {
                        console.log("ChildAllocationTable onBlur", { childId: row.id, parentId, value: event.target.value });
                        onInvNoBlur?.(row.id, event.target.value, parentId);
                      }}
                    />
                  </td>
                  <td className="px-2 py-1">
                    <Input className="h-7 text-xs" disabled={disabled} type="date" value={dateInput(row.inv_date)} onChange={(event) => onChange(row.id, { inv_date: event.target.value })} />
                  </td>
                  <td className="px-2 py-1"><Input className="h-7 text-xs" disabled style={{ textAlign: "right" }} value={text(row.inv_amt)} /></td>
                  <td className="px-2 py-1"><Input className="h-7 text-xs" disabled style={{ textAlign: "right" }} value={text(row.c_bal_amt_org)} /></td>
                  <td className=" px-2 py-1">
                    <div className="flex flex-col gap-1">
                      <Input
                        className="h-7 text-xs"
                        disabled={disabled}
                        type="number"
                        style={{ textAlign: "right" }}
                        step="0.001"
                        value={Number(((Number(row.amount) || 0) * (Number(row.ex_rate) || 1)).toFixed(3))}
                        onChange={(event) =>
                          onChange(row.id, {
                            amount: Number(event.target.value || 0),
                          })
                        }
                        color={
                          Number(row.amount || 0) > Number(row.c_bal_amt_org || 0)
                            ? "danger"
                            : "neutral"
                        }
                      />

                      {!row.isEditMode &&
                        Number(row.c_bal_amt_org || 0) > 0 &&
                        Number(row.amount || 0) > Number(row.c_bal_amt_org || 0) + 0.001 && (
                          <span className="text-xs text-red-500">
                            Amount exceeds available balance
                          </span>
                        )}
                    </div>
                  </td>
                </>
              ) : childTable === "job" ? (
                <>
                  <td className="px-2 py-1">
                    <LookupField
                      label="Job No"
                      compact
                      placeholder="Job No"
                      value={text(row.job_no)}
                      displayValue={text(row.job_no)}
                      columns={[{ field: "job_no", header: "Job No" }, { field: "job_date", header: "Job Date" }, { field: "confirm_date", header: "Confirm Date" }, { field: "prin_code", header: "Principal Code" }]}
                      valueField="job_no"
                      displayFields={["job_no", "job_date", "confirm_date", "prin_code"]}
                      loadOptions={() => getDynamicLookup({
                        parameter: "AC_BP_BR_TR_TI_JOBDETAIL",
                        loginid: (user as any)?.loginid ?? (user as any)?.user?.loginid ?? "",
                        code1: (user as any)?.company_code ?? (user as any)?.user?.company_code ?? "",
                      })}
                      disabled={disabled}
                      onChange={(value) => onChange(row.id, { job_no: value })}
                    />
                  </td>
                  <td className="px-2 py-1"><Input className="h-7 text-xs" disabled={disabled} value={text(row.doc_refno)} onChange={(event) => onChange(row.id, { doc_refno: event.target.value })} /></td>
                  <td className="px-2 py-1"><Input className="h-7 text-xs" disabled={disabled} value={text(row.doc_refno_2)} onChange={(event) => onChange(row.id, { doc_refno_2: event.target.value })} /></td>
                </>
              ) : (
                <>
                  <td className="px-2 py-1">
                    <LookupField
                      label="Expense type"
                      compact
                      placeholder="Expense type"
                      value={text(row.exp_type_code)}
                      displayValue={
                        text(row.exp_type_code)
                          ? `${row.exp_type_code} - ${row.exp_type_description}`
                          : ""
                      }
                      columns={[
                        { field: "exp_type_code", header: "Expense Type Code" },
                        { field: "exp_description", header: "Expense Type Description" }
                      ]}
                      valueField="exp_type_code"
                      displayFields={["exp_type_code", "exp_type_description"]}
                      loadOptions={() =>
                        getDynamicLookup({
                          parameter: "AC_BP_BR_EXP_TYPE_CODE",
                          loginid: user?.user?.loginid ?? "",
                          code1: user?.user?.company_code ?? "",
                        })
                      }
                      disabled={disabled}
                      onChange={(value, lookupRow) =>
                        onChange(row.id, {
                          exp_type_code: value,
                          exp_type_description: value
                            ? text(getLookupValue(lookupRow || {}, "exp_type_description"))
                            : "",
                          exp_subtype_code: "",
                          exp_subtype_description: "",
                        })
                      }
                    />
                  </td>

                  <td className="px-2 py-1">
                    <LookupField
                      key={`subtype-${row.id}-${row.exp_type_code || "none"}`}
                      label="Expense subtype"
                      compact
                      placeholder="Expense subtype"
                      value={text(row.exp_subtype_description)}
                      displayValue={
                        text(row.exp_subtype_code)
                          ? `${row.exp_subtype_code} - ${row.exp_subtype_description}`
                          : ""
                      }
                      columns={[
                        { field: "exp_subtype_code", header: "Expense Subtype Code" },
                        {
                          field: "exp_subtype_description",
                          header: "Expense Subtype Description"
                        }
                      ]}
                      valueField="exp_subtype_code"
                      displayFields={[
                        "exp_subtype_code",
                        "exp_subtype_description"
                      ]}
                      loadOptions={() => {
                        const currentExpType = text(row.exp_type_code);
                        if (!currentExpType) return Promise.resolve([]);
                        return getDynamicLookup({
                          parameter: "AC_BP_BR_EXP_SUBTYPE_CODE",
                          loginid: user?.user?.loginid ?? "",
                          code1: user?.user?.company_code ?? "",
                          code2: currentExpType,
                        });
                      }}
                      disabled={disabled || !row.exp_type_code}
                      onChange={(value, lookupRow) =>
                        onChange(row.id, {
                          exp_subtype_code: value,
                          exp_subtype_description: value
                            ? text(
                              getLookupValue(
                                lookupRow || {},
                                "exp_subtype_description"
                              )
                            )
                            : "",
                        })
                      }
                    />
                  </td>
                  <td className="px-2 py-1"><Input className="h-7 text-xs" disabled={disabled} value={text(row.exp_description)} onChange={(event) => onChange(row.id, { exp_description: event.target.value })} /></td>
                  <td className="px-2 py-1"><Input className="h-7 text-xs" disabled={disabled} value={text(row.job_no)} onChange={(event) => onChange(row.id, { job_no: event.target.value })} /></td>
                </>
              )}

              {childTable !== "invoice" && <td className="px-2 py-1"><Input className="h-7 text-xs" disabled={disabled} type="number" style={{ textAlign: "right" }} step="0.001" value={Number(row.amount || 0)} onChange={(event) => onChange(row.id, { amount: Number(event.target.value || 0) })} /></td>}
              {childTable === "invoice" && <td className=" px-2 py-1"><Input className="h-7 text-xs" disabled style={{ textAlign: "right" }} value={Number(row.paid_amt || 0)} /></td>}
              <td className="px-2 py-1"><Button disabled={disabled} size="icon" type="button" variant="ghost" className="h-7 w-7 text-slate-500 hover:text-red-600" onClick={() => onRemove(row.id)}><X size={14} /></Button></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Field({ label, required, children, error, hint, className }: { label: string; required?: boolean; children: ReactNode; error?: string; hint?: string; className?: string }) {
  const hasAsterisk = Boolean(label && /\*\s*$/.test(label));
  const cleanLabel = label ? label.replace(/\s*\*\s*$/, "") : "";
  const isRequired = Boolean(required || hasAsterisk);

  return (
    <label className={`field ${className || ""}`}>
      <span className="flex items-center justify-between gap-1">
        <span>
          {cleanLabel}
          {isRequired && <span className="ml-1 text-destructive font-bold" style={{ color: "#E24B4A" }}>*</span>}
        </span>
        {error ? (
          <span className="text-[10px] text-destructive font-semibold tracking-tight">{error}</span>
        ) : hint ? (
          <span className="text-[10px] text-muted-foreground">{hint}</span>
        ) : null}
      </span>
      {children}
    </label>
  );
}

function emptyHeader(docType: TransactionType, editor: EditorState): TransactionHeader {
  return {
    doc_type: docType,
    doc_no: editor?.mode === "edit" ? editor.row.doc_no : undefined,
    doc_date: today(),
    ac_code: "",
    curr_code: "",
    ex_rate: 1,
    div_code: editor?.mode === "create" ? editor.divCode || "" : "",
    div_name: editor?.mode === "create" ? editor.divName || "" : "",
    remarks: "",
    cheque_date: docType === "CR" ? undefined : today(),
    detail: [],
    children: {},
    ...(docType === "BP" ? { ac_payee: "", files: [] } : {}),
  };
}

function emptyDetailRow({
  docType,
  docNo,
  docDate,
  divCode,
  currCode,
  currName,
  companyCode,
}: {
  docType: TransactionType;
  docNo: string;
  docDate: string;
  divCode: string;
  currCode: string;
  currName?: string;
  companyCode?: string;
}): TransactionDetail {
  return {
    id: newId(),
    isEditMode: false,
    serial_no: 1,
    doc_no: docNo,
    doc_type: docType,
    div_code: divCode,
    doc_date: docDate,
    company_code: companyCode,
    ac_code: "",
    ac_name: "",
    remarks: "",
    curr_code: currCode,
    curr_name: currName || "",
    ex_rate: 1,
    amount: 0,
    sign_ind: docType === "BP" || docType === "CP" ? 1 : -1,
    tx_compntcat_code_1: "",
    tx_cat_code: "",
    tx_compnt_1_expmt: "N",
    tx_compnt_lcuramt_1: null,
    tx_compnt_perc_1: 0,
    tx_compnt_amt_1: 0,
    job_no: "",
    dept_code: "",
    child_table: "",
    child_code: "",
  };
}

function emptyChildRow(
  detail: TransactionDetail,
  form: TransactionHeader,
  docType: TransactionType,
  companyCode: string,
  dtlSrNo: number,
): TransactionChildRow {
  return {
    id: newId(),
    dtl_sr_no: dtlSrNo,
    serial_no: detail.serial_no,
    doc_no: form.doc_no || "1",
    doc_type: docType,
    div_code: form.div_code,
    doc_date: form.doc_date,
    company_code: companyCode,
    ac_code: detail.ac_code,
    sign_ind: detail.sign_ind,
    amount: 0,
    lcur_amount: 0,
    curr_code: form.curr_code,
    ex_rate: form.ex_rate,
    isEditMode: false,
    ...(detail.child_table === "invoice"
      ? { inv_no: "", inv_date: "", inv_amt: null, c_bal_amt_org: null, c_curr_amt: null, IsDeletable: true }
      : detail.child_table === "job"
        ? { job_no: "", doc_refno: "", doc_refno_2: "" }
        : { exp_type_code: detail.child_code || "", exp_subtype_code: "", exp_code: "", exp_description: "", job_no: "" }),
  };
}

function mapChildRow(
  raw: Record<string, unknown>,
  detail: TransactionDetail,
  form: TransactionHeader,
  docType: TransactionType,
  companyCode: string,
  fallbackSrNo: number,
): TransactionChildRow {
  const row = lowerRecord(raw);
  return {
    ...row,
    id: newId(),
    dtl_sr_no: Number(row.dtl_sr_no || fallbackSrNo),
    serial_no: detail.serial_no,
    doc_no: text(row.doc_no || form.doc_no || "1"),
    doc_type: docType,
    div_code: text(row.div_code || form.div_code),
    doc_date: dateInput(row.doc_date || form.doc_date),
    company_code: text(row.company_code || companyCode),
    ac_code: text(row.ac_code || detail.ac_code),
    sign_ind: Number(row.sign_ind || detail.sign_ind) as 1 | -1,
    amount: Math.abs(Number(row.amount || 0)),
    lcur_amount: Number(row.lcur_amount || row.amount || 0),
    curr_code: text(row.curr_code || form.curr_code),
    ex_rate: Number(row.ex_rate || form.ex_rate || 1),
    isEditMode: Boolean(row.dtl_sr_no),
    IsDeletable: Boolean(row.isdeletable ?? row.IsDeletable),
  };
}

function inferChildTable(
  serialNo: number,
  childrenRaw: { invoice?: Record<string, unknown>[]; job?: Record<string, unknown>[]; expense?: Record<string, unknown>[] },
): "invoice" | "job" | "expense" | "" {
  if ((childrenRaw.invoice || []).some((row) => Number(lowerRecord(row).serial_no) === serialNo)) return "invoice";
  if ((childrenRaw.job || []).some((row) => Number(lowerRecord(row).serial_no) === serialNo)) return "job";
  if ((childrenRaw.expense || []).some((row) => Number(lowerRecord(row).serial_no) === serialNo)) return "expense";
  return "";
}

function mapExistingDocument(
  docType: TransactionType,
  headerRaw: Record<string, unknown>,
  detailRaw: Record<string, unknown>[],
  childrenRaw: { invoice?: Record<string, unknown>[]; job?: Record<string, unknown>[]; expense?: Record<string, unknown>[] } = {},
): TransactionHeader {
  const header = lowerRecord(headerRaw);
  const fallbackDetail = detailRaw[0] ? lowerRecord(detailRaw[0]) : {};
  // Exclude system-generated balancing rows (e.g. 9010 Tax row, 9001 Control row) so tax is not double-counted
  const userRows = detailRaw.filter((raw) => {
    const sn = Number(lowerRecord(raw).serial_no || 0);
    return sn === 0 || sn < 9000;
  });
  const detailToMap = userRows.length > 0 ? userRows : detailRaw;
  const detail = detailToMap.map((raw, index) => {
    const row = lowerRecord(raw);
    const serialNo = Number(row.serial_no || index + 1);
    const table = inferChildTable(serialNo, childrenRaw);
    return {
      id: newId(),
      isEditMode: true,
      company_code: text(row.company_code),
      doc_type: docType,
      doc_no: text(row.doc_no),
      serial_no: serialNo,
      doc_date: dateInput(row.doc_date),
      ac_code: text(row.ac_code),
      ac_name: text(fallbackNested(raw, ["Account", "ac_name"]) ?? fallbackNested(raw, ["account", "ac_name"]) ?? row.ac_name ?? row.ac_name_resolved ?? row.l4_name ?? row.l4_description ?? fallbackDetail.ac_name),
      remarks: text(row.remarks),
      curr_code: text(row.curr_code),
      curr_name: text(fallbackNested(raw, ["Currency", "curr_name"]) ?? fallbackNested(raw, ["currency", "curr_name"]) ?? row.curr_name ?? fallbackDetail.curr_name),
      ex_rate: Number(row.ex_rate || 1),
      amount: Math.abs(Number(row.amount || 0)),
      sign_ind: Number(row.sign_ind || (docType === "BP" || docType === "CP" ? 1 : -1)) as 1 | -1,
      div_code: text(row.div_code),
      tx_compntcat_code_1: text(row.tx_compntcat_code_1),
      tx_cat_code: text(row.tx_cat_code),
      tx_compnt_1_expmt: text(row.tx_compnt_1_expmt),
      tx_compnt_lcuramt_1: numberOrNull(row.tx_compnt_lcuramt_1),
      tx_compnt_perc_1: numberOrNull(row.tx_compnt_perc_1),
      tx_compnt_amt_1: numberOrNull(row.tx_compnt_amt_1),
      job_no: text(row.job_no),
      dept_code: text(row.dept_code),
      dept_name: text(fallbackNested(raw, ["Department", "dept_name"]) ?? fallbackNested(raw, ["department", "dept_name"]) ?? row.dept_name ?? fallbackDetail.dept_name),
      lcur_amount: Number(row.lcur_amount || 0),
      child_table: table,
      child_code: "",
    } satisfies TransactionDetail;
  });
  const children = Object.fromEntries(
    detail.map((line) => [
      line.id,
      line.child_table
        ? (() => {
            const rawList = (childrenRaw[line.child_table] || []).filter(
              (child) => Number(lowerRecord(child).serial_no) === line.serial_no
            );
            const seenKeys = new Set<string>();
            const uniqueList = rawList.filter((child) => {
              const r = lowerRecord(child);
              const key = `${r.dtl_sr_no}_${r.inv_no || r.job_no || r.exp_code || ""}`;
              if (seenKeys.has(key)) return false;
              seenKeys.add(key);
              return true;
            });
            return uniqueList.map((child, index) =>
              mapChildRow(child, line, {
            doc_type: docType,
            doc_no: text(header.doc_no || fallbackDetail.doc_no),
            doc_date: dateInput(header.doc_date || fallbackDetail.doc_date),
            ac_code: text(header.ac_code || fallbackDetail.ac_code),
            curr_code: text(header.curr_code || fallbackDetail.curr_code),
            ex_rate: Number(header.ex_rate || fallbackDetail.ex_rate || 1),
            div_code: text(header.div_code || fallbackDetail.div_code),
            detail: [],
            children: {},
          } as TransactionHeader, docType, text(header.company_code || fallbackDetail.company_code), index + 1)
            );
          })()
        : [],
    ]),
  );

  return {
    doc_type: docType,
    doc_no: text(header.doc_no || fallbackDetail.doc_no),
    doc_date: dateInput(header.doc_date || fallbackDetail.doc_date),
    ac_code: text(header.ac_code || fallbackDetail.ac_code),
    ac_name: text(fallbackNested(headerRaw, ["Account", "ac_name"]) ?? fallbackNested(headerRaw, ["account", "ac_name"]) ?? header.ac_name ?? fallbackDetail.ac_name),
    bank_ac_code: text(header.bank_ac_code || fallbackDetail.bank_ac_code),
    bank_ac_name: text(fallbackNested(headerRaw, ["MS_AC_BANKCODE", "Account", "ac_name"]) ?? fallbackNested(headerRaw, ["ms_ac_bankcode", "account", "ac_name"]) ?? header.bank_ac_name ?? fallbackDetail.bank_ac_name),
    curr_code: text(header.curr_code || fallbackDetail.curr_code),
    curr_name: text(fallbackNested(headerRaw, ["Currency", "curr_name"]) ?? fallbackNested(headerRaw, ["currency", "curr_name"]) ?? header.curr_name ?? fallbackDetail.curr_name),
    ex_rate: Number(header.ex_rate || fallbackDetail.ex_rate || 1),
    div_code: text(header.div_code || fallbackDetail.div_code),
    div_name: text(fallbackNested(headerRaw, ["Division", "div_name"]) ?? fallbackNested(headerRaw, ["division", "div_name"]) ?? header.div_name ?? fallbackDetail.div_name),
    remarks: text(header.remarks ),
    cheque_no: text(header.cheque_no || fallbackDetail.cheque_no),
    cheque_date: dateInput(header.cheque_date || fallbackDetail.cheque_date),
    cheque_bank: text(header.cheque_bank || fallbackDetail.cheque_bank),
    ac_payee: text(header.ac_payee || fallbackDetail.ac_payee),
    ref_no: text(header.ref_no || fallbackDetail.ref_no),
    ref_date: dateInput(header.ref_date || fallbackDetail.ref_date),
    canceled: text(header.canceled || fallbackDetail.canceled),
    detail,
    children,
  };
}

function buildPayload(form: TransactionHeader, docType: TransactionType, companyCode: string): TransactionHeader {
  const base: TransactionHeader = {
    ...form,
    doc_type: docType,
    ex_rate: Number(form.ex_rate || 1),
    detail: form.detail.map((row, index) => {
      const rowCurr = row.curr_code || form.curr_code;

      const effectiveExRate = Number(row.ex_rate || form.ex_rate || 1);
      const detail = {
        company_code: row.company_code || companyCode,
        doc_type: docType,
        doc_no: form.doc_no || row.doc_no || "1",
        serial_no: row.serial_no || index + 1,
        doc_date: form.doc_date,
        ac_code: row.ac_code,
        remarks: row.remarks || "",
        curr_code: rowCurr,
        ex_rate: effectiveExRate,
        amount: Math.abs(Number(row.amount || 0)),
        sign_ind: row.sign_ind,
        tx_compntcat_code_1: row.tx_compntcat_code_1 || "N/A",
        tx_compnt_1_expmt: row.tx_compnt_1_expmt || "N",
        tx_compnt_perc_1: row.tx_compnt_perc_1 ?? null,
        tx_compnt_amt_1: row.tx_compnt_amt_1 ?? null,
        tx_compnt_lcuramt_1: row.tx_compnt_lcuramt_1 ?? null,
        tx_cat_code: row.tx_cat_code || "",
        job_no: row.job_no || "",
        dept_code: row.dept_code || "",
        div_code: form.div_code,
        lcur_amount: Math.abs(Number(row.amount || 0)) * effectiveExRate * Number(row.sign_ind || 1),
      };
      return detail as TransactionDetail;
    }),
    children: groupChildren(form),
  };

  delete (base as Record<string, unknown>).ac_name;
  delete (base as Record<string, unknown>).curr_name;
  delete (base as Record<string, unknown>).div_name;
  delete (base as Record<string, unknown>).bank_ac_name;

  if (docType !== "BP" && docType !== "CP") {
    delete base.ac_payee;
    delete base.files;
  }
  if (docType !== "BR") delete base.cheque_bank;
  if (docType === "CR" || docType === "CP") {
    delete base.bank_ac_code;
    delete base.cheque_no;
    delete base.cheque_date;
    delete base.cheque_bank;
  }

  return base;
}

function buildBulkAccountEntryPayload(originalForm: TransactionHeader, docType: TransactionType, companyCode: string, loginid: string) {
  const docNo = originalForm.doc_no || "0";
  const header = {
    ...originalForm,
    company_code: companyCode,
    doc_type: docType,
    doc_no: docNo,
    create_user: loginid,
    edit_user: loginid,
    canceled: originalForm.canceled || "N",
    last_dtl_serial_no: originalForm.detail.length,
    sys_gen: "N",
  };
  // ensure ac_payee is explicitly preserved in the header
  (header as Record<string, unknown>).ac_payee = originalForm.ac_payee ?? (header as Record<string, unknown>).ac_payee ?? "";
  delete (header as Record<string, unknown>).detail;
  delete (header as Record<string, unknown>).children;

  const details = originalForm.detail.map((row, index) => {
    const rowCurr = row.curr_code || originalForm.curr_code;

    const effectiveExRate = Number(row.ex_rate || originalForm.ex_rate || 1);
    const effectiveLcurAmt = Math.abs(Number(row.amount || 0)) * effectiveExRate * Number(row.sign_ind || 1);
    return {
      ...row,
      company_code: row.company_code || companyCode,
      doc_type: docType,
      doc_no: docNo,
      serial_no: row.serial_no || index + 1,
      doc_date: originalForm.doc_date,
      header_ac_code: originalForm.ac_code,
      curr_code: rowCurr,
      ex_rate: effectiveExRate,
      lcur_amount: effectiveLcurAmt,
      ...financeTaxAmounts(row, effectiveExRate),
      div_code: row.div_code || originalForm.div_code,
    };
  });

  const seenDetailSerials = new Set<number>();
  const uniqueDetails = details.map((row, index) => {
    const raw = Number(row.serial_no ?? index + 1);
    let next = Number.isFinite(raw) && raw > 0 && !seenDetailSerials.has(raw) ? raw : index + 1;
    while (seenDetailSerials.has(next)) next += 1;
    seenDetailSerials.add(next);
    return { ...row, serial_no: next };
  });

  const children = groupChildren(originalForm);
  return {
    header,
    details: uniqueDetails,
    invoiceDetails: children.invoice.map((row, index) => ({ ...row, serial_no: Number(row.serial_no) || index + 1, dtl_sr_no: Number(row.dtl_sr_no) || index + 1 })),
    expenseDetails: children.expense.map((row, index) => ({ ...row, serial_no: Number(row.serial_no) || index + 1, dtl_sr_no: Number(row.dtl_sr_no) || index + 1 })),
    jobDetails: children.job.map((row, index) => ({ ...row, serial_no: Number(row.serial_no) || index + 1, dtl_sr_no: Number(row.dtl_sr_no) || index + 1 })),
    loginid,
  };
}

function groupChildren(form: TransactionHeader) {
  console.log("=== groupChildren ===");
  console.log("detail ids:", form.detail.map(d => d.id));
  console.log("children keys:", Object.keys(form.children || {}));
  console.log("match check:", form.detail.map(d => ({ id: d.id, hasChildren: !!form.children?.[d.id] })));

  const grouped: Record<"invoice" | "job" | "expense", Record<string, unknown>[]> = {
    invoice: [],
    job: [],
    expense: [],
  };

  form.detail.forEach((detail) => {
    console.log("detail.child_table:", detail.child_table);
    if (!detail.child_table || !["invoice", "job", "expense"].includes(detail.child_table)) return;
    const table = detail.child_table as "invoice" | "job" | "expense";
    const rows = (form.children?.[detail.id] || []) as TransactionChildRow[];
    rows.forEach((row, childIndex) => {
      if (table === "invoice" && Number(row.amount || 0) === 0) return;
      const cleaned: Record<string, unknown> = { ...row };
      delete cleaned.id;
      delete cleaned.isEditMode;
      delete cleaned.isSelected;
      delete cleaned.curr_name;
      delete cleaned.c_curr_name_orgin;
      delete cleaned.exp_description;
      delete cleaned.exp_subtype_description;
      cleaned.doc_type = form.doc_type;
      cleaned.doc_no = form.doc_no || cleaned.doc_no || "1";
      cleaned.serial_no = detail.serial_no;
      cleaned.dtl_sr_no = childIndex + 1;
      cleaned.doc_date = form.doc_date;
      cleaned.div_code = form.div_code;
      cleaned.ac_code = detail.ac_code;
      cleaned.sign_ind = detail.sign_ind;

      if (table === "invoice") {
        cleaned.indicator_origin = "N";
        cleaned.curr_code = form.curr_code;

        cleaned.ex_rate = Number(form.ex_rate || 1);
        cleaned.amount = Number(cleaned.amount || 0);
        cleaned.lcur_amount = Math.abs(Number(cleaned.amount || 0)) * Number(cleaned.ex_rate || 1) * Number(detail.sign_ind || 1);
      } else {
        const rowCurr = cleaned.curr_code || form.curr_code;

        const effectiveExRate = Number(cleaned.ex_rate || form.ex_rate || 1);
        cleaned.curr_code = rowCurr;
        cleaned.ex_rate = effectiveExRate;
        cleaned.amount = Number(cleaned.amount || 0);
        cleaned.lcur_amount = Math.abs(Number(cleaned.amount || 0)) * effectiveExRate * Number(detail.sign_ind || 1);
      }
      grouped[table].push(cleaned);
    });
  });

  return grouped;
}

async function getCurrencyRows(): Promise<LookupRow[]> {
  const response = await api.get("/api/wms/currency", { params: { page: 1, limit: 1000 } });
  if (!response.data.success) throw new Error(response.data.message || "Unable to load currencies");
  return response.data.data?.tableData || response.data.data || [];
}

function titleCase(value: string) {
  return value.replace(/[_-]+/g, " ").replace(/\b\w/g, (char) => char.toUpperCase());
}

function lowerRecord(raw: Record<string, unknown>) {
  return Object.fromEntries(Object.entries(raw || {}).map(([key, value]) => [key.toLowerCase(), value]));
}

function nested(source: Record<string, unknown>, path: string[]) {
  return path.reduce<unknown>((current, key) => {
    if (!current || typeof current !== "object") return undefined;
    return (current as Record<string, unknown>)[key];
  }, source);
}

function fallbackNested(source: Record<string, unknown>, path: string[]) {
  const direct = nested(source, path);
  if (direct !== undefined && direct !== null && direct !== "") return direct;
  const lowerPath = path.map((segment) => segment.toLowerCase());
  return nested(lowerRecord(source), lowerPath);
}

function text(value: unknown) {
  if (value === null || value === undefined) return "";
  return String(value);
}

function numberOrNull(value: unknown) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function dateInput(value: unknown) {
  if (!value) return "";
  const date = new Date(String(value));
  if (Number.isNaN(date.getTime())) return String(value).slice(0, 10);
  return date.toISOString().slice(0, 10);
}

function formatAmount(value: number, decimals?: number) {
  const effectiveDecimals = decimals ?? (typeof window !== "undefined" && (window as any).__APP_DECIMALS__ != null ? (window as any).__APP_DECIMALS__ : 2);
  const amount = Math.abs(value).toLocaleString(undefined, { minimumFractionDigits: effectiveDecimals, maximumFractionDigits: effectiveDecimals });
  return value < 0 ? `(${amount})` : amount;
}

function formatExRate(value: number) {
  const amount = Math.abs(value).toLocaleString(undefined, { minimumFractionDigits: 4, maximumFractionDigits: 6 });
  return value < 0 ? `(${amount})` : amount;
}

function formatNumber(value: number, decimals?: number) {
  const effectiveDecimals = decimals ?? (typeof window !== "undefined" && (window as any).__APP_DECIMALS__ != null ? (window as any).__APP_DECIMALS__ : 2);
  if (!Number.isFinite(value)) return (0).toFixed(effectiveDecimals);
  return value.toFixed(effectiveDecimals);
}
