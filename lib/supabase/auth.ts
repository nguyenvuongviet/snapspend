import {
  DEFAULT_EXPENSE_SEEDS,
  DEFAULT_INCOME_SEEDS,
} from "@/constants/categories";
import { createClient } from "@/lib/supabase/client";
import type { UserCategoryRow } from "@/types/snapspend";
import type { User } from "@supabase/supabase-js";

// Module-level singleton lock prevents duplicate signInAnonymously() calls
// during React Strict Mode double-mounts or concurrent renders.
let authInitPromise: Promise<User | null> | null = null;

export async function ensureAnonymousUser(
  forceRefresh = false,
): Promise<User | null> {
  if (!forceRefresh && authInitPromise) {
    return authInitPromise;
  }

  const promise = (async () => {
    const supabase = createClient();
    const {
      data: { session },
    } = await supabase.auth.getSession();

    if (session?.user) {
      if (forceRefresh) {
        const { data: refreshed } = await supabase.auth.refreshSession();
        if (refreshed.user) return refreshed.user;
      } else {
        return session.user;
      }
    }

    const { data, error } = await supabase.auth.signInAnonymously();
    if (error || !data.user) {
      throw new Error(
        error?.message ||
          "Không thể khởi tạo phiên thiết bị. Hãy kiểm tra Anonymous Sign-In trong Supabase.",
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
 * Calls an API route and automatically restores/refreshes the anonymous session
 * if the server responds with 401 Unauthorized, then retries once.
 */
export async function fetchWithSessionRetry(
  input: RequestInfo | URL,
  init?: RequestInit,
): Promise<Response> {
  const res = await fetch(input, init);
  if (res.status !== 401) {
    return res;
  }

  await ensureAnonymousUser(true);
  return fetch(input, init);
}

// Module-level lock prevents duplicate default category seeding during React Strict Mode mounts.
const categorySeedLocks = new Map<string, Promise<UserCategoryRow[]>>();

export async function loadOrSeedUserCategories(
  userId: string,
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

    const seedRows = [...DEFAULT_EXPENSE_SEEDS, ...DEFAULT_INCOME_SEEDS].map(
      (seed) => ({
        user_id: userId,
        type: seed.type,
        name: seed.name,
        icon: seed.icon,
        color: seed.color,
        sort_order: seed.sort_order,
      }),
    );

    const { data: inserted, error: insertError } = await supabase
      .from("user_categories")
      .insert(seedRows)
      .select("*");

    if (insertError || !inserted) {
      return [];
    }

    return (inserted as UserCategoryRow[]).sort(
      (a, b) => a.sort_order - b.sort_order,
    );
  })();

  categorySeedLocks.set(userId, task);
  try {
    return await task;
  } finally {
    categorySeedLocks.delete(userId);
  }
}
