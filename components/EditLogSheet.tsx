"use client";

import { useEffect, useRef } from "react";
import { X } from "lucide-react";
import type { DailyLog } from "@/types/snapspend";
import { EntryForm } from "@/components/EntryForm";

interface EditLogSheetProps {
  userId: string;
  log: DailyLog | null;
  initialNowIso: string;
  latestPhotoUrl?: string | null;
  onClose: () => void;
  onUpdated: (log: DailyLog) => void;
}

export function EditLogSheet({
  userId,
  log,
  initialNowIso,
  latestPhotoUrl = null,
  onClose,
  onUpdated,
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
              initialNowIso={initialNowIso}
              latestPhotoUrl={latestPhotoUrl}
              editingLog={log}
              onSaved={(updated) => {
                onUpdated(updated);
                onClose();
              }}
            />
          )}
        </div>
      </div>
    </dialog>
  );
}
