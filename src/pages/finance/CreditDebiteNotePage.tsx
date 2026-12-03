import { FinanceGstPanel, useFinanceGst } from "../../components/finance/FinanceGstPanel";
import { amountInWords } from "../../utils/amountInWords";
import { ColumnModeToggle } from "../../components/ui/ColumnModeToggle";
import { useFinanceTaxLabels } from "../../hooks/useFinanceTaxLabels";
import { taxTreatmentFromMaster, financeTaxLabel } from "../../utils/financeTaxTreatment";
import { financeTaxAmounts } from "../../utils/financeTaxAmounts";
import { Textarea } from "../../components/ui/Textarea";
import type { ColumnDef, ColumnFiltersState } from "@tanstack/react-table";
import { AlertCircle, Ban, Building2, ChevronDown, ChevronUp, Coins, Columns3, Download, Edit2, FileText, List, Paperclip, Plus, Printer, Receipt, RefreshCw, Save, Search, Trash2, User, X } from "lucide-react";
import { FormEvent, ReactNode, useCallback, useEffect, useMemo, useState } from "react";
import { SmartInlineAllocationTable } from "../../components/finance/SmartInlineAllocationTable";
import { api } from "../../api/client";
import {
  cancelTransactionDocument,
  Division,
  FyPeriod,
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
  upsertBulkAccountEntryApi,
  getFinanceOutstanding,
  FinanceOutstandingBalance,
  downloadDocumentReportExcel,
  openDocumentReportv1,
} from "../../api/transactions";
import { getDynamicLookup, getDynamicFinanceLookup, getFinanceTaxList, getLookupValue, LookupRow } from "../../api/lookups";
import { Badge } from "../../components/ui/Badge";
import { AttachmentDialog } from "../../components/ui/AttachmentDialog";
import { Button } from "../../components/ui/Button";
import { CardContent, CardHeader } from "../../components/ui/Card";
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
import { FinanceDocumentIdentity } from "../../components/finance/FinanceDocumentIdentity";
import { FinanceListActionsMenu } from "../../components/finance/FinanceListActionsMenu";
import { FinanceDocumentActionButtons, FinanceStatusBadge } from "../../components/finance/FinanceDocumentActionButtons";
import { exportToCsv } from "../../components/ui/ExportCSVButton";
import { formatDate } from "../../utils/date";
import { formatDocNo } from "../../utils/docNo";
import { BiscDatePicker } from "../../components/ui/BiscDatePicker";

type EditorState =
  | { mode: "create"; divCode?: string; divName?: string }
  | { mode: "edit"; row: TransactionDocumentRow }
  | null;

const DOCUMENT_META: Record<TransactionType, { title: string; subtitle: string; addLabel: string }> = {
  BP: { title: "Cheque Payment", subtitle: "Bank payment document", addLabel: "Add Payment" },
  BR: { title: "Cheque Receipt", subtitle: "Bank receipt document", addLabel: "Add Receipt" },
  CR: { title: "Cash Receipt", subtitle: "Cash receipt document", addLabel: "Add Receipt" },
  CP: { title: "Petty Cash Payment", subtitle: "Petty cash document", addLabel: "Add Payment" },
  CN: { title: "Credit Note", subtitle: "Customer credit adjustment", addLabel: "Add Credit Note" },
  DN: { title: "Debit Note", subtitle: "Debit adjustment document", addLabel: "Add Debit Note" },
  PO: { title: "LPO", subtitle: "Local purchase order", addLabel: "Add LPO" },
  PI: { title: "Purchase", subtitle: "Purchase invoice document", addLabel: "Add Purchase" },
  SI: { title: "Sales", subtitle: "Sales invoice document", addLabel: "Add Sales" },
  SV: { title: "Service Invoice", subtitle: "Service billing document", addLabel: "Add Service" },
  JV: { title: "Journal Voucher", subtitle: "General ledger journal", addLabel: "Add Voucher" },
  RJV: { title: "Provisional / Reverse Journal Voucher", subtitle: "Provisional & reversal journal entry", addLabel: "Add Reverse Voucher" },
  EJV: { title: "Year End JV", subtitle: "Year end closing journal", addLabel: "Add Year End JV" },
  PJV: { title: "PDC Journal Voucher", subtitle: "Post dated cheque journal", addLabel: "Add PDC JV" },
};

const HEADER_LIMITS: Partial<Record<keyof TransactionHeader, { max: number; label: string }>> = {
  inv_no:        { max: 30,  label: "Invoice No" },
  ref_no:        { max: 30,  label: "Ref No" },
  party_address: { max: 250, label: "Address" },
  party_phone:   { max: 30,  label: "Phone" },
  party_fax:     { max: 30,  label: "Fax" },
  remarks:       { max: 250, label: "Remarks" },
};

const TAX_CATEGORY_NAME_MAP: Record<string, string> = {
  "10100": "LOCAL PURCHASE - SRV",
  "11000": "NO VAT",
  "11100": "LOCAL SALES - SRV",
};

const getTaxCatDisplayName = (code?: string, name?: string) => {
  if (name && name.trim()) return name.trim();
  if (code && TAX_CATEGORY_NAME_MAP[code]) return TAX_CATEGORY_NAME_MAP[code];
  return code || "";
};

const today = () => new Date().toISOString().slice(0, 10);
const newId = () => `${Date.now()}_${Math.random().toString(36).slice(2)}`;

export function CreditDebiteNotePage({ docType, menuTitle }: { docType: TransactionType; menuTitle?: string }) {
  const meta = DOCUMENT_META[docType];
  const rawTitle = menuTitle || meta.title;
  const pageTitle = rawTitle.replace(/[_]+/g, " ").trim();
  const [rows, setRows] = useState<TransactionDocumentRow[]>([]);
  const [fyPeriods, setFyPeriods] = useState<FyPeriod[]>([]);
  const [divisions, setDivisions] = useState<Division[]>([]);
  const [fyPeriod, setFyPeriod] = useState("");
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

  const loadLookups = async () => {
    const [fyData, divisionData, companyInfo] = await Promise.all([getFyPeriods(), getDivisions(), getCompanyInfo()]);
    setFyPeriods(fyData);
    setDivisions(divisionData);
    setFyPeriod((current) => current || getDefaultFyPeriod(fyData, companyInfo));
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
      header: () => <div className="font-bold">Doc No</div>,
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
      header: () => <div className="text-center w-full font-bold">Date</div>,
      cell: ({ getValue }) => <div className="text-center">{formatDate(getValue())}</div>,
    },
    { accessorKey: "ac_name", header: "Account Name", size: 320 },
    ...(docType === "CN" ? [{ accessorKey: "ac_payee", header: "Account Payee" } as ColumnDef<TransactionDocumentRow>] : []),
    { accessorKey: "remarks", header: "Description" },
    {
      accessorKey: "div_code",
      header: () => <div className="text-center w-full font-bold">Div</div>,
      size: 50,
      cell: ({ getValue }) => <div className="text-center">{String(getValue() || "")}</div>,
    },
    {
      id: "amount",
      header: () => <div className="text-right w-full font-bold">Amount</div>,
      accessorFn: (row) => row.net_amount ?? row.amount ?? 0,
      cell: ({ row }) => (
        <div className="text-right font-mono tabular-nums font-semibold text-slate-800">
          {formatAmount(Number(row.original.net_amount ?? row.original.amount ?? 0))}
        </div>
      ),
    },
    {
      accessorKey: "canceled",
      header: () => <div className="text-center w-full font-bold">Status</div>,
      cell: ({ getValue }) => {
        const isCanceled = String(getValue() || "N") === "Y";
        return (
          <div className="flex justify-center">
            <FinanceStatusBadge isCancelled={isCanceled} />
          </div>
        );
      },
    },
    {
      id: "actions",
      header: () => <div className="text-center w-full font-bold">Actions</div>,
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
  ], [docType, columnFilters]);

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
      {!editor && (
        <>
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

          <div className="min-h-[650px]">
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
              pageIndex={pageIndex}
              pageSize={pageSize}
              totalRows={totalRows}
              initialSorting={[{ id: "doc_no", desc: true }]}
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
        </>
      )}

      {editor && (
        <div className="finance-document-editor finance-payment-editor finance-document-ui">
          <PaymentDocumentEditor
            docType={docType}
            editor={editor}
            onClose={() => {
              setNotice(null);
              setEditor(null);
            }}
            onSaved={async (message) => {
              setEditor(null);
              setNotice({ type: "success", message });
              await loadRows(fyPeriod, query, pageIndex, pageSize, columnFilters, false);
            }}
            onCancelled={async () => {
              setEditor(null);
              setNotice({ type: "success", message: "Document cancelled successfully" });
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

function HeaderBlock({
  label,
  icon,
  children,
  gridCols = "grid-cols-2",
  grow = false,
}: {
  label: string;
  icon: ReactNode;
  children: ReactNode;
  gridCols?: string;
  grow?: boolean;
}) {
  return (
    <div className={`finance-payment-header-block ${grow ? "flex-1" : ""}`}>
      <div className="finance-section-title flex items-center">
        <span className="finance-section-icon">{icon}</span>
        <span>{label}</span>
      </div>
      <div className={`grid gap-x-2 gap-y-1 px-2.5 py-1.5 ${gridCols} max-md:grid-cols-1`}>
        {children}
      </div>
    </div>
  );
}

function CField({
  label,
  required,
  className,
  error,
  children,
}: {
  label: string;
  required?: boolean;
  className?: string;
  error?: string;
  children: ReactNode;
}) {
  return (
    <label className={`field flex flex-col gap-0.5 ${className || ""}`}>
      <span className="text-[10px] font-semibold">
        {label}
        {required && <span className="ml-1 text-destructive font-bold">*</span>}
      </span>
      {children}
      {error && (
        <span data-error="true" className="text-[10px] text-destructive flex items-center gap-1 mt-0.5">
          <AlertCircle size={10} /> {error}
        </span>
      )}
    </label>
  );
}

function PaymentDocumentEditor({
  docType,
  editor,
  onClose,
  onSaved,
  onCancelled,
}: {
  docType: TransactionType;
  editor: EditorState;
  onClose: () => void;
  onSaved: (message: string) => Promise<void>;
  onCancelled: () => Promise<void>;
}) {
  const { user } = useAuth();
  const taxLabels = useFinanceTaxLabels();
  const editMode = editor?.mode === "edit";
  const [form, setForm] = useState<TransactionHeader>(() => emptyHeader(docType, editor));
  const gst = useFinanceGst(form, docType, editMode);
  const [selectedDetailId, setSelectedDetailId] = useState<string>("");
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
  const [childLoading, setChildLoading] = useState(false);
  const [loading, setLoading] = useState(Boolean(editMode));
  const [saving, setSaving] = useState(false);
  const [attachmentOpen, setAttachmentOpen] = useState(false);
  const [error, setError] = useState("");
  const [remarksHover, setRemarksHover] = useState(false);
  const [remarksFocus, setRemarksFocus] = useState(false);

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
            getTransactionHeader(editor.row.doc_no, docType),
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
                    const invNo = text((child as Record<string, unknown>).inv_no).trim();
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
                parameter: "Account_Currency_CODE_Serach",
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

          setForm((current) => ({
            ...current,
            ac_code: defaultAcCode || current.ac_code,
            ac_name: resolvedAcName || current.ac_name,
            curr_code: resolvedCurrCode || current.curr_code,
            curr_name: resolvedCurrName || current.curr_name,
            ex_rate: resolvedExRate > 0 ? resolvedExRate : (current.ex_rate || 1),
            div_code: effectiveDiv || current.div_code,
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

  const [accountBalances, setAccountBalances] = useState<Record<string, { formatted: string; sign: string }>>({});
  const [invalidLineIds, setInvalidLineIds] = useState<Set<string>>(new Set());
  const [invalidChildRowIds, setInvalidChildRowIds] = useState<Set<string>>(new Set());
  const [invalidChildFields, setInvalidChildFields] = useState<Record<string, string[]>>({});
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
        const lineTaxCode = d.tx_compntcat_code_1 || current.tx_compntcat_code_1;
        const dynamicRate = getTaxPercForCode(lineTaxCode, d.tx_compnt_perc_1);
        const isTaxable = (d.tx_compnt_1_expmt || current.tx_compnt_1_expmt) === "S";
        if (!isTaxable) {
          if (d.tx_compnt_amt_1 !== 0 && d.tx_compnt_amt_1 != null) {
            changed = true;
            return { ...d, tx_compnt_amt_1: 0 };
          }
          return d;
        }
        const taxAmt = Number(((Number(d.amount) || 0) * (dynamicRate / 100)).toFixed(4));
        if (d.tx_compnt_amt_1 === taxAmt && d.tx_compnt_perc_1 === dynamicRate && d.tx_compnt_1_expmt === "S") {
          return d;
        }
        changed = true;
        return { ...d, tx_compnt_1_expmt: "S", tx_compnt_perc_1: dynamicRate, tx_compnt_amt_1: taxAmt };
      });
      return changed ? { ...current, detail: nextDetail } : current;
    });
  }, [editMode, form.detail.map((d) => `${d.amount}_${d.tx_compnt_perc_1}_${d.tx_compnt_1_expmt}_${d.tx_compntcat_code_1}`).join(","), form.tx_compntcat_code_1, form.tx_compnt_1_expmt, getTaxPercForCode]);

  const disabled = form.canceled === "Y" || saving;
  const total = form.detail.reduce((sum, row) => sum + (Number(row.amount) || 0) * row.sign_ind, 0);

  const totalTax = form.detail.reduce((sum, row) => sum + (Number(row.tx_compnt_amt_1) || 0) * row.sign_ind, 0);
  const totalDr = form.detail.filter((d) => Number(d.sign_ind) === 1).reduce((sum, d) => sum + (Number(d.amount) || 0), 0);
  const totalCr = form.detail.filter((d) => Number(d.sign_ind) === -1).reduce((sum, d) => sum + (Number(d.amount) || 0), 0);
  const isCancelled = form.canceled === "Y";

  const limitErr = (f: keyof TransactionHeader) => {
  const l = HEADER_LIMITS[f];
  const v = String(form[f] ?? "");
  return l && v.length > l.max ? `Exceeded limit (${v.length}/${l.max})` : undefined;
};
const limitProps = (f: keyof TransactionHeader) => ({
  maxLength: HEADER_LIMITS[f]?.max,
  className: limitErr(f) ? "!border-rose-500 !ring-rose-400" : "",
});

  const [lineSearch, setLineSearch] = useState("");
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

  const hasInvoiceExceedError = form.detail.some((detail) => {
    if (detail.child_table !== "invoice") return false;
    const childRows = (form.children[detail.id] || []) as TransactionChildRow[];
    if (childRows.length === 0) return false;

    const effectiveCeiling = childRows.reduce((sum, row) => {
      const outstanding = Number(row.c_bal_amt_org) || 0;
      const allocated = Number(row.amount) || 0;
      return sum + Math.max(outstanding, allocated);
    }, 0);

    return Number(detail.amount || 0) > effectiveCeiling + 0.001;
  });

  const [expandedRowIds, setExpandedRowIds] = useState<Record<string, boolean>>({});
  const toggleRowExpanded = (id: string) => setExpandedRowIds((prev) => ({ ...prev, [id]: !prev[id] }));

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
  const updateField = (field: keyof TransactionHeader, value: string | number) => {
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
        if ("amount" in patch || "tx_compnt_perc_1" in patch || "tx_compnt_1_expmt" in patch || "tx_compntcat_code_1" in patch) {
          const amt = Number(merged.amount) || 0;
          const lineTaxCode = merged.tx_compntcat_code_1 || current.tx_compntcat_code_1;
          const dynamicRate = getTaxPercForCode(lineTaxCode, merged.tx_compnt_perc_1);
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

      const lineTaxCode = detail.tx_compntcat_code_1 || current.tx_compntcat_code_1;
      const dynamicRate = getTaxPercForCode(lineTaxCode, detail.tx_compnt_perc_1);
      const isTaxable = (detail.tx_compnt_1_expmt || current.tx_compnt_1_expmt) === "S";
      const taxPerc = isTaxable ? dynamicRate : 0;
      const taxAmt = isTaxable ? Number(((newAmount * taxPerc) / 100).toFixed(4)) : 0;
      const taxPatch = {
        tx_compnt_1_expmt: isTaxable ? "S" : "N",
        tx_compnt_perc_1: isTaxable ? taxPerc : 0,
        tx_compnt_amt_1: taxAmt,
      };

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
    if (docType === "CN") {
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
            exp_description: "",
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
    setForm((current) => ({
      ...current,
      detail: current.detail.filter((row) => row.id !== id).map((row, index) => ({ ...row, serial_no: index + 1 })),
      children: Object.fromEntries(Object.entries(current.children || {}).filter(([key]) => key !== id)),
    }));
    if (selectedDetailId === id) setSelectedDetailId("");
  };

  const selectedDetail = form.detail.find((row) => row.id === selectedDetailId) || form.detail[0];
  const selectedChildren = selectedDetail ? (form.children[selectedDetail.id] as TransactionChildRow[] | undefined) || [] : [];

  const loadChildrenForDetail = async (detail: TransactionDetail, overridePartyAcCode?: string) => {
    if (!detail.child_table) return;
    setChildLoading(true);
    setError("");
    try {
      const divCode = detail.div_code || form.div_code;
      const partyAcCode = overridePartyAcCode || (
        (docType === "CN" || docType === "DN")
          ? (form.ac_code || detail.ac_code)
          : (detail.ac_code || form.ac_code)
      );
      const rows = await getFinanceMasterRows(detail.child_table, {
        code: partyAcCode,
        extra_param1: divCode,
        extra_param2: docType,
        extra_param3: form.doc_no || "0",
        extra_param4: String(detail.serial_no || 1),
      });
      let mapped = rows.map((row, index) => {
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
              const resp = await getFinanceOutstanding(divCode, invNo, partyAcCode, docType, editMode ? form.doc_no : undefined);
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
              } as TransactionChildRow;
            } catch {
              return m;
            }
          }),
        );

        // Filter out fully paid invoices (outstanding <= 0.01 and not allocated) when creating a new transaction
        if (!editMode) {
          mapped = mapped.filter((m) => {
            const bal = Number(m.c_bal_amt_org != null ? m.c_bal_amt_org : m.inv_amt ?? 0);
            const isFullyPaid = (m as any).is_fully_paid === true || bal <= 0.01;
            return !isFullyPaid || Number(m.amount || 0) > 0.01;
          });
        }

        // Deduplicate invoices so the same voucher / invoice reference is only shown once
        const seenInvoices = new Set<string>();
        mapped = mapped.filter((m) => {
          const docKey = text(m.doc_no).trim().toUpperCase();
          const refKey = text(m.ref_no).trim().toUpperCase();
          const invKey = text(m.inv_no).trim().toUpperCase();
          const primaryId = docKey || refKey || invKey;
          if (!primaryId) return true;
          if ((docKey && seenInvoices.has(`D_${docKey}`)) ||
              (refKey && seenInvoices.has(`R_${refKey}`)) ||
              (invKey && seenInvoices.has(`I_${invKey}`))) {
            return false;
          }
          if (docKey) seenInvoices.add(`D_${docKey}`);
          if (refKey) seenInvoices.add(`R_${refKey}`);
          if (invKey) seenInvoices.add(`I_${invKey}`);
          return true;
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

        // If header inv_no is empty and we loaded invoices, auto-fill header inv_no from the first invoice
        if (!form.inv_no && mapped.length > 0) {
          const firstInv = mapped[0];
          const firstInvNo = text(firstInv.inv_no || firstInv.ref_no);
          const firstInvDate = firstInv.inv_date;
          if (firstInvNo) {
            setForm((current) => ({
              ...current,
              inv_no: current.inv_no || firstInvNo,
              inv_date: current.inv_date || firstInvDate || current.inv_date,
            }));
          }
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
    const activeDetail = targetDetail || selectedDetail;
    if (!activeDetail) return;
    if (!activeDetail.child_table) {
      updateDetail(activeDetail.id, { child_table: "job" });
    }
    setForm((current) => {
      const currentRows = ((current.children[activeDetail.id] || []) as TransactionChildRow[]);
      const nextRows = [
        ...currentRows,
        emptyChildRow(activeDetail, current, docType, user?.company_code || "", currentRows.length + 1),
      ];
      return { ...current, children: { ...current.children, [activeDetail.id]: nextRows } };
    });
    setExpandedRowIds((prev) => ({ ...prev, [activeDetail.id]: true }));
  };

  const updateChildRow = (childId: string, patch: Partial<TransactionChildRow>, targetDetailId?: string) => {
    const parentDetailId = targetDetailId || selectedDetail?.id;
    if (!parentDetailId) return;
    setInvalidChildRowIds((prev) => {
      if (!prev.has(childId)) return prev;
      const next = new Set(prev);
      next.delete(childId);
      return next;
    });
    setForm((current) => {
      const rows = ((current.children[parentDetailId] || []) as TransactionChildRow[]).map((row) =>
        row.id === childId ? { ...row, ...patch } : row,
      );
      const childTotal = rows.reduce((sum, row) => sum + (Number(row.amount) || 0), 0);
      return {
        ...current,
        children: { ...current.children, [parentDetailId]: rows },
        detail: current.detail.map((d) => {
          if (d.id !== parentDetailId) return d;
          const lineTaxCode = d.tx_compntcat_code_1 || current.tx_compntcat_code_1;
          const dynamicRate = getTaxPercForCode(lineTaxCode, d.tx_compnt_perc_1);
          const isTaxable = (d.tx_compnt_1_expmt || current.tx_compnt_1_expmt) === "S";
          const taxAmt = isTaxable ? Number(((childTotal * dynamicRate) / 100).toFixed(4)) : 0;
          return { ...d, amount: childTotal, tx_compnt_perc_1: isTaxable ? dynamicRate : 0, tx_compnt_amt_1: taxAmt };
        }),
      };
    });
    setExpandedRowIds((prev) => ({ ...prev, [parentDetailId]: true }));
  };

  const removeChildRow = (childId: string, targetDetailId?: string) => {
    const parentDetailId = targetDetailId || selectedDetail?.id;
    if (!parentDetailId) return;
    setForm((current) => {
      const rows = ((current.children[parentDetailId] || []) as TransactionChildRow[])
        .filter((row) => row.id !== childId)
        .map((row, index) => ({ ...row, dtl_sr_no: index + 1 }));
      const childTotal = rows.reduce((sum, row) => sum + (Number(row.amount) || 0), 0);
      return {
        ...current,
        children: { ...current.children, [parentDetailId]: rows },
        detail: current.detail.map((d) => {
          if (d.id !== parentDetailId) return d;
          const lineTaxCode = d.tx_compntcat_code_1 || current.tx_compntcat_code_1;
          const dynamicRate = getTaxPercForCode(lineTaxCode, d.tx_compnt_perc_1);
          const isTaxable = (d.tx_compnt_1_expmt || current.tx_compnt_1_expmt) === "S";
          const taxAmt = isTaxable ? Number(((childTotal * dynamicRate) / 100).toFixed(4)) : 0;
          return { ...d, amount: childTotal, tx_compnt_perc_1: isTaxable ? dynamicRate : 0, tx_compnt_amt_1: taxAmt };
        }),
      };
    });
    setExpandedRowIds((prev) => ({ ...prev, [parentDetailId]: true }));
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!form.doc_date) return setError("Doc Date is required");
    if (!form.div_code) return setError("Division is required");
    if (!form.inv_no) return setError("Invoice No is required");
    if (!form.ac_code) return setError("Account is required");
    if (!form.curr_code) return setError("Currency is required");
    if (!form.ex_rate) return setError("Exchange Rate is required");
    // Character limit validations
    // if (form.inv_no && form.inv_no.length > 30) {
    //   return setError("You have exceeded the character limit for Invoice No.");
    // }
    // if (form.ref_no && form.ref_no.length > 30) {
    //   return setError("You have exceeded the character limit for Ref No.");
    // }
    // if (form.party_address && form.party_address.length > 250) {
    //   return setError("You have exceeded the character limit for Address (max 250 characters).");
    // }
    // if (form.party_phone && form.party_phone.length > 30) {
    //   return setError("You have exceeded the character limit for Phone (max 30 characters).");
    // }
    // if (form.party_fax && form.party_fax.length > 30) {
    //   return setError("You have exceeded the character limit for Fax (max 30 characters).");
    // }
    // if (form.remarks && form.remarks.length > 250) {
    //   return setError("You have exceeded the character limit for Remarks.");
    // }

    for (const [f, l] of Object.entries(HEADER_LIMITS)) {
      const v = String((form as Record<string, unknown>)[f] ?? "");
      if (l && v.length > l.max) {
        return setError(`You have exceeded the character limit for ${l.label}.`);
      }
    }
    if (form.party_phone && form.party_phone.trim() && !isValidPhoneNumber(form.party_phone)) {
      return setError("Phone must contain numbers only.");
    }
    if (form.party_fax && form.party_fax.trim() && !isValidPhoneNumber(form.party_fax)) {
      return setError("Fax must contain numbers only.");
    }

    if (!form.detail || form.detail.length === 0) return setError("Kindly fill in the missing fields: Add at least one detail line.");

    // Check line character limits
    // for (const d of form.detail) {
    //   if (d.remarks && d.remarks.length > 250) {
    //     return setError(`You have exceeded the character limit for Remarks on Line #${d.serial_no || 1}.`);
    //   }
    // }

    const tooLong = form.detail.filter((d) => d.remarks && d.remarks.length > 250);
if (tooLong.length) {
  setInvalidLineIds(new Set(tooLong.map((d) => d.id)));
  return setError(`You have exceeded the character limit for Remarks on Line #${tooLong[0].serial_no || 1}.`);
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
              if (!c.inv_no?.trim()) missingFields.push("Invoice No");
              const outstanding = Number(c.c_bal_amt_org != null ? c.c_bal_amt_org : c.inv_amt || 0);
              const maxAllowed = editMode ? Math.max(outstanding, Number(c.amount || 0)) : outstanding;
              if (maxAllowed > 0 && amt > maxAllowed + 0.001) {
                missingFields.push(`Allocated Amount cannot exceed Outstanding Balance of ${maxAllowed.toFixed(3)}`);
              }
            }
          }

          if (missingFields.length > 0) {
            setExpandedRowIds((prev) => ({ ...prev, [d.id]: true }));
            setSelectedDetailId(d.id);
            setInvalidChildRowIds(new Set([c.id]));
            setInvalidChildFields({ [c.id]: missingFields });
            return setError(
              `Kindly fill in the missing fields: ${missingFields.join(" and ")} in Allocation row #${rowNum} on Line #${d.serial_no || 1}.`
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
      await upsertBulkAccountEntryApi(bulkPayload);
      await onSaved(editMode ? "Document updated successfully" : "Document created successfully");
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Unable to save document");
    } finally {
      setSaving(false);
    }
  };

  const fetchOutstanding = async (invNo: string, acCode?: string) => {
    try {
      const resolvedAc = acCode || ((docType === "CN" || docType === "DN") ? form.ac_code : undefined);
      console.log("fetchOutstanding called", { div: form.div_code, invNo, acCode: resolvedAc, docType });
      const response = await getFinanceOutstanding(form.div_code, invNo, resolvedAc, docType, editMode ? form.doc_no : undefined);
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
    const partyAcCode = (docType === "CN" || docType === "DN")
      ? (form.ac_code || parentDetail?.ac_code)
      : (parentDetail?.ac_code || form.ac_code);
    void fetchOutstanding(invNo, partyAcCode).then((data) => {
      const balance = data?.balances?.[0];
      if (!balance || balance.error || (balance as any).is_cancelled || !(balance.original_amount > 0)) {
        const errMsg = balance?.error || (balance as any)?.is_cancelled
          ? (balance?.error || `Invoice "${invNo}" is CANCELLED and has no open balance.`)
          : `Invoice "${invNo}" not found for account ${partyAcCode || ""}.`;
        setError(errMsg);
        // If invoice is not found or does not belong to this account, clear invalid invoice amount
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
        const rows = ((current.children[parentDetailId] || []) as TransactionChildRow[]).map((row) =>
          row.id === childId
            ? {
                ...row,
                inv_no: balance.inv_no || row.inv_no,
                ref_no: balance.doc_no || (balance as any).ref_no || row.ref_no || "",
                inv_amt: balance.original_amount,
                c_bal_amt_org: balance.outstanding_amount,
              }
            : row,
        );
        return { ...current, children: { ...current.children, [parentDetailId]: rows } };
      });
    });
  };

  const [showHeaderDetails, setShowHeaderDetails] = useState(true);
  const [showAllColumns, setShowAllColumns] = useState(true);

  return (
    <form
      data-header-expanded={showHeaderDetails}
      className={`payment-workbench commercial-editor commercial-document-workbench grid h-screen
    ${isCancelled ? "grid-rows-[auto_auto_minmax(0,1fr)] is-cancelled" : "grid-rows-[auto_minmax(0,1fr)]"}`}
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
            title={DOCUMENT_META[docType].title}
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
            <Button
            disabled={disabled || loading || form.detail.length === 0 || hasInvoiceExceedError}
            title={hasInvoiceExceedError ? "Amount is greater than outstanding" : undefined}
            type="submit"
          >
            <Save size={15} /> {saving ? "Saving..." : "Save"}
          </Button>
            <Button
              disabled={saving}
              aria-label="Close"
              type="button"
              variant="secondary"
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


      <CardContent className="commercial-editor-body min-h-0 overflow-auto p-3">
        {loading ? (
          <div className="grid min-h-[420px] place-items-center text-sm text-muted-foreground">Loading document...</div>
        ) : (
          <div className="commercial-editor-sections grid gap-3">
            <AutoDismissAlert notice={error ? { type: "error", message: error } : null} onClose={() => setError("")} />
            {!showHeaderDetails ? (
              <div className="commercial-header-compact-summary flex items-center justify-between gap-3 px-3 py-1.5 bg-blue-50/70 border border-blue-200/80 rounded-md text-xs mb-3">
                <div className="flex items-center gap-4 flex-wrap text-slate-700">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="font-semibold text-[#00378C]">Doc Date:</span>
                    <span className="font-medium">{formatDate(form.doc_date)}</span>
                  </span>
                  {form.inv_no && (
                    <span className="inline-flex items-center gap-1.5">
                      <span className="font-semibold text-[#00378C]">Inv No:</span>
                      <span className="font-medium">{form.inv_no}</span>
                    </span>
                  )}
                  {form.inv_date && (
                    <span className="inline-flex items-center gap-1.5">
                      <span className="font-semibold text-[#00378C]">Inv Date:</span>
                      <span className="font-medium">{formatDate(form.inv_date)}</span>
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1.5 truncate">
                    <span className="font-semibold text-[#00378C]">{docType === "CN" ? "Customer" : "Supplier"}:</span>
                    <span className="font-medium truncate">{form.ac_name || form.ac_code || "Not selected"}</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="font-semibold text-[#00378C]">Currency:</span>
                    <span className="font-medium">{form.curr_code || "-"} ({Number(form.ex_rate || 1).toFixed(4)})</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="font-semibold text-[#00378C]">Tax:</span>
                    <span className="font-medium">{financeTaxLabel(form.tx_compnt_1_expmt, taxLabels)}</span>
                  </span>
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
              <div className="commercial-header-shell flex flex-col gap-1.5 mb-3">
                <div className="rounded-md border-2 border-gray-100 bg-card overflow-hidden">
                  <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1.35fr)_minmax(0,1.05fr)_minmax(0,0.95fr)] gap-1.5 p-1.5 items-stretch">
                    {/* ══ COLUMN 1: Customer Details (CN) / Supplier Details (DN) ══ */}
                    <div className="flex flex-col gap-1.5">
                      <HeaderBlock
                        label={docType === "CN" ? "Customer Details" : "Supplier Details"}
                        icon={docType === "CN" ? <User size={11} /> : <Building2 size={11} />}
                        gridCols="grid-cols-2"
                        grow
                      >
                        <div className="col-span-2">
                          <LookupField
                            label={docType === "CN" ? "Customer *" : "Supplier *"}
                            value={form.ac_code}
                            displayValue={form.ac_name ? `${form.ac_code} - ${form.ac_name}` : form.ac_code}
                            columns={[{ field: "ac_code", header: "Code" }, { field: "ac_name", header: "Name" }]}
                            valueField="ac_code"
                            displayFields={["ac_code", "ac_name", "curr_code"]}
                            loadOptions={() => getDynamicLookup({
                              parameter: "Account_AC_CODE_Serach_HDR",
                              code1: user?.company_code,
                              code2: "H",
                              code3: form.doc_type,
                              code4: form.div_code
                            })}
                            disabled={disabled || !form.div_code}
                            onQuickAdd={() => {
                              setQuickAddModal({
                                open: true,
                                accountType: docType === "CN" ? "customer" : "supplier",
                                targetDetailId: null,
                              });
                            }}
                            quickAddTooltip={docType === "CN" ? "Quick Add Customer Account" : "Quick Add Supplier Account"}
                            onChange={async (value, row) => {
                              const r = row || {} as Record<string, unknown>;
                              const get = (k: string) => text(r[k] ?? r[k.toUpperCase()] ?? r[k.toLowerCase()] ?? "");
                              const newCurrCode = get("curr_code");
                              let newExRate = form.ex_rate;
                              if (newCurrCode) {
                                try {
                                  const currRows = await getDynamicFinanceLookup({
                                    parameter: "Account_Currency_CODE_Serach",
                                    code1: user?.company_code || "",
                                  });
                                  const match = currRows.find(
                                    (rec: Record<string, unknown>) =>
                                      String(rec["curr_code"] ?? "").toUpperCase() === newCurrCode.toUpperCase()
                                  );
                                  if (match) {
                                    const rate = Number(getLookupValue(match, "ex_rate") || (match as any)?.ex_rate || 0);
                                    if (rate > 0) newExRate = rate;
                                  }
                                } catch {}
                              }
                              setForm((current) => ({
                                ...current,
                                ac_code: value,
                                ac_name: text(getLookupValue(row || {}, "ac_name")),
                                curr_code: newCurrCode || current.curr_code,
                                ex_rate: newExRate,
                                party_address: get("address") || current.party_address,
                                party_phone: get("phone") || current.party_phone,
                                party_fax: get("fax") || current.party_fax,
                              }));
                              if ((docType === "CN" || docType === "DN") && value) {
                                const cheque: Record<string, unknown> = await getCheque(value).catch(() => ({}));
                                setForm((current) => ({
                                  ...current,
                                  cheque_no: text(cheque.cheque_no ?? cheque.CHEQUE_NO ?? current.cheque_no),
                                }));
                                form.detail.forEach((d) => {
                                  if (d.child_table === "invoice") {
                                    void loadChildrenForDetail(d, value);
                                  }
                                });
                              }
                            }}
                          />
                        </div>

                        <CField label="Address" className="col-span-2" error={limitErr("party_address")}>
                          <Input
                            {...limitProps("party_address")}
                            placeholder="Address"
                            disabled={disabled}
                            value={form.party_address || ""}
                            className={`h-7 text-xs ${form.party_address && form.party_address.length > 250 ? "!border-rose-500 !ring-rose-400" : ""}`}
                            onChange={(event) => updateField("party_address", event.target.value)}
                          />
                        </CField>

                        <CField label="Phone" className="col-span-1" error={limitErr("party_phone") || (form.party_phone && !isValidPhoneNumber(form.party_phone) ? "Must contain numbers only" : undefined)}>
                          <Input
                            {...limitProps("party_phone")}
                            type="tel"
                            placeholder="Phone"
                            disabled={disabled}
                            value={form.party_phone || ""}
                            className={`h-7 text-xs ${((form.party_phone && form.party_phone.length > 30) || (form.party_phone && !isValidPhoneNumber(form.party_phone))) ? "!border-rose-500 !ring-rose-400" : ""}`}
                            onChange={(event) => updateField("party_phone", sanitizePhoneNumber(event.target.value))}
                          />
                        </CField>

                        <CField label="Fax" className="col-span-1" error={limitErr("party_fax") || (form.party_fax && !isValidPhoneNumber(form.party_fax) ? "Must contain numbers only" : undefined)}>
                          <Input
                            {...limitProps("party_fax")}
                            type="tel"
                            placeholder="Fax"
                            disabled={disabled}
                            value={form.party_fax || ""}
                            className={`h-7 text-xs ${((form.party_fax && form.party_fax.length > 30) || (form.party_fax && !isValidPhoneNumber(form.party_fax))) ? "!border-rose-500 !ring-rose-400" : ""}`}
                            onChange={(event) => updateField("party_fax", sanitizePhoneNumber(event.target.value))}
                          />
                        </CField>
                      </HeaderBlock>
                    </div>

                    {/* ══ COLUMN 2: Document Details ══ */}
                    <div className="flex flex-col gap-1.5">
                      <HeaderBlock label="Document Details" icon={<FileText size={11} />} gridCols="grid-cols-2" grow>
                        <CField label="Doc Date" required className="col-span-1">
                          <BiscDatePicker compact disabled={disabled} value={dateInput(form.doc_date)} onChange={(val) => updateField("doc_date", val)} />
                        </CField>

                        {(docType === "CN" || docType === "DN") && (
                          <div className="col-span-1">
                            <LookupField
                              label="Inv No"
                              required
                              placeholder={form.ac_code ? "Select or enter invoice..." : "Select party first"}
                              value={form.inv_no || ""}
                              displayValue={form.inv_no || ""}
                              columns={[
                                { field: "inv_no", header: "Inv / Ref No", width: 140 },
                                { field: "inv_date", header: "Date", width: 95 },
                                { field: "doc_type", header: "Type", width: 55 },
                                { field: "amount", header: "Amount", width: 90 },
                                { field: "remarks", header: "Remarks", width: 180 },
                              ]}
                              valueField="inv_no"
                              displayFields={["inv_no", "inv_date", "doc_type"]}
                              allowCustomValue
                              disabled={disabled || !form.ac_code}
                              loadOptions={async (query?: string) => {
                                if (!form.ac_code) return [];
                                try {
                                  const res = await api.get<{ success: boolean; data?: { tableData?: any[] } | any[] }>(
                                    `/api/finance/party_invoices`,
                                    {
                                      params: {
                                        code: form.ac_code,
                                        doc_type: docType,
                                        div_code: form.div_code,
                                        search: query,
                                        limit: 100,
                                      },
                                    }
                                  );
                                  const list = (Array.isArray(res.data?.data) ? res.data.data : res.data?.data?.tableData) || [];
                                  return list;
                                } catch (e) {
                                  console.warn("Failed to load party invoices:", e);
                                  return [];
                                }
                              }}
                              onChange={(val, row) => {
                                updateField("inv_no", val);
                                if (row && row.inv_date) {
                                  updateField("inv_date", dateInput(row.inv_date));
                                }
                                if (row && row.doc_no && !form.ref_no) {
                                  updateField("ref_no", String(row.doc_no));
                                }
                                if (row && row.remarks && (!form.remarks || form.remarks.trim() === "")) {
                                  updateField("remarks", `${docType === "CN" ? "Credit Note" : "Debit Note"} against Inv# ${val} - ${row.remarks}`);
                                }
                              }}
                            />
                          </div>
                        )}

                        {(docType === "CN" || docType === "DN") && (
                          <CField label="Inv Date" className="col-span-1">
                            <BiscDatePicker compact disabled={disabled} value={dateInput(form.inv_date)} onChange={(val) => updateField("inv_date", val)} />
                          </CField>
                        )}

                        {docType !== "CR" && (
                          <div className="col-span-1">
                            <LookupField
                              label="Bank Account"
                              value={form.bank_ac_code || ""}
                              displayValue={form.bank_ac_name ? `${form.bank_ac_code} - ${form.bank_ac_name}` : form.bank_ac_code}
                              columns={[{ field: "bank_ac_code", header: "Code" }, { field: "bank_ac_name", header: "Name" }]}
                              valueField="bank_ac_code"
                              displayFields={["bank_ac_code", "bank_ac_name"]}
                              loadOptions={() => getDynamicLookup({
                                parameter: 'BANK_CODE_SETTINGS_BANK_SEARCH', code1: user?.company_code
                              })}
                              disabled={disabled || !form.div_code}
                              onChange={(value, row) => setForm((current) => ({ ...current, bank_ac_code: value, bank_ac_name: text(getLookupValue(row || {}, "bank_ac_name")) }))}
                            />
                          </div>
                        )}

                        {/* Remarks: Wide textarea across entire bottom of Document Details */}                       
<CField
  label="Remarks"
  className="col-span-2"
  error={limitErr("remarks")}
>
  <div className="w-full">
    <textarea
      className={`h-[68px] w-full resize-none rounded-md border border-input bg-background px-2 py-1 text-xs ${
        limitErr("remarks")
          ? "!border-rose-500 !ring-rose-400"
          : ""
      }`}
      disabled={disabled}
      value={form.remarks || ""}
      maxLength={250}
      placeholder="Remarks / Notes"
      onFocus={() => setRemarksFocus(true)}
      onBlur={() => setRemarksFocus(false)}
      onChange={(event) =>
        updateField("remarks", event.target.value)
      }
    />

    {remarksFocus && !disabled && (
      <div className="mt-1 w-fit min-w-[200px] rounded-lg bg-[#00378C] px-3 py-1.5 font-mono text-[11px] text-white shadow-lg">
        {(form.remarks || "").length} / 250 characters (
        {250 - (form.remarks || "").length} left)
      </div>
    )}
  </div>
</CField>

                      </HeaderBlock>
                    </div>

                    {/* ══ COLUMN 3: Currency & Exchange Rate + Tax Details ══ */}
                    <div className="flex flex-col gap-1.5">
                      {/* Card 1: Currency & Exchange Rate */}
                      <HeaderBlock label="Currency & Exchange Rate" icon={<Coins size={11} />} gridCols="grid-cols-[1.3fr_1fr]">
                        <div>
                          <LookupField
                            label="Currency *"
                            required
                            enforceRequired
                            value={form.curr_code}
                            displayValue={form.curr_name ? `${form.curr_code} - ${form.curr_name}` : form.curr_code}
                            columns={[{ field: "curr_code", header: "Code" }, { field: "curr_name", header: "Name" }]}
                            valueField="curr_code"
                            displayFields={["curr_code", "curr_name"]}
                            loadOptions={() => getDynamicLookup({
                              parameter: "Account_Currency_CODE_Serach",
                              code1: user?.company_code,
                              loginid: user?.loginid || user?.username || "ADMIN"
                            })}
                            disabled={disabled}
                            onChange={(value, row) => {
                              const newRate = Number(
                                getLookupValue(row || {}, "ex_rate") ||
                                (row as any)?.ex_rate ||
                                (row as any)?.EX_RATE ||
                                1
                              );
                              const validRate = Number.isFinite(newRate) && newRate > 0 ? newRate : 1;
                              const currName = text(getLookupValue(row || {}, "curr_name"));
                              setForm((current) => ({
                                ...current,
                                curr_code: value,
                                curr_name: currName,
                                ex_rate: validRate,
                                detail: current.detail.map((d) =>
                                  !d.curr_code || d.curr_code === current.curr_code
                                    ? {
                                        ...d,
                                        curr_code: value,
                                        curr_name: currName,
                                        ex_rate: validRate,
                                        lcur_amount: Math.abs(Number(d.amount || 0)) * validRate * Number(d.sign_ind || 1),
                                      }
                                    : d
                                ),
                              }));
                            }}
                          />
                        </div>

                        <CField label="Ex Rate" required>
                          <Input
                            disabled={disabled}
                            required
                            type="number"
                            step="0.0001"
                            className="h-7 text-xs"
                            value={Number.isFinite(form.ex_rate) ? form.ex_rate.toFixed(6) : ""}
                            onChange={(event) => updateField("ex_rate", Number(event.target.value || 1))}
                          />
                        </CField>
                      </HeaderBlock>

                      {/* Card 2: Tax Details */}
                      <HeaderBlock label="Tax Details" icon={<Receipt size={11} />} gridCols="grid-cols-[105px_1fr]" grow>
                        <CField label="Tax Type">
                          <Select
                            className="h-7 text-xs"
                            disabled={disabled}
                            value={form.tx_compnt_1_expmt || "N"}
                            onChange={(event) => {
                              const taxType = event.target.value;
                              setForm((current) => {
                                const currentTaxCode = current.tx_compntcat_code_1;
                                const defaultRate = getTaxPercForCode(currentTaxCode, 0);
                                return {
                                  ...current,
                                  tx_compnt_1_expmt: taxType,
                                  detail: current.detail.map((d) => {
                                    const lineTaxCode = d.tx_compntcat_code_1 || currentTaxCode;
                                    const rate = getTaxPercForCode(lineTaxCode, d.tx_compnt_perc_1 || defaultRate);
                                    const taxPerc = taxType === "S" ? rate : 0;
                                    const taxAmt = taxType === "S" ? Number(((Number(d.amount || 0) * taxPerc) / 100).toFixed(4)) : 0;
                                    return {
                                      ...d,
                                      tx_compnt_1_expmt: taxType,
                                      tx_compnt_perc_1: taxPerc,
                                      tx_compnt_amt_1: taxAmt,
                                    };
                                  }),
                                };
                              });
                            }}
                          >
                            <option value="N">{taxLabels.N}</option>
                            <option value="S">{taxLabels.S}</option>
                            <option value="Z">{taxLabels.Z}</option>
                            <option value="E">{taxLabels.E}</option>
                          </Select>
                        </CField>

                        <div className="col-span-1">
                          <LookupField
                            label="Tax Category"
                            popoverWidth={420}
                            placeholder="Tax code"
                            value={form.tx_compntcat_code_1 || ""}
                            displayValue={getTaxCatDisplayName(form.tx_compntcat_code_1, form.tx_compntcat_name_1)}
                            columns={[
                              { field: "tx_compntcat_code", header: "Category Code" },
                              { field: "tx_compntcat_name", header: "Category Name" },
                            ]}
                            valueField="tx_compntcat_code"
                            displayFields={["tx_compntcat_code", "tx_compntcat_name"]}
                            loadOptions={loadTaxOptions}
                            disabled={disabled}
                            onChange={(value, row) => {
                              const r = (row || {}) as Record<string, unknown>;
                              const catName = text(getLookupValue(r, "tx_compntcat_name"));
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

                              if (valStr && perc > 0) {
                                setTaxRateMap((prev) => ({ ...prev, [valStr]: perc }));
                              }

                              setForm((current) => ({
                                ...current,
                                tx_compntcat_code_1: value,
                                tx_compntcat_name_1: catName,
                                tx_compnt_1_expmt: determinedTaxType,
                                detail: current.detail.map((d) => {
                                  const lineAmt = Number(d.amount || 0);
                                  const taxAmt = determinedTaxType === "S" ? Number(((lineAmt * perc) / 100).toFixed(4)) : 0;
                                  return {
                                    ...d,
                                    tx_compntcat_code_1: value,
                                    tx_compnt_1_expmt: determinedTaxType,
                                    tx_compnt_perc_1: perc,
                                    tx_compnt_amt_1: taxAmt,
                                  };
                                }),
                              }));
                            }}
                          />
                        </div>
                      </HeaderBlock>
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
                <table className={`finance-lines-table finance-detail-table w-full text-xs ${showAllColumns ? "min-w-[2140px]" : "min-w-full"}`}>
                  <thead className="sticky top-0 bg-[#00378C] text-xs font-semibold text-white shadow-sm z-10">
                    <tr>
                      <th className="finance-sticky-col finance-col-no px-2 py-2 text-left text-white">No</th>
                      <th className="finance-sticky-col finance-col-account px-2 py-2 text-left text-white">Account</th>
                      <th className="px-2 py-2 text-center text-white w-[110px]">Allocations</th>
                      <th className="px-2 py-2 text-left text-white w-[320px] min-w-[280px]">Description</th>
                      <th className="w-18 min-w-[55px] px-2 py-2 text-right text-white">Qty</th>
                      <th className="w-24 min-w-[95px] px-2 py-2 text-right text-white">Rate</th>
                      {showAllColumns && <th className="px-2 py-2 text-left text-white">Currency</th>}
                      {showAllColumns && <th className="px-2 py-2 text-left text-white">Ex Rate</th>}
                      <th className="finance-amount-cell px-2 py-2 text-right text-white w-28 min-w-[110px]">Amount</th>
                      <th className="px-2 py-2 text-center text-white w-24">Cr/Dr</th>
                      {showAllColumns && <th className="px-2 py-2 text-left text-white">Tax Code</th>}
                      {showAllColumns && <th className="px-2 py-2 text-left text-white">Tax Type</th>}
                      <th className="finance-th-tax px-2 py-2 text-right w-16 min-w-[55px]">Tax %</th>
                      <th className="finance-th-tax finance-amount-cell px-2 py-2 text-right w-24 min-w-[100px]">Tax Amt</th>
                      {showAllColumns && <th className="px-2 py-2 text-left text-white w-28 min-w-[110px]">Job No</th>}
                      {showAllColumns && <th className="finance-th-base-amt finance-amount-cell px-2 py-2 text-right w-32 min-w-[110px]">Base Amount</th>}
                      <th className="finance-sticky-col-right px-1 py-2 text-center w-[76px] min-w-[76px] max-w-[76px]">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {form.detail.length === 0 ? (
                      <tr><td className="px-3 py-8 text-center text-muted-foreground" colSpan={showAllColumns ? 17 : 11}>No detail lines yet — click "Add Line" to get started</td></tr>
                    ) : filteredDetail.length === 0 ? (
                      <tr><td className="px-3 py-8 text-center text-muted-foreground" colSpan={showAllColumns ? 17 : 11}>No lines match "<strong>{lineSearch}</strong>"</td></tr>
                    ) : filteredDetail.map((detail) => (
                      <>
                        <tr className={`${selectedDetail?.id === detail.id ? "bg-blue-50/70 border-l-4 border-l-[#00378C]" : "odd:bg-muted/10"} border-t border-slate-200 transition-colors hover:bg-blue-50/40`} key={detail.id}>
                          <td className="finance-sticky-col finance-col-no px-2 py-1 text-xs">{detail.serial_no}</td>
                          <td className="finance-sticky-col finance-col-account finance-account-cell w-[260px] max-w-[260px] px-2 py-1">
                            <div className={`w-full max-w-[460px] truncate ${invalidLineIds.has(detail.id) && !detail.ac_code?.trim() ? "ring-2 ring-rose-400 rounded-md" : ""}`}>
                              <LookupField
                                label="Detail Account"
                                compact
                                placeholder="A/c code"
                                value={detail.ac_code}
                                displayValue={detail.ac_name ? `${detail.ac_code} - ${detail.ac_name}` : detail.ac_code}
                                columns={[{ field: "ac_code", header: "Code" }, { field: "ac_name", header: "Name" }]}
                                valueField="ac_code"
                                displayFields={["ac_code", "ac_name", "curr_code", "exp_type_code"]}
                                loadOptions={() => getDynamicLookup({
                                  parameter: "Account_AC_CODE_Serach_HDR",
                                  code1: user?.company_code,
                                  code2: "D",
                                  code3: form.doc_type,
                                  code4: form.div_code
                                })}
                                disabled={disabled}
                                onQuickAdd={() => {
                                  setQuickAddModal({
                                    open: true,
                                    accountType: "general",
                                    targetDetailId: detail.id,
                                  });
                                }}
                                quickAddTooltip="Quick Add Account"
                                onChange={(value, row) => {
                                  void selectDetailAccount(detail, value, row);
                                  if (value) {
                                    void getAccountLiveBalance(value, form.div_code)
                                      .then((b) => { if (b) setAccountBalances((p) => ({ ...p, [value]: { formatted: b.formatted, sign: b.sign } })); })
                                      .catch(() => {});
                                  }
                                }}
                              />
                            </div>
                          </td>
                          <td className="px-2 py-1 text-center whitespace-nowrap">
                            {detail.ac_code ? (
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedDetailId(detail.id);
                                  toggleRowExpanded(detail.id);
                                }}
                                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold transition-all cursor-pointer shadow-2xs ${
                                  expandedRowIds[detail.id]
                                    ? "bg-[#00378C] text-white"
                                    : (form.children[detail.id] || []).length > 0
                                      ? "bg-blue-50 text-[#00378C] border border-blue-300 hover:bg-blue-100"
                                      : "bg-slate-100 text-slate-600 border border-slate-200 hover:bg-slate-200"
                                }`}
                                title={expandedRowIds[detail.id] ? "Collapse allocation" : "Expand allocation details"}
                              >
                                {expandedRowIds[detail.id] ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
                                <span>
                                  {detail.child_table === "invoice"
                                    ? `Inv (${(form.children[detail.id] || []).length})`
                                    : detail.child_table === "job"
                                      ? `Job (${(form.children[detail.id] || []).length})`
                                      : detail.child_table === "expense"
                                        ? `Exp (${(form.children[detail.id] || []).length})`
                                        : (form.children[detail.id] || []).length > 0
                                          ? `Alloc (${(form.children[detail.id] || []).length})`
                                          : "+ Alloc"}
                                </span>
                              </button>
                            ) : (
                              <span className="text-xs text-muted-foreground">-</span>
                            )}
                          </td>
                          <td className="w-[320px] min-w-[280px] max-w-[480px] px-1 py-1">
                            <Textarea maxLength={250}
                              disabled={disabled}
                              className={`commercial-line-description w-[320px] min-w-[280px] ${detail.remarks && detail.remarks.length > 250 ? "!border-rose-500 !ring-rose-400" : ""}`}
                              title={detail.remarks && detail.remarks.length > 250 ? `Character limit exceeded (${detail.remarks.length}/250)` : (detail.remarks || "")}
                              rows={2}
                              value={detail.remarks || ""}
                              onChange={(event) => updateDetail(detail.id, { remarks: event.target.value })}
                              placeholder="Line remarks"
                            />
                          </td>
                          <td className="w-18 min-w-[55px] px-1 py-1">
                            <Input
                              disabled={disabled}
                              className="commercial-number-input finance-money-input text-right font-medium"
                              type="number"
                              step="0.0001"
                              placeholder="1"
                              value={detail.qty ?? 1}
                              onChange={(event) => {
                                const newQty = Number(event.target.value || 0);
                                const rate = Number(detail.price ?? (detail.amount && Number(detail.qty || 1) > 0 ? Number(detail.amount) / Number(detail.qty || 1) : 0));
                                const newAmount = Number((newQty * rate).toFixed(getAppDecimals()));
                                const taxPerc = Number(detail.tx_compnt_perc_1 || 0);
                                const taxAmt = Number(((newAmount * taxPerc) / 100).toFixed(getAppDecimals()));
                                updateDetail(detail.id, {
                                  qty: newQty,
                                  amount: newAmount,
                                  tx_compnt_amt_1: taxAmt,
                                  lcur_amount: Number((newAmount * Number(detail.ex_rate || form.ex_rate || 1)).toFixed(getAppDecimals())),
                                });
                              }}
                            />
                          </td>
                          <td className="w-24 min-w-[95px] px-1 py-1">
                            <Input
                              disabled={disabled}
                              className="commercial-number-input finance-money-input text-right font-medium"
                              type="number"
                              step="0.001"
                              placeholder="0.000"
                              value={detail.price != null ? detail.price : (Number(detail.qty || 1) > 0 ? Number(((detail.amount || 0) / Number(detail.qty || 1)).toFixed(getAppDecimals())) : detail.amount || 0)}
                              onChange={(event) => {
                                const newRate = Number(event.target.value || 0);
                                const qty = Number(detail.qty ?? 1);
                                const newAmount = Number((qty * newRate).toFixed(getAppDecimals()));
                                const taxPerc = Number(detail.tx_compnt_perc_1 || 0);
                                const taxAmt = Number(((newAmount * taxPerc) / 100).toFixed(getAppDecimals()));
                                updateDetail(detail.id, {
                                  price: newRate,
                                  amount: newAmount,
                                  tx_compnt_amt_1: taxAmt,
                                  lcur_amount: Number((newAmount * Number(detail.ex_rate || form.ex_rate || 1)).toFixed(getAppDecimals())),
                                });
                              }}
                            />
                          </td>
                          {showAllColumns && (
                            <td className="w-[210px] px-2 py-1">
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
                                  parameter: "Account_Currency_CODE_Serach",
                                  code1: user?.company_code,
                                  loginid: user?.loginid || user?.username || "ADMIN"
                                })}
                                disabled={disabled}
                                onChange={(value, row) => updateDetail(detail.id, { curr_code: value, curr_name: text(getLookupValue(row || {}, "curr_name")), ex_rate: Number(row?.ex_rate ?? form.ex_rate ?? 1) })}
                              />
                            </td>
                          )}
                          {showAllColumns && (
                            <td className="w-40 px-2 py-1">
                              <Input className="finance-money-input" disabled={disabled} type="number" step="0.0001" value={Number.isFinite(detail.ex_rate) ? detail.ex_rate.toFixed(6) : ""} onChange={(event) => updateDetail(detail.id, { ex_rate: Number(event.target.value || 1) })} />
                            </td>
                          )}
                          <td className="finance-amount-cell w-28 min-w-[110px] px-2 py-1">
                            <div className="flex flex-col gap-1">
                              <Input
                                disabled={disabled}
                                type="number"
                                style={{ textAlign: "right" }}
                                step="0.001"
                                className={`commercial-number-input commercial-amount-input finance-money-input font-bold !text-slate-900 !bg-white border-slate-300 focus:!border-[#00378C] focus:!ring-1 focus:!ring-[#00378C]/20 !text-xs md:!text-[13px] text-right shadow-xs ${invalidLineIds.has(detail.id) && (!detail.amount || Number(detail.amount) <= 0) ? "!border-rose-500 !ring-rose-400" : ""}`}
                                value={Number(detail.amount || 0)}
                                onChange={(event) => {
                                  const newAmount = Number(event.target.value || 0);
                                  const qty = Number(detail.qty ?? 1);
                                  const newPrice = qty > 0 ? Number((newAmount / qty).toFixed(getAppDecimals())) : newAmount;
                                  const taxPerc = Number(detail.tx_compnt_perc_1 || 0);
                                  const taxAmt = Number(((newAmount * taxPerc) / 100).toFixed(getAppDecimals()));
                                  const childRows = (form.children[detail.id] || []) as TransactionChildRow[];
                                  if (detail.child_table === "invoice" && childRows.length > 0) {
                                    updateDetailAmount(detail.id, newAmount);
                                  } else {
                                    updateDetail(detail.id, {
                                      amount: newAmount,
                                      price: newPrice,
                                      tx_compnt_amt_1: taxAmt,
                                      lcur_amount: Number((newAmount * Number(detail.ex_rate || form.ex_rate || 1)).toFixed(getAppDecimals())),
                                    });
                                  }
                                }}
                              />
                              {(() => {
                                const childRows = (form.children[detail.id] || []) as TransactionChildRow[];
                                if (detail.child_table !== "invoice" || childRows.length === 0) return null;

                                const effectiveCeiling = childRows.reduce((sum, r) => {
                                  const outstanding = Number(r.c_bal_amt_org) || 0;
                                  const allocated = Number(r.amount) || 0;
                                  return sum + Math.max(outstanding, allocated);
                                }, 0);

                                return Number(detail.amount || 0) > effectiveCeiling + 0.001 ? (
                                  <span className="text-xs text-red-500">
                                    Amount exceeds total outstanding ({effectiveCeiling.toFixed(3)})
                                  </span>
                                ) : null;
                              })()}
                            </div>
                          </td>
                          <td className="w-24 px-2 py-1 text-center">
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
                            <td className="w-32 px-2 py-1">
                              <LookupField
                                label="Tax Code"
                                compact
                                placeholder="Tax code"
                                value={detail.tx_compntcat_code_1 || ""}
                                displayValue={detail.tx_compntcat_code_1 || ""}
                                columns={[
                                  { field: "tx_compntcat_code", header: "Code" },
                                  { field: "tx_compntcat_name", header: "Name" },
                                ]}
                                valueField="tx_compntcat_code"
                                displayFields={["tx_compntcat_code", "tx_compntcat_name"]}
                                loadOptions={loadTaxOptions}
                                disabled={disabled}
                                onChange={(value, row) => {
                                  const rateFromRow = row ? Number(getLookupValue(row, "tx_percnt") ?? getLookupValue(row, "tx_compnt_perc_1") ?? getLookupValue(row, "perc") ?? 0) : undefined;
                                  const dynamicRate = rateFromRow !== undefined ? rateFromRow : (taxRateMap[value] ?? 0);
                                  if (value && rateFromRow !== undefined) {
                                    setTaxRateMap((prev) => ({ ...prev, [value]: rateFromRow }));
                                  }
                                  const isTaxable = (detail.tx_compnt_1_expmt || form.tx_compnt_1_expmt) === "S";
                                  const taxPerc = isTaxable ? dynamicRate : 0;
                                  const taxAmt = isTaxable ? Number(((Number(detail.amount || 0) * taxPerc) / 100).toFixed(4)) : 0;
                                  updateDetail(detail.id, {
                                    tx_compntcat_code_1: value,
                                    tx_compnt_perc_1: isTaxable ? taxPerc : (detail.tx_compnt_perc_1 || 0),
                                    tx_compnt_amt_1: taxAmt,
                                  });
                                }}
                              />
                            </td>
                          )}
                          {showAllColumns && (
                            <td className="w-28 px-2 py-1">
                              <Select
                                disabled={disabled}
                                value={detail.tx_compnt_1_expmt || "N"}
                                onChange={(event) => {
                                  const taxType = event.target.value;
                                  const lineTaxCode = detail.tx_compntcat_code_1 || form.tx_compntcat_code_1;
                                  const rate = taxType === "S"
                                    ? (detail.tx_compnt_perc_1 && detail.tx_compnt_perc_1 > 0
                                        ? detail.tx_compnt_perc_1
                                        : getTaxPercForCode(lineTaxCode))
                                    : 0;
                                  const taxAmt = taxType === "S" ? Number(((Number(detail.amount || 0) * rate) / 100).toFixed(4)) : 0;
                                  updateDetail(detail.id, {
                                    tx_compnt_1_expmt: taxType,
                                    tx_compnt_perc_1: rate,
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
                          <td className="w-24 px-2 py-1"><Input disabled={disabled} className="commercial-number-input commercial-tax-perc-input finance-money-input text-right font-semibold" type="number" value={detail.tx_compnt_perc_1 ?? 0} onChange={(event) => {
                            const p = Number(event.target.value || 0);
                            const taxAmt = Number(((Number(detail.amount || 0) * p) / 100).toFixed(getAppDecimals()));
                            updateDetail(detail.id, { tx_compnt_perc_1: p, tx_compnt_amt_1: taxAmt });
                          }} /></td>
                          <td className="finance-amount-cell w-24 min-w-[100px] px-2 py-1"><Input className="commercial-number-input commercial-tax-amt-input finance-money-input font-bold text-right" disabled={disabled} type="number" style={{ textAlign: "right" }} value={detail.tx_compnt_amt_1 != null ? Number(detail.tx_compnt_amt_1).toFixed(getAppDecimals(form.curr_code)) : ""} onChange={(event) => updateDetail(detail.id, { tx_compnt_amt_1: Number(event.target.value || 0) })} /></td>
                          {showAllColumns && (
                            <td className="w-28 min-w-[110px] px-2 py-1"><Input className="w-28 min-w-[110px]" disabled={disabled} value={detail.job_no || ""} onChange={(event) => updateDetail(detail.id, { job_no: event.target.value })} /></td>
                          )}
                          {showAllColumns && (
                            <td className="finance-amount-cell w-32 min-w-[110px] px-2 py-1"><Input className="commercial-number-input commercial-base-amount-input finance-money-input font-bold !text-[#00378c] !bg-blue-50/50 border-blue-200 !text-xs md:!text-[13px]" disabled value={formatAmount(Math.abs(Number(detail.amount || 0) * Number(detail.ex_rate || form.ex_rate || 1)))} /></td>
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
                                onSetChildTable={(table) => updateDetail(detail.id, { child_table: table })}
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
                      </>
                    ))}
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
        description="This will mark the current document as cancelled."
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
    return <div className="grid min-h-[120px] place-items-center p-6 text-center text-sm text-muted-foreground">This detail account has no allocation table.</div>;
  }

  const headers =
    childTable === "invoice"
      ? ["No", "Invoice", "Invoice Date", "Invoice Amount", "Outstanding", "Amount", "Paid Amount", "Action"]
      : childTable === "job"
        ? ["No", "Job No", "Doc Ref", "Doc Ref 2", "Amount", "Action"]
        : ["No", "Expense typeCode", "Expense subtype Code", "Description", "Job No", "Amount", "Action"];

  const user = useAuth()

  return (
    <div className="max-h-[31vh] overflow-auto">
      <table className="w-full min-w-[1180px] text-sm">
        <thead className="sticky top-0 bg-primary text-xs text-primary-foreground">
          <tr>{headers.map((header) => <th className="px-2 py-2 text-left" key={header}>{header}</th>)}</tr>
        </thead>
        <tbody>
          {loading ? (
            <tr><td className="px-3 py-8 text-center text-muted-foreground" colSpan={headers.length}>Loading allocations...</td></tr>
          ) : rows.length === 0 ? (
            <tr><td className="px-3 py-8 text-center text-muted-foreground" colSpan={headers.length}>No allocation rows</td></tr>
          ) : rows.map((row) => (
            <tr className="border-t" key={row.id}>
              <td className="px-2 py-1 text-xs">{row.dtl_sr_no}</td>
              {childTable === "invoice" ? (
                <>
                  <td className="px-2 py-1">
                    <input
                      className="h-9 w-full rounded-md border bg-background px-3 py-1 text-sm"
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
                    <Input disabled={disabled} type="date" value={dateInput(row.inv_date)} onChange={(event) => onChange(row.id, { inv_date: event.target.value })} />
                  </td>
                  <td className="px-2 py-1"><Input disabled value={text(row.inv_amt)} /></td>
                  <td className="px-2 py-1"><Input disabled value={text(row.c_bal_amt_org)} /></td>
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
                      columns={[{ field: "job_no", header: "Job No" }, { field: "job_date", header: "Job Date" }, { field: "confrim_date", header: "Confirm Date" }, { field: "prin_code", header: "Principal Code" }]}
                      valueField="job_no"
                      displayFields={["job_no", "job_date", "confrim_date", "prin_code"]}
                      loadOptions={() => getDynamicLookup({
                        parameter: "AC_BP_BR_TR_TI_JOBDETAIL",
                        loginid: user?.user?.loginid ?? "",
                        code1: user?.user?.company_code ?? "",
                      })}
                      disabled={disabled}
                      onChange={(value) => onChange(row.id, { job_no: value })}
                    />
                  </td>
                  <td className="px-2 py-1"><Input disabled={disabled} value={text(row.doc_refno)} onChange={(event) => onChange(row.id, { doc_refno: event.target.value })} /></td>
                  <td className="px-2 py-1"><Input disabled={disabled} value={text(row.doc_refno_2)} onChange={(event) => onChange(row.id, { doc_refno_2: event.target.value })} /></td>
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
                  <td className="px-2 py-1"><Input disabled={disabled} value={text(row.exp_type_description)} onChange={(event) => onChange(row.id, { exp_type_description: event.target.value })} /></td>
                  <td className="px-2 py-1"><Input disabled={disabled} value={text(row.job_no)} onChange={(event) => onChange(row.id, { job_no: event.target.value })} /></td>
                </>
              )}
              <td className="w-32 px-2 py-1"><Input disabled={disabled} type="number" step="0.001" value={Number(row.amount || 0)} onChange={(event) => onChange(row.id, { amount: Number(event.target.value || 0) })} /></td>
              {childTable === "invoice" && <td className="w-32 px-2 py-1"><Input disabled value={Number(row.paid_amt || 0)} /></td>}
              <td className="px-2 py-1"><Button disabled={disabled} size="icon" type="button" variant="ghost" onClick={() => onRemove(row.id)}><X size={14} /></Button></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Field({ label, required, children, className, error }: { label: string; required?: boolean; children: ReactNode; className?: string; error?: string }) {
  const hasAsterisk = Boolean(label && /\*\s*$/.test(label));
  const cleanLabel = label ? label.replace(/\s*\*\s*$/, "") : "";
  const isRequired = Boolean(required || hasAsterisk);

  return (
    <label className={`field ${className || ""}`}>
      <span className="flex items-center justify-between">
        <span>
          {cleanLabel}
          {isRequired && <span className="ml-1 text-destructive font-bold" style={{ color: "#E24B4A" }}>*</span>}
        </span>
        {error && <span className="text-[11px] font-medium text-rose-500">{error}</span>}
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
    cheque_date: (docType === "CR" || docType === "CN" || docType === "DN") ? undefined : today(),
    detail: [],
    children: {},
    ...(docType === "CN" ? { ac_payee: "", files: [] } : {}),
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
    qty: 1,
    price: 0,
    amount: 0,
    sign_ind: docType === "CN" || docType === "CP" ? 1 : -1,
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
        : {
          exp_type_code: "",        // ← always empty, user must select
          exp_subtype_code: "",     // ← always empty
          exp_code: "",
          exp_type_description: "",
          job_no: "",
        }),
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
    exp_type_code: text(row.exp_type_code),           // "" if null/undefined
    exp_subtype_code: text(row.exp_subtype_code),     // "" if null/undefined
    exp_type_description: text(row.exp_type_description),
    exp_subtype_description: text(row.exp_subtype_description),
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
      ac_name: text(nested(raw, ["Account", "ac_name"]) ?? row.ac_name ?? row.ac_name_resolved ?? row.l4_name ?? row.l4_description),
      remarks: text(row.remarks),
      curr_code: text(row.curr_code),
      curr_name: text(nested(raw, ["Currency", "curr_name"]) ?? row.curr_name),
      ex_rate: Number(row.ex_rate || 1),
      qty: Number(row.qty ?? 1),
      price: row.price != null ? Number(row.price) : (Number(row.qty || 1) > 0 ? Number(((Number(row.amount || 0)) / Number(row.qty || 1)).toFixed(getAppDecimals())) : Number(row.amount || 0)),
      amount: Math.abs(Number(row.amount || 0)),
      sign_ind: Number(row.sign_ind || (docType === "CN" || docType === "CP" ? 1 : -1)) as 1 | -1,
      div_code: text(row.div_code),
      tx_compntcat_code_1: text(row.tx_compntcat_code_1),
      tx_cat_code: text(row.tx_cat_code),
      tx_compnt_1_expmt: text(row.tx_compnt_1_expmt),
      tx_compnt_lcuramt_1: numberOrNull(row.tx_compnt_lcuramt_1),
      tx_compnt_perc_1: numberOrNull(row.tx_compnt_perc_1),
      tx_compnt_amt_1: numberOrNull(row.tx_compnt_amt_1),
      job_no: text(row.job_no),
      dept_code: text(row.dept_code),
      dept_name: text(nested(raw, ["Department", "dept_name"]) ?? row.dept_name),
      lcur_amount: Number(row.lcur_amount || 0),
      child_table: table,
      child_code: "",
    } satisfies TransactionDetail;
  });
  const children = Object.fromEntries(
    detail.map((line) => [
      line.id,
      line.child_table
        ? ((childrenRaw[line.child_table] || [])
          .filter((child) => Number(lowerRecord(child).serial_no) === line.serial_no)
          .map((child, index) => mapChildRow(child, line, {
            doc_type: docType,
            doc_no: text(header.doc_no),
            doc_date: dateInput(header.doc_date),
            ac_code: text(header.ac_code),
            curr_code: text(header.curr_code),
            ex_rate: Number(header.ex_rate || 1),
            div_code: text(header.div_code),
            detail: [],
            children: {},
          } as TransactionHeader, docType, text(header.company_code), index + 1)))
        : [],
    ]),
  );

  return {
    doc_type: docType,
    doc_no: text(header.doc_no),
    doc_date: dateInput(header.doc_date),
    ac_code: text(header.ac_code),
    ac_name: text(nested(headerRaw, ["Account", "ac_name"]) ?? header.ac_name),
    bank_ac_code: text(header.bank_ac_code),
    bank_ac_name: text(nested(headerRaw, ["MS_AC_BANKCODE", "Account", "ac_name"]) ?? header.bank_ac_name),
    curr_code: text(header.curr_code),
    curr_name: text(nested(headerRaw, ["Currency", "curr_name"]) ?? header.curr_name),
    ex_rate: Number(header.ex_rate || 1),
    div_code: text(header.div_code),
    div_name: text(nested(headerRaw, ["Division", "div_name"]) ?? header.div_name),
    remarks: text(header.remarks),
    inv_no: text(header.ref_no),
    inv_date: dateInput(header.ref_date),
    cheque_bank: text(header.cheque_bank),
    ac_payee: text(header.ac_payee),
    canceled: text(header.canceled),
    party_address: text(header.party_address),
    party_phone: text(header.party_phone),
    party_fax: text(header.party_fax),
    tx_compntcat_code_1: text(header.tx_compntcat_code_1),
    tx_compntcat_name_1: text(nested(headerRaw, ["TaxCategory", "tx_compntcat_name"]) ?? header.tx_compntcat_name_1),
    tx_compnt_1_expmt: text(header.tx_compnt_1_expmt) || "N",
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
      const detail = {
        company_code: row.company_code || companyCode,
        doc_type: docType,
        doc_no: form.doc_no || row.doc_no || "1",
        serial_no: row.serial_no || index + 1,
        doc_date: form.doc_date,
        ac_code: row.ac_code,
        remarks: row.remarks || "",
        curr_code: form.curr_code,
        ex_rate: Number(row.ex_rate || form.ex_rate || 1),
        amount: Math.abs(Number(row.amount || 0)),
        sign_ind: row.sign_ind,
        tx_compntcat_code_1: row.tx_compntcat_code_1 || "11100",
        tx_compnt_1_expmt: row.tx_compnt_1_expmt || "N",
        tx_compnt_perc_1: row.tx_compnt_perc_1 ?? null,
        tx_compnt_amt_1: row.tx_compnt_amt_1 ?? null,
        tx_compnt_lcuramt_1: row.tx_compnt_lcuramt_1 ?? null,
        tx_cat_code: row.tx_cat_code || "",
        job_no: row.job_no || "",
        dept_code: row.dept_code || "",
        div_code: form.div_code,
        lcur_amount: Math.abs(Number(row.amount || 0)) * Number(row.ex_rate || form.ex_rate || 1) * Number(row.sign_ind || 1),
      };
      return detail as TransactionDetail;
    }),
    children: groupChildren(form),
  };

  delete (base as Record<string, unknown>).ac_name;
  delete (base as Record<string, unknown>).curr_name;
  delete (base as Record<string, unknown>).div_name;
  delete (base as Record<string, unknown>).bank_ac_name;

  if (docType !== "CN" && docType !== "CP") {
    delete base.ac_payee;
    delete base.files;
  }
  if (docType !== "DN") delete base.cheque_bank;
  if (docType === "CR" || docType === "CP" || docType === "CN" || docType === "DN") {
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
    inv_no: originalForm.inv_no ?? "",
    inv_date: originalForm.inv_date ?? "",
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

  const children = groupChildren(originalForm);
  return {
    header,
    details,
    invoiceDetails: children.invoice,
    expenseDetails: children.expense,
    jobDetails: children.job,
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
      delete cleaned.exp_type_description;
      delete cleaned.exp_subtype_description;
      cleaned.doc_type = form.doc_type;
      cleaned.doc_no = form.doc_no || cleaned.doc_no || "1";
      cleaned.inv_no = row.inv_no ?? cleaned.inv_no;
      cleaned.inv_date = row.inv_date ?? cleaned.inv_date;
      cleaned.serial_no = detail.serial_no;
      cleaned.dtl_sr_no = childIndex + 1;
      cleaned.doc_date = form.doc_date;
      cleaned.div_code = form.div_code;
      cleaned.ac_code = (table === "invoice" && (form.doc_type === "CN" || form.doc_type === "DN"))
        ? (form.ac_code || detail.ac_code)
        : (detail.ac_code || form.ac_code);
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

function getCurrencyDecimals(currCode?: string): number {
  if (currCode) {
    const c = String(currCode).trim().toUpperCase();
    if (c === "OMR" || c === "BHD" || c === "KWD") return 3;
    if (c === "SAR" || c === "AED" || c === "USD" || c === "EUR" || c === "INR" || c === "QAR") return 2;
  }
  return typeof window !== "undefined" && (window as any).__APP_DECIMALS__ != null ? Number((window as any).__APP_DECIMALS__) : 2;
}

function getAppDecimals(currCode?: string): number {
  return getCurrencyDecimals(currCode);
}
