import { db } from "@/lib/db";
import { ok, fail } from "@/lib/api";
import { getSession } from "@/lib/session";
import { withTenant, visibleUserIds } from "@/lib/scope";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const session = await getSession();
  if (!session) return fail(401, "الجلسة غير صالحة — يرجى تسجيل الدخول");

  const url = new URL(request.url);
  const entity = url.searchParams.get("entity") ?? "";
  const q = url.searchParams.get("q") ?? "";

  // عزل السجل حسب الهرمية: السيلز يرى أفعاله، المدير أفعال فريقه، المالك الكل
  const visibleIds = await visibleUserIds(session);
  const actorFilter =
    session.role === "SUPER_ADMIN"
      ? {}
      : session.role === "MANAGER"
        ? { actorId: { in: visibleIds } }
        : { actorId: session.userId };

  const logs = await db.auditLog.findMany({
    where: {
      tenantId: session.tenantId,
      ...actorFilter,
      ...(entity ? { entity } : {}),
      ...(q ? { OR: [{ action: { contains: q } }, { actorName: { contains: q } }, { entity: { contains: q } }] } : {}),
    },
    orderBy: { createdAt: "desc" },
    take: 200,
  });

  const entities = ["Lead", "Task", "User", "Project", "Unit", "Appointment", "Goal", "AutomationSettings", "Tenant", "PaymentRequest", "Invoice", "SupportTicket", "MockMessage"];

  return ok({ logs, entities });
}
