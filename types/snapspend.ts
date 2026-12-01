import type { LucideIcon } from "lucide-react";
import {
  Briefcase,
  Camera,
  Car,
  ChefHat,
  Gamepad2,
  Gift,
  HandCoins,
  HeartPulse,
  Home,
  LineChart,
  MoreHorizontal,
  PiggyBank,
  ShoppingBag,
  Smartphone,
  TrendingUp,
  Utensils,
  Wallet,
  Zap,
} from "lucide-react";

export type LogType = "expense" | "income" | "moment";

export interface CategoryMeta {
  name: string;
  icon: LucideIcon;
  colorClass: string;
  hexColor: string;
}

export const EXPENSE_CATEGORY_LIST: CategoryMeta[] = [
  { name: "Ăn uống ngoài", icon: Utensils, colorClass: "text-orange-400", hexColor: "#fb923c" },
  { name: "Tự nấu", icon: ChefHat, colorClass: "text-teal-400", hexColor: "#2dd4bf" },
  { name: "Sinh hoạt", icon: Home, colorClass: "text-cyan-400", hexColor: "#22d3ee" },
  { name: "Mua sắm", icon: ShoppingBag, colorClass: "text-pink-400", hexColor: "#f472b6" },
  { name: "Đi lại", icon: Car, colorClass: "text-blue-400", hexColor: "#60a5fa" },
  { name: "Viễn thông", icon: Smartphone, colorClass: "text-indigo-400", hexColor: "#818cf8" },
  { name: "Đi chơi", icon: Gamepad2, colorClass: "text-violet-400", hexColor: "#a78bfa" },
  { name: "Nhà + điện nước", icon: Zap, colorClass: "text-amber-400", hexColor: "#fbbf24" },
  { name: "Giáo dục + Y tế", icon: HeartPulse, colorClass: "text-rose-400", hexColor: "#fb7185" },
  { name: "Cho nợ", icon: HandCoins, colorClass: "text-purple-400", hexColor: "#c084fc" },
  { name: "Tiết kiệm", icon: PiggyBank, colorClass: "text-sky-400", hexColor: "#38bdf8" },
  { name: "Khác", icon: MoreHorizontal, colorClass: "text-zinc-400", hexColor: "#a1a1aa" },
];

export const INCOME_CATEGORY_LIST: CategoryMeta[] = [
  { name: "Lương", icon: Briefcase, colorClass: "text-sky-400", hexColor: "#38bdf8" },
  { name: "Doanh thu", icon: TrendingUp, colorClass: "text-blue-400", hexColor: "#60a5fa" },
  { name: "Thưởng", icon: Gift, colorClass: "text-violet-400", hexColor: "#a78bfa" },
  { name: "Thu nợ", icon: Wallet, colorClass: "text-cyan-400", hexColor: "#22d3ee" },
  { name: "Đầu tư", icon: LineChart, colorClass: "text-indigo-400", hexColor: "#818cf8" },
  { name: "Khác", icon: MoreHorizontal, colorClass: "text-zinc-400", hexColor: "#a1a1aa" },
];

export const MOMENT_CATEGORY: CategoryMeta = {
  name: "Khoảnh khắc",
  icon: Camera,
  colorClass: "text-blue-400",
  hexColor: "#60a5fa",
};

const ALL_CATEGORIES: CategoryMeta[] = [
  ...EXPENSE_CATEGORY_LIST,
  ...INCOME_CATEGORY_LIST,
  MOMENT_CATEGORY,
];

export function getCategoryMeta(name: string): CategoryMeta {
  return (
    ALL_CATEGORIES.find((c) => c.name === name) ?? {
      name,
      icon: MoreHorizontal,
      colorClass: "text-zinc-400",
      hexColor: "#a1a1aa",
    }
  );
}

export interface DailyLog {
  id: string;
  user_id: string;
  type?: LogType | string | null;
  amount: number | null;
  category: string;
  note: string | null;
  image_url: string | null;
  created_at: string;
}

/**
 * Resolves the effective log type, handling legacy rows where `type` may be null.
 */
export function resolveLogType(log: DailyLog): LogType {
  if (log.type === "income" || log.type === "expense" || log.type === "moment") {
    return log.type;
  }
  if ((log.amount === null || Number(log.amount) <= 0) && log.category === "Khoảnh khắc") {
    return "moment";
  }
  if (INCOME_CATEGORY_LIST.some((c) => c.name === log.category)) {
    return "income";
  }
  return "expense";
}

/**
 * Formats a numeric amount in VND with dot thousand separators, e.g. 150.000đ.
 */
export function formatVND(amount: number): string {
  const rounded = Math.round(Math.abs(amount));
  const formatted = rounded
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return `${amount < 0 ? "-" : ""}${formatted}đ`;
}

/**
 * Formats an amount compactly for 7-column calendar cells, e.g. 150k or 1,5tr.
 */
export function formatCompactVND(amount: number): string {
  const abs = Math.abs(amount);
  if (abs >= 1_000_000) {
    const m = abs / 1_000_000;
    const str = Number.isInteger(m) ? m.toString() : m.toFixed(1).replace(".", ",");
    return `${str}tr`;
  }
  if (abs >= 1_000) {
    return `${Math.round(abs / 1_000)}k`;
  }
  return `${Math.round(abs)}`;
}

/**
 * Formats raw digit input into dot-separated thousands for live input display.
 */
export function formatAmountInput(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (!digits) return "";
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

/**
 * Parses a dot-formatted amount string into a positive number, or null if empty/zero.
 */
export function parseAmountInput(formatted: string): number | null {
  const digits = formatted.replace(/\D/g, "");
  if (!digits) return null;
  const num = Number(digits);
  return Number.isFinite(num) && num > 0 ? num : null;
}

/**
 * Extracts the storage object path within the `receipts` bucket from a public URL.
 */
export function extractReceiptStoragePath(imageUrl: string): string | null {
  const marker = "/storage/v1/object/public/receipts/";
  const idx = imageUrl.indexOf(marker);
  if (idx === -1) return null;
  const path = imageUrl.slice(idx + marker.length).split("?")[0];
  return path ? decodeURIComponent(path) : null;
}

const WEEKDAY_VI = ["CN", "Thứ 2", "Thứ 3", "Thứ 4", "Thứ 5", "Thứ 6", "Thứ 7"];

/**
 * Formats a YYYY-MM-DD string (or Date) as `30/11/2026 (Thứ 2)`.
 */
export function formatDateWithWeekday(dateInput: Date | string): string {
  const d =
    typeof dateInput === "string"
      ? parseLocalYmd(dateInput)
      : dateInput;
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const yyyy = d.getFullYear();
  const wd = WEEKDAY_VI[d.getDay()];
  return `${dd}/${mm}/${yyyy} (${wd})`;
}

/**
 * Converts a Date to local `YYYY-MM-DD`.
 */
export function toLocalYmd(d: Date): string {
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

/**
 * Parses `YYYY-MM-DD` into a local Date at noon to avoid timezone day shifts.
 */
export function parseLocalYmd(ymd: string): Date {
  const [y, m, d] = ymd.split("-").map(Number);
  return new Date(y, (m || 1) - 1, d || 1, 12, 0, 0, 0);
}
