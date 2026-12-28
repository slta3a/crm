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
  if (session.role !== "SUPER_ADMIN") return fail(403, "حذف الأهداف متاح لمالك الحساب فقط");

  const { id } = await params;
  const goal = await db.goal.findFirst({ where: withTenant(session, { id }) });
  if (!goal) return fail(404, "الهدف غير موجود");

  await db.goal.delete({ where: { id: goal.id } });
  await logAudit({
    tenantId: session.tenantId,
    actorId: session.userId,
    actorName: session.name,
    action: "حذف هدف",
    entity: "Goal",
    entityId: goal.id,
    before: { type: goal.type, target: goal.target },
    ip: ipFrom(request),
  });

  return NextResponse.json({ ok: true });
}
