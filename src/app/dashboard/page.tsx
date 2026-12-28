"use client";

import * as React from "react";
import { Users, UserPlus, Timer, TrendingUp, Trophy } from "lucide-react";
import { apiJson } from "@/lib/client";
import { BarList, DonutChart, Funnel, LoadingBlock, StatCard, EmptyBlock } from "@/components/Charts";
import { SOURCE_COLORS } from "@/lib/constants";
import { num, pct } from "@/lib/format";
import { useToast } from "@/components/toast";

interface Summary {
  kpis: {
    totalLeads: number;
    newToday: number;
    avgResponseMinutes: number;
    conversionRate: number;
    interactionsTotal: number;
  };
  sources: Record<string, number>;
  funnel: { status: string; count: number }[];
  leaderboard: { name: string; role: string; leadsCount: number; contracted: number; interactions: number }[];
  userRole: string;
}

/** 1) لوحة التحكم — مؤشرات، مصادر، قمع مبيعات، ولوحة شرف */
export default function DashboardHome() {
  const toast = useToast();
  const [data, setData] = React.useState<Summary | null>(null);

  React.useEffect(() => {
    apiJson<Summary>("/api/reports/summary")
      .then((r) => {
        if (r.error) toast.error(r.error);
        else setData(r.data!);
      })
      .catch(() => toast.error("تعذر تحميل لوحة التحكم"));
  }, [toast]);

  if (!data) return <LoadingBlock />;
  const { kpis } = data;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard title="إجمالي الليدز" value={num(kpis.totalLeads)} icon={<Users className="size-5" />} sub="كل العملاء المحتملين" />
        <StatCard title="جديد اليوم" value={num(kpis.newToday)} icon={<UserPlus className="size-5" />} sub="ليدز أُنشئت اليوم" />
        <StatCard
          title="متوسط وقت الرد"
          value={kpis.avgResponseMinutes > 0 ? `${num(kpis.avgResponseMinutes)} دقيقة` : "—"}
          icon={<Timer className="size-5" />}
          sub="من استلام الليد لأول تفاعل"
        />
        <StatCard title="معدل التحويل" value={pct(kpis.conversionRate)} icon={<TrendingUp className="size-5" />} sub="نسبة التعاقد من الإجمالي" />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <section className="rounded-2xl border border-border bg-card p-4 shadow-card sm:p-6">
          <h2 className="mb-4 text-sm font-bold text-foreground">مصادر الليدز</h2>
          <BarList items={Object.entries(data.sources).map(([label, count]) => ({ label, count, color: SOURCE_COLORS[label] }))} />
        </section>

        <section className="rounded-2xl border border-border bg-card p-4 shadow-card sm:p-6">
          <h2 className="mb-4 text-sm font-bold text-foreground">قمع المبيعات حسب الحالة</h2>
          <Funnel items={data.funnel} />
        </section>

        <section className="rounded-2xl border border-border bg-card p-4 shadow-card sm:p-6">
          <h2 className="mb-4 flex items-center gap-2 text-sm font-bold text-foreground">
            <Trophy className="size-4 text-[#B45309]" />
            لوحة شرف المندوبين
          </h2>
          {data.leaderboard.length === 0 ? (
            <EmptyBlock label="لا توجد نتائج بعد — ابدأ بتوزيع الليدز" />
          ) : (
            <div className="overflow-x-auto scroll-thin">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border text-xs text-muted-foreground">
                    <th scope="col" className="px-2 py-2 text-start font-semibold">المندوب</th>
                    <th scope="col" className="px-2 py-2 text-center font-semibold">ليدز</th>
                    <th scope="col" className="px-2 py-2 text-center font-semibold">تعاقد</th>
                    <th scope="col" className="px-2 py-2 text-center font-semibold">تفاعلات</th>
                  </tr>
                </thead>
                <tbody>
                  {data.leaderboard.map((u, i) => (
                    <tr key={u.name} className="border-b border-border/60 last:border-0">
                      <td className="px-2 py-2.5 text-start">
                        <span className="inline-flex items-center gap-2">
                          <span className={`flex size-6 items-center justify-center rounded-full text-xs font-bold text-white ${i === 0 ? "bg-[#B45309]" : "bg-[#0F766E]"}`}>
                            {i + 1}
                          </span>
                          <span className="font-medium text-foreground">{u.name}</span>
                        </span>
                      </td>
                      <td className="px-2 py-2.5 text-center tabular-nums text-foreground">{num(u.leadsCount)}</td>
                      <td className="px-2 py-2.5 text-center tabular-nums font-bold text-[#047857]">{num(u.contracted)}</td>
                      <td className="px-2 py-2.5 text-center tabular-nums text-muted-foreground">{num(u.interactions)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      <div className="rounded-2xl border border-border bg-card p-4 shadow-card sm:p-6">
        <h2 className="mb-4 text-sm font-bold text-foreground">توزيع الليدز على الحالات (دائري)</h2>
        <DonutChart
          items={data.funnel
            .filter((f) => f.count > 0)
            .map((f) => ({
              label: f.status,
              count: f.count,
              color: ["#0F766E", "#1D4ED8", "#B45309", "#0E7490", "#15803D", "#64748B", "#B91C1C"][Math.abs(hashStr(f.status)) % 7],
            }))}
          centerLabel="إجمالي الليدز النشطة"
        />
      </div>
    </div>
  );
}

function hashStr(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h << 5) - h + s.charCodeAt(i);
  return h;
}
