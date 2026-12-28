"use client";

import * as React from "react";
import {
  Plus,
  Upload,
  Download,
  Phone,
  MessageCircle,
  MoreHorizontal,
  UserCog,
  Search,
  Table2,
  Columns3,
} from "lucide-react";
import { api, apiJson, jsonInit } from "@/lib/client";
import { useToast } from "@/components/toast";
import { Modal, inputCls, Field } from "@/components/Modal";
import { StatusBadge, SourceBadge, LoadingBlock, EmptyBlock } from "@/components/Charts";
import { WatermarkFromSession, ProtectedArea } from "@/components/Watermark";
import { LEAD_STATUSES } from "@/lib/constants";
import { egp, fmtDate, waLink } from "@/lib/format";

interface LeadRow {
  id: string;
  name: string;
  phone: string;
  masked: boolean;
  source: string;
  status: string;
  sentiment: string;
  budget: number | null;
  projectId: string | null;
  projectName: string | null;
  assignedTo: string | null;
  assignedName: string | null;
  notes: string | null;
  interactions: number;
  lastContactAt: string | null;
  createdAt: string;
}
interface Meta {
  role: string;
  canExport: boolean;
  statuses: string[];
  sources: string[];
  projects: { id: string; name: string }[];
  users: { id: string; name: string; role: string }[];
}
interface MeInfo {
  user: { name: string; email: string; role: string } | null;
  tenant: { plan: string; importExportUsed: number } | null;
  ip: string;
}

const FEEDBACKS = ["مهتم", "غير مهتم", "طلب معاينة", "طلب تفاصيل"] as const;

/** 3) العملاء المحتملون — جدول/كانبان + كل الإجراءات + استيراد/تصدير */
export default function LeadsPage() {
  const toast = useToast();
  const [leads, setLeads] = React.useState<LeadRow[] | null>(null);
  const [meta, setMeta] = React.useState<Meta | null>(null);
  const [me, setMe] = React.useState<MeInfo | null>(null);
  const [view, setView] = React.useState<"table" | "kanban">("table");
  const [q, setQ] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState("");
  const [sourceFilter, setSourceFilter] = React.useState("");
  const [menuFor, setMenuFor] = React.useState<string | null>(null);
  const [assignFor, setAssignFor] = React.useState<string | null>(null);
  const [newOpen, setNewOpen] = React.useState(false);
  const [callLead, setCallLead] = React.useState<LeadRow | null>(null);
  const [waLead, setWaLead] = React.useState<LeadRow | null>(null);
  const [templates, setTemplates] = React.useState<{ id: string; name: string; body: string }[]>([]);
  const [tplId, setTplId] = React.useState("");
  const fileRef = React.useRef<HTMLInputElement>(null);
  const [dragId, setDragId] = React.useState<string | null>(null);
  const [dropStatus, setDropStatus] = React.useState<string | null>(null);

  const [form, setForm] = React.useState({ name: "", phone: "", source: "يدوي", projectId: "", budget: "", notes: "" });
  const [formErr, setFormErr] = React.useState<Record<string, string>>({});

  const load = React.useCallback(async () => {
    const r = await apiJson<{ leads: LeadRow[]; meta: Meta }>("/api/leads");
    if (r.error) {
      toast.error(r.error);
      setLeads([]);
      return;
    }
    setLeads(r.data!.leads);
    setMeta(r.data!.meta);
  }, [toast]);

  React.useEffect(() => {
    load();
    apiJson<MeInfo>("/api/auth/me")
      .then((r) => r.data && setMe(r.data))
      .catch(() => {});
  }, [load]);

  const salesView = meta?.role === "SALES";
  const trialUsed = me?.tenant?.importExportUsed ?? 0;
  const isTrial = me?.tenant?.plan === "trial";
  const remaining = Math.max(0, 2 - trialUsed);

  const filtered = (leads ?? []).filter(
    (l) =>
      (!statusFilter || l.status === statusFilter) &&
      (!sourceFilter || l.source === sourceFilter) &&
      (!q || l.name.includes(q) || l.phone.includes(q) || (l.notes ?? "").includes(q))
  );

  const patch = async (id: string, payload: Record<string, unknown>, okMsg?: string) => {
    const r = await apiJson(`/api/leads/${id}`, jsonInit("PATCH", payload));
    if (r.error) {
      toast.error(r.error);
      return false;
    }
    if (okMsg) toast.success(okMsg);
    await load();
    return true;
  };

  // ===== إضافة ليد =====
  const submitNew = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (form.name.trim().length < 2) errs.name = "اسم العميل مطلوب";
    if (form.phone.replace(/\D/g, "").length < 8) errs.phone = "رقم هاتف غير صحيح";
    if (form.budget && !/^\d+$/.test(form.budget)) errs.budget = "الميزانية رقم";
    setFormErr(errs);
    if (Object.keys(errs).length) return;

    const r = await apiJson("/api/leads", {
      method: "POST",
      body: JSON.stringify({
        name: form.name,
        phone: form.phone,
        source: form.source || "يدوي",
        projectId: form.projectId || null,
        budget: form.budget ? parseInt(form.budget, 10) : null,
        notes: form.notes || null,
      }),
    });
    if (r.error) {
      toast.error(r.error);
      return;
    }
    toast.success("تمت إضافة العميل المحتمل — تم توزيعه تلقائياً وفق الإعدادات");
    setNewOpen(false);
    setForm({ name: "", phone: "", source: "يدوي", projectId: "", budget: "", notes: "" });
    await load();
  };

  // ===== الاستيراد =====
  const doImport = async (file: File) => {
    const fd = new FormData();
    fd.append("file", file);
    const res = await api("/api/leads/import", { method: "POST", body: fd });
    const body = (await res.json().catch(() => null)) as
      | { imported?: number; skipped?: number; remainingTrialOps?: number; error?: string }
      | null;
    if (!res.ok) {
      toast.error(body?.error ?? "تعذر الاستيراد");
      if (fileRef.current) fileRef.current.value = "";
      return;
    }
    toast.success(
      `تم استيراد ${body?.imported ?? 0} عميل (تم تخطي ${body?.skipped ?? 0})${
        body?.remainingTrialOps !== undefined ? ` — متبقٍ ${body.remainingTrialOps} عملية في التجربة` : ""
      }`
    );
    if (fileRef.current) fileRef.current.value = "";
    await load();
    const rMe = await apiJson<MeInfo>("/api/auth/me");
    if (rMe.data) setMe(rMe.data);
  };

  // ===== التصدير =====
  const doExport = async () => {
    if (salesView) {
      toast.error("تصدير البيانات متاح لمالك الحساب والمديرين فقط — تواصل مع المالك لتفعيل التصدير");
      return;
    }
    const res = await api("/api/leads/export");
    if (!res.ok) {
      const body = (await res.json().catch(() => null)) as { error?: string } | null;
      toast.error(body?.error ?? "تعذر التصدير");
      return;
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "insent-leads.csv";
    a.click();
    URL.revokeObjectURL(url);
    toast.success("تم تنزيل ملف CSV — استُهلكت عملية سحب من رصيد الفترة التجريبية عند انطباقه");
    const rMe = await apiJson<MeInfo>("/api/auth/me");
    if (rMe.data) setMe(rMe.data);
  };

  // ===== واتساب (قالب محاكاة للسيلز) =====
  React.useEffect(() => {
    if (!waLead) return;
    apiJson<{ templates: typeof templates }>("/api/automation")
      .then((r) => {
        if (r.data) {
          setTemplates(r.data.templates);
          if (r.data.templates[0]) setTplId(r.data.templates[0].id);
        }
      })
      .catch(() => {});
  }, [waLead]);

  const sendWaMock = async () => {
    if (!waLead || !tplId) return;
    const r = await apiJson("/api/automation/whatsapp-test", {
      method: "POST",
      body: JSON.stringify({ templateId: tplId, toName: waLead.name, projectName: waLead.projectName ?? undefined }),
    });
    if (r.error) {
      toast.error(r.error);
      return;
    }
    toast.success("تم تسجيل إرسال تجريبي (وضع المحاكاة) — بانتظار مفاتيح WhatsApp Cloud API");
    setWaLead(null);
  };

  if (!leads || !meta) return <LoadingBlock />;

  const actionBtn =
    "inline-flex size-8 items-center justify-center rounded-lg border border-border bg-card text-foreground transition hover:bg-accent";

  return (
    <>
      <WatermarkFromSession />
      <ProtectedArea>
        {/* شريط الأدوات */}
        <div className="no-print mb-4 flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute inset-y-0 start-3 my-auto size-4 text-muted-foreground" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="بحث بالاسم/الهاتف/الملاحظات..."
              className={`${inputCls} h-10 w-52 ps-9`}
              aria-label="بحث في العملاء"
            />
          </div>
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className={`${inputCls} h-10 w-32`} aria-label="تصفية بالحالة">
            <option value="">كل الحالات</option>
            {meta.statuses.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
          <select value={sourceFilter} onChange={(e) => setSourceFilter(e.target.value)} className={`${inputCls} h-10 w-36`} aria-label="تصفية بالمصدر">
            <option value="">كل المصادر</option>
            {meta.sources.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>

          <div className="ms-auto flex flex-wrap items-center gap-2">
            <div className="flex rounded-lg border border-border bg-[#F4F7F6] p-0.5">
              <button
                type="button"
                onClick={() => setView("table")}
                aria-pressed={view === "table"}
                className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition ${view === "table" ? "bg-card text-[#0F766E] shadow-sm" : "text-muted-foreground"}`}
              >
                <Table2 className="size-3.5" /> جدول
              </button>
              <button
                type="button"
                onClick={() => setView("kanban")}
                aria-pressed={view === "kanban"}
                className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition ${view === "kanban" ? "bg-card text-[#0F766E] shadow-sm" : "text-muted-foreground"}`}
              >
                <Columns3 className="size-3.5" /> كانبان
              </button>
            </div>

            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-xs font-semibold text-foreground transition hover:bg-accent"
            >
              <Upload className="size-4" /> استيراد CSV
            </button>
            <input
              ref={fileRef}
              type="file"
              accept=".csv,text/csv"
              className="hidden"
              onChange={(e) => e.target.files?.[0] && doImport(e.target.files[0])}
            />
            <button
              type="button"
              onClick={doExport}
              disabled={salesView}
              title={salesView ? "التصدير غير متاح لمندوبي البيع" : "تصدير كل الليدز إلى CSV"}
              className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-xs font-semibold text-foreground transition hover:bg-accent disabled:opacity-40"
            >
              <Download className="size-4" /> تصدير CSV
            </button>
            <button
              type="button"
              onClick={() => setNewOpen(true)}
              className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-brand px-4 text-xs font-bold text-brand-foreground transition hover:opacity-90"
            >
              <Plus className="size-4" /> عميل جديد
            </button>
          </div>
        </div>

        {isTrial && (
          <div className="no-print mb-4 rounded-xl bg-[#FFFBEB] px-4 py-2.5 text-xs font-medium text-[#B45309]">
            عمليات الرفع/السحب المتبقية في الفترة التجريبية: {remaining} من 2 — البيانات كلها محفوظة ولا تُحذف عند انتهاء الحد.
          </div>
        )}

        {/* ===== الجدول ===== */}
        {view === "table" && (
          <div className="overflow-x-auto rounded-2xl border border-border bg-card shadow-card scroll-thin">
            {filtered.length === 0 ? (
              <div className="p-6">
                <EmptyBlock label="لا يوجد عملاء بهذه الفلاتر — أضف عميلاً جديداً أو عدّل البحث" />
              </div>
            ) : (
              <table className="w-full min-w-[860px] text-sm">
                <thead>
                  <tr className="border-b border-border bg-[#F4F7F6] text-xs text-muted-foreground">
                    <th scope="col" className="px-3 py-3 text-start font-semibold">الاسم</th>
                    <th scope="col" className="px-3 py-3 text-start font-semibold">الهاتف</th>
                    <th scope="col" className="px-3 py-3 text-start font-semibold">المصدر</th>
                    <th scope="col" className="px-3 py-3 text-start font-semibold">الحالة</th>
                    <th scope="col" className="px-3 py-3 text-start font-semibold">المشروع</th>
                    <th scope="col" className="px-3 py-3 text-start font-semibold">الميزانية</th>
                    <th scope="col" className="px-3 py-3 text-start font-semibold">المسؤول</th>
                    <th scope="col" className="px-3 py-3 text-start font-semibold">آخر تواصل</th>
                    <th scope="col" className="px-3 py-3 text-center font-semibold">إجراءات</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((l) => (
                    <tr key={l.id} className="border-b border-border/60 transition last:border-0 hover:bg-[#F8FAF9]">
                      <td className="px-3 py-3 text-start">
                        <div className="font-semibold text-foreground">{l.name}</div>
                        <div className="text-xs text-muted-foreground">{l.sentiment}</div>
                      </td>
                      <td className="px-3 py-3 text-start">
                        <span dir="ltr" className="tabular-nums text-foreground">{l.phone}</span>
                      </td>
                      <td className="px-3 py-3 text-start"><SourceBadge source={l.source} /></td>
                      <td className="px-3 py-3 text-start">
                        <select
                          value={l.status}
                          onChange={(e) => patch(l.id, { status: e.target.value }, `تم تحديث الحالة إلى «${e.target.value}»`)}
                          className="h-7 rounded-md border border-border bg-card px-1.5 text-xs"
                          aria-label={`حالة ${l.name}`}
                        >
                          {meta.statuses.map((s) => (
                            <option key={s} value={s}>{s}</option>
                          ))}
                        </select>
                      </td>
                      <td className="px-3 py-3 text-start text-muted-foreground">{l.projectName ?? "—"}</td>
                      <td className="px-3 py-3 text-start tabular-nums text-foreground">{l.budget ? egp(l.budget) : "—"}</td>
                      <td className="px-3 py-3 text-start text-muted-foreground">{l.assignedName ?? "غير معيّن"}</td>
                      <td className="px-3 py-3 text-start text-xs text-muted-foreground">{l.lastContactAt ? fmtDate(l.lastContactAt) : "لم يُتواصل بعد"}</td>
                      <td className="px-3 py-3">
                        <div className="relative flex items-center justify-center gap-1.5">
                          {/* اتصال */}
                          {salesView ? (
                            <button type="button" title="اتصال عبر مزود VoIP (قيد انتظار المفاتيح)" onClick={() => setCallLead(l)} className={actionBtn}>
                              <Phone className="size-4" />
                            </button>
                          ) : (
                            <a href={`tel:${l.phone}`} title="اتصال هاتفي" className={actionBtn}>
                              <Phone className="size-4" />
                            </a>
                          )}
                          {/* واتساب */}
                          {salesView ? (
                            <button type="button" title="واتساب الذكي (وضع المحاكاة)" onClick={() => setWaLead(l)} className={actionBtn}>
                              <MessageCircle className="size-4" />
                            </button>
                          ) : (
                            <a href={waLink(l.phone)} target="_blank" rel="noopener noreferrer" title="مراسلة واتساب" className={actionBtn}>
                              <MessageCircle className="size-4" />
                            </a>
                          )}
                          {/* قائمة الفيدباك */}
                          <button
                            type="button"
                            title="فيدباك سريع"
                            onClick={() => setMenuFor(menuFor === l.id ? null : l.id)}
                            className={actionBtn}
                          >
                            <MoreHorizontal className="size-4" />
                          </button>
                          {menuFor === l.id && (
                            <div className="absolute end-0 top-full z-30 mt-1 w-40 overflow-hidden rounded-xl border border-border bg-card shadow-card">
                              <div className="border-b border-border/60 bg-[#F4F7F6] px-3 py-1.5 text-[11px] font-bold text-muted-foreground">
                                فيدباك سريع
                              </div>
                              {FEEDBACKS.map((f) => (
                                <button
                                  key={f}
                                  type="button"
                                  className="block w-full px-3 py-2 text-start text-xs font-medium text-foreground transition hover:bg-accent"
                                  onClick={async () => {
                                    setMenuFor(null);
                                    await patch(l.id, { feedback: f }, `تم تسجيل الفيدباك: ${f}`);
                                  }}
                                >
                                  {f}
                                </button>
                              ))}
                              {!salesView && (
                                <button
                                  type="button"
                                  className="flex w-full items-center gap-2 border-t border-border/60 px-3 py-2 text-start text-xs font-medium text-foreground transition hover:bg-accent"
                                  onClick={() => {
                                    setMenuFor(null);
                                    setAssignFor(l.id);
                                  }}
                                >
                                  <UserCog className="size-3.5" /> تعيين لمندوب
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}

        {/* ===== الكانبان ===== */}
        {view === "kanban" && (
          <div className="flex gap-3 overflow-x-auto pb-3 scroll-thin">
            {meta.statuses.map((status) => {
              const items = filtered.filter((l) => l.status === status);
              return (
                <div
                  key={status}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDropStatus(status);
                  }}
                  onDragLeave={() => setDropStatus(null)}
                  onDrop={async (e) => {
                    e.preventDefault();
                    setDropStatus(null);
                    const id = e.dataTransfer.getData("text/plain") || dragId;
                    if (id) await patch(id, { status }, `تم نقل الليد إلى «${status}»`);
                  }}
                  className={`w-60 shrink-0 rounded-2xl border p-3 transition ${dropStatus === status ? "border-[#0F766E] bg-[#E6F2F0]" : "border-border bg-card"}`}
                >
                  <div className="mb-2 flex items-center justify-between">
                    <StatusBadge status={status} />
                    <span className="text-xs font-bold tabular-nums text-muted-foreground">{items.length}</span>
                  </div>
                  <div className="max-h-[60vh] space-y-2 overflow-y-auto scroll-thin">
                    {items.map((l) => (
                      <div
                        key={l.id}
                        draggable
                        onDragStart={(e) => {
                          e.dataTransfer.setData("text/plain", l.id);
                          setDragId(l.id);
                        }}
                        onDragEnd={() => setDragId(null)}
                        className={`cursor-grab rounded-xl border border-border bg-card p-3 shadow-sm transition active:cursor-grabbing ${dragId === l.id ? "opacity-40" : ""}`}
                      >
                        <div className="text-sm font-bold text-foreground">{l.name}</div>
                        <div dir="ltr" className="mt-0.5 text-xs tabular-nums text-muted-foreground">{l.phone}</div>
                        <div className="mt-2 flex items-center justify-between gap-2">
                          <span className="truncate text-xs text-muted-foreground">{l.projectName ?? l.source}</span>
                          {l.budget ? <span className="text-xs font-bold tabular-nums text-[#0F766E]">{egp(l.budget)}</span> : null}
                        </div>
                      </div>
                    ))}
                    {items.length === 0 && (
                      <div className="rounded-xl border border-dashed border-border/70 p-4 text-center text-xs text-muted-foreground">
                        اسحب ليداً هنا
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </ProtectedArea>

      {/* ===== نافذة عميل جديد ===== */}
      <Modal open={newOpen} onClose={() => setNewOpen(false)} title="عميل محتمل جديد" wide>
        <form onSubmit={submitNew} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="الاسم" error={formErr.name}>
            <input className={inputCls} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
          </Field>
          <Field label="الهاتف" error={formErr.phone}>
            <input dir="ltr" className={inputCls} value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} required />
          </Field>
          <Field label="المصدر">
            <select className={inputCls} value={form.source} onChange={(e) => setForm({ ...form, source: e.target.value })}>
              {meta.sources.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </Field>
          <Field label="المشروع">
            <select className={inputCls} value={form.projectId} onChange={(e) => setForm({ ...form, projectId: e.target.value })}>
              <option value="">بدون مشروع</option>
              {meta.projects.map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
          </Field>
          <Field label="الميزانية (ج.م)" error={formErr.budget}>
            <input dir="ltr" inputMode="numeric" className={inputCls} value={form.budget} onChange={(e) => setForm({ ...form, budget: e.target.value })} />
          </Field>
          <Field label="ملاحظات">
            <input className={inputCls} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
          </Field>
          <div className="sm:col-span-2">
            <button type="submit" className="inline-flex h-11 w-full items-center justify-center rounded-xl bg-brand text-sm font-bold text-brand-foreground transition hover:opacity-90 sm:w-auto sm:px-8">
              حفظ العميل
            </button>
          </div>
        </form>
      </Modal>

      {/* ===== نافذة اتصال (سيلز — بدون كشف الرقم) ===== */}
      <Modal open={!!callLead} onClose={() => setCallLead(null)} title="بدء اتصال">
        {callLead && (
          <div className="space-y-4">
            <div className="rounded-xl bg-[#F4F7F6] p-4">
              <div className="text-sm font-bold text-foreground">{callLead.name}</div>
              <div dir="ltr" className="mt-1 text-sm tabular-nums text-muted-foreground">{callLead.phone} (رقام مخفية جزئياً لحماية بيانات السيلز)</div>
            </div>
            <div className="rounded-xl bg-[#EFF6FF] px-4 py-3 text-xs leading-6 text-[#1D4ED8]">
              الاتصال يُسجَّل كتفاعل الآن وينتظر تفعيل مزود VoIP المعتمد (قيد انتظار مفاتيح الربط) لإتمام المكالمة
              دون كشف الرقم الكامل للمندوب.
            </div>
            <button
              type="button"
              onClick={async () => {
                await patch(callLead.id, { feedback: "مهتم" }, "تم تسجيل محاولة اتصال كتفاعل جديد");
                setCallLead(null);
              }}
              className="inline-flex h-11 w-full items-center justify-center rounded-xl bg-brand text-sm font-bold text-brand-foreground transition hover:opacity-90"
            >
              تسجيل محاولة الاتصال
            </button>
          </div>
        )}
      </Modal>

      {/* ===== نافذة واتساب تجريبي (سيلز) ===== */}
      <Modal open={!!waLead} onClose={() => setWaLead(null)} title="واتساب الذكي — إرسال تجريبي">
        {waLead && (
          <div className="space-y-4">
            <div className="text-sm text-muted-foreground">
              إلى: <span className="font-bold text-foreground">{waLead.name}</span> — الرقم مخفي جزئياً ({waLead.phone})
            </div>
            <Field label="اختر القالب">
              <select className={inputCls} value={tplId} onChange={(e) => setTplId(e.target.value)}>
                {templates.map((t) => (
                  <option key={t.id} value={t.id}>{t.name}</option>
                ))}
              </select>
            </Field>
            {tplId && (
              <div className="rounded-xl bg-[#F4F7F6] p-3 text-sm leading-7 text-foreground">
                {templates.find((t) => t.id === tplId)?.body.replaceAll("{{name}}", waLead.name).replaceAll("{{project}}", waLead.projectName ?? "المشروع")}
              </div>
            )}
            <div className="rounded-xl bg-[#FFFBEB] px-4 py-2.5 text-xs font-medium text-[#B45309]">
              وضع المحاكاة — بانتظار مفاتيح WhatsApp Cloud API الرسمية
            </div>
            <button type="button" onClick={sendWaMock} className="inline-flex h-11 w-full items-center justify-center rounded-xl bg-brand text-sm font-bold text-brand-foreground transition hover:opacity-90">
              إرسال تجريبي
            </button>
          </div>
        )}
      </Modal>

      {/* ===== نافذة تعيين لمندوب ===== */}
      <Modal open={!!assignFor} onClose={() => setAssignFor(null)} title="تعيين العميل لمندوب">
        <div className="space-y-2">
          {meta.users
            .filter((u) => u.role === "SALES" || u.role === "MANAGER")
            .map((u) => (
              <button
                key={u.id}
                type="button"
                onClick={async () => {
                  await patch(assignFor!, { assignedTo: u.id }, `تم تعيين العميل إلى ${u.name}`);
                  setAssignFor(null);
                }}
                className="flex w-full items-center justify-between rounded-xl border border-border bg-card px-4 py-3 text-start text-sm font-medium text-foreground transition hover:border-[#0F766E] hover:bg-accent"
              >
                <span>{u.name}</span>
                <span className="text-xs text-muted-foreground">{u.role === "SALES" ? "مندوب مبيعات" : "مدير مبيعات"}</span>
              </button>
            ))}
        </div>
      </Modal>
    </>
  );
}
