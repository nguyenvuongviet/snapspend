import type { LucideIcon } from "lucide-react";

export type LogType = "expense" | "income" | "moment";
export type CategoryType = "expense" | "income";

export interface CategoryIconOption {
  key: string;
  label: string;
  icon: LucideIcon;
}

export interface CategoryColorOption {
  key: string;
  label: string;
  colorClass: string;
  dotClass: string;
  hexColor: string;
}

export interface UserCategoryRow {
  id: string;
  user_id: string;
  type: CategoryType;
  name: string;
  icon: string;
  color: string;
  sort_order: number;
  created_at?: string;
}

export interface CategoryMeta {
  id?: string;
  name: string;
  icon: LucideIcon;
  colorClass: string;
  hexColor: string;
}

export interface DefaultCategorySeed {
  type: CategoryType;
  name: string;
  icon: string;
  color: string;
  sort_order: number;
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

const DEFAULT_INCOME_NAMES = new Set([
  "Lương",
  "Doanh thu",
  "Thưởng",
  "Thu nợ",
  "Đầu tư",
]);

/**
 * Resolves the effective log type, handling legacy rows where `type` may be null.
 */
export function resolveLogType(log: DailyLog): LogType {
  if (
    log.type === "income" ||
    log.type === "expense" ||
    log.type === "moment"
  ) {
    return log.type;
  }
  if (
    (log.amount === null || Number(log.amount) <= 0) &&
    log.category === "Khoảnh khắc"
  ) {
    return "moment";
  }
  if (DEFAULT_INCOME_NAMES.has(log.category)) {
    return "income";
  }
  return "expense";
}
