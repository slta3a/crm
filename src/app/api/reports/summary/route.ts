import { db } from "@/lib/db";
import { ok, fail } from "@/lib/api";
import { getSession } from "@/lib/session";
import { withTenant, visibleUserIds } from "@/lib/scope";
import { LEAD_STATUSES } from "@/lib/constants";

export const runtime = "nodejs";

export async function GET() {
  const session = await getSession();
  if (!session) return fail(401, "الجلسة غير صالحة — يرجى تسجيل الدخول");

  const visibleIds = await visibleUserIds(session);
  const roleFilter = session.role === "SUPER_ADMIN" ? {} : { assignedTo: { in: visibleIds } };

  const leads = await db.lead.findMany({
    where: withTenant(session, roleFilter),
    take: 2000,
  });

  const startToday = new Date();
  startToday.setHours(0, 0, 0, 0);

  const total = leads.length;
  const newToday = leads.filter((l) => new Date(l.createdAt) >= startToday).length;
  const contracted = leads.filter((l) => l.status === "تعاقد").length;
  const responded = leads.filter((l) => l.responseMinutes !== null);
  const avgResponse = responded.length
    ? Math.round(responded.reduce((s, l) => s + (l.responseMinutes ?? 0), 0) / responded.length)
    : 0;
  const conversionRate = total ? Math.round((contracted / total) * 1000) / 10 : 0;
  const interactionsTotal = leads.reduce((s, l) => s + (l.interactions ?? 0), 0);

  // المصادر
  const sources: Record<string, number> = {};
  for (const l of leads) sources[l.source] = (sources[l.source] ?? 0) + 1;

  // القمع حسب الحالة (بالترتيب)
  const funnel = LEAD_STATUSES.map((s) => ({
    status: s,
    count: leads.filter((l) => l.status === s).length,
  }));

  // لوحة الشرف للمندوبين
  const users = await db.user.findMany({
    where: withTenant(session, {}),
    select: { id: true, name: true, role: true },
  });
  const leaderboard = users
    .map((u) => ({
      name: u.name,
      role: u.role,
      leadsCount: leads.filter((l) => l.assignedTo === u.id).length,
      contracted: leads.filter((l) => l.assignedTo === u.id && l.status === "تعاقد").length,
      interactions: leads.filter((l) => l.assignedTo === u.id).reduce((s, l) => s + (l.interactions ?? 0), 0),
    }))
    .filter((u) => u.leadsCount > 0 || u.role !== "SUPER_ADMIN")
    .sort((a, b) => b.contracted - a.contracted || b.interactions - a.interactions)
    .slice(0, 8);

  // تقارير المكالمات (محاكاة AI)
  const callLogsRaw = await db.callLog.findMany({
    where: withTenant(session, {}),
    orderBy: { createdAt: "desc" },
    take: 50,
  });
  const tagCounts: Record<string, number> = {};
  const callLogs = callLogsRaw.map((c) => {
    let tags: string[] = [];
    try {
      tags = JSON.parse(c.objectionTags || "[]");
    } catch {
      tags = [];
    }
    for (const t of tags) tagCounts[t] = (tagCounts[t] ?? 0) + 1;
    return { ...c, tags };
  });

  return ok({
    kpis: {
      totalLeads: total,
      newToday,
      avgResponseMinutes: avgResponse,
      conversionRate,
      interactionsTotal,
    },
    sources,
    funnel,
    leaderboard,
    callLogs,
    tagCounts,
    userRole: session.role,
  });
}
