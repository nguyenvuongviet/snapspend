import { NextResponse } from "next/server";
import { createClient } from "@/utils/supabase/server";

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json(
      { error: "Phiên đăng nhập hết hạn. Vui lòng đăng nhập lại." },
      { status: 401 }
    );
  }

  const body = await request.json();
  const { type, amount, category, note, image_url, created_at } = body;

  const { data, error } = await supabase
    .from("daily_logs")
    .insert({
      user_id: user.id,
      type,
      amount,
      category,
      note,
      image_url,
      created_at,
    })
    .select("*")
    .single();

  if (error) {
    return NextResponse.json(
      { error: `${error.code ?? "403"}: ${error.message}` },
      { status: 403 }
    );
  }

  return NextResponse.json({ data });
}
