import type { User } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";
import {
  DEFAULT_EXPENSE_SEEDS,
  DEFAULT_INCOME_SEEDS,
} from "@/constants/categories";
import type { UserCategoryRow } from "@/types/snapspend";

// Module-level singleton lock prevents duplicate signInAnonymously() calls
// during React Strict Mode double-mounts or concurrent renders.
let authInitPromise: Promise<User | null> | null = null;

export async function ensureAnonymousUser(): Promise<User | null> {
  if (authInitPromise) {
    return authInitPromise;
  }

  const promise = (async () => {
    const supabase = createClient();
    const {
      data: { session },
    } = await supabase.auth.getSession();

    if (session?.user) {
      return session.user;
    }

    const { data, error } = await supabase.auth.signInAnonymously();
    if (error || !data.user) {
      throw new Error(
        error?.message ||
          "Không thể khởi tạo phiên thiết bị. Hãy kiểm tra Anonymous Sign-In trong Supabase."
      );
    }

    return data.user;
  })();

  authInitPromise = promise;
  try {
    return await promise;
  } catch (err) {
    authInitPromise = null;
    throw err;
  }
}

/**
 * Reads user.id from local session in 0ms; only calls signInAnonymously() if missing.
 */
export async function getFastUserId(): Promise<string> {
  const supabase = createClient();
  const {
    data: { session },
  } = await supabase.auth.getSession();

  if (session?.user?.id) {
    return session.user.id;
  }

  const user = await ensureAnonymousUser();
  if (!user?.id) {
    throw new Error("Không thể xác thực phiên thiết bị.");
  }
  return user.id;
}

// Module-level lock prevents duplicate default category seeding during React Strict Mode mounts.
const categorySeedLocks = new Map<string, Promise<UserCategoryRow[]>>();

export async function loadOrSeedUserCategories(
  userId: string
): Promise<UserCategoryRow[]> {
  const existingLock = categorySeedLocks.get(userId);
  if (existingLock) return existingLock;

  const task = (async () => {
    const supabase = createClient();
    const { data, error } = await supabase
      .from("user_categories")
      .select("*")
      .eq("user_id", userId)
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: true });

    if (error) {
      return [];
    }

    if (data && data.length > 0) {
      return data as UserCategoryRow[];
    }

    const seedRows = [
      ...DEFAULT_EXPENSE_SEEDS,
      ...DEFAULT_INCOME_SEEDS,
    ].map((seed) => ({
      user_id: userId,
      type: seed.type,
      name: seed.icon === "more-horizontal" ? "Khác" : seed.name,
      icon: seed.icon,
      color: seed.color,
      sort_order: seed.sort_order,
    }));

    const { data: inserted, error: insertError } = await supabase
      .from("user_categories")
      .insert(seedRows)
      .select("*");

    if (insertError || !inserted) {
      return [];
    }

    return (inserted as UserCategoryRow[]).sort(
      (a, b) => a.sort_order - b.sort_order
    );
  })();

  categorySeedLocks.set(userId, task);
  try {
    return await task;
  } finally {
    categorySeedLocks.delete(userId);
  }
}
