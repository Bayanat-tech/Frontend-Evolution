import {
  AlertTriangle,
  ArrowRight,
  Ban,
  Building2,
  CalendarDays,
  CheckCircle2,
  Clock,
  FileCheck2,
  FileText,
  Inbox,
  Layers,
  Loader2,
  Package,
  RefreshCw,
  ShoppingCart,
  TrendingUp,
  Undo2,
  Users,
  XCircle,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { almsCommonSelect } from "../../api/alms";
import { useAuth } from "../../state/AuthContext";

const PR_LIST_ROUTE = "/workspace/alms/purchase-request";
const SHOW_RETURNED_AND_QUEUE = false;

type Row = Record<string, any>;
type StatusKey = "DRAFT" | "PENDING" | "SENDBACK" | "REJECTED" | "CANCELLED" | "APPROVED" | "PO_GENERATED" | "TOTAL_RAISED";

const STATUS_META: Record<StatusKey, { label: string; tone: string; color: string; icon: LucideIcon }> = {
  TOTAL_RAISED: { label: "Total Raised", tone: "indigo", color: "#4f46e5", icon: ShoppingCart },
  DRAFT: { label: "Draft", tone: "violet", color: "#6366f1", icon: FileText },
  PENDING: { label: "Pending Approval", tone: "amber", color: "#d97706", icon: Clock },
  SENDBACK: { label: "Sent Back", tone: "blue", color: "#0284c7", icon: Undo2 },
  REJECTED: { label: "Rejected", tone: "red", color: "#dc2626", icon: XCircle },
  CANCELLED: { label: "Cancelled", tone: "red", color: "#991b1b", icon: Ban },
  APPROVED: { label: "Approved (PO Pending)", tone: "teal", color: "#0d9488", icon: CheckCircle2 },
  PO_GENERATED: { label: "PO Generated", tone: "green", color: "#059669", icon: FileCheck2 },
};
const STATUS_ORDER: StatusKey[] = ["DRAFT", "PENDING", "SENDBACK", "REJECTED", "CANCELLED", "APPROVED", "PO_GENERATED"];

const MONTHS = ["All Months", "January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

const pick = (r: Row | undefined, k: string): any => r?.[k] ?? r?.[k.toLowerCase()];
const toNum = (v: unknown) => (Number.isFinite(Number(v)) ? Number(v) : 0);
const fmtAmt = (v: number, d = 3) => v.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
const compact = (v: number) => Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 }).format(v);

type DashData = {
  summary: Row[];
  monthly: Row[];
  divisions: Row[];
  items: Row[];
  queue: Row[];
  recent: Row[];
  errors?: string[];
};

export function PRDashboardPanel() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const rec = (user || {}) as Record<string, any>;
  const companyCode = String(rec.company_code ?? "").trim();
  const companyName = String(rec.company_name || rec.COMPANY_NAME || companyCode);
  const loginid = String(rec.loginid ?? "").trim();
  
  const rawCurrency = String(rec.base_curr_code || rec.BASE_CURR_CODE || "OMR").toUpperCase();
  const currency = rawCurrency === "SAR" ? "OMR" : rawCurrency;

  const now = new Date();
  const [year, setYear] = useState<number>(now.getFullYear());
  const [divCode, setDivCode] = useState("ALL");
  const [month, setMonth] = useState(0);

  const years = useMemo(() => Array.from({ length: 5 }, (_, i) => now.getFullYear() - i), []);

  const { data: divisionList = [] } = useQuery<Row[]>({
    queryKey: ["pr-division-lookup", companyCode],
    queryFn: () => almsCommonSelect({ parameter: "PS_PREQUEST_ENTRY_DIVISION", loginid, code1: companyCode, code2: loginid, code3: "", code4: "" }),
    enabled: !!companyCode,
    staleTime: 10 * 60 * 1000,
  });

  const { data, isFetching, isError, error, refetch } = useQuery<DashData>({
    queryKey: ["pr-dashboard", companyCode, loginid, divCode, year, month],
    enabled: !!companyCode,
    staleTime: 60 * 1000,
    queryFn: async () => {
      const call = (parameter: string, code2: string) =>
        almsCommonSelect<Row>({ parameter, loginid, code1: companyCode, code2, code3: String(year), code4: String(month) });
      type RowKey = "summary" | "monthly" | "divisions" | "items" | "queue" | "recent";
      const jobs: Array<[RowKey, Promise<Row[]>]> = [
        ["summary", call("PS_PREQUEST_ENTRY_DASH_SUMMARY", divCode)],
        ["monthly", call("PS_PREQUEST_ENTRY_DASH_MONTHLY", divCode)],
        ["divisions", call("PS_PREQUEST_ENTRY_DASH_DIVISION", divCode)],
        ["items", call("PS_PREQUEST_ENTRY_DASH_TOP_ITEMS", divCode)],
        ["recent", call("PS_PREQUEST_ENTRY_DASH_RECENT", divCode)],
      ];
      if (SHOW_RETURNED_AND_QUEUE) jobs.push(["queue", call("PS_PREQUEST_ENTRY_DASH_QUEUE", loginid)]);

      const settled = await Promise.allSettled(jobs.map(([, p]) => p));
      const out: DashData = { summary: [], monthly: [], divisions: [], items: [], queue: [], recent: [], errors: [] };
      settled.forEach((r, i) => {
        const key = jobs[i][0];
        if (r.status === "fulfilled") out[key] = (r.value || []) as Row[];
        else out.errors!.push(`${key}: ${(r.reason as Error)?.message || String(r.reason)}`);
      });
      return out;
    },
  });

  const loading = isFetching && !data;
  const d: DashData = data || { summary: [], monthly: [], divisions: [], items: [], queue: [], recent: [] };

  // Yahan hum Summary se saara data nikal rahe hain, including naya TOTAL_RAISED
  const byStatus = useMemo(() => {
    const m = {} as Record<StatusKey, { count: number; amount: number }>;
    STATUS_ORDER.forEach((s) => (m[s] = { count: 0, amount: 0 }));
    m["TOTAL_RAISED"] = { count: 0, amount: 0 };

    d.summary.forEach((r) => {
      const k = String(pick(r, "STATUS") || "").toUpperCase() as StatusKey;
      if (m[k]) m[k] = { count: toNum(pick(r, "CNT")), amount: toNum(pick(r, "AMT")) };
    });
    return m;
  }, [d.summary]);

  // Directly using the values fetched from the new SQL logic
  const raised = byStatus["TOTAL_RAISED"];
  const approved = {
    count: byStatus.APPROVED.count + byStatus.PO_GENERATED.count,
    amount: byStatus.APPROVED.amount + byStatus.PO_GENERATED.amount,
  };
  const returned = {
    count: byStatus.SENDBACK.count + byStatus.REJECTED.count,
    amount: byStatus.SENDBACK.amount + byStatus.REJECTED.amount,
  };
  const approvalRate = raised.count > 0 ? (approved.count / raised.count) * 100 : 0;
  const myPending = d.queue.length > 0 ? toNum(pick(d.queue[0], "TOTAL_PENDING")) : 0;

  const monthly = useMemo(
    () =>
      Array.from({ length: 12 }, (_, i) => {
        const f = d.monthly.find((r) => toNum(pick(r, "MONTH_NO")) === i + 1);
        return {
          label: MONTHS[i + 1].slice(0, 3).toUpperCase(),
          RAISED_COUNT: toNum(pick(f, "RAISED_COUNT")),
          APPROVED_COUNT: toNum(pick(f, "APPROVED_COUNT")),
          RAISED_AMOUNT: toNum(pick(f, "RAISED_AMOUNT")),
          APPROVED_AMOUNT: toNum(pick(f, "APPROVED_AMOUNT")),
        };
      }),
    [d.monthly]
  );

  const errMsg = isError
    ? (error as Error)?.message || "PR dashboard is temporarily unavailable."
    : d.errors && d.errors.length > 0
      ? d.errors.join(" | ")
      : "";

  return (
    <div className="finance-dashboard" style={{ padding: '10px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
      <header className="finance-dashboard-header" style={{ marginBottom: '4px' }}>
        <div>
          <h1 style={{ fontSize: '18px', margin: 0 }}>
            <ShoppingCart size={20} className="text-[#00378C]" />
            Purchase Request Dashboard
          </h1>
          <p style={{ fontSize: '11px', margin: '2px 0 0 0' }}>Requests, approvals and PO conversion for {companyName}</p>
        </div>

        <div className="finance-dashboard-filters" style={{ gap: '8px' }}>
          <label style={{ fontSize: '11px' }}>
            <span>Company</span>
            <strong>
              <Building2 size={12} />
              {companyName}
            </strong>
          </label>
          <label style={{ fontSize: '11px' }}>
            <span>Year</span>
            <select value={year} onChange={(e) => setYear(Number(e.target.value))} disabled={isFetching} style={{ padding: '4px' }}>
              {years.map((y) => (
                <option key={y} value={y}>{y}</option>
              ))}
            </select>
          </label>
          <label style={{ fontSize: '11px' }}>
            <span>Division</span>
            <select className="finance-filter-division" value={divCode} onChange={(e) => setDivCode(e.target.value)} disabled={isFetching} style={{ padding: '4px' }}>
              <option value="ALL">All Divisions</option>
              {divisionList.map((x) => {
                const code = String(pick(x, "DIV_CODE") ?? "");
                const name = String(pick(x, "DIV_NAME") ?? "");
                return (
                  <option key={code} value={code}>
                    {name && name !== code ? `${code} - ${name}` : code}
                  </option>
                );
              })}
            </select>
          </label>
          <label style={{ fontSize: '11px' }}>
            <span>Month</span>
            <select value={month} onChange={(e) => setMonth(Number(e.target.value))} disabled={isFetching} style={{ padding: '4px' }}>
              {MONTHS.map((m, i) => (
                <option key={m} value={i}>{m}</option>
              ))}
            </select>
          </label>
          <button type="button" onClick={() => void refetch()} disabled={isFetching} title="Refresh PR Metrics" style={{ padding: '4px 8px' }}>
            {isFetching ? <Loader2 className="animate-spin" size={14} /> : <RefreshCw size={14} />}
          </button>
        </div>
      </header>

      {errMsg && (
        <div className="finance-dashboard-error" style={{ padding: '6px', fontSize: '11px' }}>
          <AlertTriangle size={14} />
          <span>{errMsg}</span>
          <button type="button" onClick={() => void refetch()}>Try again</button>
        </div>
      )}

      {/* Hero KPIs */}
      <section className="finance-dashboard-hero-kpis" style={{ gap: '8px', marginBottom: '2px' }}>
        <HeroCard title="Total PRs Raised" value={raised.count.toLocaleString()} icon={ShoppingCart} tone="indigo" loading={loading}
          caption={`${currency} ${fmtAmt(raised.amount)} total value`} />
        <HeroCard title="Pending Approval" value={byStatus.PENDING.count.toLocaleString()} icon={Clock} tone="amber" loading={loading}
          caption={`${currency} ${fmtAmt(byStatus.PENDING.amount)} in workflow`} />
        <HeroCard title="Approved" value={approved.count.toLocaleString()} icon={CheckCircle2} tone="emerald" loading={loading}
          caption={`${approvalRate.toFixed(1)}% approval rate`} />
        <HeroCard title="PO Generated" value={byStatus.PO_GENERATED.count.toLocaleString()} icon={FileCheck2} tone="emerald" loading={loading}
          caption={`${currency} ${fmtAmt(byStatus.PO_GENERATED.amount)} converted`} />
        {SHOW_RETURNED_AND_QUEUE && (
          <>
            <HeroCard title="Sent Back / Rejected" value={returned.count.toLocaleString()} icon={Undo2} tone="rose" loading={loading}
              caption={`${byStatus.SENDBACK.count} sent back · ${byStatus.REJECTED.count} rejected`} />
            <HeroCard title="Awaiting My Action" value={myPending.toLocaleString()} icon={Inbox} tone="amber" loading={loading}
              caption="Assigned to you" />
          </>
        )}
      </section>

      {/* Charts */}
      <div className="finance-dashboard-chart-grid" style={{ gap: '10px', marginBottom: '2px' }}>
        <TrendChart
          title={`Monthly PRs Raised vs Approved (${year})`}
          icon={Layers}
          rows={monthly}
          loading={loading}
          series={[
            { key: "RAISED_COUNT", label: "Raised", color: "#00378C" },
            { key: "APPROVED_COUNT", label: "Approved", color: "#059669" },
          ]}
          fmt={(v) => v.toLocaleString()}
        />
        <TrendChart
          title={`Monthly PR Value (${currency})`}
          icon={TrendingUp}
          rows={monthly}
          loading={loading}
          series={[
            { key: "RAISED_AMOUNT", label: "Raised", color: "#d97706" },
            { key: "APPROVED_AMOUNT", label: "Approved", color: "#4f46e5" },
          ]}
          fmt={(v) => fmtAmt(v)}
          axisFmt={compact}
        />
      </div>

      {/* Rankings */}
      <div className="finance-dashboard-panel-grid finance-dashboard-exposure-grid" style={{ gap: '10px', marginBottom: '2px' }}>
        <RankPanel
          title="Top Divisions by PR Value"
          subtitle="Excludes drafts & cancelled"
          icon={Users}
          tone="customer"
          loading={loading}
          emptyText="No PRs found"
          rows={d.divisions.map((r) => ({
            key: String(pick(r, "DIV_CODE")),
            name: String(pick(r, "DIV_NAME") || pick(r, "DIV_CODE") || ""),
            amount: toNum(pick(r, "TOTAL_AMOUNT")),
            note: `${toNum(pick(r, "PR_COUNT"))} PRs`,
          }))}
          currency={currency}
        />
        <RankPanel
          title="Top 5 Requested Products"
          subtitle="By line amount"
          icon={Package}
          tone="supplier"
          loading={loading}
          emptyText="No items found"
          rows={d.items.map((r) => ({
            key: String(pick(r, "ITEM_CODE")),
            name: `${pick(r, "ITEM_CODE")} - ${pick(r, "ITEM_NAME") || ""}`,
            amount: toNum(pick(r, "TOTAL_AMOUNT")),
            note: `in ${toNum(pick(r, "PR_COUNT"))} PRs`,
          }))}
          currency={currency}
        />
      </div>

      {/* Lists (Recent Requests) - Full Width */}
      <div style={{ width: '100%', marginTop: '2px' }}>
        {SHOW_RETURNED_AND_QUEUE && (
          <div style={{ marginBottom: '10px' }}>
            <PRListPanel
              title="Awaiting My Action"
              subtitle="Oldest first"
              icon={Inbox}
              rows={d.queue}
              loading={loading}
              showAge
              emptyText="Nothing waiting for you"
              currency={currency}
              onOpen={() => navigate(PR_LIST_ROUTE)}
              hideStatusAndAction={false}
            />
          </div>
        )}
        
        <PRListPanel
          title="Recent Purchase Requests"
          subtitle="Latest 10 for selected filters"
          icon={CalendarDays}
          rows={d.recent}
          loading={loading}
          emptyText="No recent activity"
          currency={currency}
          onOpen={() => navigate(PR_LIST_ROUTE)}
          hideStatusAndAction={true}
        />
      </div>
    </div>
  );
}

// ─── subcomponents (HeroCard, TrendChart, RankPanel, PRListPanel) ────────────────

function HeroCard({ title, value, icon: Icon, tone, loading, caption }: { title: string; value: string; icon: LucideIcon; tone: "emerald" | "rose" | "amber" | "indigo"; loading: boolean; caption?: string }) {
  return (
    <article className={`finance-dashboard-hero-card tone-${tone}`} style={{ padding: '8px' }}>
      <div className="finance-dashboard-hero-top" style={{ marginBottom: '2px' }}>
        <span style={{ fontSize: '11px' }}>{title}</span>
        <div className="finance-dashboard-hero-icon">
          <Icon size={14} />
        </div>
      </div>
      <div className="finance-dashboard-hero-value" style={{ fontSize: '20px', marginBottom: '0px', lineHeight: 1.2 }}>
        {loading ? <span className="finance-dashboard-skeleton" /> : value}
      </div>
      <div className="finance-dashboard-hero-foot" style={{ fontSize: '10px' }}>
        <span>{caption}</span>
      </div>
    </article>
  );
}

type Series = { key: string; label: string; color: string };

function TrendChart({ title, icon: Icon, rows, series, loading, fmt, axisFmt }: { title: string; icon: LucideIcon; rows: Array<Record<string, any>>; series: Series[]; loading: boolean; fmt: (v: number) => string; axisFmt?: (v: number) => string; }) {
  const [hover, setHover] = useState<number | null>(null);
  const width = 640, height = 150, left = 50, right = 20, top = 15, bottom = 25;
  const maxVal = Math.max(5, ...rows.flatMap((r) => series.map((s) => toNum(r[s.key]))));
  const getX = (i: number) => left + i * ((width - left - right) / 11);
  const getY = (v: number) => top + (height - top - bottom) * (1 - Math.min(1, Math.max(0, v / maxVal)));
  const axis = axisFmt || ((v: number) => String(Math.round(v)));

  return (
    <article className="finance-dashboard-card finance-dashboard-chart">
      <div className="finance-dashboard-card-head" style={{ paddingBottom: '4px' }}>
        <h3 style={{ fontSize: '12px', margin: 0 }}>
          <Icon size={14} className="finance-card-icon" />
          {title}
        </h3>
        <div className="finance-dashboard-card-legend" style={{ fontSize: '10px' }}>
          {series.map((s) => (
            <span key={s.key}><i style={{ background: s.color }} />{s.label}</span>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="finance-dashboard-empty" style={{ padding: '10px', height: '150px' }}>
          <Loader2 className="animate-spin" size={16} />
        </div>
      ) : (
        <div style={{ position: "relative" }}>
          <svg className="finance-trend-svg" viewBox={`0 0 ${width} ${height}`} onMouseLeave={() => setHover(null)}>
            {[0, 0.5, 1].map((ratio) => {
              const y = getY(maxVal * ratio);
              return (
                <g key={ratio}>
                  <line x1={left} x2={width - right} y1={y} y2={y} className="chart-gridline" />
                  <text x={left - 8} y={y + 3.5} textAnchor="end" className="chart-axis" style={{ fontSize: '9px' }}>{axis(maxVal * ratio)}</text>
                </g>
              );
            })}

            {rows.map((r, i) => (
              <text key={i} x={getX(i)} y={height - 8} textAnchor="middle" className="chart-axis" style={{ fontSize: '9px' }} fontWeight={hover === i ? "700" : "500"} fill={hover === i ? "#00378C" : "#64748b"}>{r.label}</text>
            ))}

            {series.map((s) => (
              <g key={s.key}>
                <polyline points={rows.map((r, i) => `${getX(i)},${getY(toNum(r[s.key]))}`).join(" ")} fill="none" stroke={s.color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                {rows.map((r, i) => (
                  <circle key={i} cx={getX(i)} cy={getY(toNum(r[s.key]))} r={hover === i ? 4 : 3} fill={s.color} stroke="#fff" strokeWidth="1.5" />
                ))}
              </g>
            ))}

            {hover !== null && <line x1={getX(hover)} x2={getX(hover)} y1={top} y2={height - bottom} stroke="#00378C" strokeWidth="1" strokeDasharray="3 3" />}

            {rows.map((_, i) => (
              <rect key={i} x={getX(i) - 20} y={top} width="40" height={height - top - bottom} fill="transparent" onMouseEnter={() => setHover(i)} style={{ cursor: "pointer" }} />
            ))}
          </svg>

          {hover !== null && (
            <div className="finance-chart-tooltip-box" style={{ position: "absolute", top: 0, left: Math.min(width - 200, Math.max(left, getX(hover) - 80)), fontSize: '10px', padding: '4px 6px', whiteSpace: 'nowrap' }}>
              <strong style={{ fontSize: "10px" }}>{MONTHS[hover + 1]}</strong>
              <div style={{ display: "flex", gap: "8px", marginTop: "2px" }}>
                {series.map((s) => (
                  <span key={s.key}>{s.label}: {fmt(toNum(rows[hover][s.key]))}</span>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </article>
  );
}

function RankPanel({ title, subtitle, icon: Icon, tone, rows, loading, emptyText, currency }: { title: string; subtitle: string; icon: LucideIcon; tone: "customer" | "supplier"; rows: Array<{ key: string; name: string; amount: number; note: string }>; loading: boolean; emptyText: string; currency: string; }) {
  const largest = Math.max(1, ...rows.map((r) => r.amount));
  return (
    <article className={`finance-dashboard-card finance-dashboard-exposure tone-${tone}`} style={{ display: 'flex', flexDirection: 'column' }}>
      <div className="finance-dashboard-card-head" style={{ paddingBottom: '4px' }}>
        <h3 style={{ fontSize: '12px', margin: 0 }}><Icon size={14} className="finance-card-icon" />{title}</h3>
        <span style={{ fontSize: '10px' }}>{subtitle}</span>
      </div>
      
      <div className="finance-dashboard-ranking" style={{ height: '180px', overflowY: 'auto' }}>
        {loading ? (
          <div className="finance-dashboard-empty" style={{ padding: '10px' }}><Loader2 className="animate-spin" size={16} /></div>
        ) : rows.length > 0 ? (
          rows.map((r, idx) => (
            <div className="finance-dashboard-rank" key={`${r.key}-${idx}`} style={{ padding: '4px 0', fontSize: '11px' }}>
              <b>{idx + 1}</b>
              <div>
                <div>
                  <strong title={r.name} style={{ fontSize: '11px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: '160px' }}>{r.name}</strong>
                  <span style={{ fontSize: '10px' }}>{currency} {fmtAmt(r.amount)}</span>
                </div>
                <i style={{ marginTop: '2px', marginBottom: '2px', height: '3px' }}>
                  <span style={{ width: `${Math.min(100, (r.amount / largest) * 100)}%` }} />
                </i>
                <small style={{ fontSize: '9px' }}>{r.note}</small>
              </div>
            </div>
          ))
        ) : (
          <div className="finance-dashboard-empty" style={{ padding: '10px' }}><CheckCircle2 size={16} /><span>{emptyText}</span></div>
        )}
      </div>
    </article>
  );
}

function statusKeyOf(raw: unknown): StatusKey | null {
  const s = String(raw || "").toUpperCase();
  if ((STATUS_ORDER as string[]).includes(s)) return s as StatusKey;
  return null;
}

function PRListPanel({ title, subtitle, icon: Icon, rows, loading, emptyText, currency, showAge, onOpen, hideStatusAndAction }: { title: string; subtitle: string; icon: LucideIcon; rows: Row[]; loading: boolean; emptyText: string; currency: string; showAge?: boolean; onOpen: () => void; hideStatusAndAction?: boolean; }) {
  return (
    <article className="finance-dashboard-card" style={{ width: '100%' }}>
      <div className="finance-dashboard-card-head" style={{ paddingBottom: '4px' }}>
        <h3 style={{ fontSize: '12px', margin: 0 }}><Icon size={14} className="finance-card-icon" />{title}</h3>
        <span style={{ fontSize: '10px' }}>{subtitle}</span>
      </div>

      <div className="finance-dashboard-attention">
        {loading ? (
          <div className="finance-dashboard-empty" style={{ padding: '10px' }}><Loader2 className="animate-spin" size={16} /></div>
        ) : rows.length > 0 ? (
          rows.map((r, idx) => {
            const reqNo = String(pick(r, "REQUEST_NUMBER") || "");
            const age = toNum(pick(r, "AGE_DAYS"));
            const key = statusKeyOf(pick(r, "STATUS"));
            const meta = key ? STATUS_META[key] : null;

            return (
              <div className="finance-dashboard-attention-row" key={`${reqNo}-${idx}`} style={{ padding: '5px 0', fontSize: '11px', minHeight: 'auto', display: 'flex', alignItems: 'center', width: '100%' }}>
                <span className="finance-dashboard-type-pill" style={{ background: meta ? `${meta.color}1a` : "#e2e8f0", color: meta?.color || "#334155", whiteSpace: "nowrap", fontSize: '9px', padding: '2px 5px', minWidth: '70px', textAlign: 'center' }}>
                  {showAge ? `${age}d` : meta?.label || String(pick(r, "STATUS") || "")}
                </span>

                <div className="finance-dashboard-attention-doc" style={{ flex: 1, marginLeft: '10px' }}>
                  <strong style={{ fontSize: '11px' }}>{reqNo}</strong>
                  <small title={pick(r, "DESCRIPTION") || ""} style={{ fontSize: '9px', display: 'block' }}>
                    {pick(r, "REQUEST_DATE")} · {pick(r, "DESCRIPTION") || "No description"}
                  </small>
                </div>

                <div className="finance-dashboard-attention-party" title={pick(r, "CREATE_USER_NAME") || ""} style={{ fontSize: '10px', width: '180px' }}>
                  {pick(r, "CREATE_USER_NAME") || "-"}
                  <small style={{ display: "block", opacity: 0.7, fontSize: '9px' }}>{pick(r, "DIV_NAME") || ""}</small>
                </div>

                <div className="finance-dashboard-attention-amount" style={{ fontSize: '11px', width: '140px', textAlign: 'right', paddingRight: '10px' }}>
                  {currency} {fmtAmt(toNum(pick(r, "AMOUNT")))}
                </div>

                {!hideStatusAndAction && (
                  <>
                    <span className="finance-dashboard-status-tag" style={{ fontSize: '9px', padding: '2px 4px', width: '80px', textAlign: 'center' }}>
                      {showAge ? (age > 3 ? "Overdue" : "On time") : meta?.label || "-"}
                    </span>
                    <button type="button" className="finance-dashboard-view-btn" onClick={onOpen} title="Open Purchase Requests" style={{ fontSize: '9px', padding: '2px 6px', marginLeft: '10px' }}>
                      Open <ArrowRight size={10} />
                    </button>
                  </>
                )}
              </div>
            );
          })
        ) : (
          <div className="finance-dashboard-empty" style={{ padding: '10px' }}><CheckCircle2 size={16} /><span>{emptyText}</span></div>
        )}
      </div>
    </article>
  );
}

export default PRDashboardPanel;