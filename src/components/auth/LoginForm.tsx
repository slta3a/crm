"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { LogIn, Info } from "lucide-react";
import { Logo } from "@/components/Logo";
import { LanguageToggle } from "@/components/lang";
import { useToast } from "@/components/toast";

export function LoginForm() {
  const router = useRouter();
  const toast = useToast();
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState("");

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
      setError("الرجاء إدخال بريد إلكتروني صحيح");
      return;
    }
    if (password.length < 6) {
      setError("كلمة المرور قصيرة جداً");
      return;
    }
    setLoading(true);
    const res = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });
    const body = (await res.json().catch(() => null)) as { error?: string } | null;
    setLoading(false);

    if (!res.ok) {
      setError(body?.error ?? "بيانات الدخول غير صحيحة");
      toast.error(body?.error ?? "بيانات الدخول غير صحيحة");
      return;
    }
    toast.success("تم تسجيل الدخول بنجاح — مرحباً بك");
    router.replace("/dashboard");
    router.refresh();
  };

  const inputCls =
    "h-12 w-full rounded-xl border border-border bg-card px-4 text-sm text-foreground outline-none transition focus:border-[#0F766E] focus:ring-2 focus:ring-[#0F766E]/25";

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
              <LogIn className="size-5" />
            </div>
            <h1 className="text-xl font-bold text-foreground">تسجيل الدخول إلى حسابك</h1>
            <p className="mt-1 text-sm text-muted-foreground">insent CRM — إصدار 2026</p>
          </div>

          <form onSubmit={submit} className="space-y-4" noValidate>
            <div>
              <label htmlFor="login-email" className="mb-1.5 block text-xs font-semibold text-foreground">
                البريد الإلكتروني
              </label>
              <input
                id="login-email"
                type="email"
                dir="ltr"
                className={inputCls}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
                required
              />
            </div>
            <div>
              <label htmlFor="login-password" className="mb-1.5 block text-xs font-semibold text-foreground">
                كلمة المرور
              </label>
              <input
                id="login-password"
                type="password"
                dir="ltr"
                className={inputCls}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
                required
              />
            </div>
            {error && (
              <p role="alert" className="rounded-xl bg-[#FEF2F2] px-4 py-2.5 text-sm text-[#B91C1C]">
                {error}
              </p>
            )}
            <button
              type="submit"
              disabled={loading}
              className="inline-flex h-12 w-full items-center justify-center rounded-xl bg-brand text-sm font-bold text-brand-foreground shadow-card transition hover:opacity-90 disabled:opacity-50"
            >
              {loading ? "جارٍ التحقق..." : "تسجيل الدخول"}
            </button>
          </form>

          <div className="mt-4 flex items-center justify-between text-xs">
            <span className="text-muted-foreground">ليس لديك حساب؟</span>
            <Link href="/signup" className="font-semibold text-[#0F766E] transition hover:opacity-80">
              إنشاء حساب شركة جديدة
            </Link>
          </div>

          <div className="mt-6 rounded-xl bg-[#EFF6FF] p-4 text-xs leading-6 text-[#1D4ED8]">
            <div className="mb-1 flex items-center gap-1.5 font-bold">
              <Info className="size-3.5" />
              حسابات تجريبية
            </div>
            <p dir="ltr" className="text-start">
              admin@demo.insent / manager@demo.insent / sales@demo.insent — كلمة المرور Demo@2026
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}
