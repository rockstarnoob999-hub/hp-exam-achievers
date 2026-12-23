import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { supabaseAdmin } from "@/lib/supabase";
import { HP_DISTRICTS } from "@/lib/districts";
import { cleanPhone } from "@/lib/find-user";

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));

  const firstName = String(body.first_name || "").trim();
  const surname = String(body.surname || "").trim();
  const email = String(body.email || "").trim().toLowerCase();
  const phone = cleanPhone(String(body.phone || ""));
  const district = String(body.district || "").trim();
  const password = String(body.password || "");

  if (!firstName || !surname) {
    return NextResponse.json({ error: "Please enter your name and surname." }, { status: 400 });
  }
  if (firstName.length > 50 || surname.length > 50) {
    return NextResponse.json({ error: "Name is too long." }, { status: 400 });
  }
  if (!/^[6-9]\d{9}$/.test(phone)) {
    return NextResponse.json({ error: "Enter a valid 10 digit mobile number." }, { status: 400 });
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 120) {
    return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 });
  }
  if (!HP_DISTRICTS.includes(district as any)) {
    return NextResponse.json({ error: "Please choose your district." }, { status: 400 });
  }
  if (password.length < 6 || password.length > 72) {
    return NextResponse.json({ error: "Password must be 6 to 72 characters." }, { status: 400 });
  }

  const duplicateMessage = "An account with this phone number or email already exists. Try logging in, or use Forgot password.";

  const { data: byEmail } = await supabaseAdmin
    .from("students").select("id").eq("email", email).limit(1);
  if (byEmail && byEmail.length > 0) {
    return NextResponse.json({ error: duplicateMessage }, { status: 409 });
  }

  const { data: byPhone } = await supabaseAdmin
    .from("students").select("id").eq("phone", phone).limit(1);
  if (byPhone && byPhone.length > 0) {
    return NextResponse.json({ error: duplicateMessage }, { status: 409 });
  }

  const password_hash = await bcrypt.hash(password, 10);

  const { error } = await supabaseAdmin.from("students").insert({
    name: firstName + " " + surname,
    surname,
    email,
    phone,
    district,
    password_hash,
    attempts_allowed: 3,
    is_disabled: false,
    self_registered: true,
    approval_status: "pending",
    teacher_id: null,
  });

  if (error) {
    if ((error as any).code === "23505") {
      return NextResponse.json({ error: duplicateMessage }, { status: 409 });
    }
    console.error("signup insert failed:", error.message);
    return NextResponse.json(
      { error: "Could not create your account. Please try again or contact support." },
      { status: 500 }
    );
  }

  return NextResponse.json({
    ok: true,
    message: "Your ID request has been submitted. You can log in once it is approved.",
  });
}