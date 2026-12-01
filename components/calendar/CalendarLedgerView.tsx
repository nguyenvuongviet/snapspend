"use client";

import { SwipeableLogItem } from "@/components/calendar/SwipeableLogItem";
import { getCategoryMeta } from "@/constants/categories";
import {
  formatCompactVND,
  formatDateWithWeekday,
  formatVND,
  toLocalYmd,
} from "@/lib/format";
import {
  resolveLogType,
  type DailyLog,
  type UserCategoryRow,
} from "@/types/snapspend";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import { useMemo, useRef, useState } from "react";

interface CalendarLedgerViewProps {
  logs: DailyLog[];
  categories?: UserCategoryRow[];
  initialNowIso: string;
  onRequestDelete: (log: DailyLog) => void;
  onEdit: (log: DailyLog) => void;
  onQuickAddForDate: (ymd: string) => void;
}

const WEEKDAY_HEADERS = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"] as const;

interface DayAggregate {
  ymd: string;
  day: number;
  income: number;
  expense: number;
  items: DailyLog[];
}

export function CalendarLedgerView({
  logs,
  categories,
  initialNowIso,
  onRequestDelete,
  onEdit,
  onQuickAddForDate,
}: CalendarLedgerViewProps) {
  const initialDate = new Date(initialNowIso);
  const todayYmd = toLocalYmd(initialDate);

  const [viewYear, setViewYear] = useState(initialDate.getFullYear());
  const [viewMonth, setViewMonth] = useState(initialDate.getMonth());
  const [selectedDayYmd, setSelectedDayYmd] = useState<string | null>(null);
  const [openSwipeId, setOpenSwipeId] = useState<string | null>(null);
  const lastTapRef = useRef<{ dateKey: string; timestamp: number } | null>(
    null,
  );

  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const firstWeekdayOffset =
    (new Date(viewYear, viewMonth, 1).getDay() + 6) % 7;
  const totalGridCells = Math.ceil((firstWeekdayOffset + daysInMonth) / 7) * 7;
  const trailingEmptyCells = totalGridCells - firstWeekdayOffset - daysInMonth;

  const monthLabel = `${String(viewMonth + 1).padStart(2, "0")}/${viewYear}`;
  const monthRangeLabel = `01/${String(viewMonth + 1).padStart(2, "0")} – ${String(
    daysInMonth,
  ).padStart(2, "0")}/${String(viewMonth + 1).padStart(2, "0")}`;

  const { dayMap, monthIncome, monthExpense } = useMemo(() => {
    const map = new Map<string, DayAggregate>();
    let totalIn = 0;
    let totalOut = 0;

    for (const log of logs) {
      const type = resolveLogType(log);
      if (type === "moment") continue;

      const amount = log.amount !== null ? Number(log.amount) : 0;
      if (amount <= 0) continue;

      const d = new Date(log.created_at);
      if (d.getFullYear() !== viewYear || d.getMonth() !== viewMonth) continue;

      const ymd = toLocalYmd(d);
      let agg = map.get(ymd);
      if (!agg) {
        agg = {
          ymd,
          day: d.getDate(),
          income: 0,
          expense: 0,
          items: [],
        };
        map.set(ymd, agg);
      }

      agg.items.push(log);
      if (type === "income") {
        agg.income += amount;
        totalIn += amount;
      } else {
        agg.expense += amount;
        totalOut += amount;
      }
    }

    return { dayMap: map, monthIncome: totalIn, monthExpense: totalOut };
  }, [logs, viewYear, viewMonth]);

  const monthNet = monthIncome - monthExpense;

  const groupedDays = useMemo(() => {
    const entries = Array.from(dayMap.values()).sort((a, b) =>
      b.ymd.localeCompare(a.ymd),
    );
    if (selectedDayYmd) {
      return entries.filter((entry) => entry.ymd === selectedDayYmd);
    }
    return entries;
  }, [dayMap, selectedDayYmd]);

  function shiftMonth(delta: number) {
    const next = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(next.getFullYear());
    setViewMonth(next.getMonth());
    setSelectedDayYmd(null);
    setOpenSwipeId(null);
  }

  function handleDayTap(ymd: string) {
    const now = Date.now();
    const prev = lastTapRef.current;

    if (prev && prev.dateKey === ymd && now - prev.timestamp < 320) {
      lastTapRef.current = null;
      onQuickAddForDate(ymd);
      return;
    }

    lastTapRef.current = { dateKey: ymd, timestamp: now };
    setSelectedDayYmd((curr) => (curr === ymd ? null : ymd));
  }

  return (
    <div className="space-y-3">
      {/* Month Header */}
      <div className="flex items-center justify-between h-11 px-2 rounded-2xl bg-white/75 dark:bg-zinc-900/65 backdrop-blur-xl border border-slate-200/80 dark:border-white/10 shadow-sm">
        <button
          type="button"
          onClick={() => shiftMonth(-1)}
          aria-label="Tháng trước"
          className="w-9 h-9 rounded-xl flex items-center justify-center text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-50 hover:bg-slate-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={() => setSelectedDayYmd(null)}
          title={selectedDayYmd ? "Bấm để xem cả tháng" : undefined}
          className="flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-xs font-semibold text-slate-900 dark:text-zinc-50 hover:bg-slate-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
        >
          <span>{monthLabel}</span>
          <span className="text-slate-500 dark:text-zinc-400 font-normal">
            ({monthRangeLabel})
          </span>
        </button>

        <button
          type="button"
          onClick={() => shiftMonth(1)}
          aria-label="Tháng sau"
          className="w-9 h-9 rounded-xl flex items-center justify-center text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-50 hover:bg-slate-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>

      {/* 7-Column Thin-Grid Calendar */}
      <div className="bg-white/75 dark:bg-zinc-900/65 backdrop-blur-xl border border-slate-200/80 dark:border-white/10 shadow-sm rounded-2xl overflow-hidden">
        <div className="grid grid-cols-7 border-b border-blue-500/20 dark:border-blue-400/20 bg-blue-500/12 dark:bg-blue-400/15">
          {WEEKDAY_HEADERS.map((wd, idx) => (
            <div
              key={wd}
              className={`text-center text-[11px] font-bold tracking-wide py-2 border-r border-blue-500/10 dark:border-blue-400/10 last:border-r-0 ${
                idx === 5
                  ? "text-blue-600 dark:text-blue-400"
                  : idx === 6
                    ? "text-rose-600 dark:text-rose-400"
                    : "text-slate-700 dark:text-zinc-200"
              }`}
            >
              {wd}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-7">
          {Array.from({ length: firstWeekdayOffset }).map((_, idx) => (
            <div
              key={`empty-start-${idx}`}
              className="min-h-14 border-r border-b border-slate-200/80 dark:border-zinc-800 nth-[7n]:border-r-0 nth-last-[-n+7]:border-b-0 bg-slate-50/40 dark:bg-zinc-950/30"
              aria-hidden="true"
            />
          ))}

          {Array.from({ length: daysInMonth }).map((_, idx) => {
            const dayNum = idx + 1;
            const colIndex = (firstWeekdayOffset + idx) % 7;
            const ymd = `${viewYear}-${String(viewMonth + 1).padStart(
              2,
              "0",
            )}-${String(dayNum).padStart(2, "0")}`;
            const agg = dayMap.get(ymd);
            const isToday = ymd === todayYmd;
            const isSelected = ymd === selectedDayYmd;

            const dayNumberColor =
              colIndex === 5
                ? "text-blue-600 dark:text-blue-400"
                : colIndex === 6
                  ? "text-rose-600 dark:text-rose-400"
                  : "text-slate-700 dark:text-zinc-300";

            return (
              <button
                key={ymd}
                type="button"
                onClick={() => handleDayTap(ymd)}
                className={`touch-manipulation min-h-14 p-1 border-r border-b border-slate-200/80 dark:border-zinc-800 nth-[7n]:border-r-0 nth-last-[-n+7]:border-b-0 flex flex-col justify-between text-left transition-colors cursor-pointer ${
                  isSelected
                    ? "bg-blue-500/15 dark:bg-blue-500/25"
                    : isToday
                      ? "bg-blue-500/5"
                      : "hover:bg-slate-50/70 dark:hover:bg-zinc-800/40"
                }`}
              >
                <span
                  className={`text-[11px] font-semibold leading-none self-start ${
                    isToday
                      ? "px-1 py-0.5 rounded bg-blue-600 text-white"
                      : dayNumberColor
                  }`}
                >
                  {dayNum}
                </span>

                <div className="flex flex-col items-end w-full leading-tight mt-auto tabular-nums">
                  {agg && agg.income > 0 && (
                    <span className="text-[10px] font-semibold text-sky-600 dark:text-sky-400 truncate max-w-full">
                      {formatCompactVND(agg.income)}
                    </span>
                  )}
                  {agg && agg.expense > 0 && (
                    <span className="text-[10px] font-semibold text-rose-600 dark:text-rose-400 truncate max-w-full">
                      {formatCompactVND(agg.expense)}
                    </span>
                  )}
                </div>
              </button>
            );
          })}

          {Array.from({ length: trailingEmptyCells }).map((_, idx) => (
            <div
              key={`empty-end-${idx}`}
              className="min-h-14 border-r border-b border-slate-200/80 dark:border-zinc-800 nth-[7n]:border-r-0 nth-last-[-n+7]:border-b-0 bg-slate-50/40 dark:bg-zinc-950/30"
              aria-hidden="true"
            />
          ))}
        </div>
      </div>

      {/* 3-Column Summary Bar */}
      <div className="bg-white/75 dark:bg-zinc-900/65 backdrop-blur-xl border border-slate-200/80 dark:border-white/10 shadow-sm rounded-2xl grid grid-cols-3 divide-x divide-slate-200/80 dark:divide-white/10 py-2.5">
        <div className="px-2 text-center">
          <p className="text-[11px] font-medium text-slate-500 dark:text-zinc-400">
            Thu nhập
          </p>
          <p className="text-sm font-bold text-sky-600 dark:text-sky-400 mt-0.5 tabular-nums truncate">
            {formatVND(monthIncome)}
          </p>
        </div>

        <div className="px-2 text-center">
          <p className="text-[11px] font-medium text-slate-500 dark:text-zinc-400">
            Chi tiêu
          </p>
          <p className="text-sm font-bold text-rose-600 dark:text-rose-400 mt-0.5 tabular-nums truncate">
            {formatVND(monthExpense)}
          </p>
        </div>

        <div className="px-2 text-center">
          <p className="text-[11px] font-medium text-slate-500 dark:text-zinc-400">
            Tổng
          </p>
          <p
            className={`text-sm font-bold mt-0.5 tabular-nums truncate ${
              monthNet >= 0
                ? "text-sky-600 dark:text-sky-400"
                : "text-rose-600 dark:text-rose-400"
            }`}
          >
            {monthNet > 0 ? `+${formatVND(monthNet)}` : formatVND(monthNet)}
          </p>
        </div>
      </div>

      {/* Grouped Daily Ledger List */}
      {groupedDays.length === 0 ? (
        <div className="bg-white/75 dark:bg-zinc-900/65 backdrop-blur-xl border border-slate-200/80 dark:border-white/10 shadow-sm rounded-2xl p-8 text-center">
          <div className="w-11 h-11 rounded-2xl bg-slate-100/80 dark:bg-zinc-950/80 border border-slate-200/80 dark:border-white/10 flex items-center justify-center mx-auto mb-3">
            <CalendarDays className="w-5 h-5 text-slate-400 dark:text-zinc-400" />
          </div>
          <p className="text-sm font-medium text-slate-900 dark:text-zinc-50">
            {selectedDayYmd
              ? "Không có giao dịch nào trong ngày này"
              : "Chưa có giao dịch nào trong tháng này"}
          </p>
        </div>
      ) : (
        <div className="bg-white/75 dark:bg-zinc-900/65 backdrop-blur-xl border border-slate-200/80 dark:border-white/10 shadow-sm rounded-2xl overflow-hidden divide-y divide-slate-200/80 dark:divide-white/10">
          {groupedDays.map((group) => {
            const dailyNet = group.income - group.expense;
            return (
              <section key={group.ymd}>
                <div className="flex items-center justify-between px-3.5 py-2 bg-slate-100/80 dark:bg-zinc-900/80">
                  <span className="text-xs font-semibold text-slate-700 dark:text-zinc-200">
                    {formatDateWithWeekday(group.ymd)}
                  </span>
                  <span
                    className={`text-xs font-bold tabular-nums ${
                      dailyNet >= 0
                        ? "text-sky-600 dark:text-sky-400"
                        : "text-rose-600 dark:text-rose-400"
                    }`}
                  >
                    {dailyNet > 0
                      ? `+${formatVND(dailyNet)}`
                      : formatVND(dailyNet)}
                  </span>
                </div>

                <div className="divide-y divide-slate-100 dark:divide-zinc-800/70">
                  {group.items.map((log) => {
                    const meta = getCategoryMeta(log.category, categories);
                    const Icon = meta.icon;
                    const isIncome = resolveLogType(log) === "income";

                    return (
                      <SwipeableLogItem
                        key={log.id}
                        containerClassName="rounded-none"
                        isOpen={openSwipeId === log.id}
                        onOpen={() => setOpenSwipeId(log.id)}
                        onClose={() =>
                          setOpenSwipeId((prev) =>
                            prev === log.id ? null : prev,
                          )
                        }
                        onTap={() => onEdit(log)}
                        onDelete={() => onRequestDelete(log)}
                      >
                        <article className="bg-white dark:bg-[#121215] px-3.5 py-3 flex items-center justify-between gap-2.5 cursor-pointer">
                          <div className="flex items-center gap-2.5 min-w-0 flex-1">
                            <Icon
                              className={`w-5 h-5 shrink-0 ${meta.colorClass}`}
                            />
                            {log.image_url && (
                              /* eslint-disable-next-line @next/next/no-img-element */
                              <img
                                src={log.image_url}
                                alt={log.note ?? log.category}
                                loading="lazy"
                                className="w-9 h-9 rounded-lg object-cover border border-slate-200 dark:border-zinc-800 shrink-0"
                              />
                            )}
                            <p className="text-sm text-slate-900 dark:text-zinc-50 truncate">
                              <span className="font-medium">
                                {log.category}
                              </span>
                              {log.note && (
                                <span className="text-slate-400 dark:text-zinc-400 font-normal">
                                  {" "}
                                  ({log.note})
                                </span>
                              )}
                            </p>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            <span
                              className={`text-sm font-bold tabular-nums ${
                                isIncome
                                  ? "text-sky-600 dark:text-sky-400"
                                  : "text-rose-600 dark:text-rose-400"
                              }`}
                            >
                              {isIncome ? "+" : ""}
                              {formatVND(Number(log.amount))}
                            </span>
                            <ChevronRight className="w-4 h-4 text-slate-400 dark:text-zinc-500 shrink-0" />
                          </div>
                        </article>
                      </SwipeableLogItem>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
