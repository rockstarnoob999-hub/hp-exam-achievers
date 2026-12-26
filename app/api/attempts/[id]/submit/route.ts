import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";
import { getSession } from "@/lib/auth";

// POST /api/attempts/[id]/submit -> scores the attempt. body: { auto?: boolean }
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  const session = getSession(req);
  if (!session || session.role !== "student") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data: attempt } = await supabaseAdmin
    .from("attempts")
    .select("*")
    .eq("id", id)
    .single();

  if (!attempt || attempt.student_id !== session.id) {
    return NextResponse.json({ error: "Attempt not found" }, { status: 404 });
  }

  if (attempt.status !== "in_progress") {
    return NextResponse.json({
      score: attempt.score,
      attempt,
    });
  }

  const { auto } = await req.json().catch(() => ({ auto: false }));

  // Read everything at the same time
  const [mockRes, questionRes, answerRes] = await Promise.all([
    supabaseAdmin.from("mocks").select("negative_marking").eq("id", attempt.mock_id).single(),
    supabaseAdmin.from("questions").select("id, correct_option, marks").eq("mock_id", attempt.mock_id),
    supabaseAdmin.from("answers").select("id, question_id, selected_option").eq("attempt_id", id),
  ]);

  // Never score a test from a half-loaded paper
  if (questionRes.error || answerRes.error) {
    return NextResponse.json({ error: "Could not submit. Please try again." }, { status: 500 });
  }

  const negative = Number(mockRes.data?.negative_marking || 0);
  const answerMap = new Map(
    (answerRes.data || []).map((a: any) => [a.question_id, a])
  );

  let score = 0;
  let skipped = 0;
  const correctIds: string[] = [];
  const wrongIds: string[] = [];

  for (const q of questionRes.data || []) {
    const ans: any = answerMap.get(q.id);

    if (!ans || !ans.selected_option) {
      skipped++;
      continue;
    }

    if (ans.selected_option === q.correct_option) {
      correctIds.push(ans.id);
      score += Number(q.marks);
    } else {
      wrongIds.push(ans.id);
      score -= negative;
    }
  }

  // Mark right and wrong answers in groups, not one question at a time
  const mark = (ids: string[], isCorrect: boolean) => {
    const groups = [];
    for (let i = 0; i < ids.length; i += 100) {
      groups.push(
        supabaseAdmin.from("answers").update({ is_correct: isCorrect }).in("id", ids.slice(i, i + 100))
      );
    }
    return groups;
  };
  await Promise.all([...mark(correctIds, true), ...mark(wrongIds, false)]);

  const correct = correctIds.length;
  const wrong = wrongIds.length;

  const { data: updated, error } = await supabaseAdmin
    .from("attempts")
    .update({
      status: auto ? "auto_submitted" : "submitted",
      submitted_at: new Date().toISOString(),
      score: Math.max(0, Number(score.toFixed(2))),
      correct_count: correct,
      wrong_count: wrong,
      skipped_count: skipped,
    })
    .eq("id", id)
    .select()
    .single();

  if (error) {
    return NextResponse.json(
      { error: error.message },
      { status: 500 }
    );
  }

  return NextResponse.json({
    attempt: updated,
  });
}