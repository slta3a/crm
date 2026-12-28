"use client";

import * as React from "react";
import { Plus, UserRound, ShieldCheck, Lock } from "lucide-react";
import { apiJson, jsonInit } from "@/lib/client";
import { useToast } from "@/components/toast";
import { Modal, inputCls, Field } from "@/components/Modal";
import { LoadingBlock, EmptyBlock } from "@/components/Charts";
import { ROLE_LABELS } from "@/lib/constants";
import { num } from "@/lib/format";

interface Member {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  role: string;
  managerId: string | null;
  managerName: string | null;
  whatsappLink: string | null;
  isActive: boolean;
  leadsCount: number;
}

const PERMISSIONS: { label: string; owner: string; manager: string; sales: string }[] = [
  { label: "رؤية كل ليدز الشركة", owner: "نعم", manager: "فريقه فقط", sales: "ليدزه فقط" },
  { label: "إضافة/تعديل الليدز", owner: "نعم", manager: "نعم", sales: "نعم" },
  { label: "تصدير الليدز (CSV)", owner: "نعم", manager: "نعم", sales: "ممنوع (403)" },
  { label: "إخفاء أرقام الهواتف", owner: "الأرقام كاملة", manager: "الأرقام كاملة", sales: "مخفية (010****89)" },
  { label: "إدارة المستخدمين والصلاحيات", owner: "نعم", manager: "لا", sales: "لا" },
  { label: "إدارة الأهداف والاشتراك", owner: "نعم", manager: "لا", sales: "لا" },
  { label: "سجل التعديلات", owner: "كل السجلات", manager: "سجلات الفريق", sales: "سجلاته فقط" },
  { label: "إرسال طلب دفع InstaPay", owner: "نعم", manager: "لا", sales: "لا" },
];

/** 13) الفريق والصلاحيات — شجرة تنظيمية + إضافة مستخدم + مصفوفة صلاحيات */
export default function TeamPage() {
  const toast = useToast();
  const [members, setMembers] = React.useState<Member[] | null>(null);
  const [managers, setManagers] = React.useState<{ id: string; name: string; role: string }[]>([]);
  const [canManage, setCanManage] = React.useState(false);
  const [open, setOpen] = React.useState(false);
  const [form, setForm] = React.useState({ name: "", email: "", password: "", phone: "", role: "SALES", managerId: "", whatsappLink: "" });
  const [err, setErr] = React.useState("");

  const load = React.useCallback(async () => {
    const r = await apiJson<{ users: Member[]; canManage: boolean; managers: { id: string; name: string; role: string }[] }>("/api/team");
    if (r.error) {
      toast.error(r.error);
      setMembers([]);
      return;
    }
    setMembers(r.data!.users);
    setCanManage(r.data!.canManage);
    setManagers(r.data!.managers);
  }, [toast]);

  React.useEffect(() => {
    load();
  }, [load]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs: string[] = [];
    if (form.name.trim().length < 2) errs.push("الاسم مطلوب");
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(form.email)) errs.push("بريد غير صحيح");
    if (form.password.length < 8) errs.push("كلمة المرور 8 أحرف على الأقل");
    setErr(errs.join(" · "));
    if (errs.length) return;

    const r = await apiJson("/api/team", {
      method: "POST",
      body: JSON.stringify({
        name: form.name,
        email: form.email,
        password: form.password,
        phone: form.phone || undefined,
        role: form.role,
        managerId: form.managerId || null,
        whatsappLink: form.whatsappLink || null,
      }),
    });
    if (r.error) {
      toast.error(r.error);
      return;
    }
    toast.success(`تم إضافة ${form.name} — ${ROLE_LABELS[form.role as "MANAGER" | "SALES"].ar}`);
    setOpen(false);
    setForm({ name: "", email: "", password: "", phone: "", role: "SALES", managerId: "", whatsappLink: "" });
    await load();
  };

  const toggleActive = async (m: Member) => {
    const r = await apiJson(`/api/team/${m.id}`, jsonInit("PATCH", { isActive: !m.isActive }));
    if (r.error) {
      toast.error(r.error);
      return;
    }
    toast.success(!m.isActive ? `تم تفعيل ${m.name}` : `تم إيقاف ${m.name}`);
    await load();
  };

  if (!members) return <LoadingBlock />;

  const owners = members.filter((m) => m.role === "SUPER_ADMIN");
  const mgrs = members.filter((m) => m.role === "MANAGER");
  const sales = members.filter((m) => m.role === "SALES");

  const MemberCard = ({ m }: { m: Member }) => (
    <div className={`flex items-center gap-3 rounded-xl border p-3 ${m.isActive ? "border-border bg-card" : "border-border bg-[#F1F5F9] opacity-70"}`}>
      <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-[#0F766E] text-sm font-bold text-white">
        {m.name.slice(0, 1)}
      </div>
      <div className="min-w-0 flex-1">
        <div className="truncate text-sm font-semibold text-foreground">{m.name}</div>
        <div dir="ltr" className="truncate text-xs text-muted-foreground">{m.email}</div>
        <div className="mt-0.5 text-[11px] text-muted-foreground">
          {ROLE_LABELS[m.role as keyof typeof ROLE_LABELS]?.ar} · {num(m.leadsCount)} ليد
          {m.managerName ? ` · يتبع ${m.managerName}` : ""}
        </div>
      </div>
      {canManage && m.role !== "SUPER_ADMIN" && (
        <button
          type="button"
          onClick={() => toggleActive(m)}
          className={`shrink-0 rounded-lg px-2.5 py-1.5 text-xs font-bold transition ${
            m.isActive ? "bg-[#FEF2F2] text-[#B91C1C] hover:bg-[#FEE2E2]" : "bg-[#ECFDF5] text-[#047857] hover:bg-[#D1FAE5]"
          }`}
        >
          {m.isActive ? "إيقاف" : "تفعيل"}
        </button>
      )}
    </div>
  );

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <p className="text-xs text-muted-foreground">الهيكل التنظيمي: المالك ← مديرو المبيعات ← مندوبو البيع</p>
        {canManage ? (
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-brand px-4 text-xs font-bold text-brand-foreground transition hover:opacity-90"
          >
            <Plus className="size-4" /> إضافة مستخدم
          </button>
        ) : (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F1F5F9] px-3 py-1.5 text-xs font-semibold text-muted-foreground">
            <Lock className="size-3.5" /> إدارة الفريق متاحة لمالك الحساب
          </span>
        )}
      </div>

      {/* الشجرة */}
      <div className="space-y-4">
        {owners.length === 0 && mgrs.length === 0 && sales.length === 0 ? (
          <EmptyBlock label="لا مستخدمين بعد" />
        ) : (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            <section className="rounded-2xl border border-border bg-card p-4 shadow-card">
              <h2 className="mb-3 flex items-center gap-2 text-sm font-bold text-foreground">
                <ShieldCheck className="size-4 text-[#0F766E]" /> المالك
              </h2>
              <div className="space-y-2">{owners.map((m) => <MemberCard key={m.id} m={m} />)}</div>
            </section>
            <section className="rounded-2xl border border-border bg-card p-4 shadow-card">
              <h2 className="mb-3 flex items-center gap-2 text-sm font-bold text-foreground">
                <UserRound className="size-4 text-[#1D4ED8]" /> مديرو المبيعات
              </h2>
              {mgrs.length === 0 ? <EmptyBlock label="لا مديرين" /> : <div className="space-y-2">{mgrs.map((m) => <MemberCard key={m.id} m={m} />)}</div>}
            </section>
            <section className="rounded-2xl border border-border bg-card p-4 shadow-card">
              <h2 className="mb-3 flex items-center gap-2 text-sm font-bold text-foreground">
                <UserRound className="size-4 text-[#B45309]" /> مندوبو البيع
              </h2>
              {sales.length === 0 ? <EmptyBlock label="لا مندوبين" /> : <div className="max-h-[52vh] space-y-2 overflow-y-auto scroll-thin">{sales.map((m) => <MemberCard key={m.id} m={m} />)}</div>}
            </section>
          </div>
        )}
      </div>

      {/* مصفوفة الصلاحيات */}
      <section className="overflow-x-auto rounded-2xl border border-border bg-card shadow-card scroll-thin">
        <h2 className="border-b border-border p-4 text-sm font-bold text-foreground">مصفوفة الصلاحيات حسب الدور</h2>
        <table className="w-full min-w-[640px] text-sm">
          <thead>
            <tr className="border-b border-border bg-[#F4F7F6] text-xs">
              <th scope="col" className="px-4 py-3 text-start font-bold text-foreground">الصلاحية</th>
              <th scope="col" className="px-4 py-3 text-center font-bold text-[#0F766E]">مالك الحساب</th>
              <th scope="col" className="px-4 py-3 text-center font-bold text-foreground">مدير المبيعات</th>
              <th scope="col" className="px-4 py-3 text-center font-bold text-muted-foreground">مندوب البيع</th>
            </tr>
          </thead>
          <tbody>
            {PERMISSIONS.map((p) => (
              <tr key={p.label} className="border-b border-border/60 last:border-0">
                <td className="px-4 py-3 text-start text-foreground">{p.label}</td>
                <td className="px-4 py-3 text-center text-xs font-semibold text-[#047857]">{p.owner}</td>
                <td className="px-4 py-3 text-center text-xs font-semibold text-foreground">{p.manager}</td>
                <td className="px-4 py-3 text-center text-xs font-semibold text-muted-foreground">{p.sales}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {/* نافذة إضافة مستخدم */}
      <Modal open={open} onClose={() => setOpen(false)} title="إضافة مستخدم جديد">
        <form onSubmit={submit} className="space-y-4">
          {err && <p className="rounded-xl bg-[#FEF2F2] px-4 py-2.5 text-sm text-[#B91C1C]">{err}</p>}
          <div className="grid grid-cols-2 gap-3">
            <Field label="الاسم">
              <input className={inputCls} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </Field>
            <Field label="البريد الإلكتروني">
              <input dir="ltr" type="email" className={inputCls} value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="الهاتف (اختياري)">
              <input dir="ltr" className={inputCls} value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
            </Field>
            <Field label="كلمة المرور (مبدئية)">
              <input dir="ltr" type="password" className={inputCls} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="الدور">
              <select className={inputCls} value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
                <option value="SALES">مندوب مبيعات</option>
                <option value="MANAGER">مدير مبيعات</option>
              </select>
            </Field>
            <Field label="المدير المسؤول">
              <select className={inputCls} value={form.managerId} onChange={(e) => setForm({ ...form, managerId: e.target.value })}>
                <option value="">— بدون —</option>
                {managers.map((m) => (
                  <option key={m.id} value={m.id}>{m.name} {m.role === "SUPER_ADMIN" ? "(المالك)" : ""}</option>
                ))}
              </select>
            </Field>
          </div>
          <Field label="رابط واتساب المندوب (اختياري — للتواصل من الشاشات)">
            <input dir="ltr" className={inputCls} placeholder="https://wa.me/2010..." value={form.whatsappLink} onChange={(e) => setForm({ ...form, whatsappLink: e.target.value })} />
          </Field>
          <button type="submit" className="inline-flex h-11 w-full items-center justify-center rounded-xl bg-brand text-sm font-bold text-brand-foreground transition hover:opacity-90">
            إضافة المستخدم
          </button>
        </form>
      </Modal>
    </div>
  );
}
