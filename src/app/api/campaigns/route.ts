import { db } from "@/lib/db";
import { ok, fail } from "@/lib/api";
import { getSession } from "@/lib/session";
import { withTenant } from "@/lib/scope";
import { INTEGRATIONS } from "@/config/integrations";

export const runtime = "nodejs";

export async function GET() {
  const session = await getSession();
  if (!session) return fail(401, "الجلسة غير صالحة — يرجى تسجيل الدخول");

  const campaigns = await db.campaign.findMany({
    where: withTenant(session, {}),
    orderBy: { createdAt: "desc" },
    take: 100,
  });

  return ok({
    integrations: INTEGRATIONS.map((i) => ({
      id: i.id,
      name: i.name,
      descAr: i.descAr,
      status: i.status,
      requiredKeys: i.requiredKeys,
    })),
    campaigns,
  });
}
