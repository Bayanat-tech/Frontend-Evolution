import React, { useEffect, useMemo, useState } from "react";
import {
  ClipboardList,
  Plus,
  Search,
  Trash2,
  X,
  FileText,
  Save,
  RefreshCw,
  Building2,
  Layers,
  MapPin,
  Calendar,
  AlertCircle
} from "lucide-react";
import {
  tmsApi,
  TMSRequest,
  TMSLocation,
  TMSCustomer
} from "../../api/tms";
import { Button } from "../../components/ui/Button";
import { Badge } from "../../components/ui/Badge";
import { AutoDismissAlert } from "../../components/ui/AutoDismissAlert";
import { FinanceDocumentIdentity } from "../../components/finance/FinanceDocumentIdentity";
import { formatDate } from "../../utils/date";

export const TransportRequestPage: React.FC = () => {
  const [viewMode, setViewMode] = useState<"list" | "editor">("list");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ type: "success" | "error"; message: string } | null>(null);
  const [showHeaderDetails, setShowHeaderDetails] = useState(true);

  // Lists
  const [requests, setRequests] = useState<TMSRequest[]>([]);
  const [locations, setLocations] = useState<TMSLocation[]>([]);
  const [customers, setCustomers] = useState<TMSCustomer[]>([]);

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
        remarks: ""
      }
    ]
  };

  const [formData, setFormData] = useState(initialFormState);

  const loadRequests = async () => {
    try {
      setLoading(true);
      const [rRes, locRes, custRes] = await Promise.allSettled([
        tmsApi.getRequests(),
        tmsApi.getLocations(),
        tmsApi.getCustomers()
      ]);

      if (rRes.status === "fulfilled" && rRes.value.success) setRequests(rRes.value.data || []);
      if (locRes.status === "fulfilled" && locRes.value.success) setLocations(locRes.value.data || []);
      if (custRes.status === "fulfilled" && custRes.value.success) setCustomers(custRes.value.data || []);
    } catch (e: any) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadRequests();
  }, []);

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
          cust_code: "",
          total_volume: 0,
          total_tonnage: 0,
          remarks: ""
        }
      ]
    });
    setViewMode("editor");
  };

  const addItemRow = () => {
    const nextSno = formData.items.length + 1;
    setFormData((prev) => ({
      ...prev,
      items: [
        ...prev.items,
        {
          serial_no: nextSno,
          start_point: prev.items[0]?.start_point || "",
          end_point: prev.items[0]?.end_point || "",
          cust_code: "",
          total_volume: 0,
          total_tonnage: 0,
          remarks: ""
        }
      ]
    }));
  };

  const removeItemRow = (idx: number) => {
    if (formData.items.length <= 1) return;
    setFormData((prev) => ({
      ...prev,
      items: prev.items.filter((_, i) => i !== idx).map((it, i) => ({ ...it, serial_no: i + 1 }))
    }));
  };

  const updateItem = (idx: number, field: string, val: any) => {
    setFormData((prev) => {
      const updated = [...prev.items];
      updated[idx] = { ...updated[idx], [field]: val };
      return { ...prev, items: updated };
    });
  };

  const handleDelete = async (docNo: number) => {
    if (!window.confirm(`Are you sure you want to delete transport request TR-${docNo}?`)) return;
    try {
      const res = await tmsApi.deleteRequest(docNo);
      if (res.success) {
        setNotice({ type: "success", message: `Transport Request TR-${docNo} deleted successfully.` });
        loadRequests();
      } else {
        setNotice({ type: "error", message: res.message });
      }
    } catch (e: any) {
      setNotice({ type: "error", message: e.message });
    }
  };

  const handleSave = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    try {
      setSaving(true);
      const res = await tmsApi.saveRequest(formData);
      if (res.success) {
        setNotice({ type: "success", message: `Transport Request TR-${res.doc_no || formData.doc_no} saved successfully!` });
        await loadRequests();
        setViewMode("list");
      } else {
        setNotice({ type: "error", message: res.message });
      }
    } catch (e: any) {
      setNotice({ type: "error", message: e.message });
    } finally {
      setSaving(false);
    }
  };

  const filteredRequests = useMemo(() => {
    return requests.filter((r) => {
      if (!search.trim()) return true;
      const q = search.toLowerCase();
      return (
        String(r.DOC_NO).includes(q) ||
        (r.REQUESTED_BY || "").toLowerCase().includes(q) ||
        (r.JOB_TYPE || "").toLowerCase().includes(q) ||
        (r.DEPT_CODE || "").toLowerCase().includes(q) ||
        (r.REMARKS || "").toLowerCase().includes(q)
      );
    });
  }, [requests, search]);

  const totalVolume = formData.items.reduce((sum, it) => sum + (Number(it.total_volume) || 0), 0);
  const totalTonnage = formData.items.reduce((sum, it) => sum + (Number(it.total_tonnage) || 0), 0);

  return (
    <div className="finance-document-ui min-h-screen bg-slate-50 flex flex-col p-3 sm:p-4 space-y-3 font-sans">
      <AutoDismissAlert notice={notice} onClose={() => setNotice(null)} />

      {/* LIST VIEW */}
      {viewMode === "list" ? (
        <div className="flex flex-col space-y-3">
          {/* Header Bar */}
          <div className="bg-white rounded-xl border border-slate-300 shadow-xs p-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-lg bg-blue-50 border border-blue-200 flex items-center justify-center text-blue-700 shadow-2xs">
                <ClipboardList size={22} />
              </div>
              <div>
                <h1 className="text-base font-bold text-slate-900 flex items-center gap-2 m-0">
                  Transport Requests
                  <span className="text-[11px] font-semibold text-slate-500 bg-slate-100 border border-slate-200 px-2 py-0.5 rounded-full">
                    TMS-REQ
                  </span>
                </h1>
                <p className="text-xs text-slate-500 m-0">
                  Manage freight transportation requests, pickup / delivery requirements, and volume allocations.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <div className="relative">
                <Search className="absolute left-2.5 top-2 text-slate-400" size={15} />
                <input
                  type="text"
                  placeholder="Search request #, user, remarks..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="pl-8 pr-3 py-1.5 text-xs border border-slate-300 rounded-lg w-64 focus:outline-none focus:ring-1 focus:ring-blue-500 bg-slate-50/50"
                />
              </div>

              <button
                type="button"
                onClick={loadRequests}
                disabled={loading}
                className="p-1.5 border border-slate-300 rounded-lg text-slate-600 hover:bg-slate-100 transition shadow-2xs"
                title="Refresh Requests"
              >
                <RefreshCw size={15} className={loading ? "animate-spin" : ""} />
              </button>

              <button
                type="button"
                onClick={openNew}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-[#00378C] hover:bg-blue-800 text-white text-xs font-bold rounded-lg shadow-xs transition"
              >
                <Plus size={15} />
                New Transport Request
              </button>
            </div>
          </div>

          {/* Table */}
          <div className="bg-white rounded-xl border border-slate-300 shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-700 border-collapse">
                <thead className="bg-slate-100/80 text-[11px] font-bold text-slate-700 uppercase tracking-wide border-b border-slate-200 select-none">
                  <tr>
                    <th className="py-2.5 px-3">REQ NO</th>
                    <th className="py-2.5 px-3">DATE</th>
                    <th className="py-2.5 px-3">REQUESTED BY</th>
                    <th className="py-2.5 px-3">JOB TYPE</th>
                    <th className="py-2.5 px-3">DEPARTMENT</th>
                    <th className="py-2.5 px-3">PRIORITY</th>
                    <th className="py-2.5 px-3">REMARKS</th>
                    <th className="py-2.5 px-3 text-right">ACTIONS</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {loading ? (
                    <tr>
                      <td colSpan={8} className="py-12 text-center text-slate-400">
                        <RefreshCw size={22} className="animate-spin mx-auto mb-2 text-blue-600" />
                        Loading transport requests...
                      </td>
                    </tr>
                  ) : filteredRequests.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-12 text-center text-slate-400">
                        <ClipboardList size={28} className="mx-auto mb-2 text-slate-300" />
                        No transport requests found.
                      </td>
                    </tr>
                  ) : (
                    filteredRequests.map((r) => (
                      <tr key={r.DOC_NO} className="hover:bg-blue-50/40 transition-colors">
                        <td className="py-2.5 px-3 font-bold font-mono text-[#00378C]">
                          TR-{r.DOC_NO}
                        </td>
                        <td className="py-2.5 px-3 text-slate-600">
                          {formatDate(r.DOC_DATE)}
                        </td>
                        <td className="py-2.5 px-3 font-medium text-slate-800">
                          {r.REQUESTED_BY || "-"}
                        </td>
                        <td className="py-2.5 px-3">
                          <span className="px-2 py-0.5 rounded bg-slate-100 font-semibold text-slate-700 text-[11px]">
                            {r.JOB_TYPE || "DELIVERY"}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-slate-600">
                          {r.DEPT_CODE || "-"}
                        </td>
                        <td className="py-2.5 px-3">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              r.PRIORITY === "URGENT" || r.PRIORITY === "U"
                                ? "bg-rose-100 text-rose-800 border border-rose-200"
                                : "bg-slate-100 text-slate-700 border border-slate-200"
                            }`}
                          >
                            {r.PRIORITY || "NORMAL"}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-slate-500 truncate max-w-xs">
                          {r.REMARKS || "-"}
                        </td>
                        <td className="py-2.5 px-3 text-right space-x-1">
                          <button
                            type="button"
                            onClick={() => handleDelete(r.DOC_NO)}
                            className="p-1 text-slate-400 hover:text-rose-600 rounded transition"
                            title="Delete Request"
                          >
                            <Trash2 size={14} />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            <div className="px-3 py-2 bg-slate-50 border-t border-slate-200 text-xs text-slate-500 font-medium">
              Showing {filteredRequests.length} of {requests.length} transport requests
            </div>
          </div>
        </div>
      ) : (
        /* DOCUMENT EDITOR */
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
                  <label className="flex flex-col gap-0.5">
                    <span className="text-[10px] font-semibold text-slate-700">Doc Date *</span>
                    <input
                      type="date"
                      value={formData.doc_date}
                      onChange={(e) => setFormData({ ...formData, doc_date: e.target.value })}
                      className="h-8 px-2 text-xs border border-slate-300 rounded focus:border-blue-500 focus:outline-none"
                    />
                  </label>

                  <label className="flex flex-col gap-0.5">
                    <span className="text-[10px] font-semibold text-slate-700">Requested Date</span>
                    <input
                      type="date"
                      value={formData.requested_date}
                      onChange={(e) => setFormData({ ...formData, requested_date: e.target.value })}
                      className="h-8 px-2 text-xs border border-slate-300 rounded focus:border-blue-500 focus:outline-none"
                    />
                  </label>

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
                      <option value="PICKUP">PICKUP</option>
                      <option value="TRANSFER">TRANSFER</option>
                      <option value="IMPORT">IMPORT</option>
                      <option value="EXPORT">EXPORT</option>
                    </select>
                  </label>

                  <label className="flex flex-col gap-0.5">
                    <span className="text-[10px] font-semibold text-slate-700">Priority</span>
                    <select
                      value={formData.priority}
                      onChange={(e) => setFormData({ ...formData, priority: e.target.value })}
                      className="h-8 px-2 text-xs border border-slate-300 rounded focus:border-blue-500 focus:outline-none bg-white"
                    >
                      <option value="NORMAL">NORMAL</option>
                      <option value="HIGH">HIGH</option>
                      <option value="URGENT">URGENT</option>
                    </select>
                  </label>

                  <label className="col-span-2 flex flex-col gap-0.5">
                    <span className="text-[10px] font-semibold text-slate-700">Remarks / Instructions</span>
                    <input
                      type="text"
                      value={formData.remarks}
                      onChange={(e) => setFormData({ ...formData, remarks: e.target.value })}
                      placeholder="Special instructions or cargo details..."
                      className="h-8 px-2 text-xs border border-slate-300 rounded focus:border-blue-500 focus:outline-none"
                    />
                  </label>
                </div>
              </div>
            </div>
          )}

          {/* Lines Table */}
          <div className="border border-slate-300 rounded-lg overflow-hidden bg-white shadow-2xs mt-1">
            <div className="bg-slate-100 px-3 py-2 border-b border-slate-200 flex items-center justify-between flex-wrap gap-2">
              <div className="flex items-center gap-2">
                <span className="p-1 rounded bg-blue-100 text-[#00378C]">
                  <Layers size={15} />
                </span>
                <span className="text-xs font-bold text-slate-800 uppercase tracking-wide">
                  Stops & Cargo Details
                </span>
                <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-blue-100 text-[#00378C] border border-blue-200">
                  {formData.items.length} lines
                </span>
              </div>

              <button
                type="button"
                onClick={addItemRow}
                className="flex items-center gap-1.5 px-2.5 py-1 text-xs font-bold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-md transition shadow-2xs"
              >
                <Plus size={14} /> Add Cargo Line
              </button>
            </div>

            <div className="overflow-x-auto max-h-[300px]">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-slate-50 text-[10px] font-bold text-slate-600 uppercase border-b border-slate-200 sticky top-0 z-10">
                  <tr>
                    <th className="py-2 px-2 text-center w-8">#</th>
                    <th className="py-2 px-2.5 min-w-[140px]">Origin (From) *</th>
                    <th className="py-2 px-2.5 min-w-[140px]">Destination (To) *</th>
                    <th className="py-2 px-2.5 min-w-[140px]">Customer</th>
                    <th className="py-2 px-2 min-w-[90px]">Volume (CBM)</th>
                    <th className="py-2 px-2 min-w-[90px]">Tonnage (KG)</th>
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
                          <option value="">-- Origin --</option>
                          {locations.map((l) => (
                            <option key={l.POINT_CODE} value={l.POINT_CODE}>
                              {l.POINT_NAME}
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
                          <option value="">-- Destination --</option>
                          {locations.map((l) => (
                            <option key={l.POINT_CODE} value={l.POINT_CODE}>
                              {l.POINT_NAME}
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
                          className="h-7 w-full px-2 text-xs font-mono border border-slate-300 rounded focus:border-blue-500 focus:outline-none"
                        />
                      </td>

                      <td className="py-1.5 px-2">
                        <input
                          type="number"
                          step="0.01"
                          value={row.total_tonnage}
                          onChange={(e) => updateItem(idx, "total_tonnage", Number(e.target.value))}
                          placeholder="0.00"
                          className="h-7 w-full px-2 text-xs font-mono border border-slate-300 rounded focus:border-blue-500 focus:outline-none"
                        />
                      </td>

                      <td className="py-1.5 px-2">
                        <input
                          type="text"
                          value={row.remarks}
                          onChange={(e) => updateItem(idx, "remarks", e.target.value)}
                          placeholder="Remarks"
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
    </div>
  );
};
