import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Truck,
  UserCheck,
  Route,
  Fuel,
  Wrench,
  AlertTriangle,
  Clock,
  CheckCircle2,
  PlusCircle,
  ArrowRight,
  RefreshCw,
  ClipboardList,
  Layers,
  MapPin,
  TrendingUp,
  BarChart3,
  Calendar,
} from "lucide-react";
import { tmsApi } from "../../api/tms";

export const TMSDashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const [stats, setStats] = useState<any>({
    totalVehicles: 0,
    totalDrivers: 0,
    totalTrips: 0,
    completedTrips: 0,
    activeTrips: 0,
    totalFuelCost: 0,
    totalFuelQty: 0,
    recentActiveTrips: [],
  });
  const [loading, setLoading] = useState(true);

  const fetchStats = async () => {
    try {
      setLoading(true);
      const res = await tmsApi.getDashboardStats();
      if (res?.success) {
        setStats(res.data);
      }
    } catch (e) {
      console.error("Failed to load TMS stats", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStats();
  }, []);

  return (
    <div className="finance-dashboard">
      {/* ── Top Header matching BISC Finance Executive Dashboard ── */}
      <header className="finance-dashboard-header">
        <div>
          <h1>
            <Route size={24} className="text-[#00378C]" />
            Transport Management System (TMS)
          </h1>
          <p>Complete fleet tracking, trip operations, fuel monitoring, and vehicle maintenance.</p>
        </div>
        <div className="finance-dashboard-filters">
          <button
            type="button"
            onClick={fetchStats}
            disabled={loading}
            style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: "0 14px", width: "auto" }}
            title="Refresh Dashboard"
          >
            <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
            <span>Refresh</span>
          </button>
        </div>
      </header>

      {/* ── Hero Metric Cards (Executive Dashboard Standard) ── */}
      <section className="finance-dashboard-hero-kpis">
        <article className="finance-dashboard-hero-card tone-indigo">
          <div className="finance-dashboard-hero-top">
            <span>Fleet Vehicles</span>
            <div className="finance-dashboard-hero-icon">
              <Truck size={16} />
            </div>
          </div>
          <div className="finance-dashboard-hero-value">
            {stats.totalVehicles || 0}
          </div>
          <div className="finance-dashboard-hero-foot">
            <b className="is-up">
              <CheckCircle2 size={11} className="mr-0.5 inline" /> Registered in fleet
            </b>
          </div>
        </article>

        <article className="finance-dashboard-hero-card tone-emerald">
          <div className="finance-dashboard-hero-top">
            <span>Active Drivers</span>
            <div className="finance-dashboard-hero-icon">
              <UserCheck size={16} />
            </div>
          </div>
          <div className="finance-dashboard-hero-value">
            {stats.totalDrivers || 0}
          </div>
          <div className="finance-dashboard-hero-foot">
            <b className="is-up">
              <CheckCircle2 size={11} className="mr-0.5 inline" /> Certified &amp; ready
            </b>
          </div>
        </article>

        <article className="finance-dashboard-hero-card tone-amber">
          <div className="finance-dashboard-hero-top">
            <span>Active Trips</span>
            <div className="finance-dashboard-hero-icon">
              <Clock size={16} />
            </div>
          </div>
          <div className="finance-dashboard-hero-value">
            {stats.activeTrips || 0}
          </div>
          <div className="finance-dashboard-hero-foot">
            <span>{stats.completedTrips || 0} trips completed</span>
          </div>
        </article>

        <article className="finance-dashboard-hero-card tone-rose">
          <div className="finance-dashboard-hero-top">
            <span>Fuel Consumption</span>
            <div className="finance-dashboard-hero-icon">
              <Fuel size={16} />
            </div>
          </div>
          <div className="finance-dashboard-hero-value">
            {Number(stats.totalFuelQty || 0).toLocaleString()}{" "}
            <span style={{ fontSize: 13, fontWeight: 500, color: "#64748b" }}>Gal/L</span>
          </div>
          <div className="finance-dashboard-hero-foot">
            <span>Cost: {Number(stats.totalFuelCost || 0).toLocaleString()} OMR</span>
          </div>
        </article>
      </section>

      {/* ── Operations KPI Row ── */}
      <section className="finance-dashboard-section">
        <div className="finance-dashboard-section-title">
          <span />
          <h2>Transport Operations Overview</h2>
          <span />
        </div>
        <div className="finance-dashboard-kpis finance-dashboard-kpis-summary">
          <article
            className="finance-dashboard-kpi tone-blue cursor-pointer"
            onClick={() => navigate("/workspace/tms/tms/operations/trip-tickets")}
            title="Open Trip Tickets"
          >
            <div className="finance-dashboard-kpi-top">
              <span>Trip Tickets</span>
              <i>
                <Route size={14} />
              </i>
            </div>
            <strong>{stats.totalTrips || stats.activeTrips} Total</strong>
            <div className="finance-dashboard-kpi-foot">
              <span className="finance-dashboard-kpi-badge">{stats.activeTrips} active</span>
              <span className="text-[#00378C] font-bold flex items-center gap-1">
                Dispatch <ArrowRight size={12} />
              </span>
            </div>
          </article>

          <article
            className="finance-dashboard-kpi tone-violet cursor-pointer"
            onClick={() => navigate("/workspace/tms/tms/operations/requests")}
            title="Open Transport Requests"
          >
            <div className="finance-dashboard-kpi-top">
              <span>Transport Requests</span>
              <i>
                <ClipboardList size={14} />
              </i>
            </div>
            <strong>Bookings</strong>
            <div className="finance-dashboard-kpi-foot">
              <span className="finance-dashboard-kpi-badge">Customer requests</span>
              <span className="text-[#7c3aed] font-bold flex items-center gap-1">
                Bookings <ArrowRight size={12} />
              </span>
            </div>
          </article>

          <article
            className="finance-dashboard-kpi tone-teal cursor-pointer"
            onClick={() => navigate("/workspace/tms/tms/operations/fuel-filling")}
            title="Open Fuel Filling"
          >
            <div className="finance-dashboard-kpi-top">
              <span>Fuel Filling</span>
              <i>
                <Fuel size={14} />
              </i>
            </div>
            <strong>{Number(stats.totalFuelQty || 0).toLocaleString()} L</strong>
            <div className="finance-dashboard-kpi-foot">
              <span className="finance-dashboard-kpi-badge">Fuel cards &amp; logs</span>
              <span className="text-[#0d9488] font-bold flex items-center gap-1">
                Fuel Logs <ArrowRight size={12} />
              </span>
            </div>
          </article>

          <article
            className="finance-dashboard-kpi tone-amber cursor-pointer"
            onClick={() => navigate("/workspace/tms/tms/operations/maintenance")}
            title="Open Maintenance"
          >
            <div className="finance-dashboard-kpi-top">
              <span>Workshop &amp; Service</span>
              <i>
                <Wrench size={14} />
              </i>
            </div>
            <strong>Maintenance</strong>
            <div className="finance-dashboard-kpi-foot">
              <span className="finance-dashboard-kpi-badge">Work orders &amp; parts</span>
              <span className="text-[#d97706] font-bold flex items-center gap-1">
                Service <ArrowRight size={12} />
              </span>
            </div>
          </article>

          <article
            className="finance-dashboard-kpi tone-red cursor-pointer"
            onClick={() => navigate("/workspace/tms/tms/operations/accidents-fines")}
            title="Open Accidents & Fines"
          >
            <div className="finance-dashboard-kpi-top">
              <span>Accidents &amp; Fines</span>
              <i>
                <AlertTriangle size={14} />
              </i>
            </div>
            <strong>Compliance</strong>
            <div className="finance-dashboard-kpi-foot">
              <span className="finance-dashboard-kpi-badge">Traffic &amp; claims</span>
              <span className="text-[#dc2626] font-bold flex items-center gap-1">
                Incidents <ArrowRight size={12} />
              </span>
            </div>
          </article>
        </div>
      </section>

      {/* ── Main Activity Layout: In-Progress Trips & Operational Hub ── */}
      <div className="finance-dashboard-panel-grid" style={{ gridTemplateColumns: "1.7fr 1fr", marginTop: 18 }}>
        {/* Left: In-Progress Trips Table */}
        <article className="finance-dashboard-card">
          <div className="finance-dashboard-card-head">
            <h3>
              <Clock size={15} className="finance-card-icon text-amber-500" />
              In-Progress Trips
            </h3>
            <span
              style={{
                fontSize: 11,
                fontWeight: 700,
                padding: "2px 8px",
                borderRadius: 999,
                background: "#fef3c7",
                color: "#92400e",
              }}
            >
              {stats.activeTrips} active
            </span>
          </div>

          <div style={{ overflowX: "auto", padding: "0 14px 14px" }}>
            <table
              style={{
                width: "100%",
                borderCollapse: "collapse",
                fontSize: 12,
                textAlign: "left",
              }}
            >
              <thead>
                <tr
                  style={{
                    borderBottom: "1.5px solid #e2e8f0",
                    background: "#f8fafc",
                    color: "#475569",
                    textTransform: "uppercase",
                    fontSize: 10,
                    fontWeight: 700,
                    letterSpacing: "0.04em",
                  }}
                >
                  <th style={{ padding: "8px 10px" }}>Trip #</th>
                  <th style={{ padding: "8px 10px" }}>Vehicle</th>
                  <th style={{ padding: "8px 10px" }}>Driver</th>
                  <th style={{ padding: "8px 10px" }}>Route (Origin &rarr; Destination)</th>
                  <th style={{ padding: "8px 10px" }}>Started</th>
                  <th style={{ padding: "8px 10px", textAlign: "right" }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {stats.recentActiveTrips && stats.recentActiveTrips.length > 0 ? (
                  stats.recentActiveTrips.map((trip: any) => (
                    <tr
                      key={trip.DOC_NO}
                      style={{ borderBottom: "1px solid #f1f5f9" }}
                      className="hover:bg-slate-50 transition-colors"
                    >
                      <td style={{ padding: "10px", fontWeight: 700, color: "#00378C" }}>
                        TT-{trip.DOC_NO}
                      </td>
                      <td style={{ padding: "10px", fontWeight: 600, color: "#1e293b" }}>
                        {trip.VEHICLE_CODE || "-"}
                      </td>
                      <td style={{ padding: "10px", color: "#475569" }}>{trip.EMP_ID || "-"}</td>
                      <td style={{ padding: "10px", color: "#334155" }}>
                        <span style={{ fontWeight: 600 }}>{trip.START_POINT || "Origin"}</span>
                        {" \u2192 "}
                        <span style={{ fontWeight: 600, color: "#00378C" }}>
                          {trip.END_POINT || "Destination"}
                        </span>
                      </td>
                      <td style={{ padding: "10px", color: "#64748b", fontSize: 11 }}>
                        {trip.START_DATE
                          ? new Date(trip.START_DATE).toLocaleDateString()
                          : "-"}
                      </td>
                      <td style={{ padding: "10px", textAlign: "right" }}>
                        <button
                          type="button"
                          onClick={() => navigate("/workspace/tms/tms/operations/trip-tickets")}
                          style={{
                            border: "1px solid #cbd5e1",
                            background: "#ffffff",
                            padding: "3px 8px",
                            borderRadius: 6,
                            fontSize: 11,
                            fontWeight: 600,
                            color: "#00378C",
                            cursor: "pointer",
                          }}
                        >
                          View
                        </button>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td
                      colSpan={6}
                      style={{ textAlign: "center", padding: "28px 10px", color: "#94a3b8" }}
                    >
                      No trips currently in-progress.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </article>

        {/* Right: Operational Hub & Quick Shortcuts */}
        <article className="finance-dashboard-card">
          <div className="finance-dashboard-card-head">
            <h3>
              <Layers size={15} className="finance-card-icon text-[#00378C]" />
              Operational Hub
            </h3>
            <span>Quick Navigation</span>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 8, padding: "10px 14px 14px" }}>
            <div
              onClick={() => navigate("/workspace/tms/tms/operations/trip-tickets")}
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                padding: "8px 12px",
                borderRadius: 8,
                border: "1px solid #e2e8f0",
                cursor: "pointer",
                transition: "all 0.15s ease",
              }}
              className="hover:border-blue-400 hover:bg-blue-50/50"
            >
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <div
                  style={{
                    width: 30,
                    height: 30,
                    borderRadius: 6,
                    background: "#eff6ff",
                    color: "#00378C",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Route size={15} />
                </div>
                <div>
                  <div style={{ fontSize: 12, fontWeight: 700, color: "#1e293b" }}>Trip Tickets</div>
                  <div style={{ fontSize: 10, color: "#64748b" }}>Dispatch and monitor trip sheets</div>
                </div>
              </div>
              <ArrowRight size={13} color="#94a3b8" />
            </div>

            <div
              onClick={() => navigate("/workspace/tms/tms/operations/requests")}
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                padding: "8px 12px",
                borderRadius: 8,
                border: "1px solid #e2e8f0",
                cursor: "pointer",
                transition: "all 0.15s ease",
              }}
              className="hover:border-blue-400 hover:bg-blue-50/50"
            >
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <div
                  style={{
                    width: 30,
                    height: 30,
                    borderRadius: 6,
                    background: "#f5f3ff",
                    color: "#7c3aed",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <PlusCircle size={15} />
                </div>
                <div>
                  <div style={{ fontSize: 12, fontWeight: 700, color: "#1e293b" }}>Transport Requests</div>
                  <div style={{ fontSize: 10, color: "#64748b" }}>Customer booking and scheduling</div>
                </div>
              </div>
              <ArrowRight size={13} color="#94a3b8" />
            </div>

            <div
              onClick={() => navigate("/workspace/tms/tms/operations/fuel-filling")}
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                padding: "8px 12px",
                borderRadius: 8,
                border: "1px solid #e2e8f0",
                cursor: "pointer",
                transition: "all 0.15s ease",
              }}
              className="hover:border-blue-400 hover:bg-blue-50/50"
            >
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <div
                  style={{
                    width: 30,
                    height: 30,
                    borderRadius: 6,
                    background: "#ecfdf5",
                    color: "#059669",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Fuel size={15} />
                </div>
                <div>
                  <div style={{ fontSize: 12, fontWeight: 700, color: "#1e293b" }}>Fuel Filling</div>
                  <div style={{ fontSize: 10, color: "#64748b" }}>Track fuel cards, gallons and bills</div>
                </div>
              </div>
              <ArrowRight size={13} color="#94a3b8" />
            </div>

            <div
              onClick={() => navigate("/workspace/tms/tms/operations/maintenance")}
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                padding: "8px 12px",
                borderRadius: 8,
                border: "1px solid #e2e8f0",
                cursor: "pointer",
                transition: "all 0.15s ease",
              }}
              className="hover:border-blue-400 hover:bg-blue-50/50"
            >
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <div
                  style={{
                    width: 30,
                    height: 30,
                    borderRadius: 6,
                    background: "#fffbeb",
                    color: "#d97706",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Wrench size={15} />
                </div>
                <div>
                  <div style={{ fontSize: 12, fontWeight: 700, color: "#1e293b" }}>Workshop &amp; Service</div>
                  <div style={{ fontSize: 10, color: "#64748b" }}>Vehicle maintenance and parts</div>
                </div>
              </div>
              <ArrowRight size={13} color="#94a3b8" />
            </div>

            <div
              onClick={() => navigate("/workspace/tms/tms/operations/accidents-fines")}
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                padding: "8px 12px",
                borderRadius: 8,
                border: "1px solid #e2e8f0",
                cursor: "pointer",
                transition: "all 0.15s ease",
              }}
              className="hover:border-blue-400 hover:bg-blue-50/50"
            >
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <div
                  style={{
                    width: 30,
                    height: 30,
                    borderRadius: 6,
                    background: "#fef2f2",
                    color: "#dc2626",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <AlertTriangle size={15} />
                </div>
                <div>
                  <div style={{ fontSize: 12, fontWeight: 700, color: "#1e293b" }}>Fines &amp; Accidents</div>
                  <div style={{ fontSize: 10, color: "#64748b" }}>Traffic penalties and claims</div>
                </div>
              </div>
              <ArrowRight size={13} color="#94a3b8" />
            </div>
          </div>
        </article>
      </div>
    </div>
  );
};
