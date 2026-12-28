"use client";

import * as React from "react";
import { Minus, Plus } from "lucide-react";
import { calcPricing, DURATION_OPTIONS, PLANS, type PaidPlanId, type PricingResult } from "@/lib/pricing";
import { egp, pct } from "@/lib/format";

/**
 * حاسبة التسعير الحية — نفس محرك القواعد المقفلة (src/lib/pricing.ts)
 * تُستخدم في صفحة الهبوط وفي شاشة الاشتراك.
 */
export function PricingCalculator({
  firstTimeDiscount = true,
  initialPlan = "standard",
  firstTimeNote,
}: {
  firstTimeDiscount?: boolean;
  initialPlan?: PaidPlanId;
  firstTimeNote?: string;
}) {
  const [plan, setPlan] = React.useState<PaidPlanId>(initialPlan);
  const [months, setMonths] = React.useState<number>(12);
  const [users, setUsers] = React.useState<number>(12);

  const result = React.useMemo(
    () => calcPricing({ plan, users, months, firstTimeDiscount }),
    [plan, users, months, firstTimeDiscount]
  );

  const plans: PaidPlanId[] = ["basic", "standard", "enterprise"];

  return (
    <div className="rounded-2xl border border-border bg-card p-4 shadow-card sm:p-6">
      {/* الباقات */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {plans.map((p) => {
          const info = PLANS[p];
          const selected = plan === p;
          return (
            <button
              key={p}
              type="button"
              onClick={() => setPlan(p)}
              aria-pressed={selected}
              className={`rounded-xl border p-4 text-start transition ${
                selected
                  ? "border-[#0F766E] bg-[#E6F2F0] ring-2 ring-[#0F766E]/30"
                  : "border-border bg-card hover:border-[#0F766E]/50"
              }`}
            >
              <div className="text-sm font-bold text-foreground">{info.label}</div>
              <div className="mt-1 text-2xl font-bold tabular-nums text-[#0F766E]">
                {egp(info.priceMonthly)}
                <span className="text-xs font-medium text-muted-foreground"> / شهر</span>
              </div>
              <div className="mt-1 text-xs text-muted-foreground">{info.note}</div>
            </button>
          );
        })}
      </div>

      {/* المدة + عدد المستخدمين */}
      <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <div className="mb-2 text-xs font-semibold text-muted-foreground">مدة الاشتراك</div>
          <div className="flex rounded-xl border border-border bg-[#F4F7F6] p-1">
            {DURATION_OPTIONS.map((d) => (
              <button
                key={d.months}
                type="button"
                onClick={() => setMonths(d.months)}
                aria-pressed={months === d.months}
                className={`flex-1 rounded-lg px-2 py-2 text-sm font-semibold transition ${
                  months === d.months ? "bg-card text-[#0F766E] shadow-sm" : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {d.label}
                {d.discount > 0 && firstTimeDiscount && (
                  <span className="ms-1 text-[11px] font-bold text-[#B45309]">-{Math.round(d.discount * 100)}%</span>
                )}
              </button>
            ))}
          </div>
        </div>
        <div>
          <div className="mb-2 text-xs font-semibold text-muted-foreground">عدد المستخدمين</div>
          <div className="flex items-center gap-2 rounded-xl border border-border bg-card p-1">
            <button
              type="button"
              aria-label="إنقاص مستخدم"
              onClick={() => setUsers((u) => Math.max(1, u - 1))}
              className="flex size-8 items-center justify-center rounded-lg bg-[#F4F7F6] text-foreground transition hover:bg-accent"
            >
              <Minus className="size-4" />
            </button>
            <input
              type="number"
              min={1}
              max={100000}
              value={users}
              onChange={(e) => setUsers(Math.max(1, Math.min(100000, Number(e.target.value) || 1)))}
              className="flex-1 bg-card text-center text-sm font-bold tabular-nums text-foreground outline-none"
              aria-label="عدد المستخدمين"
            />
            <button
              type="button"
              aria-label="زيادة مستخدم"
              onClick={() => setUsers((u) => Math.min(100000, u + 1))}
              className="flex size-8 items-center justify-center rounded-lg bg-[#F4F7F6] text-foreground transition hover:bg-accent"
            >
              <Plus className="size-4" />
            </button>
          </div>
        </div>
      </div>

      {firstTimeNote && <p className="mt-3 text-xs text-muted-foreground">{firstTimeNote}</p>}

      {/* التفصيل الشفاف */}
      <div className="mt-5 rounded-xl bg-[#F4F7F6] p-4 text-sm">
        <div className="flex justify-between py-1">
          <span className="text-muted-foreground">
            الإجمالي قبل الخصم ({result.monthlyTotal > 0 ? `${egp(result.monthlyTotal)} × ${result.months}` : "—"})
          </span>
          <span className="font-bold tabular-nums text-foreground">{egp(result.subtotalBeforeDiscount)}</span>
        </div>
        <div className="flex justify-between py-1">
          <span className="text-muted-foreground">
            خصم المدة المحسوب {firstTimeDiscount ? `(${Math.round(result.durationPct * 100)}%)` : "(0% — غير أول مرة)"}
          </span>
          <span className="font-bold tabular-nums text-[#B45309]">{egp(result.durationAmount)}</span>
        </div>
        <div className="flex justify-between py-1">
          <span className="text-muted-foreground">خصم العدد المحسوب ({Math.round(result.volumePct * 100)}%)</span>
          <span className="font-bold tabular-nums text-[#B45309]">{egp(result.volumeAmount)}</span>
        </div>
        <div className="my-2 border-t border-dashed border-border" />
        <div className="flex justify-between py-1">
          <span className="font-semibold text-foreground">
            الخصم المطبق (الأعلى فقط — لا تجميع)
            {result.appliedKind === "duration" && " ← خصم المدة"}
            {result.appliedKind === "volume" && " ← خصم العدد"}
            {result.appliedKind === "none" && " ← لا خصم"}
          </span>
          <span className="font-bold tabular-nums text-[#B45309]">- {egp(result.appliedAmount)}</span>
        </div>
        {result.extraUsers > 0 && (
          <div className="flex justify-between py-1 text-xs text-muted-foreground">
            <span>
              مستخدمون إضافيون: {result.extraUsers} × 100 ج.م/شهر (فوق {result.includedUsers} مشمولين بالباقة)
            </span>
            <span className="tabular-nums">{egp(result.extraUserFeeMonthly)}/شهر</span>
          </div>
        )}
        <div className="mt-2 flex justify-between rounded-lg bg-[#0F766E] px-4 py-3 text-white">
          <span className="font-bold">الإجمالي النهائي</span>
          <span className="text-lg font-bold tabular-nums">{egp(result.finalTotal)}</span>
        </div>
        <p className="mt-2 text-[11px] leading-5 text-muted-foreground">
          القاعدة المقفلة (قرار المالك): عند اجتماع خصم المدة وخصم العدد يُطبق الأعلى فقط — خصومات العدد:
          35+ مستخدماً 10%، 100+ مستخدماً 12%، 1000+ مستخدماً 23%.
        </p>
      </div>
    </div>
  );
}

export function PricingResultLines({ result }: { result: PricingResult }) {
  return (
    <div className="text-sm">
      <div className="flex justify-between py-1">
        <span className="text-muted-foreground">الإجمالي قبل الخصم</span>
        <span className="tabular-nums">{egp(result.subtotalBeforeDiscount)}</span>
      </div>
      <div className="flex justify-between py-1">
        <span className="text-muted-foreground">خصم المدة ({pct(result.durationPct * 100, 0)})</span>
        <span className="tabular-nums">{egp(result.durationAmount)}</span>
      </div>
      <div className="flex justify-between py-1">
        <span className="text-muted-foreground">خصم العدد ({pct(result.volumePct * 100, 0)})</span>
        <span className="tabular-nums">{egp(result.volumeAmount)}</span>
      </div>
      <div className="flex justify-between py-1 font-semibold">
        <span>الخصم المطبق (الأعلى فقط)</span>
        <span className="tabular-nums">- {egp(result.appliedAmount)}</span>
      </div>
      <div className="mt-1 flex justify-between rounded-lg bg-[#0F766E] px-3 py-2 text-white">
        <span className="font-bold">الإجمالي النهائي</span>
        <span className="font-bold tabular-nums">{egp(result.finalTotal)}</span>
      </div>
    </div>
  );
}
