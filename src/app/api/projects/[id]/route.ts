import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { fail, parseBody, ipFrom } from "@/lib/api";
import { getSession } from "@/lib/session";
import { withTenant } from "@/lib/scope";
import { logAudit } from "@/lib/audit";

export const runtime = "nodejs";

const schema = z.object({
  name: z.string().min(2).optional(),
  location: z.string().nullable().optional(),
  description: z.string().nullable().optional(),
});

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  if (!session) return fail(401, "الجلسة غير صالحة — يرجى تسجيل الدخول");
  const { id } = await params;

  const body = await request.json().catch(() => null);
  const parsed = parseBody(schema, body);
  if (!parsed.ok) return parsed.res;

  const project = await db.project.findFirst({ where: withTenant(session, { id }) });
  if (!project) return fail(404, "المشروع غير موجود");

  const updated = await db.project.update({
    where: { id: project.id },
    data: {
      ...(parsed.data.name ? { name: parsed.data.name } : {}),
      ...(parsed.data.location !== undefined ? { location: parsed.data.location } : {}),
      ...(parsed.data.description !== undefined ? { description: parsed.data.description } : {}),
    },
  });

  await logAudit({
    tenantId: session.tenantId,
    actorId: session.userId,
    actorName: session.name,
    action: "تعديل مشروع",
    entity: "Project",
    entityId: project.id,
    before: { name: project.name },
    after: { name: updated.name },
    ip: ipFrom(request),
  });

  return NextResponse.json({ project: updated });
}

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  if (!session) return fail(401, "الجلسة غير صالحة — يرجى تسجيل الدخول");
  const { id } = await params;

  const project = await db.project.findFirst({ where: withTenant(session, { id }) });
  if (!project) return fail(404, "المشروع غير موجود");

  await db.unit.deleteMany({ where: withTenant(session, { projectId: project.id }) });
  await db.project.delete({ where: { id: project.id } });

  await logAudit({
    tenantId: session.tenantId,
    actorId: session.userId,
    actorName: session.name,
    action: "حذف مشروع ووحداته",
    entity: "Project",
    entityId: project.id,
    before: { name: project.name },
    ip: ipFrom(request),
  });

  return NextResponse.json({ ok: true });
}
