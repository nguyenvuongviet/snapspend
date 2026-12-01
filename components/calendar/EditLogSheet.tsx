"use client";

import { EntryForm } from "@/components/composer/EntryForm";
import type {
  CategoryType,
  DailyLog,
  UserCategoryRow,
} from "@/types/snapspend";
import { X } from "lucide-react";
import { useEffect, useRef } from "react";

interface EditLogSheetProps {
  userId: string | null;
  log: DailyLog | null;
  categories: UserCategoryRow[];
  initialNowIso: string;
  latestPhotoUrl?: string | null;
  onClose: () => void;
  onUpdated: (log: DailyLog) => void;
  onSyncComplete?: (
    targetId: string,
    realLog: DailyLog | null,
    isEdit: boolean,
    fallbackLog?: DailyLog
  ) => void;
  onOpenCategoryManager?: (type: CategoryType) => void;
}

export function EditLogSheet({
  userId,
  log,
  categories,
  initialNowIso,
  latestPhotoUrl = null,
  onClose,
  onUpdated,
  onSyncComplete,
  onOpenCategoryManager,
}: EditLogSheetProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (log) {
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [log]);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="edit-sheet-title"
      onClose={onClose}
      onClick={(e) => {
        if (e.target === dialogRef.current) {
          onClose();
        }
      }}
      {...({ closedby: "any" } as Record<string, string>)}
      className="sheet-dialog w-full max-w-120 mt-auto mb-0 mx-auto rounded-t-[28px] bg-slate-50/90 dark:bg-zinc-950/90 backdrop-blur-2xl text-slate-900 dark:text-zinc-50 border-t border-x border-slate-200/80 dark:border-white/10 p-0 max-h-[92dvh] overflow-y-auto"
    >
      <div className="px-4 pt-3 pb-safe">
        <div className="w-10 h-1 rounded-full bg-slate-300 dark:bg-zinc-700 mx-auto mb-3" />
        <div className="flex items-center justify-between mb-3.5">
          <h2
            id="edit-sheet-title"
            className="text-base font-bold text-slate-900 dark:text-zinc-50"
          >
            Chỉnh sửa giao dịch
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="w-8 h-8 rounded-full bg-white dark:bg-[#121215] border border-slate-200 dark:border-zinc-800 text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-50 flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="pb-4">
          {log && (
            <EntryForm
              userId={userId}
              categories={categories}
              initialNowIso={initialNowIso}
              latestPhotoUrl={latestPhotoUrl}
              editingLog={log}
              onOpenCategoryManager={onOpenCategoryManager}
              onSaved={(updated) => {
                onUpdated(updated);
                onClose();
              }}
              onSyncComplete={onSyncComplete}
            />
          )}
        </div>
      </div>
    </dialog>
  );
}
