import { db } from "@/lib/db";
import { ok, fail } from "@/lib/api";
import { getSession } from "@/lib/session";
import { withTenant } from "@/lib/scope";
import { PLANS } from "@/lib/pricing";
import { INSTAPAY_OWNER_INFO } from "@/config/integrations";

export const runtime = "nodejs";

export async function GET() {
  const session = await getSession();
  if (!session) return fail(401, "الجلسة غير صالحة — يرجى تسجيل الدخول");

  const tenant = await db.tenant.findUnique({ where: { id: session.tenantId } });
  if (!tenant) return fail(404, "الشركة غير موجودة");

  const [invoices, paymentRequests, unitsCount] = await Promise.all([
    db.invoice.findMany({ where: withTenant(session, {}), orderBy: { issuedAt: "desc" }, take: 50 }),
    db.paymentRequest.findMany({ where: withTenant(session, {}), orderBy: { createdAt: "desc" }, take: 20 }),
    db.unit.count({ where: withTenant(session, {}) }),
  ]);

  const plan = PLANS[tenant.plan as keyof typeof PLANS] ?? PLANS.trial;

  return ok({
    current: {
      plan: tenant.plan,
      planLabel: plan.label,
      planNote: plan.note,
      unitQuota: plan.unitQuota,
      unitsUsed: unitsCount,
      trialEndsAt: tenant.trialEndsAt,
      paidUntil: tenant.paidUntil,
      importExportUsed: tenant.importExportUsed,
      firstTimeDiscountUsed: tenant.firstTimeDiscountUsed,
      isTrial: tenant.plan === "trial",
    },
    instapay: INSTAPAY_OWNER_INFO,
    invoices,
    paymentRequests,
  });
}
