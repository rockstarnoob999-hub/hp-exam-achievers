import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";
import { getSession } from "@/lib/auth";
import { isUuid } from "@/lib/free-mocks";

export const dynamic = "force-dynamic";

// A teacher can manage only their own mocks. The admin can manage every mock.
async function allowedMock(req: NextRequest, id: string) {
  const session = getSession(req);
  if (!session || (session.role !== "teacher" && session.role !== "admin")) {
    return { error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) };
  }
  if (!isUuid(id)) return { error: NextResponse.json({ error: "Mock not found" }, { status: 404 }) };
  const { data } = await supabaseAdmin.from("mocks").select("id, title, teacher_id").eq("id", id).limit(1);
  const mock: any = data && data.length > 0 ? data[0] : null;
  if (!mock || (session.role === "teacher" && mock.teacher_id !== session.id)) {
    return { error: NextResponse.json({ error: "Mock not found" }, { status: 404 }) };
  }
  return { mock };
}

// Reads every row, 1000 at a time.
async function allRows(table: string, columns: string, mockId: string) {
  const rows: any[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabaseAdmin
      .from(table)
      .select(columns)
      .eq("mock_id", mockId)
      .neq("status", "in_progress")
      .order("id", { ascending: true })
      .range(from, from + 999);
    if (error) throw new Error(error.message);
    rows.push(...((data || []) as any[]));
    if (!data || data.length < 1000) return rows;
  }
}

// One line per person, with all of that person's attempts behind it.
function group(rows: any[], keyOf: (r: any) => string, nameOf: (r: any) => string, detailOf: (r: any) => string) {
  const people = new Map<string, any>();
  rows.forEach((r) => {
    // A person who was removed and then tries again shows up as a new, visible line.
    const key = keyOf(r) + (r.hidden_from_leaderboard ? "|removed" : "");
    const score = Number(r.score || 0);
    const p = people.get(key);
    if (!p) {
      people.set(key, {
        key, name: nameOf(r), detail: detailOf(r), best_score: score, attempts: 1,
        hidden: !!r.hidden_from_leaderboard, attempt_ids: [r.id],
      });
    } else {
      p.attempts++;
      p.best_score = Math.max(p.best_score, score);
      p.attempt_ids.push(r.id);
    }
  });
  return Array.from(people.values()).sort((a, b) => b.best_score - a.best_score || a.name.localeCompare(b.name));
}

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const check = await allowedMock(req, id);
  if (check.error) return check.error;

  try {
    const [free, paid] = await Promise.all([
      allRows("free_attempts", "id, name, district, score, hidden_from_leaderboard", id),
      allRows("attempts", "id, student_id, score, hidden_from_leaderboard, students(name)", id),
    ]);
    return NextResponse.json({
      title: check.mock.title,
      free: group(
        free,
        (r) => String(r.name || "").toLowerCase().replace(/\s+/g, " ").trim() + "|" + r.district,
        (r) => r.name,
        (r) => r.district
      ),
      students: group(paid, (r) => r.student_id, (r) => r.students?.name || "Student", () => "Student ID"),
    });
  } catch (e: any) {
    console.error("leaderboard manage failed:", e?.message);
    return NextResponse.json(
      { error: "Could not load the leaderboard. Make sure the new SQL has been run in Supabase." },
      { status: 500 }
    );
  }
}

// Removes entries from the leaderboard, or puts them back. Nothing is deleted.
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const check = await allowedMock(req, id);
  if (check.error) return check.error;

  const body = await req.json().catch(() => ({}));
  const ids: unknown[] = Array.isArray(body.attempt_ids) ? body.attempt_ids : [];
  if (
    (body.type !== "free" && body.type !== "students") ||
    typeof body.hidden !== "boolean" ||
    ids.length === 0 ||
    !ids.every(isUuid)
  ) {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  const table = body.type === "free" ? "free_attempts" : "attempts";
  for (let i = 0; i < ids.length; i += 100) {
    const { error } = await supabaseAdmin
      .from(table)
      .update({ hidden_from_leaderboard: body.hidden })
      .eq("mock_id", id)
      .in("id", ids.slice(i, i + 100) as string[]);
    if (error) return NextResponse.json({ error: "Could not save the change." }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
