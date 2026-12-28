import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { ok, fail, parseBody, ipFrom } from "@/lib/api";
import { getSession } from "@/lib/session";
import { withTenant } from "@/lib/scope";
import { logAudit } from "@/lib/audit";

export const runtime = "nodejs";

export async function GET() {
  const session = await getSession();
  if (!session) return fail(401, "الجلسة غير صالحة — يرجى تسجيل الدخول");

  const tickets = await db.supportTicket.findMany({
    where: withTenant(session, {}),
    orderBy: { createdAt: "desc" },
    take: 100,
  });
  return ok({ tickets });
}

const schema = z.object({
  subject: z.string().min(4, "الموضوع مطلوب (4 أحرف على الأقل)"),
  body: z.string().min(10, "التفاصيل مطلوبة (10 أحرف على الأقل)"),
});

export async function POST(request: Request) {
  const session = await getSession();
  if (!session) return fail(401, "الجلسة غير صالحة — يرجى تسجيل الدخول");

  const body = await request.json().catch(() => null);
  const parsed = parseBody(schema, body);
  if (!parsed.ok) return parsed.res;

  const ticket = await db.supportTicket.create({
    data: {
      ...withTenant(session, {}),
      userId: session.userId,
      subject: parsed.data.subject,
      body: parsed.data.body,
      status: "new",
    },
  });

  await logAudit({
    tenantId: session.tenantId,
    actorId: session.userId,
    actorName: session.name,
    action: "فتح تذكرة دعم فني جديدة",
    entity: "SupportTicket",
    entityId: ticket.id,
    after: { subject: ticket.subject },
    ip: ipFrom(request),
  });

  return NextResponse.json({ ticket }, { status: 201 });
}
