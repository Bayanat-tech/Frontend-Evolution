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
  AlertCircle,
  ClipboardList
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
import type { ColumnDef, ColumnFiltersState } from "@tanstack/react-table";
import { Button } from "../../components/ui/Button";
import { Badge } from "../../components/ui/Badge";
import { DataTable } from "../../components/ui/DataTable";
import { ColumnModeToggle } from "../../components/ui/ColumnModeToggle";
import { AutoDismissAlert } from "../../components/ui/AutoDismissAlert";
import { FinanceDocumentIdentity } from "../../components/finance/FinanceDocumentIdentity";
import { FinanceListActionsMenu } from "../../components/finance/FinanceListActionsMenu";
import { exportToCsv } from "../../components/ui/ExportCSVButton";
import { FreightDatePicker } from "../../components/freight/FreightDatePicker";
import { formatDate } from "../../utils/date";
import { executeDynamicMutationColumn90, getDynamicFinanceLookup, getDynamicLookup, getLookupValue } from "../../api/lookups";
import { useAuth } from "../../state/AuthContext";
import { LookupField } from "../../components/ui/LookupField";
import { getWmsMaster } from "../../api/wms";
import { TripActivityPage } from "./TripActivityPage";


const upperRows = (v: unknown): any[] =>
  ((v as Record<string, unknown>[]) || []).map((row) => {
    const out: Record<string, unknown> = { ...row };
    Object.entries(row).forEach(([k, val]) => {
      out[k.toUpperCase()] = val;
    });
    return out;
  });



 const tripTabs: { key: "details" | "activity"; label: string; icon: any }[] = [
  { key: "details", label: "Trip / Header", icon: ClipboardList },
  { key: "activity", label: "Service & Activity", icon: Receipt },
];

const statusTabs: { value: "ALL" | "ACTIVE" | "COMPLETED" | "CANCELLED"; label: string }[] = [
  { value: "ALL", label: "All" },
  { value: "ACTIVE", label: "In Progress" },
  { value: "COMPLETED", label: "Confirmed" },
  { value: "CANCELLED", label: "Cancelled" },
];

const lowerRow = (r: Record<string, unknown>): any =>
  Object.fromEntries(Object.entries(r).map(([k, v]) => [k.toLowerCase(), v]));

export const TripTicketPage: React.FC = () => {
  // Main view state: "list" or "editor"
  const { user } = useAuth();
  const [viewMode, setViewMode] = useState<"list" | "editor">("list");
  const [statusTab, setStatusTab] = useState<"ALL" | "ACTIVE" | "COMPLETED" | "CANCELLED">("ALL");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ type: "success" | "error"; message: string } | null>(null);
  const [showHeaderDetails, setShowHeaderDetails] = useState(true);
  const [showAllColumns, setShowAllColumns] = useState(false);
  const [columnFilters, setColumnFilters] = useState<ColumnFiltersState>([]);
  const [pageIndex, setPageIndex] = useState(0);
  const [pageSize, setPageSize] = useState(25);
  const [sectors, setSectors] = useState<any[]>([]);
  const [salesmen, setSalesmen] = useState<any[]>([]);

  // Data lists
  const [trips, setTrips] = useState<TMSTripTicket[]>([]);
  const [vehicles, setVehicles] = useState<TMSVehicle[]>([]);
  const [drivers, setDrivers] = useState<TMSDriver[]>([]);
  const [trailers, setTrailers] = useState<TMSTrailer[]>([]);
  const [transporters, setTransporters] = useState<TMSTransporter[]>([]);
  const [locations, setLocations] = useState<TMSLocation[]>([]);
  const [customers, setCustomers] = useState<TMSCustomer[]>([]);
  const [jobs, setJobs] = useState<TMSJob[]>([]);
  const [principals, setPrincipals] = useState<any[]>([]);

  // Dialogs
  const [confirmModal, setConfirmModal] = useState<TMSTripTicket | null>(null);
  const [confirmData, setConfirmData] = useState({
    end_meter_reading: 0,
    confirm_date: new Date().toISOString().substring(0, 10),
    confirm_remarks: "Trip successfully completed"
  });
  const [cancelModal, setCancelModal] = useState<TMSTripTicket | null>(null);
  const [cancelReason, setCancelReason] = useState("");
const [activeTab, setActiveTab] = useState<"details" | "activity">("details");

  useEffect(() => {
    if (viewMode === "editor") setActiveTab("details");
  }, [viewMode]);

  // Editor Form State
  const initialFormState = {
    doc_type: "TT",
    doc_no: 0,
    doc_date: new Date().toISOString().substring(0, 10),
    classification: "LOCAL",
    start_point: "",
    end_point: "",
    loading_point: "",
    unloading_point: "",
    destination: "",
    load_no: "",
    truck_size: "",
    pre_yard_timeout: "",
    yard_timein: "",
    total_km: 0,
    budget_km: 0,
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
    tx_cat_code: "",
    advance_amount: 0,
    container_no: "",
    to_supplier_invoice_no: "",
    confirmed: "N",
    cancelled: "N",
    salesman_code: "",
    salesman_name: "",
    sector_code: "",
    sector_name: "",
    remarks: "",
    parent_doc_no: "",

    items: [] as TMSTripTicketDetail[]
  };

  const [form, setForm] = useState(initialFormState);

  
  const loadData = async () => {
    const base = { loginid: user?.loginid, code1: user?.company_code };

    try {
      setLoading(true);

      const [
        tRes,
        vRes,
        dRes,
        trlRes,
        trnspRes,
        locRes,
        custRes,
        jobRes,
        pRes,
      ] = await Promise.allSettled([
        getDynamicLookup({ ...base, parameter: "TMS_OP_TRIP_TICKET_LIST" }),
        getDynamicLookup({ ...base, parameter: "TMS_VEHICLE_MST" }),
        getDynamicLookup({ ...base, parameter: "TMS_DRIVER_MST" }),
        getDynamicLookup({ ...base, parameter: "TMS_OP_TRAILER_LIST" }),
        getDynamicLookup({ ...base, parameter: "TMS_TRANSPORTER_LIST" }),
        getDynamicLookup({ ...base, parameter: "TMS_Source_Destination_location_mst" }),
        getDynamicLookup({ ...base, parameter: "TMS_OP_CUSTOMER_LIST" }),
        getDynamicLookup({ ...base, parameter: "TMS_OP_TRANSPORT_REQUEST" }),
        getDynamicLookup({ ...base, parameter: "DROP_DOWN_PRINCIPAL" }),
      ]);

      if (tRes.status === "fulfilled") setTrips(upperRows(tRes.value));
      if (vRes.status === "fulfilled") setVehicles(upperRows(vRes.value));
      if (dRes.status === "fulfilled") setDrivers(upperRows(dRes.value));
      if (trlRes.status === "fulfilled") setTrailers(upperRows(trlRes.value));
      if (trnspRes.status === "fulfilled") setTransporters(upperRows(trnspRes.value));
      if (locRes.status === "fulfilled") setLocations(upperRows(locRes.value));
      if (custRes.status === "fulfilled") setCustomers(upperRows(custRes.value));

      if (jobRes.status === "fulfilled") {
        setJobs(
          upperRows(jobRes.value).map((r) => ({
            JOB_NO: r.DOC_NO,
            DOC_DATE: r.DOC_DATE,
            REQUESTED_BY: r.REQUESTED_BY,
            REMARKS: r.REMARKS,
          })),
        );
      }

      if (pRes.status === "fulfilled") {
        setPrincipals(upperRows(pRes.value));
      }

      [
        tRes,
        vRes,
        dRes,
        trlRes,
        trnspRes,
        locRes,
        custRes,
        jobRes,
        pRes,
      ].forEach((r) => {
        if (r.status === "rejected") {
          console.error("TMS lookup failed:", r.reason);
        }
      });
    } catch (e: any) {
      console.error("Error loading TMS data:", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadData(); }, [user?.company_code]);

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



  const openNew = () => {
    setForm({
      ...initialFormState,
      items: [
        {
          serial_no: 1,
          container_no: "",
          container_size: 40,
          container_type: "STANDARD",
          seal_no: "",
          start_point: "",
          end_point: "",
          cust_code: "",
          order_no: "",
          remarks: "",
        },
      ],
    });
    setViewMode("editor");
  };

  // Open Edit Form
  const openEdit = async (trip: TMSTripTicket) => {
    try {
      setLoading(true);
      const q = {
        loginid: user?.loginid,
        code1: user?.company_code,
        code2: String(trip.DOC_NO),
        code3: trip.DOC_TYPE || "TT",
      };
      const [hRes, dRes] = await Promise.all([
        getDynamicLookup({ ...q, parameter: "TMS_OP_TRIP_TICKET_HDR" }),
        getDynamicLookup({ ...q, parameter: "TMS_OP_TRIP_TICKET_DET" }),
      ]);
      const h: any = upperRows(hRes)[0] || {};
      const d: any[] = ((dRes as Record<string, unknown>[]) || []).map(lowerRow);
      if (h.DOC_NO) {
        setForm({
          doc_type: h.DOC_TYPE || "TT",
          doc_no: h.DOC_NO || trip.DOC_NO,
          parent_doc_no: h.PARENT_DOC_NO || trip.PARENT_DOC_NO || "",
          doc_date: h.DOC_DATE ? h.DOC_DATE.substring(0, 10) : trip.DOC_DATE?.substring(0, 10) || "",
          classification: h.CLASSIFICATION || trip.CLASSIFICATION || "LOCAL",
          start_point: h.START_POINT || trip.START_POINT || "",
          loading_point: h.TO_LOADING_POINT || trip.TO_LOADING_POINT || "",
          end_point: h.END_POINT || trip.END_POINT || "",
          unloading_point: h.TO_UNLOADING_POINT || trip.TO_UNLOADING_POINT || "",
          destination: h.DESTINATION || trip.DESTINATION || "",
          load_no: h.LOAD_NO || trip.LOAD_NO || "",
          truck_size: h.TRUCK_SIZE || trip.TRUCK_SIZE || "",
          pre_yard_timeout: h.PRE_YARD_TIMEOUT || trip.PRE_YARD_TIMEOUT || "",
          yard_timein: h.YARD_TIMEIN || trip.YARD_TIMEIN || "",
          budget_km: Number(h.BUDGET_KM ?? trip.BUDGET_KM ?? 0),
          total_km: Number(h.TOTAL_KM ?? trip.TOTAL_KM ?? 0),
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
          to_supplier_invoice_no: h.TO_SUPPLIER_INVOICE_NO || trip.TO_SUPPLIER_INVOICE_NO || "",
          tx_cat_code: h.TX_CAT_CODE || trip.TX_CAT_CODE || "",
          salesman_code: h.SALESMAN_CODE || trip.SALESMAN_CODE || "",
          salesman_name: h.SALESMAN_NAME || trip.SALESMAN_NAME || "",
          sector_code: h.SECTOR_CODE || trip.SECTOR_CODE || "",
          sector_name: h.SECTOR_NAME || trip.SECTOR_NAME || "",
          confirmed: h.CONFIRMED || trip.CONFIRMED || "N",
          cancelled: h.CANCELLED || trip.CANCELLED || "N",
          remarks: h.REMARKS || trip.REMARKS || "",

          items: d.length > 0 ? d : [
            {
              serial_no: 1,
              container_no: trip.CONTAINER_NO || "",
              container_size: "40",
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
              container_size: "40",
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
          container_size: "40",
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


    const json = JSON.stringify(
      form.items.map((i: any, idx: number) => ({
        serial_no: idx + 1,
        order_no: i.order_no || null,
        order_date: i.order_date || null,
        mark_numbers: i.mark_numbers || null,
        total_volume: Number(i.total_volume) || 0,
        total_tonnage: Number(i.total_tonnage) || 0,
        cust_code: i.cust_code || null,
        start_point: i.start_point || null,
        end_point: i.end_point || null,
        container_no: i.container_no || null,
        container_size: i.container_size ? Number(i.container_size) : null,
        container_type: i.container_type || null,
        vessel_name: i.vessel_name || null,
        voyage_no: i.voyage_no || null,
        seal_no: i.seal_no || null,
        time_in: i.time_in || null,
        time_out: i.time_out || null,
        control_code: i.control_code || null,
        delivery_point: i.delivery_point || null,
        uoc: i.uoc || null,
        moc1: i.moc1 || null,
        moc2: i.moc2 || null,
        act_code: i.act_code || null,
        quantity: i.quantity ? Number(i.quantity) : null,
        remarks: i.remarks || null,
      })),
    );

    if (json.length > 14000) {
      setNotice({ type: "error", message: "Too many lines to save at once." });
      return;
    }
    const part = (n: number) => json.slice(n * 3500, (n + 1) * 3500) || undefined;

    try {
      setSaving(true);
      await executeDynamicMutationColumn90({
        loginid: user?.loginid || "",
        parameter: "tms_op_trip_ticket_ins_upd",
        val1s1: user?.company_code,
        val1s2: form.doc_type || "TT",
        val1s3: form.doc_no > 0 ? String(form.doc_no) : undefined,
        val1s4: form.doc_date || undefined,
        val1s7: form.prin_code || undefined,
        val1s9: form.tx_cat_code || undefined,
        val1s35: form.to_supplier_invoice_no || undefined,
        val1s10: form.classification || undefined,
        val1s11: form.vehicle_code || undefined,
        val1s12: form.emp_id || undefined,
        val1s13: form.trailer_code || undefined,
        val1s14: form.transporter || undefined,
        val1s15: form.start_point || undefined,
        val1s16: form.end_point || undefined,
        val1s21: form.confirmed === "Y" ? "Y" : "N",
        val1s22: form.cancelled === "Y" ? "Y" : "N",
        val1s23: form.remarks || undefined,
        val1s24: form.cust_code || undefined,
        val1s25: form.job_no || undefined,
        val1s26: form.start_date || undefined,
        val1s27: form.confirm_date || undefined,
        val1s28: form.loading_point || undefined,
        val1s29: form.unloading_point || undefined,

        val1s30: form.destination || undefined,
        val1s31: form.load_no || undefined,
        val1s32: form.truck_size || undefined,
        val1s33: form.pre_yard_timeout || undefined,
        val1s34: form.yard_timein || undefined,

        val1n3: form.budget_km || undefined,
        val1n6: form.total_km || undefined,




        val1n4: Number(form.base_amount) || undefined,
        val1n5: Number(form.advance_amount) || undefined,
        val1n1: Number(form.start_meter_reading) || undefined,
        val1n2: Number(form.end_meter_reading) || undefined,
        val1s61: part(0),
        val1s62: part(1),
        val1s63: part(2),
        val1s64: part(3),
      } as any);

      setNotice({ type: "success", message: "Trip Ticket saved successfully!" });
      await loadData();
      setViewMode("list");
    } catch (err: any) {
      setNotice({ type: "error", message: err.message || "Failed to save trip ticket" });
    } finally {
      setSaving(false);
    }
  };



  const handleConfirmSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const startReading = Number(
      confirmModal?.START_METER_READING ?? (confirmModal as any)?.start_meter_reading ?? 0,
    );

    const docNo = confirmModal?.DOC_NO || form.doc_no;
    if (!docNo) return;

    // Validate End Meter Reading
    // if (Number(confirmData.end_meter_reading) <=Number(confirmModal?.START_METER_READING || 0) ) {

    if (Number(confirmData.end_meter_reading) <= startReading) {
      setNotice({
        type: "error",
        message: "End meter must be greater than start meter.",
      });
      return;
    }

    try {
      const res = await tmsApi.confirmTripTicket(docNo, confirmData);

      if (res.success) {
        setNotice({
          type: "success",
          message: `Trip Ticket TT-${docNo} completed and confirmed!`,
        });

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

  // Columns for DataTable
  const columns = useMemo<ColumnDef<TMSTripTicket>[]>(
    () => [
      {
        accessorKey: "DOC_NO",
        header: "DOC NO",
        size: 110,
        cell: ({ row }) => (
          <button
            type="button"
            onClick={() => openEdit(row.original)}
            className="font-bold font-mono text-[#00378C] hover:underline cursor-pointer bg-transparent border-none p-0 text-left"
          >
            TT-{row.original.DOC_NO}
          </button>
        ),
      },
      {
        accessorKey: "DOC_DATE",
        header: "DOC DATE",
        size: 110,
        cell: ({ getValue }) => formatDate(String(getValue() || "")),
      },
      {
        accessorKey: "VEHICLE_CODE",
        header: "VEHICLE / TRUCK",
        size: 140,
        cell: ({ getValue }) => (
          <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-slate-100 border border-slate-200 text-slate-800 font-semibold text-xs">
            <Truck size={13} className="text-slate-500" />
            {String(getValue() || "-")}
          </span>
        ),
      },
      {
        accessorKey: "DRIVER_NAME",
        header: "DRIVER",
        size: 160,
        cell: ({ row }) => (
          <div className="flex items-center gap-1.5">
            <User size={13} className="text-slate-400 shrink-0" />
            <span className="truncate max-w-[150px] font-medium text-slate-800">
              {row.original.DRIVER_NAME || row.original.EMP_ID || "-"}
            </span>
          </div>
        ),
      },
      {
        accessorKey: "START_POINT",
        header: "ROUTE (FROM -> TO)",
        size: 200,
        cell: ({ row }) => {
          const from = row.original.START_POINT;
          const to = row.original.END_POINT;
          if (!from && !to) return <span className="text-slate-400">—</span>;
          return (
            <div className="font-medium text-xs">
              <span className="text-slate-800 font-semibold">{from || "—"}</span>
              <span className="text-slate-400 mx-1">&rarr;</span>
              <span className="text-[#00378C] font-semibold">{to || "—"}</span>
            </div>
          );
        },
      },
      {
        accessorKey: "START_METER_READING",
        header: "ODOMETER (KM)",
        size: 140,
        cell: ({ row }) => (
          <div className="font-mono text-xs text-right">
            <span>{Number(row.original.START_METER_READING || 0).toLocaleString()}</span>
            <span className="text-slate-400 mx-1">/</span>
            <span className="font-semibold text-slate-800">
              {row.original.END_METER_READING ? Number(row.original.END_METER_READING).toLocaleString() : "—"}
            </span>
          </div>
        ),
      },
      {
        accessorKey: "TOTAL_KM",
        header: "TOTAL KM",
        size: 110,
        cell: ({ row }) => {
          const s = Number(row.original.START_METER_READING || 0);
          const e = Number(row.original.END_METER_READING || 0);
          const km = Number(row.original.TOTAL_KM || 0) || (e > s ? e - s : 0);
          if (km <= 0) return <span className="block text-right text-slate-400">—</span>;
          return (
            <span className="inline-block px-2 py-0.5 rounded bg-blue-50 border border-blue-200 text-blue-800 font-bold font-mono text-right w-full">
              {km.toLocaleString()} KM
            </span>
          );
        },
      },
      {
        accessorKey: "BASE_AMOUNT",
        header: "FREIGHT / ADV",
        size: 130,
        cell: ({ row }) => (
          <div className="text-right">
            <div className="font-bold text-slate-900 font-mono">
              {Number(row.original.BASE_AMOUNT || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}
            </div>
            {Number(row.original.ADVANCE_AMOUNT || 0) > 0 && (
              <div className="text-[10px] font-semibold text-amber-700 font-mono">
                Adv: {Number(row.original.ADVANCE_AMOUNT).toLocaleString(undefined, { minimumFractionDigits: 2 })}
              </div>
            )}
          </div>
        ),
      },
      {
        id: "STATUS",
        header: () => <div className="text-center">STATUS</div>,
        size: 110,
        cell: ({ row }) => {
          const t = row.original;
          const isConfirmed = t.CONFIRMED === "Y";
          const isCancelled = t.CANCELLED === "Y";
          return (
            <div className="text-center">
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
            </div>
          );
        },
      },
      {
        id: "actions",
        header: () => <div className="text-right">ACTIONS</div>,
        size: 140,
        enableSorting: false,
        cell: ({ row }) => {
          const t = row.original;
          const isActive = t.CONFIRMED !== "Y" && t.CANCELLED !== "Y";
          return (
                        <div className="flex items-center justify-end gap-1" onClick={(e) => e.stopPropagation()}>
              <button
                type="button"
                onClick={() => openEdit(t)}
                className="px-2 py-1 text-[11px] font-semibold text-blue-700 hover:bg-blue-100/70 rounded transition"
                title={isActive ? "Edit" : "View"}
              >
                {isActive ? "Edit" : "View"}
              </button>
              {isActive && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmModal(t);
                      setConfirmData({
                        end_meter_reading: 0,
                        confirm_date: new Date().toISOString().substring(0, 10),
                        confirm_remarks: "",
                      });
                    }}
                    className="px-2 py-1 text-[11px] font-bold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded transition inline-flex items-center gap-1"
                    title="Complete Trip"
                  >
                    <CheckCircle2 size={12} /> Done
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setCancelModal(t);
                      setCancelReason("");
                    }}
                    className="px-1.5 py-1 text-[11px] font-semibold text-rose-600 hover:bg-rose-50 rounded transition"
                    title="Cancel Trip"
                  >
                    <XCircle size={13} />
                  </button>
                </>
              )}
            </div>
          );
        },
      },
    ],
    [user?.loginid, user?.company_code],
  );


  const isReadOnly = form.confirmed === "Y" || form.cancelled === "Y";
  // Calculations
  const calculatedTotalKm = Math.max(0, Number(form.end_meter_reading || 0) - Number(form.start_meter_reading || 0));
  const netFreightAmount = Math.max(0, Number(form.base_amount || 0) - Number(form.advance_amount || 0));

  return (
       <div
      className={
        viewMode === "list"
          ? "freight-workspace-ui freight-list-screen freight-job-list-screen grid gap-2"
          : "freight-workspace-ui freight-module-surface"
      }
    >
      {/* Alert message */}
      <AutoDismissAlert notice={notice} onClose={() => setNotice(null)} />

      {/* =========================================================================
          LIST VIEW
         ========================================================================= */}
            {viewMode === "list" ? (
        <>
          <div className="flex flex-wrap items-center gap-1.5 pb-1">
            {statusTabs.map((tab) => {
              const count =
                tab.value === "ALL"
                  ? trips.length
                  : tab.value === "ACTIVE"
                    ? activeCount
                    : tab.value === "COMPLETED"
                      ? completedCount
                      : cancelledCount;
              const active = statusTab === tab.value;
              return (
                <button
                  key={tab.value}
                  type="button"
                  onClick={() => setStatusTab(tab.value)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium transition-all cursor-pointer ${
                    active
                      ? "bg-[#00378C] text-white shadow-sm font-semibold"
                      : "border border-border bg-card text-foreground hover:bg-secondary"
                  }`}
                >
                  <span>{tab.label}</span>
                  <span
                    className={`rounded-full px-1.5 py-0.2 text-[10px] font-bold ${
                      active ? "bg-white/20 text-white" : "bg-muted text-muted-foreground"
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          <DataTable
            columns={columns}
            data={filteredTrips}
            actionButton={
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={openNew}
                  className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-primary text-primary-foreground hover:opacity-90 transition-all text-xs font-medium shadow-sm cursor-pointer"
                >
                  <Plus size={14} />
                  New Trip Ticket
                </button>
                <FinanceListActionsMenu
                  onExport={() =>
                    exportToCsv(
                      filteredTrips as any[],
                      columns as any,
                      `trip-tickets-${new Date().toISOString().slice(0, 10)}.csv`,
                    )
                  }
                  onRefresh={() => void loadData()}
                />
              </div>
            }
            loading={loading}
            searchValue={search}
            onSearchChange={(v) => {
              setSearch(v);
              setPageIndex(0);
            }}
            searchPlaceholder="Filter visible trips..."
            height="calc(100dvh - 180px)"
            minWidth={1100}
            density="grid"
            enablePagination
            pageSize={25}
            enableExport={false}
            onRowClick={(row: any) => openEdit(row)}
            rowClassName={(row: any) =>
              row.CANCELLED === "Y"
                ? "bg-red-50/70"
                : row.CONFIRMED === "Y"
                  ? "bg-emerald-50/70"
                  : "bg-blue-50/50"
            }
            emptyText="No trip tickets found"
            getRowId={(row: any, idx) => String(row.DOC_NO || idx)}
          />
        </>
      ) : (
        /* =========================================================================
            DOCUMENT VIEW / EDITOR
           ========================================================================= */
                <>
          <div className="freight-ops-toolbar freight-ops-toolbar-compact freight-ops-toolbar-document">
            <div className="freight-workspace-header-shell">
              <div className="freight-workspace-title-cluster">
                <button
                  type="button"
                  onClick={() => setViewMode("list")}
                  aria-label="Back to trip list"
                  title="Back to trip list"
                  className="freight-back-button"
                >
                  <ArrowLeft size={18} />
                </button>
                <div className="freight-workspace-mode-mark mode-r" aria-hidden="true">
                  <Truck size={30} strokeWidth={1.5} />
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="m-0 text-[16px] font-bold leading-tight text-foreground">Trip Ticket</h1>
                  <span className="freight-doc-pill">
                    DOC NO - <b>{form.doc_no > 0 ? `TT-${form.doc_no}` : "NEW"}</b>
                  </span>
                  <span className="freight-doc-pill">
                    DATE - <b>{formatDate(form.doc_date) || new Date().toLocaleDateString("en-GB")}</b>
                  </span>
                  {calculatedTotalKm > 0 && (
                    <span className="freight-doc-pill">
                      DISTANCE - <b>{calculatedTotalKm} KM</b>
                    </span>
                  )}
                </div>
              </div>

              <div className="freight-workspace-command-slot">
                <div className="flex items-center gap-2">
                  {form.cancelled === "Y" && (
                    <Badge variant="outline" className="border-rose-400 text-rose-600 font-bold">
                      Trip Cancelled
                    </Badge>
                  )}
                  {form.confirmed === "Y" && (
                    <Badge variant="outline" className="border-emerald-400 text-emerald-600 font-bold">
                      Trip Completed
                    </Badge>
                  )}

                  {form.doc_no > 0 && form.confirmed !== "Y" && form.cancelled !== "Y" && (
                    <button
                      type="button"
                      onClick={() => {
                        setConfirmModal(form as any);
                        setConfirmData({
                          end_meter_reading: form.end_meter_reading || 0,
                          confirm_date: new Date().toISOString().substring(0, 10),
                          confirm_remarks: "",
                        });
                      }}
                      className="rounded-full px-3 py-1 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-sm transition"
                    >
                      <CheckCircle2 size={14} />
                      Complete Trip
                    </button>
                  )}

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
                </div>
              </div>

              <div className="freight-workspace-tabs">
                {tripTabs.map((tab) => {
                  const Icon = tab.icon;
                  const active = activeTab === tab.key;
                  return (
                    <button
                      key={tab.key}
                      type="button"
                      className={`freight-workspace-tab ${active ? "active" : ""}`}
                      aria-pressed={active}
                      onClick={() => setActiveTab(tab.key)}
                    >
                      <Icon size={14} className={active ? "text-primary" : "text-muted-foreground"} />
                      <span>{tab.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>


          


          {isReadOnly && (
            <div className="rounded-md border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800">
              This trip ticket is {form.cancelled === "Y" ? "cancelled" : "confirmed"}. View only.
            </div>
          )}

          <fieldset
            disabled={isReadOnly}
            className="m-0 min-w-0 space-y-2 border-0 p-0 [&_input:disabled]:bg-slate-50 [&_select:disabled]:bg-slate-50 [&_textarea:disabled]:bg-slate-50"
          >

            {/* Document Header 3-Block Grid (Collapsible) */}
                     {activeTab === "details" && (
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
                      <FreightDatePicker
                        value={form.doc_date}
                        onChange={(val) => setForm({ ...form, doc_date: val })}
                        className="w-full text-xs"
                        required
                      />
                    </label>

                    {/* Parent Doc */}
                    <label className="flex flex-col gap-0.5">
                      <span className="text-[10px] font-semibold text-slate-700">
                        Parent Doc
                      </span>
                      <input
                        type="text"
                        value={form.parent_doc_no || ""}
                        onChange={(e) =>
                          setForm({ ...form, parent_doc_no: e.target.value })
                        }
                        className="h-8 px-2 text-xs border border-slate-300 rounded focus:border-blue-500 focus:outline-none bg-white"
                        placeholder="Enter Parent Doc"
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


                    {/* Principal */}
                    <label className="flex flex-col gap-1">
                      <span className="font-medium text-gray-700">Principal</span>
                      <select
                        value={form.prin_code}
                        onChange={(e) =>
                          setForm({ ...form, prin_code: e.target.value })
                        }
                        className="h-9 w-full rounded border border-gray-300 px-2 text-xs"
                      >
                        <option value="">-- Select Principal --</option>

                        {principals.map((p) => (
                          <option key={p.PRIN_CODE} value={p.PRIN_CODE}>
                            {p.PRIN_CODE} - {p.PRIN_NAME}
                          </option>
                        ))}
                      </select>
                    </label>

                    {/* Vehicle / Truck */}
                    <label className="flex flex-col gap-0.5 min-w-0">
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
                    <label className="flex flex-col gap-0.5 min-w-0">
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
                        className="h-8 w-full min-w-0 px-2 text-xs border border-slate-300 rounded focus:border-blue-500 focus:outline-none bg-white font-medium"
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
                        className="h-8 w-full min-w-0 px-2 text-xs border border-slate-300 rounded focus:border-blue-500 focus:outline-none bg-white font-medium"
                      >
                        <option value="">-- Select Destination --</option>
                        {locations.map((l) => (
                          <option key={l.POINT_CODE} value={l.POINT_CODE}>
                            {l.POINT_NAME} ({l.POINT_CODE})
                          </option>
                        ))}
                      </select>
                    </label>



                    {/* Loading Point */}
                    <label className="flex flex-col gap-0.5">
                      <span className="text-[10px] font-semibold text-slate-700">
                        Loading Point
                      </span>
                      <input
                        type="text"
                        value={form.loading_point}
                        onChange={(e) =>
                          setForm({ ...form, loading_point: e.target.value })
                        }
                        placeholder="Enter Loading Point"
                        className="h-8 w-full min-w-0 px-2 text-xs border border-slate-300 rounded focus:border-blue-500 focus:outline-none bg-white font-medium"
                      />
                    </label>

                    {/* Unloading Point */}
                    <label className="flex flex-col gap-0.5">
                      <span className="text-[10px] font-semibold text-slate-700">
                        Unloading Point
                      </span>
                      <input
                        type="text"
                        value={form.unloading_point}
                        onChange={(e) =>
                          setForm({ ...form, unloading_point: e.target.value })
                        }
                        placeholder="Enter Unloading Point"
                        className="h-8 w-full min-w-0 px-2 text-xs border border-slate-300 rounded focus:border-blue-500 focus:outline-none bg-white font-medium"
                      />
                    </label>

                    {/* Destination */}
                    <label className="flex flex-col gap-0.5">
                      <span className="text-[10px] font-semibold text-slate-700">
                        Destination
                      </span>
                      <input
                        type="text"
                        value={form.destination}
                        onChange={(e) =>
                          setForm({ ...form, destination: e.target.value })
                        }
                        placeholder="Enter Destination"
                        className="h-8 w-full min-w-0 px-2 text-xs border border-slate-300 rounded focus:border-blue-500 focus:outline-none bg-white font-medium"
                      />
                    </label>
                    {/* Load No */}
                    <label className="flex flex-col gap-0.5">
                      <span className="text-[10px] font-semibold text-slate-700">
                        Load No
                      </span>
                      <input
                        type="text"
                        value={form.load_no}
                        onChange={(e) =>
                          setForm({ ...form, load_no: e.target.value })
                        }
                        placeholder="Enter Load No"
                        className="h-8 w-full min-w-0 px-2 text-xs border border-slate-300 rounded focus:border-blue-500 focus:outline-none bg-white font-medium"
                      />
                    </label>


                    {/* Truck Size */}
                    <label className="flex flex-col gap-0.5">
                      <span className="text-[10px] font-semibold text-slate-700">
                        Truck Size
                      </span>
                      <input
                        type="text"
                        value={form.truck_size}
                        onChange={(e) =>
                          setForm({ ...form, truck_size: e.target.value })
                        }
                        placeholder="Enter Truck Size"
                        className="h-8 w-full min-w-0 px-2 text-xs border border-slate-300 rounded focus:border-blue-500 focus:outline-none bg-white font-medium"
                      />
                    </label>

                    {/* Pre Yard Time Out */}
                    <label className="flex flex-col gap-0.5">
                      <span className="text-[10px] font-semibold text-slate-700">
                        Pre Yard Time Out
                      </span>
                      <input
                        type="datetime-local"
                        value={form.pre_yard_timeout}
                        onChange={(e) =>
                          setForm({ ...form, pre_yard_timeout: e.target.value })
                        }
                        className="h-8 w-full min-w-0 px-2 text-xs border border-slate-300 rounded focus:border-blue-500 focus:outline-none bg-white font-medium"
                      />
                    </label>

                    {/* Yard Time In */}
                    <label className="flex flex-col gap-0.5">
                      <span className="text-[10px] font-semibold text-slate-700">
                        Yard Time In
                      </span>
                      <input
                        type="datetime-local"
                        value={form.yard_timein}
                        onChange={(e) =>
                          setForm({ ...form, yard_timein: e.target.value })
                        }
                        className="h-8 w-full min-w-0 px-2 text-xs border border-slate-300 rounded focus:border-blue-500 focus:outline-none bg-white font-medium"
                      />
                    </label>

                    {/* Total KM */}
                    <label className="flex flex-col gap-0.5">
                      <span className="text-[10px] font-semibold text-slate-700">
                        Total KM
                      </span>
                      <input
                        type="number"
                        value={form.total_km}
                        onChange={(e) =>
                          setForm({ ...form, total_km: Number(e.target.value) })
                        }
                        placeholder="Enter Total KM"
                        className="h-8 w-full min-w-0 px-2 text-xs border border-slate-300 rounded focus:border-blue-500 focus:outline-none bg-white font-medium"
                      />
                    </label>


                    {/* Start Date */}
                    <label className="flex flex-col gap-0.5">
                      <span className="text-[10px] font-semibold text-slate-700">Departure Date</span>
                      <FreightDatePicker
                        value={form.start_date}
                        onChange={(val) => setForm({ ...form, start_date: val })}
                        className="w-full min-w-0 text-xs"
                      />
                    </label>

                    {/* Confirm / Completion Date */}
                    <label className="flex flex-col gap-0.5">
                      <span className="text-[10px] font-semibold text-slate-700">Completion Date</span>
                      <FreightDatePicker
                        value={form.confirm_date}
                        onChange={(val) => setForm({ ...form, confirm_date: val })}
                        className="w-full min-w-0 text-xs"
                      />
                    </label>

                    {/* Start Meter */}
                    <label className="flex flex-col gap-0.5">
                      <span className="text-[10px] font-semibold text-slate-700">Start Meter (KM) *</span>
                      <input
                        type="number"
                        value={form.start_meter_reading}
                        onChange={(e) => setForm({ ...form, start_meter_reading: Number(e.target.value) })}
                        className="h-8 w-full min-w-0 px-2 text-xs border border-slate-300 rounded focus:border-blue-500 focus:outline-none bg-white font-medium"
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
                        className="h-8 w-full min-w-0 px-2 text-xs border border-slate-300 rounded focus:border-blue-500 focus:outline-none bg-white font-medium"
                        placeholder="0"
                      />
                    </label>

                    {/* Budget KM */}
                    <label className="flex flex-col gap-0.5">
                      <span className="text-[10px] font-semibold text-slate-700">
                        Budget KM
                      </span>
                      <input
                        type="number"
                        value={form.budget_km}
                        onChange={(e) =>
                          setForm({ ...form, budget_km: Number(e.target.value) })
                        }
                        placeholder="Enter Budget KM"
                        className="h-8 w-full min-w-0 px-2 text-xs border border-slate-300 rounded focus:border-blue-500 focus:outline-none bg-white font-medium"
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
                    <label className="flex flex-col gap-0.5 min-w-0">
                      <span className="text-[10px] font-semibold text-slate-700">Customer</span>
                      <select
                        value={form.cust_code}
                        onChange={(e) => setForm({ ...form, cust_code: e.target.value })}
                        className="h-8 w-full min-w-0 px-2 text-xs border border-slate-300 rounded focus:border-blue-500 focus:outline-none bg-white font-medium"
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
                    <label className="flex flex-col gap-0.5 min-w-0">
                      <span className="text-[10px] font-semibold text-slate-700">Job / Request Reference</span>
                      <select
                        value={form.job_no}
                        onChange={(e) => setForm({ ...form, job_no: e.target.value })}
                        className="h-8 w-full min-w-0 px-2 text-xs border border-slate-300 rounded focus:border-blue-500 focus:outline-none bg-white font-medium"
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
                        className="h-8 w-full min-w-0 px-2 text-xs font-mono font-bold text-slate-900 border border-slate-300 rounded focus:border-blue-500 focus:outline-none"
                      />
                    </label>
                    <label className="flex flex-col gap-0.5">
                      <span className="text-[10px] font-semibold text-slate-700">Driver Advance</span>
                      <input
                        type="number"
                        step="0.01"
                        value={form.advance_amount}
                        onChange={(e) => setForm({ ...form, advance_amount: Number(e.target.value) })}
                        className="h-8 w-full min-w-0 px-2 text-xs font-mono font-bold text-amber-700 border border-slate-300 rounded focus:border-blue-500 focus:outline-none"
                      />
                    </label>


                    {/* Request No */}
                    {/* <label className="flex flex-col gap-0.5 min-w-0">
                      <span className="text-[10px] font-semibold text-slate-700">
                        Request No
                      </span>
                      <input
                        type="number"
                        value={form.req_doc_no}
                        onChange={(e) =>
                          setForm({ ...form, req_doc_no: Number(e.target.value) })
                        }
                        placeholder="Enter Request No"
                        className="h-8 w-full min-w-0 px-2 text-xs border border-slate-300 rounded focus:border-blue-500 focus:outline-none bg-white font-medium"
                      />
                    </label> */}

                    {/* Container No */}
                    <label className="flex flex-col gap-0.5 min-w-0">
                      <span className="text-[10px] font-semibold text-slate-700">
                        Container No
                      </span>
                      <input
                        type="text"
                        value={form.container_no}
                        onChange={(e) =>
                          setForm({ ...form, container_no: e.target.value })
                        }
                        placeholder="Enter Container No"
                        className="h-8 w-full min-w-0 px-2 text-xs border border-slate-300 rounded focus:border-blue-500 focus:outline-none bg-white font-medium"
                      />
                    </label>

                    {/* Supplier Invoice No */}
                    <label className="flex flex-col gap-0.5 min-w-0">
                      <span className="text-[10px] font-semibold text-slate-700">
                        Supplier Invoice No
                      </span>
                      <input
                        type="text"
                        value={form.to_supplier_invoice_no || ""}
                        onChange={(e) =>
                          setForm({ ...form, to_supplier_invoice_no: e.target.value })
                        }
                        maxLength={30}
                        placeholder="Enter Supplier Invoice No"
                        className="h-8 w-full min-w-0 px-2 text-xs border border-slate-300 rounded focus:border-blue-500 focus:outline-none bg-white font-medium"
                      />
                    </label>

                    {/* Tax Category */}
                    <label className="flex flex-col gap-0.5 min-w-0">
                      <span className="text-[10px] font-semibold text-slate-700">
                        Tax Category
                      </span>
                      <input
                        type="text"
                        value={form.tx_cat_code || ""}
                        onChange={(e) =>
                          setForm({ ...form, tx_cat_code: e.target.value })
                        }
                        maxLength={5}
                        placeholder="Enter Tax Category"
                        className="h-8 w-full min-w-0 px-2 text-xs border border-slate-300 rounded focus:border-blue-500 focus:outline-none bg-white font-medium"
                      />
                    </label>

                    {/* Salesman */}
                    <label className="flex flex-col gap-0.5 min-w-0">
                      <span className="text-[10px] font-semibold text-slate-700">
                        Salesman
                      </span>

                      <LookupField
                        label=""
                        placeholder="-- Select Salesman --"
                        disabled={form.cancelled === "Y"}
                        value={form.salesman_code ?? ""}
                        displayValue={[form.salesman_code, form.salesman_name].filter(Boolean).join(" - ")}
                        valueField="salesman_code"
                        displayFields={["salesman_code", "salesman_name"]}
                        columns={[
                          { field: "salesman_code", header: "Code" },
                          { field: "salesman_name", header: "Name" },
                        ]}
                        loadOptions={() =>
                          getDynamicFinanceLookup({
                            parameter: "Salesman_Search",
                            code1: user?.company_code || "",
                          })
                        }
                        onChange={(value, row) =>
                          setForm((c) => ({
                            ...c,
                            salesman_code: value,
                            salesman_name: String(row?.salesman_name ?? ""),
                          }))
                        }
                      />
                    </label>

                    {/* Sector */}
                    <label className="flex flex-col gap-0.5 min-w-0">
                      <span className="text-[10px] font-semibold text-slate-700">
                        Sector
                      </span>

                      <LookupField
                        label=""
                        placeholder="-- Select Sector --"
                        disabled={form.cancelled === "Y"}
                        value={form.sector_code ?? ""}
                        displayValue={[form.sector_code, form.sector_name]
                          .filter(Boolean)
                          .join(" - ")}
                        columns={[
                          { field: "sector_code", header: "Code" },
                          { field: "sector_name", header: "Name" },
                        ]}
                        valueField="sector_code"
                        displayFields={["sector_code", "sector_name"]}
                        loadOptions={() =>
                          getDynamicFinanceLookup({
                            parameter: "Sector_Search",
                            code1: user?.company_code || "",
                          })
                        }
                        onChange={(value, row) =>
                          setForm((c) => ({
                            ...c,
                            sector_code: value,
                            sector_name: String(row?.sector_name ?? ""),
                          }))
                        }
                      />
                    </label>
                    {/* Advance Amount */}


                    {/* Balance / Net Banner */}
                    <div className="col-span-2 rounded-md bg-emerald-50 border border-emerald-200 p-2 flex items-center justify-between">
                      <span className="text-[11px] font-bold text-emerald-900 uppercase">Net Freight Balance:</span>
                      <strong className="text-sm font-black font-mono text-emerald-800">
                        {netFreightAmount.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                      </strong>
                    </div>

                    {/* Remarks */}
                    <label className="flex flex-col gap-0.5 min-w-0">
                      <span className="text-[10px] font-semibold text-slate-700">Trip Remarks / Instructions</span>
                      <input
                        type="text"
                        value={form.remarks}
                        onChange={(e) => setForm({ ...form, remarks: e.target.value })}
                        placeholder="e.g. Special fragile cargo, Port customs clearance..."
                        className="h-8 w-full min-w-0 px-2 text-xs border border-slate-300 rounded focus:border-blue-500 focus:outline-none bg-white font-medium"
                      />
                    </label>
                  </div>
                </div>
              </div>
            )}

            {/* =========================================================================
              CONTAINER / CARGO LINES (TP_DOCUMENT_DET)
             ========================================================================= */}
{/* 
                       {activeTab === "cargo" && (
            <div className="border border-slate-300 rounded-lg overflow-hidden bg-white shadow-2xs mt-1">
       
            </div>
          )}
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

                <div className="flex items-center gap-2">
                  <ColumnModeToggle
                    showAllColumns={showAllColumns}
                    onChange={setShowAllColumns}
                  />

                  <button
                    type="button"
                    onClick={addLine}
                    className="flex items-center gap-1.5 px-2.5 py-1 text-xs font-bold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-md transition shadow-2xs"
                  >
                    <Plus size={14} /> Add Cargo Line
                  </button>
                </div>
              </div>

              {/* Line items table */}
              <div className="overflow-x-auto max-h-[300px]">
                <table className="min-w-max w-full text-left text-xs border-separate border-spacing-0">
                  <thead className="bg-slate-50 text-[10px] font-bold text-slate-600 uppercase border-b border-slate-200 sticky top-0 z-10">
                    <tr>
                      <th className="sticky left-0 z-20 bg-slate-50 py-2 px-2 text-center w-8 min-w-8"> #</th>
                      <th className="sticky left-8 z-20 bg-slate-50 py-2 px-2.5 min-w-[140px]">
                        Container / Unit No
                      </th>
                      <th className="py-2 px-2 min-w-[90px]">Size</th>
                      <th className="py-2 px-2 min-w-[110px]">Type</th>
                      <th className="py-2 px-2 min-w-[100px]">Seal No</th>
                      <th className="py-2 px-2 min-w-[130px]">From (Origin)</th>
                      <th className="py-2 px-2 min-w-[130px]">To (Destination)</th>
                      <th className="py-2 px-2 min-w-[140px]">Order / Job No</th>

                      {showAllColumns && (
                        <>
                          <th className="py-2 px-2 min-w-[110px]">Order Date</th>
                          <th className="py-2 px-2 min-w-[120px]">Mark Numbers</th>
                          <th className="py-2 px-2 min-w-[90px]">Total Volume</th>
                          <th className="py-2 px-2 min-w-[90px]">Total Tonnage</th>
                          <th className="py-2 px-2 min-w-[130px]">Vessel Name</th>
                          <th className="py-2 px-2 min-w-[100px]">Voyage No</th>
                          <th className="py-2 px-2 min-w-[90px]">Time In</th>
                          <th className="py-2 px-2 min-w-[90px]">Time Out</th>
                          <th className="py-2 px-2 min-w-[130px]">Delivery Point</th>
                          <th className="py-2 px-2 min-w-[100px]">Control Code</th>
                          <th className="py-2 px-2 min-w-[100px]">Activity Code</th>
                          <th className="py-2 px-2 min-w-[90px]">Quantity</th>
                          <th className="py-2 px-2 min-w-[90px]">UOC</th>
                          <th className="py-2 px-2 min-w-[90px]">MOC1</th>
                          <th className="py-2 px-2 min-w-[90px]">MOC2</th>
                        </>
                      )}

                      <th className="py-2 px-2 min-w-[140px]">Line Remarks</th>
                      <th className="sticky right-0 z-20 bg-slate-50 py-2 px-2 text-center w-10 min-w-10">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {form.items.length === 0 ? (
                      <tr>
                        <td colSpan={showAllColumns ? 25 : 10} className="text-center py-6 text-slate-400">
                          No containers or cargo lines added. Click "+ Add Cargo Line" above.
                        </td>
                      </tr>
                    ) : (
                      form.items.map((row, idx) => (


                        <tr key={idx} className="hover:bg-slate-50/80">
                          {/* # */}
                          <td className="sticky left-0 z-10 bg-white py-1.5 px-2 text-center w-8 min-w-8 text-slate-400 font-mono text-[11px]">
                            {idx + 1}
                          </td>

                          {/* Container No */}
                          <td className="sticky left-8 z-10 bg-white py-1.5 px-2 min-w-[140px]">
                            <input
                              type="text"
                              value={row.container_no || ""}
                              onChange={(e) => updateLine(idx, "container_no", e.target.value)}
                              placeholder="Container No"
                              className="h-7 w-full min-w-0 px-2 text-xs border border-slate-300 rounded focus:border-blue-500 focus:outline-none uppercase font-mono"
                            />
                          </td>

                          {/* Size */}
                          <td className="py-1.5 px-2">
                            <select
                              value={Number(row.container_size) || 40}
                              onChange={(e) => updateLine(idx, "container_size", Number(e.target.value))}
                              className="h-7 w-full min-w-0 px-2 text-xs border border-slate-300 rounded bg-white"
                            >
                              <option value={20}>20 FT</option>
                              <option value={40}>40 FT</option>
                              <option value={45}>45 FT</option>
                            </select>
                          </td>

                          {/* Type */}
                          <td className="py-1.5 px-2">
                            <select
                              value={row.container_type || "STANDARD"}
                              onChange={(e) => updateLine(idx, "container_type", e.target.value)}
                              className="h-7 w-full min-w-0 px-2 text-xs border border-slate-300 rounded bg-white"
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
                              placeholder="Seal No"
                              className="h-7 w-full min-w-0 px-2 text-xs border border-slate-300 rounded"
                            />
                          </td>

                          {/* From */}
                          <td className="py-1.5 px-2">
                            <select
                              value={row.start_point || ""}
                              onChange={(e) => updateLine(idx, "start_point", e.target.value)}
                              className="h-7 w-full min-w-0 px-2 text-xs border border-slate-300 rounded bg-white"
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
                              className="h-7 w-full min-w-0 px-2 text-xs border border-slate-300 rounded bg-white"
                            >
                              <option value="">-- Destination --</option>
                              {locations.map((l) => (
                                <option key={l.POINT_CODE} value={l.POINT_CODE}>
                                  {l.POINT_NAME}
                                </option>
                              ))}
                            </select>
                          </td>

                          {/* Order / Job No */}
                          <td className="py-1.5 px-2">
                            <input
                              type="text"
                              value={row.order_no || ""}
                              onChange={(e) => updateLine(idx, "order_no", e.target.value)}
                              placeholder="Job / Order No"
                              className="h-7 w-full min-w-0 px-2 text-xs border border-slate-300 rounded"
                            />
                          </td>

                          {showAllColumns && (
                            <>
                              {/* Order Date */}
                              <td className="py-1.5 px-2">
                                <input
                                  type="date"
                                  value={row.order_date || ""}
                                  onChange={(e) => updateLine(idx, "order_date", e.target.value)}
                                  className="h-7 w-full min-w-0 px-2 text-xs border border-slate-300 rounded"
                                />
                              </td>

                              {/* Mark Numbers */}
                              <td className="py-1.5 px-2">
                                <input
                                  type="text"
                                  value={row.mark_numbers || ""}
                                  onChange={(e) => updateLine(idx, "mark_numbers", e.target.value)}
                                  className="h-7 w-full min-w-0 px-2 text-xs border border-slate-300 rounded"
                                />
                              </td>

                              {/* Total Volume */}
                              <td className="py-1.5 px-2">
                                <input
                                  type="number"
                                  value={row.total_volume ?? ""}
                                  onChange={(e) => updateLine(idx, "total_volume", e.target.value)}
                                  className="h-7 w-full min-w-0 px-2 text-xs border border-slate-300 rounded"
                                />
                              </td>

                              {/* Total Tonnage */}
                              <td className="py-1.5 px-2">
                                <input
                                  type="number"
                                  value={row.total_tonnage ?? ""}
                                  onChange={(e) => updateLine(idx, "total_tonnage", e.target.value)}
                                  className="h-7 w-full min-w-0 px-2 text-xs border border-slate-300 rounded"
                                />
                              </td>

                              {/* Vessel Name */}
                              <td className="py-1.5 px-2">
                                <input
                                  type="text"
                                  value={row.vessel_name || ""}
                                  onChange={(e) => updateLine(idx, "vessel_name", e.target.value)}
                                  className="h-7 w-full min-w-0 px-2 text-xs border border-slate-300 rounded"
                                />
                              </td>

                              {/* Voyage No */}
                              <td className="py-1.5 px-2">
                                <input
                                  type="text"
                                  value={row.voyage_no || ""}
                                  onChange={(e) => updateLine(idx, "voyage_no", e.target.value)}
                                  className="h-7 w-full min-w-0 px-2 text-xs border border-slate-300 rounded"
                                />
                              </td>

                              {/* Time In */}
                              <td className="py-1.5 px-2">
                                <input
                                  type="time"
                                  value={row.time_in || ""}
                                  onChange={(e) => updateLine(idx, "time_in", e.target.value)}
                                  className="h-7 w-full min-w-0 px-2 text-xs border border-slate-300 rounded"
                                />
                              </td>

                              {/* Time Out */}
                              <td className="py-1.5 px-2">
                                <input
                                  type="time"
                                  value={row.time_out || ""}
                                  onChange={(e) => updateLine(idx, "time_out", e.target.value)}
                                  className="h-7 w-full min-w-0 px-2 text-xs border border-slate-300 rounded"
                                />
                              </td>

                              {/* Delivery Point */}
                              <td className="py-1.5 px-2">
                                <input
                                  type="text"
                                  value={row.delivery_point || ""}
                                  onChange={(e) => updateLine(idx, "delivery_point", e.target.value)}
                                  className="h-7 w-full min-w-0 px-2 text-xs border border-slate-300 rounded"
                                />
                              </td>

                              {/* Control Code */}
                              <td className="py-1.5 px-2">
                                <input
                                  type="text"
                                  value={row.control_code || ""}
                                  onChange={(e) => updateLine(idx, "control_code", e.target.value)}
                                  className="h-7 w-full min-w-0 px-2 text-xs border border-slate-300 rounded"
                                />
                              </td>

                              {/* Activity Code */}
                              <td className="py-1.5 px-2">
                                <input
                                  type="text"
                                  value={row.act_code || ""}
                                  onChange={(e) => updateLine(idx, "act_code", e.target.value)}
                                  className="h-7 w-full min-w-0 px-2 text-xs border border-slate-300 rounded"
                                />
                              </td>

                              {/* Quantity */}
                              <td className="py-1.5 px-2">
                                <input
                                  type="number"
                                  value={row.quantity ?? ""}
                                  onChange={(e) => updateLine(idx, "quantity", e.target.value)}
                                  className="h-7 w-full min-w-0 px-2 text-xs border border-slate-300 rounded"
                                />
                              </td>

                              {/* UOC */}

                              <td className="py-1.5 px-2">
                                <LookupField
                                  label=""
                                  value={row.uoc ?? ""}
                                  valueField="charge_code"
                                  displayFields={["charge_code", "description"]}
                                  columns={[
                                    { field: "charge_code", header: "Charge Code" },
                                    { field: "description", header: "Description" },
                                  ]}
                                  loadOptions={async () => {
                                    const res = await getWmsMaster("uoc", {
                                      page: 1,
                                      limit: 100000,
                                    });
                                    return res.tableData;
                                  }}
                                  onChange={(value) => updateLine(idx, "uoc", value)}
                                  compact
                                />
                              </td>


                              {/* MOC1 */}
                              <td className="py-1.5 px-2">
                                <LookupField
                                  label=""
                                  value={row.moc1 ?? ""}
                                  valueField="moc_code"
                                  displayFields={["moc_code", "moc_name"]}
                                  columns={[
                                    { field: "moc_code", header: "MOC Code" },
                                    { field: "moc_name", header: "MOC Name" },
                                  ]}
                                  loadOptions={async () => {
                                    const res = await getWmsMaster("moc", {
                                      page: 1,
                                      limit: 100000,
                                    });
                                    return res.tableData;
                                  }}
                                  onChange={(value) => updateLine(idx, "moc1", value)}
                                  compact
                                />
                              </td>

                              {/* MOC2 */}
                              {/* MOC2 */}
                              <td className="py-1.5 px-2">
                                <LookupField
                                  label=""
                                  value={row.moc2 ?? ""}
                                  valueField="charge_code"
                                  displayFields={["charge_code", "description"]}
                                  columns={[
                                    { field: "charge_code", header: "Charge Code" },
                                    { field: "description", header: "Description" },
                                  ]}
                                  loadOptions={async () => {
                                    const res = await getWmsMaster("moc2", {
                                      page: 1,
                                      limit: 100000,
                                    });
                                    return res.tableData;
                                  }}
                                  onChange={(value) => updateLine(idx, "moc2", value)}
                                  compact
                                />
                              </td>
                            </>
                          )}

                          {/* Line Remarks */}
                          <td className="py-1.5 px-2">
                            <input
                              type="text"
                              value={row.remarks || ""}
                              onChange={(e) => updateLine(idx, "remarks", e.target.value)}
                              placeholder="Line remarks"
                              className="h-7 w-full min-w-0 px-2 text-xs border border-slate-300 rounded"
                            />
                          </td>

                          {/* Action */}
                          <td className="sticky right-0 z-30 bg-white py-1.5 px-2 text-center w-10 min-w-10">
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
            
            {/*</div> */}



            <div className={activeTab === "activity" ? "" : "hidden"}>
  <TripActivityPage
    key={form.doc_no}
    docNo={form.doc_no}
    docType={form.doc_type}
    vehicleNo={form.vehicle_code}
    readOnly={isReadOnly}
    transporters={transporters}
    locations={locations}
  />
</div>

          </fieldset>
                </>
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
                  {/* <strong>{Number(confirmModal.START_METER_READING || 0).toLocaleString()} KM</strong> */}
                  <strong>
                    {Number(
                      confirmModal.START_METER_READING ?? (confirmModal as any).start_meter_reading ?? 0,
                    ).toLocaleString()}{" "}
                    KM
                  </strong>
                </span>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Completion Date *</label>
                <FreightDatePicker
                  value={confirmData.confirm_date}
                  onChange={(val) => setConfirmData({ ...confirmData, confirm_date: val })}
                  className="w-full text-xs"
                  required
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
