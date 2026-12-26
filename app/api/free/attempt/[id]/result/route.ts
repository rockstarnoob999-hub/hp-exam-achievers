import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";
import { FREE_QUESTION_COLUMNS, isUuid } from "@/lib/free-mocks";

export const dynamic = "force-dynamic";

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isUuid(id)) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const { data: rows } = await supabaseAdmin.from("free_attempts").select("*").eq("id", id).limit(1);
  const attempt: any = rows && rows.length > 0 ? rows[0] : null;
  if (!attempt) return NextResponse.json({ error: "Not found" }, { status: 404 });

  // Never show answers while the test is still running
  if (attempt.status === "in_progress") {
    return NextResponse.json({ error: "This test is not submitted yet." }, { status: 403 });
  }

  const { data: mockRows } = await supabaseAdmin
    .from("mocks")
    .select("id, title, exam_name, total_marks, negative_marking, expected_cutoff, cutoff_note, show_correct_answers")
    .eq("id", attempt.mock_id)
    .limit(1);
  const mock: any = mockRows && mockRows.length > 0 ? mockRows[0] : null;
  if (!mock) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const score = Number(attempt.score || 0);

  const [higher, lower, total] = await Promise.all([
    supabaseAdmin
      .from("free_attempts")
      .select("id", { count: "exact", head: true })
      .eq("mock_id", attempt.mock_id)
      .neq("status", "in_progress")
      .gt("score", score)
      .eq("hidden_from_leaderboard", false),
    supabaseAdmin
      .from("free_attempts")
      .select("id", { count: "exact", head: true })
      .eq("mock_id", attempt.mock_id)
      .neq("status", "in_progress")
      .lt("score", score)
      .eq("hidden_from_leaderboard", false),
    supabaseAdmin
      .from("free_attempts")
      .select("id", { count: "exact", head: true })
      .eq("mock_id", attempt.mock_id)
      .neq("status", "in_progress")
      .eq("hidden_from_leaderboard", false),
  ]);

  // A removed entry still sees where its score would stand.
  const totalAttempts = (total.count || 0) + (attempt.hidden_from_leaderboard ? 1 : 0);
  const rank = (higher.count || 0) + 1;
  const percentile = totalAttempts > 1
    ? Math.round(((lower.count || 0) / (totalAttempts - 1)) * 100)
    : null;

  let review: any[] = [];
  if (mock.show_correct_answers !== false) {
    const [qRes, aRes] = await Promise.all([
      supabaseAdmin
        .from("questions")
        .select(FREE_QUESTION_COLUMNS + ", correct_option, explanation")
        .eq("mock_id", attempt.mock_id)
        .order("order_index", { ascending: true }),
      supabaseAdmin
        .from("free_answers")
        .select("question_id, selected_option")
        .eq("attempt_id", id),
    ]);
    const chosen = new Map<string, string | null>(
      (aRes.data || []).map((a: any) => [a.question_id, a.selected_option] as [string, string | null])
    );
    review = ((qRes.data || []) as any[]).map((q) => ({
      ...q,
      selected_option: chosen.get(q.id) ?? null,
    }));
  }

  return NextResponse.json({
    attempt: {
      id: attempt.id,
      name: attempt.name,
      district: attempt.district,
      status: attempt.status,
      score,
      correct_count: attempt.correct_count,
      wrong_count: attempt.wrong_count,
      skipped_count: attempt.skipped_count,
      submitted_at: attempt.submitted_at,
    },
    mock,
    rank,
    total_attempts: totalAttempts,
    percentile,
    review,
  });
}