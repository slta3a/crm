import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { fail, parseBody, ipFrom } from "@/lib/api";
import { getSession } from "@/lib/session";
import { withTenant } from "@/lib/scope";
import { logAudit } from "@/lib/audit";

export const runtime = "nodejs";

const schema = z.object({
  isActive: z.boolean().optional(),
  managerId: z.string().nullable().optional(),
  whatsappLink: z.string().max(300).nullable().optional(),
  name: z.string().min(2).optional(),
});

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  if (!session) return fail(401, "الجلسة غير صالحة — يرجى تسجيل الدخول");
  if (session.role !== "SUPER_ADMIN") return fail(403, "تعديل المستخدمين متاح لمالك الحساب فقط");

  const { id } = await params;
  const body = await request.json().catch(() => null);
  const parsed = parseBody(schema, body);
  if (!parsed.ok) return parsed.res;

  const user = await db.user.findFirst({ where: withTenant(session, { id }) });
  if (!user) return fail(404, "المستخدم غير موجود");

  if (user.id === session.userId && parsed.data.isActive === false) {
    return fail(400, "لا يمكنك تعطيل حسابك الحالي");
  }

  const updated = await db.user.update({
    where: { id: user.id },
    data: {
      ...(parsed.data.isActive !== undefined ? { isActive: parsed.data.isActive } : {}),
      ...(parsed.data.managerId !== undefined ? { managerId: parsed.data.managerId } : {}),
      ...(parsed.data.whatsappLink !== undefined ? { whatsappLink: parsed.data.whatsappLink } : {}),
      ...(parsed.data.name ? { name: parsed.data.name } : {}),
    },
  });

  await logAudit({
    tenantId: session.tenantId,
    actorId: session.userId,
    actorName: session.name,
    action: "تعديل بيانات مستخدم",
    entity: "User",
    entityId: user.id,
    before: { isActive: user.isActive, managerId: user.managerId, whatsappLink: user.whatsappLink },
    after: { isActive: updated.isActive, managerId: updated.managerId, whatsappLink: updated.whatsappLink },
    ip: ipFrom(request),
  });

  return NextResponse.json({ user: { id: updated.id, name: updated.name, isActive: updated.isActive } });
}
