"use client";

import * as React from "react";
import { apiJson } from "@/lib/client";
import { useToast } from "@/components/toast";
import { LoadingBlock, EmptyBlock } from "@/components/Charts";
import { WatermarkFromSession, ProtectedArea } from "@/components/Watermark";
import { num } from "@/lib/format";

interface Row {
  source: string;
  interested: number;
  notInterested: number;
  fresh: number;
  contracted: number;
  rejected: number;
  total: number;
}

const HEADERS = ["الأكثر اهتماماً", "غير مهتمين", "جديد", "تعاقد", "مرفوض"] as const;

const CELL_STYLE: Record<(typeof HEADERS)[number], { bg: string; fg: string }> = {
  "الأكثر اهتماماً": { bg: "#ECFDF5", fg: "#047857" },
  "غير مهتمين": { bg: "#FEF2F2", fg: "#B91C1C" },
  "جديد": { bg: "#EFF6FF", fg: "#1D4ED8" },
  "تعاقد": { bg: "#D1FAE5", fg: "#065F46" },
  "مرفوض": { bg: "#FEE2E2", fg: "#991B1B" },
};

/** 2) تحليل الآراء والمصادر — جدول مقارنة المصدر × الحالة بفترات */
export default function InsightsPage() {
  const toast = useToast();
  const [period, setPeriod] = React.useState<"day" | "week" | "month">("week");
  const [rows, setRows] = React.useState<Row[] | null>(null);
  const [leadsCount, setLeadsCount] = React.useState(0);

  React.useEffect(() => {
    setRows(null);
    apiJson<{ rows: Row[]; leadsCount: number }>(`/api/reports/insights?period=${period}`)
      .then((r) => {
        if (r.error) toast.error(r.error);
        else {
          setRows(r.data!.rows);
          setLeadsCount(r.data!.leadsCount);
        }
      })
      .catch(() => toast.error("تعذر تحميل التحليل"));
  }, [period, toast]);

  const periods: { key: "day" | "week" | "month"; label: string }[] = [
    { key: "day", label: "اليوم" },
    { key: "week", label: "الأسبوع" },
    { key: "month", label: "الشهر" },
  ];

  return (
    <>
      <WatermarkFromSession />
      <ProtectedArea>
        <div className="no-print mb-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex rounded-xl border border-border bg-[#F4F7F6] p-1">
            {periods.map((p) => (
              <button
                key={p.key}
                type="button"
                aria-pressed={period === p.key}
                onClick={() => setPeriod(p.key)}
                className={`rounded-lg px-4 py-2 text-sm font-semibold transition ${
                  period === p.key ? "bg-card text-[#0F766E] shadow-sm" : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
          <p className="text-xs text-muted-foreground">
            {rows ? `${num(leadsCount)} ليد ضمن النافذة الزمنية المحددة` : ""}
          </p>
        </div>

        {!rows ? (
          <LoadingBlock />
        ) : rows.every((r) => r.total === 0) ? (
          <EmptyBlock label="لا توجد بيانات في هذه الفترة بعد — أضف ليدز أو عدّل الفترة" />
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-border bg-card shadow-card scroll-thin">
            <table className="w-full min-w-[720px] text-sm">
              <thead>
                <tr className="border-b border-border bg-[#F4F7F6] text-xs">
                  <th scope="col" className="px-4 py-3 text-start font-bold text-foreground">المصدر</th>
                  {HEADERS.map((h) => (
                    <th key={h} scope="col" className="px-4 py-3 text-center font-bold text-foreground">
                      {h}
                    </th>
                  ))}
                  <th scope="col" className="px-4 py-3 text-center font-bold text-foreground">الإجمالي</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.source} className="border-b border-border/60 last:border-0">
                    <td className="px-4 py-3 text-start font-semibold text-foreground">{r.source}</td>
                    {HEADERS.map((h) => {
                      const key =
                        h === "الأكثر اهتماماً" ? "interested"
                        : h === "غير مهتمين" ? "notInterested"
                        : h === "جديد" ? "fresh"
                        : h === "تعاقد" ? "contracted"
                        : "rejected";
                      const v = r[key as keyof Row] as number;
                      const style = CELL_STYLE[h];
                      return (
                        <td key={h} className="px-4 py-3 text-center">
                          <span
                            className="inline-flex min-w-10 justify-center rounded-lg px-2.5 py-1 text-xs font-bold tabular-nums"
                            style={{ backgroundColor: style.bg, color: style.fg }}
                          >
                            {v}
                          </span>
                        </td>
                      );
                    })}
                    <td className="px-4 py-3 text-center font-bold tabular-nums text-foreground">{num(r.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </ProtectedArea>
    </>
  );
}
