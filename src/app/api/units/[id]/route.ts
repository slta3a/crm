import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { fail, parseBody, ipFrom } from "@/lib/api";
import { getSession } from "@/lib/session";
import { withTenant } from "@/lib/scope";
import { logAudit } from "@/lib/audit";
import { UNIT_STATUSES } from "@/lib/constants";

export const runtime = "nodejs";

const schema = z.object({
  code: z.string().min(1).optional(),
  type: z.string().optional(),
  price: z.number().int().min(0).optional(),
  area: z.number().int().min(0).nullable().optional(),
  status: z.string().optional(),
});

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  if (!session) return fail(401, "الجلسة غير صالحة — يرجى تسجيل الدخول");
  const { id } = await params;

  const body = await request.json().catch(() => null);
  const parsed = parseBody(schema, body);
  if (!parsed.ok) return parsed.res;

  const unit = await db.unit.findFirst({ where: withTenant(session, { id }) });
  if (!unit) return fail(404, "الوحدة غير موجودة");

  const updated = await db.unit.update({
    where: { id: unit.id },
    data: {
      ...(parsed.data.code ? { code: parsed.data.code } : {}),
      ...(parsed.data.type ? { type: parsed.data.type } : {}),
      ...(parsed.data.price !== undefined ? { price: parsed.data.price } : {}),
      ...(parsed.data.area !== undefined ? { area: parsed.data.area } : {}),
      ...(parsed.data.status ? { status: parsed.data.status } : {}),
    },
  });

  await logAudit({
    tenantId: session.tenantId,
    actorId: session.userId,
    actorName: session.name,
    action: "تعديل وحدة",
    entity: "Unit",
    entityId: unit.id,
    before: { code: unit.code, status: unit.status, price: unit.price },
    after: { code: updated.code, status: updated.status, price: updated.price },
    ip: ipFrom(request),
  });

  return NextResponse.json({ unit: updated });
}

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  if (!session) return fail(401, "الجلسة غير صالحة — يرجى تسجيل الدخول");
  const { id } = await params;

  const unit = await db.unit.findFirst({ where: withTenant(session, { id }) });
  if (!unit) return fail(404, "الوحدة غير موجودة");

  await db.unit.delete({ where: { id: unit.id } });
  await logAudit({
    tenantId: session.tenantId,
    actorId: session.userId,
    actorName: session.name,
    action: "حذف وحدة",
    entity: "Unit",
    entityId: unit.id,
    before: { code: unit.code },
    ip: ipFrom(request),
  });

  return NextResponse.json({ ok: true });
}
