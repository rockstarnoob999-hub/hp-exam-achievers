import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";
import { FREE_QUESTION_COLUMNS, isUuid, remainingSeconds } from "@/lib/free-mocks";

export const dynamic = "force-dynamic";

// Extra seconds allowed for the last answer to reach the server on a slow network.
const GRACE_SECONDS = 30;

async function loadAttempt(id: string) {
  const { data } = await supabaseAdmin.from("free_attempts").select("*").eq("id", id).limit(1);
  return data && data.length > 0 ? (data[0] as any) : null;
}

// Used to resume a test after a refresh or internet drop.
export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isUuid(id)) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const attempt = await loadAttempt(id);
  if (!attempt) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (attempt.status !== "in_progress") {
    return NextResponse.json({ status: attempt.status });
  }

  const { data: mockRows } = await supabaseAdmin
    .from("mocks")
    .select("id, title, exam_name, duration_minutes, total_marks, negative_marking")
    .eq("id", attempt.mock_id)
    .limit(1);
  const mock: any = mockRows && mockRows.length > 0 ? mockRows[0] : null;
  if (!mock) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const [questions, answers] = await Promise.all([
    supabaseAdmin
      .from("questions")
      .select(FREE_QUESTION_COLUMNS)
      .eq("mock_id", attempt.mock_id)
      .order("order_index", { ascending: true }),
    supabaseAdmin
      .from("free_answers")
      .select("question_id, selected_option, marked_for_review")
      .eq("attempt_id", id),
  ]);

  return NextResponse.json({
    status: attempt.status,
    mock,
    name: attempt.name,
    questions: questions.data || [],
    answers: answers.data || [],
    remaining_seconds: remainingSeconds(attempt.started_at, mock.duration_minutes),
  });
}

// Saves one answer.
export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = await req.json().catch(() => ({}));
  const questionId = body.question_id;
  if (!isUuid(id) || !isUuid(questionId)) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const selected = body.selected_option ?? null;
  if (selected !== null && !["a", "b", "c", "d"].includes(selected)) {
    return NextResponse.json({ error: "Invalid option" }, { status: 400 });
  }

  const attempt = await loadAttempt(id);
  if (!attempt) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (attempt.status !== "in_progress") {
    return NextResponse.json({ error: "This test is already submitted." }, { status: 409 });
  }

  const { data: mockRows } = await supabaseAdmin
    .from("mocks")
    .select("duration_minutes")
    .eq("id", attempt.mock_id)
    .limit(1);
  const duration = Number((mockRows && (mockRows[0] as any)?.duration_minutes) || 0);
  if (remainingSeconds(attempt.started_at, duration, GRACE_SECONDS) <= 0) {
    return NextResponse.json({ error: "Time is over." }, { status: 409 });
  }

  const { data: qRows } = await supabaseAdmin
    .from("questions")
    .select("id")
    .eq("id", questionId)
    .eq("mock_id", attempt.mock_id)
    .limit(1);
  if (!qRows || qRows.length === 0) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const { error } = await supabaseAdmin.from("free_answers").upsert(
    {
      attempt_id: id,
      question_id: questionId,
      selected_option: selected,
      marked_for_review: !!body.marked_for_review,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "attempt_id,question_id" }
  );
  if (error) {
    console.error("free answer save failed:", error.message);
    return NextResponse.json({ error: "Could not save." }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
