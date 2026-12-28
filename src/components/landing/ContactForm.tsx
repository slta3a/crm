"use client";

import * as React from "react";
import { useToast } from "@/components/toast";
import { COMPANY_FIELDS, EMPLOYEE_RANGES } from "@/lib/constants";

/** نموذج التواصل — البريد والهاتف إلزاميان والباقي اختياري */
export function ContactForm() {
  const toast = useToast();
  const [loading, setLoading] = React.useState(false);
  const [form, setForm] = React.useState({
    name: "",
    email: "",
    phone: "",
    company: "",
    field: "",
    employees: "",
    message: "",
  });
  const [errors, setErrors] = React.useState<Record<string, string>>({});

  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(form.email)) errs.email = "البريد الإلكتروني مطلوب بشكل صحيح";
    if (form.phone.replace(/\D/g, "").length < 8) errs.phone = "رقم الهاتف مطلوب (8 أرقام على الأقل)";
    setErrors(errs);
    if (Object.keys(errs).length > 0) return;

    setLoading(true);
    const res = await fetch("/api/contact", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    const body = (await res.json().catch(() => null)) as { error?: string; message?: string } | null;
    setLoading(false);

    if (!res.ok) {
      toast.error(body?.error ?? "تعذر إرسال الرسالة — حاول مرة أخرى");
      return;
    }
    toast.success(body?.message ?? "تم استلام رسالتك — سيتواصل معك فريق Insent");
    setForm({ name: "", email: "", phone: "", company: "", field: "", employees: "", message: "" });
  };

  const fieldCls =
    "h-11 w-full rounded-xl border border-border bg-card px-4 text-sm text-foreground outline-none transition focus:border-[#0F766E] focus:ring-2 focus:ring-[#0F766E]/25";

  return (
    <form onSubmit={submit} className="grid grid-cols-1 gap-4 sm:grid-cols-2" noValidate>
      <div>
        <label className="mb-1.5 block text-xs font-semibold text-muted-foreground" htmlFor="c-name">
          الاسم (اختياري)
        </label>
        <input id="c-name" value={form.name} onChange={set("name")} className={fieldCls} autoComplete="name" />
      </div>
      <div>
        <label className="mb-1.5 block text-xs font-semibold text-muted-foreground" htmlFor="c-company">
          اسم الشركة (اختياري)
        </label>
        <input id="c-company" value={form.company} onChange={set("company")} className={fieldCls} />
      </div>
      <div>
        <label className="mb-1.5 block text-xs font-semibold text-foreground" htmlFor="c-email">
          البريد الإلكتروني (مطلوب)
        </label>
        <input id="c-email" type="email" dir="ltr" value={form.email} onChange={set("email")} className={fieldCls} autoComplete="email" />
        {errors.email && <p className="mt-1 text-xs text-[#B91C1C]">{errors.email}</p>}
      </div>
      <div>
        <label className="mb-1.5 block text-xs font-semibold text-foreground" htmlFor="c-phone">
          الهاتف (مطلوب)
        </label>
        <input id="c-phone" type="tel" dir="ltr" value={form.phone} onChange={set("phone")} className={fieldCls} autoComplete="tel" />
        {errors.phone && <p className="mt-1 text-xs text-[#B91C1C]">{errors.phone}</p>}
      </div>
      <div>
        <label className="mb-1.5 block text-xs font-semibold text-muted-foreground" htmlFor="c-field">
          مجال الشركة
        </label>
        <select id="c-field" value={form.field} onChange={set("field")} className={fieldCls}>
          <option value="">اختر المجال (اختياري)</option>
          {COMPANY_FIELDS.map((f) => (
            <option key={f} value={f}>
              {f}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label className="mb-1.5 block text-xs font-semibold text-muted-foreground" htmlFor="c-employees">
          عدد الموظفين
        </label>
        <select id="c-employees" value={form.employees} onChange={set("employees")} className={fieldCls}>
          <option value="">اختر النطاق (اختياري)</option>
          {EMPLOYEE_RANGES.map((r) => (
            <option key={r} value={r}>
              {r}
            </option>
          ))}
        </select>
      </div>
      <div className="sm:col-span-2">
        <label className="mb-1.5 block text-xs font-semibold text-muted-foreground" htmlFor="c-message">
          رسالة (اختياري)
        </label>
        <textarea id="c-message" value={form.message} onChange={set("message")} rows={4} className={`${fieldCls} h-auto py-3`} />
      </div>
      <div className="sm:col-span-2">
        <button
          type="submit"
          disabled={loading}
          className="inline-flex h-11 items-center justify-center rounded-xl bg-brand px-6 text-sm font-bold text-brand-foreground shadow-card transition hover:opacity-90 disabled:opacity-50"
        >
          {loading ? "جارٍ الإرسال..." : "إرسال الرسالة"}
        </button>
        <p className="mt-2 text-xs text-muted-foreground">
          بالضغط على إرسال تُخزَّن بياناتك ليتواصل معك فريق Insent — لا يُرسل أي بريد خارجي في هذه النسخة.
        </p>
      </div>
    </form>
  );
}
