import { db } from "@/lib/db";
import { ok } from "@/lib/api";
import { getSession, clientIp } from "@/lib/session";
import { ROLE_LABELS } from "@/lib/constants";
import { PLANS, TRIAL_IMPORT_EXPORT_LIMIT } from "@/lib/pricing";

export const runtime = "nodejs";

export async function GET() {
  const session = await getSession();
  if (!session) return ok({ user: null });

  const [user, tenant, ip] = await Promise.all([
    db.user.findUnique({ where: { id: session.userId } }),
    db.tenant.findUnique({ where: { id: session.tenantId } }),
    clientIp(),
  ]);
  if (!user || !tenant) return ok({ user: null });

  const trialDaysLeft = tenant.trialEndsAt
    ? Math.max(0, Math.ceil((new Date(tenant.trialEndsAt).getTime() - Date.now()) / 86400000))
    : null;

  return ok({
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      roleLabel: ROLE_LABELS[user.role as keyof typeof ROLE_LABELS]?.ar ?? user.role,
    },
    tenant: {
      id: tenant.id,
      name: tenant.name,
      plan: tenant.plan,
      planLabel: PLANS[tenant.plan as keyof typeof PLANS]?.label ?? tenant.plan,
      trialDaysLeft,
      paidUntil: tenant.paidUntil,
      importExportUsed: tenant.importExportUsed,
      importExportLimit: TRIAL_IMPORT_EXPORT_LIMIT,
      firstTimeDiscountUsed: tenant.firstTimeDiscountUsed,
      brandingLogo: tenant.brandingLogo,
    },
    ip,
    canExport: session.role !== "SALES",
  });
}
