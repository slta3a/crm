import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { ok, fail, parseBody, ipFrom } from "@/lib/api";
import { getSession } from "@/lib/session";
import { withTenant, visibleUserIds } from "@/lib/scope";
import { maskPhone } from "@/lib/format";
import { logAudit } from "@/lib/audit";
import { LEAD_STATUSES, LEAD_SOURCES } from "@/lib/constants";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const session = await getSession();
  if (!session) return fail(401, "الجلسة غير صالحة — يرجى تسجيل الدخول");

  const url = new URL(request.url);
  const status = url.searchParams.get("status") ?? "";
  const source = url.searchParams.get("source") ?? "";
  const q = url.searchParams.get("q") ?? "";

  // عزل البيانات حسب الهرمية: السيلز يرى ليدزه فقط، المدير فريقه، المالك الكل
  const visibleIds = await visibleUserIds(session);
  const roleFilter = session.role === "SUPER_ADMIN" ? {} : { assignedTo: { in: visibleIds } };

  const where = withTenant(session, {
    ...roleFilter,
    ...(status ? { status } : {}),
    ...(source ? { source } : {}),
    ...(q
      ? { OR: [{ name: { contains: q } }, { phone: { contains: q } }, { notes: { contains: q } }] }
      : {}),
  });

  const leads = await db.lead.findMany({ where, orderBy: { createdAt: "desc" }, take: 500 });

  const [projects, users] = await Promise.all([
    db.project.findMany({
      where: withTenant(session),
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
    db.user.findMany({
      where: withTenant(session, { isActive: true }),
      select: { id: true, name: true, role: true },
      orderBy: { name: "asc" },
    }),
  ]);

  const projectMap = new Map(projects.map((p) => [p.id, p.name]));
  const userMap = new Map(users.map((u) => [u.id, u.name]));
  const salesView = session.role === "SALES";

  return ok({
    leads: leads.map((l) => ({
      id: l.id,
      name: l.name,
      phone: salesView ? maskPhone(l.phone) : l.phone,
      masked: salesView,
      source: l.source,
      status: l.status,
      sentiment: l.sentiment,
      budget: l.budget,
      projectId: l.projectId,
      projectName: l.projectId ? projectMap.get(l.projectId) ?? null : null,
      assignedTo: l.assignedTo,
      assignedName: l.assignedTo ? userMap.get(l.assignedTo) ?? null : null,
      notes: l.notes,
      interactions: l.interactions,
      lastContactAt: l.lastContactAt,
      createdAt: l.createdAt,
    })),
    meta: {
      role: session.role,
      canExport: session.role !== "SALES",
      statuses: LEAD_STATUSES,
      sources: LEAD_SOURCES,
      projects,
      users,
    },
  });
}

const createSchema = z.object({
  name: z.string().min(2, "اسم العميل مطلوب"),
  phone: z.string().min(8, "رقم الهاتف غير صحيح (8 أرقام على الأقل)"),
  source: z
    .string()
    .refine((s) => (LEAD_SOURCES as readonly string[]).includes(s), "المصدر غير معروف")
    .optional(),
  projectId: z.string().optional().nullable(),
  budget: z.number().int().min(0).optional().nullable(),
  notes: z.string().max(2000).optional().nullable(),
  assignedTo: z.string().optional().nullable(),
});

/** اختيار تلقائي للمندوب الأقل عبئاً عند تشغيل التوزيع التلقائي */
async function autoAssign(session: { tenantId: string; userId: string; role: string }): Promise<string | null> {
  const settings = await db.automationSettings.findUnique({ where: { tenantId: session.tenantId } });
  if (!settings?.autoDistribute) return null;
  if (session.role === "SALES") return session.userId;
  const salesUsers = await db.user.findMany({
    where: { tenantId: session.tenantId, role: "SALES", isActive: true },
    select: { id: true },
  });
  if (salesUsers.length === 0) return null;
  const counts = await db.lead.groupBy({
    by: ["assignedTo"],
    where: { tenantId: session.tenantId, assignedTo: { in: salesUsers.map((u) => u.id) } },
    _count: { id: true },
  });
  const countMap = new Map(counts.map((c) => [c.assignedTo ?? "", c._count.id]));
  return salesUsers.sort((a, b) => (countMap.get(a.id) ?? 0) - (countMap.get(b.id) ?? 0))[0].id;
}

export async function POST(request: Request) {
  const session = await getSession();
  if (!session) return fail(401, "الجلسة غير صالحة — يرجى تسجيل الدخول");

  const body = await request.json().catch(() => null);
  const parsed = parseBody(createSchema, body);
  if (!parsed.ok) return parsed.res;

  let assignedTo = parsed.data.assignedTo ?? null;
  if (!assignedTo) assignedTo = await autoAssign(session);

  const lead = await db.lead.create({
    data: {
      ...withTenant(session, {}),
      name: parsed.data.name,
      phone: parsed.data.phone,
      source: parsed.data.source ?? "يدوي",
      status: "جديد",
      sentiment: "جديد",
      projectId: parsed.data.projectId ?? null,
      budget: parsed.data.budget ?? null,
      notes: parsed.data.notes ?? null,
      assignedTo,
    },
  });

  await logAudit({
    tenantId: session.tenantId,
    actorId: session.userId,
    actorName: session.name,
    action: "إضافة عميل محتمل جديد",
    entity: "Lead",
    entityId: lead.id,
    after: { name: lead.name, source: lead.source, assignedTo },
    ip: ipFrom(request),
  });

  return NextResponse.json({ lead }, { status: 201 });
}
