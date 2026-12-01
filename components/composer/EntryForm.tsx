"use client";

import { CalculatorKeypad } from "@/components/composer/CalculatorKeypad";
import {
  LocketCameraModal,
  type CapturedWebPResult,
} from "@/components/photos/LocketCameraModal";
import {
  EXPENSE_CATEGORY_LIST,
  INCOME_CATEGORY_LIST,
  userCategoryToMeta,
} from "@/constants/categories";
import {
  evaluateExpression,
  formatExpressionDisplay,
  hasOperator,
} from "@/lib/calculator";
import {
  extractReceiptStoragePath,
  formatAmountInput,
  formatDateWithWeekday,
  parseAmountInput,
  parseLocalYmd,
  toLocalYmd,
} from "@/lib/format";
import { getFastUserId } from "@/lib/supabase/auth";
import { createClient } from "@/lib/supabase/client";
import {
  resolveLogType,
  type DailyLog,
  type UserCategoryRow,
} from "@/types/snapspend";
import {
  Calendar,
  Camera,
  ChevronLeft,
  ChevronRight,
  Plus,
  X,
} from "lucide-react";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import { toast } from "sonner";

export type MoneyEntryType = "expense" | "income";

interface EntryFormProps {
  userId: string | null;
  categories?: UserCategoryRow[];
  initialNowIso: string;
  initialDateYmd?: string;
  latestPhotoUrl?: string | null;
  editingLog?: DailyLog | null;
  inSheet?: boolean;
  headerLeft?: ReactNode;
  onOpenCategoryManager?: (type: MoneyEntryType) => void;
  onSaved: (log: DailyLog, isEdit: boolean) => void;
  onSyncComplete?: (
    targetId: string,
    realLog: DailyLog | null,
    isEdit: boolean,
    fallbackLog?: DailyLog,
  ) => void;
}

const QUICK_ADD_AMOUNTS = [
  { label: "+10k", value: 10_000 },
  { label: "+20k", value: 20_000 },
  { label: "+50k", value: 50_000 },
  { label: "+100k", value: 100_000 },
  { label: "+500k", value: 500_000 },
] as const;

const GLASS_CARD =
  "bg-white/75 dark:bg-zinc-900/65 backdrop-blur-xl border border-slate-200/80 dark:border-white/10 shadow-sm";

const ICE_BLUE_TINT =
  "bg-blue-500/10 dark:bg-blue-400/15 border border-blue-500/25 dark:border-blue-400/25 backdrop-blur-md shadow-sm";

export function EntryForm({
  userId,
  categories,
  initialNowIso,
  initialDateYmd,
  latestPhotoUrl = null,
  editingLog = null,
  inSheet = false,
  headerLeft,
  onOpenCategoryManager,
  onSaved,
  onSyncComplete,
}: EntryFormProps) {
  const dateInputRef = useRef<HTMLInputElement | null>(null);
  const zoomDialogRef = useRef<HTMLDialogElement | null>(null);

  const expenseCategoryList = useMemo(() => {
    const custom = categories
      ?.filter((c) => c.type === "expense")
      .sort((a, b) => a.sort_order - b.sort_order);
    return custom && custom.length > 0
      ? custom.map(userCategoryToMeta)
      : EXPENSE_CATEGORY_LIST;
  }, [categories]);

  const incomeCategoryList = useMemo(() => {
    const custom = categories
      ?.filter((c) => c.type === "income")
      .sort((a, b) => a.sort_order - b.sort_order);
    return custom && custom.length > 0
      ? custom.map(userCategoryToMeta)
      : INCOME_CATEGORY_LIST;
  }, [categories]);

  const [entryType, setEntryType] = useState<MoneyEntryType>("expense");
  const [selectedDate, setSelectedDate] = useState<string>(
    () => initialDateYmd ?? initialNowIso.slice(0, 10),
  );
  const [amountText, setAmountText] = useState("");
  const [expression, setExpression] = useState("");
  const [keypadOpen, setKeypadOpen] = useState(false);
  const [category, setCategory] = useState<string>(expenseCategoryList[0].name);
  const [note, setNote] = useState("");

  const [compressedFile, setCompressedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [existingImageUrl, setExistingImageUrl] = useState<string | null>(null);
  const [cameraModalOpen, setCameraModalOpen] = useState(false);
  const [zoomOpen, setZoomOpen] = useState(false);

  const isEditMode = Boolean(editingLog);
  const isInlineSubmit = isEditMode || inSheet;

  useEffect(() => {
    setCompressedFile(null);
    setPreviewUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });

    if (editingLog) {
      const resolved = resolveLogType(editingLog);
      const tabType: MoneyEntryType =
        resolved === "income" ? "income" : "expense";
      setEntryType(tabType);
      setSelectedDate(toLocalYmd(new Date(editingLog.created_at)));
      const initialAmount =
        editingLog.amount !== null && Number(editingLog.amount) > 0
          ? String(Math.round(Number(editingLog.amount)))
          : "";
      setExpression(initialAmount);
      setAmountText(initialAmount ? formatAmountInput(initialAmount) : "");
      setKeypadOpen(false);
      const validList =
        tabType === "income" ? incomeCategoryList : expenseCategoryList;
      const hasValidCat = validList.some((c) => c.name === editingLog.category);
      setCategory(hasValidCat ? editingLog.category : validList[0].name);
      setNote(editingLog.note ?? "");
      setExistingImageUrl(editingLog.image_url ?? null);
    } else {
      setEntryType("expense");
      setSelectedDate(initialDateYmd ?? toLocalYmd(new Date()));
      setExpression("");
      setAmountText("");
      setKeypadOpen(false);
      setCategory(expenseCategoryList[0].name);
      setNote("");
      setExistingImageUrl(null);
    }
  }, [
    editingLog,
    initialNowIso,
    initialDateYmd,
    expenseCategoryList,
    incomeCategoryList,
  ]);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  useEffect(() => {
    const dialog = zoomDialogRef.current;
    if (!dialog) return;
    if (zoomOpen) {
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) {
      dialog.close();
    }
  }, [zoomOpen]);

  function handleEntryTypeChange(nextType: MoneyEntryType) {
    setEntryType(nextType);
    setCategory(
      nextType === "income"
        ? incomeCategoryList[0].name
        : expenseCategoryList[0].name,
    );
  }

  function shiftDate(days: number) {
    const d = parseLocalYmd(selectedDate);
    d.setDate(d.getDate() + days);
    setSelectedDate(toLocalYmd(d));
  }

  function handleOpenDatePicker() {
    const input = dateInputRef.current;
    if (!input) return;
    if (typeof input.showPicker === "function") {
      input.showPicker();
    } else {
      input.click();
    }
  }

  function handleExpressionChange(nextExpr: string) {
    setExpression(nextExpr);
    if (!nextExpr) {
      setAmountText("");
      return;
    }
    const evaluated = evaluateExpression(nextExpr);
    if (evaluated === null) {
      setAmountText("");
    } else {
      setAmountText(evaluated > 0 ? formatAmountInput(String(evaluated)) : "0");
    }
  }

  function handleKeypadDone() {
    if (expression) {
      const evaluated = evaluateExpression(expression);
      if (evaluated === null) {
        toast.error("Không thể chia cho 0.");
        setKeypadOpen(false);
        return;
      }
      const nextStr = evaluated > 0 ? String(evaluated) : "";
      setExpression(nextStr);
      setAmountText(nextStr ? formatAmountInput(nextStr) : "");
    }
    setKeypadOpen(false);
  }

  function handleQuickAdd(delta: number) {
    const current =
      (expression ? evaluateExpression(expression) : null) ??
      parseAmountInput(amountText) ??
      0;
    const next = current + delta;
    setExpression(String(next));
    setAmountText(formatAmountInput(String(next)));
  }

  function handleCaptured(result: CapturedWebPResult) {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setCompressedFile(result.file);
    setPreviewUrl(result.previewUrl);
    if (result.caption?.trim()) {
      setNote(result.caption.trim());
    }
  }

  function handleRemoveImage() {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setCompressedFile(null);
    setPreviewUrl(null);
    setExistingImageUrl(null);
  }

  function buildCreatedAtIso(): string {
    if (
      editingLog &&
      selectedDate === toLocalYmd(new Date(editingLog.created_at))
    ) {
      return editingLog.created_at;
    }
    const now = new Date();
    if (selectedDate === toLocalYmd(now)) {
      return now.toISOString();
    }
    const chosen = parseLocalYmd(selectedDate);
    chosen.setHours(
      now.getHours(),
      now.getMinutes(),
      now.getSeconds(),
      now.getMilliseconds(),
    );
    return chosen.toISOString();
  }

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();

    const evaluated = expression ? evaluateExpression(expression) : null;
    if (expression && evaluated === null) {
      toast.error("Biểu thức không hợp lệ (không thể chia cho 0).");
      return;
    }

    const parsedAmount =
      evaluated !== null && evaluated > 0
        ? evaluated
        : parseAmountInput(amountText);
    if (parsedAmount === null || parsedAmount <= 0) {
      toast.error("Vui lòng nhập số tiền hợp lệ.");
      return;
    }

    const fileToUpload = compressedFile;
    const localPreviewUrl = previewUrl;
    const prevExistingImageUrl = existingImageUrl;
    const createdAtIso = buildCreatedAtIso();
    const trimmedNote = note.trim() || null;

    if (editingLog) {
      const originalLog = editingLog;
      const optimisticUpdated: DailyLog = {
        ...originalLog,
        type: entryType,
        amount: parsedAmount,
        category,
        note: trimmedNote,
        image_url: localPreviewUrl ?? prevExistingImageUrl,
        created_at: createdAtIso,
      };

      // Optimistic 0ms UI update
      onSaved(optimisticUpdated, true);

      void (async () => {
        let newlyUploadedPath: string | null = null;
        try {
          const uid = userId ?? (await getFastUserId());
          const supabase = createClient();
          let finalImageUrl: string | null = prevExistingImageUrl;

          if (fileToUpload) {
            const randomSuffix = Math.random().toString(36).slice(2, 8);
            const filePath = `${uid}/${Date.now()}-${randomSuffix}.webp`;

            const { error: uploadError } = await supabase.storage
              .from("receipts")
              .upload(filePath, fileToUpload, {
                contentType: "image/webp",
                upsert: false,
              });

            if (uploadError) {
              throw new Error("Tải ảnh lên thất bại.");
            }

            newlyUploadedPath = filePath;
            const { data: publicUrlData } = supabase.storage
              .from("receipts")
              .getPublicUrl(filePath);
            finalImageUrl = publicUrlData.publicUrl;
          }

          const { data, error } = await supabase
            .from("daily_logs")
            .update({
              type: entryType,
              amount: parsedAmount,
              category,
              note: trimmedNote,
              image_url: finalImageUrl,
              created_at: createdAtIso,
            })
            .eq("id", originalLog.id)
            .eq("user_id", uid)
            .select("*")
            .single();

          if (error || !data) {
            if (newlyUploadedPath) {
              await supabase.storage.from("receipts").remove([newlyUploadedPath]);
            }
            throw new Error("Không thể cập nhật, vui lòng thử lại.");
          }

          if (originalLog.image_url && originalLog.image_url !== finalImageUrl) {
            const oldPath = extractReceiptStoragePath(originalLog.image_url);
            if (oldPath) {
              await supabase.storage.from("receipts").remove([oldPath]);
            }
          }

          onSyncComplete?.(originalLog.id, data as DailyLog, true);
        } catch (err) {
          onSyncComplete?.(originalLog.id, null, true, originalLog);
          toast.error(
            err instanceof Error
              ? err.message
              : "Không thể cập nhật, vui lòng thử lại.",
          );
        } finally {
          if (localPreviewUrl) URL.revokeObjectURL(localPreviewUrl);
        }
      })();
      return;
    }

    // Optimistic 0ms Create
    const tempId = `temp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const optimisticLog: DailyLog = {
      id: tempId,
      user_id: userId ?? "pending",
      type: entryType,
      amount: parsedAmount,
      category,
      note: trimmedNote,
      image_url: localPreviewUrl,
      created_at: createdAtIso,
    };

    // Reset form & notify parent immediately without waiting for network
    setExpression("");
    setAmountText("");
    setNote("");
    setCompressedFile(null);
    setPreviewUrl(null);
    setExistingImageUrl(null);
    onSaved(optimisticLog, false);

    void (async () => {
      let newlyUploadedPath: string | null = null;
      try {
        const uid = userId ?? (await getFastUserId());
        const supabase = createClient();
        let finalImageUrl: string | null = null;

        if (fileToUpload) {
          const randomSuffix = Math.random().toString(36).slice(2, 8);
          const filePath = `${uid}/${Date.now()}-${randomSuffix}.webp`;

          const { error: uploadError } = await supabase.storage
            .from("receipts")
            .upload(filePath, fileToUpload, {
              contentType: "image/webp",
              upsert: false,
            });

          if (uploadError) {
            throw new Error("Tải ảnh lên thất bại.");
          }

          newlyUploadedPath = filePath;
          const { data: publicUrlData } = supabase.storage
            .from("receipts")
            .getPublicUrl(filePath);
          finalImageUrl = publicUrlData.publicUrl;
        }

        const { data, error } = await supabase
          .from("daily_logs")
          .insert({
            user_id: uid,
            type: entryType,
            amount: parsedAmount,
            category,
            note: trimmedNote,
            image_url: finalImageUrl,
            created_at: createdAtIso,
          })
          .select("*")
          .single();

        if (error || !data) {
          if (newlyUploadedPath) {
            await supabase.storage.from("receipts").remove([newlyUploadedPath]);
          }
          throw new Error("Không thể lưu, vui lòng thử lại.");
        }

        onSyncComplete?.(tempId, data as DailyLog, false);
      } catch (err) {
        onSyncComplete?.(tempId, null, false);
        toast.error(
          err instanceof Error
            ? err.message
            : "Không thể lưu, vui lòng thử lại.",
        );
      } finally {
        if (localPreviewUrl) URL.revokeObjectURL(localPreviewUrl);
      }
    })();
  }

  const activeCategoryList =
    entryType === "income" ? incomeCategoryList : expenseCategoryList;
  const activePreviewUrl = previewUrl ?? existingImageUrl;

  const segmentedPill = (
    <div
      role="tablist"
      aria-label="Loại giao dịch"
      className="w-fit mx-auto min-w-54 grid grid-cols-2 gap-1 p-1 rounded-full bg-white/80 dark:bg-zinc-900/80 backdrop-blur-md border border-slate-200/80 dark:border-white/10 shadow-sm"
    >
      {(
        [
          { id: "expense", label: "Tiền chi" },
          { id: "income", label: "Tiền thu" },
        ] as const
      ).map((item) => {
        const active = entryType === item.id;
        return (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => handleEntryTypeChange(item.id)}
            className={`rounded-full px-5 py-1.5 text-xs transition-all cursor-pointer ${
              active
                ? "bg-blue-600 dark:bg-blue-500 text-white font-bold shadow-xs"
                : "text-slate-500 dark:text-zinc-400 font-semibold hover:text-slate-900 dark:hover:text-zinc-50"
            }`}
          >
            {item.label}
          </button>
        );
      })}
    </div>
  );

  return (
    <>
      <form
        suppressHydrationWarning
        onSubmit={handleSubmit}
        className={`space-y-2 ${isInlineSubmit ? "" : "pb-24"}`}
      >
        {/* Top Row: Centered Compact Pill (with optional Close button in Sheet mode) */}
        {headerLeft ? (
          <div className="flex items-center justify-between gap-2 pb-0.5">
            {headerLeft}
            {segmentedPill}
            <div className="w-9 shrink-0" aria-hidden="true" />
          </div>
        ) : (
          <div className="flex justify-center">{segmentedPill}</div>
        )}

        {/* Date Bar (Ice Blue Tint, min-h-12, 15px font-semibold) */}
        <div
          className={`flex items-center justify-between min-h-12 px-3 rounded-2xl ${ICE_BLUE_TINT}`}
        >
          <button
            type="button"
            onClick={() => shiftDate(-1)}
            aria-label="Lùi 1 ngày"
            className="w-9 h-9 rounded-xl flex items-center justify-center text-blue-600 dark:text-blue-400 hover:bg-blue-500/15 transition-colors cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          <div className="relative flex items-center">
            <button
              type="button"
              onClick={handleOpenDatePicker}
              className="flex items-center gap-2 px-3 py-1.5 rounded-xl text-[15px] font-semibold text-slate-900 dark:text-white hover:bg-blue-500/10 transition-colors cursor-pointer"
            >
              <Calendar className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              <span>{formatDateWithWeekday(selectedDate)}</span>
            </button>
            <input
              suppressHydrationWarning
              ref={dateInputRef}
              type="date"
              aria-label="Chọn ngày"
              value={selectedDate}
              onChange={(e) => {
                if (e.target.value) setSelectedDate(e.target.value);
              }}
              className="sr-only"
            />
          </div>

          <button
            type="button"
            onClick={() => shiftDate(1)}
            aria-label="Tiến 1 ngày"
            className="w-9 h-9 rounded-xl flex items-center justify-center text-blue-600 dark:text-blue-400 hover:bg-blue-500/15 transition-colors cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        {/* Note Input (min-h-12, 16px) + Round Camera Icon / Thumbnail (w-12 h-12) */}
        <div className="flex items-center gap-2">
          <div className="flex-1">
            <label
              htmlFor={isEditMode ? "edit-note" : "entry-note"}
              className="sr-only"
            >
              Ghi chú
            </label>
            <input
              suppressHydrationWarning
              id={isEditMode ? "edit-note" : "entry-note"}
              name="note"
              type="text"
              maxLength={200}
              enterKeyHint="next"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Ghi chú (ví dụ: ăn trưa, xăng xe)..."
              className={`snap-input w-full min-h-12 px-4 rounded-2xl text-base transition-colors ${GLASS_CARD}`}
            />
          </div>

          {activePreviewUrl ? (
            <div className="relative shrink-0">
              <button
                type="button"
                onClick={() => setZoomOpen(true)}
                aria-label="Xem ảnh đính kèm"
                className="w-12 h-12 rounded-2xl overflow-hidden border border-slate-200/80 dark:border-white/15 shadow-sm block cursor-zoom-in"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={activePreviewUrl}
                  alt="Ảnh bill"
                  className="w-full h-full object-cover"
                />
              </button>
              <button
                type="button"
                onClick={handleRemoveImage}
                aria-label="Gỡ ảnh đính kèm"
                className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-rose-600 text-white flex items-center justify-center shadow cursor-pointer"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setCameraModalOpen(true)}
              aria-label="Chụp hoặc chọn ảnh bill"
              className={`w-12 h-12 rounded-full text-blue-600 dark:text-blue-400 hover:border-blue-500 flex items-center justify-center shrink-0 transition-colors cursor-pointer ${GLASS_CARD}`}
            >
              <Camera className="w-5 h-5" />
            </button>
          )}
        </div>

        {/* Highlighted Amount Box (Ice Blue Tint, fixed h-[62px]) + Quick-Add Pills */}
        <div className="space-y-1.5">
          <div
            onClick={() => setKeypadOpen(true)}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                setKeypadOpen(true);
              }
            }}
            className={`h-15.5 px-4 rounded-2xl flex items-center justify-between gap-2 transition-colors cursor-pointer ${ICE_BLUE_TINT} ${
              keypadOpen ? "ring-2 ring-blue-500/40" : ""
            }`}
          >
            <label
              htmlFor={isEditMode ? "edit-amount" : "entry-amount"}
              className="text-xs font-semibold text-slate-700 dark:text-zinc-200 shrink-0 pointer-events-none"
            >
              {entryType === "income" ? "Tiền thu" : "Tiền chi"}
            </label>
            <div className="flex flex-col items-end flex-1 min-w-0">
              {hasOperator(expression) && (
                <span className="text-[11px] font-medium text-slate-500 dark:text-zinc-400 tabular-nums truncate max-w-full">
                  {formatExpressionDisplay(expression)}
                </span>
              )}
              <div className="relative flex items-center w-full justify-end">
                <input
                  suppressHydrationWarning
                  id={isEditMode ? "edit-amount" : "entry-amount"}
                  name="amount"
                  type="text"
                  readOnly
                  inputMode="none"
                  value={amountText}
                  placeholder="0"
                  className="snap-amount-input w-full bg-transparent text-right text-3xl font-extrabold tracking-tight tabular-nums pr-6 text-slate-900 dark:text-white pointer-events-none"
                />
                <span className="text-base font-bold select-none text-blue-600 dark:text-blue-400 pointer-events-none">
                  đ
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {QUICK_ADD_AMOUNTS.map((item) => (
              <button
                key={item.label}
                type="button"
                onClick={() => handleQuickAdd(item.value)}
                className={`shrink-0 py-1 px-2.5 rounded-full hover:border-blue-500 text-xs font-semibold text-slate-700 dark:text-zinc-200 tabular-nums transition-colors cursor-pointer ${GLASS_CARD}`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        {/* Fixed-Height 3x4 Category Grid (h-[268px], last slot = "Tùy chỉnh >") */}
        <div className="h-67 overflow-y-auto no-scrollbar">
          <div className="grid grid-cols-3 gap-1.5">
            {activeCategoryList.map((cat) => {
              const Icon = cat.icon;
              const active = category === cat.name;
              return (
                <button
                  key={cat.id ?? cat.name}
                  type="button"
                  onClick={() => setCategory(cat.name)}
                  className={`h-15.5 flex flex-col items-center justify-center gap-0.5 px-1 rounded-2xl text-center transition-all cursor-pointer bg-white/75 dark:bg-zinc-900/65 backdrop-blur-xl shadow-sm ${
                    active
                      ? "border-[1.5px] border-blue-600 dark:border-blue-500 text-slate-900 dark:text-zinc-50"
                      : "border border-slate-200/80 dark:border-white/10 text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-50"
                  }`}
                >
                  <Icon
                    className={`w-6 h-6 ${cat.colorClass}`}
                    strokeWidth={2}
                  />
                  <span className="text-[11px] font-medium leading-tight line-clamp-1">
                    {cat.name}
                  </span>
                </button>
              );
            })}

            {onOpenCategoryManager && (
              <button
                type="button"
                onClick={() => onOpenCategoryManager(entryType)}
                className="h-15.5 flex flex-col items-center justify-center gap-0.5 px-1 rounded-2xl text-center transition-all cursor-pointer bg-white/55 dark:bg-zinc-900/45 backdrop-blur-xl border border-dashed border-slate-300/90 dark:border-white/15 text-slate-600 dark:text-zinc-300 hover:border-blue-500 hover:text-blue-600 dark:hover:text-blue-400 shadow-sm"
              >
                <Plus
                  className="w-5 h-5 text-blue-600 dark:text-blue-400"
                  strokeWidth={2.2}
                />
                <span className="text-[11px] font-semibold leading-tight flex items-center gap-0.5">
                  Tùy chỉnh
                  <ChevronRight className="w-3 h-3" />
                </span>
              </button>
            )}

            {Array.from({
              length: Math.max(
                0,
                12 -
                  activeCategoryList.length -
                  (onOpenCategoryManager ? 1 : 0),
              ),
            }).map((_, idx) => (
              <div
                key={`cat-placeholder-${idx}`}
                aria-hidden="true"
                className="h-15.5 invisible pointer-events-none"
              />
            ))}
          </div>
        </div>

        {/* Primary Action Button: Pinned 28-32px above Bottom Bar on Tab 1, inline in Sheet/Edit */}
        <div
          className={
            isInlineSubmit
              ? "pt-1"
              : "fixed bottom-[calc(5.85rem+env(safe-area-inset-bottom))] left-1/2 -translate-x-1/2 w-[calc(100%-2rem)] max-w-md z-20"
          }
        >
          <button
            type="submit"
            className="w-full h-11.5 rounded-full bg-blue-600 hover:bg-blue-700 dark:bg-blue-500 dark:hover:bg-blue-600 active:scale-[0.99] text-white font-semibold text-sm flex items-center justify-center gap-2 transition-all cursor-pointer shadow-lg shadow-blue-500/25"
          >
            {isEditMode
              ? "Cập nhật"
              : entryType === "income"
                ? "Nhập khoản thu"
                : "Nhập khoản chi"}
          </button>
        </div>
      </form>

      {/* Custom Calculator Keypad */}
      <CalculatorKeypad
        open={keypadOpen}
        expression={expression}
        onChangeExpression={handleExpressionChange}
        onDone={handleKeypadDone}
      />

      {/* Full-Screen Locket Camera Modal */}
      <LocketCameraModal
        open={cameraModalOpen}
        latestPhotoUrl={latestPhotoUrl}
        initialCaption={note}
        onClose={() => setCameraModalOpen(false)}
        onCaptured={handleCaptured}
      />

      {/* Full-Screen Receipt Zoom Modal */}
      <dialog
        ref={zoomDialogRef}
        aria-label="Xem ảnh kích thước đầy đủ"
        onClose={() => setZoomOpen(false)}
        onClick={(e) => {
          if (e.target === zoomDialogRef.current) setZoomOpen(false);
        }}
        {...({ closedby: "any" } as Record<string, string>)}
        className="w-full max-w-120 m-auto bg-transparent p-4 border-0"
      >
        <div className="relative rounded-3xl overflow-hidden bg-zinc-950 border border-zinc-800 shadow-2xl">
          <button
            type="button"
            onClick={() => setZoomOpen(false)}
            aria-label="Đóng ảnh"
            className="absolute top-3 right-3 z-10 w-9 h-9 rounded-full bg-black/70 backdrop-blur-md border border-white/15 text-white flex items-center justify-center hover:bg-black/90 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
          {activePreviewUrl && (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img
              src={activePreviewUrl}
              alt="Ảnh bill / sản phẩm đầy đủ"
              className="w-full max-h-[80dvh] object-contain"
            />
          )}
        </div>
      </dialog>
    </>
  );
}
