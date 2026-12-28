import React, { useEffect, useMemo, useState } from "react";
import {
  ClipboardList,
  Plus,
  Trash2,
  Save,
  RefreshCw,
  Building2,
  Layers,
  MapPin,
  Calendar,
  AlertCircle,
  Edit2,
  X,
} from "lucide-react";
import type { ColumnDef, ColumnFiltersState } from "@tanstack/react-table";
import {
  tmsApi,
  TMSRequest,
  TMSLocation,
  TMSCustomer,
} from "../../api/tms";
import { Button } from "../../components/ui/Button";
import { Badge } from "../../components/ui/Badge";
import { DataTable } from "../../components/ui/DataTable";
import { Dialog } from "../../components/ui/Dialog";
import { AutoDismissAlert } from "../../components/ui/AutoDismissAlert";
import { FinanceDocumentIdentity } from "../../components/finance/FinanceDocumentIdentity";
import { FinanceListActionsMenu } from "../../components/finance/FinanceListActionsMenu";
import { exportToCsv } from "../../components/ui/ExportCSVButton";
import { FreightDatePicker } from "../../components/freight/FreightDatePicker";
import { formatDate } from "../../utils/date";
import { useAuth } from "../../state/AuthContext";
import { executeDynamicDelete, executeDynamicMutationColumn90, getDynamicLookup } from "../../api/lookups";

export const TransportRequestPage: React.FC = () => {
  const {user} = useAuth();
  const [viewMode, setViewMode] = useState<"list" | "editor">("list");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ type: "success" | "error"; message: string } | null>(null);
  const [showHeaderDetails, setShowHeaderDetails] = useState(true);
  const [deleteTarget, setDeleteTarget] = useState<TMSRequest | null>(null);

  // Lists
  const [requests, setRequests] = useState<TMSRequest[]>([]);
  const [locations, setLocations] = useState<TMSLocation[]>([]);
  const [customers, setCustomers] = useState<TMSCustomer[]>([]);

  // Table pagination & filters
  const [columnFilters, setColumnFilters] = useState<ColumnFiltersState>([]);
  const [pageIndex, setPageIndex] = useState(0);
  const [pageSize, setPageSize] = useState(25);

  // Form State
  const initialFormState = {
    doc_type: "TR",
    doc_no: 0,
    doc_date: new Date().toISOString().substring(0, 10),
    requested_by: "",
    requested_date: new Date().toISOString().substring(0, 10),
    job_type: "DELIVERY",
    dept_code: "LOGISTICS",
    priority: "NORMAL",
    remarks: "",
    items: [
      {
        serial_no: 1,
        start_point: "",
        end_point: "",
        cust_code: "",
        total_volume: 0,
        total_tonnage: 0,
        remarks: "",
      },
    ],
  };

  const [formData, setFormData] = useState(initialFormState);

    const loadRequests = async (clearNotice = true) => {
    try {
      setLoading(true);
      if (clearNotice) setNotice(null);
      const [rRes, locRes, custRes] = await Promise.allSettled([
        getDynamicLookup({
          parameter: "TMS_OP_TRANSPORT_REQUEST",
          loginid: user?.loginid,
          code1: user?.company_code,
        }),
        tmsApi.getLocations(),
        tmsApi.getCustomers(),
      ]);

      // if (rRes.status === "fulfilled") {
      //   setRequests(rRes.value as unknown as TMSRequest[]);
      // } else {
      //   setNotice({ type: "error", message: rRes.reason?.message || "Failed to load requests" });
      // }

            if (rRes.status === "fulfilled") {
        const rows = (rRes.value as unknown as Record<string, unknown>[]).map((row) => {
          const out: Record<string, unknown> = { ...row };
          Object.entries(row).forEach(([k, v]) => {
            out[k.toUpperCase()] = v;
          });
          return out;
        });
        setRequests(rows as unknown as TMSRequest[]);
      } else {
        setNotice({ type: "error", message: rRes.reason?.message || "Failed to load requests" });
      }
      if (locRes.status === "fulfilled" && locRes.value.success) setLocations(locRes.value.data || []);
      if (custRes.status === "fulfilled" && custRes.value.success) setCustomers(custRes.value.data || []);
    } catch (e: any) {
      setNotice({ type: "error", message: e.message || "Failed to load requests" });
    } finally {
      setLoading(false);
    }
  };

   useEffect(() => {
    loadRequests();
  }, [user?.company_code]);

  const openNew = () => {
    const defaultStartPoint = locations.length > 0 ? locations[0].POINT_CODE : "";
    const defaultEndPoint = locations.length > 1 ? locations[1].POINT_CODE : defaultStartPoint;

    setFormData({
      ...initialFormState,
      items: [
        {
          serial_no: 1,
          start_point: defaultStartPoint,
          end_point: defaultEndPoint,
          cust_code: customers.length > 0 ? customers[0].CUST_CODE : "",
          total_volume: 0,
          total_tonnage: 0,
          remarks: "",
        },
      ],
    });
    setNotice(null);
    setViewMode("editor");
  };

  const openEdit = (req: TMSRequest) => {
    setFormData({
      doc_type: req.DOC_TYPE || "TR",
      doc_no: req.DOC_NO,
      doc_date: req.DOC_DATE ? String(req.DOC_DATE).substring(0, 10) : new Date().toISOString().substring(0, 10),
      requested_by: req.REQUESTED_BY || "",
      requested_date: req.REQUESTED_DATE ? String(req.REQUESTED_DATE).substring(0, 10) : new Date().toISOString().substring(0, 10),
      job_type: req.JOB_TYPE || "DELIVERY",
      dept_code: req.DEPT_CODE || "LOGISTICS",
      priority: req.PRIORITY === "U" ? "URGENT" : req.PRIORITY === "C" ? "CRITICAL" : "NORMAL",
      remarks: req.REMARKS || "",
      items: [
        {
          serial_no: 1,
          start_point: locations.length > 0 ? locations[0].POINT_CODE : "",
          end_point: locations.length > 1 ? locations[1].POINT_CODE : "",
          cust_code: customers.length > 0 ? customers[0].CUST_CODE : "",
          total_volume: 0,
          total_tonnage: 0,
          remarks: "",
        },
      ],
    });
    setNotice(null);
    setViewMode("editor");
  };

  const addItemRow = () => {
    const defaultStartPoint = locations.length > 0 ? locations[0].POINT_CODE : "";
    const defaultEndPoint = locations.length > 1 ? locations[1].POINT_CODE : defaultStartPoint;

    setFormData((prev) => ({
      ...prev,
      items: [
        ...prev.items,
        {
          serial_no: prev.items.length + 1,
          start_point: defaultStartPoint,
          end_point: defaultEndPoint,
          cust_code: customers.length > 0 ? customers[0].CUST_CODE : "",
          total_volume: 0,
          total_tonnage: 0,
          remarks: "",
        },
      ],
    }));
  };

  const removeItemRow = (index: number) => {
    if (formData.items.length <= 1) return;
    setFormData((prev) => {
      const nextItems = prev.items.filter((_, idx) => idx !== index);
      return {
        ...prev,
        items: nextItems.map((item, idx) => ({ ...item, serial_no: idx + 1 })),
      };
    });
  };

  const updateItem = (index: number, field: string, value: any) => {
    setFormData((prev) => {
      const nextItems = [...prev.items];
      nextItems[index] = { ...nextItems[index], [field]: value };
      return { ...prev, items: nextItems };
    });
  };

  const totalVolume = useMemo(() => {
    return formData.items.reduce((sum, item) => sum + (Number(item.total_volume) || 0), 0);
  }, [formData.items]);

  const totalTonnage = useMemo(() => {
    return formData.items.reduce((sum, item) => sum + (Number(item.total_tonnage) || 0), 0);
  }, [formData.items]);

  // const handleSave = async () => {
  //   if (!formData.requested_by.trim()) {
  //     setNotice({ type: "error", message: "Requested By is required." });
  //     return;
  //   }

  //   try {
  //     setSaving(true);
  //     const res = await tmsApi.saveRequest(formData);
  //     if (res.success) {
  //       setNotice({
  //         type: "success",
  //         message: formData.doc_no > 0 ? "Request updated successfully" : "Transport request created successfully",
  //       });
  //       setViewMode("list");
  //       await loadRequests(false);
  //     } else {
  //       setNotice({ type: "error", message: res.message || "Failed to save transport request" });
  //     }
  //   } catch (e: any) {
  //     setNotice({ type: "error", message: e.message || "Failed to save transport request" });
  //   } finally {
  //     setSaving(false);
  //   }
  // };



    const handleSave = async () => {
    if (!formData.requested_by.trim()) {
      setNotice({ type: "error", message: "Requested By is required." });
      return;
    }

    const json = JSON.stringify(
      formData.items.map((i, idx) => ({
        serial_no: idx + 1,
        cust_code: i.cust_code,
        start_point: i.start_point,
        end_point: i.end_point,
        total_volume: Number(i.total_volume) || 0,
        total_tonnage: Number(i.total_tonnage) || 0,
        remarks: i.remarks,
      })),
    );
    if (json.length > 14000) {
      setNotice({ type: "error", message: "Too many lines to save at once. Reduce the stops." });
      return;
    }
    const part = (n: number) => json.slice(n * 3500, (n + 1) * 3500) || undefined;

    try {
      setSaving(true);
      await executeDynamicMutationColumn90({
        loginid: user?.loginid || "",
        parameter: "tms_op_transport_request_ins_upd",
        val1s1: user?.company_code,
        val1s2: formData.doc_type,
        val1s3: formData.doc_no > 0 ? String(formData.doc_no) : undefined,
        val1s4: formData.doc_date,
        val1s5: formData.requested_by,
        val1s6: formData.requested_date,
        val1s7: formData.job_type,
        val1s8: formData.dept_code,
        val1s9: formData.priority,
        val1s10: formData.remarks || undefined,
        val1s11: part(0),
        val1s12: part(1),
        val1s13: part(2),
        val1s14: part(3),
      } as any);
      setNotice({
        type: "success",
        message: formData.doc_no > 0 ? "Request updated successfully" : "Transport request created successfully",
      });
      setViewMode("list");
      await loadRequests(false);
    } catch (e: any) {
      setNotice({ type: "error", message: e.message || "Failed to save transport request" });
    } finally {
      setSaving(false);
    }
  };
  // const confirmDelete = async () => {
  //   if (!deleteTarget) return;
  //   try {
  //     setSaving(true);
  //     const res = await tmsApi.deleteRequest(deleteTarget.DOC_NO);
  //     if (res.success) {
  //       setNotice({ type: "success", message: `Request TR-${deleteTarget.DOC_NO} deleted.` });
  //       setDeleteTarget(null);
  //       await loadRequests(false);
  //     } else {
  //       setNotice({ type: "error", message: res.message || "Failed to delete request" });
  //     }
  //   } catch (e: any) {
  //     setNotice({ type: "error", message: e.message || "Failed to delete request" });
  //   } finally {
  //     setSaving(false);
  //   }

  // };


    const confirmDelete = async () => {
    if (!deleteTarget) return;

    const docNo = (deleteTarget as any).DOC_NO ?? (deleteTarget as any).doc_no;
    const docType = (deleteTarget as any).DOC_TYPE ?? (deleteTarget as any).doc_type ?? "TR";

    if (!docNo) {
      setNotice({ type: "error", message: "Doc No not found for this row." });
      return;
    }

    try {
      setSaving(true);
      await executeDynamicDelete({
        loginid: user?.loginid || "",
        parameter: "TMS_OP_TRANSPORT_REQUEST_DEL",
        code1: user?.company_code,
        code2: String(docNo),
        code3: String(docType),
      });
      setNotice({ type: "success", message: `Request TR-${docNo} deleted.` });
      setDeleteTarget(null);
      await loadRequests(false);
    } catch (e: any) {
      setNotice({ type: "error", message: e.message || "Failed to delete request" });
    } finally {
      setSaving(false);
    }
  };

  const columns = useMemo<ColumnDef<TMSRequest>[]>(
    () => [
      {
        accessorKey: "DOC_NO",
        header: "Req No",
        size: 110,
        cell: ({ row }) => (
          <button
            type="button"
            onClick={() => openEdit(row.original)}
            className="font-bold text-[#00378C] hover:underline cursor-pointer bg-transparent border-none p-0 text-left font-mono"
          >
            TR-{row.original.DOC_NO}
          </button>
        ),
      },
      {
        accessorKey: "DOC_DATE",
        header: "Date",
        size: 110,
        cell: ({ getValue }) => formatDate(String(getValue() || "")),
      },
      {
        accessorKey: "REQUESTED_BY",
        header: "Requested By",
        size: 170,
        cell: ({ getValue }) => <span className="font-medium text-slate-800">{String(getValue() || "-")}</span>,
      },
      {
        accessorKey: "JOB_TYPE",
        header: "Job Type",
        size: 130,
        cell: ({ getValue }) => (
          <span className="px-2 py-0.5 rounded bg-slate-100 font-semibold text-slate-700 text-[11px]">
            {String(getValue() || "DELIVERY")}
          </span>
        ),
      },
      {
        accessorKey: "DEPT_CODE",
        header: "Department",
        size: 140,
        cell: ({ getValue }) => String(getValue() || "-"),
      },
      {
        accessorKey: "PRIORITY",
        header: "Priority",
        size: 120,
        cell: ({ getValue }) => {
          const raw = String(getValue() || "N").toUpperCase();
          const isUrgent = raw === "URGENT" || raw === "U" || raw === "CRITICAL" || raw === "C";
          const label = raw === "U" || raw === "URGENT" ? "URGENT" : raw === "C" || raw === "CRITICAL" ? "CRITICAL" : "NORMAL";
          return (
            <span
              className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                isUrgent
                  ? "bg-rose-100 text-rose-800 border border-rose-200"
                  : "bg-slate-100 text-slate-700 border border-slate-200"
              }`}
            >
              {label}
            </span>
          );
        },
      },
      {
        accessorKey: "REMARKS",
        header: "Remarks",
        size: 240,
        cell: ({ getValue }) => <span className="truncate max-w-xs block">{String(getValue() || "-")}</span>,
      },
      {
        id: "actions",
        header: () => <div className="text-center">Actions</div>,
        size: 90,
        enableSorting: false,
        cell: ({ row }) => (
          <div className="flex items-center justify-center gap-1">
            <Button
              size="icon"
              variant="ghost"
              className="h-7 w-7 text-slate-600 hover:text-[#00378C] hover:bg-[#eff6ff] rounded-md"
              onClick={() => openEdit(row.original)}
              title="Edit Request"
            >
              <Edit2 size={14} />
            </Button>
            <Button
              size="icon"
              variant="ghost"
              className="h-7 w-7 text-slate-600 hover:text-red-600 hover:bg-red-50 rounded-md"
              onClick={() => setDeleteTarget(row.original)}
              title="Delete Request"
            >
              <Trash2 size={14} />
            </Button>
          </div>
        ),
      },
    ],
    [],
  );

  return (
    <div className="freight-airline-tariff-screen wms-master-screen freight-ui-standard freight-dense-form grid gap-2 p-1">
      <AutoDismissAlert notice={notice} onClose={() => setNotice(null)} />

      {viewMode === "list" ? (
        <DataTable
          columns={columns}
          data={requests}
          title={loading ? "Loading" : `${requests.length} Requests`}
          searchValue={search}
          onSearchChange={(v) => {
            setSearch(v);
            setPageIndex(0);
          }}
          searchPlaceholder="Search request #, user, priority..."
          loading={loading}
          emptyText="No transport requests found"
          density="grid"
          enablePagination
          enableExport={false}
          manualPagination={false}
          manualFiltering={false}
          pageIndex={pageIndex}
          pageSize={pageSize}
          totalRows={requests.length}
          columnFilters={columnFilters}
          onColumnFiltersChange={(filters) => {
            setColumnFilters(filters);
            setPageIndex(0);
          }}
          onPageChange={setPageIndex}
          onPageSizeChange={(nextSize) => {
            setPageSize(nextSize);
            setPageIndex(0);
          }}
          actionButton={
            <div className="flex items-center gap-2">
              <Button
                type="button"
                onClick={openNew}
                className="h-8 gap-1.5 bg-[#00378C] text-white hover:bg-[#002d72] shadow-xs text-xs font-semibold px-3.5 rounded-lg"
              >
                <Plus size={14} strokeWidth={2.5} /> New Transport Request
              </Button>
              <FinanceListActionsMenu
                fyPeriod=""
                fyPeriods={[]}
                onFyPeriodChange={() => {}}
                onExport={() =>
                  exportToCsv(
                    requests,
                    columns,
                    `transport-requests-${new Date().toISOString().slice(0, 10)}.csv`,
                  )
                }
                onRefresh={() => loadRequests(false)}
              />
            </div>
          }
          getRowId={(row: any, idx) => String(row.DOC_NO || idx)}
        />
      ) : (
        /* DOCUMENT EDITOR (IN SAME PAGE!) */
        <div className="finance-document-editor flex flex-col space-y-2 bg-white rounded-xl border border-slate-300 shadow-sm p-3">
          {/* Header Command Bar */}
          <div className="commercial-command-header rounded-lg border-b bg-primary px-3.5 py-2 text-primary-foreground shadow-xs flex items-center justify-between gap-3 flex-wrap">
            <FinanceDocumentIdentity
              title="Transport Request"
              documentNo={formData.doc_no > 0 ? String(formData.doc_no) : "NEW"}
              documentDate={formData.doc_date}
              onBack={() => setViewMode("list")}
              headerExpanded={showHeaderDetails}
              onToggleHeader={() => setShowHeaderDetails((prev) => !prev)}
            />

            <div className="flex items-center gap-2">
              <Button
                type="button"
                onClick={() => handleSave()}
                disabled={saving}
                className="rounded-full bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold px-4 py-1 shadow-md inline-flex items-center gap-1.5 transition"
              >
                {saving ? <RefreshCw size={14} className="animate-spin" /> : <Save size={14} />}
                {saving ? "Saving..." : "Save Request"}
              </Button>

              <button
                type="button"
                onClick={() => setViewMode("list")}
                className="rounded-full border border-slate-300 bg-white/10 hover:bg-white/20 text-white text-xs font-semibold px-3 py-1 transition"
              >
                Close
              </button>
            </div>
          </div>

          {/* Form Header */}
          {showHeaderDetails && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 pt-1">
              <div className="finance-payment-header-block border border-slate-300 rounded-lg p-2.5 bg-white shadow-2xs space-y-2">
                <div className="finance-section-title flex items-center gap-1.5 text-xs font-bold text-[#00378C] border-b border-slate-200 pb-1">
                  <span className="finance-section-icon p-1 rounded bg-blue-50 text-[#00378C]">
                    <ClipboardList size={14} />
                  </span>
                  <span>REQUEST HEADER</span>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div>
                    <span className="text-[10px] font-semibold text-slate-700 block mb-0.5">Doc Date *</span>
                    <FreightDatePicker
                      value={formData.doc_date}
                      onChange={(val) => setFormData({ ...formData, doc_date: val })}
                      required
                    />
                  </div>

                  <div>
                    <span className="text-[10px] font-semibold text-slate-700 block mb-0.5">Requested Date</span>
                    <FreightDatePicker
                      value={formData.requested_date}
                      onChange={(val) => setFormData({ ...formData, requested_date: val })}
                    />
                  </div>

                  <label className="flex flex-col gap-0.5">
                    <span className="text-[10px] font-semibold text-slate-700">Requested By *</span>
                    <input
                      type="text"
                      value={formData.requested_by}
                      onChange={(e) => setFormData({ ...formData, requested_by: e.target.value })}
                      placeholder="User / Requester name"
                      className="h-8 px-2 text-xs border border-slate-300 rounded focus:border-blue-500 focus:outline-none"
                    />
                  </label>

                  <label className="flex flex-col gap-0.5">
                    <span className="text-[10px] font-semibold text-slate-700">Department</span>
                    <input
                      type="text"
                      value={formData.dept_code}
                      onChange={(e) => setFormData({ ...formData, dept_code: e.target.value })}
                      className="h-8 px-2 text-xs border border-slate-300 rounded focus:border-blue-500 focus:outline-none"
                    />
                  </label>
                </div>
              </div>

              <div className="finance-payment-header-block border border-slate-300 rounded-lg p-2.5 bg-white shadow-2xs space-y-2">
                <div className="finance-section-title flex items-center gap-1.5 text-xs font-bold text-slate-800 border-b border-slate-200 pb-1">
                  <span className="finance-section-icon p-1 rounded bg-slate-100 text-slate-700">
                    <Calendar size={14} />
                  </span>
                  <span>OPERATION & PRIORITY</span>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs">
                  <label className="flex flex-col gap-0.5">
                    <span className="text-[10px] font-semibold text-slate-700">Job Type</span>
                    <select
                      value={formData.job_type}
                      onChange={(e) => setFormData({ ...formData, job_type: e.target.value })}
                      className="h-8 px-2 text-xs border border-slate-300 rounded focus:border-blue-500 focus:outline-none bg-white"
                    >
                      <option value="DELIVERY">DELIVERY</option>
                      <option value="COLLECTION">COLLECTION</option>
                      <option value="TRANSFER">INTER-WAREHOUSE TRANSFER</option>
                      <option value="PORT_CLEARANCE">PORT CONTAINER PICKUP</option>
                    </select>
                  </label>

                  <label className="flex flex-col gap-0.5">
                    <span className="text-[10px] font-semibold text-slate-700">Priority</span>
                    <select
                      value={formData.priority}
                      onChange={(e) => setFormData({ ...formData, priority: e.target.value })}
                      className="h-8 px-2 text-xs border border-slate-300 rounded focus:border-blue-500 focus:outline-none bg-white font-medium"
                    >
                      <option value="NORMAL">NORMAL</option>
                      <option value="URGENT">URGENT (HIGH PRIORITY)</option>
                      <option value="CRITICAL">CRITICAL (SAME DAY)</option>
                    </select>
                  </label>

                  <label className="col-span-2 flex flex-col gap-0.5">
                    <span className="text-[10px] font-semibold text-slate-700">Overall Remarks</span>
                    <input
                      type="text"
                      value={formData.remarks}
                      onChange={(e) => setFormData({ ...formData, remarks: e.target.value })}
                      placeholder="Special instructions or cargo details"
                      className="h-8 px-2 text-xs border border-slate-300 rounded focus:border-blue-500 focus:outline-none"
                    />
                  </label>
                </div>
              </div>
            </div>
          )}

          {/* Table of Route & Location Lines */}
          <div className="border border-slate-300 rounded-lg overflow-hidden bg-white shadow-2xs">
            <div className="bg-slate-100/90 px-3 py-1.5 border-b border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <MapPin size={13} className="text-[#00378C]" />
                <span className="text-xs font-bold text-slate-800">DISPATCH DESTINATIONS & CARGO</span>
              </div>
              <button
                type="button"
                onClick={addItemRow}
                className="flex items-center gap-1 bg-[#00378C] hover:bg-blue-800 text-white text-[11px] font-semibold px-2.5 py-0.5 rounded shadow-2xs transition"
              >
                <Plus size={12} /> Add Stop / Destination
              </button>
            </div>

            <div className="overflow-x-auto max-h-[300px]">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-slate-50 text-[10px] font-bold text-slate-600 uppercase border-b border-slate-200 sticky top-0 z-10">
                  <tr>
                    <th className="py-2 px-2 text-center w-8">#</th>
                    <th className="py-2 px-2.5 min-w-[170px]">Origin (From) *</th>
                    <th className="py-2 px-2.5 min-w-[170px]">Destination (To) *</th>
                    <th className="py-2 px-2.5 min-w-[170px]">Customer</th>
                    <th className="py-2 px-2 min-w-[100px]">Volume (CBM)</th>
                    <th className="py-2 px-2 min-w-[100px]">Tonnage (KG)</th>
                    <th className="py-2 px-2 min-w-[140px]">Line Remarks</th>
                    <th className="py-2 px-2 text-center w-10">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {formData.items.map((row, idx) => (
                    <tr key={idx} className="hover:bg-slate-50/80">
                      <td className="py-1.5 px-2 text-center text-slate-400 font-mono text-[11px]">
                        {idx + 1}
                      </td>

                      <td className="py-1.5 px-2">
                        <select
                          value={row.start_point}
                          onChange={(e) => updateItem(idx, "start_point", e.target.value)}
                          className="h-7 w-full px-1 text-xs border border-slate-300 rounded focus:border-blue-500 focus:outline-none bg-white font-medium"
                        >
                          <option value="">-- Origin (From) --</option>
                          {locations.map((l) => (
                            <option key={l.POINT_CODE} value={l.POINT_CODE}>
                              {l.POINT_NAME} ({l.POINT_CODE})
                            </option>
                          ))}
                        </select>
                      </td>

                      <td className="py-1.5 px-2">
                        <select
                          value={row.end_point}
                          onChange={(e) => updateItem(idx, "end_point", e.target.value)}
                          className="h-7 w-full px-1 text-xs border border-slate-300 rounded focus:border-blue-500 focus:outline-none bg-white font-medium"
                        >
                          <option value="">-- Destination (To) --</option>
                          {locations.map((l) => (
                            <option key={l.POINT_CODE} value={l.POINT_CODE}>
                              {l.POINT_NAME} ({l.POINT_CODE})
                            </option>
                          ))}
                        </select>
                      </td>

                      <td className="py-1.5 px-2">
                        <select
                          value={row.cust_code}
                          onChange={(e) => updateItem(idx, "cust_code", e.target.value)}
                          className="h-7 w-full px-1 text-xs border border-slate-300 rounded focus:border-blue-500 focus:outline-none bg-white"
                        >
                          <option value="">-- Customer --</option>
                          {customers.map((c) => (
                            <option key={c.CUST_CODE} value={c.CUST_CODE}>
                              {c.CUST_NAME}
                            </option>
                          ))}
                        </select>
                      </td>

                      <td className="py-1.5 px-2">
                        <input
                          type="number"
                          step="0.01"
                          value={row.total_volume}
                          onChange={(e) => updateItem(idx, "total_volume", Number(e.target.value))}
                          placeholder="0.00"
                          className="h-7 w-full px-2 text-xs font-mono border border-slate-300 rounded focus:border-blue-500 focus:outline-none text-right"
                        />
                      </td>

                      <td className="py-1.5 px-2">
                        <input
                          type="number"
                          step="0.01"
                          value={row.total_tonnage}
                          onChange={(e) => updateItem(idx, "total_tonnage", Number(e.target.value))}
                          placeholder="0.00"
                          className="h-7 w-full px-2 text-xs font-mono border border-slate-300 rounded focus:border-blue-500 focus:outline-none text-right"
                        />
                      </td>

                      <td className="py-1.5 px-2">
                        <input
                          type="text"
                          value={row.remarks}
                          onChange={(e) => updateItem(idx, "remarks", e.target.value)}
                          placeholder="Stop remarks"
                          className="h-7 w-full px-2 text-xs border border-slate-300 rounded focus:border-blue-500 focus:outline-none"
                        />
                      </td>

                      <td className="py-1.5 px-2 text-center">
                        <button
                          type="button"
                          onClick={() => removeItemRow(idx)}
                          disabled={formData.items.length <= 1}
                          className="text-slate-400 hover:text-rose-600 disabled:opacity-30 p-1 rounded transition"
                          title="Delete Line"
                        >
                          <Trash2 size={14} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="bg-slate-900 text-white px-4 py-2 flex items-center justify-between text-xs font-semibold">
              <span>TOTAL ITEMS: {formData.items.length}</span>
              <div className="flex items-center gap-6">
                <span>TOTAL VOLUME: <strong className="text-blue-400">{totalVolume.toFixed(2)} CBM</strong></span>
                <span>TOTAL WEIGHT: <strong className="text-emerald-400">{totalTonnage.toFixed(2)} KG</strong></span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── DELETE DIALOG ── */}
      <Dialog
        open={Boolean(deleteTarget)}
        title="Delete Transport Request"
        description={`Are you sure you want to delete transport request TR-${deleteTarget?.DOC_NO}? This action cannot be undone.`}
        compact
        tone="danger"
        onClose={() => setDeleteTarget(null)}
        footer={
          <>
            <Button variant="outline" onClick={() => setDeleteTarget(null)}>
              Cancel
            </Button>
            <Button
              className="bg-red-600 text-white hover:bg-red-700"
              disabled={saving}
              onClick={confirmDelete}
            >
              {saving ? "Deleting..." : "Delete Request"}
            </Button>
          </>
        }
      >
        <span />
      </Dialog>
    </div>
  );
};
