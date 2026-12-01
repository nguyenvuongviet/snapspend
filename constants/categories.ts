import type {
  CategoryColorOption,
  CategoryIconOption,
  CategoryMeta,
  DefaultCategorySeed,
  UserCategoryRow,
} from "@/types/snapspend";
import type { LucideIcon } from "lucide-react";
import {
  Award,
  Briefcase,
  Camera,
  Car,
  ChefHat,
  Coffee,
  CreditCard,
  Dumbbell,
  Fuel,
  Gamepad2,
  Gift,
  GraduationCap,
  HandCoins,
  HeartPulse,
  Home,
  LineChart,
  MoreHorizontal,
  PawPrint,
  PiggyBank,
  Plane,
  Receipt,
  Shirt,
  ShoppingBag,
  Smartphone,
  TrendingUp,
  Utensils,
  Wallet,
  Wifi,
  Zap,
} from "lucide-react";

export const CATEGORY_ICON_OPTIONS: CategoryIconOption[] = [
  { key: "utensils", label: "Ăn uống", icon: Utensils },
  { key: "coffee", label: "Cà phê", icon: Coffee },
  { key: "chef-hat", label: "Tự nấu", icon: ChefHat },
  { key: "home", label: "Nhà cửa", icon: Home },
  { key: "zap", label: "Điện nước", icon: Zap },
  { key: "car", label: "Đi lại", icon: Car },
  { key: "fuel", label: "Xăng xe", icon: Fuel },
  { key: "shopping-bag", label: "Mua sắm", icon: ShoppingBag },
  { key: "shirt", label: "Quần áo", icon: Shirt },
  { key: "smartphone", label: "Điện thoại", icon: Smartphone },
  { key: "wifi", label: "Internet", icon: Wifi },
  { key: "gamepad-2", label: "Giải trí", icon: Gamepad2 },
  { key: "plane", label: "Du lịch", icon: Plane },
  { key: "heart-pulse", label: "Y tế", icon: HeartPulse },
  { key: "graduation-cap", label: "Giáo dục", icon: GraduationCap },
  { key: "dumbbell", label: "Thể thao", icon: Dumbbell },
  { key: "paw-print", label: "Thú cưng", icon: PawPrint },
  { key: "gift", label: "Quà tặng", icon: Gift },
  { key: "piggy-bank", label: "Tiết kiệm", icon: PiggyBank },
  { key: "briefcase", label: "Công việc", icon: Briefcase },
  { key: "trending-up", label: "Doanh thu", icon: TrendingUp },
  { key: "award", label: "Thưởng", icon: Award },
  { key: "line-chart", label: "Đầu tư", icon: LineChart },
  { key: "wallet", label: "Ví tiền", icon: Wallet },
  { key: "receipt", label: "Hóa đơn", icon: Receipt },
  { key: "hand-coins", label: "Cho vay", icon: HandCoins },
  { key: "credit-card", label: "Thẻ", icon: CreditCard },
  { key: "more-horizontal", label: "Khác", icon: MoreHorizontal },
];

export const CATEGORY_COLOR_OPTIONS: CategoryColorOption[] = [
  {
    key: "orange",
    label: "Cam",
    colorClass: "text-orange-400",
    dotClass: "bg-orange-500",
    hexColor: "#fb923c",
  },
  {
    key: "emerald",
    label: "Ngọc",
    colorClass: "text-emerald-400",
    dotClass: "bg-emerald-500",
    hexColor: "#34d399",
  },
  {
    key: "sky",
    label: "Xanh trời",
    colorClass: "text-sky-400",
    dotClass: "bg-sky-500",
    hexColor: "#38bdf8",
  },
  {
    key: "pink",
    label: "Hồng",
    colorClass: "text-pink-400",
    dotClass: "bg-pink-500",
    hexColor: "#f472b6",
  },
  {
    key: "blue",
    label: "Xanh dương",
    colorClass: "text-blue-400",
    dotClass: "bg-blue-500",
    hexColor: "#60a5fa",
  },
  {
    key: "indigo",
    label: "Chàm",
    colorClass: "text-indigo-400",
    dotClass: "bg-indigo-500",
    hexColor: "#818cf8",
  },
  {
    key: "purple",
    label: "Tím",
    colorClass: "text-purple-400",
    dotClass: "bg-purple-500",
    hexColor: "#c084fc",
  },
  {
    key: "amber",
    label: "Vàng hổ phách",
    colorClass: "text-amber-400",
    dotClass: "bg-amber-500",
    hexColor: "#fbbf24",
  },
  {
    key: "rose",
    label: "Đỏ hồng",
    colorClass: "text-rose-400",
    dotClass: "bg-rose-500",
    hexColor: "#fb7185",
  },
  {
    key: "slate",
    label: "Xám",
    colorClass: "text-slate-400",
    dotClass: "bg-slate-500",
    hexColor: "#94a3b8",
  },
];

// 11 default expense categories (slot 12 in the 3x4 grid is reserved for "Tùy chỉnh >")
export const DEFAULT_EXPENSE_SEEDS: DefaultCategorySeed[] = [
  {
    type: "expense",
    name: "Ăn uống ngoài",
    icon: "utensils",
    color: "orange",
    sort_order: 0,
  },
  {
    type: "expense",
    name: "Tự nấu",
    icon: "chef-hat",
    color: "emerald",
    sort_order: 1,
  },
  {
    type: "expense",
    name: "Sinh hoạt",
    icon: "home",
    color: "sky",
    sort_order: 2,
  },
  {
    type: "expense",
    name: "Mua sắm",
    icon: "shopping-bag",
    color: "pink",
    sort_order: 3,
  },
  {
    type: "expense",
    name: "Đi lại",
    icon: "car",
    color: "blue",
    sort_order: 4,
  },
  {
    type: "expense",
    name: "Viễn thông",
    icon: "smartphone",
    color: "indigo",
    sort_order: 5,
  },
  {
    type: "expense",
    name: "Đi chơi",
    icon: "gamepad-2",
    color: "purple",
    sort_order: 6,
  },
  {
    type: "expense",
    name: "Nhà + điện nước",
    icon: "zap",
    color: "amber",
    sort_order: 7,
  },
  {
    type: "expense",
    name: "Giáo dục + Y tế",
    icon: "heart-pulse",
    color: "rose",
    sort_order: 8,
  },
  {
    type: "expense",
    name: "Cho nợ",
    icon: "hand-coins",
    color: "purple",
    sort_order: 9,
  },
  {
    type: "expense",
    name: "Tiết kiệm",
    icon: "piggy-bank",
    color: "sky",
    sort_order: 10,
  },
];

export const DEFAULT_INCOME_SEEDS: DefaultCategorySeed[] = [
  {
    type: "income",
    name: "Lương",
    icon: "briefcase",
    color: "sky",
    sort_order: 0,
  },
  {
    type: "income",
    name: "Doanh thu",
    icon: "trending-up",
    color: "blue",
    sort_order: 1,
  },
  {
    type: "income",
    name: "Thưởng",
    icon: "gift",
    color: "purple",
    sort_order: 2,
  },
  {
    type: "income",
    name: "Thu nợ",
    icon: "wallet",
    color: "emerald",
    sort_order: 3,
  },
  {
    type: "income",
    name: "Đầu tư",
    icon: "line-chart",
    color: "indigo",
    sort_order: 4,
  },
];

export function resolveIconByKey(key: string): LucideIcon {
  return (
    CATEGORY_ICON_OPTIONS.find((opt) => opt.key === key)?.icon ?? MoreHorizontal
  );
}

export function resolveColorByKey(key: string): CategoryColorOption {
  return (
    CATEGORY_COLOR_OPTIONS.find((opt) => opt.key === key) ??
    CATEGORY_COLOR_OPTIONS[CATEGORY_COLOR_OPTIONS.length - 1]
  );
}

export function userCategoryToMeta(row: UserCategoryRow): CategoryMeta {
  const colorOpt = resolveColorByKey(row.color);
  return {
    id: row.id,
    name: row.name,
    icon: resolveIconByKey(row.icon),
    colorClass: colorOpt.colorClass,
    hexColor: colorOpt.hexColor,
  };
}

export const EXPENSE_CATEGORY_LIST: CategoryMeta[] = DEFAULT_EXPENSE_SEEDS.map(
  (s) => ({
    name: s.name,
    icon: resolveIconByKey(s.icon),
    colorClass: resolveColorByKey(s.color).colorClass,
    hexColor: resolveColorByKey(s.color).hexColor,
  }),
);

export const INCOME_CATEGORY_LIST: CategoryMeta[] = DEFAULT_INCOME_SEEDS.map(
  (s) => ({
    name: s.name,
    icon: resolveIconByKey(s.icon),
    colorClass: resolveColorByKey(s.color).colorClass,
    hexColor: resolveColorByKey(s.color).hexColor,
  }),
);

export const MOMENT_CATEGORY: CategoryMeta = {
  name: "Khoảnh khắc",
  icon: Camera,
  colorClass: "text-blue-400",
  hexColor: "#60a5fa",
};

const ALL_DEFAULT_CATEGORIES: CategoryMeta[] = [
  ...EXPENSE_CATEGORY_LIST,
  ...INCOME_CATEGORY_LIST,
  MOMENT_CATEGORY,
];

export function getCategoryMeta(
  name: string,
  customCategories?: UserCategoryRow[],
): CategoryMeta {
  if (customCategories && customCategories.length > 0) {
    const matched = customCategories.find((c) => c.name === name);
    if (matched) return userCategoryToMeta(matched);
  }
  return (
    ALL_DEFAULT_CATEGORIES.find((c) => c.name === name) ?? {
      name,
      icon: MoreHorizontal,
      colorClass: "text-slate-400",
      hexColor: "#94a3b8",
    }
  );
}
