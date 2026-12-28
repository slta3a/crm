import { db } from "@/lib/db";
import { fail, parseBody, ipFrom } from "@/lib/api";
import { getSession } from "@/lib/session";
import { withTenant, visibleUserIds } from "@/lib/scope";
import { logAudit } from "@/lib/audit";
import { LEAD_STATUSES } from "@/lib/constants";
import { NextResponse } from "next/server";
import { z } from "zod";

export const runtime = "nodejs";

const schema = z.object({
  status: z
    .string()
    .refine((s) => (LEAD_STATUSES as readonly string[]).includes(s), "حالة غير معروفة")
    .optional(),
  sentiment: z.enum(["مهتم", "غير مهتم", "محايد", "جديد"]).optional(),
  feedback: z.enum(["مهتم", "غير مهتم", "طلب معاينة", "طلب تفاصيل"]).optional(),
  assignedTo: z.string().nullable().optional(),
  notes: z.string().max(2000).nullable().optional(),
  budget: z.number().int().min(0).nullable().optional(),
  projectId: z.string().nullable().optional(),
});

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  if (!session) return fail(401, "الجلسة غير صالحة — يرجى تسجيل الدخول");

  const { id } = await params;
  const body = await request.json().catch(() => null);
  const parsed = parseBody(schema, body);
  if (!parsed.ok) return parsed.res;

  // العزل: الليد يجب أن يخص نفس المستأجر وأن يكون مرئياً للدور الحالي
  const visibleIds = await visibleUserIds(session);
  const where = withTenant(session, {
    id,
    ...(session.role === "SUPER_ADMIN"
      ? {}
      : { OR: [{ assignedTo: { in: visibleIds } }, { assignedTo: null }] }),
  });
  const lead = await db.lead.findFirst({ where });
  if (!lead) return fail(404, "العميل المحتمل غير موجود أو لا تملك صلاحية الوصول إليه");

  // التعيين من صلاحية المالك/المدير فقط
  if (parsed.data.assignedTo !== undefined && session.role === "SALES") {
    return fail(403, "تعيين الليدز للمندوبين متاح لمالك الحساب والمديرين فقط");
  }

  const d = parsed.data;
  const touched = d.status !== undefined || d.sentiment !== undefined || d.feedback !== undefined;

  const sentimentFromFeedback =
    d.feedback === "مهتم" || d.feedback === "طلب معاينة" || d.feedback === "طلب تفاصيل"
      ? "مهتم"
      : d.feedback === "غير مهتم"
        ? "غير مهتم"
        : undefined;

  const now = new Date();
  const responseMinutes =
    lead.responseMinutes ??
    (touched ? Math.max(0, Math.round((now.getTime() - new Date(lead.createdAt).getTime()) / 60000)) : undefined);

  const updated = await db.lead.update({
    where: { id: lead.id },
    data: {
      ...(d.status !== undefined ? { status: d.status } : {}),
      ...(d.sentiment !== undefined ? { sentiment: d.sentiment } : {}),
      ...(sentimentFromFeedback ? { sentiment: sentimentFromFeedback } : {}),
      ...(d.assignedTo !== undefined && d.assignedTo !== null ? { assignedTo: d.assignedTo } : {}),
      ...(d.notes !== undefined && d.notes !== null ? { notes: d.notes } : {}),
      ...(d.budget !== undefined && d.budget !== null ? { budget: d.budget } : {}),
      ...(d.projectId !== undefined && d.projectId !== null ? { projectId: d.projectId } : {}),
      ...(touched ? { lastContactAt: now, interactions: { increment: 1 } } : {}),
      ...(responseMinutes !== undefined ? { responseMinutes } : {}),
    },
  });

  const actionLabel = d.feedback
    ? `فيدباك سريع: ${d.feedback}`
    : d.status
      ? `تغيير حالة الليد إلى «${d.status}»`
      : d.assignedTo
        ? "تعيين ليد لمندوب"
        : "تعديل بيانات ليد";

  await logAudit({
    tenantId: session.tenantId,
    actorId: session.userId,
    actorName: session.name,
    action: actionLabel,
    entity: "Lead",
    entityId: lead.id,
    before: { status: lead.status, sentiment: lead.sentiment, assignedTo: lead.assignedTo },
    after: {
      status: updated.status,
      sentiment: updated.sentiment,
      assignedTo: updated.assignedTo,
      feedback: d.feedback ?? null,
    },
    ip: ipFrom(request),
  });

  return NextResponse.json({ lead: updated });
}
