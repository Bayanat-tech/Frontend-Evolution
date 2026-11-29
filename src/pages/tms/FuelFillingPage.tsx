import React, { useEffect, useMemo, useState } from "react";
import { Fuel, Plus, Edit2, Trash2, X, RefreshCw, Save } from "lucide-react";
import type { ColumnDef, ColumnFiltersState } from "@tanstack/react-table";
import { tmsApi, TMSFuelFilling, TMSVehicle, TMSDriver } from "../../api/tms";
import { Button } from "../../components/ui/Button";
import { DataTable } from "../../components/ui/DataTable";
import { Dialog } from "../../components/ui/Dialog";
import { AutoDismissAlert } from "../../components/ui/AutoDismissAlert";
import { FinanceListActionsMenu } from "../../components/finance/FinanceListActionsMenu";
import { exportToCsv } from "../../components/ui/ExportCSVButton";
import { FreightDatePicker } from "../../components/freight/FreightDatePicker";
import { formatDate } from "../../utils/date";

export const FuelFillingPage: React.FC = () => {
  const [fillings, setFillings] = useState<TMSFuelFilling[]>([]);
  const [vehicles, setVehicles] = useState<TMSVehicle[]>([]);
  const [drivers, setDrivers] = useState<TMSDriver[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [viewMode, setViewMode] = useState<"list" | "editor">("list");
  const [editingDocNo, setEditingDocNo] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<TMSFuelFilling | null>(null);
  const [notice, setNotice] = useState<{ type: "success" | "error"; message: string } | null>(null);
  const [columnFilters, setColumnFilters] = useState<ColumnFiltersState>([]);
  const [pageIndex, setPageIndex] = useState(0);
  const [pageSize, setPageSize] = useState(25);

  const initialFormState = {
    doc_no: "",
    doc_date: new Date().toISOString().substring(0, 10),
    vehicle_code: "",
    emp_id: "",
    meter_reading: 0,
    fuel_type: "DIESEL",
    qty_gallon: 0,
    unit_price: 0,
    amount: 0,
    station_name: "",
    location: "",
    payment_mode: "CASH",
    fuel_card_no: "",
  };

  const [formData, setFormData] = useState<any>(initialFormState);

  const loadData = async (clearNotice = true) => {
    try {
      setLoading(true);
      if (clearNotice) setNotice(null);
      const [fRes, vRes, dRes] = await Promise.allSettled([
        tmsApi.getFuelFilling(),
        tmsApi.getVehicles(),
        tmsApi.getDrivers(),
      ]);
      if (fRes.status === "fulfilled" && fRes.value.success) setFillings(fRes.value.data || []);
      if (vRes.status === "fulfilled" && vRes.value.success) setVehicles(vRes.value.data || []);
      if (dRes.status === "fulfilled" && dRes.value.success) setDrivers(dRes.value.data || []);
    } catch (e: any) {
      setNotice({ type: "error", message: e.message || "Failed to load fuel data" });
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

  const openEdit = (f: TMSFuelFilling) => {
    setEditingDocNo(f.DOC_NO);
    setFormData({
      doc_no: f.DOC_NO,
      doc_date: f.DOC_DATE ? String(f.DOC_DATE).substring(0, 10) : new Date().toISOString().substring(0, 10),
      vehicle_code: f.VEHICLE_CODE || "",
      emp_id: f.EMP_ID || "",
      meter_reading: f.METER_READING || 0,
      fuel_type: f.FUEL_TYPE || "DIESEL",
      qty_gallon: f.QTY_GALLON || 0,
      unit_price: f.UNIT_PRICE || 0,
      amount: f.AMOUNT || 0,
      station_name: f.STATION_NAME || "",
      location: f.LOCATION || "",
      payment_mode: f.PAYMENT_MODE || "CASH",
      fuel_card_no: f.FUEL_CARD_NO || "",
    });
    setNotice(null);
    setViewMode("editor");
  };

  const handleQtyPriceChange = (qty: number, price: number) => {
    setFormData((prev: any) => ({
      ...prev,
      qty_gallon: qty,
      unit_price: price,
      amount: Math.round(qty * price * 100) / 100,
    }));
  };

  const handleSave = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!formData.vehicle_code) {
      setNotice({ type: "error", message: "Vehicle is required" });
      return;
    }
    try {
      setSaving(true);
      const res = await tmsApi.saveFuelFilling(formData);
      if (res.success) {
        setNotice({ type: "success", message: editingDocNo ? "Fuel record updated" : "Fuel record created" });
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
      const res = await tmsApi.deleteFuelFilling(deleteTarget.DOC_NO);
      if (res.success) {
        setNotice({ type: "success", message: "Fuel record deleted" });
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

  const columns = useMemo<ColumnDef<TMSFuelFilling>[]>(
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
        accessorKey: "VEHICLE_CODE",
        header: "Vehicle",
        size: 130,
        cell: ({ getValue }) => <span className="font-medium text-slate-800">{String(getValue() || "-")}</span>,
      },
      {
        accessorKey: "DRIVER_NAME",
        header: "Driver",
        size: 170,
        cell: ({ row }) => row.original.DRIVER_NAME || row.original.EMP_ID || "-",
      },
      {
        accessorKey: "METER_READING",
        header: "Odometer (KM)",
        size: 130,
        cell: ({ getValue }) => (
          <span className="font-mono text-right block">{Number(getValue() || 0).toLocaleString()}</span>
        ),
      },
      {
        accessorKey: "QTY_GALLON",
        header: "Qty (L)",
        size: 100,
        cell: ({ getValue }) => (
          <span className="font-semibold text-right block">{Number(getValue() || 0).toLocaleString()}</span>
        ),
      },
      {
        accessorKey: "UNIT_PRICE",
        header: "Rate",
        size: 90,
        cell: ({ getValue }) => (
          <span className="font-mono text-right block">{Number(getValue() || 0).toFixed(2)}</span>
        ),
      },
      {
        accessorKey: "AMOUNT",
        header: "Total Amount",
        size: 120,
        cell: ({ getValue }) => (
          <span className="font-bold text-slate-900 text-right block">{Number(getValue() || 0).toLocaleString()}</span>
        ),
      },
      {
        accessorKey: "STATION_NAME",
        header: "Station / Card",
        size: 180,
        cell: ({ row }) => (
          <div>
            <div className="font-medium">{row.original.STATION_NAME || "-"}</div>
            {row.original.FUEL_CARD_NO && (
              <div className="text-[10px] text-slate-400 font-mono">Card: {row.original.FUEL_CARD_NO}</div>
            )}
          </div>
        ),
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
            <Fuel size={18} />
          </span>
          <div className="min-w-0">
            <h1 className="m-0 truncate text-lg font-bold leading-tight text-slate-900">
              {viewMode === "editor" ? (editingDocNo ? `Edit Fuel Log ${editingDocNo}` : "Log Fuel Filling") : "Fuel Filling Register"}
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
          data={fillings}
          title={loading ? "Loading" : `${fillings.length} Records`}
          searchValue={search}
          onSearchChange={(v) => {
            setSearch(v);
            setPageIndex(0);
          }}
          searchPlaceholder="Search fuel ref, vehicle, driver..."
          loading={loading}
          emptyText="No fuel filling records found"
          density="grid"
          enablePagination
          enableExport={false}
          manualPagination={false}
          manualFiltering={false}
          pageIndex={pageIndex}
          pageSize={pageSize}
          totalRows={fillings.length}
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
                <Plus size={14} strokeWidth={2.5} /> Log Fuel Filling
              </Button>
              <FinanceListActionsMenu
                fyPeriod=""
                fyPeriods={[]}
                onFyPeriodChange={() => {}}
                onExport={() =>
                  exportToCsv(
                    fillings,
                    columns,
                    `fuel-filling-register-${new Date().toISOString().slice(0, 10)}.csv`,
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
              Fuel Log & Odometer Details
            </h2>
          </div>

          <form onSubmit={handleSave} className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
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
                  Driver / Captain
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
                  Fuel Type
                </label>
                <select
                  value={formData.fuel_type}
                  onChange={(e) => setFormData({ ...formData, fuel_type: e.target.value })}
                  className="w-full h-8 px-2.5 text-xs border border-slate-300 rounded-md focus:border-blue-500 focus:outline-none bg-white"
                >
                  <option value="DIESEL">DIESEL</option>
                  <option value="PETROL_95">PETROL 95 (SPECIAL)</option>
                  <option value="PETROL_98">PETROL 98 (SUPER)</option>
                  <option value="CNG">CNG</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Odometer / Meter Reading (KM)
                </label>
                <input
                  type="number"
                  value={formData.meter_reading}
                  onChange={(e) => setFormData({ ...formData, meter_reading: Number(e.target.value) })}
                  className="w-full h-8 px-2.5 text-xs border border-slate-300 rounded-md focus:border-blue-500 focus:outline-none font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Quantity (L / Gal) *
                </label>
                <input
                  type="number"
                  step="0.01"
                  required
                  value={formData.qty_gallon}
                  onChange={(e) => handleQtyPriceChange(Number(e.target.value), Number(formData.unit_price))}
                  className="w-full h-8 px-2.5 text-xs border border-slate-300 rounded-md focus:border-blue-500 focus:outline-none font-mono font-semibold"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Unit Price (Rate)
                </label>
                <input
                  type="number"
                  step="0.001"
                  value={formData.unit_price}
                  onChange={(e) => handleQtyPriceChange(Number(formData.qty_gallon), Number(e.target.value))}
                  className="w-full h-8 px-2.5 text-xs border border-slate-300 rounded-md focus:border-blue-500 focus:outline-none font-mono"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Total Fuel Amount (OMR)
                </label>
                <input
                  type="number"
                  step="0.01"
                  readOnly
                  value={formData.amount}
                  className="w-full h-8 px-2.5 text-xs border border-slate-200 bg-slate-50 font-bold text-[#00378C] rounded-md font-mono"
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
                  <option value="CARD">PETROL CARD</option>
                  <option value="CREDIT">COMPANY CREDIT</option>
                  <option value="INVOICE">STATION INVOICE</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Fuel Card No
                </label>
                <input
                  type="text"
                  placeholder="Card Number if applicable"
                  value={formData.fuel_card_no}
                  onChange={(e) => setFormData({ ...formData, fuel_card_no: e.target.value })}
                  className="w-full h-8 px-2.5 text-xs border border-slate-300 rounded-md focus:border-blue-500 focus:outline-none font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Station Name & Location
                </label>
                <input
                  type="text"
                  placeholder="e.g. Shell Al Khoudh"
                  value={formData.station_name}
                  onChange={(e) => setFormData({ ...formData, station_name: e.target.value })}
                  className="w-full h-8 px-2.5 text-xs border border-slate-300 rounded-md focus:border-blue-500 focus:outline-none"
                />
              </div>
            </div>
          </form>
        </div>
      )}

      {/* ── DELETE DIALOG ── */}
      <Dialog
        open={Boolean(deleteTarget)}
        title="Delete Fuel Record"
        description={`Are you sure you want to delete fuel record ${deleteTarget?.DOC_NO}? This action cannot be undone.`}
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
