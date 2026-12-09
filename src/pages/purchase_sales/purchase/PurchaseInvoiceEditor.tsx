import { ChevronDown, Download, Loader2, Paperclip, Printer, Save, Send, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Badge } from "../../../components/ui/Badge";
import { Button } from "../../../components/ui/Button";
import { CardContent, CardHeader } from "../../../components/ui/Card";
import { AutoDismissAlert } from "../../../components/ui/AutoDismissAlert";
import { getDynamicLookup, getLookupValue } from "../../../api/lookups"; // CHANGED: + getLookupValue
import { useAuth } from "../../../state/AuthContext";
import { toDateInputValue } from "../../hr/leaveEncashmentHelpers";

import {
  ActionKey,
  PO_DOC_TYPE,
  PROCESS,
  PurchaseConfig,
  PurchaseOrderEditorState,
  PurchaseOrderForm,
  PurchaseOrderLineRow,
  SendBackUserOption,
} from "./Purchaseordertypes";
import {
  amountBeforeDiscPrice,
  DiscAmountPercentage,
  DiscPrice,
  emptyForm,
  emptyLineRow,
  fetchPurchaseOrderDetail,
  fetchPurchaseOrderHeader,
  formatAmount,
  lineAmount,
  lineDiscPoPrice,
  lineDiscPrice,
  lineNetAmount,
  linePOAmount,
  lineTaxAmount,
  lineTaxpoAmount,
  lowerRecord,
  newId,
  numberOrZero,
  runWorkflow,
  text,
  TotalDiscAmount,
  Totalunitprice,

} from "./Purchaseorderutils";
import { PurchaseOrderHeaderForm } from "./Purchaseorderheaderform";
import { PurchaseOrderLinesTable } from "./Purchaseorderlinestable";
import { SendBackDialog } from "./Sendbackdialog";
import { RejectDialog } from "./Rejectdialog";
import { PurchaseInvoiceHeaderForm } from "./PurchaseInvoiceHeader";
import { PurchaseInvoiceLinesTable } from "./PurchaseInvoiceDeatils";
import { AttachmentDialog } from "../../../components/ui/AttachmentDialog";
import { PurchaseInvoicePrintDialog } from "./PurchaseInvoiceprintReports";
import { FinanceDocumentIdentity } from "../../../components/finance/FinanceDocumentIdentity";
import { createPortal } from "react-dom";
import {  getCompanyInfo, getPurchaseInvoiceReportExcel } from "../../../api/transactions";


export type { PurchaseOrderEditorState };

export function PurchaseInvoiceEditor({
  config,
  editor,
  isPendingTab,
  onClose,
  onSaved,
}: {
  config: PurchaseConfig;
  editor: PurchaseOrderEditorState;
  isPendingTab: boolean;
  onClose: () => void;
  onSaved: (message: string) => Promise<void>;
}) {
  const { user } = useAuth();
  const amountDecimals = Number.isInteger(user?.amount_decimal_nos)
    ? Math.min(Math.max(Number(user?.amount_decimal_nos), 0), 20)
    : 2;
  const priceDecimals = Number.isInteger(user?.price_decimal_nos)
    ? Math.min(Math.max(Number(user?.price_decimal_nos), 0), 20)
    : 2;
  const prevTaxType = useRef<string | null>(null);
  const editMode = editor?.mode === "edit";
  const [form, setForm] = useState<PurchaseOrderForm>(() => emptyForm(editor));
  const [rows, setRows] = useState<PurchaseOrderLineRow[]>(() => (editMode ? [] : [emptyLineRow(form.div_code)]));
  const [loading, setLoading] = useState(Boolean(editMode));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [flowLevelRunning, setFlowLevelRunning] = useState<number>(0);
  const [actionLoading, setActionLoading] = useState<ActionKey | null>(null);

  // ---- Send Back dialog state ----
  const [sendBackDialogOpen, setSendBackDialogOpen] = useState(false);
  const [sendBackUser, setSendBackUser] = useState("");
  const [sendBackUserName, setSendBackUserName] = useState("");
  const [attachmentOpen, setAttachmentOpen] = useState(false);
  const [printOpen, setPrintOpen] = useState(false);
  // const [attachmentOpen, setAttachmentOpen] = useState(false);
  const [sendBackUserLevel, setSendBackUserLevel] = useState<number>(0);
  const [sendBackReason, setSendBackReason] = useState("");
  const [sendBackError, setSendBackError] = useState("");
  const [sendBackUsers, setSendBackUsers] = useState<SendBackUserOption[]>([]);
  const [sendBackUsersLoading, setSendBackUsersLoading] = useState(false);
  const [discountEditType, setDiscountEditType] = useState<"amount" | "percent" | null>(null);
  const [showSubmitConfirm, setShowSubmitConfirm] = useState(false);
  const submitBtnRef = useRef<HTMLDivElement>(null);
  const [submitConfirmPos, setSubmitConfirmPos] = useState({ top: 0, right: 0 });

  // ---- Reject dialog state ----
  const [rejectDialogOpen, setRejectDialogOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState("");
  const [rejectError, setRejectError] = useState("");
  const [showHeaderDetails, setShowHeaderDetails] = useState(true);
  const totalUnitPrice = rows.reduce((sum, row) => sum + Totalunitprice(row), 0);

  // ADDED: tax category list (code / name / tx_percnt) - Tax % comes from here, not hardcoded
  const [taxCats, setTaxCats] = useState<any[]>([]);
  useEffect(() => {
    let alive = true;
    Promise.resolve(
      getDynamicLookup({ parameter: "DEBIT_NOTE_DROP_DOWN_TAX_CATEGORY", code1: user?.company_code })
    )
      .then((res: any) => {
        const list = Array.isArray(res) ? res : res?.data ?? [];
        if (alive) setTaxCats(list);
      })
      .catch(() => { });
    return () => { alive = false; };
  }, [user?.company_code]);

  // ADDED: only "S" (Std Tax) uses the category %, everything else is 0
  const resolveTaxPerc = (taxType?: string, catCode?: string): number => {
    if ((taxType || "N") !== "S") return 0;
    const cat = taxCats.find((c) => text(getLookupValue(c, "tx_cat_code")) === text(catCode));
    return cat ? numberOrZero(getLookupValue(cat, "tx_percnt")) : 0;
  };

  useEffect(() => {
    if (!editor) return;
    const initialForm = emptyForm(editor);
    prevTaxType.current = initialForm.tx_compnt_1_expmt || "";
    setForm(initialForm);
    setRows(editor.mode === "edit" ? [] : [emptyLineRow(initialForm.div_code)]);
    setError("");
    setLoading(editor.mode === "edit");
  }, [editor]);

useEffect(() => {
  if (!editor || editor.mode === "edit") return;
  let alive = true;
  const initialCurr = text(emptyForm(editor).curr_code);
  (async () => {
    try {
      const res: any = await getCompanyInfo();
      const info = res?.data ?? res;
      const code = text(info?.base_curr_code || info?.currency);
      if (!alive || !code) return;

      // resolve name / ex rate from the same lookup the Currency field uses
      let name = "";
      let rate = 1;
      try {
        const list: any[] = await getDynamicLookup({
          parameter: "Account_Currency_CODE_Serach",
          code1: user?.company_code,
          loginid: user?.loginid || user?.username || "ADMIN",
        });
        const match = (list || []).find(
          (c) => text(getLookupValue(c, "curr_code")).trim().toUpperCase() === code.trim().toUpperCase()
        );
        if (match) {
          name = text(getLookupValue(match, "curr_name"));
          rate = Number(getLookupValue(match, "ex_rate")) || 1;
        }
      } catch { /* keep code only */ }

      if (!alive) return;
      // fill unless the user already picked a different currency
      setForm((current) =>
        current.curr_code && current.curr_code !== initialCurr
          ? current
          : { ...current, curr_code: code, curr_name: name, ex_rate: rate }
      );
    } catch (e) {
      console.warn("Company info load failed", e);
    }
  })();
  return () => { alive = false; };
}, [editor]);
  useEffect(() => {
    // ADDED: Std Tax needs the category list - wait for it so saved line % is not overwritten with 0
    if (form.tx_compnt_1_expmt === "S" && taxCats.length === 0) return;

    // CHANGED: from category list instead of hardcoded 5
    const taxPerc = resolveTaxPerc(form.tx_compnt_1_expmt, form.tx_cat_code);

    setRows((current) =>
      current.map((row) => {
        // Only reset % / amount when the Tax Type or Tax Category really changed for this line.
        // On load (and when only the tax code changes) keep the saved line %.
        const typeChanged = (row.tx_compnt_1_expmt || "") !== (form.tx_compnt_1_expmt || "");
        const catChanged = (row.tx_cat_code || "") !== (form.tx_cat_code || ""); // ADDED
        const taxChanged = typeChanged || catChanged; // ADDED

        const updatedRow = {
          ...row,

          tx_compntcat_code_1: `${form.tx_compntcat_code_1 || ""}`,
          tx_cat_code: `${form.tx_cat_code || ""}`,
          tx_compnt_1_expmt: form.tx_compnt_1_expmt || "",
          tx_compnt_perc_1: taxChanged ? taxPerc : row.tx_compnt_perc_1, // CHANGED
          ...(taxChanged // CHANGED
            ? { tx_compnt_amt_1: (Number(lineAmount(row)) || 0) * (taxPerc / 100) }
            : {}),
        };

        return updatedRow;
      })
    );


  }, [
    form.tx_compntcat_code_1,
    form.tx_cat_code,
    form.tx_compnt_1_expmt,
    form.tx_compnt_perc_1,
    taxCats // ADDED

  ]);
  useEffect(() => {
    let mounted = true;
    async function loadExisting() {
      if (!editMode || editor?.mode !== "edit") return;
      setLoading(true);
      setError("");
      try {
        const docNo = editor.row.doc_no;
        const [headerRaw, detailRows] = await Promise.all([
          fetchPurchaseOrderHeader(docNo, config, user?.company_code, user?.loginid || user?.username),
          fetchPurchaseOrderDetail(docNo, config, user?.company_code, user?.loginid || user?.username),
        ]);
        let acRow: Record<string, unknown> | undefined;
        const savedAcCode = text(headerRaw.ac_code);
        if (savedAcCode) {
          try {
            const acList = await getDynamicLookup({
              parameter: "Account_AC_CODE_Serach_For_suppier_customer",
              code1: user?.company_code,
              loginid: user?.loginid || user?.username || "ADMIN",
            });
            acRow = (acList || [])
              .map((r) => lowerRecord(r as Record<string, unknown>))
              .find((r) => text(r.ac_code).trim().toUpperCase() === savedAcCode.trim().toUpperCase());
          } catch {
            acRow = undefined;
          }
        }
        if (!mounted) return;

        prevTaxType.current = text(headerRaw.tx_compnt_1_expmt);
        setForm((current) => ({
          ...current,
          doc_no: text(headerRaw.pi_doc_no) || text(docNo),
          doc_date: toDateInputValue(headerRaw.pi_doc_date) || current.doc_date,
          grn_doc_no: text(headerRaw.doc_no),
          div_code: text(headerRaw.div_code || current.div_code),
          ac_code: text(headerRaw.pi_ac_code || current.ac_code),
          remarks: text(headerRaw.remarks || current.remarks),
          canceled: text(headerRaw.pi_canceled || current.canceled || "N"),
          flow_level_running: numberOrZero(headerRaw.pi_flow_level_running),

          po_doc_no: text(headerRaw.po_doc_no),
          po_doc_date: toDateInputValue(headerRaw.po_doc_date),
          ac_name: text(headerRaw.ac_name),
          po_remarks: text(headerRaw.po_remarks),
          po_ref_no: text(headerRaw.po_ref_no),
          po_ref_date: text(headerRaw.po_ref_date),
          po_curr_code: text(headerRaw.po_curr_code),
          po_ex_rate: numberOrZero(headerRaw.po_ex_rate),
          disc_hdr_percent: numberOrZero(headerRaw.disc_hdr_percent),
          disc_hdr_price: numberOrZero(headerRaw.disc_hdr_price),
          po_payment_terms: text(headerRaw.po_payment_terms),
          po_credit_period: numberOrZero(headerRaw.po_credit_period),
          po_party_name: text(headerRaw.po_party_name),
          po_party_address: text(headerRaw.po_party_address),
          po_party_phone: text(headerRaw.po_party_phone),
          po_party_fax: text(headerRaw.po_party_fax),
          address1: text(headerRaw.address1 || acRow?.address1 || current.address1),
          address2: text(headerRaw.address2 || acRow?.address2 || current.address2),
          address3: text(headerRaw.address3 || acRow?.address3 || current.address3),
          e_mail: text(headerRaw.e_mail || acRow?.e_mail || current.e_mail),
          prin_name: text(headerRaw.prin_name || acRow?.prin_name || current.prin_name),
          credit_period: Number(headerRaw.credit_period || current.credit_period || 0),
          curr_code: text(headerRaw.curr_code || acRow?.curr_code || current.curr_code),
          curr_name: text(headerRaw.curr_name || acRow?.curr_name || current.curr_name),
          dept_code: text(headerRaw.dept_code || acRow?.dept_code || current.dept_code),
          dept_name: text(headerRaw.dept_name || acRow?.dept_name || current.dept_name),
          credit_amount: numberOrZero(headerRaw.credit_amount || acRow?.credit_amount || current.credit_amount || 0),
          po_dlvr_contact: text(headerRaw.po_dlvr_contact),
          po_dlvr_email: text(headerRaw.po_dlvr_email),
          po_dlvr_mobile: text(headerRaw.po_dlvr_mobile),
          po_dlvr_term: text(headerRaw.po_dlvr_term),
          tx_compntcat_code_1: text(headerRaw.tx_compntcat_code_1),
          tx_cat_code: text(headerRaw.tx_cat_code),
          po_wo_number: text(headerRaw.po_wo_number),
          po_project_name: text(headerRaw.po_project_name),
          po_pr_no: text(headerRaw.po_pr_no),
          po_scope_of_work: text(headerRaw.po_scope_of_work),
          po_buyer: text(headerRaw.po_buyer),
          total_po_amount: numberOrZero(headerRaw.total_po_amount),
          inv_no: text(headerRaw.inv_no),
          inv_date: toDateInputValue(headerRaw.inv_date),
          pi_doc_no: text(headerRaw.pi_doc_no),
          pi_doc_date: toDateInputValue(headerRaw.pi_doc_date),
          po_tx_compnt_1_expmt: text(headerRaw.po_tx_compnt_1_expmt),
          tx_cat_name: text(headerRaw.tx_cat_name),

          tx_compnt_1_expmt: text(headerRaw.tx_compnt_1_expmt || detailRows[0]?.tx_compnt_1_expmt || current.tx_compnt_1_expmt),
          tx_compntcat_name_1: text(headerRaw.tx_compntcat_name_1),
          tx_compnt_perc_1: headerRaw.tx_compnt_perc_1 == null
            ? current.tx_compnt_perc_1
            : numberOrZero(headerRaw.tx_compnt_perc_1),
          discount_scoope:
            headerRaw.discount_scoope === "PO" ||
              headerRaw.discount_scoope === "ITEM"
              ? headerRaw.discount_scoope
              : current.discount_scoope || "ITEM",
          pinvoice_total_amount: numberOrZero(headerRaw.pinvoice_total_amount),

        }));

        setRows(detailRows.length ? detailRows : [emptyLineRow(text(headerRaw.div_code) || "")]);
      } catch (loadError) {
        if (!mounted) return;
        setError(loadError instanceof Error ? loadError.message : "Unable to load Purchase Invoice");
      } finally {
        if (mounted) setLoading(false);
      }
    }
    void loadExisting();
    return () => { mounted = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editMode, editor?.mode === "edit" ? editor.row.doc_no : undefined, user?.company_code, user?.loginid || user?.username]);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const rows = await getDynamicLookup({
          parameter: "PS_POORDER_ENTRY_FUN_CHECK_GLOBAL_APPR_LEVEL",
          code1: user?.company_code,
          code2: user?.loginid || user?.username || "ADMIN",
          code3: "purchase_invoice",
        });
        if (!mounted) return;
        const first = (rows || [])[0] as Record<string, unknown> | undefined;
        const val = first ? Number(first.level ?? first.flow_level ?? first.flow_level_running ?? Object.values(first)[0]) : 0;
        setFlowLevelRunning(Number.isFinite(val) ? val : 0);
      } catch {
        if (mounted) setFlowLevelRunning(0);
      }
    })();
    return () => { mounted = false; };
  }, [user?.company_code, user?.loginid, user?.username]);

  const disabled = form.canceled === "Y" || saving || loading;
  const actionDisabled = disabled || !isPendingTab;
  const effectiveFlowLevel = Number.isFinite(flowLevelRunning) ? flowLevelRunning : 0;
  const isLevelGreaterThanOne = editMode && effectiveFlowLevel > 1;
  // const headerAndLineDisabled = disabled || isLevelGreaterThanOne;
  const headerAndLineDisabled = disabled || isLevelGreaterThanOne || !isPendingTab;
  const isCancelled = form.canceled === "Y";
  const canSendBackOrReject = effectiveFlowLevel !== 1 && effectiveFlowLevel !== 0;



  const totalQtyPuom = rows.reduce((sum, row) => sum + (Number(row.qty_puom) || 0), 0);
  const totalQtyLuom = rows.reduce((sum, row) => sum + (Number(row.qty_luom) || 0), 0);
  const baseTotalAmount = rows.reduce((sum, row) => sum + lineAmount(row), 0);
  const totalDiscountAmt = TotalDiscAmount(rows);
  const amountBeforeTax = baseTotalAmount - totalDiscountAmt;
  const totalTaxAmt = rows.reduce((sum, row) => sum + lineTaxAmount(row), 0);
  const amountAfterTax = amountBeforeTax + totalTaxAmt;
  const totalAmountDisct = rows.reduce((sum, row) => sum + amountBeforeDiscPrice(row), 0);
  const totalTaxAmount = rows.reduce((sum, row) => sum + lineTaxAmount(row), 0);
  const grandTotal = totalAmountDisct - TotalDiscAmount(rows);
  const finalTotal = grandTotal + totalTaxAmount;

  const updateField = (
    field: keyof PurchaseOrderForm,
    value: string | number
  ) => {
    setForm((current) => ({
      ...current,
      [field]: value,
    }));
  };

  const applyDiscountCalculation = (type: "amount" | "percent", value?: number) => {
    const totalAmount = rows.reduce(
      (sum, row) => sum + amountBeforeDiscPrice(row),
      0
    );

    if (totalAmount <= 0) return;

    const inputValue = value ?? (type === "amount" ? form.disc_hdr_price : form.disc_hdr_percent);

    let discountAmount = 0;
    let discountPercent = 0;

    if (type === "amount") {
      discountAmount = Number(inputValue) || 0;
      discountPercent = (discountAmount / totalAmount) * 100;
    } else {
      discountPercent = Number(inputValue) || 0;
      discountAmount = totalAmount * (discountPercent / 100);
    }

    setDiscountEditType(type);

    setForm((current) => ({
      ...current,
      disc_hdr_price: discountAmount,
      disc_hdr_percent: discountPercent,
    }));

    setRows((current) =>
      current.map((row) => {
        const amount = amountBeforeDiscPrice(row);
        return {
          ...row,
          disc_percent: discountPercent,
          disc_price: amount * (discountPercent / 100),
        };
      })
    );
  };

  const rowsAmountSignature = rows
    .map((r) => `${r.unit_price}|${r.qty_puom}|${r.qty_luom}|${r.uppp}`)
    .join(",");

  const effectiveDiscountType: "amount" | "percent" | null =
    discountEditType ??
    (numberOrZero(form.disc_hdr_percent) !== 0
      ? "percent"
      : numberOrZero(form.disc_hdr_price) !== 0
        ? "amount"
        : null);

  useEffect(() => {
    if (form.discount_scoope !== "PO" || !effectiveDiscountType) return;
    applyDiscountCalculation(effectiveDiscountType);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rowsAmountSignature, form.discount_scoope]);
  const updateRow = (id: string, patch: Partial<PurchaseOrderLineRow>) => {
    setRows((current) => current.map((row) => (row.id === id ? { ...row, ...patch } : row)));
  };

  const addRow = () =>
    setRows((current) => [
      ...current,
      {
        ...emptyLineRow(form.div_code),
        tx_compntcat_code_1: `${form.tx_compntcat_code_1 || ""}`,
        tx_cat_code: `${form.tx_cat_code || ""}`,
        disc_price: form.disc_hdr_price,
        disc_percent: form.disc_hdr_percent,
        tx_compnt_1_expmt: form.tx_compnt_1_expmt || "",
        tx_compnt_perc_1: resolveTaxPerc(form.tx_compnt_1_expmt, form.tx_cat_code), // CHANGED: from category %
      },
    ]);
  const removeRow = (id: string) => setRows((current) => current.filter((row) => row.id !== id));

  const runAction = async (key: ActionKey, action: () => Promise<void> | void, successMessage?: string) => {
    setActionLoading(key);
    setSaving(true);
    setError("");
    try {
      await action();
      if (successMessage) await onSaved(successMessage);
    } catch (actionError) {
      setError(actionError instanceof Error ? actionError.message : "Action failed");
    } finally {
      setSaving(false);
      setActionLoading(null);
    }
  };

  const hasValidLines = rows.some((row) => text(row.prod_code).trim().length > 0);

  const handleSaveAsDraft = () => {
    if (rows.length === 0 || !hasValidLines) return setError("Add at least one line item before saving as draft");
    if (!form.div_code) return setError("Division is required");
    if (!form.ac_code) return setError("A/c Code is required");
    if (!form.curr_code) return setError("Currency is required");
    if (!form.inv_no) return setError("Invoice Number is required");
    if (!form.inv_date) return setError("Invoice Date is required");
    return runAction("draft", async () => {
      await runWorkflow("SAVEASDRAFT", PO_DOC_TYPE.PIN, form, rows, user?.company_code, user?.loginid || user?.username);
    }, "Purchase Quotation saved as draft");
  };

  // const handleSubmitClick = () => {
  //   if (!form.div_code) return setError("Division is required");
  //   if (!form.ac_code) return setError("A/c Code is required");
  //   if (!form.curr_code) return setError("Currency is required");
  //   if (!form.inv_no) return setError("Invoice Number is required");
  //   if (!form.inv_date) return setError("Invoice Date is required");
  //   if (rows.length === 0 || !hasValidLines) return setError("Add at least one line item before submitting");
  //   setShowSubmitConfirm(true);
  // };
  // const handleSubmitClick = () => {
  //   if (!form.div_code) return setError("Division is required");
  //   if (!form.ac_code) return setError("A/c Code is required");
  //   if (!form.curr_code) return setError("Currency is required");
  //   if (!form.inv_no) return setError("Invoice Number is required");
  //   if (!form.inv_date) return setError("Invoice Date is required");
  //   if (rows.length === 0 || !hasValidLines) return setError("Add at least one line item before submitting");

  //   const invalidRow = rows.find((row) => {
  //     const qtyPuom = numberOrZero(row.qty_puom);
  //     const uppp = numberOrZero(row.uppp);
  //     const qtyLuom = numberOrZero(row.qty_luom);
  //     const unitPrice = numberOrZero(row.unit_price);
  //     const total = (qtyPuom * uppp + qtyLuom) * unitPrice;
  //     return !(total > 0);
  //   });
  //   if (invalidRow) {
  //     return setError("Please enter a valid quantity and unit price for all line items — total amount must be greater than 0");
  //   }
  //   const rect = submitBtnRef.current?.getBoundingClientRect();
  //   if (rect) {
  //     setSubmitConfirmPos({
  //       top: rect.bottom + 8,
  //       right: window.innerWidth - rect.right,
  //     });
  //   }
  //   setShowSubmitConfirm(true);
  // };
  const handleSubmitClick = () => {
    if (!form.div_code) return setError("Division is required");
    if (!form.ac_code) return setError("A/c Code is required");
    if (!form.curr_code) return setError("Currency is required");
    if (!form.inv_no) return setError("Invoice Number is required");
    if (!form.inv_date) return setError("Invoice Date is required");
    if (rows.length === 0 || !hasValidLines) return setError("Add at least one line item before submitting");
      for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      const lineNo = i + 1;

      if (!text(row.prod_code).trim()) {
        return setError(`Line ${lineNo}: Product should not be empty`);
      }

      const netQty = numberOrZero(row.qty_puom) * numberOrZero(row.uppp) + numberOrZero(row.qty_luom);
      if (!(netQty > 0)) {
        return setError(`Line ${lineNo}: Net Quantity should not be 0`);
      }

      if (!(numberOrZero(row.unit_price) > 0)) {
        return setError(`Line ${lineNo}: Rate should not be 0`);
      }
    }

    const invalidRow = rows.find((row) => {
      const qtyPuom = numberOrZero(row.qty_puom);
      const uppp = numberOrZero(row.uppp);
      const qtyLuom = numberOrZero(row.qty_luom);
      const unitPrice = numberOrZero(row.unit_price);
      const total = (qtyPuom * uppp + qtyLuom) * unitPrice;
      return !(total > 0);
    });
    if (invalidRow) {
      return setError("Please enter a valid quantity and unit price for all line items — total amount must be greater than 0");
    }
    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      const lineNo = i + 1;

      if (!text(row.prod_code).trim()) {
        return setError(`Line ${lineNo}: Product should not be empty`);
      }

      const netQty = numberOrZero(row.qty_puom) * numberOrZero(row.uppp) + numberOrZero(row.qty_luom);
      if (!(netQty > 0)) {
        return setError(`Line ${lineNo}: Net Quantity should not be 0`);
      }

      if (!(numberOrZero(row.unit_price) > 0)) {
        return setError(`Line ${lineNo}: Rate should not be 0`);
      }
    }

    return confirmSubmit();
  };


  const confirmSubmit = () => {
    if (rows.some((row) => lineAmount(row) < lineDiscPrice(row))) {
      return setError("Line item discount cannot exceed line item amount");
    }
    return runAction("submit", async () => {
      await runWorkflow("SUBMITTED", PO_DOC_TYPE.PIN, form, rows, user?.company_code, user?.loginid || user?.username);
    }, editMode ? "Purchase Order updated successfully" : "Purchase Order created successfully");
  };
  const handleCancel = () =>
    runAction("cancel", async () => {
      await runWorkflow("CANCELED", PO_DOC_TYPE.PIN, form, rows, user?.company_code, user?.loginid || user?.username);
    }, "Purchase Invoice cancelled");

  // ---- Reject handlers ----
  const openRejectDialog = () => {
    setRejectError("");
    setRejectReason("");
    setRejectDialogOpen(true);
  };
  const closeRejectDialog = () => {
    if (actionLoading === "reject") return;
    setRejectDialogOpen(false);
  };
  const confirmReject = () => {
    if (!rejectReason.trim()) {
      setRejectError("Please enter a reason");
      return;
    }
    setRejectError("");
    return runAction("reject", async () => {
      const payloadForm: PurchaseOrderForm = { ...form, reject_reason: rejectReason.trim() };
      await runWorkflow("REJECTED", PO_DOC_TYPE.PIN, payloadForm, rows, user?.company_code, user?.loginid || user?.username);
      setRejectDialogOpen(false);
    }, "Purchase Invoice rejected");
  };

  // ---- Send Back handlers ----
  const openSendBackDialog = async () => {
    setSendBackError("");
    setSendBackUser("");
    setSendBackUserName("");
    setSendBackUserLevel(0);
    setSendBackReason("");
    setSendBackDialogOpen(true);
    setSendBackUsersLoading(true);
    try {
      const rows = await getDynamicLookup({
        parameter: "PS_POORDER_ENTRY_SENTBACK_USER_LIST",
        code1: user?.company_code,
        number1: flowLevelRunning,
        code2: PROCESS,
      });
      const options: SendBackUserOption[] = (rows || []).map((raw) => {
        const row = lowerRecord(raw as Record<string, unknown>);
        return {
          code: text(row.level_no),
          name: text(row.description),
          level_no: numberOrZero(row.level_no),
          employee_code_id: text(row.employee_code_id),
        };
      }).filter((option) => option.code);
      setSendBackUsers(options);
    } catch {
      setSendBackUsers([]);
    } finally {
      setSendBackUsersLoading(false);
    }
  };
  const closeSendBackDialog = () => {
    if (actionLoading === "sendBack") return;
    setSendBackDialogOpen(false);
  };
  const confirmSendBack = () => {
    if (!sendBackUser) {
      setSendBackError("Please select a level to send back to");
      return;
    }
    if (!sendBackReason.trim()) {
      setSendBackError("Please enter a reason");
      return;
    }
    setSendBackError("");
    return runAction("sendBack", async () => {
      const payloadForm: PurchaseOrderForm = {
        ...form,
        next_action_by: sendBackUserName,
        sentback_reason: sendBackReason.trim(),
        flow_level_running: sendBackUserLevel,
      };
      await runWorkflow("SENTBACK", PO_DOC_TYPE.PIN, payloadForm, rows, user?.company_code, user?.loginid || user?.username);
      setSendBackDialogOpen(false);
    }, "Purchase Invoice sent back");
  };


  const handleExcel = async () => {
    if (!form.doc_no) return;
    try {
      await getPurchaseInvoiceReportExcel({
        doc_no: String(form.doc_no),
        company_code: user?.company_code,
      });
    } catch (e: any) {
      setError(e?.response?.data?.message || e?.message || "Excel export failed");
    }
  };

  const actionBarBusy = actionLoading !== null || saving;
  console.log("flowLevelRunning------------------>", flowLevelRunning)

  return (
    <>
      <div className="finance-document-ui finance-document-editor commercial-editor payment-workbench flex h-screen flex-col overflow-hidden rounded-xl border border-slate-300 bg-white shadow-sm px-4 py-2">
        <form
          data-header-expanded={showHeaderDetails} className={` finance-document-ui payment-workbench commercial-editor grid h-screen ${isCancelled ? "grid-rows-[auto_auto_minmax(0,1fr)_auto] is-cancelled" : "grid-rows-[auto_minmax(0,1fr)_auto]"}`}
          onSubmit={(event) => { event.preventDefault(); void handleSubmitClick(); }}
        >
          <CardHeader className="commercial-command-header border-b bg-primary px-4 py-1.5 text-primary-foreground shadow-sm">
            <div className="flex min-h-10 items-center justify-between gap-3">
              {/* <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-1">
              <div>
                <p className="m-0 text-[10px] font-semibold uppercase tracking-wide text-primary-foreground/70">
                  {editMode ? "Edit Purchase Invoice" : "New Purchase Invoice"}
                </p>
                <h2 className="m-0 text-base font-semibold leading-tight text-primary-foreground">Purchase Invoice</h2>
              </div>
              <div className="commercial-summary-chip rounded-md border border-primary-foreground/20 bg-primary-foreground/10 px-2.5 py-0.5">
                <span className="block text-[10px] font-semibold uppercase tracking-wide text-primary-foreground/65">Doc No</span>
                <strong className="block text-sm leading-tight text-primary-foreground">{form.doc_no || "New"}</strong>
              </div>
              <div className="commercial-summary-chip rounded-md border border-primary-foreground/20 bg-primary-foreground/10 px-2.5 py-0.5">
                <span className="block text-[10px] font-semibold uppercase tracking-wide text-primary-foreground/65">Total</span>
                <strong className="block text-sm leading-tight text-primary-foreground">{formatAmount(finalTotal)}</strong>
              </div>
              {form.ac_code && (
                <div className="commercial-summary-chip rounded-md border border-primary-foreground/20 bg-primary-foreground/10 px-2.5 py-0.5">
                  <span className="block text-[10px] font-semibold uppercase tracking-wide text-primary-foreground/65">A/c Code</span>
                  <strong className="block truncate text-sm leading-tight text-primary-foreground">{form.ac_name ? `${form.ac_code} - ${form.ac_name}` : form.ac_code}</strong>
                </div>
              )}
              {form.div_code && (
                <div className="commercial-summary-chip rounded-md border border-primary-foreground/20 bg-primary-foreground/10 px-2.5 py-0.5">
                  <span className="block text-[10px] font-semibold uppercase tracking-wide text-primary-foreground/65">Division Code</span>
                  <strong className="block truncate text-sm leading-tight text-primary-foreground">{form.div_name ? `${form.div_code} - ${form.div_name}` : form.div_code}</strong>
                </div>
              )}
            </div> */}
              <FinanceDocumentIdentity
                title="Purchase Invoice"
                documentNo={form.doc_no}
                documentDate={form.doc_date}
                total={formatAmount(finalTotal, amountDecimals)}
                divCode={form.div_code}
                divName={form.div_name}
                onBack={onClose}
                headerExpanded={showHeaderDetails}
                onToggleHeader={() => setShowHeaderDetails(value => !value)}
              />
              <div className="flex items-center gap-2">
                {form.canceled === "Y" && <Badge variant="outline" className="border-primary-foreground/40 text-primary-foreground">Cancelled</Badge>}

                <div className="flex items-center gap-2">
                  {isPendingTab && (
                    <Button type="button" onClick={handleSaveAsDraft} disabled={actionDisabled || actionBarBusy} className="rounded-full bg-blue-600 hover:bg-blue-700 shadow-md disabled:opacity-60">
                      {actionLoading === "draft" ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save size={15} />}
                      {actionLoading === "draft" ? "Saving..." : "Save Draft"}
                    </Button>
                  )}
                  <div ref={submitBtnRef} className="relative z-[100] overflow-visible">
                    {isPendingTab && (
                      <Button
                        type="button"
                        onClick={handleSubmitClick}
                        disabled={actionDisabled || actionBarBusy}
                      >
                        {actionLoading === "submit" ? (
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        ) : (
                          <Send className="mr-2 h-4 w-4" />
                        )}
                        {actionLoading === "submit" ? "Submitting..." : "Submit"}
                      </Button>
                    )}
                    {showSubmitConfirm &&
                      createPortal(
                        <div
                          style={{ position: "fixed", top: submitConfirmPos.top, right: submitConfirmPos.right }}
                          className="z-[9999] w-56 rounded-lg border border-slate-200 bg-white p-3 text-black shadow-xl"
                        >
                          <p className="mb-2 text-sm text-gray-700">Submit this Purchase Quotation?</p>
                          <div className="flex justify-end gap-2">
                            <Button type="button" variant="outline" size="sm" onClick={() => setShowSubmitConfirm(false)}>
                              No
                            </Button>
                            <Button type="button" size="sm" className="bg-green-600 hover:bg-green-700" onClick={confirmSubmit}>
                              Yes
                            </Button>
                          </div>
                        </div>,
                        document.body
                      )}
                  </div>

                  {isPendingTab && canSendBackOrReject && (
                    <Button type="button" onClick={openSendBackDialog} disabled={actionDisabled || actionBarBusy} className="rounded-full bg-yellow-500 hover:bg-yellow-600 shadow-md disabled:opacity-60">
                      {actionLoading === "sendBack" ? "Sending Back..." : "Send Back"}
                    </Button>
                  )}

                  {isPendingTab && canSendBackOrReject && (
                    <Button type="button" onClick={openRejectDialog} disabled={actionDisabled || actionBarBusy} className="rounded-full bg-red-600 hover:bg-red-700 shadow-md disabled:opacity-60">
                      {actionLoading === "reject" ? "Rejecting..." : "Reject"}
                    </Button>
                  )}
                  {isPendingTab  && form.doc_no && (
                    <Button type="button" onClick={handleCancel} disabled={actionDisabled || actionBarBusy} className="rounded-full bg-orange-500 hover:bg-orange-600 shadow-md disabled:opacity-60">
                      {actionLoading === "cancel" ? "Cancelling..." : "Cancel"}
                    </Button>
                  )}

                </div>
                {form.doc_no && (
                  <>
                    <Button type="button" variant="secondary" onClick={() => setPrintOpen(true)}>
                      <Printer size={15} /> Print
                    </Button>
                    <Button
                      type="button"
                      variant="secondary"
                      onClick={() => void handleExcel()}
                    >
                      <Download size={15} />
                      Excel
                    </Button>

                    {/* <Button aria-label="Excel" type="button" variant="secondary" size="icon"><Download size={15} /></Button> */}
                  </>
                )}

                <Button type="button" variant="secondary" onClick={() => setAttachmentOpen(true)}>
                  <Paperclip size={15} /> Files
                </Button>
                {/* <Button aria-label="Close" type="button" variant="secondary" size="icon" onClick={onClose}><X size={16} /></Button> */}
              </div>
            </div>
          </CardHeader>

          {isCancelled && (
            <div className="cancelled-document-banner" role="status">
              <div>
                <span className="cancelled-document-kicker">Cancelled Document</span>
                <strong>{form.doc_no || "Purchase Invoice"}</strong>
              </div>
              <p>This Purchase Invoice is cancelled and opened in read-only mode.</p>
            </div>
          )}

          <CardContent className="commercial-editor-body min-h-0 min-w-0 overflow-auto p-3">
            {loading ? (
              <div className="grid min-h-[420px] place-items-center text-sm text-muted-foreground">Loading Purchase Invoice...</div>
            ) : (
              <div className="commercial-editor-sections grid gap-3 min-w-0">
                <AutoDismissAlert notice={error ? { type: "error", message: error } : null} onClose={() => setError("")} />

                {!showHeaderDetails ? (
                  <div className="flex items-center justify-between px-3.5 py-1.5 bg-blue-50/70 border border-blue-200 rounded-lg text-xs shadow-xs min-w-0">
                    <div className="flex items-center gap-4 text-slate-700 flex-wrap min-w-0">
                      <span className="inline-flex items-center gap-1.5">
                        <span className="font-semibold text-[#00378C]">Doc Date:</span>
                        <span className="font-medium">{form.doc_date}</span>
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <span className="font-semibold text-[#00378C]">Division:</span>
                        <span className="font-medium">{form.div_code}{form.div_name ? ` - ${form.div_name}` : ""}</span>
                      </span>
                      <span className="inline-flex items-center gap-1.5 truncate">
                        <span className="font-semibold text-[#00378C]">A/c Code:</span>
                        <span className="font-medium truncate">{form.ac_name ? `${form.ac_code} - ${form.ac_name}` : form.ac_code || "Not selected"}</span>
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <span className="font-semibold text-[#00378C]">Currency:</span>
                        <span className="font-medium">{form.curr_code || "-"} ({Number(form.ex_rate || 1).toFixed(4)})</span>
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
                  <div style={{ height: "auto", maxHeight: "none", overflow: "visible" }}>
                    <PurchaseInvoiceHeaderForm
                      form={form}
                      setdetails={setRows}
                      docType={PO_DOC_TYPE.PIN}
                      setForm={setForm}
                      updateField={updateField}
                      disabled={disabled}
                      headerAndLineDisabled={headerAndLineDisabled}
                      editMode={editMode}
                      companyCode={user?.company_code}
                      loginid={user?.loginid || user?.username}
                      calculateDiscount={applyDiscountCalculation}
                      rows={rows}
                                              amountDecimals={amountDecimals}

                    />
                  </div>
                )}

                <PurchaseInvoiceLinesTable
                  rows={rows}
                  form={form}
                  setdetails={setRows}
                  docType={PO_DOC_TYPE.PIN}
                  updateRow={updateRow}
                  addRow={addRow}
                  removeRow={removeRow}
                  ex_rate={form.ex_rate}
                  headerAndLineDisabled={headerAndLineDisabled}
                  discAmt={form.disc_price}
                  companyCode={user?.company_code}
                  loginid={user?.loginid || user?.username}
                   amountDecimals={amountDecimals}
                    priceDecimals={priceDecimals}
                />
              </div>
            )}
          </CardContent>

          {/* <div className="commercial-sticky-footer flex items-center justify-between gap-3 border-t bg-secondary/60 px-4 py-2">
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs shadow-2xs">
              <span className="text-[11px] font-medium text-slate-500">Total Amount</span>
              <strong className="font-mono text-xs text-slate-900">{formatAmount(finalTotal)}</strong>
            </div>

         
          </div>

          <div className="flex items-center gap-2">
              {isPendingTab && (
                <Button type="button" onClick={handleSaveAsDraft} disabled={actionDisabled || actionBarBusy} className="rounded-full bg-blue-600 hover:bg-blue-700 shadow-md disabled:opacity-60">
                  {actionLoading === "draft" ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save size={15}  />}
                  {actionLoading === "draft" ? "Saving..." : "Save Draft"}
                </Button>
              )}
              {isPendingTab && (
                <div className="relative">
                  <Button type="button" onClick={handleSubmitClick} disabled={actionDisabled || actionBarBusy}>
                    {actionLoading === "submit" ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Send className="mr-2 h-4 w-4" />}
                    {actionLoading === "submit" ? "Submitting..." : "Submit"}
                  </Button>
                  {showSubmitConfirm && (
                    <div className="absolute bottom-full left-0 z-50 mb-2 w-56 rounded-lg border bg-white p-3 shadow-lg">
                      <p className="mb-2 text-sm text-gray-700">Submit this Purchase Quotation?</p>
                      <div className="flex justify-end gap-2">
                        <Button type="button" variant="outline" size="sm" onClick={() => setShowSubmitConfirm(false)}>No</Button>
                        <Button type="button" size="sm" className="bg-green-600 hover:bg-green-700" onClick={confirmSubmit}>Yes</Button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {isPendingTab && canSendBackOrReject && (
                <Button type="button" onClick={openSendBackDialog} disabled={actionDisabled || actionBarBusy} className="rounded-full bg-yellow-500 hover:bg-yellow-600 shadow-md disabled:opacity-60">
                  {actionLoading === "sendBack" ? "Sending Back..." : "Send Back"}
                </Button>
              )}

              {isPendingTab && canSendBackOrReject && (
                <Button type="button" onClick={openRejectDialog} disabled={actionDisabled || actionBarBusy} className="rounded-full bg-red-600 hover:bg-red-700 shadow-md disabled:opacity-60">
                  {actionLoading === "reject" ? "Rejecting..." : "Reject"}
                </Button>
              )}
              {isPendingTab && (
                <Button type="button" onClick={handleCancel} disabled={actionDisabled || actionBarBusy} className="rounded-full bg-orange-500 hover:bg-orange-600 shadow-md disabled:opacity-60">
                  {actionLoading === "cancel" ? "Cancelling..." : "Cancel"}
                </Button>
              )}
          
          </div>
        </div> */}
        </form>
      </div>

      <SendBackDialog
        open={sendBackDialogOpen}
        isSaving={actionLoading === "sendBack"}
        users={sendBackUsers}
        usersLoading={sendBackUsersLoading}
        selectedCode={sendBackUser}
        reason={sendBackReason}
        error={sendBackError}
        onSelectUser={(match, code) => {
          setSendBackUser(code);
          setSendBackUserName(match?.name || "");
          setSendBackUserLevel(match?.level_no || 0);
        }}
        onReasonChange={setSendBackReason}
        onClearError={() => setSendBackError("")}
        onClose={closeSendBackDialog}
        onConfirm={confirmSendBack}
      />

      <RejectDialog
        open={rejectDialogOpen}
        isSaving={actionLoading === "reject"}
        reason={rejectReason}
        error={rejectError}
        onReasonChange={setRejectReason}
        onClearError={() => setRejectError("")}
        onClose={closeRejectDialog}
        onConfirm={confirmReject}
      />
      <AttachmentDialog
        open={attachmentOpen}
        onClose={() => setAttachmentOpen(false)}
        requestNumber={form.doc_no ? String(form.doc_no) : ""}
        title="Purchase Invoice Attachments"
        module="PI"
        type="Purchase Invoice"
        companyCode={user?.company_code || ""}
        loginId={user?.loginid || ""}
        flowLevel={effectiveFlowLevel}
          readOnly={!isPendingTab || isCancelled} 
      />

      <PurchaseInvoicePrintDialog
        open={printOpen}
        onClose={() => setPrintOpen(false)}
        form={form}
        companyCode={user?.company_code || ""}
        docType={PO_DOC_TYPE.PIN}
      />


    </>
  );
}