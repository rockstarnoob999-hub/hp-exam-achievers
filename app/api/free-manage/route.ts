import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";
import { getSession } from "@/lib/auth";
import { isUuid } from "@/lib/free-mocks";

const MAX_FREE = 6;

export async function GET(req: NextRequest) {
  const session = getSession(req);
  if (!session || (session.role !== "teacher" && session.role !== "admin")) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let query = supabaseAdmin
    .from("mocks")
    .select("id, title, exam_name, total_marks, is_free, created_at")
    .order("created_at", { ascending: false });
  if (session.role === "teacher") query = query.eq("teacher_id", session.id);

  const { data: mocks, error } = await query;
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const list = await Promise.all(
    (mocks || []).map(async (m: any) => {
      const { count } = await supabaseAdmin
        .from("questions")
        .select("id", { count: "exact", head: true })
        .eq("mock_id", m.id);
      return { ...m, is_free: !!m.is_free, question_count: count || 0 };
    })
  );

  const { count: freeCount } = await supabaseAdmin
    .from("mocks")
    .select("id", { count: "exact", head: true })
    .eq("is_free", true);

  return NextResponse.json({ mocks: list, free_count: freeCount || 0, max_free: MAX_FREE });
}

export async function PATCH(req: NextRequest) {
  const session = getSession(req);
  if (!session || (session.role !== "teacher" && session.role !== "admin")) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json().catch(() => ({}));
  if (!isUuid(body.mock_id) || typeof body.is_free !== "boolean") {
    return NextResponse.json({ error: "mock_id and is_free are required" }, { status: 400 });
  }

  const { data: rows } = await supabaseAdmin
    .from("mocks")
    .select("id, teacher_id, is_free")
    .eq("id", body.mock_id)
    .limit(1);
  const mock: any = rows && rows.length > 0 ? rows[0] : null;
  if (!mock) return NextResponse.json({ error: "Mock not found" }, { status: 404 });
  if (session.role === "teacher" && mock.teacher_id !== session.id) {
    return NextResponse.json({ error: "Mock not found" }, { status: 404 });
  }

  if (body.is_free && !mock.is_free) {
    const { count: qCount } = await supabaseAdmin
      .from("questions")
      .select("id", { count: "exact", head: true })
      .eq("mock_id", body.mock_id);
    if (!qCount) {
      return NextResponse.json({ error: "Add questions to this mock before making it free." }, { status: 400 });
    }

    const { count: freeCount } = await supabaseAdmin
      .from("mocks")
      .select("id", { count: "exact", head: true })
      .eq("is_free", true);
    if ((freeCount || 0) >= MAX_FREE) {
      return NextResponse.json(
        { error: "You can have at most " + MAX_FREE + " free mocks. Turn one off first." },
        { status: 400 }
      );
    }
  }

  const { error } = await supabaseAdmin
    .from("mocks")
    .update({ is_free: body.is_free })
    .eq("id", body.mock_id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  return NextResponse.json({ ok: true });
}