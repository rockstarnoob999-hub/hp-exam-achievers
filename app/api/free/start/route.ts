import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";
import { HP_DISTRICTS } from "@/lib/districts";
import { FREE_QUESTION_COLUMNS, clientIp, isUuid, remainingSeconds } from "@/lib/free-mocks";

const DAILY_LIMIT_PER_IP = 5;

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const mockId = body.mock_id;
  const name = String(body.name || "").trim().replace(/\s+/g, " ");
  const district = String(body.district || "").trim();

  if (!isUuid(mockId)) {
    return NextResponse.json({ error: "This mock is not available." }, { status: 404 });
  }
  if (name.length < 2 || name.length > 60) {
    return NextResponse.json({ error: "Please enter your name (2 to 60 letters)." }, { status: 400 });
  }
  if (!HP_DISTRICTS.includes(district as any)) {
    return NextResponse.json({ error: "Please choose your district." }, { status: 400 });
  }

  const { data: mockRows } = await supabaseAdmin
    .from("mocks")
    .select("id, title, exam_name, duration_minutes, total_marks, negative_marking, instructions, is_free")
    .eq("id", mockId)
    .limit(1);
  const mock: any = mockRows && mockRows.length > 0 ? mockRows[0] : null;
  if (!mock || !mock.is_free) {
    return NextResponse.json({ error: "This mock is not available." }, { status: 404 });
  }

  const ip = clientIp(req);
  if (ip !== "unknown") {
    const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
    const { count } = await supabaseAdmin
      .from("free_attempts")
      .select("id", { count: "exact", head: true })
      .eq("mock_id", mockId)
      .eq("ip_address", ip)
      .gte("started_at", since);
    if ((count || 0) >= DAILY_LIMIT_PER_IP) {
      return NextResponse.json(
        { error: "You have reached today's limit for this free mock. Please try again tomorrow, or contact us on WhatsApp for more mocks." },
        { status: 429 }
      );
    }
  }

  const { data: questions } = await supabaseAdmin
    .from("questions")
    .select(FREE_QUESTION_COLUMNS)
    .eq("mock_id", mockId)
    .order("order_index", { ascending: true });

  if (!questions || questions.length === 0) {
    return NextResponse.json({ error: "This mock has no questions yet." }, { status: 400 });
  }

  const { data: attemptRows, error } = await supabaseAdmin
    .from("free_attempts")
    .insert({
      mock_id: mockId,
      name,
      district,
      ip_address: ip,
      user_agent: (req.headers.get("user-agent") || "").slice(0, 300),
    })
    .select()
    .limit(1);

  const attempt: any = attemptRows && attemptRows.length > 0 ? attemptRows[0] : null;
  if (error || !attempt) {
    console.error("free start insert failed:", error?.message);
    return NextResponse.json({ error: "Could not start the test. Please try again." }, { status: 500 });
  }

  const { is_free, ...mockPublic } = mock;
  return NextResponse.json({
    attempt_id: attempt.id,
    mock: mockPublic,
    questions,
    remaining_seconds: remainingSeconds(attempt.started_at, mock.duration_minutes),
  });
}