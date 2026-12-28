"use client";

import * as React from "react";
import { Plus, Trash2, Lock } from "lucide-react";
import { apiJson, jsonInit } from "@/lib/client";
import { useToast } from "@/components/toast";
import { Modal, inputCls, Field } from "@/components/Modal";
import { LoadingBlock, EmptyBlock, ProgressBar } from "@/components/Charts";
import { num } from "@/lib/format";

interface Goal {
  id: string;
  userId: string | null;
  scope: string;
  type: string;
  typeLabel: string;
  typeUnit: string;
  target: number;
  periodStart: string;
  periodEnd: string;
  ownerName: string;
  progress: number;
  progressPct: number;
}

/** 10) الأهداف — أهداف فردية وفريق مع أشرطة تقدم محسوبة من البيانات الحية */
export default function GoalsPage() {
  const toast = useToast();
  const [goals, setGoals] = React.useState<Goal[] | null>(null);
  const [users, setUsers] = React.useState<{ id: string; name: string }[]>([]);
  const [canManage, setCanManage] = React.useState(false);
  const [open, setOpen] = React.useState(false);
  const [form, setForm] = React.useState({ userId: "", type: "calls", target: "100", periodStart: "", periodEnd: "" });

  const load = React.useCallback(async () => {
    const r = await apiJson<{ goals: Goal[]; users: { id: string; name: string }[]; canManage: boolean }>("/api/goals");
    if (r.error) {
      toast.error(r.error);
      setGoals([]);
      return;
    }
    setGoals(r.data!.goals);
    setUsers(r.data!.users);
    setCanManage(r.data!.canManage);
  }, [toast]);

  React.useEffect(() => {
    load();
    const now = new Date();
    const start = new Date(now.getFullYear(), now.getMonth(), 1);
    const end = new Date(now.getFullYear(), now.getMonth() + 1, 0);
    setForm((f) => ({
      ...f,
      periodStart: `${start.getFullYear()}-${String(start.getMonth() + 1).padStart(2, "0")}-${String(start.getDate()).padStart(2, "0")}`,
      periodEnd: `${end.getFullYear()}-${String(end.getMonth() + 1).padStart(2, "0")}-${String(end.getDate()).padStart(2, "0")}`,
    }));
  }, [load]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const target = parseInt(form.target, 10);
    if (!target || target < 1) {
      toast.error("الهدف رقم أكبر من صفر");
      return;
    }
    if (!form.periodStart || !form.periodEnd) {
      toast.error("فترة الهدف مطلوبة");
      return;
    }
    const r = await apiJson("/api/goals", {
      method: "POST",
      body: JSON.stringify({
        userId: form.userId || null,
        type: form.type,
        target,
        periodStart: new Date(form.periodStart).toISOString(),
        periodEnd: new Date(form.periodEnd).toISOString(),
      }),
    });
    if (r.error) {
      toast.error(r.error);
      return;
    }
    toast.success("تمت إضافة الهدف");
    setOpen(false);
    await load();
  };

  const remove = async (g: Goal) => {
    const r = await apiJson(`/api/goals/${g.id}`, { method: "DELETE" });
    if (r.error) {
      toast.error(r.error);
      return;
    }
    toast.success("تم حذف الهدف");
    await load();
  };

  if (!goals) return <LoadingBlock />;

  const team = goals.filter((g) => g.scope === "team");
  const individual = goals.filter((g) => g.scope !== "team");

  const GoalCard = ({ g }: { g: Goal }) => (
    <article className="rounded-2xl border border-border bg-card p-4 shadow-card">
      <div className="mb-3 flex items-start justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold text-foreground">{g.ownerName}</h3>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {g.typeLabel} — من {new Intl.DateTimeFormat("ar-EG-u-nu-latn", { day: "numeric", month: "short" }).format(new Date(g.periodStart))} إلى{" "}
            {new Intl.DateTimeFormat("ar-EG-u-nu-latn", { day: "numeric", month: "short" }).format(new Date(g.periodEnd))}
          </p>
        </div>
        {canManage && (
          <button
            type="button"
            onClick={() => remove(g)}
            aria-label="حذف الهدف"
            className="rounded-lg p-1.5 text-muted-foreground transition hover:bg-[#FEF2F2] hover:text-[#B91C1C]"
          >
            <Trash2 className="size-4" />
          </button>
        )}
      </div>
      <ProgressBar value={g.progress} max={g.target} label={`الإنجاز (${num(g.progressPct)}%)`} color={g.progressPct >= 100 ? "#047857" : g.progressPct >= 60 ? "#0F766E" : "#B45309"} />
      <div className="mt-2 text-xs font-semibold tabular-nums text-muted-foreground">
        {num(g.progress)} / {num(g.target)} {g.typeUnit} — {g.progressPct >= 100 ? "تم تحقيق الهدف" : `${num(g.progressPct)}%`}
      </div>
    </article>
  );

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <p className="text-xs text-muted-foreground">
          تُحسب أشرطة التقدم مباشرة من بيانات النظام (المكالمات من التفاعلات، المعاينات من التقويم، المبيعات من التعاقدات)
        </p>
        {canManage ? (
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-brand px-4 text-xs font-bold text-brand-foreground transition hover:opacity-90"
          >
            <Plus className="size-4" /> هدف جديد
          </button>
        ) : (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F1F5F9] px-3 py-1.5 text-xs font-semibold text-muted-foreground">
            <Lock className="size-3.5" /> الإدارة متاحة لمالك الحساب
          </span>
        )}
      </div>

      <section>
        <h2 className="mb-3 text-sm font-bold text-foreground">أهداف الفريق</h2>
        {team.length === 0 ? (
          <EmptyBlock label="لا أهداف فريق بعد" />
        ) : (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {team.map((g) => (
              <GoalCard key={g.id} g={g} />
            ))}
          </div>
        )}
      </section>

      <section>
        <h2 className="mb-3 text-sm font-bold text-foreground">الأهداف الفردية</h2>
        {individual.length === 0 ? (
          <EmptyBlock label="لا أهداف فردية بعد" />
        ) : (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {individual.map((g) => (
              <GoalCard key={g.id} g={g} />
            ))}
          </div>
        )}
      </section>

      <Modal open={open} onClose={() => setOpen(false)} title="هدف جديد">
        <form onSubmit={submit} className="space-y-4">
          <Field label="الجهة">
            <select className={inputCls} value={form.userId} onChange={(e) => setForm({ ...form, userId: e.target.value })}>
              <option value="">الفريق كامل (هدف جماعي)</option>
              {users.map((u) => (
                <option key={u.id} value={u.id}>{u.name}</option>
              ))}
            </select>
          </Field>
          <Field label="النوع">
            <select className={inputCls} value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
              <option value="calls">مكالمات</option>
              <option value="viewings">معاينات</option>
              <option value="sales">مبيعات (تعاقد)</option>
            </select>
          </Field>
          <Field label="الهدف (رقم)">
            <input type="number" dir="ltr" min={1} className={inputCls} value={form.target} onChange={(e) => setForm({ ...form, target: e.target.value })} />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="من تاريخ">
              <input type="date" dir="ltr" className={inputCls} value={form.periodStart} onChange={(e) => setForm({ ...form, periodStart: e.target.value })} />
            </Field>
            <Field label="إلى تاريخ">
              <input type="date" dir="ltr" className={inputCls} value={form.periodEnd} onChange={(e) => setForm({ ...form, periodEnd: e.target.value })} />
            </Field>
          </div>
          <button type="submit" className="inline-flex h-11 w-full items-center justify-center rounded-xl bg-brand text-sm font-bold text-brand-foreground transition hover:opacity-90">
            حفظ الهدف
          </button>
        </form>
      </Modal>
    </div>
  );
}
