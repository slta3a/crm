import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { ok, fail, parseBody, ipFrom } from "@/lib/api";
import { getSession } from "@/lib/session";
import { withTenant, visibleUserIds } from "@/lib/scope";
import { logAudit } from "@/lib/audit";

export const runtime = "nodejs";

export async function GET() {
  const session = await getSession();
  if (!session) return fail(401, "الجلسة غير صالحة — يرجى تسجيل الدخول");

  const visibleIds = await visibleUserIds(session);
  const where = withTenant(session, {
    ...(session.role === "SUPER_ADMIN"
      ? {}
      : { OR: [{ assigneeId: { in: visibleIds } }, { assigneeId: null }] }),
  });
  const tasks = await db.task.findMany({ where, orderBy: { dueAt: "asc" }, take: 300 });

  const now = new Date();
  const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const endToday = new Date(startToday.getTime() + 24 * 60 * 60 * 1000);

  const overdue = tasks.filter((t) => !t.done && t.dueAt < startToday);
  const today = tasks.filter((t) => t.dueAt >= startToday && t.dueAt < endToday && !t.done);
  const upcoming = tasks.filter((t) => t.dueAt >= endToday && !t.done);
  const doneList = tasks.filter((t) => t.done).slice(0, 30);

  // "جديد غير متواصل معه": ليدز أُنشئت قبل أكثر من 48 ساعة دون أي تواصل
  const untouched = await db.lead.findMany({
    where: withTenant(session, {
      lastContactAt: null,
      createdAt: { lt: new Date(now.getTime() - 48 * 60 * 60 * 1000) },
      ...(session.role === "SUPER_ADMIN" ? {} : { OR: [{ assignedTo: { in: visibleIds } }, { assignedTo: null }] }),
    }),
    orderBy: { createdAt: "asc" },
    take: 50,
    select: { id: true, name: true, phone: true, source: true, createdAt: true },
  });

  const leads = await db.lead.findMany({
    where: withTenant(session, {}),
    select: { id: true, name: true },
    orderBy: { createdAt: "desc" },
    take: 300,
  });

  return ok({ overdue, today, upcoming, done: doneList, untouched, leads });
}

const schema = z.object({
  title: z.string().min(2, "عنوان المهمة مطلوب"),
  leadId: z.string().nullable().optional(),
  assigneeId: z.string().nullable().optional(),
  dueAt: z.string().refine((s) => !Number.isNaN(Date.parse(s)), "تاريخ/وقت غير صحيح"),
});

export async function POST(request: Request) {
  const session = await getSession();
  if (!session) return fail(401, "الجلسة غير صالحة — يرجى تسجيل الدخول");

  const body = await request.json().catch(() => null);
  const parsed = parseBody(schema, body);
  if (!parsed.ok) return parsed.res;

  const task = await db.task.create({
    data: {
      ...withTenant(session, {}),
      title: parsed.data.title,
      leadId: parsed.data.leadId ?? null,
      assigneeId: parsed.data.assigneeId ?? session.userId,
      dueAt: new Date(parsed.data.dueAt),
    },
  });

  await logAudit({
    tenantId: session.tenantId,
    actorId: session.userId,
    actorName: session.name,
    action: "إنشاء مهمة جديدة",
    entity: "Task",
    entityId: task.id,
    after: { title: task.title, dueAt: task.dueAt },
    ip: ipFrom(request),
  });

  return NextResponse.json({ task }, { status: 201 });
}
