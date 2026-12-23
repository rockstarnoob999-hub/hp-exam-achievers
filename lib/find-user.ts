import { supabaseAdmin } from "@/lib/supabase";

// Turns +91 98765 43210, 09876543210 etc. into 9876543210
export function cleanPhone(raw: string): string {
  let p = (raw || "").replace(/[\s\-()]/g, "");
  if (p.startsWith("+91")) p = p.slice(3);
  else if (p.length === 12 && p.startsWith("91")) p = p.slice(2);
  else if (p.length === 11 && p.startsWith("0")) p = p.slice(1);
  return p;
}

async function firstMatch(table: string, column: string, value: string) {
  if (!value) return null;
  const { data } = await supabaseAdmin
    .from(table)
    .select("*")
    .eq(column, value)
    .limit(1);
  return data && data.length > 0 ? (data[0] as any) : null;
}

export async function findStudent(identifier: string) {
  const id = identifier.trim();
  const lower = id.toLowerCase();
  const phone = cleanPhone(id);
  return (
    (await firstMatch("students", "email", id)) ||
    (lower !== id ? await firstMatch("students", "email", lower) : null) ||
    (await firstMatch("students", "phone", id)) ||
    (phone !== id ? await firstMatch("students", "phone", phone) : null)
  );
}

export async function findTeacher(identifier: string) {
  const id = identifier.trim();
  const lower = id.toLowerCase();
  return (
    (await firstMatch("teachers", "email", id)) ||
    (lower !== id ? await firstMatch("teachers", "email", lower) : null)
  );
}

export async function findAdmin(identifier: string) {
  const id = identifier.trim();
  const lower = id.toLowerCase();
  return (
    (await firstMatch("admins", "email", id)) ||
    (lower !== id ? await firstMatch("admins", "email", lower) : null)
  );
}