import { Calendar, ChevronLeft, ChevronRight } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { executeWmsInboundSql } from "../../../api/wms";

/** "YYYY-MM-DD" -> reason, e.g. "Weekly Off1" */
export type OffDays = Map<string, string>;
export type LoadOffDays = (year: number) => Promise<OffDays>;

// W1 is flagged HALF_DAY = 'Y'. Remove "W1" if half-day offs must stay selectable.
const BLOCKED_TYPES = ["W1", "W2"];

/** Cached per division + year. The returned function is stable for the same login/company. */
export function useWeekOffLoader(_loginid: string, companyCode: string) {
  const divCodeRef = useRef("%");
  const cache = useRef(new Map<string, Promise<OffDays>>());

  const loadOffDays = useCallback<LoadOffDays>(
    (year) => {
      const divCode = divCodeRef.current;
      const key = `${companyCode}|${divCode}|${year}`;
      let request = cache.current.get(key);
      if (!request) {
        const esc = (v: string) => v.replace(/'/g, "''");
        // No trailing semicolon - the SQL runner rejects it.
        const sql = `
          SELECT TO_CHAR(HOLIDAY_DATE, 'YYYY-MM-DD') AS HOLIDAY_DATE, HOLIDAY_REASON, HOLIDAY_TYPE
            FROM MS_HR_HOLIDAYCALENDAR
           WHERE COMPANY_CODE = '${esc(companyCode)}'
             AND DIV_CODE LIKE '${esc(divCode)}'
             AND HOLIDAY_DATE >= DATE '${year}-01-01'
             AND HOLIDAY_DATE <  DATE '${year + 1}-01-01'
           ORDER BY HOLIDAY_DATE
        `;
        request = executeWmsInboundSql(sql).then((response: unknown) => {
          if (!Array.isArray(response)) throw new Error("Invalid holiday calendar response");
          const days: OffDays = new Map();
          response.forEach((row: any) => {
            const type = String(row?.holiday_type ?? row?.HOLIDAY_TYPE ?? "");
            if (!BLOCKED_TYPES.includes(type)) return;
            const date = String(row?.holiday_date ?? row?.HOLIDAY_DATE ?? "").slice(0, 10);
            days.set(date, String(row?.holiday_reason ?? row?.HOLIDAY_REASON ?? "Weekly off"));
          });
          return days;
        });
        request.catch(() => cache.current.delete(key)); // never cache a failure
        cache.current.set(key, request);
      }
      return request;
    },
    [companyCode],
  );

  return { loadOffDays, divCodeRef };
}

const pad = (n: number) => String(n).padStart(2, "0");
const toYmd = (y: number, m: number, d: number) => `${y}-${pad(m + 1)}-${pad(d)}`;

type Props = {
  value: string;
  min?: string;
  loadOffDays: LoadOffDays;
  onChange: (value: string) => void;
};

export function HolidayDateInput({ value, min, loadOffDays, onChange }: Props) {
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popupRef = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);
  const [view, setView] = useState({ y: 0, m: 0 });
  const [offDays, setOffDays] = useState<OffDays | null>(null);
  const [failed, setFailed] = useState(false);
  const open = pos !== null;

  const toggle = () => {
    if (open) return setPos(null);
    const base = value || min;
    const now = new Date();
    setView(
      base
        ? { y: Number(base.slice(0, 4)), m: Number(base.slice(5, 7)) - 1 }
        : { y: now.getFullYear(), m: now.getMonth() },
    );
    const rect = triggerRef.current!.getBoundingClientRect();
    const height = 290;
    setPos({
      top: rect.bottom + height > window.innerHeight ? Math.max(8, rect.top - height) : rect.bottom + 4,
      left: Math.min(rect.left, window.innerWidth - 260),
    });
  };

  useEffect(() => {
    if (!open) return;
    let active = true;
    setOffDays(null);
    setFailed(false);
    loadOffDays(view.y)
      .then((days) => active && setOffDays(days))
      .catch(() => active && setFailed(true));
    return () => {
      active = false;
    };
  }, [open, view.y, loadOffDays]);

  useEffect(() => {
    if (!open) return;
    const close = () => setPos(null);
    const onDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (!popupRef.current?.contains(target) && !triggerRef.current?.contains(target)) close();
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    window.addEventListener("resize", close);
    window.addEventListener("scroll", close, true);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", close);
      window.removeEventListener("scroll", close, true);
    };
  }, [open]);

  const shiftMonth = (step: number) => {
    const d = new Date(view.y, view.m + step, 1);
    setView({ y: d.getFullYear(), m: d.getMonth() });
  };

  const firstWeekday = new Date(view.y, view.m, 1).getDay();
  const daysInMonth = new Date(view.y, view.m + 1, 0).getDate();
  const navBtn = "grid h-6 w-6 cursor-pointer place-items-center rounded hover:bg-slate-100";

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        onClick={toggle}
        className="flex h-7 w-full cursor-pointer items-center justify-between rounded-md border border-input bg-background px-2 text-sm"
      >
        <span>{value ? value.split("-").reverse().join("/") : "dd/mm/yyyy"}</span>
        <Calendar size={13} />
      </button>

      {pos &&
        createPortal(
          <div
            ref={popupRef}
            style={{ position: "fixed", top: pos.top, left: pos.left, width: 250 }}
            className="z-[9999] rounded-md border border-[#cbd5e1] bg-white p-2 text-xs shadow-lg"
          >
            <div className="mb-1 flex items-center justify-between font-bold text-[#00378C]">
              <button type="button" aria-label="Previous month" className={navBtn} onClick={() => shiftMonth(-1)}>
                <ChevronLeft size={14} />
              </button>
              {new Date(view.y, view.m).toLocaleString("en-GB", { month: "long", year: "numeric" })}
              <button type="button" aria-label="Next month" className={navBtn} onClick={() => shiftMonth(1)}>
                <ChevronRight size={14} />
              </button>
            </div>

            <div className="grid grid-cols-7 gap-0.5 text-center">
              {["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"].map((d) => (
                <span key={d} className="font-semibold text-slate-500">{d}</span>
              ))}
              {Array.from({ length: firstWeekday }, (_, i) => <span key={`blank-${i}`} />)}
              {Array.from({ length: daysInMonth }, (_, i) => {
                const ymd = toYmd(view.y, view.m, i + 1);
                const reason = offDays?.get(ymd);
                const disabled = !offDays || !!reason || (!!min && ymd < min);
                return (
                  <button
                    key={ymd}
                    type="button"
                    title={reason}
                    disabled={disabled}
                    onClick={() => {
                      onChange(ymd);
                      setPos(null);
                    }}
                    className={`h-7 rounded ${
                      ymd === value
                        ? "bg-[#00378C] text-white"
                        : reason
                          ? "cursor-not-allowed bg-red-50 text-red-400 line-through"
                          : disabled
                            ? "cursor-not-allowed text-slate-300"
                            : "cursor-pointer hover:bg-blue-50"
                    }`}
                  >
                    {i + 1}
                  </button>
                );
              })}
            </div>

            <div className="mt-1 flex justify-between text-slate-500">
              <span>{failed ? "Week offs not loaded. Reopen to retry." : offDays ? "Red = weekly off" : "Loading..."}</span>
              <button
                type="button"
                className="cursor-pointer font-semibold text-[#00378C]"
                onClick={() => {
                  onChange("");
                  setPos(null);
                }}
              >
                Clear
              </button>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}