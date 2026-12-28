import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { ok, fail, parseBody, ipFrom } from "@/lib/api";
import { getSession } from "@/lib/session";
import { withTenant } from "@/lib/scope";
import { logAudit } from "@/lib/audit";
import { PLANS } from "@/lib/pricing";

export const runtime = "nodejs";

export async function GET() {
  const session = await getSession();
  if (!session) return fail(401, "الجلسة غير صالحة — يرجى تسجيل الدخول");

  const tenant = await db.tenant.findUnique({ where: { id: session.tenantId } });
  if (!tenant) return fail(404, "الشركة غير موجودة");

  const [projects, units] = await Promise.all([
    db.project.findMany({ where: withTenant(session), orderBy: { createdAt: "desc" } }),
    db.unit.findMany({ where: withTenant(session), orderBy: { code: "asc" } }),
  ]);

  const plan = PLANS[tenant.plan as keyof typeof PLANS] ?? PLANS.trial;
  const unitsUsed = units.length;
  const quota = plan.unitQuota;
  const usagePct = quota ? Math.min(100, Math.round((unitsUsed / quota) * 100)) : 0;

  return ok({
    projects: projects.map((p) => ({
      ...p,
      units: units.filter((u) => u.projectId === p.id),
      unitsCount: units.filter((u) => u.projectId === p.id).length,
    })),
    quota: {
      plan: tenant.plan,
      planLabel: plan.label,
      unitsUsed,
      quota,
      unlimited: quota === null,
      usagePct,
      warning: quota !== null && unitsUsed >= quota * 0.8,
      warningMsg:
        quota !== null && unitsUsed >= quota * 0.8
          ? "اقتربت من حد الوحدات المسموح به في باقتك الحالية — يمكنك الترقية لرفع الحد"
          : null,
    },
  });
}

const schema = z.object({
  name: z.string().min(2, "اسم المشروع مطلوب"),
  location: z.string().max(200).nullable().optional(),
  description: z.string().max(1000).nullable().optional(),
});

export async function POST(request: Request) {
  const session = await getSession();
  if (!session) return fail(401, "الجلسة غير صالحة — يرجى تسجيل الدخول");

  const body = await request.json().catch(() => null);
  const parsed = parseBody(schema, body);
  if (!parsed.ok) return parsed.res;

  const project = await db.project.create({
    data: {
      ...withTenant(session, {}),
      name: parsed.data.name,
      location: parsed.data.location ?? null,
      description: parsed.data.description ?? null,
    },
  });

  await logAudit({
    tenantId: session.tenantId,
    actorId: session.userId,
    actorName: session.name,
    action: "إنشاء مشروع جديد",
    entity: "Project",
    entityId: project.id,
    after: { name: project.name },
    ip: ipFrom(request),
  });

  return NextResponse.json({ project }, { status: 201 });
}
