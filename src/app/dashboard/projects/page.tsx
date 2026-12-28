"use client";

import * as React from "react";
import { Plus, Building2, Trash2, Pencil, AlertTriangle } from "lucide-react";
import { apiJson, jsonInit } from "@/lib/client";
import { useToast } from "@/components/toast";
import { Modal, inputCls, Field } from "@/components/Modal";
import { LoadingBlock, EmptyBlock, StatusBadge, ProgressBar } from "@/components/Charts";
import { UNIT_TYPES, UNIT_STATUSES } from "@/lib/constants";
import { egp, num } from "@/lib/format";

interface Unit {
  id: string;
  projectId: string;
  code: string;
  type: string;
  price: number;
  area: number | null;
  status: string;
}
interface Project {
  id: string;
  name: string;
  location: string | null;
  description: string | null;
  units: Unit[];
  unitsCount: number;
}
interface Quota {
  plan: string;
  planLabel: string;
  unitsUsed: number;
  quota: number | null;
  unlimited: boolean;
  usagePct: number;
  warning: boolean;
  warningMsg: string | null;
}

/** 7) المشاريع والوحدات — CRUD + عداد الوحدات مقابل حد الباقة */
export default function ProjectsPage() {
  const toast = useToast();
  const [projects, setProjects] = React.useState<Project[] | null>(null);
  const [quota, setQuota] = React.useState<Quota | null>(null);
  const [selected, setSelected] = React.useState<string | null>(null);
  const [projOpen, setProjOpen] = React.useState(false);
  const [unitOpen, setUnitOpen] = React.useState(false);
  const [editProj, setEditProj] = React.useState<Project | null>(null);
  const [projForm, setProjForm] = React.useState({ name: "", location: "", description: "" });
  const [unitForm, setUnitForm] = React.useState({ code: "", type: "شقة", price: "", area: "", status: "متاح" });

  const load = React.useCallback(async () => {
    const r = await apiJson<{ projects: Project[]; quota: Quota }>("/api/projects");
    if (r.error) {
      toast.error(r.error);
      return;
    }
    setProjects(r.data!.projects);
    setQuota(r.data!.quota);
    if (!selected && r.data!.projects[0]) setSelected(r.data!.projects[0].id);
  }, [toast, selected]);

  React.useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const saveProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (projForm.name.trim().length < 2) {
      toast.error("اسم المشروع مطلوب");
      return;
    }
    const payload = {
      name: projForm.name,
      location: projForm.location || null,
      description: projForm.description || null,
    };
    const r = editProj
      ? await apiJson(`/api/projects/${editProj.id}`, jsonInit("PATCH", payload))
      : await apiJson("/api/projects", { method: "POST", body: JSON.stringify(payload) });
    if (r.error) {
      toast.error(r.error);
      return;
    }
    toast.success(editProj ? "تم تحديث المشروع" : "تمت إضافة المشروع");
    setProjOpen(false);
    setEditProj(null);
    setProjForm({ name: "", location: "", description: "" });
    await load();
  };

  const deleteProject = async (p: Project) => {
    const r = await apiJson(`/api/projects/${p.id}`, { method: "DELETE" });
    if (r.error) {
      toast.error(r.error);
      return;
    }
    toast.success(`تم حذف مشروع «${p.name}» ووحداته`);
    if (selected === p.id) setSelected(null);
    await load();
  };

  const saveUnit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) {
      toast.error("اختر المشروع أولاً");
      return;
    }
    if (!unitForm.code.trim()) {
      toast.error("كود الوحدة مطلوب");
      return;
    }
    const price = parseInt(unitForm.price.replace(/\D/g, "") || "0", 10);
    if (price <= 0) {
      toast.error("السعر مطلوب");
      return;
    }
    const r = await apiJson("/api/units", {
      method: "POST",
      body: JSON.stringify({
        projectId: selected,
        code: unitForm.code,
        type: unitForm.type,
        price,
        area: unitForm.area ? parseInt(unitForm.area, 10) : null,
        status: unitForm.status,
      }),
    });
    if (r.error) {
      toast.error(r.error);
      return;
    }
    toast.success("تمت إضافة الوحدة");
    setUnitOpen(false);
    setUnitForm({ code: "", type: "شقة", price: "", area: "", status: "متاح" });
    await load();
  };

  const deleteUnit = async (u: Unit) => {
    const r = await apiJson(`/api/units/${u.id}`, { method: "DELETE" });
    if (r.error) {
      toast.error(r.error);
      return;
    }
    toast.success("تم حذف الوحدة");
    await load();
  };

  const updateUnitStatus = async (u: Unit, status: string) => {
    const r = await apiJson(`/api/units/${u.id}`, jsonInit("PATCH", { status }));
    if (r.error) {
      toast.error(r.error);
      return;
    }
    await load();
  };

  if (!projects || !quota) return <LoadingBlock />;
  const current = projects.find((p) => p.id === selected) ?? null;

  return (
    <div className="space-y-6">
      {/* عداد الحد */}
      <div className="rounded-2xl border border-border bg-card p-4 shadow-card sm:p-6">
        <div className="mb-2 flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-sm font-bold text-foreground">
            <Building2 className="size-4 text-[#0F766E]" />
            الوحدات المستخدمة مقابل حد الباقة ({quota.planLabel})
          </h2>
          <span className="text-sm font-bold tabular-nums text-foreground">
            {num(quota.unitsUsed)} / {quota.unlimited ? "غير محدود" : num(quota.quota ?? 0)}
          </span>
        </div>
        <ProgressBar value={quota.unitsUsed} max={quota.unlimited ? 100 : (quota.quota ?? 100)} color={quota.warning ? "#B45309" : "#0F766E"} />
        {quota.warningMsg && (
          <div className="mt-3 flex items-center gap-2 rounded-xl bg-[#FFFBEB] px-4 py-2.5 text-xs font-medium text-[#B45309]">
            <AlertTriangle className="size-4" />
            {quota.warningMsg}
          </div>
        )}
      </div>

      {/* المشاريع */}
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-bold text-foreground">المشاريع ({projects.length})</h2>
        <button
          type="button"
          onClick={() => {
            setEditProj(null);
            setProjForm({ name: "", location: "", description: "" });
            setProjOpen(true);
          }}
          className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-brand px-4 text-xs font-bold text-brand-foreground transition hover:opacity-90"
        >
          <Plus className="size-4" /> مشروع جديد
        </button>
      </div>

      {projects.length === 0 ? (
        <EmptyBlock label="لا مشاريع بعد — أضف مشروعك الأول (برج، كمبوند...)" />
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {projects.map((p) => (
            <article
              key={p.id}
              className={`cursor-pointer rounded-2xl border p-4 shadow-card transition ${
                selected === p.id ? "border-[#0F766E] bg-[#E6F2F0]/40" : "border-border bg-card hover:border-[#0F766E]/50"
              }`}
              onClick={() => setSelected(p.id)}
            >
              <div className="flex items-start justify-between">
                <div className="min-w-0">
                  <h3 className="truncate text-sm font-bold text-foreground">{p.name}</h3>
                  <p className="mt-0.5 truncate text-xs text-muted-foreground">{p.location ?? "بدون موقع"}</p>
                </div>
                <div className="flex shrink-0 gap-1">
                  <button
                    type="button"
                    aria-label="تعديل المشروع"
                    onClick={(e) => {
                      e.stopPropagation();
                      setEditProj(p);
                      setProjForm({ name: p.name, location: p.location ?? "", description: p.description ?? "" });
                      setProjOpen(true);
                    }}
                    className="rounded-lg p-1.5 text-muted-foreground transition hover:bg-accent hover:text-foreground"
                  >
                    <Pencil className="size-4" />
                  </button>
                  <button
                    type="button"
                    aria-label="حذف المشروع"
                    onClick={(e) => {
                      e.stopPropagation();
                      deleteProject(p);
                    }}
                    className="rounded-lg p-1.5 text-muted-foreground transition hover:bg-[#FEF2F2] hover:text-[#B91C1C]"
                  >
                    <Trash2 className="size-4" />
                  </button>
                </div>
              </div>
              <div className="mt-3 flex items-center justify-between">
                <span className="text-xs text-muted-foreground">{num(p.unitsCount)} وحدة</span>
                <span className="text-xs font-bold text-[#0F766E]">
                  {egp(p.units.reduce((s, u) => s + u.price, 0))}
                </span>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* وحدات المشروع المحدد */}
      {current && (
        <section className="rounded-2xl border border-border bg-card shadow-card">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border p-4">
            <h2 className="text-sm font-bold text-foreground">
              وحدات مشروع «{current.name}» ({num(current.units.length)})
            </h2>
            <button
              type="button"
              onClick={() => setUnitOpen(true)}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-xs font-bold text-foreground transition hover:bg-accent"
            >
              <Plus className="size-3.5" /> وحدة جديدة
            </button>
          </div>
          <div className="overflow-x-auto scroll-thin">
            {current.units.length === 0 ? (
              <div className="p-6">
                <EmptyBlock label="لا وحدات في هذا المشروع بعد" />
              </div>
            ) : (
              <table className="w-full min-w-[620px] text-sm">
                <thead>
                  <tr className="border-b border-border bg-[#F4F7F6] text-xs text-muted-foreground">
                    <th scope="col" className="px-4 py-3 text-start font-semibold">الكود</th>
                    <th scope="col" className="px-4 py-3 text-start font-semibold">النوع</th>
                    <th scope="col" className="px-4 py-3 text-start font-semibold">المساحة (م²)</th>
                    <th scope="col" className="px-4 py-3 text-start font-semibold">السعر</th>
                    <th scope="col" className="px-4 py-3 text-start font-semibold">الحالة</th>
                    <th scope="col" className="px-4 py-3 text-center font-semibold">حذف</th>
                  </tr>
                </thead>
                <tbody>
                  {current.units.map((u) => (
                    <tr key={u.id} className="border-b border-border/60 last:border-0">
                      <td className="px-4 py-3 text-start font-bold tabular-nums text-foreground">{u.code}</td>
                      <td className="px-4 py-3 text-start text-foreground">{u.type}</td>
                      <td className="px-4 py-3 text-start tabular-nums text-muted-foreground">{u.area ? num(u.area) : "—"}</td>
                      <td className="px-4 py-3 text-start font-bold tabular-nums text-[#0F766E]">{egp(u.price)}</td>
                      <td className="px-4 py-3 text-start">
                        <select
                          value={u.status}
                          onChange={(e) => updateUnitStatus(u, e.target.value)}
                          className="h-7 rounded-md border border-border bg-card px-1.5 text-xs"
                          aria-label={`حالة الوحدة ${u.code}`}
                        >
                          {UNIT_STATUSES.map((s) => (
                            <option key={s} value={s}>{s}</option>
                          ))}
                        </select>
                      </td>
                      <td className="px-4 py-3 text-center">
                        <button
                          type="button"
                          onClick={() => deleteUnit(u)}
                          aria-label={`حذف الوحدة ${u.code}`}
                          className="rounded-lg p-1.5 text-muted-foreground transition hover:bg-[#FEF2F2] hover:text-[#B91C1C]"
                        >
                          <Trash2 className="size-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </section>
      )}

      {/* نافذة مشروع */}
      <Modal open={projOpen} onClose={() => setProjOpen(false)} title={editProj ? "تعديل مشروع" : "مشروع جديد"}>
        <form onSubmit={saveProject} className="space-y-4">
          <Field label="اسم المشروع">
            <input className={inputCls} value={projForm.name} onChange={(e) => setProjForm({ ...projForm, name: e.target.value })} placeholder="مثال: كمبوند الأفق هايتس" />
          </Field>
          <Field label="الموقع (اختياري)">
            <input className={inputCls} value={projForm.location} onChange={(e) => setProjForm({ ...projForm, location: e.target.value })} placeholder="مثال: التجمع الخامس" />
          </Field>
          <Field label="الوصف (اختياري)">
            <input className={inputCls} value={projForm.description} onChange={(e) => setProjForm({ ...projForm, description: e.target.value })} />
          </Field>
          <button type="submit" className="inline-flex h-11 w-full items-center justify-center rounded-xl bg-brand text-sm font-bold text-brand-foreground transition hover:opacity-90">
            حفظ المشروع
          </button>
        </form>
      </Modal>

      {/* نافذة وحدة */}
      <Modal open={unitOpen} onClose={() => setUnitOpen(false)} title={`وحدة جديدة — ${current?.name ?? ""}`}>
        <form onSubmit={saveUnit} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <Field label="كود الوحدة">
              <input className={inputCls} value={unitForm.code} onChange={(e) => setUnitForm({ ...unitForm, code: e.target.value })} placeholder="A-12" />
            </Field>
            <Field label="النوع">
              <select className={inputCls} value={unitForm.type} onChange={(e) => setUnitForm({ ...unitForm, type: e.target.value })}>
                {UNIT_TYPES.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="السعر (ج.م)">
              <input dir="ltr" inputMode="numeric" className={inputCls} value={unitForm.price} onChange={(e) => setUnitForm({ ...unitForm, price: e.target.value })} placeholder="2500000" />
            </Field>
            <Field label="المساحة م² (اختياري)">
              <input dir="ltr" inputMode="numeric" className={inputCls} value={unitForm.area} onChange={(e) => setUnitForm({ ...unitForm, area: e.target.value })} placeholder="120" />
            </Field>
          </div>
          <Field label="الحالة">
            <select className={inputCls} value={unitForm.status} onChange={(e) => setUnitForm({ ...unitForm, status: e.target.value })}>
              {UNIT_STATUSES.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </Field>
          <button type="submit" className="inline-flex h-11 w-full items-center justify-center rounded-xl bg-brand text-sm font-bold text-brand-foreground transition hover:opacity-90">
            حفظ الوحدة
          </button>
        </form>
      </Modal>
    </div>
  );
}
