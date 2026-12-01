import { SnapSpendApp } from "@/components/layout/SnapSpendApp";
import { createClient } from "@/lib/supabase/server";
import type { DailyLog, UserCategoryRow } from "@/types/snapspend";
import { connection } from "next/server";
import { Suspense } from "react";

async function SnapSpendContent() {
  await connection();
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  let logs: DailyLog[] = [];
  let categories: UserCategoryRow[] = [];
  if (user) {
    const [{ data: logsData }, { data: catsData }] = await Promise.all([
      supabase
        .from("daily_logs")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(500),
      supabase
        .from("user_categories")
        .select("*")
        .eq("user_id", user.id)
        .order("sort_order", { ascending: true })
        .order("created_at", { ascending: true }),
    ]);
    logs = (logsData as DailyLog[]) ?? [];
    categories = (catsData as UserCategoryRow[]) ?? [];
  }

  return (
    <SnapSpendApp
      initialLogs={logs}
      initialCategories={categories}
      initialUserId={user?.id ?? null}
      initialNowIso={new Date().toISOString()}
    />
  );
}

function SnapSpendSkeleton() {
  return (
    <div className="flex-1 flex flex-col px-4 pt-4 animate-pulse">
      <div className="h-7 w-28 rounded-xl bg-slate-200 dark:bg-zinc-800 mb-4" />
      <div className="h-9 w-56 mx-auto rounded-full bg-slate-200 dark:bg-zinc-800 mb-3" />
      <div className="h-12 rounded-2xl bg-white/75 dark:bg-zinc-900/65 border border-slate-200/80 dark:border-white/10 mb-2.5" />
      <div className="h-12 rounded-2xl bg-white/75 dark:bg-zinc-900/65 border border-slate-200/80 dark:border-white/10 mb-2.5" />
      <div className="h-16 rounded-2xl bg-blue-500/10 border border-blue-500/25 mb-3" />
      <div className="grid grid-cols-3 gap-1.5">
        {Array.from({ length: 12 }).map((_, i) => (
          <div
            key={i}
            className="h-14.5 rounded-2xl bg-white/75 dark:bg-zinc-900/65 border border-slate-200/80 dark:border-white/10"
          />
        ))}
      </div>
    </div>
  );
}

export default function HomePage() {
  return (
    <Suspense fallback={<SnapSpendSkeleton />}>
      <SnapSpendContent />
    </Suspense>
  );
}
