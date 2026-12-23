import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { supabaseAdmin } from "@/lib/supabase";
import { getSession } from "@/lib/auth";

export async function GET(req: NextRequest) {
  const session = getSession(req);
  if (!session || session.role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data: pendingStudents } = await supabaseAdmin
    .from("students")
    .select("id, name, surname, email, phone, district, created_at")
    .eq("approval_status", "pending")
    .order("created_at", { ascending: true });

  const { data: resets } = await supabaseAdmin
    .from("password_reset_requests")
    .select("*")
    .eq("status", "pending")
    .order("created_at", { ascending: true });

  const resetList = resets || [];

  // Show the details we have on file, so the admin can check them
  // against what the person tells them on the phone.
  const studentIds = resetList.filter((r: any) => r.role === "student" && r.user_id).map((r: any) => r.user_id);
  const teacherIds = resetList.filter((r: any) => r.role === "teacher" && r.user_id).map((r: any) => r.user_id);

  const studentMap: Record<string, any> = {};
  if (studentIds.length > 0) {
    const { data } = await supabaseAdmin
      .from("students")
      .select("id, name, email, phone, district")
      .in("id", studentIds);
    (data || []).forEach((s: any) => { studentMap[s.id] = s; });
  }

  const teacherMap: Record<string, any> = {};
  if (teacherIds.length > 0) {
    const { data } = await supabaseAdmin
      .from("teachers")
      .select("id, name, email")
      .in("id", teacherIds);
    (data || []).forEach((t: any) => { teacherMap[t.id] = t; });
  }

  const resetsWithUser = resetList.map((r: any) => ({
    ...r,
    user: (r.role === "student" ? studentMap[r.user_id] : teacherMap[r.user_id]) || null,
  }));

  return NextResponse.json({
    pending_students: pendingStudents || [],
    resets: resetsWithUser,
  });
}

export async function PATCH(req: NextRequest) {
  const session = getSession(req);
  if (!session || session.role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json().catch(() => ({}));
  const action = String(body.action || "");

  if (action === "approve_student") {
    if (!body.student_id) return NextResponse.json({ error: "student_id required" }, { status: 400 });
    const update: Record<string, any> = { approval_status: "approved" };

    // Optional: put the student under a teacher so that teacher can assign mocks
    if (body.teacher_id) {
      const { data: t } = await supabaseAdmin
        .from("teachers").select("id").eq("id", body.teacher_id).limit(1);
      if (!t || t.length === 0) {
        return NextResponse.json({ error: "Teacher not found" }, { status: 400 });
      }
      update.teacher_id = body.teacher_id;
    }

    const { error } = await supabaseAdmin.from("students").update(update).eq("id", body.student_id);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true });
  }

  if (action === "reject_student") {
    if (!body.student_id) return NextResponse.json({ error: "student_id required" }, { status: 400 });
    const { error } = await supabaseAdmin
      .from("students").update({ approval_status: "rejected" }).eq("id", body.student_id);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true });
  }

  if (action === "resolve_reset") {
    const newPassword = String(body.new_password || "");
    if (!body.request_id) return NextResponse.json({ error: "request_id required" }, { status: 400 });
    if (newPassword.length < 6) {
      return NextResponse.json({ error: "Password must be at least 6 characters." }, { status: 400 });
    }

    const { data: reqRows } = await supabaseAdmin
      .from("password_reset_requests")
      .select("*")
      .eq("id", body.request_id)
      .eq("status", "pending")
      .limit(1);
    const request = reqRows && reqRows.length > 0 ? (reqRows[0] as any) : null;
    if (!request || !request.user_id) {
      return NextResponse.json({ error: "Request not found or already handled." }, { status: 404 });
    }

    const password_hash = await bcrypt.hash(newPassword, 10);
    const table = request.role === "teacher" ? "teachers" : "students";
    const { error: pwError } = await supabaseAdmin
      .from(table).update({ password_hash }).eq("id", request.user_id);
    if (pwError) return NextResponse.json({ error: pwError.message }, { status: 500 });

    await supabaseAdmin
      .from("password_reset_requests")
      .update({ status: "done", handled_at: new Date().toISOString(), handled_by: session.name })
      .eq("id", request.id);

    return NextResponse.json({ ok: true });
  }

  if (action === "reject_reset") {
    if (!body.request_id) return NextResponse.json({ error: "request_id required" }, { status: 400 });
    const { error } = await supabaseAdmin
      .from("password_reset_requests")
      .update({ status: "rejected", handled_at: new Date().toISOString(), handled_by: session.name })
      .eq("id", body.request_id);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: "Unknown action" }, { status: 400 });
}