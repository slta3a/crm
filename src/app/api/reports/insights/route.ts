import { db } from "@/lib/db";
import { ok, fail } from "@/lib/api";
import { getSession } from "@/lib/session";
import { withTenant, visibleUserIds } from "@/lib/scope";
import { LEAD_SOURCES } from "@/lib/constants";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const session = await getSession();
  if (!session) return fail(401, "الجلسة غير صالحة — يرجى تسجيل الدخول");

  const url = new URL(request.url);
  const period = url.searchParams.get("period") ?? "week";
  const now = Date.now();
  const windowMs =
    period === "day" ? 24 * 60 * 60 * 1000 : period === "week" ? 7 * 24 * 60 * 60 * 1000 : 30 * 24 * 60 * 60 * 1000;
  const start = new Date(now - windowMs);

  const visibleIds = await visibleUserIds(session);
  const roleFilter = session.role === "SUPER_ADMIN" ? {} : { assignedTo: { in: visibleIds } };

  const leads = await db.lead.findMany({
    where: withTenant(session, {
      ...roleFilter,
      OR: [{ updatedAt: { gte: start } }, { createdAt: { gte: start } }],
    }),
    take: 3000,
  });

  const buckets: Record<
    string,
    { interested: number; notInterested: number; fresh: number; contracted: number; rejected: number; total: number }
  > = {};
  for (const s of LEAD_SOURCES) {
    buckets[s] = { interested: 0, notInterested: 0, fresh: 0, contracted: 0, rejected: 0, total: 0 };
  }
  for (const l of leads) {
    const b = buckets[l.source] ?? (buckets[l.source] = { interested: 0, notInterested: 0, fresh: 0, contracted: 0, rejected: 0, total: 0 });
    b.total++;
    if (l.sentiment === "مهتم" && l.status !== "مرفوض") b.interested++;
    if (l.sentiment === "غير مهتم") b.notInterested++;
    if (l.status === "جديد") b.fresh++;
    if (l.status === "تعاقد") b.contracted++;
    if (l.status === "مرفوض") b.rejected++;
  }

  const rows = Object.entries(buckets).map(([source, b]) => ({ source, ...b }));
  const periodLabel = period === "day" ? "اليوم" : period === "week" ? "الأسبوع" : "الشهر";

  return ok({ rows, period, periodLabel, leadsCount: leads.length });
}
