"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { KeyRound, ShieldCheck } from "lucide-react";
import { Logo } from "@/components/Logo";
import { useToast } from "@/components/toast";

/** دخول منفصل لمالك النظام — بيانات الدخول من متغيرات البيئة (موثقة في .env.example) */
export function OwnerLoginForm() {
  const router = useRouter();
  const toast = useToast();
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState("");

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    const res = await fetch("/api/owner/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });
    const body = (await res.json().catch(() => null)) as { error?: string } | null;
    setLoading(false);
    if (!res.ok) {
      setError(body?.error ?? "بيانات مالك النظام غير صحيحة");
      toast.error(body?.error ?? "بيانات مالك النظام غير صحيحة");
      return;
    }
    toast.success("مرحباً بمالك النظام — Insent");
    router.replace("/owner");
    router.refresh();
  };

  const inputCls =
    "h-12 w-full rounded-xl border border-border bg-card px-4 text-sm text-foreground outline-none transition focus:border-[#0F766E] focus:ring-2 focus:ring-[#0F766E]/25";

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#0F172A] px-4 py-10">
      <div className="w-full max-w-md rounded-2xl border border-white/10 bg-card p-6 shadow-card sm:p-8">
        <div className="mb-6 text-center">
          <div className="mx-auto mb-4 flex size-12 items-center justify-center rounded-2xl bg-[#E6F2F0] text-[#0F766E]">
            <ShieldCheck className="size-5" />
          </div>
          <h1 className="text-xl font-bold text-foreground">Insent — لوحة مالك النظام</h1>
          <p className="mt-1 text-sm text-muted-foreground">منطقة منفصلة تماماً عن حسابات الشركات المشتركة</p>
        </div>

        <form onSubmit={submit} className="space-y-4" noValidate>
          <div>
            <label htmlFor="owner-email" className="mb-1.5 block text-xs font-semibold text-foreground">
              بريد مالك النظام
            </label>
            <input
              id="owner-email"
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
            <label htmlFor="owner-password" className="mb-1.5 block text-xs font-semibold text-foreground">
              كلمة المرور
            </label>
            <input
              id="owner-password"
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
            className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-brand text-sm font-bold text-brand-foreground transition hover:opacity-90 disabled:opacity-50"
          >
            <KeyRound className="size-4" />
            {loading ? "جارٍ التحقق..." : "دخول لوحة المالك"}
          </button>
        </form>

        <div className="mt-6 rounded-xl bg-[#F4F7F6] p-3 text-center text-xs leading-6 text-muted-foreground">
          بيانات الدخول تُضبط من متغيرات البيئة OWNER_EMAIL / OWNER_PASSWORD — القيم الافتراضية للتجربة:
          <span dir="ltr"> owner@insent.local / Owner@2026</span>
        </div>

        <div className="mt-4 text-center">
          <Link href="/" className="text-xs font-semibold text-[#0F766E] transition hover:opacity-80">
            العودة للصفحة الرئيسية
          </Link>
        </div>
      </div>
    </div>
  );
}
