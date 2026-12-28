import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { ok, fail, parseBody, ipFrom } from "@/lib/api";
import { getSession } from "@/lib/session";
import { withTenant } from "@/lib/scope";
import { logAudit } from "@/lib/audit";
import { APPOINTMENT_TYPES } from "@/lib/constants";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const session = await getSession();
  if (!session) return fail(401, "الجلسة غير صالحة — يرجى تسجيل الدخول");

  const url = new URL(request.url);
  const month = url.searchParams.get("month"); // YYYY-MM

  let start: Date;
  let end: Date;
  if (month && /^\d{4}-\d{2}$/.test(month)) {
    const [y, m] = month.split("-").map(Number);
    start = new Date(y, m - 1, 1);
    end = new Date(y, m, 1);
  } else {
    const now = new Date();
    start = new Date(now.getFullYear(), now.getMonth(), 1);
    end = new Date(now.getFullYear(), now.getMonth() + 1, 1);
  }

  const appointments = await db.appointment.findMany({
    where: withTenant(session, { at: { gte: start, lt: end } }),
    orderBy: { at: "asc" },
  });
  const leads = await db.lead.findMany({
    where: withTenant(session, {}),
    select: { id: true, name: true },
    orderBy: { createdAt: "desc" },
    take: 300,
  });

  return ok({ appointments, leads, monthStart: start.toISOString() });
}

const schema = z.object({
  title: z.string().min(2, "عنوان الموعد مطلوب"),
  type: z
    .string()
    .refine((t) => (APPOINTMENT_TYPES as readonly string[]).includes(t), "نوع الموعد غير معروف"),
  leadId: z.string().nullable().optional(),
  at: z.string().refine((s) => !Number.isNaN(Date.parse(s)), "تاريخ/وقت غير صحيح"),
  notes: z.string().max(1000).nullable().optional(),
});

export async function POST(request: Request) {
  const session = await getSession();
  if (!session) return fail(401, "الجلسة غير صالحة — يرجى تسجيل الدخول");

  const body = await request.json().catch(() => null);
  const parsed = parseBody(schema, body);
  if (!parsed.ok) return parsed.res;

  const appointment = await db.appointment.create({
    data: {
      ...withTenant(session, {}),
      title: parsed.data.title,
      type: parsed.data.type,
      leadId: parsed.data.leadId ?? null,
      at: new Date(parsed.data.at),
      notes: parsed.data.notes ?? null,
      createdBy: session.userId,
    },
  });

  await logAudit({
    tenantId: session.tenantId,
    actorId: session.userId,
    actorName: session.name,
    action: `حجز موعد جديد (${parsed.data.type})`,
    entity: "Appointment",
    entityId: appointment.id,
    after: { title: appointment.title, at: appointment.at },
    ip: ipFrom(request),
  });

  return NextResponse.json({ appointment }, { status: 201 });
}
