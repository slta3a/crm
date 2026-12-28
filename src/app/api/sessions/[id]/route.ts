import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { fail } from "@/lib/api";
import { getSession } from "@/lib/session";

export const runtime = "nodejs";

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  if (!session) return fail(401, "الجلسة غير صالحة — يرجى تسجيل الدخول");

  const { id } = await params;
  const row = await db.refreshToken.findFirst({ where: { id, userId: session.userId, revokedAt: null } });
  if (!row) return fail(404, "الجلسة غير موجودة");

  await db.refreshToken.update({ where: { id: row.id }, data: { revokedAt: new Date() } });
  return NextResponse.json({ ok: true });
}
