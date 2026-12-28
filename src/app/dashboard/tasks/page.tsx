"use client";

import * as React from "react";
import { Plus, CheckCircle2, Circle, Trash2, AlarmClock, CalendarClock, UserX } from "lucide-react";
import { apiJson, jsonInit } from "@/lib/client";
import { useToast } from "@/components/toast";
import { Modal, inputCls, Field } from "@/components/Modal";
import { LoadingBlock, EmptyBlock, StatusBadge } from "@/components/Charts";
import { fmtDateTime } from "@/lib/format";

interface Task {
  id: string;
  title: string;
  leadId: string | null;
  assigneeId: string | null;
  dueAt: string;
  done: boolean;
}
interface Untouched {
  id: string;
  name: string;
  phone: string;
  source: string;
  createdAt: string;
}
interface Data {
  overdue: Task[];
  today: Task[];
  upcoming: Task[];
  done: { id: string; title: string; dueAt: string }[];
  untouched: Untouched[];
  leads: { id: string; name: string }[];
}

/** 5) المهام — المتأخر / اليوم / جديد غير متواصل معه + CRUD كامل */
export default function TasksPage() {
  const toast = useToast();
  const [data, setData] = React.useState<Data | null>(null);
  const [open, setOpen] = React.useState(false);
  const [form, setForm] = React.useState({ title: "", leadId: "", dueAt: "" });
  const [err, setErr] = React.useState("");

  const load = React.useCallback(async () => {
    const r = await apiJson<Data>("/api/tasks");
    if (r.error) {
      toast.error(r.error);
      setData({ overdue: [], today: [], upcoming: [], done: [], untouched: [], leads: [] });
      return;
    }
    setData(r.data!);
  }, [toast]);

  React.useEffect(() => {
    load();
  }, [load]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (form.title.trim().length < 2) {
      setErr("عنوان المهمة مطلوب");
      return;
    }
    if (!form.dueAt) {
      setErr("الموعد (التاريخ والوقت) مطلوب");
      return;
    }
    setErr("");
    const r = await apiJson("/api/tasks", {
      method: "POST",
      body: JSON.stringify({ title: form.title, leadId: form.leadId || null, dueAt: new Date(form.dueAt).toISOString() }),
    });
    if (r.error) {
      toast.error(r.error);
      return;
    }
    toast.success("تمت إضافة المهمة");
    setOpen(false);
    setForm({ title: "", leadId: "", dueAt: "" });
    await load();
  };

  const toggle = async (t: Task) => {
    const r = await apiJson(`/api/tasks/${t.id}`, jsonInit("PATCH", { done: !t.done }));
    if (r.error) {
      toast.error(r.error);
      return;
    }
    toast.success(!t.done ? "تم إتمام المهمة" : "أُعيد فتح المهمة");
    await load();
  };

  const remove = async (t: Task) => {
    const r = await apiJson(`/api/tasks/${t.id}`, { method: "DELETE" });
    if (r.error) {
      toast.error(r.error);
      return;
    }
    toast.success("تم حذف المهمة");
    await load();
  };

  if (!data) return <LoadingBlock />;

  const Section = ({
    icon,
    title,
    tasks,
    tone,
  }: {
    icon: React.ReactNode;
    title: string;
    tasks: Task[];
    tone: string;
  }) => (
    <section className="rounded-2xl border border-border bg-card p-4 shadow-card">
      <h2 className="mb-3 flex items-center gap-2 text-sm font-bold text-foreground">
        <span className={`flex size-7 items-center justify-center rounded-lg ${tone}`}>{icon}</span>
        {title}
        <span className="ms-auto rounded-full bg-[#F1F5F9] px-2 py-0.5 text-xs font-bold tabular-nums text-muted-foreground">{tasks.length}</span>
      </h2>
      {tasks.length === 0 ? (
        <EmptyBlock label="لا توجد مهام هنا" />
      ) : (
        <ul className="space-y-2">
          {tasks.map((t) => (
            <li key={t.id} className="flex items-center gap-3 rounded-xl border border-border/70 p-3">
              <button type="button" onClick={() => toggle(t)} aria-label={t.done ? "إلغاء الإتمام" : "إتمام المهمة"} className="shrink-0 text-muted-foreground transition hover:text-[#047857]">
                {t.done ? <CheckCircle2 className="size-5 text-[#047857]" /> : <Circle className="size-5" />}
              </button>
              <div className="min-w-0 flex-1">
                <div className={`truncate text-sm font-semibold ${t.done ? "text-muted-foreground line-through" : "text-foreground"}`}>{t.title}</div>
                <div className="text-xs text-muted-foreground">{fmtDateTime(t.dueAt)}</div>
              </div>
              <button type="button" onClick={() => remove(t)} aria-label="حذف المهمة" className="shrink-0 rounded-lg p-1.5 text-muted-foreground transition hover:bg-[#FEF2F2] hover:text-[#B91C1C]">
                <Trash2 className="size-4" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <p className="text-xs text-muted-foreground">إدارة مهام الفريق ومتابعة المتأخر منها يوماً بيوم</p>
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-brand px-4 text-xs font-bold text-brand-foreground transition hover:opacity-90"
        >
          <Plus className="size-4" /> مهمة جديدة
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Section icon={<AlarmClock className="size-4" />} title="المتأخر" tasks={data.overdue} tone="bg-[#FEF2F2] text-[#B91C1C]" />
        <Section icon={<CalendarClock className="size-4" />} title="اليوم" tasks={data.today} tone="bg-[#EFF6FF] text-[#1D4ED8]" />

        <Section title="القادم" tasks={data.upcoming} tone="bg-[#F1F5F9] text-muted-foreground" icon={<CalendarClock className="size-4" />} />

        <section className="rounded-2xl border border-border bg-card p-4 shadow-card">
          <h2 className="mb-3 flex items-center gap-2 text-sm font-bold text-foreground">
            <span className="flex size-7 items-center justify-center rounded-lg bg-[#FFFBEB] text-[#B45309]">
              <UserX className="size-4" />
            </span>
            جديد غير متواصل معه (أقدم من 48 ساعة)
            <span className="ms-auto rounded-full bg-[#F1F5F9] px-2 py-0.5 text-xs font-bold tabular-nums text-muted-foreground">
              {data.untouched.length}
            </span>
          </h2>
          {data.untouched.length === 0 ? (
            <EmptyBlock label="لا توجد ليدز متأخرة التواصل — عمل رائع" />
          ) : (
            <ul className="max-h-72 space-y-2 overflow-y-auto scroll-thin">
              {data.untouched.map((l) => (
                <li key={l.id} className="flex items-center justify-between gap-2 rounded-xl border border-border/70 p-3">
                  <div className="min-w-0">
                    <div className="truncate text-sm font-semibold text-foreground">{l.name}</div>
                    <div className="text-xs text-muted-foreground">منذ {fmtDateTime(l.createdAt)}</div>
                  </div>
                  <StatusBadge status={l.source} />
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <Modal open={open} onClose={() => setOpen(false)} title="مهمة جديدة">
        <form onSubmit={submit} className="space-y-4">
          <Field label="عنوان المهمة" error={err}>
            <input className={inputCls} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="مثال: الاتصال بعميل برج النيل" />
          </Field>
          <Field label="ربط بعميل محتمل (اختياري)">
            <select className={inputCls} value={form.leadId} onChange={(e) => setForm({ ...form, leadId: e.target.value })}>
              <option value="">بدون ربط</option>
              {data.leads.map((l) => (
                <option key={l.id} value={l.id}>{l.name}</option>
              ))}
            </select>
          </Field>
          <Field label="الموعد (تاريخ ووقت)">
            <input type="datetime-local" dir="ltr" className={inputCls} value={form.dueAt} onChange={(e) => setForm({ ...form, dueAt: e.target.value })} />
          </Field>
          <button type="submit" className="inline-flex h-11 w-full items-center justify-center rounded-xl bg-brand text-sm font-bold text-brand-foreground transition hover:opacity-90">
            حفظ المهمة
          </button>
        </form>
      </Modal>
    </div>
  );
}
