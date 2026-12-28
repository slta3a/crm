"use client";

import * as React from "react";
import { Timer, MousePointerClick, Users, TrendingUp, Brain } from "lucide-react";
import { apiJson } from "@/lib/client";
import { useToast } from "@/components/toast";
import { LoadingBlock, EmptyBlock, StatCard, BarList } from "@/components/Charts";
import { WatermarkFromSession, ProtectedArea } from "@/components/Watermark";
import { num, pct, fmtDateTime } from "@/lib/format";

interface CallLog {
  id: string;
  leadId: string | null;
  userId: string | null;
  durationSec: number | null;
  transcript: string;
  tags: string[];
  summary: string | null;
  isMock: boolean;
  createdAt: string;
}

interface Summary {
  kpis: { totalLeads: number; newToday: number; avgResponseMinutes: number; conversionRate: number; interactionsTotal: number };
  callLogs: CallLog[];
  tagCounts: Record<string, number>;
}

const TAG_COLORS: Record<string, string> = {
  "السعر": "#1D4ED8",
  "المقدم": "#B45309",
  "الموقع": "#0E7490",
  "فترة السداد": "#0F766E",
};

/** 11) التقارير — مؤشرات الأداء + تحليل جودة المكالمات (محاكاة AI) */
export default function ReportsPage() {
  const toast = useToast();
  const [data, setData] = React.useState<Summary | null>(null);

  React.useEffect(() => {
    apiJson<Summary>("/api/reports/summary")
      .then((r) => {
        if (r.error) {
          toast.error(r.error);
          return;
        }
        setData(r.data!);
      })
      .catch(() => toast.error("تعذر تحميل التقارير"));
  }, [toast]);

  if (!data) return <LoadingBlock />;

  return (
    <>
      <WatermarkFromSession />
      <ProtectedArea>
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard title="متوسط وقت الرد" value={data.kpis.avgResponseMinutes > 0 ? `${num(data.kpis.avgResponseMinutes)} دقيقة` : "—"} icon={<Timer className="size-5" />} sub="من استلام الليد لأول تفاعل" />
            <StatCard title="عدد التفاعلات" value={num(data.kpis.interactionsTotal)} icon={<MousePointerClick className="size-5" />} sub="مكالمات ورسائل ومتابعات مسجلة" />
            <StatCard title="إجمالي الليدز" value={num(data.kpis.totalLeads)} icon={<Users className="size-5" />} sub="داخل نطاق صلاحيتك" />
            <StatCard title="معدل التحويل" value={pct(data.kpis.conversionRate)} icon={<TrendingUp className="size-5" />} sub="نسبة التعاقد" />
          </div>

          {/* تحليل المكالمات بالذكاء الاصطناعي (محاكاة) */}
          <section className="rounded-2xl border border-border bg-card shadow-card">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border p-4">
              <h2 className="flex items-center gap-2 text-sm font-bold text-foreground">
                <Brain className="size-4 text-[#0F766E]" />
                AI تحليل جودة المكالمات — الاعتراضات المستخرجة
              </h2>
              <span className="rounded-full bg-[#FFFBEB] px-3 py-1 text-xs font-bold text-[#B45309]">
                محاكاة AI — بانتظار مزود VoIP المعتمد
              </span>
            </div>

            <div className="p-4">
              {data.callLogs.length === 0 ? (
                <EmptyBlock label="لا مكالمات مسجلة بعد" />
              ) : (
                <div className="space-y-5">
                  <div className="rounded-xl bg-[#F4F7F6] p-4">
                    <h3 className="mb-3 text-xs font-bold text-muted-foreground">تكرار الاعتراضات عبر كل المكالمات</h3>
                    <BarList
                      items={Object.entries(data.tagCounts).map(([label, count]) => ({
                        label,
                        count,
                        color: TAG_COLORS[label] ?? "#0F766E",
                      }))}
                    />
                  </div>

                  <div className="max-h-[52vh] space-y-3 overflow-y-auto scroll-thin">
                    {data.callLogs.map((c) => (
                      <article key={c.id} className="rounded-xl border border-border bg-[#F8FAF9] p-4">
                        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap gap-1.5">
                            {c.tags.map((t) => (
                              <span
                                key={t}
                                className="rounded-full px-2.5 py-0.5 text-xs font-bold"
                                style={{
                                  backgroundColor: `${TAG_COLORS[t] ?? "#0F766E"}18`,
                                  color: TAG_COLORS[t] ?? "#0F766E",
                                }}
                              >
                                {t}
                              </span>
                            ))}
                          </div>
                          <div className="text-xs text-muted-foreground">
                            {c.durationSec ? `${Math.floor(c.durationSec / 60)}:${String(c.durationSec % 60).padStart(2, "0")}` : "—"} ·{" "}
                            {fmtDateTime(c.createdAt)}
                          </div>
                        </div>
                        <p className="text-sm leading-7 text-foreground">{c.transcript}</p>
                        {c.summary && (
                          <p className="mt-2 rounded-lg bg-[#EFF6FF] px-3 py-2 text-xs leading-6 text-[#1D4ED8]">{c.summary}</p>
                        )}
                      </article>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </section>
        </div>
      </ProtectedArea>
    </>
  );
}
