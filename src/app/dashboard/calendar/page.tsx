"use client";

import * as React from "react";
import { ChevronRight, ChevronLeft, Plus } from "lucide-react";
import { apiJson, jsonInit } from "@/lib/client";
import { useToast } from "@/components/toast";
import { Modal, inputCls, Field } from "@/components/Modal";
import { LoadingBlock, EmptyBlock, StatusBadge } from "@/components/Charts";
import { APPOINTMENT_TYPES } from "@/lib/constants";
import { fmtTime } from "@/lib/format";

interface Appointment {
  id: string;
  title: string;
  type: string;
  leadId: string | null;
  at: string;
  notes: string | null;
}

const DAY_NAMES = ["السبت", "الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة"];
const TYPE_TONE: Record<string, { bg: string; fg: string }> = {
  "معاينة": { bg: "#ECFDF5", fg: "#047857" },
  "متابعة": { bg: "#FFFBEB", fg: "#B45309" },
  "تذكير": { bg: "#EFF6FF", fg: "#1D4ED8" },
};

function toKey(d: Date) {
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}

/** 6) التقويم — شبكة شهرية + مواعيد بمعاينات ومتابعات وتذكيرات */
export default function CalendarPage() {
  const toast = useToast();
  const [cursor, setCursor] = React.useState(() => {
    const n = new Date();
    return new Date(n.getFullYear(), n.getMonth(), 1);
  });
  const [appointments, setAppointments] = React.useState<Appointment[] | null>(null);
  const [leads, setLeads] = React.useState<{ id: string; name: string }[]>([]);
  const [selected, setSelected] = React.useState<Date | null>(null);
  const [open, setOpen] = React.useState(false);
  const [form, setForm] = React.useState({ title: "", type: "معاينة", leadId: "", date: "", time: "10:00", notes: "" });

  const monthStr = `${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, "0")}`;

  React.useEffect(() => {
    setAppointments(null);
    apiJson<{ appointments: Appointment[]; leads: { id: string; name: string }[] }>(`/api/appointments?month=${monthStr}`)
      .then((r) => {
        if (r.error) {
          toast.error(r.error);
          setAppointments([]);
          return;
        }
        setAppointments(r.data!.appointments);
        setLeads(r.data!.leads);
      })
      .catch(() => toast.error("تعذر تحميل التقويم"));
  }, [monthStr, toast]);

  const byDay = React.useMemo(() => {
    const map = new Map<string, Appointment[]>();
    for (const a of appointments ?? []) {
      const d = new Date(a.at);
      const k = toKey(d);
      map.set(k, [...(map.get(k) ?? []), a]);
    }
    return map;
  }, [appointments]);

  // شبكة تبدأ من السبت
  const firstWeekday = (cursor.getDay() + 1) % 7;
  const daysInMonth = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 0).getDate();
  const today = new Date();

  const openNew = (day: Date) => {
    setSelected(day);
    const iso = `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, "0")}-${String(day.getDate()).padStart(2, "0")}`;
    setForm({ title: "", type: "معاينة", leadId: "", date: iso, time: "10:00", notes: "" });
    setOpen(true);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (form.title.trim().length < 2) {
      toast.error("عنوان الموعد مطلوب");
      return;
    }
    if (!form.date) {
      toast.error("التاريخ مطلوب");
      return;
    }
    const r = await apiJson("/api/appointments", {
      method: "POST",
      body: JSON.stringify({
        title: form.title,
        type: form.type,
        leadId: form.leadId || null,
        at: new Date(`${form.date}T${form.time}:00`).toISOString(),
        notes: form.notes || null,
      }),
    });
    if (r.error) {
      toast.error(r.error);
      return;
    }
    toast.success("تم حجز الموعد");
    setOpen(false);
    setAppointments(null);
  };

  const removeAppointment = async (id: string) => {
    const r = await apiJson(`/api/appointments/${id}`, { method: "DELETE" });
    if (r.error) {
      toast.error(r.error);
      return;
    }
    toast.success("تم حذف الموعد");
    setAppointments(null);
  };

  const monthLabel = new Intl.DateTimeFormat("ar-EG-u-nu-latn", { month: "long", year: "numeric" }).format(cursor);

  if (!appointments) return <LoadingBlock />;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            aria-label="الشهر السابق"
            onClick={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() - 1, 1))}
            className="flex size-9 items-center justify-center rounded-lg border border-border bg-card text-foreground transition hover:bg-accent"
          >
            <ChevronRight className="size-4" />
          </button>
          <h2 className="min-w-40 text-center text-base font-bold text-foreground">{monthLabel}</h2>
          <button
            type="button"
            aria-label="الشهر التالي"
            onClick={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1))}
            className="flex size-9 items-center justify-center rounded-lg border border-border bg-card text-foreground transition hover:bg-accent"
          >
            <ChevronLeft className="size-4" />
          </button>
        </div>
        <button
          type="button"
          onClick={() => openNew(new Date())}
          className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-brand px-4 text-xs font-bold text-brand-foreground transition hover:opacity-90"
        >
          <Plus className="size-4" /> ميعاد جديد
        </button>
      </div>

      <div className="flex flex-wrap gap-3">
        {Object.entries(TYPE_TONE).map(([t, s]) => (
          <span key={t} className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold" style={{ backgroundColor: s.bg, color: s.fg }}>
            <span className="size-2 rounded-full" style={{ backgroundColor: s.fg }} /> {t}
          </span>
        ))}
      </div>

      {!appointments ? (
        <LoadingBlock />
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-border bg-card p-2 shadow-card scroll-thin sm:p-4">
          <div className="min-w-[620px]">
            <div className="grid grid-cols-7 gap-1.5 pb-2">
              {DAY_NAMES.map((d) => (
                <div key={d} className="text-center text-xs font-bold text-muted-foreground">{d}</div>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-1.5">
              {Array.from({ length: firstWeekday }).map((_, i) => (
                <div key={`pad-${i}`} className="min-h-24 rounded-xl bg-[#F8FAF9]" />
              ))}
              {Array.from({ length: daysInMonth }).map((_, i) => {
                const day = new Date(cursor.getFullYear(), cursor.getMonth(), i + 1);
                const k = toKey(day);
                const items = byDay.get(k) ?? [];
                const isToday = toKey(today) === k;
                return (
                  <button
                    key={k}
                    type="button"
                    onClick={() => openNew(day)}
                    className={`min-h-24 rounded-xl border p-1.5 text-start transition hover:border-[#0F766E] ${
                      isToday ? "border-[#0F766E] bg-[#E6F2F0]" : "border-border/70 bg-card"
                    }`}
                  >
                    <div className={`text-xs font-bold ${isToday ? "text-[#0F766E]" : "text-foreground"}`}>{i + 1}</div>
                    <div className="mt-1 space-y-1">
                      {items.slice(0, 3).map((a) => (
                        <div
                          key={a.id}
                          className="truncate rounded-md px-1.5 py-0.5 text-[10px] font-semibold"
                          style={{ backgroundColor: TYPE_TONE[a.type]?.bg, color: TYPE_TONE[a.type]?.fg }}
                          title={`${a.title} — ${fmtTime(a.at)}`}
                        >
                          {fmtTime(a.at)} {a.title}
                        </div>
                      ))}
                      {items.length > 3 && <div className="text-[10px] text-muted-foreground">+{items.length - 3} أخرى</div>}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      <section className="rounded-2xl border border-border bg-card p-4 shadow-card">
        <h2 className="mb-3 text-sm font-bold text-foreground">مواعيد هذا الشهر ({appointments.length})</h2>
        {appointments.length === 0 ? (
          <EmptyBlock label="لا مواعيد هذا الشهر — اضغط على أي يوم لحجز ميعاد" />
        ) : (
          <ul className="max-h-96 space-y-2 overflow-y-auto scroll-thin">
            {appointments.map((a) => (
              <li key={a.id} className="flex items-center justify-between gap-3 rounded-xl border border-border/70 p-3">
                <div className="min-w-0">
                  <div className="truncate text-sm font-semibold text-foreground">{a.title}</div>
                  <div className="text-xs text-muted-foreground">
                    {new Intl.DateTimeFormat("ar-EG-u-nu-latn", { day: "numeric", month: "long" }).format(new Date(a.at))} — {fmtTime(a.at)}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge status={a.type} />
                  <button
                    type="button"
                    onClick={() => removeAppointment(a.id)}
                    className="rounded-lg px-2 py-1 text-xs font-semibold text-[#B91C1C] transition hover:bg-[#FEF2F2]"
                  >
                    حذف
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <Modal open={open} onClose={() => setOpen(false)} title={`ميعاد جديد — ${selected ? new Intl.DateTimeFormat("ar-EG-u-nu-latn", { day: "numeric", month: "long" }).format(selected) : ""}`}>
        <form onSubmit={submit} className="space-y-4">
          <Field label="عنوان الموعد">
            <input className={inputCls} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="مثال: معاينة وحدة A-12" />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="النوع">
              <select className={inputCls} value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
                {APPOINTMENT_TYPES.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            </Field>
            <Field label="ربط بعميل (اختياري)">
              <select className={inputCls} value={form.leadId} onChange={(e) => setForm({ ...form, leadId: e.target.value })}>
                <option value="">بدون</option>
                {leads.map((l) => (
                  <option key={l.id} value={l.id}>{l.name}</option>
                ))}
              </select>
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="التاريخ">
              <input type="date" dir="ltr" className={inputCls} value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
            </Field>
            <Field label="الوقت">
              <input type="time" dir="ltr" className={inputCls} value={form.time} onChange={(e) => setForm({ ...form, time: e.target.value })} />
            </Field>
          </div>
          <Field label="ملاحظات (اختياري)">
            <input className={inputCls} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
          </Field>
          <button type="submit" className="inline-flex h-11 w-full items-center justify-center rounded-xl bg-brand text-sm font-bold text-brand-foreground transition hover:opacity-90">
            حجز الموعد
          </button>
        </form>
      </Modal>
    </div>
  );
}
