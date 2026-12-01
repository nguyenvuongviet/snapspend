"use client";

import {
  LocketCameraModal,
  type CapturedWebPResult,
} from "@/components/photos/LocketCameraModal";
import {
  extractReceiptStoragePath,
  formatDateWithWeekday,
  formatVND,
  parseLocalYmd,
  toLocalYmd,
} from "@/lib/format";
import { fetchWithSessionRetry } from "@/lib/supabase/auth";
import { createClient } from "@/lib/supabase/client";
import { resolveLogType, type DailyLog } from "@/types/snapspend";
import {
  Calendar,
  Camera,
  Check,
  Loader2,
  Pencil,
  Send,
  Trash2,
  X,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { toast } from "sonner";

interface PhotoJournalViewProps {
  logs: DailyLog[];
  userId: string;
  initialNowIso: string;
  onCreated: (log: DailyLog) => void;
  onUpdated: (log: DailyLog) => void;
  onRequestDelete: (log: DailyLog) => void;
}

interface MonthBlock {
  key: string;
  year: number;
  month: number;
  label: string;
  daysInMonth: number;
  firstWeekdayOffset: number;
  dayPhotos: Map<string, DailyLog[]>;
}

function formatPhotoTime(iso: string): string {
  const d = new Date(iso);
  const hh = String(d.getHours()).padStart(2, "0");
  const min = String(d.getMinutes()).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const yyyy = d.getFullYear();
  return `${hh}:${min} · ${dd}/${mm}/${yyyy}`;
}

export function PhotoJournalView({
  logs,
  userId,
  initialNowIso,
  onCreated,
  onUpdated,
  onRequestDelete,
}: PhotoJournalViewProps) {
  const initialDate = new Date(initialNowIso);

  const [cameraOpen, setCameraOpen] = useState(false);
  const [captured, setCaptured] = useState<CapturedWebPResult | null>(null);
  const [caption, setCaption] = useState("");
  const [selectedDate, setSelectedDate] = useState(() =>
    toLocalYmd(initialDate),
  );
  const [saving, setSaving] = useState(false);

  const saveDialogRef = useRef<HTMLDialogElement | null>(null);

  const [monthsCount, setMonthsCount] = useState(1);
  const sentinelRef = useRef<HTMLDivElement | null>(null);

  const [selectedDayYmd, setSelectedDayYmd] = useState<string | null>(null);
  const lightboxDialogRef = useRef<HTMLDialogElement | null>(null);
  const [editingCaptionId, setEditingCaptionId] = useState<string | null>(null);
  const [editingCaptionText, setEditingCaptionText] = useState("");
  const [updatingCaption, setUpdatingCaption] = useState(false);

  const momentPhotos = useMemo(
    () => logs.filter((log) => Boolean(log.image_url)),
    [logs],
  );

  const latestPhotoUrl = momentPhotos[0]?.image_url ?? null;

  // Compute max months back (at least 12, or enough to cover oldest photo)
  const maxMonths = useMemo(() => {
    const curYear = initialDate.getFullYear();
    const curMonth = initialDate.getMonth();
    let max = 12;
    for (const log of momentPhotos) {
      const d = new Date(log.created_at);
      const diff =
        (curYear - d.getFullYear()) * 12 + (curMonth - d.getMonth()) + 1;
      if (diff > max) max = diff;
    }
    return max;
  }, [momentPhotos, initialDate]);

  // Auto-load previous month when scrolling to bottom sentinel
  useEffect(() => {
    const el = sentinelRef.current;
    if (!el || monthsCount >= maxMonths) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setMonthsCount((prev) => Math.min(maxMonths, prev + 1));
        }
      },
      { rootMargin: "120px" },
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [monthsCount, maxMonths]);

  const monthBlocks = useMemo(() => {
    const curYear = initialDate.getFullYear();
    const curMonth = initialDate.getMonth();
    const blocks: MonthBlock[] = [];
    const blockMap = new Map<string, MonthBlock>();

    for (let i = 0; i < monthsCount; i++) {
      const d = new Date(curYear, curMonth - i, 1);
      const year = d.getFullYear();
      const month = d.getMonth();
      const key = `${year}-${String(month + 1).padStart(2, "0")}`;
      const block: MonthBlock = {
        key,
        year,
        month,
        label: `tháng ${month + 1} ${year}`,
        daysInMonth: new Date(year, month + 1, 0).getDate(),
        firstWeekdayOffset: (new Date(year, month, 1).getDay() + 6) % 7,
        dayPhotos: new Map(),
      };
      blocks.push(block);
      blockMap.set(key, block);
    }

    for (const log of momentPhotos) {
      const d = new Date(log.created_at);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      const block = blockMap.get(key);
      if (!block) continue;
      const ymd = toLocalYmd(d);
      const list = block.dayPhotos.get(ymd) ?? [];
      list.push(log);
      block.dayPhotos.set(ymd, list);
    }

    return blocks;
  }, [momentPhotos, initialDate, monthsCount]);

  const selectedDayPhotos = useMemo(() => {
    if (!selectedDayYmd) return [];
    return momentPhotos.filter(
      (log) => toLocalYmd(new Date(log.created_at)) === selectedDayYmd,
    );
  }, [momentPhotos, selectedDayYmd]);

  useEffect(() => {
    const dialog = saveDialogRef.current;
    if (!dialog) return;
    if (captured) {
      setSelectedDate(toLocalYmd(new Date(initialNowIso)));
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) {
      dialog.close();
    }
  }, [captured, initialNowIso]);

  useEffect(() => {
    const dialog = lightboxDialogRef.current;
    if (!dialog) return;
    if (selectedDayYmd && selectedDayPhotos.length > 0) {
      if (!dialog.open) dialog.showModal();
    } else {
      setEditingCaptionId(null);
      if (dialog.open) dialog.close();
    }
  }, [selectedDayYmd, selectedDayPhotos.length]);

  useEffect(() => {
    return () => {
      if (captured?.previewUrl) URL.revokeObjectURL(captured.previewUrl);
    };
  }, [captured]);

  function handleDiscardCaptured() {
    if (captured?.previewUrl) URL.revokeObjectURL(captured.previewUrl);
    setCaptured(null);
    setCaption("");
  }

  async function handleSavePhoto(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!captured) return;

    setSaving(true);
    let uploadedPath: string | null = null;

    try {
      const supabase = createClient();
      const randomSuffix = Math.random().toString(36).slice(2, 8);
      const filePath = `${userId}/${Date.now()}-${randomSuffix}.webp`;

      const { error: uploadError } = await supabase.storage
        .from("receipts")
        .upload(filePath, captured.file, {
          contentType: "image/webp",
          upsert: false,
        });

      if (uploadError) {
        throw new Error("Tải ảnh lên thất bại. Vui lòng thử lại.");
      }

      uploadedPath = filePath;
      const { data: publicUrlData } = supabase.storage
        .from("receipts")
        .getPublicUrl(filePath);

      const now = new Date();
      let createdAtIso = now.toISOString();
      if (selectedDate !== toLocalYmd(now)) {
        const chosen = parseLocalYmd(selectedDate);
        chosen.setHours(
          now.getHours(),
          now.getMinutes(),
          now.getSeconds(),
          now.getMilliseconds(),
        );
        createdAtIso = chosen.toISOString();
      }

      const res = await fetchWithSessionRetry("/api/logs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "moment",
          amount: null,
          category: "Khoảnh khắc",
          note: caption.trim() || null,
          image_url: publicUrlData.publicUrl,
          created_at: createdAtIso,
        }),
      });

      const json = (await res.json().catch(() => ({}))) as {
        data?: DailyLog;
        error?: string;
      };

      if (!res.ok || !json.data) {
        if (uploadedPath) {
          await supabase.storage.from("receipts").remove([uploadedPath]);
        } else {
          const fallbackPath = extractReceiptStoragePath(
            publicUrlData.publicUrl,
          );
          if (fallbackPath) {
            await supabase.storage.from("receipts").remove([fallbackPath]);
          }
        }
        throw new Error(json.error || "Không thể lưu ảnh. Vui lòng thử lại.");
      }

      handleDiscardCaptured();
      onCreated(json.data);
      toast.success("Đã lưu ảnh mới!");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Đã có lỗi xảy ra.");
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveCaption(photo: DailyLog) {
    setUpdatingCaption(true);
    try {
      const res = await fetchWithSessionRetry(`/api/logs/${photo.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: resolveLogType(photo),
          amount: photo.amount,
          category: photo.category,
          note: editingCaptionText.trim() || null,
          image_url: photo.image_url,
          created_at: photo.created_at,
        }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        data?: DailyLog;
      };
      if (res.ok && json.data) {
        onUpdated(json.data);
        setEditingCaptionId(null);
      }
    } finally {
      setUpdatingCaption(false);
    }
  }

  return (
    <div className="space-y-4 pt-3">
      {/* Top Action Bar */}
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold leading-snug text-slate-900 dark:text-zinc-50">
            Lịch ảnh
          </h2>
          <p className="text-xs text-slate-500 dark:text-zinc-400">
            {momentPhotos.length} ảnh đã lưu
          </p>
        </div>

        <button
          type="button"
          onClick={() => setCameraOpen(true)}
          aria-label="Chụp hoặc chọn ảnh"
          className="w-10 h-10 rounded-full bg-blue-600 hover:bg-blue-700 dark:bg-blue-500 dark:hover:bg-blue-600 text-white flex items-center justify-center shadow-md shadow-blue-500/20 transition-all active:scale-95 cursor-pointer"
        >
          <Camera className="w-5 h-5" />
        </button>
      </div>

      {/* Vertical Scroll of Monthly Locket Photo Cards */}
      <div className="space-y-4">
        {monthBlocks.map((block) => (
          <section
            key={block.key}
            className="rounded-3xl bg-white/75 dark:bg-zinc-900/65 backdrop-blur-xl border border-slate-200/80 dark:border-white/10 shadow-sm p-5"
          >
            <h3 className="text-base font-bold text-slate-900 dark:text-zinc-50 mb-4">
              {block.label}
            </h3>

            <div className="grid grid-cols-7 gap-2 items-center">
              {Array.from({ length: block.firstWeekdayOffset }).map(
                (_, idx) => (
                  <div
                    key={`empty-${block.key}-${idx}`}
                    className="aspect-square"
                    aria-hidden="true"
                  />
                ),
              )}

              {Array.from({ length: block.daysInMonth }).map((_, idx) => {
                const dayNum = idx + 1;
                const ymd = `${block.year}-${String(block.month + 1).padStart(
                  2,
                  "0",
                )}-${String(dayNum).padStart(2, "0")}`;
                const photos = block.dayPhotos.get(ymd) ?? [];
                const latestPhoto = photos[0];

                if (!latestPhoto) {
                  return (
                    <div
                      key={ymd}
                      className="aspect-square flex items-center justify-center"
                      title={formatDateWithWeekday(ymd)}
                    >
                      <span className="w-2.5 h-2.5 rounded-full bg-slate-200 dark:bg-zinc-800" />
                    </div>
                  );
                }

                return (
                  <button
                    key={ymd}
                    type="button"
                    onClick={() => setSelectedDayYmd(ymd)}
                    aria-label={`Xem ${photos.length} ảnh ngày ${dayNum}`}
                    className="relative aspect-square rounded-xl overflow-hidden border border-slate-200 dark:border-zinc-700 hover:scale-105 transition-transform cursor-pointer"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={latestPhoto.image_url!}
                      alt={latestPhoto.note ?? `Ảnh ngày ${dayNum}`}
                      loading="lazy"
                      className="w-full h-full object-cover"
                    />
                    {photos.length > 1 && (
                      <span className="absolute bottom-1 right-1 px-1.5 py-0.5 rounded-full bg-black/70 text-[9px] font-bold text-white leading-none">
                        +{photos.length - 1}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </section>
        ))}

        {/* Infinite Scroll Sentinel + Fallback Button */}
        {monthsCount < maxMonths && (
          <div ref={sentinelRef} className="flex justify-center pt-1 pb-2">
            <button
              type="button"
              onClick={() =>
                setMonthsCount((prev) => Math.min(maxMonths, prev + 1))
              }
              className="h-9 px-4 rounded-full bg-white/75 dark:bg-zinc-900/65 backdrop-blur-xl border border-slate-200/80 dark:border-white/10 shadow-sm text-xs font-semibold text-slate-600 dark:text-zinc-300 hover:text-blue-600 dark:hover:text-blue-400 transition-colors cursor-pointer"
            >
              Tải tháng trước
            </button>
          </div>
        )}
      </div>

      {/* Full-Screen Locket Camera Modal */}
      <LocketCameraModal
        open={cameraOpen}
        latestPhotoUrl={latestPhotoUrl}
        onClose={() => setCameraOpen(false)}
        onCaptured={(result) => {
          setCaptured(result);
          if (result.caption?.trim()) {
            setCaption(result.caption.trim());
          }
        }}
      />

      {/* Post-Capture Save Moment Sheet */}
      <dialog
        ref={saveDialogRef}
        aria-labelledby="save-moment-title"
        onClose={handleDiscardCaptured}
        onClick={(e) => {
          if (e.target === saveDialogRef.current && !saving) {
            handleDiscardCaptured();
          }
        }}
        {...({ closedby: "any" } as Record<string, string>)}
        className="sheet-dialog w-full max-w-120 mt-auto mb-0 mx-auto rounded-t-[28px] bg-slate-50 dark:bg-zinc-950 text-slate-900 dark:text-zinc-50 border-t border-x border-slate-200 dark:border-zinc-800 p-0 max-h-[92dvh] overflow-y-auto"
      >
        <div className="px-4 pt-3 pb-safe">
          <div className="w-10 h-1 rounded-full bg-slate-300 dark:bg-zinc-700 mx-auto mb-3" />
          <div className="flex items-center justify-between mb-3.5">
            <h3
              id="save-moment-title"
              className="text-base font-bold text-slate-900 dark:text-zinc-50"
            >
              Lưu khoảnh khắc
            </h3>
            <button
              type="button"
              disabled={saving}
              onClick={handleDiscardCaptured}
              aria-label="Đóng"
              className="w-8 h-8 rounded-full bg-white dark:bg-[#121215] border border-slate-200 dark:border-zinc-800 text-slate-500 dark:text-zinc-400 flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <form onSubmit={handleSavePhoto} className="space-y-3 pb-4">
            {captured && (
              <div className="relative w-full aspect-square rounded-3xl overflow-hidden bg-black border border-slate-200 dark:border-zinc-800">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={captured.previewUrl}
                  alt="Ảnh vừa chụp"
                  className="w-full h-full object-cover"
                />
                <span className="absolute bottom-3 left-3 px-2.5 py-1 rounded-full bg-black/65 backdrop-blur-md text-[11px] font-medium text-white">
                  WebP · {captured.sizeKB} KB
                </span>
              </div>
            )}

            <label className="flex items-center justify-between h-11 px-3.5 rounded-2xl bg-white dark:bg-[#121215] border border-slate-200 dark:border-zinc-800 cursor-pointer">
              <span className="text-xs font-medium text-slate-500 dark:text-zinc-400 flex items-center gap-2">
                <Calendar className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                Ngày chụp
              </span>
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => {
                  if (e.target.value) setSelectedDate(e.target.value);
                }}
                className="bg-transparent text-xs font-semibold text-slate-900 dark:text-zinc-50 focus:outline-none"
              />
            </label>

            <input
              type="text"
              maxLength={200}
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              placeholder="Viết caption ngắn cho khoảnh khắc..."
              className="snap-input w-full h-12 px-4 rounded-2xl bg-white dark:bg-[#121215] text-base transition-colors"
            />

            <button
              type="submit"
              disabled={saving}
              className="w-full h-12 rounded-full bg-blue-600 hover:bg-blue-700 dark:bg-blue-500 dark:hover:bg-blue-600 disabled:opacity-60 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-all cursor-pointer"
            >
              {saving ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Đang lưu ảnh...
                </>
              ) : (
                <>
                  <Send className="w-4 h-4" />
                  Lưu ảnh
                </>
              )}
            </button>
          </form>
        </div>
      </dialog>

      {/* Day Photos Lightbox / Manager Modal */}
      <dialog
        ref={lightboxDialogRef}
        aria-labelledby="day-photos-title"
        onClose={() => setSelectedDayYmd(null)}
        onClick={(e) => {
          if (e.target === lightboxDialogRef.current) {
            setSelectedDayYmd(null);
          }
        }}
        {...({ closedby: "any" } as Record<string, string>)}
        className="sheet-dialog w-full max-w-120 mt-auto mb-0 mx-auto rounded-t-[28px] bg-slate-50 dark:bg-zinc-950 text-slate-900 dark:text-zinc-50 border-t border-x border-slate-200 dark:border-zinc-800 p-0 max-h-[90dvh] overflow-y-auto"
      >
        <div className="px-4 pt-3 pb-safe">
          <div className="w-10 h-1 rounded-full bg-slate-300 dark:bg-zinc-700 mx-auto mb-3" />
          <div className="flex items-center justify-between mb-3.5">
            <h3
              id="day-photos-title"
              className="text-base font-bold text-slate-900 dark:text-zinc-50"
            >
              {selectedDayYmd ? formatDateWithWeekday(selectedDayYmd) : "Ảnh"}
            </h3>
            <button
              type="button"
              onClick={() => setSelectedDayYmd(null)}
              aria-label="Đóng"
              className="w-8 h-8 rounded-full bg-white dark:bg-[#121215] border border-slate-200 dark:border-zinc-800 text-slate-500 dark:text-zinc-400 flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="space-y-4 pb-6">
            {selectedDayPhotos.map((photo) => {
              const isEditingThis = editingCaptionId === photo.id;
              return (
                <article
                  key={photo.id}
                  className="rounded-3xl overflow-hidden bg-white dark:bg-[#121215] border border-slate-200 dark:border-zinc-800"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={photo.image_url!}
                    alt={photo.note ?? "Khoảnh khắc"}
                    className="w-full max-h-[60dvh] object-contain bg-black"
                  />

                  <div className="p-3.5 space-y-2.5">
                    {photo.amount !== null && Number(photo.amount) > 0 && (
                      <div className="flex items-center gap-2">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-xs font-bold tabular-nums ${
                            resolveLogType(photo) === "income"
                              ? "bg-sky-500/10 text-sky-600 dark:text-sky-400"
                              : "bg-rose-500/10 text-rose-600 dark:text-rose-400"
                          }`}
                        >
                          {resolveLogType(photo) === "income" ? "+" : "-"}
                          {formatVND(Number(photo.amount))}
                        </span>
                        <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-zinc-800 text-[11px] font-medium text-slate-600 dark:text-zinc-300">
                          {photo.category}
                        </span>
                      </div>
                    )}

                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] text-slate-500 dark:text-zinc-400">
                        {formatPhotoTime(photo.created_at)}
                      </span>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingCaptionId(photo.id);
                            setEditingCaptionText(photo.note ?? "");
                          }}
                          className="h-7 px-2.5 rounded-full bg-slate-100 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 text-[11px] font-medium text-slate-700 dark:text-zinc-200 flex items-center gap-1 cursor-pointer"
                        >
                          <Pencil className="w-3 h-3" />
                          Sửa caption
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedDayYmd(null);
                            onRequestDelete(photo);
                          }}
                          className="h-7 px-2.5 rounded-full bg-rose-500/10 border border-rose-500/30 text-[11px] font-semibold text-rose-600 dark:text-rose-400 flex items-center gap-1 cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                          Xóa ảnh
                        </button>
                      </div>
                    </div>

                    {isEditingThis ? (
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={editingCaptionText}
                          onChange={(e) =>
                            setEditingCaptionText(e.target.value)
                          }
                          placeholder="Nhập caption..."
                          className="snap-input flex-1 h-10 px-3 rounded-xl bg-slate-50 dark:bg-zinc-950 text-base"
                        />
                        <button
                          type="button"
                          disabled={updatingCaption}
                          onClick={() => void handleSaveCaption(photo)}
                          className="h-10 px-3 rounded-xl bg-blue-600 text-white text-xs font-semibold flex items-center gap-1 cursor-pointer disabled:opacity-60"
                        >
                          {updatingCaption ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Check className="w-3.5 h-3.5" />
                          )}
                          Lưu
                        </button>
                      </div>
                    ) : (
                      <p className="text-sm text-slate-900 dark:text-zinc-50">
                        {photo.note?.trim() || (
                          <span className="text-slate-400 dark:text-zinc-500 italic">
                            Không có caption
                          </span>
                        )}
                      </p>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </dialog>
    </div>
  );
}
