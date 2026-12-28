import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { fail, ipFrom } from "@/lib/api";
import { getSession } from "@/lib/session";
import { withTenant } from "@/lib/scope";
import { logAudit } from "@/lib/audit";

export const runtime = "nodejs";

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  if (!session) return fail(401, "الجلسة غير صالحة — يرجى تسجيل الدخول");
  const { id } = await params;

  const appointment = await db.appointment.findFirst({
    where: withTenant(session, { id }),
  });
  if (!appointment) return fail(404, "الموعد غير موجود");

  await db.appointment.delete({ where: { id: appointment.id } });
  await logAudit({
    tenantId: session.tenantId,
    actorId: session.userId,
    actorName: session.name,
    action: "حذف موعد",
    entity: "Appointment",
    entityId: appointment.id,
    before: { title: appointment.title, at: appointment.at },
    ip: ipFrom(request),
  });

  return NextResponse.json({ ok: true });
}
