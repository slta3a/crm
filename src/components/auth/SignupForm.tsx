"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Building2 } from "lucide-react";
import { Logo } from "@/components/Logo";
import { LanguageToggle } from "@/components/lang";
import { useToast } from "@/components/toast";

interface FieldErrors {
  companyName?: string;
  name?: string;
  email?: string;
  phone?: string;
  password?: string;
}

export function SignupForm() {
  const router = useRouter();
  const toast = useToast();
  const [form, setForm] = React.useState({ companyName: "", name: "", email: "", phone: "", password: "" });
  const [errors, setErrors] = React.useState<FieldErrors>({});
  const [loading, setLoading] = React.useState(false);
  const [serverError, setServerError] = React.useState("");

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  // تحقق مطابق لـ zod على الخادم — برسائل عربية
  const validate = (): boolean => {
    const errs: FieldErrors = {};
    if (form.companyName.trim().length < 2) errs.companyName = "اسم الشركة مطلوب (حرفان على الأقل)";
    if (form.name.trim().length < 2) errs.name = "الاسم مطلوب";
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(form.email)) errs.email = "بريد إلكتروني غير صحيح";
    if (form.phone.replace(/\D/g, "").length < 8) errs.phone = "رقم الهاتف غير صحيح";
    if (form.password.length < 8) errs.password = "كلمة المرور 8 أحرف على الأقل";
    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setServerError("");
    if (!validate()) return;
    setLoading(true);
    const res = await fetch("/api/auth/signup", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    const body = (await res.json().catch(() => null)) as { error?: string } | null;
    setLoading(false);

    if (!res.ok) {
      setServerError(body?.error ?? "تعذر إنشاء الحساب — حاول مرة أخرى");
      toast.error(body?.error ?? "تعذر إنشاء الحساب");
      return;
    }
    toast.success("تم إنشاء حسابك — أهلاً بك في تجربة Insent لمدة 14 يوماً");
    router.replace("/dashboard");
    router.refresh();
  };

  const inputCls = (hasError?: string) =>
    `h-12 w-full rounded-xl border bg-card px-4 text-sm text-foreground outline-none transition ${
      hasError ? "border-[#B91C1C]" : "border-border focus:border-[#0F766E] focus:ring-2 focus:ring-[#0F766E]/25"
    }`;

  const fields: {
    key: keyof typeof form;
    label: string;
    type: string;
    dir?: "ltr";
    autoComplete?: string;
    error?: string;
  }[] = [
    { key: "companyName", label: "اسم الشركة", type: "text", error: errors.companyName },
    { key: "name", label: "الاسم", type: "text", autoComplete: "name", error: errors.name },
    { key: "email", label: "البريد الإلكتروني", type: "email", dir: "ltr", autoComplete: "email", error: errors.email },
    { key: "phone", label: "الهاتف", type: "tel", dir: "ltr", autoComplete: "tel", error: errors.phone },
    {
      key: "password",
      label: "كلمة المرور (8 أحرف على الأقل)",
      type: "password",
      dir: "ltr",
      autoComplete: "new-password",
      error: errors.password,
    },
  ];

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <div className="flex items-center justify-between px-4 py-4">
        <Link href="/" className="flex items-center gap-2" aria-label="العودة للصفحة الرئيسية">
          <Logo className="h-6 w-auto" />
        </Link>
        <LanguageToggle />
      </div>

      <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 pb-16">
        <div className="rounded-2xl border border-border bg-card p-6 shadow-card sm:p-8">
          <div className="mb-6 text-center">
            <div className="mx-auto mb-4 flex size-12 items-center justify-center rounded-2xl bg-[#E6F2F0] text-[#0F766E]">
              <Building2 className="size-5" />
            </div>
            <h1 className="text-xl font-bold text-foreground">إنشاء حساب شركة</h1>
            <p className="mt-1 text-sm text-muted-foreground">تجربة 14 يوماً كاملة — بدون بطاقة</p>
          </div>

          <form onSubmit={submit} className="space-y-4" noValidate>
            {fields.map((f) => (
              <div key={f.key}>
                <label htmlFor={`su-${f.key}`} className="mb-1.5 block text-xs font-semibold text-foreground">
                  {f.label}
                </label>
                <input
                  id={`su-${f.key}`}
                  type={f.type}
                  dir={f.dir}
                  autoComplete={f.autoComplete}
                  className={inputCls(f.error)}
                  value={form[f.key]}
                  onChange={set(f.key)}
                  required
                />
                {f.error && <p className="mt-1 text-xs text-[#B91C1C]">{f.error}</p>}
              </div>
            ))}

            {serverError && (
              <p role="alert" className="rounded-xl bg-[#FEF2F2] px-4 py-2.5 text-sm text-[#B91C1C]">
                {serverError}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="inline-flex h-12 w-full items-center justify-center rounded-xl bg-brand text-sm font-bold text-brand-foreground shadow-card transition hover:opacity-90 disabled:opacity-50"
            >
              {loading ? "جارٍ إنشاء الحساب..." : "ابدأ الفترة التجريبية"}
            </button>
          </form>

          <div className="mt-4 flex items-center justify-between text-xs">
            <span className="text-muted-foreground">لديك حساب بالفعل؟</span>
            <Link href="/login" className="font-semibold text-[#0F766E] transition hover:opacity-80">
              تسجيل الدخول
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
