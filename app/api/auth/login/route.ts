import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { supabaseAdmin } from "@/lib/supabase";
import { signSession, sessionCookie } from "@/lib/auth";
import { findStudent, findTeacher, findAdmin } from "@/lib/find-user";

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const role = String(body.role || "");
  const identifier = String(body.identifier || "").trim();
  const password = String(body.password || "");

  if (!role || !identifier || !password) {
    return NextResponse.json({ error: "Missing fields" }, { status: 400 });
  }

  const ip = req.headers.get("x-forwarded-for") || "unknown";
  const ua = req.headers.get("user-agent") || "unknown";

  const invalid = () =>
    NextResponse.json({ error: "Invalid credentials" }, { status: 401 });

  async function finish(user: any, userRole: "admin" | "teacher" | "student", email: string) {
    await supabaseAdmin.from("login_logs").insert({
      user_id: user.id,
      user_role: userRole,
      user_name: user.name,
      user_email: email,
      ip_address: ip,
      user_agent: ua,
    });
    const token = signSession({ id: user.id, role: userRole, name: user.name });
    const res = NextResponse.json({ ok: true, role: userRole, name: user.name });
    res.headers.set("Set-Cookie", sessionCookie(token));
    return res;
  }

  if (role === "admin") {
    const admin = await findAdmin(identifier);
    if (!admin) return invalid();
    const valid = await bcrypt.compare(password, admin.password_hash);
    if (!valid) return invalid();
    return finish(admin, "admin", admin.email);
  }

  if (role === "teacher") {
    const teacher = await findTeacher(identifier);
    if (!teacher) return invalid();
    const valid = await bcrypt.compare(password, teacher.password_hash);
    if (!valid) return invalid();
    return finish(teacher, "teacher", teacher.email);
  }

  if (role === "student") {
    const student = await findStudent(identifier);
    if (!student) return invalid();

    const valid = await bcrypt.compare(password, student.password_hash);
    if (!valid) return invalid();

    // Status checks happen only after the password is correct
    if (student.approval_status === "pending") {
      return NextResponse.json(
        { error: "Your account is waiting for approval. We will contact you on WhatsApp once it is approved." },
        { status: 403 }
      );
    }
    if (student.approval_status === "rejected") {
      return NextResponse.json(
        { error: "Your registration was not approved. Please contact support." },
        { status: 403 }
      );
    }
    if (student.is_disabled) {
      return NextResponse.json(
        { error: "Your account has been disabled. Contact your teacher." },
        { status: 403 }
      );
    }

    return finish(student, "student", student.email || student.phone || "");
  }

  return NextResponse.json({ error: "Invalid role" }, { status: 400 });
}