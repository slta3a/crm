"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { LogOut, Building2, Receipt, CheckCircle2, AlertTriangle, Users, Timer, Banknote, Percent } from "lucide-react";
import { Logo } from "@/components/Logo";
import { ToastProvider, useToast } from "@/components/toast";
import { apiJson } from "@/lib/client";
import { LoadingBlock, EmptyBlock, StatusBadge, StatCard } from "@/components/Charts";
import { PLANS } from "@/lib/pricing";
import { egp, fmtDate, num } from "@/lib/format";

interface Subscriber {
  id: string;
  company: string;
  plan: string;
  planLabel: string;
  usersCount: number;
  unitsUsed: number;
  unitsQuota: number | null;
  spaceUsedMb: number;
  subscribedAt: string;
  months: number | null;
  expiry: string | null;
  daysToExpiry: number | null;
  status: string;
  renewalAlert: string | null;
}
interface Payment {
  id: string;
  tenantId: string;
  tenantName: string;
  plan: string;
  months: number;
  usersCount: number;
  amountEgp: number;
  refNumber: string;
  receiptData: string | null;
  note: string | null;
  createdAt: string;
  firstTimeDiscountUsed: boolean;
}
interface Data {
  subscribers: Subscriber[];
  kpis: { totalSubscribers: number; activeTrials: number; monthlyRevenue: number; trialConversionRate: number };
  pendingCount: number;
}

/** لوحة مالك النظام — مشتركون، مدفوعات معلقة، ومؤشرات */
function OwnerConsoleInner() {
  const toast = useToast();
  const router = useRouter();
  const [data, setData] = React.useState<Data | null>(null);
  const [payments, setPayments] = React.useState<Payment[] | null>(null);
  const [confirming, setConfirming] = React.useState<string | null>(null);

  const load = React.useCallback(async () => {
    const [s, p] = await Promise.all([
      apiJson<Data>("/api/owner/subscribers"),
      apiJson<{ payments: Payment[] }>("/api/owner/payments"),
    ]);
    if (s.error) {
      toast.error(s.error);
      return;
    }
    setData(s.data!);
    setPayments(p.data?.payments ?? []);
  }, [toast]);

  React.useEffect(() => {
    load();
  }, [load]);

  const logout = async () => {
    await fetch("/api/owner/logout", { method: "POST" }).catch(() => {});
    router.replace("/owner/login");
    router.refresh();
  };

  const confirmPayment = async (p: Payment) => {
    setConfirming(p.id);
    const r = await apiJson("/api/owner/payments/confirm", {
      method: "POST",
      body: JSON.stringify({ id: p.id }),
    });
    setConfirming(null);
    if (r.error) {
      toast.error(r.error);
      return;
    }
    toast.success(`تم تأكيد الدفع وتفعيل اشتراك ${p.tenantName} — ${egp(p.amountEgp)}`);
    await load();
  };

  if (!data || !payments) return <LoadingBlock />;

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-20 border-b border-border bg-[#0F172A] px-4 py-3 lg:px-8">
        <div className="mx-auto flex max-w-7xl items-center gap-3">
          <Logo className="h-6 w-auto" priority />
          <h1 className="text-sm font-bold text-white">Insent — لوحة مالك النظام</h1>
          <span className="ms-auto rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-white/70">
            منطقة مالك النظام — منفصلة عن حسابات الشركات
          </span>
          <button
            type="button"
            onClick={logout}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-white/10 px-3 text-xs font-bold text-white transition hover:bg-white/20"
          >
            <LogOut className="size-4" /> خروج
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-6 px-4 py-6 lg:px-8">
        {/* المؤشرات */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard title="عدد المشتركين" value={num(data.kpis.totalSubscribers)} icon={<Building2 className="size-5" />} />
          <StatCard title="تجارب جارية" value={num(data.kpis.activeTrials)} icon={<Timer className="size-5" />} />
          <StatCard title="إيراد شهري متوقع" value={egp(data.kpis.monthlyRevenue)} icon={<Banknote className="size-5" />} sub="من الباقات النشطة" />
          <StatCard title="نسبة تحويل التجارب" value={`${num(data.kpis.trialConversionRate)}%`} icon={<Percent className="size-5" />} sub="من التجربة للاشتراك المدفوع" />
        </div>

        {/* المدفوعات المعلقة */}
        <section className="rounded-2xl border border-border bg-card shadow-card">
          <div className="flex items-center justify-between border-b border-border p-4">
            <h2 className="flex items-center gap-2 text-sm font-bold text-foreground">
              <Receipt className="size-4 text-[#0F766E]" />
              طلبات الدفع المعلقة (InstaPay)
              <span className="rounded-full bg-[#FFFBEB] px-2.5 py-0.5 text-xs font-bold text-[#B45309]">{payments.length}</span>
            </h2>
            <span className="text-xs text-muted-foreground">قيد انتظار مفاتيح الربط — التأكيد يدوي (Human-in-the-Loop)</span>
          </div>
          {payments.length === 0 ? (
            <div className="p-6">
              <EmptyBlock label="لا طلبات دفع معلقة حالياً" />
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 p-4 lg:grid-cols-2">
              {payments.map((p) => (
                <article key={p.id} className="rounded-2xl border border-border bg-[#F8FAF9] p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="text-sm font-bold text-foreground">{p.tenantName}</h3>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {PLANS[p.plan as keyof typeof PLANS]?.label ?? p.plan} · {num(p.usersCount)} مستخدم · {p.months} شهر
                      </p>
                      <p dir="ltr" className="mt-1 text-xs tabular-nums text-muted-foreground">
                        REF: {p.refNumber} · {fmtDate(p.createdAt)}
                      </p>
                    </div>
                    <div className="text-end">
                      <div className="text-lg font-bold tabular-nums text-[#0F766E]">{egp(p.amountEgp)}</div>
                      <StatusBadge status="بانتظار تأكيد المالك" />
                    </div>
                  </div>

                  {p.receiptData && (
                    <div className="mt-3 overflow-hidden rounded-xl border border-border bg-white">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={p.receiptData} alt={`إيصال دفع ${p.tenantName}`} className="max-h-40 w-full object-contain p-2" />
                    </div>
                  )}

                  <button
                    type="button"
                    disabled={confirming === p.id}
                    onClick={() => confirmPayment(p)}
                    className="mt-4 inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-brand text-sm font-bold text-brand-foreground transition hover:opacity-90 disabled:opacity-50"
                  >
                    <CheckCircle2 className="size-4" />
                    {confirming === p.id ? "جارٍ التأكيد..." : "تأكيد الدفع وتفعيل الاشتراك"}
                  </button>
                  <p className="mt-2 text-[11px] leading-5 text-muted-foreground">
                    التأكيد يفعّل الباقة وتاريخ الانتهاء، يستهلك خصم أول مرة، يفتح الرفع/السحب حسب الباقة، وينشئ فاتورة + سجل تدقيق.
                  </p>
                </article>
              ))}
            </div>
          )}
        </section>

        {/* المشتركون */}
        <section className="overflow-x-auto rounded-2xl border border-border bg-card shadow-card scroll-thin">
          <h2 className="border-b border-border p-4 text-sm font-bold text-foreground">جدول المشتركين</h2>
          <table className="w-full min-w-[1100px] text-sm">
            <thead>
              <tr className="border-b border-border bg-[#F4F7F6] text-xs text-muted-foreground">
                <th scope="col" className="px-3 py-3 text-start font-semibold">الشركة</th>
                <th scope="col" className="px-3 py-3 text-center font-semibold">الباقة</th>
                <th scope="col" className="px-3 py-3 text-center font-semibold">المستخدمون</th>
                <th scope="col" className="px-3 py-3 text-center font-semibold">الوحدات (مستخدم/الحد)</th>
                <th scope="col" className="px-3 py-3 text-center font-semibold">المساحة</th>
                <th scope="col" className="px-3 py-3 text-center font-semibold">تاريخ الاشتراك</th>
                <th scope="col" className="px-3 py-3 text-center font-semibold">المدة</th>
                <th scope="col" className="px-3 py-3 text-center font-semibold">تاريخ الانتهاء</th>
                <th scope="col" className="px-3 py-3 text-center font-semibold">الحالة</th>
              </tr>
            </thead>
            <tbody>
              {data.subscribers.map((s) => (
                <tr key={s.id} className="border-b border-border/60 last:border-0">
                  <td className="px-3 py-3 text-start font-semibold text-foreground">
                    <span className="flex items-center gap-2">
                      {s.company}
                      {s.renewalAlert && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#FEF2F2] px-2 py-0.5 text-[11px] font-bold text-[#B91C1C]">
                          <AlertTriangle className="size-3" />
                          {s.renewalAlert}
                        </span>
                      )}
                    </span>
                  </td>
                  <td className="px-3 py-3 text-center text-foreground">{s.planLabel}</td>
                  <td className="px-3 py-3 text-center tabular-nums text-foreground">
                    <span className="inline-flex items-center gap-1">
                      <Users className="size-3.5 text-muted-foreground" />
                      {num(s.usersCount)}
                    </span>
                  </td>
                  <td className="px-3 py-3 text-center tabular-nums text-foreground">
                    {num(s.unitsUsed)} / {s.unitsQuota === null ? "∞" : num(s.unitsQuota)}
                  </td>
                  <td className="px-3 py-3 text-center tabular-nums text-muted-foreground">{num(s.spaceUsedMb)} MB</td>
                  <td className="px-3 py-3 text-center text-xs text-muted-foreground">{fmtDate(s.subscribedAt)}</td>
                  <td className="px-3 py-3 text-center text-foreground">{s.months ? `${s.months} شهر` : "تجربة"}</td>
                  <td className="px-3 py-3 text-center text-xs text-muted-foreground">
                    {s.expiry ? fmtDate(s.expiry) : "—"}
                    {s.daysToExpiry !== null && s.daysToExpiry >= 0 ? ` (${num(s.daysToExpiry)} يوم)` : ""}
                  </td>
                  <td className="px-3 py-3 text-center"><StatusBadge status={s.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      </main>
    </div>
  );
}

export function OwnerConsole({ lang }: { lang: "ar" | "en" }) {
  void lang;
  return (
    <ToastProvider>
      <OwnerConsoleInner />
    </ToastProvider>
  );
}
