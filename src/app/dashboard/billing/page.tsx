"use client";

import * as React from "react";
import { Upload, CheckCircle2, Receipt, CreditCard, Palette } from "lucide-react";
import { apiJson } from "@/lib/client";
import { useToast } from "@/components/toast";
import { Modal, inputCls, Field } from "@/components/Modal";
import { LoadingBlock, EmptyBlock, StatusBadge, ProgressBar } from "@/components/Charts";
import { PricingCalculator } from "@/components/PricingCalculator";
import { egp, fmtDate, num } from "@/lib/format";

interface Billing {
  current: {
    plan: string;
    planLabel: string;
    planNote: string;
    unitQuota: number | null;
    unitsUsed: number;
    trialEndsAt: string | null;
    paidUntil: string | null;
    importExportUsed: number;
    firstTimeDiscountUsed: boolean;
    isTrial: boolean;
  };
  instapay: { accountName: string; instapayHandle: string; note: string };
  invoices: { id: string; number: string; amountEgp: number; description: string; status: string; issuedAt: string }[];
  paymentRequests: { id: string; plan: string; months: number; usersCount: number; amountEgp: number; refNumber: string; status: string; createdAt: string }[];
}

const PLAN_LABEL: Record<string, string> = {
  basic: "باقة 5 مستخدمين",
  standard: "باقة 12 مستخدماً",
  enterprise: "باقة 30 مستخداً",
};

/** 14) الاشتراك وتخصيص البرنامج — الباقة الحالية + الحاسبة + InstaPay + الفواتير + الهوية */
export default function BillingPage() {
  const toast = useToast();
  const [data, setData] = React.useState<Billing | null>(null);
  const [payOpen, setPayOpen] = React.useState(false);
  const [brandOpen, setBrandOpen] = React.useState(false);
  const [payForm, setPayForm] = React.useState({ plan: "standard", months: "12", users: "12", refNumber: "", note: "" });
  const [receipt, setReceipt] = React.useState<File | null>(null);
  const [logoFile, setLogoFile] = React.useState<File | null>(null);
  const [locale, setLocale] = React.useState("ar");
  const [sending, setSending] = React.useState(false);

  const load = React.useCallback(async () => {
    const r = await apiJson<Billing>("/api/billing");
    if (r.error) {
      toast.error(r.error);
      return;
    }
    setData(r.data!);
    setLocale("ar");
  }, [toast]);

  React.useEffect(() => {
    load();
  }, [load]);

  const submitPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (payForm.refNumber.trim().length < 4) {
      toast.error("الرقم المرجعي مطلوب (من إيصال InstaPay)");
      return;
    }
    setSending(true);
    const fd = new FormData();
    fd.append("plan", payForm.plan);
    fd.append("users", payForm.users);
    fd.append("months", payForm.months);
    fd.append("refNumber", payForm.refNumber);
    fd.append("note", payForm.note);
    if (receipt) fd.append("receipt", receipt);
    const res = await fetch("/api/billing/submit-payment", { method: "POST", body: fd });
    const body = (await res.json().catch(() => null)) as { error?: string; ok?: boolean } | null;
    setSending(false);
    if (!res.ok) {
      toast.error(body?.error ?? "تعذر إرسال الطلب");
      return;
    }
    toast.success("تم إرسال الطلب — الحالة: بانتظار تأكيد المالك");
    setPayOpen(false);
    setReceipt(null);
    await load();
  };

  const submitBranding = async (e: React.FormEvent) => {
    e.preventDefault();
    let brandingLogo: string | null = null;
    if (logoFile) {
      if (logoFile.size > 2 * 1024 * 1024) {
        toast.error("حجم الشعار كبير — الحد 2 ميجابايت");
        return;
      }
      brandingLogo = await new Promise<string>((resolve) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.readAsDataURL(logoFile);
      });
    }
    const r = await apiJson("/api/billing/branding", {
      method: "POST",
      body: JSON.stringify({ locale, brandingLogo }),
    });
    if (r.error) {
      toast.error(r.error);
      return;
    }
    toast.success("تم حفظ تخصيص البرنامج (الشعار/اللغة الافتراضية)");
    setBrandOpen(false);
    setLogoFile(null);
  };

  if (!data) return <LoadingBlock />;
  const c = data.current;
  const expiryLabel = c.paidUntil ? `تاريخ الانتهاء: ${fmtDate(c.paidUntil)}` : c.trialEndsAt ? `تنتهي التجربة: ${fmtDate(c.trialEndsAt)}` : "بدون تاريخ انتهاء";

  return (
    <div className="space-y-6">
      {/* الباقة الحالية */}
      <section className="rounded-2xl border border-border bg-card p-4 shadow-card sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-sm font-bold text-foreground">
              <CreditCard className="size-4 text-[#0F766E]" />
              الباقة الحالية
            </h2>
            <div className="mt-2 text-2xl font-bold text-[#0F766E]">{c.planLabel}</div>
            <p className="mt-1 text-xs text-muted-foreground">{c.planNote} · {expiryLabel}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {c.isTrial && (
              <span className="rounded-full bg-[#EFF6FF] px-3 py-1 text-xs font-bold text-[#1D4ED8]">
                فترة تجريبية — عمليات رفع/سحب متبقية: {Math.max(0, 2 - c.importExportUsed)} / 2
              </span>
            )}
            <span className={`rounded-full px-3 py-1 text-xs font-bold ${c.firstTimeDiscountUsed ? "bg-[#F1F5F9] text-muted-foreground" : "bg-[#ECFDF5] text-[#047857]"}`}>
              {c.firstTimeDiscountUsed ? "خصم المدة الأولى مستُهلك" : "خصم المدة الأولى متاح لهذا الحساب"}
            </span>
          </div>
        </div>
        <div className="mt-4 max-w-xl">
          <ProgressBar value={c.unitsUsed} max={c.unitQuota ?? 100} label={`الوحدات المستخدمة من الحد`} color={c.unitQuota && c.unitsUsed >= c.unitQuota * 0.8 ? "#B45309" : "#0F766E"} />
          <p className="mt-1 text-xs text-muted-foreground">
            {num(c.unitsUsed)} / {c.unitQuota === null ? "غير محدود" : num(c.unitQuota)} وحدة
          </p>
        </div>
      </section>

      {/* الحاسبة الحية + إرسال الطلب */}
      <section>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-foreground">حاسبة الترقية — خصم الأعلى فقط لا يُجمع أبداً</h2>
          <button
            type="button"
            onClick={() => setPayOpen(true)}
            className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-brand px-4 text-xs font-bold text-brand-foreground transition hover:opacity-90"
          >
            <Receipt className="size-4" /> إرسال طلب تفعيل عبر InstaPay
          </button>
        </div>
        <PricingCalculator
          firstTimeDiscount={!c.firstTimeDiscountUsed}
          initialPlan={(c.plan as "basic" | "standard" | "enterprise") ?? "standard"}
          firstTimeNote={
            c.firstTimeDiscountUsed
              ? "تم استهلاك خصم أول مرة — تُحسب الترقيات بخصم العدد فقط عند استيفاء الحد."
              : "خصم المدة متاح لأول مرة فقط في هذا الحساب: 6 شهور 16% أو سنة 20%."
          }
        />
      </section>

      {/* InstaPay */}
      <section className="rounded-2xl border border-border bg-card p-4 shadow-card sm:p-6">
        <h2 className="mb-2 flex items-center gap-2 text-sm font-bold text-foreground">
          <Upload className="size-4 text-[#0F766E]" />
          لوحة InstaPay — بيانات محفظة مالك النظام
        </h2>
        <p className="text-xs text-muted-foreground">
          حساب التحصيل: <span className="font-semibold text-foreground">{data.instapay.accountName}</span> ·{" "}
          {data.instapay.instapayHandle}
        </p>
        <p className="mt-1 text-xs text-muted-foreground">{data.instapay.note}</p>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setPayOpen(true)}
            className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-brand px-4 text-xs font-bold text-brand-foreground transition hover:opacity-90"
          >
            <Receipt className="size-4" /> إرسال إيصال الدفع للمراجعة
          </button>
          <span className="rounded-full bg-[#FFFBEB] px-3 py-1 text-xs font-bold text-[#B45309]">
            InstaPay — قيد انتظار مفاتيح الربط
          </span>
        </div>

        {data.paymentRequests.length > 0 && (
          <div className="mt-4 overflow-x-auto rounded-xl border border-border scroll-thin">
            <table className="w-full min-w-[560px] text-sm">
              <thead>
                <tr className="border-b border-border bg-[#F4F7F6] text-xs text-muted-foreground">
                  <th scope="col" className="px-3 py-2 text-start font-semibold">الباقة</th>
                  <th scope="col" className="px-3 py-2 text-start font-semibold">المدة</th>
                  <th scope="col" className="px-3 py-2 text-start font-semibold">المبلغ</th>
                  <th scope="col" className="px-3 py-2 text-start font-semibold">الرقم المرجعي</th>
                  <th scope="col" className="px-3 py-2 text-start font-semibold">الحالة</th>
                </tr>
              </thead>
              <tbody>
                {data.paymentRequests.map((p) => (
                  <tr key={p.id} className="border-b border-border/60 last:border-0">
                    <td className="px-3 py-2 text-start text-foreground">{PLAN_LABEL[p.plan] ?? p.plan} — {num(p.usersCount)} مستخدم</td>
                    <td className="px-3 py-2 text-start text-foreground">{p.months} شهر</td>
                    <td className="px-3 py-2 text-start font-bold tabular-nums text-[#0F766E]">{egp(p.amountEgp)}</td>
                    <td dir="ltr" className="px-3 py-2 text-start tabular-nums text-muted-foreground">{p.refNumber}</td>
                    <td className="px-3 py-2 text-start">
                      <StatusBadge status={p.status === "pending" ? "بانتظار تأكيد المالك" : p.status === "confirmed" ? "confirmed" : "rejected"} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* الفواتير */}
      <section className="rounded-2xl border border-border bg-card shadow-card">
        <h2 className="border-b border-border p-4 text-sm font-bold text-foreground">الفواتير</h2>
        {data.invoices.length === 0 ? (
          <div className="p-6">
            <EmptyBlock label="لا فواتير بعد — تُنشأ الفاتورة تلقائياً عند تأكيد المالك لطلب الدفع" />
          </div>
        ) : (
          <div className="overflow-x-auto scroll-thin">
            <table className="w-full min-w-[560px] text-sm">
              <thead>
                <tr className="border-b border-border bg-[#F4F7F6] text-xs text-muted-foreground">
                  <th scope="col" className="px-4 py-3 text-start font-semibold">رقم الفاتورة</th>
                  <th scope="col" className="px-4 py-3 text-start font-semibold">الوصف</th>
                  <th scope="col" className="px-4 py-3 text-start font-semibold">المبلغ</th>
                  <th scope="col" className="px-4 py-3 text-start font-semibold">التاريخ</th>
                  <th scope="col" className="px-4 py-3 text-start font-semibold">الحالة</th>
                </tr>
              </thead>
              <tbody>
                {data.invoices.map((inv) => (
                  <tr key={inv.id} className="border-b border-border/60 last:border-0">
                    <td dir="ltr" className="px-4 py-3 text-start font-bold tabular-nums text-foreground">{inv.number}</td>
                    <td className="px-4 py-3 text-start text-muted-foreground">{inv.description}</td>
                    <td className="px-4 py-3 text-start font-bold tabular-nums text-[#0F766E]">{egp(inv.amountEgp)}</td>
                    <td className="px-4 py-3 text-start text-xs text-muted-foreground">{fmtDate(inv.issuedAt)}</td>
                    <td className="px-4 py-3 text-start"><StatusBadge status={inv.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* الهوية */}
      <section className="rounded-2xl border border-border bg-card p-4 shadow-card sm:p-6">
        <h2 className="mb-3 flex items-center gap-2 text-sm font-bold text-foreground">
          <Palette className="size-4 text-[#0F766E]" />
          تخصيص هوية البرنامج
        </h2>
        <button
          type="button"
          onClick={() => setBrandOpen(true)}
          className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-border bg-card px-4 text-xs font-bold text-foreground transition hover:bg-accent"
        >
          <Upload className="size-4" /> رفع شعار الشركة واللغة الافتراضية
        </button>
      </section>

      {/* نافذة إرسال الدفع */}
      <Modal open={payOpen} onClose={() => setPayOpen(false)} title="إرسال طلب تفعيل الاشتراك (InstaPay)" wide>
        <form onSubmit={submitPayment} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="الباقة المطلوبة">
              <select className={inputCls} value={payForm.plan} onChange={(e) => setPayForm({ ...payForm, plan: e.target.value })}>
                <option value="basic">باقة 5 مستخدمين — 500 ج.م/شهر</option>
                <option value="standard">باقة 12 مستخدماً — 1,000 ج.م/شهر</option>
                <option value="enterprise">باقة 30 مستخداً — 2,500 ج.م/شهر (وحدات لا نهائية)</option>
              </select>
            </Field>
            <Field label="عدد المستخدمين">
              <input type="number" dir="ltr" min={1} className={inputCls} value={payForm.users} onChange={(e) => setPayForm({ ...payForm, users: e.target.value })} />
            </Field>
          </div>
          <Field label="مدة الاشتراك">
            <select className={inputCls} value={payForm.months} onChange={(e) => setPayForm({ ...payForm, months: e.target.value })}>
              <option value="1">شهر (بدون خصم)</option>
              <option value="6">6 شهور (خصم 16% لأول مرة)</option>
              <option value="12">سنة (خصم 20% لأول مرة)</option>
            </select>
          </Field>
          <Field label="الرقم المرجعي من إيصال InstaPay (مطلوب)">
            <input dir="ltr" className={inputCls} placeholder="INS-REF-XXXX" value={payForm.refNumber} onChange={(e) => setPayForm({ ...payForm, refNumber: e.target.value })} />
          </Field>
          <Field label="صورة الإيصال (حتى 2 ميجابايت)">
            <input
              type="file"
              accept="image/*,.pdf"
              className="block w-full text-xs text-muted-foreground file:me-3 file:rounded-lg file:border-0 file:bg-[#F4F7F6] file:px-3 file:py-2 file:text-xs file:font-bold file:text-foreground"
              onChange={(e) => setReceipt(e.target.files?.[0] ?? null)}
            />
          </Field>
          <Field label="ملاحظة للمالك (اختياري)">
            <input className={inputCls} value={payForm.note} onChange={(e) => setPayForm({ ...payForm, note: e.target.value })} />
          </Field>
          <div className="rounded-xl bg-[#FFFBEB] px-4 py-3 text-xs leading-6 font-medium text-[#B45309]">
            يُحسب المبلغ النهائي على الخادم من محرك التسعير الرسمي (الخصم الأعلى فقط) — وتبقى الحالة «بانتظار تأكيد
            المالك» حتى يعتمدها مالك النظام يدوياً من لوحة /owner.
          </div>
          <button
            type="submit"
            disabled={sending}
            className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-brand text-sm font-bold text-brand-foreground transition hover:opacity-90 disabled:opacity-50"
          >
            <CheckCircle2 className="size-4" />
            {sending ? "جارٍ الإرسال..." : "إرسال للمراجعة"}
          </button>
        </form>
      </Modal>

      {/* نافذة الهوية */}
      <Modal open={brandOpen} onClose={() => setBrandOpen(false)} title="تخصيص هوية البرنامج">
        <form onSubmit={submitBranding} className="space-y-4">
          <Field label="شعار الشركة (يستبدل الشعار في التطبيق الخاص بفريقك)">
            <input
              type="file"
              accept="image/png,image/jpeg,image/svg+xml"
              className="block w-full text-xs text-muted-foreground file:me-3 file:rounded-lg file:border-0 file:bg-[#F4F7F6] file:px-3 file:py-2 file:text-xs file:font-bold file:text-foreground"
              onChange={(e) => setLogoFile(e.target.files?.[0] ?? null)}
            />
          </Field>
          <Field label="اللغة الافتراضية للفريق">
            <select className={inputCls} value={locale} onChange={(e) => setLocale(e.target.value)}>
              <option value="ar">العربية (RTL)</option>
              <option value="en">English (LTR)</option>
            </select>
          </Field>
          <button type="submit" className="inline-flex h-11 w-full items-center justify-center rounded-xl bg-brand text-sm font-bold text-brand-foreground transition hover:opacity-90">
            حفظ التخصيص
          </button>
        </form>
      </Modal>
    </div>
  );
}
