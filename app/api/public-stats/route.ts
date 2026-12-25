import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";

export const dynamic = "force-dynamic";

export async function GET() {
  const [students, attempts, freeAttempts, mocks] = await Promise.all([
    supabaseAdmin
      .from("students")
      .select("id", { count: "exact", head: true })
      .eq("approval_status", "approved"),
    supabaseAdmin
      .from("attempts")
      .select("id", { count: "exact", head: true })
      .neq("status", "in_progress"),
    supabaseAdmin
      .from("free_attempts")
      .select("id", { count: "exact", head: true })
      .neq("status", "in_progress"),
    supabaseAdmin.from("mocks").select("id", { count: "exact", head: true }),
  ]);

  const res = NextResponse.json({
    students: students.count || 0,
    tests: (attempts.count || 0) + (freeAttempts.count || 0),
    mocks: mocks.count || 0,
  });
  res.headers.set("Cache-Control", "public, s-maxage=300, stale-while-revalidate=600");
  return res;
}