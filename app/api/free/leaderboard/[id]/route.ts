import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";
import { isUuid } from "@/lib/free-mocks";

export const dynamic = "force-dynamic";

// "Rahul Kumar Sharma" becomes "Rahul S."
function shortName(name: string): string {
  const parts = String(name || "").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "Student";
  const first = parts[0].slice(0, 20);
  if (parts.length === 1) return first;
  const last = parts[parts.length - 1];
  return first + " " + last.charAt(0).toUpperCase() + ".";
}

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isUuid(id)) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const { data: mockRows } = await supabaseAdmin
    .from("mocks")
    .select("id, title, exam_name, total_marks, is_free")
    .eq("id", id)
    .limit(1);
  const mock: any = mockRows && mockRows.length > 0 ? mockRows[0] : null;
  if (!mock || !mock.is_free) {
    return NextResponse.json({ error: "This leaderboard is not available." }, { status: 404 });
  }

  const { data: rows } = await supabaseAdmin
    .from("free_attempts")
    .select("name, district, score, started_at, submitted_at")
    .eq("mock_id", id)
    .neq("status", "in_progress")
    .eq("hidden_from_leaderboard", false)
    .order("score", { ascending: false })
    .limit(500);

  type Row = { name: string; district: string; score: number; minutes: number | null };

  const best = new Map<string, Row>();
  ((rows || []) as any[]).forEach((r) => {
    const score = Number(r.score || 0);
    let minutes: number | null = null;
    if (r.started_at && r.submitted_at) {
      const diff = new Date(r.submitted_at).getTime() - new Date(r.started_at).getTime();
      if (Number.isFinite(diff) && diff >= 0) minutes = Math.max(1, Math.round(diff / 60000));
    }
    const key = String(r.name || "").toLowerCase().replace(/\s+/g, " ").trim() + "|" + r.district;
    const current = best.get(key);
    const better =
      !current ||
      score > current.score ||
      (score === current.score && minutes !== null && (current.minutes === null || minutes < current.minutes));
    if (better) best.set(key, { name: r.name, district: r.district, score, minutes });
  });

  const sorted = Array.from(best.values()).sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return (a.minutes ?? 9999) - (b.minutes ?? 9999);
  });

  const entries = sorted.slice(0, 20).map((r, i) => ({
    rank: i + 1,
    name: shortName(r.name),
    district: r.district,
    score: r.score,
    minutes: r.minutes,
  }));

  return NextResponse.json({
    mock: { id: mock.id, title: mock.title, exam_name: mock.exam_name, total_marks: mock.total_marks },
    participants: sorted.length,
    entries,
  });
}