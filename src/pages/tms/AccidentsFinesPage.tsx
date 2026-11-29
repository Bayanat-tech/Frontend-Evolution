import React, { useEffect, useMemo, useState } from "react";
import { AlertTriangle, Plus, Edit2, Trash2, X, RefreshCw, Save } from "lucide-react";
import type { ColumnDef, ColumnFiltersState } from "@tanstack/react-table";
import { tmsApi, TMSAccidentFine, TMSVehicle, TMSDriver } from "../../api/tms";
import { Button } from "../../components/ui/Button";
import { DataTable } from "../../components/ui/DataTable";
import { Dialog } from "../../components/ui/Dialog";
import { AutoDismissAlert } from "../../components/ui/AutoDismissAlert";
import { FinanceListActionsMenu } from "../../components/finance/FinanceListActionsMenu";
import { exportToCsv } from "../../components/ui/ExportCSVButton";
import { FreightDatePicker } from "../../components/freight/FreightDatePicker";
import { formatDate } from "../../utils/date";

export const AccidentsFinesPage: React.FC = () => {
  const [records, setRecords] = useState<TMSAccidentFine[]>([]);
  const [vehicles, setVehicles] = useState<TMSVehicle[]>([]);
  const [drivers, setDrivers] = useState<TMSDriver[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [viewMode, setViewMode] = useState<"list" | "editor">("list");
  const [editingDocNo, setEditingDocNo] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<TMSAccidentFine | null>(null);
  const [notice, setNotice] = useState<{ type: "success" | "error"; message: string } | null>(null);
  const [columnFilters, setColumnFilters] = useState<ColumnFiltersState>([]);
  const [pageIndex, setPageIndex] = useState(0);
  const [pageSize, setPageSize] = useState(25);

  const initialFormState = {
    doc_type: "AF",
    doc_no: "",
    doc_date: new Date().toISOString().substring(0, 10),
    vehicle_code: "",
    emp_id: "",
    classification: "FINE",
    fine_code: "SPEEDING",
    amount: 0,
    location: "",
    accident_status: "PENDING",
    accident_date: new Date().toISOString().substring(0, 10),
    police_rep_no: "",
    insurance_claim_no: "",
    remarks: "",
  };

  const [formData, setFormData] = useState<any>(initialFormState);

  const loadData = async (clearNotice = true) => {
    try {
      setLoading(true);
      if (clearNotice) setNotice(null);
      const [aRes, vRes, dRes] = await Promise.allSettled([
        tmsApi.getAccidentsFines(),
        tmsApi.getVehicles(),
        tmsApi.getDrivers(),
      ]);
      if (aRes.status === "fulfilled" && aRes.value.success) setRecords(aRes.value.data || []);
      if (vRes.status === "fulfilled" && vRes.value.success) setVehicles(vRes.value.data || []);
      if (dRes.status === "fulfilled" && dRes.value.success) setDrivers(dRes.value.data || []);
    } catch (e: any) {
      setNotice({ type: "error", message: e.message || "Failed to load accidents/fines records" });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const openNew = () => {
    setEditingDocNo(null);
    setFormData({
      ...initialFormState,
      vehicle_code: vehicles.length > 0 ? vehicles[0].VEHICLE_NO : "",
      emp_id: drivers.length > 0 ? drivers[0].EMP_ID : "",
    });
    setNotice(null);
    setViewMode("editor");
  };

  const openEdit = (r: TMSAccidentFine) => {
    setEditingDocNo(r.DOC_NO);
    setFormData({
      doc_type: r.DOC_TYPE || "AF",
      doc_no: r.DOC_NO,
      doc_date: r.DOC_DATE ? String(r.DOC_DATE).substring(0, 10) : new Date().toISOString().substring(0, 10),
      vehicle_code: r.VEHICLE_CODE || "",
      emp_id: r.EMP_ID || "",
      classification: r.CLASSIFICATION || "FINE",
      fine_code: r.FINE_CODE || "",
      amount: r.AMOUNT || 0,
      location: r.LOCATION || "",
      accident_status: r.ACCIDENT_STATUS || "PENDING",
      accident_date: r.ACCIDENT_DATE ? String(r.ACCIDENT_DATE).substring(0, 10) : new Date().toISOString().substring(0, 10),
      police_rep_no: r.POLICE_REP_NO || "",
      insurance_claim_no: r.INSURANCE_CLAIM_NO || "",
      remarks: r.REMARKS || "",
    });
    setNotice(null);
    setViewMode("editor");
  };

  const handleSave = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!formData.vehicle_code) {
      setNotice({ type: "error", message: "Vehicle is required" });
      return;
    }
    try {
      setSaving(true);
      const res = await tmsApi.saveAccidentFine(formData);
      if (res.success) {
        setNotice({ type: "success", message: editingDocNo ? "Record updated" : "Incident / fine recorded" });
        setViewMode("list");
        await loadData(false);
      } else {
        setNotice({ type: "error", message: res.message || "Failed to save record" });
      }
    } catch (e: any) {
      setNotice({ type: "error", message: e.message || "Error saving record" });
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      setSaving(true);
      const res = await tmsApi.deleteAccidentFine(deleteTarget.DOC_NO);
      if (res.success) {
        setNotice({ type: "success", message: "Record deleted" });
        setDeleteTarget(null);
        await loadData(false);
      } else {
        setNotice({ type: "error", message: res.message || "Failed to delete" });
      }
    } catch (e: any) {
      setNotice({ type: "error", message: e.message || "Error deleting record" });
    } finally {
      setSaving(false);
    }
  };

  const columns = useMemo<ColumnDef<TMSAccidentFine>[]>(
    () => [
      {
        accessorKey: "DOC_NO",
        header: "Ref #",
        size: 110,
        cell: ({ row }) => (
          <button
            type="button"
            onClick={() => openEdit(row.original)}
            className="font-semibold text-[#00378C] hover:underline cursor-pointer bg-transparent border-none p-0 text-left font-mono"
          >
            {row.original.DOC_NO}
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
        accessorKey: "CLASSIFICATION",
        header: "Type",
        size: 110,
        cell: ({ getValue }) => {
          const val = String(getValue() || "FINE");
          const isAccident = val === "ACCIDENT";
          return (
            <span
              className={`px-2 py-0.5 rounded text-[11px] font-semibold border ${
                isAccident
                  ? "bg-rose-50 text-rose-800 border-rose-200"
                  : "bg-amber-50 text-amber-800 border-amber-200"
              }`}
            >
              {val}
            </span>
          );
        },
      },
      {
        accessorKey: "VEHICLE_CODE",
        header: "Vehicle",
        size: 130,
        cell: ({ getValue }) => <span className="font-medium text-slate-800">{String(getValue() || "-")}</span>,
      },
      {
        accessorKey: "DRIVER_NAME",
        header: "Driver",
        size: 160,
        cell: ({ row }) => row.original.DRIVER_NAME || row.original.EMP_ID || "-",
      },
      {
        accessorKey: "FINE_CODE",
        header: "Violation / Fine Code",
        size: 150,
        cell: ({ getValue }) => String(getValue() || "-"),
      },
      {
        accessorKey: "AMOUNT",
        header: "Amount (OMR)",
        size: 120,
        cell: ({ getValue }) => (
          <span className="font-bold text-slate-900 text-right block font-mono">
            {Number(getValue() || 0).toLocaleString()}
          </span>
        ),
      },
      {
        accessorKey: "LOCATION",
        header: "Location",
        size: 160,
        cell: ({ getValue }) => String(getValue() || "-"),
      },
      {
        accessorKey: "ACCIDENT_STATUS",
        header: "Status",
        size: 120,
        cell: ({ getValue }) => {
          const val = String(getValue() || "PENDING");
          return (
            <span
              className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                val === "SETTLED" || val === "CLOSED"
                  ? "bg-emerald-100 text-emerald-800"
                  : "bg-slate-100 text-slate-700"
              }`}
            >
              {val}
            </span>
          );
        },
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
              title="Edit Record"
            >
              <Edit2 size={14} />
            </Button>
            <Button
              size="icon"
              variant="ghost"
              className="h-7 w-7 text-slate-600 hover:text-red-600 hover:bg-red-50 rounded-md"
              onClick={() => setDeleteTarget(row.original)}
              title="Delete Record"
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
    <section className="freight-airline-tariff-screen wms-master-screen wms-simple-master-page freight-ui-standard freight-dense-form grid gap-2 p-1">
      {/* ── Top Header ── */}
      <div className="tariff-page-header flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-3">
          <span className="tariff-page-icon">
            <AlertTriangle size={18} />
          </span>
          <div className="min-w-0">
            <h1 className="m-0 truncate text-lg font-bold leading-tight text-slate-900">
              {viewMode === "editor"
                ? editingDocNo
                  ? `Edit Incident / Fine ${editingDocNo}`
                  : "Record Fine or Accident"
                : "Accidents & Traffic Fines"}
            </h1>
          </div>
        </div>

        {viewMode === "editor" && (
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setFormData(initialFormState)}
              disabled={saving}
              className="h-8 gap-1.5 text-xs font-semibold px-3 rounded-lg cursor-pointer"
            >
              <RefreshCw size={13} /> Reset
            </Button>
            <Button
              type="button"
              onClick={handleSave}
              disabled={saving}
              className="h-8 gap-1.5 bg-[#00378C] text-white hover:bg-[#002d72] shadow-xs text-xs font-semibold px-4 rounded-lg cursor-pointer transition-colors"
            >
              <Save size={14} /> {saving ? "Saving..." : editingDocNo ? "Update" : "Save"}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="icon"
              onClick={() => setViewMode("list")}
              disabled={saving}
              className="h-8 w-8 rounded-lg cursor-pointer"
            >
              <X size={16} />
            </Button>
          </div>
        )}
      </div>

      <AutoDismissAlert notice={notice} onClose={() => setNotice(null)} />

      {/* ── LIST VIEW ── */}
      {viewMode === "list" && (
        <DataTable
          columns={columns}
          data={records}
          title={loading ? "Loading" : `${records.length} Records`}
          searchValue={search}
          onSearchChange={(v) => {
            setSearch(v);
            setPageIndex(0);
          }}
          searchPlaceholder="Search fine, vehicle, police ref..."
          loading={loading}
          emptyText="No accident or fine records found"
          density="grid"
          enablePagination
          enableExport={false}
          manualPagination={false}
          manualFiltering={false}
          pageIndex={pageIndex}
          pageSize={pageSize}
          totalRows={records.length}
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
                <Plus size={14} strokeWidth={2.5} /> Record Fine / Accident
              </Button>
              <FinanceListActionsMenu
                fyPeriod=""
                fyPeriods={[]}
                onFyPeriodChange={() => {}}
                onExport={() =>
                  exportToCsv(
                    records,
                    columns,
                    `accidents-and-fines-${new Date().toISOString().slice(0, 10)}.csv`,
                  )
                }
                onRefresh={() => loadData(false)}
              />
            </div>
          }
          getRowId={(row: any, idx) => row.DOC_NO || String(idx)}
        />
      )}

      {/* ── IN-PAGE EDITOR VIEW (NO MODAL!) ── */}
      {viewMode === "editor" && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6 space-y-6">
          <div className="border-b border-slate-100 pb-3">
            <h2 className="text-sm font-bold text-slate-800 uppercase tracking-wide">
              Incident, Violation & Insurance Data
            </h2>
          </div>

          <form onSubmit={handleSave} className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Document Date *
                </label>
                <FreightDatePicker
                  value={formData.doc_date}
                  onChange={(val) => setFormData({ ...formData, doc_date: val })}
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Classification *
                </label>
                <select
                  value={formData.classification}
                  onChange={(e) => setFormData({ ...formData, classification: e.target.value })}
                  className="w-full h-8 px-2.5 text-xs border border-slate-300 rounded-md focus:border-blue-500 focus:outline-none bg-white font-semibold"
                >
                  <option value="FINE">TRAFFIC FINE / PENALTY</option>
                  <option value="ACCIDENT">ROAD ACCIDENT</option>
                  <option value="DAMAGE">FLEET DAMAGE</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Vehicle *
                </label>
                <select
                  required
                  value={formData.vehicle_code}
                  onChange={(e) => setFormData({ ...formData, vehicle_code: e.target.value })}
                  className="w-full h-8 px-2.5 text-xs border border-slate-300 rounded-md focus:border-blue-500 focus:outline-none bg-white font-medium"
                >
                  <option value="">-- Select Vehicle --</option>
                  {vehicles.map((v) => (
                    <option key={v.VEHICLE_NO} value={v.VEHICLE_NO}>
                      {v.VEHICLE_NO} {v.VEHICLE_REGNO ? `(${v.VEHICLE_REGNO})` : ""}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Driver Involved
                </label>
                <select
                  value={formData.emp_id}
                  onChange={(e) => setFormData({ ...formData, emp_id: e.target.value })}
                  className="w-full h-8 px-2.5 text-xs border border-slate-300 rounded-md focus:border-blue-500 focus:outline-none bg-white font-medium"
                >
                  <option value="">-- Select Driver --</option>
                  {drivers.map((d) => (
                    <option key={d.EMP_ID} value={d.EMP_ID}>
                      {d.EMP_ID} - {d.EMP_NAME}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Violation / Fine Code
                </label>
                <input
                  type="text"
                  placeholder="e.g. SPEEDING, RED_LIGHT, OVERWEIGHT"
                  value={formData.fine_code}
                  onChange={(e) => setFormData({ ...formData, fine_code: e.target.value })}
                  className="w-full h-8 px-2.5 text-xs border border-slate-300 rounded-md focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Penalty / Fine Amount (OMR)
                </label>
                <input
                  type="number"
                  step="0.01"
                  value={formData.amount}
                  onChange={(e) => setFormData({ ...formData, amount: Number(e.target.value) })}
                  className="w-full h-8 px-2.5 text-xs border border-slate-300 rounded-md focus:border-blue-500 focus:outline-none font-mono font-bold"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Incident Location
                </label>
                <input
                  type="text"
                  placeholder="Street / Highway / City"
                  value={formData.location}
                  onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                  className="w-full h-8 px-2.5 text-xs border border-slate-300 rounded-md focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Settlement Status
                </label>
                <select
                  value={formData.accident_status}
                  onChange={(e) => setFormData({ ...formData, accident_status: e.target.value })}
                  className="w-full h-8 px-2.5 text-xs border border-slate-300 rounded-md focus:border-blue-500 focus:outline-none bg-white font-medium"
                >
                  <option value="PENDING">PENDING PAYMENT</option>
                  <option value="PAID_BY_COMPANY">PAID BY COMPANY</option>
                  <option value="DEDUCTED_DRIVER">DEDUCTED FROM DRIVER</option>
                  <option value="INSURANCE_CLAIM">INSURANCE CLAIM IN-PROGRESS</option>
                  <option value="SETTLED">SETTLED & CLOSED</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Incident Date
                </label>
                <FreightDatePicker
                  value={formData.accident_date}
                  onChange={(val) => setFormData({ ...formData, accident_date: val })}
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Police Report Ref #
                </label>
                <input
                  type="text"
                  placeholder="ROP / Police case number"
                  value={formData.police_rep_no}
                  onChange={(e) => setFormData({ ...formData, police_rep_no: e.target.value })}
                  className="w-full h-8 px-2.5 text-xs border border-slate-300 rounded-md focus:border-blue-500 focus:outline-none font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Insurance Claim No
                </label>
                <input
                  type="text"
                  placeholder="Claim identifier"
                  value={formData.insurance_claim_no}
                  onChange={(e) => setFormData({ ...formData, insurance_claim_no: e.target.value })}
                  className="w-full h-8 px-2.5 text-xs border border-slate-300 rounded-md focus:border-blue-500 focus:outline-none font-mono"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Remarks & Incident Notes
              </label>
              <textarea
                rows={3}
                placeholder="Details of accident damage, fault statement, dispute details..."
                value={formData.remarks}
                onChange={(e) => setFormData({ ...formData, remarks: e.target.value })}
                className="w-full p-2.5 text-xs border border-slate-300 rounded-md focus:border-blue-500 focus:outline-none"
              />
            </div>
          </form>
        </div>
      )}

      {/* ── DELETE DIALOG ── */}
      <Dialog
        open={Boolean(deleteTarget)}
        title="Delete Record"
        description={`Are you sure you want to delete incident record ${deleteTarget?.DOC_NO}? This action cannot be undone.`}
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
              {saving ? "Deleting..." : "Delete Record"}
            </Button>
          </>
        }
      >
        <span />
      </Dialog>
    </section>
  );
};
