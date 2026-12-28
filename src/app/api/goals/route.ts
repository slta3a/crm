import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { ok, fail, parseBody, ipFrom } from "@/lib/api";
import { getSession } from "@/lib/session";
import { withTenant } from "@/lib/scope";
import { logAudit } from "@/lib/audit";
import { GOAL_TYPES } from "@/lib/constants";

export const runtime = "nodejs";

export async function GET() {
  const session = await getSession();
  if (!session) return fail(401, "الجلسة غير صالحة — يرجى تسجيل الدخول");

  const goals = await db.goal.findMany({ where: withTenant(session, {}), orderBy: { createdAt: "desc" } });
  const users = await db.user.findMany({
    where: withTenant(session, {}),
    select: { id: true, name: true, role: true },
  });
  const userMap = new Map(users.map((u) => [u.id, u]));

  const leads = await db.lead.findMany({
    where: withTenant(session, {}),
    select: { id: true, assignedTo: true, interactions: true, status: true },
  });
  const appointments = await db.appointment.findMany({
    where: withTenant(session, { type: "معاينة" }),
    select: { leadId: true },
  });
  const leadById = new Map(leads.map((l) => [l.id, l]));

  const result = goals.map((g) => {
    let progress = 0;
    if (g.scope === "team") {
      if (g.type === "calls") progress = leads.reduce((s, l) => s + (l.interactions ?? 0), 0);
      if (g.type === "viewings") progress = appointments.length;
      if (g.type === "sales") progress = leads.filter((l) => l.status === "تعاقد").length;
    } else if (g.userId) {
      if (g.type === "calls") progress = leads.filter((l) => l.assignedTo === g.userId).reduce((s, l) => s + (l.interactions ?? 0), 0);
      if (g.type === "viewings")
        progress = appointments.filter((a) => a.leadId && leadById.get(a.leadId)?.assignedTo === g.userId).length;
      if (g.type === "sales") progress = leads.filter((l) => l.assignedTo === g.userId && l.status === "تعاقد").length;
    }
    const target = g.target || 1;
    return {
      ...g,
      ownerName: g.userId ? userMap.get(g.userId)?.name ?? "—" : "الفريق كامل",
      progress,
      progressPct: Math.min(100, Math.round((progress / target) * 100)),
      typeLabel: GOAL_TYPES[g.type]?.ar ?? g.type,
      typeUnit: GOAL_TYPES[g.type]?.unit ?? "",
    };
  });

  return ok({ goals: result, users, canManage: session.role === "SUPER_ADMIN" });
}

const schema = z.object({
  userId: z.string().nullable().optional(),
  scope: z.enum(["individual", "team"]).optional(),
  type: z.enum(["calls", "viewings", "sales"]),
  target: z.number().int().min(1, "الهدف مطلوب (1 على الأقل)"),
  periodStart: z.string(),
  periodEnd: z.string(),
});

export async function POST(request: Request) {
  const session = await getSession();
  if (!session) return fail(401, "الجلسة غير صالحة — يرجى تسجيل الدخول");
  if (session.role !== "SUPER_ADMIN")
    return fail(403, "إدارة الأهداف متاحة لمالك الحساب فقط");

  const body = await request.json().catch(() => null);
  const parsed = parseBody(schema, body);
  if (!parsed.ok) return parsed.res;

  const goal = await db.goal.create({
    data: {
      ...withTenant(session, {}),
      userId: parsed.data.userId ?? null,
      scope: parsed.data.userId ? "individual" : parsed.data.scope ?? "team",
      type: parsed.data.type,
      target: parsed.data.target,
      periodStart: new Date(parsed.data.periodStart),
      periodEnd: new Date(parsed.data.periodEnd),
    },
  });

  await logAudit({
    tenantId: session.tenantId,
    actorId: session.userId,
    actorName: session.name,
    action: "إنشاء هدف جديد",
    entity: "Goal",
    entityId: goal.id,
    after: { type: goal.type, target: goal.target, scope: goal.scope },
    ip: ipFrom(request),
  });

  return NextResponse.json({ goal }, { status: 201 });
}
