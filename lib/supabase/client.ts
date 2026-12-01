import { createBrowserClient } from "@supabase/ssr";

export function createClient() {
  const isHttps =
    typeof window !== "undefined"
      ? window.location.protocol === "https:"
      : false;

  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookieOptions: {
        path: "/",
        maxAge: 60 * 60 * 24 * 365,
        sameSite: "lax",
        secure: isHttps,
      },
    },
  );
}
