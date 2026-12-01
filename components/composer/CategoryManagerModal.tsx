"use client";

import {
  CATEGORY_COLOR_OPTIONS,
  CATEGORY_ICON_OPTIONS,
  resolveColorByKey,
  resolveIconByKey,
} from "@/constants/categories";
import { createClient } from "@/lib/supabase/client";
import type { CategoryType, UserCategoryRow } from "@/types/snapspend";
import {
  ArrowDown,
  ArrowUp,
  Check,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Minus,
} from "lucide-react";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { toast } from "sonner";

interface CategoryManagerModalProps {
  open: boolean;
  userId: string;
  initialType: CategoryType;
  categories: UserCategoryRow[];
  onClose: () => void;
  onCategoriesChange: (next: UserCategoryRow[]) => void;
}

export function CategoryManagerModal({
  open,
  userId,
  initialType,
  categories,
  onClose,
  onCategoriesChange,
}: CategoryManagerModalProps) {
  const [activeType, setActiveType] = useState<CategoryType>(initialType);
  const [isEditMode, setIsEditMode] = useState(false);
  const [editingItem, setEditingItem] = useState<UserCategoryRow | null>(null);
  const [isFormOpen, setIsFormOpen] = useState(false);

  const [name, setName] = useState("");
  const [iconKey, setIconKey] = useState(CATEGORY_ICON_OPTIONS[0].key);
  const [colorKey, setColorKey] = useState(CATEGORY_COLOR_OPTIONS[0].key);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setActiveType(initialType);
      setIsEditMode(false);
      setEditingItem(null);
      setIsFormOpen(false);
      setName("");
      setIconKey(CATEGORY_ICON_OPTIONS[0].key);
      setColorKey(CATEGORY_COLOR_OPTIONS[0].key);
    }
  }, [open, initialType]);

  const filteredCategories = useMemo(
    () =>
      categories
        .filter((c) => c.type === activeType)
        .sort((a, b) => a.sort_order - b.sort_order),
    [categories, activeType],
  );

  if (!open) return null;

  function openAddForm() {
    setIsEditMode(false);
    setEditingItem(null);
    setName("");
    setIconKey(CATEGORY_ICON_OPTIONS[0].key);
    setColorKey(CATEGORY_COLOR_OPTIONS[0].key);
    setIsFormOpen(true);
  }

  function openEditForm(item: UserCategoryRow) {
    setEditingItem(item);
    setName(item.name);
    setIconKey(item.icon);
    setColorKey(item.color);
    setIsFormOpen(true);
  }

  function handleSwitchType(nextType: CategoryType) {
    setActiveType(nextType);
    setIsEditMode(false);
    setEditingItem(null);
    setIsFormOpen(false);
  }

  async function handleSaveForm(e: FormEvent) {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      toast.error("Vui lòng nhập tên danh mục.");
      return;
    }

    const duplicate = filteredCategories.some(
      (c) =>
        c.name.toLowerCase() === trimmed.toLowerCase() &&
        c.id !== editingItem?.id,
    );
    if (duplicate) {
      toast.error("Tên danh mục này đã tồn tại.");
      return;
    }

    setSaving(true);
    try {
      const supabase = createClient();

      if (editingItem) {
        const { data, error } = await supabase
          .from("user_categories")
          .update({
            name: trimmed,
            icon: iconKey,
            color: colorKey,
          })
          .eq("id", editingItem.id)
          .eq("user_id", userId)
          .select("*")
          .single();

        if (error || !data) {
          throw new Error("Không thể cập nhật danh mục.");
        }

        const updated = data as UserCategoryRow;
        onCategoriesChange(
          categories.map((c) => (c.id === updated.id ? updated : c)),
        );
        toast.success("Đã cập nhật danh mục!");
      } else {
        const maxOrder = filteredCategories.reduce(
          (max, c) => Math.max(max, c.sort_order ?? 0),
          -1,
        );
        const { data, error } = await supabase
          .from("user_categories")
          .insert({
            user_id: userId,
            type: activeType,
            name: trimmed,
            icon: iconKey,
            color: colorKey,
            sort_order: maxOrder + 1,
          })
          .select("*")
          .single();

        if (error || !data) {
          throw new Error("Không thể thêm danh mục mới.");
        }

        const created = data as UserCategoryRow;
        onCategoriesChange([...categories, created]);
        toast.success("Đã thêm danh mục mới!");
      }

      setIsFormOpen(false);
      setEditingItem(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Đã có lỗi xảy ra.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(item: UserCategoryRow) {
    if (filteredCategories.length <= 1) {
      toast.error("Cần giữ lại tối thiểu 1 danh mục.");
      return;
    }

    setBusyId(item.id);
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from("user_categories")
        .delete()
        .eq("id", item.id)
        .eq("user_id", userId);

      if (error) {
        throw new Error("Không thể xóa danh mục.");
      }

      onCategoriesChange(categories.filter((c) => c.id !== item.id));
      toast.success(`Đã xóa "${item.name}".`);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Không thể xóa danh mục.",
      );
    } finally {
      setBusyId(null);
    }
  }

  async function handleMove(index: number, direction: -1 | 1) {
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= filteredCategories.length) return;

    const current = filteredCategories[index];
    const swapWith = filteredCategories[targetIdx];
    const currentOrder = current.sort_order;
    const swapOrder =
      swapWith.sort_order === currentOrder
        ? currentOrder + direction
        : swapWith.sort_order;

    setBusyId(current.id);
    try {
      const supabase = createClient();
      const [{ error: err1 }, { error: err2 }] = await Promise.all([
        supabase
          .from("user_categories")
          .update({ sort_order: swapOrder })
          .eq("id", current.id)
          .eq("user_id", userId),
        supabase
          .from("user_categories")
          .update({ sort_order: currentOrder })
          .eq("id", swapWith.id)
          .eq("user_id", userId),
      ]);

      if (err1 || err2) {
        throw new Error("Không thể đổi thứ tự danh mục.");
      }

      onCategoriesChange(
        categories.map((c) => {
          if (c.id === current.id) return { ...c, sort_order: swapOrder };
          if (c.id === swapWith.id) return { ...c, sort_order: currentOrder };
          return c;
        }),
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Không thể đổi thứ tự.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Quản lý danh mục"
      className="fixed inset-0 z-50 flex justify-center bg-black/40 backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-120 h-dvh flex flex-col bg-slate-50/95 dark:bg-zinc-950/95 backdrop-blur-2xl pt-[calc(12px+env(safe-area-inset-top))] pb-safe">
        {/* Top iOS Navigation Bar */}
        <div className="px-4 pb-3 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => {
              if (isFormOpen) {
                setIsFormOpen(false);
                setEditingItem(null);
              } else {
                onClose();
              }
            }}
            aria-label="Quay lại"
            className="w-10 h-10 rounded-full bg-white/80 dark:bg-zinc-900/80 border border-slate-200/80 dark:border-white/10 shadow-sm flex items-center justify-center text-slate-700 dark:text-zinc-200 hover:text-slate-900 dark:hover:text-white shrink-0 cursor-pointer"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>

          <div
            role="tablist"
            aria-label="Loại danh mục"
            className="grid grid-cols-2 gap-1 p-1 rounded-full bg-white/80 dark:bg-zinc-900/80 border border-slate-200/80 dark:border-white/10 shadow-sm"
          >
            {(
              [
                { id: "expense", label: "Chi tiêu" },
                { id: "income", label: "Thu nhập" },
              ] as const
            ).map((tab) => {
              const active = activeType === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => handleSwitchType(tab.id)}
                  className={`rounded-full px-3.5 py-1.5 text-xs transition-all cursor-pointer ${
                    active
                      ? "bg-blue-600 dark:bg-blue-500 text-white font-bold shadow-xs"
                      : "text-slate-500 dark:text-zinc-400 font-semibold hover:text-slate-900 dark:hover:text-white"
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {isFormOpen ? (
            <div className="w-16 shrink-0" aria-hidden="true" />
          ) : (
            <button
              type="button"
              onClick={() => setIsEditMode((prev) => !prev)}
              className={`h-9 px-3.5 rounded-full text-xs font-semibold border shadow-sm transition-colors shrink-0 cursor-pointer ${
                isEditMode
                  ? "bg-blue-600 dark:bg-blue-500 text-white border-transparent"
                  : "bg-white/80 dark:bg-zinc-900/80 border-slate-200/80 dark:border-white/10 text-blue-600 dark:text-blue-400"
              }`}
            >
              {isEditMode ? "Xong" : "Chỉnh sửa"}
            </button>
          )}
        </div>

        {/* Scrollable iOS Grouped Content */}
        <div className="flex-1 overflow-y-auto px-4 pb-8 space-y-4">
          {isFormOpen ? (
            <form
              onSubmit={handleSaveForm}
              className="rounded-2xl bg-white/80 dark:bg-zinc-900/70 backdrop-blur-xl border border-slate-200/80 dark:border-white/10 shadow-sm p-4 space-y-4"
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-slate-900 dark:text-white">
                  {editingItem ? "Chỉnh sửa danh mục" : "Thêm danh mục"}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setIsFormOpen(false);
                    setEditingItem(null);
                  }}
                  className="text-xs font-semibold text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                >
                  Hủy
                </button>
              </div>

              <div>
                <label
                  htmlFor="cat-name-input"
                  className="block text-xs font-semibold text-slate-500 dark:text-zinc-400 mb-1.5"
                >
                  Tên danh mục
                </label>
                <input
                  id="cat-name-input"
                  type="text"
                  maxLength={30}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ví dụ: Cà phê, Gym, Freelance..."
                  className="w-full h-11 px-3.5 rounded-xl bg-slate-50 dark:bg-zinc-950 border border-slate-200/80 dark:border-white/10 text-base text-slate-900 dark:text-white focus:outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <span className="block text-xs font-semibold text-slate-500 dark:text-zinc-400 mb-2">
                  Màu sắc
                </span>
                <div className="flex flex-wrap items-center gap-2.5">
                  {CATEGORY_COLOR_OPTIONS.map((c) => {
                    const selected = colorKey === c.key;
                    return (
                      <button
                        key={c.key}
                        type="button"
                        onClick={() => setColorKey(c.key)}
                        aria-label={c.label}
                        className={`w-7 h-7 rounded-full ${c.dotClass} flex items-center justify-center transition-transform cursor-pointer ${
                          selected
                            ? "scale-110 ring-2 ring-offset-2 ring-blue-600 dark:ring-blue-400 dark:ring-offset-zinc-900"
                            : "opacity-80 hover:opacity-100"
                        }`}
                      >
                        {selected && (
                          <Check
                            className="w-3.5 h-3.5 text-white"
                            strokeWidth={3}
                          />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <span className="block text-xs font-semibold text-slate-500 dark:text-zinc-400 mb-2">
                  Biểu tượng
                </span>
                <div className="grid grid-cols-7 gap-1.5">
                  {CATEGORY_ICON_OPTIONS.map((opt) => {
                    const Icon = opt.icon;
                    const selected = iconKey === opt.key;
                    const activeColor = resolveColorByKey(colorKey).colorClass;
                    return (
                      <button
                        key={opt.key}
                        type="button"
                        onClick={() => setIconKey(opt.key)}
                        title={opt.label}
                        aria-label={opt.label}
                        className={`h-10 rounded-xl flex items-center justify-center transition-all cursor-pointer ${
                          selected
                            ? "bg-blue-500/15 border-[1.5px] border-blue-600 dark:border-blue-500"
                            : "bg-slate-50/80 dark:bg-zinc-950/60 border border-slate-200/70 dark:border-white/10 hover:border-blue-400"
                        }`}
                      >
                        <Icon
                          className={`w-5 h-5 ${
                            selected
                              ? activeColor
                              : "text-slate-600 dark:text-zinc-300"
                          }`}
                        />
                      </button>
                    );
                  })}
                </div>
              </div>

              <button
                type="submit"
                disabled={saving}
                className="w-full h-11 rounded-full bg-blue-600 hover:bg-blue-700 dark:bg-blue-500 dark:hover:bg-blue-600 disabled:opacity-60 text-white text-sm font-semibold flex items-center justify-center gap-1.5 cursor-pointer shadow-md shadow-blue-500/20"
              >
                {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                {editingItem ? "Lưu thay đổi" : "Thêm danh mục"}
              </button>
            </form>
          ) : (
            <>
              {/* Separated Top Action Card */}
              <button
                type="button"
                onClick={openAddForm}
                className="w-full rounded-2xl bg-white/80 dark:bg-zinc-900/70 backdrop-blur-xl border border-slate-200/80 dark:border-white/10 shadow-sm px-4 py-3.5 flex items-center justify-between text-left hover:bg-white dark:hover:bg-zinc-900 transition-colors cursor-pointer"
              >
                <span className="text-sm font-semibold text-blue-600 dark:text-blue-400">
                  Thêm danh mục
                </span>
                <ChevronRight className="w-4 h-4 text-slate-400 dark:text-zinc-500" />
              </button>

              {/* Grouped iOS Settings List */}
              <div className="rounded-2xl bg-white/80 dark:bg-zinc-900/70 backdrop-blur-xl border border-slate-200/80 dark:border-white/10 shadow-sm divide-y divide-slate-200/60 dark:divide-white/10 overflow-hidden">
                {filteredCategories.map((item, idx) => {
                  const Icon = resolveIconByKey(item.icon);
                  const colorOpt = resolveColorByKey(item.color);
                  const isBusy = busyId === item.id;
                  const canDelete = filteredCategories.length > 1;

                  return (
                    <div
                      key={item.id}
                      onClick={() => {
                        if (!isEditMode) openEditForm(item);
                      }}
                      className={`px-4 py-3 flex items-center justify-between gap-3 ${
                        !isEditMode
                          ? "hover:bg-slate-100/60 dark:hover:bg-zinc-800/50 cursor-pointer"
                          : ""
                      } transition-colors`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        {isEditMode && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              void handleDelete(item);
                            }}
                            disabled={isBusy || !canDelete}
                            aria-label={`Xóa ${item.name}`}
                            className="w-6 h-6 rounded-full bg-rose-500 text-white flex items-center justify-center shrink-0 disabled:opacity-35 disabled:pointer-events-none cursor-pointer"
                          >
                            {isBusy ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Minus className="w-3.5 h-3.5" strokeWidth={3} />
                            )}
                          </button>
                        )}
                        <Icon
                          className={`w-5 h-5 shrink-0 ${colorOpt.colorClass}`}
                        />
                        <span className="text-sm font-medium text-slate-900 dark:text-white truncate">
                          {item.name}
                        </span>
                      </div>

                      {isEditMode ? (
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => void handleMove(idx, -1)}
                            disabled={isBusy || idx === 0}
                            aria-label={`Đưa ${item.name} lên`}
                            className="w-7 h-7 rounded-lg bg-slate-100 dark:bg-zinc-800 text-slate-600 dark:text-zinc-300 flex items-center justify-center disabled:opacity-30 cursor-pointer"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleMove(idx, 1)}
                            disabled={
                              isBusy || idx === filteredCategories.length - 1
                            }
                            aria-label={`Đưa ${item.name} xuống`}
                            className="w-7 h-7 rounded-lg bg-slate-100 dark:bg-zinc-800 text-slate-600 dark:text-zinc-300 flex items-center justify-center disabled:opacity-30 cursor-pointer"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ) : (
                        <ChevronRight className="w-4 h-4 text-slate-400 dark:text-zinc-500 shrink-0" />
                      )}
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
