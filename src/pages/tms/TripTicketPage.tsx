import React, { useEffect, useMemo, useState } from "react";
import {
  Route,
  Plus,
  Search,
  CheckCircle2,
  XCircle,
  Gauge,
  Calendar,
  User,
  Truck,
  X,
  FileText,
  ArrowLeft,
  Save,
  Printer,
  ChevronDown,
  ChevronUp,
  RefreshCw,
  Building2,
  Trash2,
  DollarSign,
  Receipt,
  MapPin,
  Clock,
  Layers,
  AlertCircle
} from "lucide-react";
import {
  tmsApi,
  TMSTripTicket,
  TMSDriver,
  TMSVehicle,
  TMSLocation,
  TMSTransporter,
  TMSTrailer,
  TMSCustomer,
  TMSJob,
  TMSTripTicketDetail
} from "../../api/tms";
import { Button } from "../../components/ui/Button";
import { Badge } from "../../components/ui/Badge";
import { AutoDismissAlert } from "../../components/ui/AutoDismissAlert";
import { FinanceDocumentIdentity } from "../../components/finance/FinanceDocumentIdentity";
import { formatDate } from "../../utils/date";

export const TripTicketPage: React.FC = () => {
  // Main view state: "list" or "editor"
  const [viewMode, setViewMode] = useState<"list" | "editor">("list");
  const [statusTab, setStatusTab] = useState<"ALL" | "ACTIVE" | "COMPLETED" | "CANCELLED">("ALL");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ type: "success" | "error"; message: string } | null>(null);
  const [showHeaderDetails, setShowHeaderDetails] = useState(true);

  // Data lists
  const [trips, setTrips] = useState<TMSTripTicket[]>([]);
  const [vehicles, setVehicles] = useState<TMSVehicle[]>([]);
  const [drivers, setDrivers] = useState<TMSDriver[]>([]);
  const [trailers, setTrailers] = useState<TMSTrailer[]>([]);
  const [transporters, setTransporters] = useState<TMSTransporter[]>([]);
  const [locations, setLocations] = useState<TMSLocation[]>([]);
  const [customers, setCustomers] = useState<TMSCustomer[]>([]);
  const [jobs, setJobs] = useState<TMSJob[]>([]);

  // Dialogs
  const [confirmModal, setConfirmModal] = useState<TMSTripTicket | null>(null);
  const [confirmData, setConfirmData] = useState({
    end_meter_reading: 0,
    confirm_date: new Date().toISOString().substring(0, 10),
    confirm_remarks: "Trip successfully completed"
  });
  const [cancelModal, setCancelModal] = useState<TMSTripTicket | null>(null);
  const [cancelReason, setCancelReason] = useState("");

  // Editor Form State
  const initialFormState = {
    doc_type: "TT",
    doc_no: 0,
    doc_date: new Date().toISOString().substring(0, 10),
    classification: "NORMAL",
    start_point: "",
    end_point: "",
    start_date: new Date().toISOString().substring(0, 10),
    confirm_date: "",
    start_meter_reading: 0,
    end_meter_reading: 0,
    emp_id: "",
    driver_name: "",
    vehicle_code: "",
    trailer_code: "",
    transporter: "",
    prin_code: "",
    job_no: "",
    req_doc_no: 0,
    cust_code: "",
    base_amount: 0,
    advance_amount: 0,
    container_no: "",
    confirmed: "N",
    cancelled: "N",
    remarks: "",
    items: [] as TMSTripTicketDetail[]
  };

  const [form, setForm] = useState(initialFormState);

  // Load all master data & trips
  const loadData = async () => {
    try {
      setLoading(true);
      const [tRes, vRes, dRes, trlRes, trnspRes, locRes, custRes, jobRes] = await Promise.allSettled([
        tmsApi.getTripTickets(),
        tmsApi.getVehicles(),
        tmsApi.getDrivers(),
        tmsApi.getTrailers(),
        tmsApi.getTransporters(),
        tmsApi.getLocations(),
        tmsApi.getCustomers(),
        tmsApi.getJobs()
      ]);

      if (tRes.status === "fulfilled" && tRes.value.success) setTrips(tRes.value.data || []);
      if (vRes.status === "fulfilled" && vRes.value.success) setVehicles(vRes.value.data || []);
      if (dRes.status === "fulfilled" && dRes.value.success) setDrivers(dRes.value.data || []);
      if (trlRes.status === "fulfilled" && trlRes.value.success) setTrailers(trlRes.value.data || []);
      if (trnspRes.status === "fulfilled" && trnspRes.value.success) setTransporters(trnspRes.value.data || []);
      if (locRes.status === "fulfilled" && locRes.value.success) setLocations(locRes.value.data || []);
      if (custRes.status === "fulfilled" && custRes.value.success) setCustomers(custRes.value.data || []);
      if (jobRes.status === "fulfilled" && jobRes.value.success) setJobs(jobRes.value.data || []);
    } catch (e: any) {
      console.error("Error loading TMS data:", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  // Filtered trips for listing
  const filteredTrips = useMemo(() => {
    return trips.filter((t) => {
      const isConfirmed = t.CONFIRMED === "Y";
      const isCancelled = t.CANCELLED === "Y";
      const isActive = !isConfirmed && !isCancelled;

      if (statusTab === "ACTIVE" && !isActive) return false;
      if (statusTab === "COMPLETED" && !isConfirmed) return false;
      if (statusTab === "CANCELLED" && !isCancelled) return false;

      if (!search.trim()) return true;
      const q = search.toLowerCase();
      return (
        String(t.DOC_NO).includes(q) ||
        (t.VEHICLE_CODE || "").toLowerCase().includes(q) ||
        (t.DRIVER_NAME || "").toLowerCase().includes(q) ||
        (t.EMP_ID || "").toLowerCase().includes(q) ||
        (t.START_POINT || "").toLowerCase().includes(q) ||
        (t.END_POINT || "").toLowerCase().includes(q) ||
        (t.CONTAINER_NO || "").toLowerCase().includes(q)
      );
    });
  }, [trips, statusTab, search]);

  const activeCount = useMemo(() => trips.filter((t) => t.CONFIRMED !== "Y" && t.CANCELLED !== "Y").length, [trips]);
  const completedCount = useMemo(() => trips.filter((t) => t.CONFIRMED === "Y").length, [trips]);
  const cancelledCount = useMemo(() => trips.filter((t) => t.CANCELLED === "Y").length, [trips]);

  // Open New Form
  const openNew = () => {
    const defaultDriver = drivers.length > 0 ? drivers[0].EMP_ID : "";
    const defaultVehicle = vehicles.length > 0 ? vehicles[0].VEHICLE_NO : "";
    const defaultStartPoint = locations.length > 0 ? locations[0].POINT_CODE : "";
    const defaultEndPoint = locations.length > 1 ? locations[1].POINT_CODE : defaultStartPoint;

    setForm({
      ...initialFormState,
      emp_id: defaultDriver,
      vehicle_code: defaultVehicle,
      start_point: defaultStartPoint,
      end_point: defaultEndPoint,
      items: [
        {
          serial_no: 1,
          container_no: "",
          container_size: "40 FT",
          container_type: "STANDARD",
          seal_no: "",
          start_point: defaultStartPoint,
          end_point: defaultEndPoint,
          cust_code: "",
          order_no: "",
          remarks: ""
        }
      ]
    });
    setViewMode("editor");
  };

  // Open Edit Form
  const openEdit = async (trip: TMSTripTicket) => {
    try {
      setLoading(true);
      const res = await tmsApi.getTripTicketById(trip.DOC_NO, trip.DOC_TYPE || "TT");
      if (res.success && res.data) {
        const h = res.data.header || {};
        const d = res.data.details || [];
        setForm({
          doc_type: h.DOC_TYPE || "TT",
          doc_no: h.DOC_NO || trip.DOC_NO,
          doc_date: h.DOC_DATE ? h.DOC_DATE.substring(0, 10) : trip.DOC_DATE?.substring(0, 10) || "",
          classification: h.CLASSIFICATION || trip.CLASSIFICATION || "NORMAL",
          start_point: h.START_POINT || trip.START_POINT || "",
          end_point: h.END_POINT || trip.END_POINT || "",
          start_date: h.START_DATE ? h.START_DATE.substring(0, 10) : trip.START_DATE?.substring(0, 10) || "",
          confirm_date: h.CONFIRM_DATE ? h.CONFIRM_DATE.substring(0, 10) : trip.CONFIRM_DATE?.substring(0, 10) || "",
          start_meter_reading: Number(h.START_METER_READING ?? trip.START_METER_READING ?? 0),
          end_meter_reading: Number(h.END_METER_READING ?? trip.END_METER_READING ?? 0),
          emp_id: h.EMP_ID || trip.EMP_ID || "",
          driver_name: h.DRIVER_NAME || trip.DRIVER_NAME || "",
          vehicle_code: h.VEHICLE_CODE || trip.VEHICLE_CODE || "",
          trailer_code: h.TRAILER_CODE || trip.TRAILER_CODE || "",
          transporter: h.TRANSPORTER || trip.TRANSPORTER || "",
          prin_code: h.PRIN_CODE || "",
          job_no: h.JOB_NO || trip.JOB_NO || "",
          req_doc_no: Number(h.REQ_DOC_NO || 0),
          cust_code: h.CUST_CODE || trip.CUST_CODE || "",
          base_amount: Number(h.BASE_AMOUNT ?? trip.BASE_AMOUNT ?? 0),
          advance_amount: Number(h.ADVANCE_AMOUNT ?? trip.ADVANCE_AMOUNT ?? 0),
          container_no: h.CONTAINER_NO || trip.CONTAINER_NO || "",
          confirmed: h.CONFIRMED || trip.CONFIRMED || "N",
          cancelled: h.CANCELLED || trip.CANCELLED || "N",
          remarks: h.REMARKS || trip.REMARKS || "",
          items: d.length > 0 ? d : [
            {
              serial_no: 1,
              container_no: trip.CONTAINER_NO || "",
              container_size: "40 FT",
              container_type: "STANDARD",
              seal_no: "",
              start_point: trip.START_POINT || "",
              end_point: trip.END_POINT || "",
              cust_code: trip.CUST_CODE || "",
              order_no: trip.JOB_NO || "",
              remarks: ""
            }
          ]
        });
      } else {
        setForm({
          ...initialFormState,
          ...trip,
          doc_date: trip.DOC_DATE?.substring(0, 10) || "",
          start_date: trip.START_DATE?.substring(0, 10) || "",
          confirm_date: trip.CONFIRM_DATE?.substring(0, 10) || "",
          start_meter_reading: Number(trip.START_METER_READING || 0),
          end_meter_reading: Number(trip.END_METER_READING || 0),
          base_amount: Number(trip.BASE_AMOUNT || 0),
          advance_amount: Number(trip.ADVANCE_AMOUNT || 0),
          items: [
            {
              serial_no: 1,
              container_no: trip.CONTAINER_NO || "",
              container_size: "40 FT",
              container_type: "STANDARD",
              seal_no: "",
              start_point: trip.START_POINT || "",
              end_point: trip.END_POINT || "",
              cust_code: trip.CUST_CODE || "",
              order_no: trip.JOB_NO || "",
              remarks: ""
            }
          ]
        });
      }
      setViewMode("editor");
    } catch (e) {
      console.error(e);
      setViewMode("editor");
    } finally {
      setLoading(false);
    }
  };

  // Auto populate on vehicle change
  const handleVehicleChange = (vCode: string) => {
    const selV = vehicles.find((v) => v.VEHICLE_NO === vCode);
    const updates: any = { vehicle_code: vCode };
    if (selV) {
      if (selV.TRANSPORTER_CODE && !form.transporter) {
        updates.transporter = selV.TRANSPORTER_CODE;
      }
    }
    setForm((prev) => ({ ...prev, ...updates }));
  };

  // Add container line
  const addLine = () => {
    const nextSno = form.items.length + 1;
    setForm((prev) => ({
      ...prev,
      items: [
        ...prev.items,
        {
          serial_no: nextSno,
          container_no: "",
          container_size: "40 FT",
          container_type: "STANDARD",
          seal_no: "",
          start_point: prev.start_point || "",
          end_point: prev.end_point || "",
          cust_code: prev.cust_code || "",
          order_no: prev.job_no || "",
          remarks: ""
        }
      ]
    }));
  };

  // Remove line
  const removeLine = (idx: number) => {
    setForm((prev) => ({
      ...prev,
      items: prev.items.filter((_, i) => i !== idx).map((it, i) => ({ ...it, serial_no: i + 1 }))
    }));
  };

  // Update line
  const updateLine = (idx: number, field: keyof TMSTripTicketDetail, val: any) => {
    setForm((prev) => {
      const items = [...prev.items];
      items[idx] = { ...items[idx], [field]: val };
      return { ...prev, items };
    });
  };

  // Save Trip Ticket
  const handleSave = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!form.vehicle_code) {
      setNotice({ type: "error", message: "Please select a vehicle / truck" });
      return;
    }
    if (!form.emp_id) {
      setNotice({ type: "error", message: "Please select a driver" });
      return;
    }

    try {
      setSaving(true);
      const payload = {
        ...form,
        start_meter_reading: Number(form.start_meter_reading) || 0,
        end_meter_reading: Number(form.end_meter_reading) || 0,
        base_amount: Number(form.base_amount) || 0,
        advance_amount: Number(form.advance_amount) || 0,
        items: form.items
      };

      const res = await tmsApi.saveTripTicket(payload);
      if (res.success) {
        setNotice({ type: "success", message: `Trip Ticket TT-${res.doc_no || form.doc_no} saved successfully!` });
        await loadData();
        setViewMode("list");
      } else {
        setNotice({ type: "error", message: res.message || "Failed to save trip ticket" });
      }
    } catch (err: any) {
      setNotice({ type: "error", message: err.message || "An unexpected error occurred" });
    } finally {
      setSaving(false);
    }
  };

  // Confirm Trip
  const handleConfirmSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const docNo = confirmModal?.DOC_NO || form.doc_no;
    if (!docNo) return;
    try {
      const res = await tmsApi.confirmTripTicket(docNo, confirmData);
      if (res.success) {
        setNotice({ type: "success", message: `Trip Ticket TT-${docNo} completed and confirmed!` });
        setConfirmModal(null);
        await loadData();
        if (viewMode === "editor") setViewMode("list");
      } else {
        setNotice({ type: "error", message: res.message });
      }
    } catch (e: any) {
      setNotice({ type: "error", message: e.message });
    }
  };

  // Cancel Trip
  const handleCancelSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const docNo = cancelModal?.DOC_NO || form.doc_no;
    if (!docNo) return;
    try {
      const res = await tmsApi.cancelTripTicket(docNo, { reason: cancelReason });
      if (res.success) {
        setNotice({ type: "success", message: `Trip Ticket TT-${docNo} has been cancelled!` });
        setCancelModal(null);
        await loadData();
        if (viewMode === "editor") setViewMode("list");
      } else {
        setNotice({ type: "error", message: res.message });
      }
    } catch (e: any) {
      setNotice({ type: "error", message: e.message });
    }
  };

  // Calculations
  const calculatedTotalKm = Math.max(0, Number(form.end_meter_reading || 0) - Number(form.start_meter_reading || 0));
  const netFreightAmount = Math.max(0, Number(form.base_amount || 0) - Number(form.advance_amount || 0));

  return (
    <div className="finance-document-ui min-h-screen bg-slate-50 flex flex-col p-3 sm:p-4 space-y-3 font-sans">
      {/* Alert message */}
      <AutoDismissAlert notice={notice} onClose={() => setNotice(null)} />

      {/* =========================================================================
          LIST VIEW
         ========================================================================= */}
      {viewMode === "list" ? (
        <div className="flex flex-col space-y-3">
          {/* Header Command Bar */}
          <div className="bg-white rounded-xl border border-slate-300 shadow-xs p-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-lg bg-blue-50 border border-blue-200 flex items-center justify-center text-blue-700 shadow-2xs">
                <Truck size={22} />
              </div>
              <div>
                <h1 className="text-base font-bold text-slate-900 flex items-center gap-2 m-0">
                  Trip Ticket Operations
                  <span className="text-[11px] font-semibold text-slate-500 bg-slate-100 border border-slate-200 px-2 py-0.5 rounded-full">
                    TMS-TRIP
                  </span>
                </h1>
                <p className="text-xs text-slate-500 m-0">
                  Dispatch trucks, record kilometer readings, driver advances, and container line manifests.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              {/* Search input */}
              <div className="relative">
                <Search className="absolute left-2.5 top-2 text-slate-400" size={15} />
                <input
                  type="text"
                  placeholder="Search trip #, vehicle, driver, route..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="pl-8 pr-3 py-1.5 text-xs border border-slate-300 rounded-lg w-64 focus:outline-none focus:ring-1 focus:ring-blue-500 bg-slate-50/50"
                />
              </div>

              {/* Status Filter Tabs */}
              <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => setStatusTab("ALL")}
                  className={`px-2.5 py-1 rounded-md font-semibold transition ${
                    statusTab === "ALL" ? "bg-white text-slate-900 shadow-2xs" : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  All ({trips.length})
                </button>
                <button
                  type="button"
                  onClick={() => setStatusTab("ACTIVE")}
                  className={`px-2.5 py-1 rounded-md font-semibold transition ${
                    statusTab === "ACTIVE"
                      ? "bg-amber-500 text-white shadow-2xs"
                      : "text-amber-700 hover:text-amber-900"
                  }`}
                >
                  Active ({activeCount})
                </button>
                <button
                  type="button"
                  onClick={() => setStatusTab("COMPLETED")}
                  className={`px-2.5 py-1 rounded-md font-semibold transition ${
                    statusTab === "COMPLETED"
                      ? "bg-emerald-600 text-white shadow-2xs"
                      : "text-emerald-700 hover:text-emerald-900"
                  }`}
                >
                  Completed ({completedCount})
                </button>
                <button
                  type="button"
                  onClick={() => setStatusTab("CANCELLED")}
                  className={`px-2.5 py-1 rounded-md font-semibold transition ${
                    statusTab === "CANCELLED"
                      ? "bg-rose-600 text-white shadow-2xs"
                      : "text-rose-700 hover:text-rose-900"
                  }`}
                >
                  Cancelled ({cancelledCount})
                </button>
              </div>

              {/* Refresh */}
              <button
                type="button"
                onClick={loadData}
                disabled={loading}
                className="p-1.5 border border-slate-300 rounded-lg text-slate-600 hover:bg-slate-100 transition shadow-2xs"
                title="Refresh Trips"
              >
                <RefreshCw size={15} className={loading ? "animate-spin" : ""} />
              </button>

              {/* New Trip Ticket Button */}
              <button
                type="button"
                onClick={openNew}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-[#00378C] hover:bg-blue-800 text-white text-xs font-bold rounded-lg shadow-xs transition"
              >
                <Plus size={15} />
                New Trip Ticket
              </button>
            </div>
          </div>

          {/* Table Container */}
          <div className="bg-white rounded-xl border border-slate-300 shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-700 border-collapse">
                <thead className="bg-slate-100/80 text-[11px] font-bold text-slate-700 uppercase tracking-wide border-b border-slate-200 select-none">
                  <tr>
                    <th className="py-2.5 px-3">DOC NO</th>
                    <th className="py-2.5 px-3">DOC DATE</th>
                    <th className="py-2.5 px-3">VEHICLE / TRUCK</th>
                    <th className="py-2.5 px-3">DRIVER</th>
                    <th className="py-2.5 px-3">ROUTE (ORIGIN &rarr; DEST)</th>
                    <th className="py-2.5 px-3 font-mono">METER (START / END)</th>
                    <th className="py-2.5 px-3">TOTAL KM</th>
                    <th className="py-2.5 px-3">FREIGHT / ADVANCE</th>
                    <th className="py-2.5 px-3 text-center">STATUS</th>
                    <th className="py-2.5 px-3 text-right">ACTIONS</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {loading ? (
                    <tr>
                      <td colSpan={10} className="py-12 text-center text-slate-400">
                        <RefreshCw size={22} className="animate-spin mx-auto mb-2 text-blue-600" />
                        Loading trip tickets from database...
                      </td>
                    </tr>
                  ) : filteredTrips.length === 0 ? (
                    <tr>
                      <td colSpan={10} className="py-12 text-center text-slate-400">
                        <Route size={28} className="mx-auto mb-2 text-slate-300" />
                        No trip tickets match the selected filter.
                      </td>
                    </tr>
                  ) : (
                    filteredTrips.map((t) => {
                      const isConfirmed = t.CONFIRMED === "Y";
                      const isCancelled = t.CANCELLED === "Y";
                      const isActive = !isConfirmed && !isCancelled;
                      const km = Number(t.TOTAL_KM || 0);

                      return (
                        <tr
                          key={t.DOC_NO}
                          className="hover:bg-blue-50/40 transition-colors cursor-pointer group"
                          onClick={() => openEdit(t)}
                        >
                          {/* Doc No */}
                          <td className="py-2.5 px-3 font-bold font-mono text-[#00378C]">
                            TT-{t.DOC_NO}
                          </td>

                          {/* Date */}
                          <td className="py-2.5 px-3 text-slate-600 font-medium">
                            {formatDate(t.DOC_DATE)}
                          </td>

                          {/* Vehicle */}
                          <td className="py-2.5 px-3 font-semibold text-slate-900">
                            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-slate-100 border border-slate-200 text-slate-800">
                              <Truck size={13} className="text-slate-500" />
                              {t.VEHICLE_CODE || "-"}
                            </span>
                          </td>

                          {/* Driver */}
                          <td className="py-2.5 px-3 font-medium text-slate-800">
                            <div className="flex items-center gap-1.5">
                              <User size={13} className="text-slate-400 shrink-0" />
                              <span className="truncate max-w-[150px]">
                                {t.DRIVER_NAME || t.EMP_ID || "-"}
                              </span>
                            </div>
                          </td>

                          {/* Route */}
                          <td className="py-2.5 px-3 font-medium">
                            <span className="text-slate-800">{t.START_POINT || "Origin"}</span>
                            <span className="text-slate-400 mx-1">&rarr;</span>
                            <span className="text-slate-800">{t.END_POINT || "Destination"}</span>
                          </td>

                          {/* Meter */}
                          <td className="py-2.5 px-3 font-mono text-xs">
                            <span className="text-slate-600">
                              {Number(t.START_METER_READING || 0).toLocaleString()}
                            </span>
                            <span className="text-slate-400 mx-1">/</span>
                            <span className="text-slate-800 font-semibold">
                              {t.END_METER_READING ? Number(t.END_METER_READING).toLocaleString() : "—"}
                            </span>
                          </td>

                          {/* Total KM */}
                          <td className="py-2.5 px-3">
                            <span className="inline-block px-2 py-0.5 rounded bg-blue-50 border border-blue-200 text-blue-800 font-bold font-mono">
                              {km > 0 ? `${km.toLocaleString()} KM` : "0 KM"}
                            </span>
                          </td>

                          {/* Freight & Advance */}
                          <td className="py-2.5 px-3">
                            <div className="font-bold text-slate-900">
                              {Number(t.BASE_AMOUNT || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                            </div>
                            {Number(t.ADVANCE_AMOUNT || 0) > 0 && (
                              <div className="text-[10px] font-semibold text-amber-700">
                                Adv: {Number(t.ADVANCE_AMOUNT).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                              </div>
                            )}
                          </td>

                          {/* Status */}
                          <td className="py-2.5 px-3 text-center">
                            {isCancelled ? (
                              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-800 border border-rose-200">
                                Cancelled
                              </span>
                            ) : isConfirmed ? (
                              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
                                Completed
                              </span>
                            ) : (
                              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-200">
                                Active Trip
                              </span>
                            )}
                          </td>

                          {/* Action Buttons */}
                          <td className="py-2.5 px-3 text-right" onClick={(e) => e.stopPropagation()}>
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => openEdit(t)}
                                className="px-2 py-1 text-[11px] font-semibold text-blue-700 hover:bg-blue-100/70 rounded transition"
                                title="Edit / View Details"
                              >
                                Edit
                              </button>
                              {isActive && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setConfirmModal(t);
                                      setConfirmData({
                                        end_meter_reading: (t.START_METER_READING || 0) + 150,
                                        confirm_date: new Date().toISOString().substring(0, 10),
                                        confirm_remarks: "Trip completed"
                                      });
                                    }}
                                    className="px-2 py-1 text-[11px] font-bold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded transition inline-flex items-center gap-1"
                                    title="Complete Trip"
                                  >
                                    <CheckCircle2 size={12} /> Complete
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setCancelModal(t);
                                      setCancelReason("");
                                    }}
                                    className="px-2 py-1 text-[11px] font-semibold text-rose-700 hover:bg-rose-100 rounded transition inline-flex items-center gap-1"
                                    title="Cancel Trip"
                                  >
                                    <XCircle size={12} /> Cancel
                                  </button>
                                </>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {/* Bottom bar of table */}
            <div className="px-3 py-2 bg-slate-50 border-t border-slate-200 flex items-center justify-between text-xs text-slate-500 font-medium">
              <span>Showing {filteredTrips.length} of {trips.length} trip tickets</span>
              <div className="flex items-center gap-4">
                <span>Active: <strong className="text-amber-700">{activeCount}</strong></span>
                <span>Completed: <strong className="text-emerald-700">{completedCount}</strong></span>
                <span>Cancelled: <strong className="text-rose-700">{cancelledCount}</strong></span>
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* =========================================================================
            DOCUMENT VIEW / EDITOR
           ========================================================================= */
        <div className="finance-document-editor flex flex-col space-y-2 bg-white rounded-xl border border-slate-300 shadow-sm p-3">
          {/* Top Navy Action / Identity Command Bar */}
          <div className="commercial-command-header rounded-lg border-b bg-primary px-3.5 py-2 text-primary-foreground shadow-xs flex items-center justify-between gap-3 flex-wrap">
            <FinanceDocumentIdentity
              title="Trip Ticket"
              documentNo={form.doc_no > 0 ? String(form.doc_no) : "NEW"}
              documentDate={form.doc_date}
              total={calculatedTotalKm > 0 ? `${calculatedTotalKm} KM` : undefined}
              onBack={() => setViewMode("list")}
              headerExpanded={showHeaderDetails}
              onToggleHeader={() => setShowHeaderDetails((prev) => !prev)}
            />

            {/* Action Buttons */}
            <div className="flex items-center gap-2">
              {form.cancelled === "Y" && (
                <Badge variant="outline" className="border-rose-400 text-rose-300 font-bold">
                  Trip Cancelled
                </Badge>
              )}
              {form.confirmed === "Y" && (
                <Badge variant="outline" className="border-emerald-400 text-emerald-300 font-bold">
                  Trip Completed
                </Badge>
              )}

              {/* Complete button if active & existing */}
              {form.doc_no > 0 && form.confirmed !== "Y" && form.cancelled !== "Y" && (
                <button
                  type="button"
                  onClick={() => {
                    setConfirmModal(form as any);
                    setConfirmData({
                      end_meter_reading: form.end_meter_reading || (form.start_meter_reading + 100),
                      confirm_date: new Date().toISOString().substring(0, 10),
                      confirm_remarks: "Completed trip"
                    });
                  }}
                  className="rounded-full px-3 py-1 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-sm transition"
                >
                  <CheckCircle2 size={14} />
                  Complete Trip
                </button>
              )}

              {/* Cancel button if active & existing */}
              {form.doc_no > 0 && form.confirmed !== "Y" && form.cancelled !== "Y" && (
                <button
                  type="button"
                  onClick={() => {
                    setCancelModal(form as any);
                    setCancelReason("");
                  }}
                  className="rounded-full px-3 py-1 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-sm transition"
                >
                  <XCircle size={14} />
                  Cancel Trip
                </button>
              )}

              {/* Save Button */}
              {form.confirmed !== "Y" && form.cancelled !== "Y" && (
                <Button
                  type="button"
                  onClick={() => handleSave()}
                  disabled={saving}
                  className="rounded-full bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold px-4 py-1 shadow-md inline-flex items-center gap-1.5 transition"
                >
                  {saving ? <RefreshCw size={14} className="animate-spin" /> : <Save size={14} />}
                  {saving ? "Saving..." : form.doc_no > 0 ? "Update Ticket" : "Save Ticket"}
                </Button>
              )}

              {/* Close Button */}
              <button
                type="button"
                onClick={() => setViewMode("list")}
                className="rounded-full border border-slate-300 bg-white/10 hover:bg-white/20 text-white text-xs font-semibold px-3 py-1 transition"
              >
                Close
              </button>
            </div>
          </div>

          {/* Document Header 3-Block Grid (Collapsible) */}
          {showHeaderDetails && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 pt-1">
              {/* BLOCK 1: DOCUMENT & VEHICLE DETAILS */}
              <div className="finance-payment-header-block border border-slate-300 rounded-lg p-2.5 bg-white shadow-2xs space-y-2">
                <div className="finance-section-title flex items-center gap-1.5 text-xs font-bold text-[#00378C] border-b border-slate-200 pb-1">
                  <span className="finance-section-icon p-1 rounded bg-blue-50 text-[#00378C]">
                    <Truck size={14} />
                  </span>
                  <span>DOCUMENT & VEHICLE DETAILS</span>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs">
                  {/* Doc Date */}
                  <label className="flex flex-col gap-0.5">
                    <span className="text-[10px] font-semibold text-slate-700">Doc Date *</span>
                    <input
                      type="date"
                      value={form.doc_date}
                      onChange={(e) => setForm({ ...form, doc_date: e.target.value })}
                      className="h-8 px-2 text-xs border border-slate-300 rounded focus:border-blue-500 focus:outline-none"
                    />
                  </label>

                  {/* Classification */}
                  <label className="flex flex-col gap-0.5">
                    <span className="text-[10px] font-semibold text-slate-700">Classification</span>
                    <select
                      value={form.classification}
                      onChange={(e) => setForm({ ...form, classification: e.target.value })}
                      className="h-8 px-2 text-xs border border-slate-300 rounded focus:border-blue-500 focus:outline-none bg-white"
                    >
                      <option value="NORMAL">NORMAL</option>
                      <option value="SHIFTING">SHIFTING</option>
                      <option value="BLANK">BLANK</option>
                      <option value="UNUTILIZED">UNUTILIZED</option>
                      <option value="NON CHARGEABLE">NON CHARGEABLE</option>
                    </select>
                  </label>

                  {/* Vehicle / Truck */}
                  <label className="col-span-2 flex flex-col gap-0.5">
                    <span className="text-[10px] font-semibold text-slate-700 flex items-center justify-between">
                      <span>Vehicle / Truck *</span>
                      <span className="text-[10px] font-normal text-slate-500">
                        {vehicles.length} available
                      </span>
                    </span>
                    <select
                      value={form.vehicle_code}
                      onChange={(e) => handleVehicleChange(e.target.value)}
                      className="h-8 px-2 text-xs border border-blue-400 rounded focus:border-blue-600 focus:outline-none bg-blue-50/20 font-medium text-slate-800"
                    >
                      <option value="">-- Select Truck / Vehicle --</option>
                      {vehicles.map((v) => (
                        <option key={v.VEHICLE_NO} value={v.VEHICLE_NO}>
                          {v.VEHICLE_NO} {v.VEHICLE_REGNO ? `(${v.VEHICLE_REGNO})` : ""} {v.VTYPE_NAME ? `- ${v.VTYPE_NAME}` : ""}
                        </option>
                      ))}
                    </select>
                  </label>

                  {/* Driver */}
                  <label className="col-span-2 flex flex-col gap-0.5">
                    <span className="text-[10px] font-semibold text-slate-700 flex items-center justify-between">
                      <span>Assigned Driver *</span>
                      <span className="text-[10px] font-normal text-slate-500">
                        {drivers.length} available
                      </span>
                    </span>
                    <select
                      value={form.emp_id}
                      onChange={(e) => {
                        const selD = drivers.find((d) => d.EMP_ID === e.target.value);
                        setForm({
                          ...form,
                          emp_id: e.target.value,
                          driver_name: selD ? selD.EMP_NAME : ""
                        });
                      }}
                      className="h-8 px-2 text-xs border border-slate-300 rounded focus:border-blue-500 focus:outline-none bg-white font-medium text-slate-800"
                    >
                      <option value="">-- Select Driver --</option>
                      {drivers.map((d) => (
                        <option key={d.EMP_ID} value={d.EMP_ID}>
                          {d.EMP_NAME} ({d.EMP_ID}) {d.MOBILE_NO ? `- ${d.MOBILE_NO}` : ""}
                        </option>
                      ))}
                    </select>
                  </label>

                  {/* Trailer */}
                  <label className="flex flex-col gap-0.5">
                    <span className="text-[10px] font-semibold text-slate-700">Trailer</span>
                    <select
                      value={form.trailer_code}
                      onChange={(e) => setForm({ ...form, trailer_code: e.target.value })}
                      className="h-8 px-2 text-xs border border-slate-300 rounded focus:border-blue-500 focus:outline-none bg-white"
                    >
                      <option value="">-- Select Trailer --</option>
                      {trailers.map((tr) => (
                        <option key={tr.TRAILER_CODE} value={tr.TRAILER_CODE}>
                          {tr.TRAILER_CODE} {tr.TRAILER_REGNO ? `(${tr.TRAILER_REGNO})` : ""}
                        </option>
                      ))}
                    </select>
                  </label>

                  {/* Transporter */}
                  <label className="flex flex-col gap-0.5">
                    <span className="text-[10px] font-semibold text-slate-700">Transporter</span>
                    <select
                      value={form.transporter}
                      onChange={(e) => setForm({ ...form, transporter: e.target.value })}
                      className="h-8 px-2 text-xs border border-slate-300 rounded focus:border-blue-500 focus:outline-none bg-white"
                    >
                      <option value="">-- Default / Own Fleet --</option>
                      {transporters.map((tr) => (
                        <option key={tr.TRANSPORTER_CODE} value={tr.TRANSPORTER_CODE}>
                          {tr.TRANSPORTER_NAME} ({tr.TRANSPORTER_CODE})
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
              </div>

              {/* BLOCK 2: ROUTE & ODOMETER DETAILS */}
              <div className="finance-payment-header-block border border-slate-300 rounded-lg p-2.5 bg-white shadow-2xs space-y-2">
                <div className="finance-section-title flex items-center gap-1.5 text-xs font-bold text-indigo-700 border-b border-slate-200 pb-1">
                  <span className="finance-section-icon p-1 rounded bg-indigo-50 text-indigo-700">
                    <Gauge size={14} />
                  </span>
                  <span>ROUTE & ODOMETER DETAILS</span>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs">
                  {/* Origin / Start Point */}
                  <label className="flex flex-col gap-0.5">
                    <span className="text-[10px] font-semibold text-slate-700">Origin (From) *</span>
                    <select
                      value={form.start_point}
                      onChange={(e) => setForm({ ...form, start_point: e.target.value })}
                      className="h-8 px-2 text-xs border border-slate-300 rounded focus:border-blue-500 focus:outline-none bg-white font-medium"
                    >
                      <option value="">-- Select Origin --</option>
                      {locations.map((l) => (
                        <option key={l.POINT_CODE} value={l.POINT_CODE}>
                          {l.POINT_NAME} ({l.POINT_CODE})
                        </option>
                      ))}
                    </select>
                  </label>

                  {/* Destination / End Point */}
                  <label className="flex flex-col gap-0.5">
                    <span className="text-[10px] font-semibold text-slate-700">Destination (To) *</span>
                    <select
                      value={form.end_point}
                      onChange={(e) => setForm({ ...form, end_point: e.target.value })}
                      className="h-8 px-2 text-xs border border-slate-300 rounded focus:border-blue-500 focus:outline-none bg-white font-medium"
                    >
                      <option value="">-- Select Destination --</option>
                      {locations.map((l) => (
                        <option key={l.POINT_CODE} value={l.POINT_CODE}>
                          {l.POINT_NAME} ({l.POINT_CODE})
                        </option>
                      ))}
                    </select>
                  </label>

                  {/* Start Date */}
                  <label className="flex flex-col gap-0.5">
                    <span className="text-[10px] font-semibold text-slate-700">Departure Date</span>
                    <input
                      type="date"
                      value={form.start_date}
                      onChange={(e) => setForm({ ...form, start_date: e.target.value })}
                      className="h-8 px-2 text-xs border border-slate-300 rounded focus:border-blue-500 focus:outline-none"
                    />
                  </label>

                  {/* Confirm / Completion Date */}
                  <label className="flex flex-col gap-0.5">
                    <span className="text-[10px] font-semibold text-slate-700">Completion Date</span>
                    <input
                      type="date"
                      value={form.confirm_date}
                      onChange={(e) => setForm({ ...form, confirm_date: e.target.value })}
                      className="h-8 px-2 text-xs border border-slate-300 rounded focus:border-blue-500 focus:outline-none"
                    />
                  </label>

                  {/* Start Meter */}
                  <label className="flex flex-col gap-0.5">
                    <span className="text-[10px] font-semibold text-slate-700">Start Meter (KM) *</span>
                    <input
                      type="number"
                      value={form.start_meter_reading}
                      onChange={(e) => setForm({ ...form, start_meter_reading: Number(e.target.value) })}
                      className="h-8 px-2 text-xs font-mono border border-slate-300 rounded focus:border-blue-500 focus:outline-none"
                      placeholder="0"
                    />
                  </label>

                  {/* End Meter */}
                  <label className="flex flex-col gap-0.5">
                    <span className="text-[10px] font-semibold text-slate-700">End Meter (KM)</span>
                    <input
                      type="number"
                      value={form.end_meter_reading}
                      onChange={(e) => setForm({ ...form, end_meter_reading: Number(e.target.value) })}
                      className="h-8 px-2 text-xs font-mono border border-slate-300 rounded focus:border-blue-500 focus:outline-none"
                      placeholder="0"
                    />
                  </label>

                  {/* Total Distance Banner */}
                  <div className="col-span-2 rounded-md bg-indigo-50 border border-indigo-200 p-2 flex items-center justify-between">
                    <span className="text-[11px] font-bold text-indigo-900 uppercase">Total Trip Distance:</span>
                    <strong className="text-sm font-black font-mono text-indigo-700">
                      {calculatedTotalKm.toLocaleString()} KM
                    </strong>
                  </div>
                </div>
              </div>

              {/* BLOCK 3: JOB & FINANCIAL DETAILS */}
              <div className="finance-payment-header-block border border-slate-300 rounded-lg p-2.5 bg-white shadow-2xs space-y-2">
                <div className="finance-section-title flex items-center gap-1.5 text-xs font-bold text-emerald-800 border-b border-slate-200 pb-1">
                  <span className="finance-section-icon p-1 rounded bg-emerald-50 text-emerald-800">
                    <Receipt size={14} />
                  </span>
                  <span>JOB & FINANCIAL DETAILS</span>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs">
                  {/* Customer */}
                  <label className="col-span-2 flex flex-col gap-0.5">
                    <span className="text-[10px] font-semibold text-slate-700">Customer</span>
                    <select
                      value={form.cust_code}
                      onChange={(e) => setForm({ ...form, cust_code: e.target.value })}
                      className="h-8 px-2 text-xs border border-slate-300 rounded focus:border-blue-500 focus:outline-none bg-white font-medium"
                    >
                      <option value="">-- Select Customer --</option>
                      {customers.map((c) => (
                        <option key={c.CUST_CODE} value={c.CUST_CODE}>
                          {c.CUST_NAME} ({c.CUST_CODE})
                        </option>
                      ))}
                    </select>
                  </label>

                  {/* Freight Job / Request */}
                  <label className="col-span-2 flex flex-col gap-0.5">
                    <span className="text-[10px] font-semibold text-slate-700">Job / Request Reference</span>
                    <select
                      value={form.job_no}
                      onChange={(e) => setForm({ ...form, job_no: e.target.value })}
                      className="h-8 px-2 text-xs border border-slate-300 rounded focus:border-blue-500 focus:outline-none bg-white font-medium"
                    >
                      <option value="">-- Direct Trip / No Job Ref --</option>
                      {jobs.map((j) => (
                        <option key={j.JOB_NO} value={j.JOB_NO}>
                          Job #{j.JOB_NO} {j.DOC_DATE ? `(${formatDate(j.DOC_DATE)})` : ""} {j.REMARKS ? `- ${j.REMARKS}` : ""}
                        </option>
                      ))}
                    </select>
                  </label>

                  {/* Base Freight */}
                  <label className="flex flex-col gap-0.5">
                    <span className="text-[10px] font-semibold text-slate-700">Base Freight</span>
                    <input
                      type="number"
                      step="0.01"
                      value={form.base_amount}
                      onChange={(e) => setForm({ ...form, base_amount: Number(e.target.value) })}
                      className="h-8 px-2 text-xs font-mono font-bold text-slate-900 border border-slate-300 rounded focus:border-blue-500 focus:outline-none"
                    />
                  </label>

                  {/* Advance Amount */}
                  <label className="flex flex-col gap-0.5">
                    <span className="text-[10px] font-semibold text-slate-700">Driver Advance</span>
                    <input
                      type="number"
                      step="0.01"
                      value={form.advance_amount}
                      onChange={(e) => setForm({ ...form, advance_amount: Number(e.target.value) })}
                      className="h-8 px-2 text-xs font-mono font-bold text-amber-700 border border-slate-300 rounded focus:border-blue-500 focus:outline-none"
                    />
                  </label>

                  {/* Balance / Net Banner */}
                  <div className="col-span-2 rounded-md bg-emerald-50 border border-emerald-200 p-2 flex items-center justify-between">
                    <span className="text-[11px] font-bold text-emerald-900 uppercase">Net Freight Balance:</span>
                    <strong className="text-sm font-black font-mono text-emerald-800">
                      {netFreightAmount.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                    </strong>
                  </div>

                  {/* Remarks */}
                  <label className="col-span-2 flex flex-col gap-0.5">
                    <span className="text-[10px] font-semibold text-slate-700">Trip Remarks / Instructions</span>
                    <input
                      type="text"
                      value={form.remarks}
                      onChange={(e) => setForm({ ...form, remarks: e.target.value })}
                      placeholder="e.g. Special fragile cargo, Port customs clearance..."
                      className="h-8 px-2 text-xs border border-slate-300 rounded focus:border-blue-500 focus:outline-none"
                    />
                  </label>
                </div>
              </div>
            </div>
          )}

          {/* =========================================================================
              CONTAINER / CARGO LINES (TP_DOCUMENT_DET)
             ========================================================================= */}
          <div className="border border-slate-300 rounded-lg overflow-hidden bg-white shadow-2xs mt-1">
            {/* Table Header Strip */}
            <div className="bg-slate-100 px-3 py-2 border-b border-slate-200 flex items-center justify-between flex-wrap gap-2">
              <div className="flex items-center gap-2">
                <span className="p-1 rounded bg-blue-100 text-[#00378C]">
                  <Layers size={15} />
                </span>
                <span className="text-xs font-bold text-slate-800 uppercase tracking-wide">
                  Container & Cargo Manifest (Stops / Cargo)
                </span>
                <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-blue-100 text-[#00378C] border border-blue-200">
                  {form.items.length} lines
                </span>
              </div>

              <button
                type="button"
                onClick={addLine}
                className="flex items-center gap-1.5 px-2.5 py-1 text-xs font-bold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-md transition shadow-2xs"
              >
                <Plus size={14} /> Add Cargo Line
              </button>
            </div>

            {/* Line items table */}
            <div className="overflow-x-auto max-h-[300px]">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-slate-50 text-[10px] font-bold text-slate-600 uppercase border-b border-slate-200 sticky top-0 z-10">
                  <tr>
                    <th className="py-2 px-2 text-center w-8">#</th>
                    <th className="py-2 px-2.5 min-w-[140px]">Container / Unit No</th>
                    <th className="py-2 px-2 min-w-[90px]">Size</th>
                    <th className="py-2 px-2 min-w-[110px]">Type</th>
                    <th className="py-2 px-2 min-w-[100px]">Seal No</th>
                    <th className="py-2 px-2 min-w-[130px]">From (Origin)</th>
                    <th className="py-2 px-2 min-w-[130px]">To (Destination)</th>
                    <th className="py-2 px-2 min-w-[140px]">Order / Job No</th>
                    <th className="py-2 px-2 min-w-[140px]">Line Remarks</th>
                    <th className="py-2 px-2 text-center w-10">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {form.items.length === 0 ? (
                    <tr>
                      <td colSpan={10} className="text-center py-6 text-slate-400">
                        No containers or cargo lines added. Click "+ Add Cargo Line" above.
                      </td>
                    </tr>
                  ) : (
                    form.items.map((row, idx) => (
                      <tr key={idx} className="hover:bg-slate-50/80">
                        <td className="py-1.5 px-2 text-center text-slate-400 font-mono text-[11px]">
                          {idx + 1}
                        </td>

                        {/* Container No */}
                        <td className="py-1.5 px-2">
                          <input
                            type="text"
                            value={row.container_no || ""}
                            onChange={(e) => updateLine(idx, "container_no", e.target.value)}
                            placeholder="e.g. MSKU1234567"
                            className="h-7 w-full px-2 text-xs uppercase font-mono border border-slate-300 rounded focus:border-blue-500 focus:outline-none"
                          />
                        </td>

                        {/* Size */}
                        <td className="py-1.5 px-2">
                          <select
                            value={row.container_size || "40 FT"}
                            onChange={(e) => updateLine(idx, "container_size", e.target.value)}
                            className="h-7 w-full px-1 text-xs border border-slate-300 rounded focus:border-blue-500 focus:outline-none bg-white"
                          >
                            <option value="20 FT">20 FT</option>
                            <option value="40 FT">40 FT</option>
                            <option value="45 FT">45 FT</option>
                            <option value="LCL">LCL</option>
                            <option value="BULK">BULK</option>
                          </select>
                        </td>

                        {/* Type */}
                        <td className="py-1.5 px-2">
                          <select
                            value={row.container_type || "STANDARD"}
                            onChange={(e) => updateLine(idx, "container_type", e.target.value)}
                            className="h-7 w-full px-1 text-xs border border-slate-300 rounded focus:border-blue-500 focus:outline-none bg-white"
                          >
                            <option value="STANDARD">STANDARD</option>
                            <option value="HIGHCUBE">HIGHCUBE</option>
                            <option value="REFER">REFER</option>
                            <option value="OPEN TOP">OPEN TOP</option>
                            <option value="FLAT RACK">FLAT RACK</option>
                          </select>
                        </td>

                        {/* Seal No */}
                        <td className="py-1.5 px-2">
                          <input
                            type="text"
                            value={row.seal_no || ""}
                            onChange={(e) => updateLine(idx, "seal_no", e.target.value)}
                            placeholder="Seal #"
                            className="h-7 w-full px-2 text-xs font-mono border border-slate-300 rounded focus:border-blue-500 focus:outline-none"
                          />
                        </td>

                        {/* From */}
                        <td className="py-1.5 px-2">
                          <select
                            value={row.start_point || ""}
                            onChange={(e) => updateLine(idx, "start_point", e.target.value)}
                            className="h-7 w-full px-1 text-xs border border-slate-300 rounded focus:border-blue-500 focus:outline-none bg-white"
                          >
                            <option value="">-- Origin --</option>
                            {locations.map((l) => (
                              <option key={l.POINT_CODE} value={l.POINT_CODE}>
                                {l.POINT_NAME}
                              </option>
                            ))}
                          </select>
                        </td>

                        {/* To */}
                        <td className="py-1.5 px-2">
                          <select
                            value={row.end_point || ""}
                            onChange={(e) => updateLine(idx, "end_point", e.target.value)}
                            className="h-7 w-full px-1 text-xs border border-slate-300 rounded focus:border-blue-500 focus:outline-none bg-white"
                          >
                            <option value="">-- Destination --</option>
                            {locations.map((l) => (
                              <option key={l.POINT_CODE} value={l.POINT_CODE}>
                                {l.POINT_NAME}
                              </option>
                            ))}
                          </select>
                        </td>

                        {/* Order No */}
                        <td className="py-1.5 px-2">
                          <input
                            type="text"
                            value={row.order_no || ""}
                            onChange={(e) => updateLine(idx, "order_no", e.target.value)}
                            placeholder="Job / Order #"
                            className="h-7 w-full px-2 text-xs border border-slate-300 rounded focus:border-blue-500 focus:outline-none"
                          />
                        </td>

                        {/* Line Remarks */}
                        <td className="py-1.5 px-2">
                          <input
                            type="text"
                            value={row.remarks || ""}
                            onChange={(e) => updateLine(idx, "remarks", e.target.value)}
                            placeholder="Line remarks"
                            className="h-7 w-full px-2 text-xs border border-slate-300 rounded focus:border-blue-500 focus:outline-none"
                          />
                        </td>

                        {/* Action */}
                        <td className="py-1.5 px-2 text-center">
                          <button
                            type="button"
                            onClick={() => removeLine(idx)}
                            className="text-slate-400 hover:text-rose-600 p-1 rounded transition"
                            title="Delete Line"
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

            {/* Bottom Strip of Editor */}
            <div className="bg-slate-900 text-white px-4 py-2 flex items-center justify-between text-xs flex-wrap gap-3 font-semibold select-none">
              <div className="flex items-center gap-6">
                <span>
                  TOTAL CARGO UNITS: <strong className="text-blue-400">{form.items.length}</strong>
                </span>
                <span>
                  TRIP DISTANCE: <strong className="text-emerald-400">{calculatedTotalKm} KM</strong>
                </span>
              </div>
              <div className="flex items-center gap-6">
                <span>
                  DRIVER ADVANCE:{" "}
                  <strong className="text-amber-400">
                    {Number(form.advance_amount || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                  </strong>
                </span>
                <span>
                  TOTAL FREIGHT:{" "}
                  <strong className="text-emerald-400">
                    {Number(form.base_amount || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                  </strong>
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          CONFIRM / COMPLETE MODAL
         ========================================================================= */}
      {confirmModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-md border border-slate-200 overflow-hidden">
            <div className="flex items-center justify-between px-4 py-3 bg-emerald-600 text-white">
              <h3 className="font-bold text-sm flex items-center gap-2">
                <CheckCircle2 size={16} /> Complete Trip Ticket TT-{confirmModal.DOC_NO}
              </h3>
              <button
                type="button"
                onClick={() => setConfirmModal(null)}
                className="text-emerald-100 hover:text-white"
              >
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleConfirmSubmit} className="p-4 space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  End Odometer Reading (KM) *
                </label>
                <input
                  type="number"
                  required
                  value={confirmData.end_meter_reading}
                  onChange={(e) =>
                    setConfirmData({ ...confirmData, end_meter_reading: Number(e.target.value) })
                  }
                  className="w-full h-8 px-2.5 font-mono text-sm border border-slate-300 rounded focus:border-emerald-500 focus:outline-none"
                />
                <span className="text-[10px] text-slate-500 mt-0.5 block">
                  Start reading was:{" "}
                  <strong>{Number(confirmModal.START_METER_READING || 0).toLocaleString()} KM</strong>
                </span>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Completion Date *</label>
                <input
                  type="date"
                  required
                  value={confirmData.confirm_date}
                  onChange={(e) => setConfirmData({ ...confirmData, confirm_date: e.target.value })}
                  className="w-full h-8 px-2.5 border border-slate-300 rounded focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Completion Remarks</label>
                <input
                  type="text"
                  value={confirmData.confirm_remarks}
                  onChange={(e) => setConfirmData({ ...confirmData, confirm_remarks: e.target.value })}
                  className="w-full h-8 px-2.5 border border-slate-300 rounded focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setConfirmModal(null)}
                  className="px-3 py-1.5 rounded text-slate-600 hover:bg-slate-100 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 rounded bg-emerald-600 hover:bg-emerald-700 text-white font-bold inline-flex items-center gap-1.5 shadow-sm"
                >
                  <CheckCircle2 size={14} /> Confirm Completion
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =========================================================================
          CANCEL MODAL
         ========================================================================= */}
      {cancelModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-md border border-slate-200 overflow-hidden">
            <div className="flex items-center justify-between px-4 py-3 bg-rose-600 text-white">
              <h3 className="font-bold text-sm flex items-center gap-2">
                <XCircle size={16} /> Cancel Trip Ticket TT-{cancelModal.DOC_NO}
              </h3>
              <button
                type="button"
                onClick={() => setCancelModal(null)}
                className="text-rose-100 hover:text-white"
              >
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleCancelSubmit} className="p-4 space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Reason for Cancellation *
                </label>
                <textarea
                  required
                  rows={3}
                  value={cancelReason}
                  onChange={(e) => setCancelReason(e.target.value)}
                  placeholder="Provide detailed explanation for cancelling this trip..."
                  className="w-full p-2 text-xs border border-slate-300 rounded focus:border-rose-500 focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setCancelModal(null)}
                  className="px-3 py-1.5 rounded text-slate-600 hover:bg-slate-100 font-semibold"
                >
                  Back
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 rounded bg-rose-600 hover:bg-rose-700 text-white font-bold inline-flex items-center gap-1.5 shadow-sm"
                >
                  <XCircle size={14} /> Confirm Cancellation
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
