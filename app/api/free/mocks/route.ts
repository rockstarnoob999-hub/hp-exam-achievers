import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";

export const dynamic = "force-dynamic";

export async function GET() {
  const { data: mocks, error } = await supabaseAdmin
    .from("mocks")
    .select("id, title, exam_name, duration_minutes, total_marks, negative_marking, created_at")
    .eq("is_free", true)
    .order("created_at", { ascending: false })
    .limit(6);

  if (error) return NextResponse.json({ error: "Could not load free mocks." }, { status: 500 });

  const list = await Promise.all(
    (mocks || []).map(async (m: any) => {
      const [q, a] = await Promise.all([
        supabaseAdmin.from("questions").select("id", { count: "exact", head: true }).eq("mock_id", m.id),
        supabaseAdmin
          .from("free_attempts")
          .select("id", { count: "exact", head: true })
          .eq("mock_id", m.id)
          .neq("status", "in_progress"),
      ]);
      return { ...m, question_count: q.count || 0, attempts: a.count || 0 };
    })
  );

  return NextResponse.json({ mocks: list.filter((m) => m.question_count > 0) });
}