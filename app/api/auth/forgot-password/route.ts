import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";
import { findStudent, findTeacher, cleanPhone } from "@/lib/find-user";

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const role = body.role === "teacher" ? "teacher" : "student";
  const identifier = String(body.identifier || "").trim();
  const contactPhone = cleanPhone(String(body.contact_phone || ""));
  const note = String(body.note || "").trim().slice(0, 300);

  if (!identifier || identifier.length > 120) {
    return NextResponse.json({ error: "Please enter your email or phone number." }, { status: 400 });
  }

  // Same answer whether the account exists or not, so nobody can use this form
  // to find out who has an account.
  const reply = {
    ok: true,
    message: "If an account exists with these details, your request has been sent to the admin. They will contact you to confirm it is you and give you a temporary password.",
  };

  const user = role === "teacher"
    ? await findTeacher(identifier)
    : await findStudent(identifier);

  if (!user) return NextResponse.json(reply);

  const { data: existing } = await supabaseAdmin
    .from("password_reset_requests")
    .select("id")
    .eq("role", role)
    .eq("user_id", user.id)
    .eq("status", "pending")
    .limit(1);

  if (!existing || existing.length === 0) {
    const { error } = await supabaseAdmin.from("password_reset_requests").insert({
      role,
      user_id: user.id,
      identifier,
      name: user.name,
      phone: contactPhone || null,
      note: note || null,
    });
    if (error) console.error("reset request insert failed:", error.message);
  }

  return NextResponse.json(reply);
}