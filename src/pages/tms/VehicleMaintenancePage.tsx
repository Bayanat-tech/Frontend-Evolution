import React, { useEffect, useMemo, useState } from "react";
import { Wrench, Plus, Edit2, Trash2, X, RefreshCw, Save } from "lucide-react";
import type { ColumnDef, ColumnFiltersState } from "@tanstack/react-table";
import { tmsApi, TMSMaintenance, TMSVehicle, TMSDriver } from "../../api/tms";
import { Button } from "../../components/ui/Button";
import { DataTable } from "../../components/ui/DataTable";
import { Dialog } from "../../components/ui/Dialog";
import { AutoDismissAlert } from "../../components/ui/AutoDismissAlert";
import { FinanceListActionsMenu } from "../../components/finance/FinanceListActionsMenu";
import { exportToCsv } from "../../components/ui/ExportCSVButton";
import { FreightDatePicker } from "../../components/freight/FreightDatePicker";
import { formatDate } from "../../utils/date";

export const VehicleMaintenancePage: React.FC = () => {
  const [records, setRecords] = useState<TMSMaintenance[]>([]);
  const [vehicles, setVehicles] = useState<TMSVehicle[]>([]);
  const [drivers, setDrivers] = useState<TMSDriver[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [viewMode, setViewMode] = useState<"list" | "editor">("list");
  const [editingDocNo, setEditingDocNo] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<TMSMaintenance | null>(null);
  const [notice, setNotice] = useState<{ type: "success" | "error"; message: string } | null>(null);
  const [columnFilters, setColumnFilters] = useState<ColumnFiltersState>([]);
  const [pageIndex, setPageIndex] = useState(0);
  const [pageSize, setPageSize] = useState(25);

  const initialFormState = {
    doc_type: "MT",
    doc_no: "",
    doc_date: new Date().toISOString().substring(0, 10),
    service_station_name: "",
    vehicle_code: "",
    contact_person: "",
    payment_mode: "CASH",
    service_type: "PERIODIC",
    emp_id: "",
    start_meter_reading: 0,
    end_meter_reading: 0,
    remarks: "",
  };

  const [formData, setFormData] = useState<any>(initialFormState);

  const loadData = async (clearNotice = true) => {
    try {
      setLoading(true);
      if (clearNotice) setNotice(null);
      const [mRes, vRes, dRes] = await Promise.allSettled([
        tmsApi.getMaintenance(),
        tmsApi.getVehicles(),
        tmsApi.getDrivers(),
      ]);
      if (mRes.status === "fulfilled" && mRes.value.success) setRecords(mRes.value.data || []);
      if (vRes.status === "fulfilled" && vRes.value.success) setVehicles(vRes.value.data || []);
      if (dRes.status === "fulfilled" && dRes.value.success) setDrivers(dRes.value.data || []);
    } catch (e: any) {
      setNotice({ type: "error", message: e.message || "Failed to load maintenance records" });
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

  const openEdit = (m: TMSMaintenance) => {
    setEditingDocNo(m.DOC_NO);
    setFormData({
      doc_type: m.DOC_TYPE || "MT",
      doc_no: m.DOC_NO,
      doc_date: m.DOC_DATE ? String(m.DOC_DATE).substring(0, 10) : new Date().toISOString().substring(0, 10),
      service_station_name: m.SERVICE_STATION_NAME || "",
      vehicle_code: m.VEHICLE_CODE || "",
      contact_person: m.CONTACT_PERSON || "",
      payment_mode: m.PAYMENT_MODE || "CASH",
      service_type: m.SERVICE_TYPE || "PERIODIC",
      emp_id: m.EMP_ID || "",
      start_meter_reading: m.START_METER_READING || 0,
      end_meter_reading: m.END_METER_READING || 0,
      remarks: m.REMARKS || "",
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
      const res = await tmsApi.saveMaintenance(formData);
      if (res.success) {
        setNotice({ type: "success", message: editingDocNo ? "Maintenance record updated" : "Maintenance record created" });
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
      const res = await tmsApi.deleteMaintenance(deleteTarget.DOC_NO);
      if (res.success) {
        setNotice({ type: "success", message: "Maintenance record deleted" });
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

  const columns = useMemo<ColumnDef<TMSMaintenance>[]>(
    () => [
      {
        accessorKey: "DOC_NO",
        header: "Job #",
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
        accessorKey: "VEHICLE_CODE",
        header: "Vehicle",
        size: 130,
        cell: ({ getValue }) => <span className="font-medium text-slate-800">{String(getValue() || "-")}</span>,
      },
      {
        accessorKey: "SERVICE_TYPE",
        header: "Service Type",
        size: 140,
        cell: ({ getValue }) => (
          <span className="px-2 py-0.5 rounded bg-amber-50 text-amber-800 font-semibold text-[11px] border border-amber-200">
            {String(getValue() || "PERIODIC")}
          </span>
        ),
      },
      {
        accessorKey: "SERVICE_STATION_NAME",
        header: "Workshop / Station",
        size: 180,
        cell: ({ getValue }) => String(getValue() || "-"),
      },
      {
        accessorKey: "START_METER_READING",
        header: "Odometer (KM)",
        size: 120,
        cell: ({ getValue }) => (
          <span className="font-mono text-right block">{Number(getValue() || 0).toLocaleString()}</span>
        ),
      },
      {
        accessorKey: "DRIVER_NAME",
        header: "Driver",
        size: 160,
        cell: ({ row }) => row.original.DRIVER_NAME || row.original.EMP_ID || "-",
      },
      {
        accessorKey: "REMARKS",
        header: "Remarks",
        size: 200,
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
            <Wrench size={18} />
          </span>
          <div className="min-w-0">
            <h1 className="m-0 truncate text-lg font-bold leading-tight text-slate-900">
              {viewMode === "editor" ? (editingDocNo ? `Edit Maintenance Job ${editingDocNo}` : "New Maintenance Job") : "Vehicle Maintenance & Workshop"}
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
          searchPlaceholder="Search maintenance job, vehicle..."
          loading={loading}
          emptyText="No maintenance records found"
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
                <Plus size={14} strokeWidth={2.5} /> New Maintenance Job
              </Button>
              <FinanceListActionsMenu
                fyPeriod=""
                fyPeriods={[]}
                onFyPeriodChange={() => {}}
                onExport={() =>
                  exportToCsv(
                    records,
                    columns,
                    `vehicle-maintenance-register-${new Date().toISOString().slice(0, 10)}.csv`,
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
              Service Order & Workshop Information
            </h2>
          </div>

          <form onSubmit={handleSave} className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Service Date *
                </label>
                <FreightDatePicker
                  value={formData.doc_date}
                  onChange={(val) => setFormData({ ...formData, doc_date: val })}
                  required
                />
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
                  Driver / Handed By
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
                  Service Type
                </label>
                <select
                  value={formData.service_type}
                  onChange={(e) => setFormData({ ...formData, service_type: e.target.value })}
                  className="w-full h-8 px-2.5 text-xs border border-slate-300 rounded-md focus:border-blue-500 focus:outline-none bg-white"
                >
                  <option value="PERIODIC">PERIODIC MAINTENANCE (PDI)</option>
                  <option value="OIL_CHANGE">OIL & FILTER REPLACEMENT</option>
                  <option value="TYRES">TYRE ROTATION / CHANGE</option>
                  <option value="BRAKES">BRAKE PAD & LINING</option>
                  <option value="ELECTRICAL">BATTERY / ELECTRICAL</option>
                  <option value="BREAKDOWN">EMERGENCY BREAKDOWN</option>
                  <option value="INSPECTION">RTA / POLICE PASSING</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Workshop / Station Name
                </label>
                <input
                  type="text"
                  placeholder="e.g. Al Hashar Workshop"
                  value={formData.service_station_name}
                  onChange={(e) => setFormData({ ...formData, service_station_name: e.target.value })}
                  className="w-full h-8 px-2.5 text-xs border border-slate-300 rounded-md focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Contact Person / Supervisor
                </label>
                <input
                  type="text"
                  placeholder="Workshop in-charge"
                  value={formData.contact_person}
                  onChange={(e) => setFormData({ ...formData, contact_person: e.target.value })}
                  className="w-full h-8 px-2.5 text-xs border border-slate-300 rounded-md focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Payment Mode
                </label>
                <select
                  value={formData.payment_mode}
                  onChange={(e) => setFormData({ ...formData, payment_mode: e.target.value })}
                  className="w-full h-8 px-2.5 text-xs border border-slate-300 rounded-md focus:border-blue-500 focus:outline-none bg-white"
                >
                  <option value="CASH">CASH</option>
                  <option value="CREDIT">CREDIT ACCOUNT</option>
                  <option value="CARD">CORPORATE CARD</option>
                  <option value="INVOICE">MONTHLY BILLING</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Odometer at Entry (KM)
                </label>
                <input
                  type="number"
                  value={formData.start_meter_reading}
                  onChange={(e) => setFormData({ ...formData, start_meter_reading: Number(e.target.value) })}
                  className="w-full h-8 px-2.5 text-xs border border-slate-300 rounded-md focus:border-blue-500 focus:outline-none font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Odometer at Exit / Completion (KM)
                </label>
                <input
                  type="number"
                  value={formData.end_meter_reading}
                  onChange={(e) => setFormData({ ...formData, end_meter_reading: Number(e.target.value) })}
                  className="w-full h-8 px-2.5 text-xs border border-slate-300 rounded-md focus:border-blue-500 focus:outline-none font-mono"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Detailed Work Description & Parts Replaced
              </label>
              <textarea
                rows={3}
                placeholder="Description of defects repaired, parts replaced, invoice numbers..."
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
        title="Delete Maintenance Record"
        description={`Are you sure you want to delete maintenance job ${deleteTarget?.DOC_NO}? This action cannot be undone.`}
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
