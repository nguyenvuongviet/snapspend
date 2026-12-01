"use client";

import { CalendarLedgerView } from "@/components/calendar/CalendarLedgerView";
import { EditLogSheet } from "@/components/calendar/EditLogSheet";
import { CategoryManagerModal } from "@/components/composer/CategoryManagerModal";
import { EntryForm } from "@/components/composer/EntryForm";
import { ThemeToggle } from "@/components/layout/ThemeToggle";
import { PhotoJournalView } from "@/components/photos/PhotoJournalView";
import { ReportView } from "@/components/reports/ReportView";
import { extractReceiptStoragePath } from "@/lib/format";
import {
  ensureAnonymousUser,
  loadOrSeedUserCategories,
} from "@/lib/supabase/auth";
import { createClient } from "@/lib/supabase/client";
import type {
  CategoryType,
  DailyLog,
  UserCategoryRow,
} from "@/types/snapspend";
import {
  CalendarDays,
  Camera,
  PieChart,
  PlusCircle,
  X,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";

interface SnapSpendAppProps {
  initialLogs?: DailyLog[];
  initialCategories?: UserCategoryRow[];
  initialUserId?: string | null;
  initialNowIso: string;
}

type ActiveTab = "entry" | "calendar" | "report" | "photos";

const TAB_TITLES: Record<ActiveTab, string> = {
  entry: "Nhập mới",
  calendar: "Lịch thu chi",
  report: "Báo cáo",
  photos: "Nhật ký ảnh",
};

export function SnapSpendApp({
  initialLogs = [],
  initialCategories = [],
  initialUserId = null,
  initialNowIso,
}: SnapSpendAppProps) {
  const [userId, setUserId] = useState<string | null>(initialUserId);
  const [logs, setLogs] = useState<DailyLog[]>(initialLogs);
  const [categories, setCategories] =
    useState<UserCategoryRow[]>(initialCategories);
  const [categoryManagerType, setCategoryManagerType] =
    useState<CategoryType | null>(null);
  const [tab, setTab] = useState<ActiveTab>("entry");
  const [quickAddDateYmd, setQuickAddDateYmd] = useState<string | null>(null);
  const [editingLog, setEditingLog] = useState<DailyLog | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<DailyLog | null>(null);
  const deleteDialogRef = useRef<HTMLDialogElement | null>(null);
  const quickAddDialogRef = useRef<HTMLDialogElement | null>(null);

  // Sync .dark class with OS / iOS system color scheme unless user pinned a theme
  useEffect(() => {
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const applyFromSystem = (isDark: boolean) => {
      try {
        if (!localStorage.getItem("snapspend-theme")) {
          document.documentElement.classList.toggle("dark", isDark);
        }
      } catch {
        document.documentElement.classList.toggle("dark", isDark);
      }
    };
    applyFromSystem(mq.matches);

    const onChange = (e: MediaQueryListEvent) => applyFromSystem(e.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  // Register Service Worker for instant PWA shell caching
  useEffect(() => {
    if (typeof navigator !== "undefined" && "serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => undefined);
    }
  }, []);

  // Automatically initialize anonymous device session once via singleton lock (non-blocking)
  useEffect(() => {
    if (userId) return;

    let cancelled = false;
    async function initAnonymousSession() {
      try {
        const user = await ensureAnonymousUser();
        if (!user || cancelled) return;

        const supabase = createClient();
        const { data: userLogs } = await supabase
          .from("daily_logs")
          .select("*")
          .eq("user_id", user.id)
          .order("created_at", { ascending: false })
          .limit(500);

        if (!cancelled) {
          if (userLogs) {
            setLogs((prev) => {
              const pendingOptimistic = prev.filter((l) =>
                l.id.startsWith("temp-")
              );
              const merged = [...pendingOptimistic, ...(userLogs as DailyLog[])];
              return merged.sort(
                (a, b) =>
                  new Date(b.created_at).getTime() -
                  new Date(a.created_at).getTime()
              );
            });
          }
          setUserId(user.id);
        }
      } catch (err) {
        if (!cancelled) {
          toast.error(
            err instanceof Error
              ? err.message
              : "Không thể kết nối máy chủ Supabase.",
          );
        }
      }
    }

    void initAnonymousSession();
    return () => {
      cancelled = true;
    };
  }, [userId]);

  // Load or seed default user_categories once userId is available
  useEffect(() => {
    if (!userId || categories.length > 0) return;
    let cancelled = false;
    void loadOrSeedUserCategories(userId).then((loaded) => {
      if (!cancelled && loaded.length > 0) {
        setCategories(loaded);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [userId, categories.length]);

  const latestPhotoUrl = useMemo(
    () => logs.find((l) => Boolean(l.image_url))?.image_url ?? null,
    [logs],
  );

  useEffect(() => {
    const dialog = deleteDialogRef.current;
    if (!dialog) return;
    if (deleteTarget) {
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [deleteTarget]);

  useEffect(() => {
    const dialog = quickAddDialogRef.current;
    if (!dialog) return;
    if (quickAddDateYmd) {
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [quickAddDateYmd]);

  function handleCreated(newLog: DailyLog) {
    setLogs((prev) =>
      [newLog, ...prev].sort(
        (a, b) =>
          new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
      ),
    );
  }

  function handleUpdated(updatedLog: DailyLog) {
    setLogs((prev) =>
      prev
        .map((item) => (item.id === updatedLog.id ? updatedLog : item))
        .sort(
          (a, b) =>
            new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
        ),
    );
  }

  function handleSyncComplete(
    targetId: string,
    realLog: DailyLog | null,
    isEdit: boolean,
    fallbackLog?: DailyLog,
  ) {
    setLogs((prev) => {
      if (realLog) {
        return prev
          .map((item) => (item.id === targetId ? realLog : item))
          .sort(
            (a, b) =>
              new Date(b.created_at).getTime() -
              new Date(a.created_at).getTime(),
          );
      }
      if (isEdit && fallbackLog) {
        return prev
          .map((item) => (item.id === targetId ? fallbackLog : item))
          .sort(
            (a, b) =>
              new Date(b.created_at).getTime() -
              new Date(a.created_at).getTime(),
          );
      }
      return prev.filter((item) => item.id !== targetId);
    });
  }

  function handleConfirmDelete() {
    if (!deleteTarget) return;
    const target = deleteTarget;

    // Optimistic 0ms UI removal
    setDeleteTarget(null);
    setLogs((prev) => prev.filter((item) => item.id !== target.id));
    toast.success("Đã xóa giao dịch.");

    void (async () => {
      try {
        const supabase = createClient();

        if (target.image_url) {
          const storagePath = extractReceiptStoragePath(target.image_url);
          if (storagePath) {
            await supabase.storage.from("receipts").remove([storagePath]);
          }
        }

        const { error } = await supabase
          .from("daily_logs")
          .delete()
          .eq("id", target.id);

        if (error) {
          throw new Error("Không thể xóa mục này. Vui lòng thử lại.");
        }
      } catch (err) {
        // Revert optimistic removal on failure
        setLogs((prev) =>
          [target, ...prev].sort(
            (a, b) =>
              new Date(b.created_at).getTime() -
              new Date(a.created_at).getTime(),
          ),
        );
        toast.error(
          err instanceof Error ? err.message : "Không thể xóa, vui lòng thử lại.",
        );
      }
    })();
  }

  return (
    <div className="flex-1 flex flex-col">
      {/* Minimal Glass Header (Sharp Tab Title + ThemeToggle) */}
      <header className="sticky top-0 z-30 pt-[calc(12px+env(safe-area-inset-top))] pb-2.5 px-4 mb-2 flex items-center justify-between bg-white/85 dark:bg-zinc-900/75 backdrop-blur-xl border-b border-slate-200/80 dark:border-white/10">
        <h1 className="relative z-10 text-xl font-bold tracking-tight text-slate-900 dark:text-white">
          {TAB_TITLES[tab]}
        </h1>
        <div className="relative z-10">
          <ThemeToggle />
        </div>
      </header>

      {/* Main Tab Content */}
      <main className="flex-1 px-4 pb-24">
        {tab === "entry" && (
          <EntryForm
            userId={userId}
            categories={categories}
            initialNowIso={initialNowIso}
            latestPhotoUrl={latestPhotoUrl}
            onOpenCategoryManager={(t) => setCategoryManagerType(t)}
            onSaved={(newLog) => {
              handleCreated(newLog);
              toast.success("Đã lưu");
            }}
            onSyncComplete={handleSyncComplete}
          />
        )}

        {tab === "calendar" && (
          <CalendarLedgerView
            logs={logs}
            categories={categories}
            initialNowIso={initialNowIso}
            onRequestDelete={(log) => setDeleteTarget(log)}
            onEdit={(log) => setEditingLog(log)}
            onQuickAddForDate={(ymd) => setQuickAddDateYmd(ymd)}
          />
        )}

        {tab === "report" && (
          <ReportView
            logs={logs}
            categories={categories}
            initialNowIso={initialNowIso}
            onEdit={(log) => setEditingLog(log)}
          />
        )}

        {tab === "photos" && (
          <PhotoJournalView
            logs={logs}
            userId={userId}
            initialNowIso={initialNowIso}
            onCreated={handleCreated}
            onUpdated={handleUpdated}
            onRequestDelete={(log) => setDeleteTarget(log)}
          />
        )}
      </main>

      {/* Quick-Add Bottom Sheet Modal (overlays Tab Lịch on double-tap) */}
      <dialog
        ref={quickAddDialogRef}
        aria-label="Thêm giao dịch nhanh"
        onClose={() => setQuickAddDateYmd(null)}
        onClick={(e) => {
          if (e.target === quickAddDialogRef.current) {
            setQuickAddDateYmd(null);
          }
        }}
        {...({ closedby: "any" } as Record<string, string>)}
        className="sheet-dialog w-full max-w-120 mt-auto mb-0 mx-auto rounded-t-[28px] bg-slate-50/90 dark:bg-zinc-950/90 backdrop-blur-2xl text-slate-900 dark:text-zinc-50 border-t border-x border-slate-200/80 dark:border-white/10 p-0 max-h-[92dvh] overflow-y-auto"
      >
        <div className="px-4 pt-3 pb-safe">
          <div className="w-10 h-1 rounded-full bg-slate-300 dark:bg-zinc-700 mx-auto mb-3" />
          <div className="pb-4">
            {quickAddDateYmd && (
              <EntryForm
                userId={userId}
                categories={categories}
                initialNowIso={initialNowIso}
                initialDateYmd={quickAddDateYmd}
                latestPhotoUrl={latestPhotoUrl}
                inSheet
                onOpenCategoryManager={(t) => setCategoryManagerType(t)}
                headerLeft={
                  <button
                    type="button"
                    onClick={() => setQuickAddDateYmd(null)}
                    aria-label="Đóng"
                    className="w-9 h-9 rounded-full bg-white/80 dark:bg-zinc-900/80 border border-slate-200/80 dark:border-white/10 text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-50 flex items-center justify-center shrink-0 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                }
                onSaved={(newLog) => {
                  handleCreated(newLog);
                  setQuickAddDateYmd(null);
                  toast.success("Đã lưu");
                }}
                onSyncComplete={handleSyncComplete}
              />
            )}
          </div>
        </div>
      </dialog>

      {/* Shared Edit Transaction Modal */}
      <EditLogSheet
        userId={userId}
        log={editingLog}
        categories={categories}
        initialNowIso={initialNowIso}
        latestPhotoUrl={latestPhotoUrl}
        onOpenCategoryManager={(t) => setCategoryManagerType(t)}
        onClose={() => setEditingLog(null)}
        onUpdated={(updated) => {
          handleUpdated(updated);
          toast.success("Đã cập nhật");
        }}
        onSyncComplete={handleSyncComplete}
      />

      {/* Category Manager Modal */}
      {userId && (
        <CategoryManagerModal
          open={categoryManagerType !== null}
          userId={userId}
          initialType={categoryManagerType ?? "expense"}
          categories={categories}
          onClose={() => setCategoryManagerType(null)}
          onCategoriesChange={setCategories}
        />
      )}

      {/* Shared Delete Confirmation Bottom Sheet Modal */}
      <dialog
        ref={deleteDialogRef}
        aria-labelledby="delete-sheet-title"
        onClose={() => setDeleteTarget(null)}
        onClick={(e) => {
          if (e.target === deleteDialogRef.current) {
            setDeleteTarget(null);
          }
        }}
        {...({ closedby: "any" } as Record<string, string>)}
        className="sheet-dialog w-full max-w-120 mt-auto mb-0 mx-auto rounded-t-[28px] bg-white/85 dark:bg-zinc-900/85 backdrop-blur-2xl text-slate-900 dark:text-zinc-50 border-t border-x border-slate-200/80 dark:border-white/10 p-0"
      >
        <div className="px-5 pt-3 pb-safe">
          <div className="w-10 h-1 rounded-full bg-slate-300 dark:bg-zinc-700 mx-auto mb-4" />
          <h3
            id="delete-sheet-title"
            className="text-base font-bold text-slate-900 dark:text-zinc-50"
          >
            Xác nhận xóa?
          </h3>
          <p className="text-xs text-slate-500 dark:text-zinc-400 mt-1.5 leading-relaxed">
            Bản ghi{" "}
            <span className="font-semibold text-slate-800 dark:text-zinc-200">
              {deleteTarget?.note?.trim() || deleteTarget?.category}
            </span>
            {deleteTarget?.image_url
              ? " và ảnh đính kèm trong kho lưu trữ"
              : ""}{" "}
            sẽ bị xóa vĩnh viễn và không thể khôi phục.
          </p>

          <div className="grid grid-cols-2 gap-2.5 mt-5 pb-3">
            <button
              type="button"
              autoFocus
              onClick={() => setDeleteTarget(null)}
              className="h-11 rounded-2xl bg-slate-100 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 text-xs font-semibold text-slate-700 dark:text-zinc-200 hover:bg-slate-200 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="button"
              onClick={handleConfirmDelete}
              className="h-11 rounded-2xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              Xóa vĩnh viễn
            </button>
          </div>
        </div>
      </dialog>

      {/* Fixed 4-Tab Glass Bottom Navigation Bar */}
      <nav
        aria-label="Điều hướng chính"
        className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-120 z-30 backdrop-blur-xl bg-white/75 dark:bg-zinc-900/65 border-t border-slate-200/80 dark:border-white/10 pb-safe"
      >
        <div className="grid grid-cols-4 items-center px-2 pt-1.5 pb-1">
          {(
            [
              { id: "entry", label: "Nhập mới", icon: PlusCircle },
              { id: "calendar", label: "Lịch", icon: CalendarDays },
              { id: "report", label: "Báo cáo", icon: PieChart },
              { id: "photos", label: "Ảnh", icon: Camera },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`flex flex-col items-center justify-center gap-0.5 py-1.5 text-[11px] font-semibold transition-colors cursor-pointer ${
                  active
                    ? "text-blue-600 dark:text-blue-400"
                    : "text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-50"
                }`}
              >
                <Icon className="w-5 h-5" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
