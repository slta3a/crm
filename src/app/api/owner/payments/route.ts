import { db } from "@/lib/db";
import { ok, fail } from "@/lib/api";
import { getOwnerSession } from "@/lib/session";

export const runtime = "nodejs";

export async function GET() {
  const owner = await getOwnerSession();
  if (!owner) return fail(401, "لوحة مالك النظام تتطلب تسجيل دخول منفصلاً");

  const requests = await db.paymentRequest.findMany({
    where: { status: "pending" },
    orderBy: { createdAt: "desc" },
  });
  const tenants = await db.tenant.findMany({
    select: { id: true, name: true, firstTimeDiscountUsed: true, plan: true },
  });
  const tenantMap = new Map(tenants.map((t) => [t.id, t]));

  return ok({
    payments: requests.map((r) => ({
      id: r.id,
      tenantId: r.tenantId,
      tenantName: tenantMap.get(r.tenantId)?.name ?? "—",
      plan: r.plan,
      months: r.months,
      usersCount: r.usersCount,
      amountEgp: r.amountEgp,
      refNumber: r.refNumber,
      receiptData: r.receiptData,
      note: r.note,
      createdAt: r.createdAt,
      firstTimeDiscountUsed: tenantMap.get(r.tenantId)?.firstTimeDiscountUsed ?? false,
    })),
  });
}
