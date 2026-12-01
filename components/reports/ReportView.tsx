"use client";

import { getCategoryMeta } from "@/constants/categories";
import { formatVND } from "@/lib/format";
import {
  resolveLogType,
  type DailyLog,
  type UserCategoryRow,
} from "@/types/snapspend";
import { ChevronLeft, ChevronRight, PieChart, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

interface ReportViewProps {
  logs: DailyLog[];
  categories?: UserCategoryRow[];
  initialNowIso: string;
  onEdit: (log: DailyLog) => void;
}

type PeriodMode = "monthly" | "yearly";
type ChartTab = "expense" | "income";

interface CategoryBreakdown {
  category: string;
  amount: number;
  percentText: string;
  hexColor: string;
  items: DailyLog[];
}

function formatShortDate(iso: string): string {
  const d = new Date(iso);
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const yyyy = d.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

export function ReportView({
  logs,
  categories,
  initialNowIso,
  onEdit,
}: ReportViewProps) {
  const initialDate = new Date(initialNowIso);

  const [periodMode, setPeriodMode] = useState<PeriodMode>("monthly");
  const [viewYear, setViewYear] = useState(initialDate.getFullYear());
  const [viewMonth, setViewMonth] = useState(initialDate.getMonth());
  const [chartTab, setChartTab] = useState<ChartTab>("expense");
  const [drilldownCategory, setDrilldownCategory] = useState<string | null>(
    null,
  );

  const drilldownDialogRef = useRef<HTMLDialogElement | null>(null);

  useEffect(() => {
    const dialog = drilldownDialogRef.current;
    if (!dialog) return;
    if (drilldownCategory) {
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [drilldownCategory]);

  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const periodLabel =
    periodMode === "monthly"
      ? `${String(viewMonth + 1).padStart(2, "0")}/${viewYear}`
      : `Năm ${viewYear}`;
  const periodSubLabel =
    periodMode === "monthly"
      ? `(01/${String(viewMonth + 1).padStart(2, "0")} – ${String(
          daysInMonth,
        ).padStart(2, "0")}/${String(viewMonth + 1).padStart(2, "0")})`
      : `(01/01 – 31/12)`;

  const { periodExpense, periodIncome, expenseGroups, incomeGroups } =
    useMemo(() => {
      let totalOut = 0;
      let totalIn = 0;
      const outMap = new Map<string, { amount: number; items: DailyLog[] }>();
      const inMap = new Map<string, { amount: number; items: DailyLog[] }>();

      for (const log of logs) {
        const type = resolveLogType(log);
        if (type === "moment") continue;

        const amount = log.amount !== null ? Number(log.amount) : 0;
        if (amount <= 0) continue;

        const d = new Date(log.created_at);
        if (d.getFullYear() !== viewYear) continue;
        if (periodMode === "monthly" && d.getMonth() !== viewMonth) continue;

        if (type === "income") {
          totalIn += amount;
          const entry = inMap.get(log.category) ?? { amount: 0, items: [] };
          entry.amount += amount;
          entry.items.push(log);
          inMap.set(log.category, entry);
        } else {
          totalOut += amount;
          const entry = outMap.get(log.category) ?? { amount: 0, items: [] };
          entry.amount += amount;
          entry.items.push(log);
          outMap.set(log.category, entry);
        }
      }

      const toBreakdown = (
        map: Map<string, { amount: number; items: DailyLog[] }>,
        total: number,
      ): CategoryBreakdown[] =>
        Array.from(map.entries())
          .sort((a, b) => b[1].amount - a[1].amount)
          .map(([category, data]) => ({
            category,
            amount: data.amount,
            percentText:
              total > 0 ? ((data.amount / total) * 100).toFixed(1) : "0.0",
            hexColor: getCategoryMeta(category, categories).hexColor,
            items: data.items,
          }));

      return {
        periodExpense: totalOut,
        periodIncome: totalIn,
        expenseGroups: toBreakdown(outMap, totalOut),
        incomeGroups: toBreakdown(inMap, totalIn),
      };
    }, [logs, periodMode, viewYear, viewMonth]);

  const netBalance = periodIncome - periodExpense;
  const activeGroups = chartTab === "expense" ? expenseGroups : incomeGroups;
  const activeTotal = chartTab === "expense" ? periodExpense : periodIncome;

  const conicGradient = useMemo(() => {
    if (activeTotal <= 0 || activeGroups.length === 0) return undefined;
    let acc = 0;
    const stops = activeGroups.map((item) => {
      const start = acc;
      acc += (item.amount / activeTotal) * 100;
      return `${item.hexColor} ${start.toFixed(2)}% ${acc.toFixed(2)}%`;
    });
    return `conic-gradient(${stops.join(", ")})`;
  }, [activeGroups, activeTotal]);

  const drilldownGroup = useMemo(() => {
    if (!drilldownCategory) return null;
    return activeGroups.find((g) => g.category === drilldownCategory) ?? null;
  }, [activeGroups, drilldownCategory]);

  function shiftPeriod(delta: number) {
    if (periodMode === "monthly") {
      const next = new Date(viewYear, viewMonth + delta, 1);
      setViewYear(next.getFullYear());
      setViewMonth(next.getMonth());
    } else {
      setViewYear((y) => y + delta);
    }
  }

  return (
    <div className="space-y-3.5">
      {/* Header Segmented Control: Hàng Tháng | Hàng Năm */}
      <div
        role="tablist"
        aria-label="Kỳ báo cáo"
        className="grid grid-cols-2 gap-1 p-1 rounded-2xl bg-white/75 dark:bg-zinc-900/65 backdrop-blur-xl border border-slate-200/80 dark:border-white/10 shadow-sm"
      >
        {(
          [
            { id: "monthly", label: "Hàng Tháng" },
            { id: "yearly", label: "Hàng Năm" },
          ] as const
        ).map((item) => {
          const active = periodMode === item.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setPeriodMode(item.id)}
              className={`h-9 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                active
                  ? "bg-blue-600 dark:bg-blue-500 text-white"
                  : "text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-50"
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      {/* Period Navigator */}
      <div className="flex items-center justify-between h-11 px-2 rounded-2xl bg-white/75 dark:bg-zinc-900/65 backdrop-blur-xl border border-slate-200/80 dark:border-white/10 shadow-sm">
        <button
          type="button"
          onClick={() => shiftPeriod(-1)}
          aria-label="Kỳ trước"
          className="w-9 h-9 rounded-xl flex items-center justify-center text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-50 hover:bg-slate-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>

        <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-900 dark:text-zinc-50">
          <span>{periodLabel}</span>
          <span className="text-slate-500 dark:text-zinc-400 font-normal">
            {periodSubLabel}
          </span>
        </div>

        <button
          type="button"
          onClick={() => shiftPeriod(1)}
          aria-label="Kỳ sau"
          className="w-9 h-9 rounded-xl flex items-center justify-center text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-50 hover:bg-slate-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>

      {/* Summary Cards: Row 1 (2 cols) + Row 2 (1 col) */}
      <div className="grid grid-cols-2 gap-2">
        <div className="bg-white/75 dark:bg-zinc-900/65 backdrop-blur-xl border border-slate-200/80 dark:border-white/10 shadow-sm rounded-2xl px-3.5 py-2.5 flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-slate-500 dark:text-zinc-400">
            Chi tiêu
          </span>
          <span className="text-sm font-bold text-rose-600 dark:text-rose-400 tabular-nums truncate">
            -{formatVND(periodExpense)}
          </span>
        </div>

        <div className="bg-white/75 dark:bg-zinc-900/65 backdrop-blur-xl border border-slate-200/80 dark:border-white/10 shadow-sm rounded-2xl px-3.5 py-2.5 flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-slate-500 dark:text-zinc-400">
            Thu nhập
          </span>
          <span className="text-sm font-bold text-sky-600 dark:text-sky-400 tabular-nums truncate">
            +{formatVND(periodIncome)}
          </span>
        </div>

        <div className="col-span-2 bg-white/75 dark:bg-zinc-900/65 backdrop-blur-xl border border-slate-200/80 dark:border-white/10 shadow-sm rounded-2xl px-4 py-2.5 flex items-center justify-between">
          <span className="text-xs font-medium text-slate-500 dark:text-zinc-400">
            Thu chi
          </span>
          <span
            className={`text-base font-bold tabular-nums ${
              netBalance >= 0
                ? "text-sky-600 dark:text-sky-400"
                : "text-rose-600 dark:text-rose-400"
            }`}
          >
            {netBalance > 0
              ? `+${formatVND(netBalance)}`
              : formatVND(netBalance)}
          </span>
        </div>
      </div>

      {/* Underlined Sub-Tabs + Donut Chart + Category List */}
      <div className="bg-white/75 dark:bg-zinc-900/65 backdrop-blur-xl border border-slate-200/80 dark:border-white/10 shadow-sm rounded-3xl overflow-hidden">
        <div className="grid grid-cols-2 border-b border-slate-200 dark:border-zinc-800">
          {(
            [
              { id: "expense", label: "Chi tiêu" },
              { id: "income", label: "Thu nhập" },
            ] as const
          ).map((sub) => {
            const active = chartTab === sub.id;
            return (
              <button
                key={sub.id}
                type="button"
                onClick={() => setChartTab(sub.id)}
                className={`py-3 text-xs font-semibold border-b-2 transition-colors cursor-pointer ${
                  active
                    ? "border-blue-600 dark:border-blue-500 text-blue-600 dark:text-blue-400"
                    : "border-transparent text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-50"
                }`}
              >
                {sub.label}
              </button>
            );
          })}
        </div>

        {activeGroups.length === 0 ? (
          <div className="py-10 px-4 text-center">
            <PieChart className="w-8 h-8 text-slate-300 dark:text-zinc-700 mx-auto mb-2" />
            <p className="text-xs text-slate-500 dark:text-zinc-400">
              Chưa có dữ liệu {chartTab === "expense" ? "chi tiêu" : "thu nhập"}{" "}
              trong kỳ này.
            </p>
          </div>
        ) : (
          <div>
            {/* Pure CSS Donut Chart */}
            <div className="py-5 flex justify-center">
              <div
                className="relative w-44 h-44 rounded-full flex items-center justify-center"
                style={{ background: conicGradient }}
              >
                <div className="w-28 h-28 rounded-full bg-white dark:bg-[#121215] flex flex-col items-center justify-center px-2 text-center shadow-inner">
                  <span className="text-[11px] font-medium text-slate-500 dark:text-zinc-400">
                    {chartTab === "expense" ? "Tổng chi" : "Tổng thu"}
                  </span>
                  <span
                    className={`text-xs font-bold tabular-nums mt-0.5 truncate max-w-full ${
                      chartTab === "expense"
                        ? "text-rose-600 dark:text-rose-400"
                        : "text-sky-600 dark:text-sky-400"
                    }`}
                  >
                    {formatVND(activeTotal)}
                  </span>
                </div>
              </div>
            </div>

            {/* Category Breakdown List */}
            <div className="divide-y divide-slate-100 dark:divide-zinc-800/70 border-t border-slate-200 dark:border-zinc-800">
              {activeGroups.map((group) => {
                const meta = getCategoryMeta(group.category, categories);
                const Icon = meta.icon;
                return (
                  <button
                    key={group.category}
                    type="button"
                    onClick={() => setDrilldownCategory(group.category)}
                    className="w-full px-4 py-3 flex items-center justify-between gap-2.5 hover:bg-slate-50 dark:hover:bg-zinc-900/50 transition-colors text-left cursor-pointer"
                  >
                    <div className="flex items-center gap-2.5 min-w-0 flex-1">
                      <Icon className={`w-5 h-5 shrink-0 ${meta.colorClass}`} />
                      <span className="text-sm font-medium text-slate-900 dark:text-zinc-50 truncate">
                        {group.category}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-sm font-bold text-slate-900 dark:text-zinc-50 tabular-nums">
                        {formatVND(group.amount)}
                      </span>
                      <span className="text-xs text-slate-500 dark:text-zinc-400 tabular-nums w-12 text-right">
                        {group.percentText} %
                      </span>
                      <ChevronRight className="w-4 h-4 text-slate-400 dark:text-zinc-500" />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Category Drill-Down Bottom Sheet */}
      <dialog
        ref={drilldownDialogRef}
        aria-labelledby="drilldown-title"
        onClose={() => setDrilldownCategory(null)}
        onClick={(e) => {
          if (e.target === drilldownDialogRef.current) {
            setDrilldownCategory(null);
          }
        }}
        {...({ closedby: "any" } as Record<string, string>)}
        className="sheet-dialog w-full max-w-120 mt-auto mb-0 mx-auto rounded-t-[28px] bg-white dark:bg-[#121215] text-slate-900 dark:text-zinc-50 border-t border-x border-slate-200 dark:border-zinc-800 p-0 max-h-[80dvh] overflow-y-auto"
      >
        <div className="px-4 pt-3 pb-safe">
          <div className="w-10 h-1 rounded-full bg-slate-300 dark:bg-zinc-700 mx-auto mb-3" />
          <div className="flex items-center justify-between mb-3">
            <div>
              <h3
                id="drilldown-title"
                className="text-base font-bold text-slate-900 dark:text-zinc-50"
              >
                {drilldownCategory}
              </h3>
              {drilldownGroup && (
                <p className="text-xs text-slate-500 dark:text-zinc-400">
                  {drilldownGroup.items.length} giao dịch ·{" "}
                  {formatVND(drilldownGroup.amount)}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => setDrilldownCategory(null)}
              aria-label="Đóng"
              className="w-8 h-8 rounded-full bg-slate-100 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 text-slate-500 dark:text-zinc-400 flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-zinc-800/70 pb-4">
            {drilldownGroup?.items.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setDrilldownCategory(null);
                  onEdit(item);
                }}
                className="w-full py-3 flex items-center justify-between gap-3 text-left hover:bg-slate-50 dark:hover:bg-zinc-900/50 rounded-xl px-2 transition-colors cursor-pointer"
              >
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-slate-900 dark:text-zinc-50 truncate">
                    {item.note?.trim() || item.category}
                  </p>
                  <p className="text-[11px] text-slate-400 dark:text-zinc-500">
                    {formatShortDate(item.created_at)}
                  </p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <span
                    className={`text-sm font-bold tabular-nums ${
                      chartTab === "income"
                        ? "text-sky-600 dark:text-sky-400"
                        : "text-rose-600 dark:text-rose-400"
                    }`}
                  >
                    {chartTab === "income" ? "+" : "-"}
                    {formatVND(Number(item.amount))}
                  </span>
                  <ChevronRight className="w-4 h-4 text-slate-400 dark:text-zinc-500" />
                </div>
              </button>
            ))}
          </div>
        </div>
      </dialog>
    </div>
  );
}
