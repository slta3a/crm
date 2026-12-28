import { cookies } from "next/headers";
import Link from "next/link";
import {
  Route,
  Calculator,
  Brain,
  ShieldCheck,
  Lock,
  EyeOff,
  Check,
  X,
  Minus,
  Sparkles,
} from "lucide-react";
import { ToastProvider } from "@/components/toast";
import { LanguageProvider } from "@/components/lang";
import { LandingHeader } from "@/components/landing/LandingHeader";
import { ContactForm } from "@/components/landing/ContactForm";
import { PricingCalculator } from "@/components/PricingCalculator";
import { Logo } from "@/components/Logo";
import { CONTACT_INFO } from "@/config/integrations";

export const dynamic = "force-dynamic";

function SectionTitle({ children, id }: { children: React.ReactNode; id?: string }) {
  return (
    <h2 id={id} className="scroll-mt-20 text-center text-2xl font-bold text-foreground sm:text-3xl">
      {children}
    </h2>
  );
}

const FEATURES = [
  {
    icon: Route,
    title: "توزيع تلقائي وجدولة الليدز",
    desc: "توزيع ذكي للليدز على المناديب حسب العبء وقواعد المشروع والميزانية، مع إعادة توزيع المتأخرين وفق SLA.",
  },
  {
    icon: Calculator,
    title: "حاسبة بالجنيه مع InstaPay",
    desc: "حاسبة اشتراكات شفافة بالجنيه المصري مع خصومات مدة وعدد، وربط تحصيل InstaPay (قيد انتظار المفاتيح).",
  },
  {
    icon: Brain,
    title: "ذكاء اصطناعي للمكالمات والاعتراضات",
    desc: "تحليل نصوص المكالمات واستخراج الاعتراضات (السعر، المقدم، الموقع، فترة السداد) — محاكاة AI بانتظار مزود VoIP.",
  },
  {
    icon: ShieldCheck,
    title: "هرمية صلاحيات عقارية",
    desc: "مالك / مدير مبيعات / مندوب — كل دور يرى ما يخصه فقط: بياناتك الهرمية جاهزة لهيكل شركات التسويق العقاري.",
  },
  {
    icon: Lock,
    title: "عزل صارم لبيانات كل شركة",
    desc: "عزل على مستوى الاستعلام (tenant_id مشتق من الجلسة) — لا يمكن لشركة رؤية ليدز شركة أخرى مطلقاً.",
  },
  {
    icon: EyeOff,
    title: "حماية بيانات السيلز",
    desc: "علامة مائية بالاسم والبريد وIP على الشاشات الحساسة + إخفاء أرقام الهواتف للمناديب + منع التصدير والنسخ.",
  },
];

const COMPARISON: { label: string; insent: string; general: string }[] = [
  { label: "تخصيص عقاري جاهز", insent: "check", general: "cross" },
  { label: "حاسبة بالجنيه وInstaPay", insent: "check", general: "cross" },
  { label: "AI للمكالمات والاعتراضات", insent: "check", general: "cross" },
  { label: "هرمية مبيعات عقارية", insent: "check", general: "partial" },
  { label: "عربي RTL كامل", insent: "check", general: "partial" },
  { label: "حد استيراد/تصدير أثناء التجربة", insent: "check", general: "cross" },
];

function Mark({ kind }: { kind: string }) {
  if (kind === "check")
    return (
      <span className="inline-flex items-center justify-center size-6 rounded-full bg-[#ECFDF5] text-[#047857]">
        <Check className="size-4" />
      </span>
    );
  if (kind === "cross")
    return (
      <span className="inline-flex items-center justify-center size-6 rounded-full bg-[#FEF2F2] text-[#B91C1C]">
        <X className="size-4" />
      </span>
    );
  return (
    <span className="inline-flex items-center justify-center size-6 rounded-full bg-[#FFFBEB] text-[#B45309]">
      <Minus className="size-4" />
    </span>
  );
}

export default async function LandingPage() {
  const jar = await cookies();
  const lang = jar.get("insent_lang")?.value === "en" ? "en" : "ar";

  return (
    <ToastProvider>
      <LanguageProvider initial={lang}>
        <div className="flex min-h-screen flex-col bg-background">
          <LandingHeader />

          <main className="flex-1">
            {/* ===== Hero ===== */}
            <section className="relative overflow-hidden">
              <div
                className="pointer-events-none absolute inset-0 opacity-60"
                style={{
                  background:
                    "radial-gradient(600px 280px at 50% -60px, rgba(15,118,110,0.16), transparent), radial-gradient(500px 260px at 85% 20%, rgba(29,78,216,0.08), transparent)",
                }}
                aria-hidden="true"
              />
              <div className="relative mx-auto max-w-4xl px-4 py-16 text-center sm:py-24">
                <div className="mx-auto mb-6 inline-flex items-center gap-2 rounded-full border border-border bg-card px-4 py-1.5 text-xs font-semibold text-[#0F766E] shadow-card">
                  <Sparkles className="size-3.5" />
                  إصدار 2026 — مصري بامتياز
                </div>
                <h1 className="mx-auto max-w-3xl text-3xl font-bold leading-tight text-foreground sm:text-4xl lg:text-5xl lg:leading-[1.25]">
                  منصة CRM متخصصة لشركات التسويق والاستثمار العقاري — إصدار 2026
                </h1>
                <p className="mx-auto mt-5 max-w-2xl text-base leading-8 text-muted-foreground sm:text-lg">
                  كل ما يحتاجه فريق مبيعاتك في مكان واحد: توزيع الليدز تلقائياً، متابعة حتى التعاقد، حماية بيانات
                  مندوبيك، وتقارير جاهزة للقرار — بواجهة عربية أصيلة من أول بكسل.
                </p>
                <div className="mt-8 flex flex-col items-center gap-3">
                  <Link
                    href="/signup"
                    className="inline-flex h-14 w-full max-w-sm items-center justify-center rounded-2xl bg-brand px-8 text-base font-bold text-brand-foreground shadow-card transition hover:opacity-90 sm:w-auto"
                  >
                    ابدأ الفترة التجريبية
                  </Link>
                  <p className="text-sm font-medium text-muted-foreground">تجربة 14 يوماً — بدون بطاقة</p>
                </div>
              </div>
            </section>

            {/* ===== ما هو Insent CRM ===== */}
            <section id="features" className="bg-card/40 border-y border-border">
              <div className="mx-auto max-w-6xl px-4 py-16">
                <SectionTitle>ما هو Insent CRM؟</SectionTitle>
                <p className="mx-auto mt-4 max-w-3xl text-center text-sm leading-7 text-muted-foreground sm:text-base">
                  Insent CRM منصة برمجية كخدمة (SaaS) تأسست عام 2026 خصيصاً لشركات التسويق والاستثمار العقاري في
                  مصر والمنطقة العربية — نُصمم كل شاشة حول دورة حياة العميل العقاري: من ليد إعلانات فيسبوك حتى
                  تعاقد الوحدة، مع صلاحيات هرمية وعزل صارم لبيانات كل شركة.
                </p>
                <div className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 lg:gap-6">
                  {FEATURES.map((f) => {
                    const Icon = f.icon;
                    return (
                      <article key={f.title} className="rounded-2xl border border-border bg-card p-5 shadow-card sm:p-6">
                        <div className="flex size-11 items-center justify-center rounded-xl bg-[#E6F2F0] text-[#0F766E]">
                          <Icon className="size-5" />
                        </div>
                        <h3 className="mt-4 text-base font-bold text-foreground">{f.title}</h3>
                        <p className="mt-2 text-sm leading-6 text-muted-foreground">{f.desc}</p>
                      </article>
                    );
                  })}
                </div>
              </div>
            </section>

            {/* ===== المقارنة ===== */}
            <section id="comparison">
              <div className="mx-auto max-w-4xl px-4 py-16">
                <SectionTitle>لماذا Insent CRM بدل أنظمة CRM العامة؟</SectionTitle>
                <div className="mt-8 overflow-x-auto rounded-2xl border border-border bg-card shadow-card">
                  <table className="w-full min-w-[480px] text-sm">
                    <thead>
                      <tr className="border-b border-border bg-[#F4F7F6]">
                        <th scope="col" className="px-4 py-3 text-start font-bold text-foreground">
                          الميزة
                        </th>
                        <th scope="col" className="px-4 py-3 text-center font-bold text-[#0F766E]">
                          Insent CRM 2026
                        </th>
                        <th scope="col" className="px-4 py-3 text-center font-bold text-muted-foreground">
                          أنظمة CRM عامة
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {COMPARISON.map((row) => (
                        <tr key={row.label} className="border-b border-border/60 last:border-0">
                          <td className="px-4 py-3 text-start text-foreground">{row.label}</td>
                          <td className="px-4 py-3 text-center">
                            <Mark kind={row.insent} />
                          </td>
                          <td className="px-4 py-3 text-center">
                            <Mark kind={row.general} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <p className="mt-3 text-center text-xs text-muted-foreground">
                  ✓ متوفر بالكامل · جزئي = يحتاج تخصيصاً مكلفاً ووكلاء · ✗ غير متوفر
                </p>
              </div>
            </section>

            {/* ===== الأسعار ===== */}
            <section id="pricing" className="bg-card/40 border-y border-border">
              <div className="mx-auto max-w-4xl px-4 py-16">
                <SectionTitle>الأسعار — حاسبة خصومات حية</SectionTitle>
                <p className="mx-auto mt-4 max-w-2xl text-center text-sm leading-7 text-muted-foreground">
                  جرب الحاسبة بنفسك: اختر الباقة والمدة وعدد المستخدمين — تفصيل شفاف سطراً بسطر، وخصم المدة
                  لأول اشتراك فقط، والخصم الأعلى يُطبق دائماً بدل التجميع.
                </p>
                <div className="mt-8">
                  <PricingCalculator firstTimeDiscount firstTimeNote="خصم المدة (6 شهور 16%، سنة 20%) متاح لأول اشتراك فقط — بعده يُحسب خصم العدد إن استوفيت الحد." />
                </div>
              </div>
            </section>

            {/* ===== تواصل معنا ===== */}
            <section id="contact">
              <div className="mx-auto max-w-4xl px-4 py-16">
                <SectionTitle>تواصل معنا</SectionTitle>
                <p className="mx-auto mt-4 max-w-2xl text-center text-sm leading-7 text-muted-foreground">
                  اترك بريدك ورقم هاتفك وسيتواصل معك فريق Insent — نرسل لك عرضاً توضيحياً كاملاً خلال يوم عمل.
                </p>
                <div className="mt-8 rounded-2xl border border-border bg-card p-5 shadow-card sm:p-8">
                  <ContactForm />
                </div>
              </div>
            </section>
          </main>

          {/* ===== الفوتر ===== */}
          <footer className="mt-auto border-t border-border bg-card">
            <div className="mx-auto grid max-w-6xl grid-cols-1 gap-8 px-4 py-10 sm:grid-cols-3">
              <div>
                <div className="flex items-center gap-2">
                  <Logo className="h-6 w-auto" />
                  <span className="text-sm font-bold text-foreground">insent CRM</span>
                </div>
                <p className="mt-3 text-xs leading-6 text-muted-foreground">
                  منصة CRM عقارية عربية — إصدار 2026. جميع التكاملات الخارجية (Meta، TikTok، WhatsApp، InstaPay)
                  قيد انتظار مفاتيح الربط وفق قرار مالك النظام.
                </p>
              </div>
              <div>
                <h3 className="text-sm font-bold text-foreground">بيانات التواصل</h3>
                <ul className="mt-3 space-y-1.5 text-xs text-muted-foreground">
                  <li>البريد: {CONTACT_INFO.email}</li>
                  <li>الدومين: {CONTACT_INFO.domain}</li>
                  <li>الهاتف: {CONTACT_INFO.phone}</li>
                </ul>
              </div>
              <div>
                <h3 className="text-sm font-bold text-foreground">روابط سريعة</h3>
                <ul className="mt-3 space-y-1.5 text-xs">
                  <li>
                    <Link href="/login" className="text-[#0F766E] transition hover:opacity-80">
                      تسجيل الدخول
                    </Link>
                  </li>
                  <li>
                    <Link href="/signup" className="text-[#0F766E] transition hover:opacity-80">
                      إنشاء حساب شركة جديدة
                    </Link>
                  </li>
                  <li>
                    <Link href="/owner/login" className="text-[#0F766E] transition hover:opacity-80">
                      لوحة مالك النظام
                    </Link>
                  </li>
                </ul>
              </div>
            </div>
            <div className="border-t border-border py-4 text-center text-xs text-muted-foreground">
              © 2026 Insent — جميع الحقوق محفوظة
            </div>
          </footer>
        </div>
      </LanguageProvider>
    </ToastProvider>
  );
}
