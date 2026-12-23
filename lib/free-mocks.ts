import { NextRequest } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";

// Columns a free visitor is allowed to see BEFORE submitting.
// correct_option and explanation are deliberately not here.
export const FREE_QUESTION_COLUMNS =
  "id, question_text, question_text_hi, image_url, " +
  "option_a, option_b, option_c, option_d, " +
  "option_a_hi, option_b_hi, option_c_hi, option_d_hi, " +
  "option_a_image, option_b_image, option_c_image, option_d_image, " +
  "marks, order_index";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuid(v: unknown): v is string {
  return typeof v === "string" && UUID_RE.test(v);
}

export function clientIp(req: NextRequest): string {
  const fwd = req.headers.get("x-forwarded-for") || "";
  return fwd.split(",")[0].trim() || "unknown";
}

export function remainingSeconds(startedAt: string, durationMinutes: number, graceSeconds = 0): number {
  const elapsed = Math.floor((Date.now() - new Date(startedAt).getTime()) / 1000);
  return Math.max(0, durationMinutes * 60 + graceSeconds - elapsed);
}

// Scores a free attempt and closes it. Safe to call twice.
export async function submitFreeAttempt(attemptId: string, auto: boolean) {
  const { data: rows } = await supabaseAdmin
    .from("free_attempts")
    .select("*")
    .eq("id", attemptId)
    .limit(1);
  const current: any = rows && rows.length > 0 ? rows[0] : null;
  if (!current) return null;
  if (current.status !== "in_progress") return current;

  const [mockRes, questionRes, answerRes] = await Promise.all([
    supabaseAdmin.from("mocks").select("negative_marking").eq("id", current.mock_id).limit(1),
    supabaseAdmin.from("questions").select("id, correct_option, marks").eq("mock_id", current.mock_id),
    supabaseAdmin.from("free_answers").select("question_id, selected_option").eq("attempt_id", attemptId),
  ]);

  const negative = Number((mockRes.data && mockRes.data[0]?.negative_marking) || 0);
  const answerMap = new Map<string, any>(
    (answerRes.data || []).map((a: any) => [a.question_id, a] as [string, any])
  );

  let score = 0;
  let correct = 0;
  let wrong = 0;
  let skipped = 0;

  for (const q of (questionRes.data || []) as any[]) {
    const ans = answerMap.get(q.id);
    if (!ans || !ans.selected_option) {
      skipped++;
      continue;
    }
    if (ans.selected_option === q.correct_option) {
      correct++;
      score += Number(q.marks);
    } else {
      wrong++;
      score -= negative;
    }
  }

  const { data: updated } = await supabaseAdmin
    .from("free_attempts")
    .update({
      status: auto ? "auto_submitted" : "submitted",
      submitted_at: new Date().toISOString(),
      score: Math.max(0, Number(score.toFixed(2))),
      correct_count: correct,
      wrong_count: wrong,
      skipped_count: skipped,
    })
    .eq("id", attemptId)
    .eq("status", "in_progress")
    .select();

  if (updated && updated.length > 0) return updated[0];

  // Someone else closed it a moment earlier
  const { data: again } = await supabaseAdmin
    .from("free_attempts")
    .select("*")
    .eq("id", attemptId)
    .limit(1);
  return again && again.length > 0 ? again[0] : null;
}