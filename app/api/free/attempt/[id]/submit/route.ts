import { NextRequest, NextResponse } from "next/server";
import { isUuid, submitFreeAttempt } from "@/lib/free-mocks";

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isUuid(id)) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const body = await req.json().catch(() => ({}));
  const result = await submitFreeAttempt(id, !!body.auto);
  if (!result) return NextResponse.json({ error: "Not found" }, { status: 404 });

  return NextResponse.json({ ok: true, status: result.status });
}