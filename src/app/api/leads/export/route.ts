import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { fail, ipFrom } from "@/lib/api";
import { getSession } from "@/lib/session";
import { withTenant, visibleUserIds } from "@/lib/scope";
import { logAudit } from "@/lib/audit";
import { toCsv } from "@/lib/csv";
import {
  canUseImportExport,
  TRIAL_LIMIT_MESSAGE,
  SALES_EXPORT_BLOCKED_MESSAGE,
} from "@/lib/pricing";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const session = await getSession();
  if (!session) return fail(401, "الجلسة غير صالحة — يرجى تسجيل الدخول");

  // منع التصدير لمندوبي البيع (حماية بيانات السيلز)
  if (session.role === "SALES") return fail(403, SALES_EXPORT_BLOCKED_MESSAGE);

  const tenant = await db.tenant.findUnique({ where: { id: session.tenantId } });
  if (!tenant) return fail(404, "الشركة غير موجودة");

  const gate = canUseImportExport(tenant);
  if (!gate.ok) return fail(403, TRIAL_LIMIT_MESSAGE);

  const visibleIds = await visibleUserIds(session);
  const where = withTenant(session, {
    ...(session.role === "SUPER_ADMIN" ? {} : { assignedTo: { in: visibleIds } }),
  });
  const leads = await db.lead.findMany({ where, orderBy: { createdAt: "desc" }, take: 5000 });
  const users = await db.user.findMany({
    where: withTenant(session),
    select: { id: true, name: true },
  });
  const userMap = new Map(users.map((u) => [u.id, u.name]));

  const rows: (string | number | null)[][] = [
    ["الاسم", "الهاتف", "المصدر", "الحالة", "الآراء", "المسؤول", "الميزانية (ج.م)", "آخر تواصل", "تاريخ الإنشاء"],
    ...leads.map((l) => [
      l.name,
      l.phone,
      l.source,
      l.status,
      l.sentiment,
      l.assignedTo ? userMap.get(l.assignedTo) ?? "—" : "غير معيّن",
      l.budget ?? "",
      l.lastContactAt ? new Date(l.lastContactAt).toISOString().slice(0, 10) : "",
      new Date(l.createdAt).toISOString().slice(0, 10),
    ]),
  ];

  const csv = "\uFEFF" + toCsv(rows);

  await db.tenant.update({
    where: { id: session.tenantId },
    data: { importExportUsed: { increment: 1 } },
  });
  await logAudit({
    tenantId: session.tenantId,
    actorId: session.userId,
    actorName: session.name,
    action: "تصدير الليدز إلى ملف CSV",
    entity: "Lead",
    after: { count: leads.length },
    ip: ipFrom(request),
  });

  return new NextResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="insent-leads.csv"',
    },
  });
}
