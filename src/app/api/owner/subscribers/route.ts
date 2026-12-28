import { db } from "@/lib/db";
import { ok, fail } from "@/lib/api";
import { getOwnerSession } from "@/lib/session";
import { PLANS } from "@/lib/pricing";

export const runtime = "nodejs";

export async function GET() {
  const owner = await getOwnerSession();
  if (!owner) return fail(401, "لوحة مالك النظام تتطلب تسجيل دخول منفصلاً");

  const [tenants, pendingPayments] = await Promise.all([
    db.tenant.findMany({ orderBy: { createdAt: "desc" } }),
    db.paymentRequest.findMany({ where: { status: "pending" }, orderBy: { createdAt: "desc" } }),
  ]);

  const now = Date.now();
  const rows = await Promise.all(
    tenants.map(async (t) => {
      const [usersCount, unitsUsed] = await Promise.all([
        db.user.count({ where: { tenantId: t.id } }),
        db.unit.count({ where: { tenantId: t.id } }),
      ]);
      const plan = PLANS[t.plan as keyof typeof PLANS] ?? PLANS.trial;
      const expiry = t.paidUntil ?? t.trialEndsAt;
      const daysToExpiry = expiry ? Math.ceil((new Date(expiry).getTime() - now) / 86400000) : null;
      const status =
        t.plan === "trial" ? "تجربة" : expiry && daysToExpiry !== null && daysToExpiry < 0 ? "منتهي" : "نشط";
      return {
        id: t.id,
        company: t.name,
        plan: t.plan,
        planLabel: plan.label,
        usersCount,
        unitsUsed,
        unitsQuota: plan.unitQuota,
        spaceUsedMb: t.spaceUsedMb,
        subscribedAt: t.createdAt,
        months: t.paidUntil ? Math.max(1, Math.round((new Date(t.paidUntil).getTime() - now) / (30 * 86400000))) : null,
        paidUntil: t.paidUntil,
        trialEndsAt: t.trialEndsAt,
        expiry,
        daysToExpiry,
        status,
        importExportUsed: t.importExportUsed,
        firstTimeDiscountUsed: t.firstTimeDiscountUsed,
        renewalAlert:
          daysToExpiry !== null && daysToExpiry <= 2 && daysToExpiry >= 0
            ? "تنبيه: ينتهي خلال يومين"
            : daysToExpiry !== null && daysToExpiry <= 7 && daysToExpiry >= 0
              ? "تنبيه: ينتهي خلال 7 أيام"
              : null,
      };
    }),
  );

  const activeTrials = rows.filter((r) => r.status === "تجربة").length;
  const paidActive = rows.filter((r) => r.status === "نشط");
  const monthlyRevenue = paidActive.reduce((s, r) => {
    const plan = PLANS[r.plan as keyof typeof PLANS];
    return s + (plan?.priceMonthly ?? 0);
  }, 0);
  const conversion = rows.length ? Math.round((paidActive.length / rows.length) * 1000) / 10 : 0;

  return ok({
    subscribers: rows,
    kpis: {
      totalSubscribers: rows.length,
      activeTrials,
      monthlyRevenue,
      trialConversionRate: conversion,
    },
    pendingCount: pendingPayments.length,
  });
}
