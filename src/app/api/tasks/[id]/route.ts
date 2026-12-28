import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { fail, parseBody, ipFrom } from "@/lib/api";
import { getSession } from "@/lib/session";
import { withTenant, visibleUserIds } from "@/lib/scope";
import { logAudit } from "@/lib/audit";

export const runtime = "nodejs";

const schema = z.object({
  done: z.boolean().optional(),
  title: z.string().min(2).optional(),
  dueAt: z.string().optional(),
});

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  if (!session) return fail(401, "الجلسة غير صالحة — يرجى تسجيل الدخول");
  const { id } = await params;

  const body = await request.json().catch(() => null);
  const parsed = parseBody(schema, body);
  if (!parsed.ok) return parsed.res;

  const visibleIds = await visibleUserIds(session);
  const task = await db.task.findFirst({
    where: withTenant(session, {
      id,
      ...(session.role === "SUPER_ADMIN"
        ? {}
        : { OR: [{ assigneeId: { in: visibleIds } }, { assigneeId: null }] }),
    }),
  });
  if (!task) return fail(404, "المهمة غير موجودة أو لا تملك صلاحية الوصول إليها");

  const updated = await db.task.update({
    where: { id: task.id },
    data: {
      ...(parsed.data.done !== undefined ? { done: parsed.data.done } : {}),
      ...(parsed.data.title ? { title: parsed.data.title } : {}),
      ...(parsed.data.dueAt ? { dueAt: new Date(parsed.data.dueAt) } : {}),
    },
  });

  await logAudit({
    tenantId: session.tenantId,
    actorId: session.userId,
    actorName: session.name,
    action: parsed.data.done !== undefined ? (parsed.data.done ? "إتمام مهمة" : "إعادة فتح مهمة") : "تعديل مهمة",
    entity: "Task",
    entityId: task.id,
    before: { done: task.done, title: task.title },
    after: { done: updated.done, title: updated.title },
    ip: ipFrom(request),
  });

  return NextResponse.json({ task: updated });
}

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  if (!session) return fail(401, "الجلسة غير صالحة — يرجى تسجيل الدخول");
  const { id } = await params;

  const visibleIds = await visibleUserIds(session);
  const task = await db.task.findFirst({
    where: withTenant(session, {
      id,
      ...(session.role === "SUPER_ADMIN"
        ? {}
        : { OR: [{ assigneeId: { in: visibleIds } }, { assigneeId: null }] }),
    }),
  });
  if (!task) return fail(404, "المهمة غير موجودة أو لا تملك صلاحية الوصول إليها");

  await db.task.delete({ where: { id: task.id } });
  await logAudit({
    tenantId: session.tenantId,
    actorId: session.userId,
    actorName: session.name,
    action: "حذف مهمة",
    entity: "Task",
    entityId: task.id,
    before: { title: task.title },
    ip: ipFrom(request),
  });

  return NextResponse.json({ ok: true });
}
