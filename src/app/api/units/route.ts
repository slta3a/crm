import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { fail, parseBody, ipFrom } from "@/lib/api";
import { getSession } from "@/lib/session";
import { withTenant } from "@/lib/scope";
import { logAudit } from "@/lib/audit";
import { PLANS } from "@/lib/pricing";
import { UNIT_TYPES, UNIT_STATUSES } from "@/lib/constants";

export const runtime = "nodejs";

const schema = z.object({
  projectId: z.string().min(1, "المشروع مطلوب"),
  code: z.string().min(1, "كود الوحدة مطلوب"),
  type: z.string().refine((t) => (UNIT_TYPES as readonly string[]).includes(t), "نوع الوحدة غير معروف"),
  price: z.number().int().min(0, "السعر مطلوب"),
  area: z.number().int().min(0).nullable().optional(),
  status: z
    .string()
    .refine((s) => (UNIT_STATUSES as readonly string[]).includes(s), "حالة الوحدة غير معروفة")
    .optional(),
});

export async function POST(request: Request) {
  const session = await getSession();
  if (!session) return fail(401, "الجلسة غير صالحة — يرجى تسجيل الدخول");

  const body = await request.json().catch(() => null);
  const parsed = parseBody(schema, body);
  if (!parsed.ok) return parsed.res;

  const project = await db.project.findFirst({ where: withTenant(session, { id: parsed.data.projectId }) });
  if (!project) return fail(404, "المشروع غير موجود");

  // حد الوحدات حسب الباقة (عدد لا نهائي لباقة 30 مستخدماً)
  const tenant = await db.tenant.findUnique({ where: { id: session.tenantId } });
  if (tenant) {
    const plan = PLANS[tenant.plan as keyof typeof PLANS] ?? PLANS.trial;
    if (plan.unitQuota !== null) {
      const unitsUsed = await db.unit.count({ where: withTenant(session, {}) });
      if (unitsUsed >= plan.unitQuota) {
        return fail(403, `وصلت إلى حد الوحدات في باقتك الحالية (${plan.unitQuota} وحدة) — قم بالترقية لإضافة وحدات`);
      }
    }
  }

  const unit = await db.unit.create({
    data: {
      ...withTenant(session, {}),
      projectId: parsed.data.projectId,
      code: parsed.data.code,
      type: parsed.data.type,
      price: parsed.data.price,
      area: parsed.data.area ?? null,
      status: parsed.data.status ?? "متاح",
    },
  });

  await logAudit({
    tenantId: session.tenantId,
    actorId: session.userId,
    actorName: session.name,
    action: "إضافة وحدة جديدة",
    entity: "Unit",
    entityId: unit.id,
    after: { code: unit.code, price: unit.price, project: project.name },
    ip: ipFrom(request),
  });

  return NextResponse.json({ unit }, { status: 201 });
}
