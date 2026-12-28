"use client";

import * as React from "react";
import { STATUS_META, SOURCE_COLORS } from "@/lib/constants";
import { num } from "@/lib/format";

/** شارة الحالة بأزواج الباستيل الموحدة */
export function StatusBadge({ status, className = "" }: { status: string; className?: string }) {
  const meta = STATUS_META[status] ?? { bg: "#F1F5F9", fg: "#475569" };
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ${className}`}
      style={{ backgroundColor: meta.bg, color: meta.fg }}
    >
      {status}
    </span>
  );
}

export function SourceBadge({ source }: { source: string }) {
  const color = SOURCE_COLORS[source] ?? "#64748B";
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-full bg-card px-2.5 py-0.5 text-xs font-medium text-foreground border border-border"
    >
      <span className="size-2 rounded-full" style={{ backgroundColor: color }} />
      {source}
    </span>
  );
}

export function IntegrationChip({ label, bg, fg }: { label: string; bg: string; fg: string }) {
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold"
      style={{ backgroundColor: bg, color: fg }}
    >
      <span className="size-1.5 rounded-full" style={{ backgroundColor: fg }} />
      {label}
    </span>
  );
}

/** بطاقة مؤشر أداء */
export function StatCard({
  title,
  value,
  sub,
  icon,
}: {
  title: string;
  value: string | number;
  sub?: string;
  icon?: React.ReactNode;
}) {
  return (
    <div className="flex items-start gap-4 rounded-2xl border border-border bg-card p-4 shadow-card">
      {icon && (
        <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[#E6F2F0] text-[#0F766E]">
          {icon}
        </div>
      )}
      <div className="flex-1">
        <div className="text-xs font-medium text-muted-foreground">{title}</div>
        <div className="mt-1 text-2xl font-bold tabular-nums text-foreground">{value}</div>
        {sub && <div className="mt-0.5 text-xs text-muted-foreground">{sub}</div>}
      </div>
    </div>
  );
}

/** قائمة أعمدة أفقية — للأعمدة البيانية للمصادر */
export function BarList({
  items,
  emptyLabel = "لا توجد بيانات بعد",
}: {
  items: { label: string; count: number; color?: string }[];
  emptyLabel?: string;
}) {
  const max = Math.max(1, ...items.map((i) => i.count));
  if (items.length === 0) return <p className="py-6 text-center text-sm text-muted-foreground">{emptyLabel}</p>;
  return (
    <div className="flex flex-col gap-3">
      {items.map((item) => (
        <div key={item.label} className="flex items-center gap-3">
          <span className="w-24 shrink-0 truncate text-xs font-medium text-foreground" title={item.label}>
            {item.label}
          </span>
          <div className="h-7 flex-1 overflow-hidden rounded-lg bg-[#F1F5F9]">
            <div
              className="h-full rounded-lg transition-all"
              style={{
                width: `${(item.count / max) * 100}%`,
                backgroundColor: item.color ?? "#0F766E",
              }}
            />
          </div>
          <span className="w-10 shrink-0 text-end text-xs font-bold tabular-nums text-foreground">
            {num(item.count)}
          </span>
        </div>
      ))}
    </div>
  );
}

/** دونات SVG */
export function DonutChart({
  items,
  centerLabel,
}: {
  items: { label: string; count: number; color: string }[];
  centerLabel?: string;
}) {
  const total = items.reduce((s, i) => s + i.count, 0);
  if (total === 0) return <p className="py-6 text-center text-sm text-muted-foreground">لا توجد بيانات بعد</p>;
  const R = 52;
  const C = 2 * Math.PI * R;
  let offset = 0;

  return (
    <div className="flex flex-col items-center gap-4 sm:flex-row sm:gap-8">
      <svg viewBox="0 0 140 140" className="size-36 shrink-0 -rotate-90" role="img" aria-label="توزيع دائري">
        <circle cx="70" cy="70" r={R} fill="none" stroke="#F1F5F9" strokeWidth="20" />
        {items.map((item) => {
          const frac = item.count / total;
          const dash = frac * C;
          const el = (
            <circle
              key={item.label}
              cx="70"
              cy="70"
              r={R}
              fill="none"
              stroke={item.color}
              strokeWidth="20"
              strokeDasharray={`${dash} ${C - dash}`}
              strokeDashoffset={-offset}
            />
          );
          offset += dash;
          return el;
        })}
      </svg>
      <div className="flex flex-col gap-2">
        {centerLabel && <div className="mb-1 text-xs text-muted-foreground">{centerLabel}</div>}
        {items.map((item) => (
          <div key={item.label} className="flex items-center gap-2 text-sm">
            <span className="size-3 rounded-full" style={{ backgroundColor: item.color }} />
            <span className="text-foreground">{item.label}</span>
            <span className="text-muted-foreground tabular-nums">
              {num(item.count)} ({total ? Math.round((item.count / total) * 100) : 0}%)
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

/** شريط تقدم */
export function ProgressBar({
  value,
  max,
  color = "#0F766E",
  height = "h-2",
  label,
}: {
  value: number;
  max: number;
  color?: string;
  height?: string;
  label?: string;
}) {
  const pct = max > 0 ? Math.min(100, (value / max) * 100) : 0;
  return (
    <div className="flex flex-col gap-1">
      {label && <div className="flex justify-between text-xs text-muted-foreground"><span>{label}</span><span className="tabular-nums">{num(value)} / {max === Number.POSITIVE_INFINITY ? "∞" : num(max)}</span></div>}
      <div className={`w-full overflow-hidden rounded-full bg-[#F1F5F9] ${height}`}>
        <div className={`h-full rounded-full transition-all`} style={{ width: `${pct}%`, backgroundColor: color }} />
      </div>
    </div>
  );
}

/** شريط قمع مبيعات */
export function Funnel({ items }: { items: { status: string; count: number }[] }) {
  const max = Math.max(1, ...items.map((i) => i.count));
  if (items.every((i) => i.count === 0))
    return <p className="py-6 text-center text-sm text-muted-foreground">لا توجد بيانات بعد</p>;
  return (
    <div className="flex flex-col gap-1.5">
      {items.map((item) => (
        <div key={item.status} className="flex items-center gap-3">
          <StatusBadge status={item.status} />
          <div className="h-8 flex-1 overflow-hidden rounded-lg bg-[#F1F5F9]">
            <div
              className="flex h-full items-center justify-end rounded-lg bg-[#0F766E]/85 px-2 text-xs font-bold text-white transition-all"
              style={{ width: `${Math.max(6, (item.count / max) * 100)}%` }}
            >
              {item.count > 0 ? num(item.count) : ""}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

/** حالة تحميل موحدة */
export function LoadingBlock({ label = "جارٍ التحميل..." }: { label?: string }) {
  return (
    <div className="flex flex-col gap-3 py-10" aria-busy="true">
      {Array.from({ length: 4 }).map((_, i) => (
        <div key={i} className="h-16 animate-pulse rounded-xl bg-[#F1F5F9]" />
      ))}
      <p className="text-center text-xs text-muted-foreground">{label}</p>
    </div>
  );
}

export function EmptyBlock({ label = "لا توجد بيانات بعد" }: { label?: string }) {
  return (
    <div className="rounded-2xl border border-dashed border-border bg-card/50 px-6 py-10 text-center">
      <p className="text-sm text-muted-foreground">{label}</p>
    </div>
  );
}
