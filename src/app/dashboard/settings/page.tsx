"use client";

import * as React from "react";
import { Bell, MonitorSmartphone, KeyRound, BookOpen, LifeBuoy, Trash2 } from "lucide-react";
import { apiJson, jsonInit } from "@/lib/client";
import { useToast } from "@/components/toast";
import { Modal, inputCls, Field } from "@/components/Modal";
import { LoadingBlock, EmptyBlock, StatusBadge } from "@/components/Charts";
import { fmtDateTime } from "@/lib/format";

interface SessionRow {
  id: string;
  createdAt: string;
  expiresAt: string;
  userAgent: string | null;
  current: boolean;
}
interface Ticket {
  id: string;
  subject: string;
  body: string;
  status: string;
  createdAt: string;
}

const DOCS: { screen: string; desc: string }[] = [
  { screen: "لوحة التحكم", desc: "ملخص يومي فوري: إجمالي الليدز، جديد اليوم، متوسط وقت الرد ومعدل التحويل، مع مصادر الليدز وقمع المبيعات ولوحة شرف المناديب." },
  { screen: "تحليل الآراء والمصادر", desc: "جدول مقارنة بين المصادر (فيسبوك، إنستغرام، تيك توك، واتساب...) وحالات الاهتمام خلال اليوم أو الأسبوع أو الشهر — لمعرفة القناة الأعلى جودة." },
  { screen: "العملاء المحتملون", desc: "كل الليدز في جدول أو كانبان: اتصال، واتساب، فيدباك سريع، تعيين لمندوب، وإضافة جديد — مع استيراد/تصدير CSV داخل حدود التجربة." },
  { screen: "مراحل البيع", desc: "خط أنابيب بالسحب والإفلات: اسحب الصفقة من مرحلة لأخرى وستتحدث الحالة والمجاميع فوراً." },
  { screen: "المهام", desc: "قوائم المتأخر/اليوم/القادم، وقائمة «جديد غير متواصل معه» لليدز التي تجاوزت 48 ساعة دون تواصل." },
  { screen: "التقويم", desc: "شبكة شهرية بمواعيد المعاينات والمتابعات والتذكيرات — اضغط أي يوم لحجز ميعاد." },
  { screen: "المشاريع والوحدات", desc: "أضف مشاريعك العقارية ووحداتها مع شريط استهلاك الوحدات مقابل حد باقتك." },
  { screen: "الحملات الإعلانية", desc: "حالة موصلات Meta/Instagram/TikTok/WhatsApp (قيد انتظار مفاتيح الربط) وإحصاءات تجريبية للحملات." },
  { screen: "الأتمتة", desc: "التوزيع التلقائي وجدولته اليومية وحصص المندوبين وSLA، وقوالب واتساب الذكي بإرسال تجريبي (وضع المحاكاة)." },
  { screen: "الأهداف", desc: "أهداف فردية وجماعية (مكالمات/معاينات/مبيعات) بأشرطة تقدم تُحسب آلياً من بيانات النظام." },
  { screen: "التقارير", desc: "متوسط وقت الرد والتفاعلات، وتحليل AI تجريبي لنصوص المكالمات مستخرجاً الاعتراضات (السعر، المقدم، الموقع، فترة السداد)." },
  { screen: "سجل التعديلات", desc: "كل تغيير في النظام موثق (من، ماذا، قبل/بعد، IP، التوقيت) حسب صلاحيتك." },
  { screen: "الفريق والصلاحيات", desc: "الشجرة التنظيمية (مالك ← مديرون ← سيلز) وإضافة مستخدمين ومصفوفة الصلاحيات الكاملة." },
  { screen: "الاشتراك وتخصيص البرنامج", desc: "باقتك الحالية، حاسبة الترقية الحية، إرسال إيصال InstaPay، الفواتير، وهوية شركتك (شعار/لغة)." },
  { screen: "الإعدادات والدعم", desc: "هذه الشاشة: التنبيهات، الجلسات النشطة، 2FA (قريباً)، دليل الاستخدام، وتذاكر الدعم." },
];

/** 15) الإعدادات ودليل الاستخدام والدعم */
export default function SettingsPage() {
  const toast = useToast();
  const [sessions, setSessions] = React.useState<SessionRow[] | null>(null);
  const [tickets, setTickets] = React.useState<Ticket[] | null>(null);
  const [open, setOpen] = React.useState(false);
  const [form, setForm] = React.useState({ subject: "", body: "" });
  const [notify, setNotify] = React.useState(true);
  const [notifyDaily, setNotifyDaily] = React.useState(true);

  const load = React.useCallback(async () => {
    const [s, t] = await Promise.all([
      apiJson<{ sessions: SessionRow[] }>("/api/sessions"),
      apiJson<{ tickets: Ticket[] }>("/api/support"),
    ]);
    setSessions(s.data?.sessions ?? []);
    setTickets(t.data?.tickets ?? []);
  }, []);

  React.useEffect(() => {
    load();
    const n = localStorage.getItem("insent_notify");
    if (n === "off") setNotify(false);
    const d = localStorage.getItem("insent_daily");
    if (d === "off") setNotifyDaily(false);
  }, [load]);

  const toggleLocal = (key: string, value: boolean, setter: (v: boolean) => void) => {
    setter(value);
    localStorage.setItem(key, value ? "on" : "off");
    toast.success(value ? "تم تفعيل التنبيهات" : "تم إيقاف التنبيهات");
  };

  const revoke = async (id: string) => {
    const r = await apiJson(`/api/sessions/${id}`, { method: "DELETE" });
    if (r.error) {
      toast.error(r.error);
      return;
    }
    toast.success("تم إنهاء الجلسة");
    await load();
  };

  const submitTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (form.subject.trim().length < 4) {
      toast.error("الموضوع قصير جداً");
      return;
    }
    if (form.body.trim().length < 10) {
      toast.error("التفاصيل قصيرة جداً");
      return;
    }
    const r = await apiJson("/api/support", {
      method: "POST",
      body: JSON.stringify({ subject: form.subject, body: form.body }),
    });
    if (r.error) {
      toast.error(r.error);
      return;
    }
    toast.success("تم فتح تذكرة الدعم — سيتواصل معك الفريق");
    setOpen(false);
    setForm({ subject: "", body: "" });
    await load();
  };

  const Toggle = ({ on, onChange, disabled, soon }: { on: boolean; onChange: (v: boolean) => void; disabled?: boolean; soon?: boolean }) => (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      disabled={disabled}
      onClick={() => !disabled && onChange(!on)}
      className={`relative h-7 w-12 rounded-full transition ${disabled ? "cursor-not-allowed bg-[#CBD5E1]" : on ? "bg-[#0F766E]" : "bg-[#CBD5E1]"}`}
    >
      <span className={`absolute top-1 size-5 rounded-full bg-white transition-all ${on ? "start-6" : "start-1"}`} />
      {soon && <span className="absolute -top-2 end-0 rounded-full bg-[#FFFBEB] px-2 py-0.5 text-[10px] font-bold text-[#B45309]">قريباً</span>}
    </button>
  );

  return (
    <div className="space-y-6">
      {/* الإعدادات */}
      <section className="rounded-2xl border border-border bg-card p-4 shadow-card sm:p-6">
        <h2 className="mb-4 flex items-center gap-2 text-sm font-bold text-foreground">
          <Bell className="size-4 text-[#0F766E]" /> الإعدادات
        </h2>
        <ul className="divide-y divide-border/60">
          <li className="flex items-center justify-between gap-4 py-3">
            <div>
              <div className="text-sm font-semibold text-foreground">تنبيهات فورية (ليدز جديدة ومواعيد)</div>
              <p className="text-xs text-muted-foreground">إشعارات داخل التطبيق عند وصول ليد جديد أو اقتراب موعد.</p>
            </div>
            <Toggle on={notify} onChange={(v) => toggleLocal("insent_notify", v, setNotify)} />
          </li>
          <li className="flex items-center justify-between gap-4 py-3">
            <div>
              <div className="text-sm font-semibold text-foreground">ملخص يومي بالبريد</div>
              <p className="text-xs text-muted-foreground">ملخص أداء يومي (يُرسل فعلياً بعد ربط Gmail — قيد انتظار المفاتيح).</p>
            </div>
            <Toggle on={notifyDaily} onChange={(v) => toggleLocal("insent_daily", v, setNotifyDaily)} />
          </li>
          <li className="flex items-center justify-between gap-4 py-3">
            <div>
              <div className="text-sm font-semibold text-foreground">التحقق بخطوتين (2FA)</div>
              <p className="text-xs text-muted-foreground">طبقة حماية إضافية للدخول — قيد التطوير.</p>
            </div>
            <Toggle on={false} onChange={() => {}} disabled soon />
          </li>
        </ul>
      </section>

      {/* الجلسات النشطة */}
      <section className="rounded-2xl border border-border bg-card p-4 shadow-card sm:p-6">
        <h2 className="mb-4 flex items-center gap-2 text-sm font-bold text-foreground">
          <MonitorSmartphone className="size-4 text-[#0F766E]" /> الجلسات النشطة
        </h2>
        {!sessions ? (
          <LoadingBlock />
        ) : sessions.length === 0 ? (
          <EmptyBlock label="لا جلسات نشطة" />
        ) : (
          <ul className="space-y-2">
            {sessions.map((s) => (
              <li key={s.id} className="flex items-center justify-between gap-3 rounded-xl border border-border/70 p-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-foreground">
                      {s.current ? "هذه الجلسة (الحالية)" : "جلسة سابقة"}
                    </span>
                    {s.current && <StatusBadge status="نشط" />}
                  </div>
                  <div className="truncate text-xs text-muted-foreground" dir="ltr" title={s.userAgent ?? ""}>
                    {s.userAgent ?? "متصفح غير معروف"}
                  </div>
                  <div className="text-xs text-muted-foreground">بدأت: {fmtDateTime(s.createdAt)} · تنتهي: {fmtDateTime(s.expiresAt)}</div>
                </div>
                <button
                  type="button"
                  onClick={() => revoke(s.id)}
                  disabled={s.current}
                  className="shrink-0 rounded-lg bg-[#FEF2F2] px-3 py-1.5 text-xs font-bold text-[#B91C1C] transition hover:bg-[#FEE2E2] disabled:opacity-40"
                >
                  إنهاء الجلسة
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* دليل الاستخدام */}
      <section className="rounded-2xl border border-border bg-card p-4 shadow-card sm:p-6">
        <h2 className="mb-2 flex items-center gap-2 text-sm font-bold text-foreground">
          <BookOpen className="size-4 text-[#0F766E]" /> دليل الاستخدام المبسط — شرح مختصر لكل شاشة
        </h2>
        <p className="mb-4 text-xs text-muted-foreground">خمس خطوات للانطلاق: أضف مشروعك ← أضف وحداتك ← استورد ليدزك ← وزّعها على الفريق ← تابع من لوحة التحكم.</p>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {DOCS.map((d) => (
            <article key={d.screen} className="rounded-xl border border-border/70 bg-[#F8FAF9] p-4">
              <h3 className="text-sm font-bold text-foreground">{d.screen}</h3>
              <p className="mt-1 text-xs leading-6 text-muted-foreground">{d.desc}</p>
            </article>
          ))}
        </div>
      </section>

      {/* الدعم */}
      <section className="rounded-2xl border border-border bg-card p-4 shadow-card sm:p-6">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-sm font-bold text-foreground">
            <LifeBuoy className="size-4 text-[#0F766E]" /> الدعم الفني
          </h2>
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-brand px-4 text-xs font-bold text-brand-foreground transition hover:opacity-90"
          >
            <KeyRound className="size-4" /> تذكرة دعم جديدة
          </button>
        </div>
        {!tickets ? (
          <LoadingBlock />
        ) : tickets.length === 0 ? (
          <EmptyBlock label="لا تذاكر بعد — نحن هنا عند حاجتك" />
        ) : (
          <ul className="space-y-2">
            {tickets.map((t) => (
              <li key={t.id} className="rounded-xl border border-border/70 p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-foreground">{t.subject}</span>
                  <StatusBadge status={t.status === "new" ? "new" : t.status} />
                </div>
                <p className="mt-1 text-xs leading-6 text-muted-foreground">{t.body}</p>
                <p className="mt-1 text-[11px] text-muted-foreground">{fmtDateTime(t.createdAt)}</p>
              </li>
            ))}
          </ul>
        )}
      </section>

      <Modal open={open} onClose={() => setOpen(false)} title="تذكرة دعم فني جديدة">
        <form onSubmit={submitTicket} className="space-y-4">
          <Field label="الموضوع">
            <input className={inputCls} value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} placeholder="مثال: استفسار عن ربط فيسبوك" />
          </Field>
          <Field label="التفاصيل">
            <textarea rows={5} className={`${inputCls} h-auto py-3`} value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} placeholder="اشرح المشكلة أو الطلب بالتفصيل..." />
          </Field>
          <button type="submit" className="inline-flex h-11 w-full items-center justify-center rounded-xl bg-brand text-sm font-bold text-brand-foreground transition hover:opacity-90">
            إرسال التذكرة
          </button>
        </form>
      </Modal>
    </div>
  );
}
