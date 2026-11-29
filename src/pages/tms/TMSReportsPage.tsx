import React, { useEffect, useMemo, useState } from "react";
import {
  FileSpreadsheet,
  Download,
  Printer,
  Filter,
  CalendarDays,
  RefreshCw,
  Search,
  Truck,
  UserCheck,
  Route,
  Fuel,
  BarChart3,
  Layers,
  ArrowRight,
} from "lucide-react";
import type { ColumnDef } from "@tanstack/react-table";
import { tmsApi } from "../../api/tms";
import { DataTable } from "../../components/ui/DataTable";
import { Button } from "../../components/ui/Button";
import { BiscDatePicker } from "../../components/ui/BiscDatePicker";
import { exportToCsv } from "../../components/ui/ExportCSVButton";
import { ReportFilterHeader } from "../../components/reports/ReportFilterHeader";
import { NewReportDialog } from "../../components/new_report_format/NewReportDialog";
import { useAuth } from "../../state/AuthContext";

interface ReportTab {
  id: string;
  name: string;
  subtitle: string;
  primaryKey: string;
}

const reportTabs: ReportTab[] = [
  {
    id: "trip-register",
    name: "Trip Sheet Register",
    subtitle: "Complete trip sheet log with vehicle, driver, route points, meter readings and freight amounts.",
    primaryKey: "DOC_NO",
  },
  {
    id: "daily-activity",
    name: "Daily Trip Activity",
    subtitle: "Daily operational summary of dispatch trips, total kilometers, revenue and driver cash advances.",
    primaryKey: "TRIP_DATE",
  },
  {
    id: "driver-efficiency",
    name: "Driver Efficiency Report",
    subtitle: "Trip volume, completed dispatches, total mileage and revenue generated per driver.",
    primaryKey: "EMP_ID",
  },
  {
    id: "vehicle-efficiency",
    name: "Vehicle Efficiency Report",
    subtitle: "Fleet asset mileage, trip loads, fuel consumption and operational expenditure per vehicle.",
    primaryKey: "VEHICLE_CODE",
  },
  {
    id: "fuel-analysis",
    name: "Fuel Consumption Analysis",
    subtitle: "Fuel card fillings, fuel volume, unit rates, petrol pump stations and cost reconciliation.",
    primaryKey: "DOC_NO",
  },
];

export const TMSReportsPage: React.FC = () => {
  const { user } = useAuth();
  const companyCode = user?.company_code || "BTSCMPRD";
  const [activeTab, setActiveTab] = useState("trip-register");
  const [rawRows, setRawRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [fromDate, setFromDate] = useState<string>("");
  const [toDate, setToDate] = useState<string>("");
  const [vehicleFilter, setVehicleFilter] = useState<string>("");
  const [driverFilter, setDriverFilter] = useState<string>("");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");

  // Print Dialog
  const [previewOpen, setPreviewOpen] = useState(false);
  const [reportHtml, setReportHtml] = useState<string | null>(null);

  const fetchReport = async (tabId: string) => {
    try {
      setLoading(true);
      const res = await tmsApi.getReport(tabId);
      if (res?.success) {
        setRawRows(res.data || []);
      } else {
        setRawRows([]);
      }
    } catch (e) {
      console.error("Failed to load TMS report", e);
      setRawRows([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReport(activeTab);
  }, [activeTab]);

  const handleResetFilters = () => {
    setFromDate("");
    setToDate("");
    setVehicleFilter("");
    setDriverFilter("");
    setStatusFilter("ALL");
  };

  // Filtered rows in-memory based on date and selections
  const filteredRows = useMemo(() => {
    return rawRows.filter((row) => {
      // Date filter
      const rowDateStr = row.DOC_DATE || row.START_DATE || row.TRIP_DATE;
      if (rowDateStr) {
        const rowDate = new Date(rowDateStr).toISOString().substring(0, 10);
        if (fromDate && rowDate < fromDate) return false;
        if (toDate && rowDate > toDate) return false;
      }
      // Vehicle filter
      if (vehicleFilter) {
        const v = String(row.VEHICLE_CODE || row.VEHICLE_NO || "").toLowerCase();
        if (!v.includes(vehicleFilter.toLowerCase())) return false;
      }
      // Driver filter
      if (driverFilter) {
        const d = String(row.EMP_ID || row.DRIVER_NAME || "").toLowerCase();
        if (!d.includes(driverFilter.toLowerCase())) return false;
      }
      // Status filter
      if (statusFilter && statusFilter !== "ALL") {
        const st = String(row.STATUS || "").toUpperCase();
        if (st !== statusFilter) return false;
      }
      return true;
    });
  }, [rawRows, fromDate, toDate, vehicleFilter, driverFilter, statusFilter]);

  // Column definitions per tab
  const columns = useMemo<ColumnDef<any>[]>(() => {
    if (activeTab === "trip-register") {
      return [
        {
          accessorKey: "DOC_NO",
          header: "Trip #",
          cell: ({ getValue }) => <span className="font-bold text-[#00378C]">TT-{String(getValue() ?? "")}</span>,
        },
        {
          accessorKey: "DOC_DATE",
          header: "Doc Date",
          cell: ({ getValue }) => {
            const v = getValue();
            return v ? new Date(String(v)).toLocaleDateString() : "-";
          },
        },
        {
          accessorKey: "VEHICLE_CODE",
          header: "Vehicle",
          cell: ({ getValue }) => <span className="font-semibold text-slate-800">{String(getValue() ?? "-")}</span>,
        },
        {
          accessorKey: "EMP_ID",
          header: "Driver",
          cell: ({ getValue }) => <span className="text-slate-600">{String(getValue() ?? "-")}</span>,
        },
        {
          accessorKey: "START_POINT",
          header: "Origin",
          cell: ({ getValue }) => <span>{String(getValue() ?? "-")}</span>,
        },
        {
          accessorKey: "END_POINT",
          header: "Destination",
          cell: ({ getValue }) => <span className="font-medium text-[#00378C]">{String(getValue() ?? "-")}</span>,
        },
        {
          accessorKey: "START_DATE",
          header: "Start Date",
          cell: ({ getValue }) => {
            const v = getValue();
            return v ? new Date(String(v)).toLocaleDateString() : "-";
          },
        },
        {
          accessorKey: "START_METER_READING",
          header: "Start Meter",
          cell: ({ getValue }) => <span className="text-right font-mono block">{Number(getValue() || 0).toLocaleString()}</span>,
        },
        {
          accessorKey: "END_METER_READING",
          header: "End Meter",
          cell: ({ getValue }) => <span className="text-right font-mono block">{Number(getValue() || 0).toLocaleString()}</span>,
        },
        {
          accessorKey: "TOTAL_KM",
          header: "Total KM",
          cell: ({ getValue }) => <span className="text-right font-bold font-mono text-[#00378C] block">{Number(getValue() || 0).toLocaleString()} KM</span>,
        },
        {
          accessorKey: "FREIGHT_AMOUNT",
          header: "Freight Amount",
          cell: ({ getValue }) => <span className="text-right font-semibold font-mono block">{Number(getValue() || 0).toLocaleString()} OMR</span>,
        },
        {
          accessorKey: "STATUS",
          header: "Status",
          cell: ({ getValue }) => {
            const val = String(getValue() || "").toUpperCase();
            const isCompleted = val.includes("COMPLET");
            return (
              <span
                className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] font-bold ${
                  isCompleted
                    ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                    : "bg-amber-50 text-amber-700 border border-amber-200"
                }`}
              >
                {val || "ACTIVE"}
              </span>
            );
          },
        },
      ];
    }

    if (activeTab === "daily-activity") {
      return [
        {
          accessorKey: "TRIP_DATE",
          header: "Activity Date",
          cell: ({ getValue }) => {
            const v = getValue();
            return <span className="font-semibold text-slate-800">{v ? new Date(String(v)).toLocaleDateString() : "-"}</span>;
          },
        },
        {
          accessorKey: "TOTAL_TRIPS",
          header: "Total Dispatches",
          cell: ({ getValue }) => <span className="text-right font-bold block">{Number(getValue() || 0)}</span>,
        },
        {
          accessorKey: "ACTIVE_TRIPS",
          header: "Active Trips",
          cell: ({ getValue }) => <span className="text-right text-amber-600 font-semibold block">{Number(getValue() || 0)}</span>,
        },
        {
          accessorKey: "COMPLETED_TRIPS",
          header: "Completed Trips",
          cell: ({ getValue }) => <span className="text-right text-emerald-600 font-semibold block">{Number(getValue() || 0)}</span>,
        },
        {
          accessorKey: "TOTAL_KM",
          header: "Fleet Distance",
          cell: ({ getValue }) => <span className="text-right font-bold font-mono text-[#00378C] block">{Number(getValue() || 0).toLocaleString()} KM</span>,
        },
        {
          accessorKey: "TOTAL_REVENUE",
          header: "Total Revenue",
          cell: ({ getValue }) => <span className="text-right font-bold font-mono block">{Number(getValue() || 0).toLocaleString()} OMR</span>,
        },
        {
          accessorKey: "TOTAL_ADVANCE",
          header: "Driver Advances",
          cell: ({ getValue }) => <span className="text-right font-semibold font-mono text-slate-600 block">{Number(getValue() || 0).toLocaleString()} OMR</span>,
        },
      ];
    }

    if (activeTab === "driver-efficiency") {
      return [
        {
          accessorKey: "EMP_ID",
          header: "Driver ID",
          cell: ({ getValue }) => <span className="font-bold text-[#00378C]">{String(getValue() ?? "")}</span>,
        },
        {
          accessorKey: "DRIVER_NAME",
          header: "Driver Name",
          cell: ({ getValue }) => <span className="font-semibold text-slate-800">{String(getValue() ?? "-")}</span>,
        },
        {
          accessorKey: "TOTAL_TRIPS",
          header: "Assigned Trips",
          cell: ({ getValue }) => <span className="text-right font-semibold block">{Number(getValue() || 0)}</span>,
        },
        {
          accessorKey: "COMPLETED_TRIPS",
          header: "Completed Trips",
          cell: ({ getValue }) => <span className="text-right text-emerald-600 font-bold block">{Number(getValue() || 0)}</span>,
        },
        {
          accessorKey: "TOTAL_KM",
          header: "Total Mileage",
          cell: ({ getValue }) => <span className="text-right font-bold font-mono text-[#00378C] block">{Number(getValue() || 0).toLocaleString()} KM</span>,
        },
        {
          accessorKey: "TOTAL_FREIGHT",
          header: "Billed Freight",
          cell: ({ getValue }) => <span className="text-right font-bold font-mono block">{Number(getValue() || 0).toLocaleString()} OMR</span>,
        },
        {
          accessorKey: "TOTAL_ADVANCES",
          header: "Cash Advances",
          cell: ({ getValue }) => <span className="text-right font-mono text-slate-600 block">{Number(getValue() || 0).toLocaleString()} OMR</span>,
        },
      ];
    }

    if (activeTab === "vehicle-efficiency") {
      return [
        {
          accessorKey: "VEHICLE_CODE",
          header: "Vehicle No",
          cell: ({ getValue }) => <span className="font-bold text-[#00378C]">{String(getValue() ?? "")}</span>,
        },
        {
          accessorKey: "REG_NO",
          header: "Plate / Mulkia",
          cell: ({ getValue }) => <span className="font-semibold text-slate-800">{String(getValue() ?? "-")}</span>,
        },
        {
          accessorKey: "VEHICLE_TYPE",
          header: "Vehicle Type",
          cell: ({ getValue }) => <span>{String(getValue() ?? "-")}</span>,
        },
        {
          accessorKey: "TOTAL_TRIPS",
          header: "Trips Done",
          cell: ({ getValue }) => <span className="text-right font-semibold block">{Number(getValue() || 0)}</span>,
        },
        {
          accessorKey: "TOTAL_KM",
          header: "Mileage (KM)",
          cell: ({ getValue }) => <span className="text-right font-bold font-mono text-[#00378C] block">{Number(getValue() || 0).toLocaleString()} KM</span>,
        },
        {
          accessorKey: "TOTAL_FUEL_QTY",
          header: "Fuel Consumed (L)",
          cell: ({ getValue }) => <span className="text-right font-mono block">{Number(getValue() || 0).toLocaleString()} L</span>,
        },
        {
          accessorKey: "TOTAL_FUEL_COST",
          header: "Fuel Cost",
          cell: ({ getValue }) => <span className="text-right font-bold font-mono text-rose-700 block">{Number(getValue() || 0).toLocaleString()} OMR</span>,
        },
      ];
    }

    // fuel-analysis
    return [
      {
        accessorKey: "DOC_NO",
        header: "Voucher #",
        cell: ({ getValue }) => <span className="font-bold text-[#00378C]">FF-{String(getValue() ?? "")}</span>,
      },
      {
        accessorKey: "DOC_DATE",
        header: "Date",
        cell: ({ getValue }) => {
          const v = getValue();
          return v ? new Date(String(v)).toLocaleDateString() : "-";
        },
      },
      {
        accessorKey: "VEHICLE_CODE",
        header: "Vehicle",
        cell: ({ getValue }) => <span className="font-semibold text-slate-800">{String(getValue() ?? "-")}</span>,
      },
      {
        accessorKey: "DRIVER_NAME",
        header: "Driver",
        cell: ({ getValue }) => <span className="text-slate-600">{String(getValue() ?? "-")}</span>,
      },
      {
        accessorKey: "FUEL_TYPE",
        header: "Fuel Type",
        cell: ({ getValue }) => <span className="font-semibold">{String(getValue() ?? "DIESEL")}</span>,
      },
      {
        accessorKey: "FUEL_QTY",
        header: "Qty (L/Gal)",
        cell: ({ getValue }) => <span className="text-right font-mono font-bold block">{Number(getValue() || 0).toLocaleString()}</span>,
      },
      {
        accessorKey: "RATE",
        header: "Unit Rate",
        cell: ({ getValue }) => <span className="text-right font-mono block">{Number(getValue() || 0).toFixed(3)}</span>,
      },
      {
        accessorKey: "TOTAL_AMOUNT",
        header: "Total Cost",
        cell: ({ getValue }) => <span className="text-right font-bold font-mono text-rose-700 block">{Number(getValue() || 0).toLocaleString()} OMR</span>,
      },
      {
        accessorKey: "STATION_NAME",
        header: "Filling Station",
        cell: ({ getValue }) => <span className="text-slate-600">{String(getValue() ?? "-")}</span>,
      },
    ];
  }, [activeTab]);

  // CSV Export
  const handleExportCSV = () => {
    if (!filteredRows.length) return;
    const currentTab = reportTabs.find((t) => t.id === activeTab);
    const filename = `TMS_${activeTab}_${new Date().toISOString().substring(0, 10)}.csv`;
    exportToCsv(filteredRows, columns, filename);
  };

  // Build PowerBuilder styled HTML Report for print / preview
  const handleGeneratePrintReport = () => {
    const curTab = reportTabs.find((t) => t.id === activeTab);
    const title = curTab?.name || "Transport Operations Report";
    const runDate = new Date().toLocaleString();

    let tableHeadersHtml = "";
    let tableRowsHtml = "";

    // Generate table headers
    tableHeadersHtml = columns
      .map((col: any) => {
        const headerText = typeof col.header === "string" ? col.header : col.accessorKey;
        const isRight = /km|meter|amount|cost|revenue|qty|price|rate|trips/i.test(headerText);
        return `<th style="padding: 6px 8px; border: 1px solid #cbd5e1; background: #f1f5f9; font-size: 10px; font-weight: 700; color: #1e293b; text-align: ${
          isRight ? "right" : "left"
        }; text-transform: uppercase;">${headerText}</th>`;
      })
      .join("");

    // Generate table body
    tableRowsHtml = filteredRows
      .map((row: any) => {
        const cells = columns
          .map((col: any) => {
            const key = col.accessorKey;
            const headerText = typeof col.header === "string" ? col.header : key;
            const isRight = /km|meter|amount|cost|revenue|qty|price|rate|trips/i.test(headerText);
            let val = row[key];
            if (val === undefined || val === null) val = "-";
            else if (typeof val === "number") val = val.toLocaleString();
            else if (String(key).includes("DATE") && val !== "-") {
              val = new Date(String(val)).toLocaleDateString();
            }
            return `<td style="padding: 5px 8px; border: 1px solid #e2e8f0; font-size: 10.5px; color: #334155; text-align: ${
              isRight ? "right" : "left"
            }; font-family: ${isRight ? "monospace" : "inherit"};">${val}</td>`;
          })
          .join("");
        return `<tr>${cells}</tr>`;
      })
      .join("");

    const grandTotalRow = `
      <tr style="background: #f8fafc; font-weight: bold; border-top: 2px solid #00378C;">
        <td colspan="${columns.length}" style="padding: 8px; text-align: right; font-size: 11px; color: #00378C;">
          Total Records: <strong>${filteredRows.length}</strong>
        </td>
      </tr>
    `;

    const html = `
      <!DOCTYPE html>
      <html>
        <head>
          <title>${title}</title>
          <style>
            @page { size: landscape; margin: 12mm; }
            body { font-family: 'Inter', system-ui, sans-serif; color: #0f172a; margin: 0; padding: 20px; }
            .report-header { border-bottom: 2px solid #00378C; padding-bottom: 12px; margin-bottom: 16px; display: flex; justify-content: space-between; align-items: flex-end; }
            .report-title h1 { margin: 0; font-size: 18px; color: #00378C; font-weight: 800; letter-spacing: -0.01em; }
            .report-title p { margin: 3px 0 0; font-size: 11px; color: #64748b; }
            .report-meta { text-align: right; font-size: 10px; color: #64748b; }
            .filter-strip { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 6px; padding: 8px 12px; margin-bottom: 14px; font-size: 10px; color: #334155; display: flex; gap: 16px; }
            table { width: 100%; border-collapse: collapse; font-size: 10.5px; }
            .footer-note { margin-top: 16px; font-size: 9px; color: #94a3b8; text-align: center; border-top: 1px solid #e2e8f0; padding-top: 8px; }
          </style>
        </head>
        <body>
          <div class="report-header">
            <div class="report-title">
              <h1>${companyCode} — ${title}</h1>
              <p>${curTab?.subtitle || "Transport Operations Audit"}</p>
            </div>
            <div class="report-meta">
              <div>Printed: <strong>${runDate}</strong></div>
              <div>User: <strong>${user?.username || "ADMIN"}</strong></div>
            </div>
          </div>

          <div class="filter-strip">
            <div><strong>Period:</strong> ${fromDate || "All"} &rarr; ${toDate || "All"}</div>
            <div><strong>Vehicle:</strong> ${vehicleFilter || "All"}</div>
            <div><strong>Driver:</strong> ${driverFilter || "All"}</div>
            <div><strong>Status:</strong> ${statusFilter}</div>
          </div>

          <table>
            <thead>
              <tr>${tableHeadersHtml}</tr>
            </thead>
            <tbody>
              ${tableRowsHtml}
              ${grandTotalRow}
            </tbody>
          </table>

          <div class="footer-note">
            PowerBuilder TMS Report Engine &bull; Bayanat Technology ERP &bull; Page 1 of 1
          </div>
        </body>
      </html>
    `;

    setReportHtml(html);
    setPreviewOpen(true);
  };

  const currentTabInfo = reportTabs.find((t) => t.id === activeTab);

  return (
    <div className="freight-ui-standard finance-list-page tms-list-page tms-page p-4 max-w-7xl mx-auto space-y-4">
      {/* ── Top Header ── */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-blue-50 text-[#00378C] flex items-center justify-center">
            <FileSpreadsheet size={22} />
          </div>
          <div>
            <h1 className="text-lg font-bold text-slate-900 leading-tight">Transport Reports &amp; Intelligence</h1>
            <p className="text-xs text-slate-500 mt-0.5">PowerBuilder trip registers, driver efficiency, fleet audit and fuel analysis.</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => fetchReport(activeTab)}
            disabled={loading}
            className="h-8 text-xs font-semibold px-3"
          >
            <RefreshCw size={13} className={loading ? "animate-spin mr-1" : "mr-1"} /> Refresh
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={handleExportCSV}
            disabled={!filteredRows.length}
            className="h-8 text-xs font-semibold px-3 text-emerald-700 hover:bg-emerald-50 border-emerald-300"
          >
            <Download size={13} className="mr-1 text-emerald-600" /> Export CSV
          </Button>
          <Button
            type="button"
            onClick={handleGeneratePrintReport}
            disabled={!filteredRows.length}
            className="h-8 text-xs font-semibold px-4 bg-[#00378C] hover:bg-[#002d72] text-white"
          >
            <Printer size={13} className="mr-1" /> Print Report
          </Button>
        </div>
      </div>

      {/* ── Report Type Switcher Tabs ── */}
      <div className="flex overflow-x-auto gap-1.5 border-b border-slate-200 pb-2">
        {reportTabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`px-3.5 py-1.5 text-xs font-bold rounded-lg whitespace-nowrap transition cursor-pointer ${
              activeTab === tab.id
                ? "bg-[#00378C] text-white shadow-xs"
                : "bg-white text-slate-600 hover:bg-slate-100 border border-slate-200"
            }`}
          >
            {tab.name}
          </button>
        ))}
      </div>

      {/* ── Filter Bar (ReportFilterHeader Standard) ── */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-3.5 space-y-3">
        <ReportFilterHeader onClear={handleResetFilters} label={`${currentTabInfo?.name} Filters`} />

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-3 pt-1">
          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">
              From Date
            </label>
            <BiscDatePicker
              value={fromDate}
              onChange={(val) => setFromDate(val || "")}
              placeholder="From Date"
              className="h-8 text-xs w-full"
            />
          </div>

          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">
              To Date
            </label>
            <BiscDatePicker
              value={toDate}
              onChange={(val) => setToDate(val || "")}
              placeholder="To Date"
              className="h-8 text-xs w-full"
            />
          </div>

          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">
              Vehicle Filter
            </label>
            <input
              type="text"
              value={vehicleFilter}
              onChange={(e) => setVehicleFilter(e.target.value)}
              placeholder="Filter by vehicle..."
              className="h-8 w-full border border-slate-300 rounded-md px-2 text-xs focus:outline-none focus:border-[#00378C]"
            />
          </div>

          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">
              Driver Filter
            </label>
            <input
              type="text"
              value={driverFilter}
              onChange={(e) => setDriverFilter(e.target.value)}
              placeholder="Filter by driver..."
              className="h-8 w-full border border-slate-300 rounded-md px-2 text-xs focus:outline-none focus:border-[#00378C]"
            />
          </div>

          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">
              Trip Status
            </label>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="h-8 w-full border border-slate-300 rounded-md px-2 text-xs focus:outline-none focus:border-[#00378C] bg-white"
            >
              <option value="ALL">All Statuses</option>
              <option value="ACTIVE">Active Trips</option>
              <option value="COMPLETED">Completed</option>
              <option value="CANCELLED">Cancelled</option>
            </select>
          </div>
        </div>
      </div>

      {/* ── Report Results Table (Unified Standard DataTable) ── */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-3 bg-slate-50/80 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h2 className="text-xs font-bold text-slate-800 uppercase tracking-wider">{currentTabInfo?.name}</h2>
            <p className="text-[11px] text-slate-500">{currentTabInfo?.subtitle}</p>
          </div>
          <span className="text-xs bg-[#eff6ff] text-[#00378C] font-bold px-2.5 py-0.5 rounded-full border border-[#bfdbfe]">
            {filteredRows.length} records
          </span>
        </div>

        <div className="p-2">
          <DataTable
            data={filteredRows}
            columns={columns}
            loading={loading}
            enableColumnFilters={true}
            pageSize={50}
          />
        </div>
      </div>

      {/* ── Print / Preview Dialog ── */}
      <NewReportDialog
        open={previewOpen}
        onClose={() => setPreviewOpen(false)}
        title={currentTabInfo?.name || "Transport Report"}
        htmlContent={reportHtml}
        onExportExcel={handleExportCSV}
      />
    </div>
  );
};
