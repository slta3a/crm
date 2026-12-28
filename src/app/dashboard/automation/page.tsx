"use client";

import * as React from "react";
import { Save, Send } from "lucide-react";
import { apiJson, jsonInit } from "@/lib/client";
import { useToast } from "@/components/toast";
import { Modal, inputCls, Field } from "@/components/Modal";
import { LoadingBlock, EmptyBlock } from "@/components/Charts";

interface Template {
  id: string;
  name: string;
  body: string;
  variables: string[];
}
interface Settings {
  autoDistribute: boolean;
  distributionTime: string;
  quotaPerUser: number;
  slaHours: number;
  redistributeHours: number;
  rules: { projectIds?: string[]; budgetMin?: number };
}
interface Data {
  settings: Settings;
  templates: Template[];
}
interface LeadRow {
  id: string;
  name: string;
  projectName: string | null;
}

/** 9) الأتمتة — التوزيع التلقائي والجدولة وواتساب الذكي */
export default function AutomationPage() {
  const toast = useToast();
  const [data, setData] = React.useState<Data | null>(null);
  const [saving, setSaving] = React.useState(false);
  const [testFor, setTestFor] = React.useState<Template | null>(null);
  const [leads, setLeads] = React.useState<LeadRow[]>([]);

  const load = React.useCallback(async () => {
    const r = await apiJson<Data>("/api/automation");
    if (r.error) {
      toast.error(r.error);
      return;
    }
    setData(r.data!);
  }, [toast]);

  React.useEffect(() => {
    load();
    apiJson<{ leads: LeadRow[] }>("/api/leads")
      .then((r) => r.data && setLeads(r.data.leads.slice(0, 30)))
      .catch(() => {});
  }, [load]);

  const s = data?.settings;

  const set_ = <K extends keyof Settings>(k: K, v: Settings[K]) =>
    setData((d) => (d ? { ...d, settings: { ...d.settings, [k]: v } } : d));

  const save = async () => {
    if (!s) return;
    setSaving(true);
    const r = await apiJson("/api/automation", {
      method: "PUT",
      body: JSON.stringify({
        autoDistribute: s.autoDistribute,
        distributionTime: s.distributionTime,
        quotaPerUser: Number(s.quotaPerUser),
        slaHours: Number(s.slaHours),
        redistributeHours: Number(s.redistributeHours),
        rules: s.rules,
      }),
    });
    setSaving(false);
    if (r.error) {
      toast.error(r.error);
      return;
    }
    toast.success("تم حفظ إعدادات الأتمتة");
  };

  const sendTest = async (tpl: Template, leadName: string, projectName?: string) => {
    const r = await apiJson("/api/automation/whatsapp-test", {
      method: "POST",
      body: JSON.stringify({ templateId: tpl.id, toName: leadName, projectName }),
    });
    if (r.error) {
      toast.error(r.error);
      return;
    }
    toast.success(`إرسال تجريبي إلى ${leadName} — وضع المحاكاة (لم تُرسل رسالة حقيقية)`);
    setTestFor(null);
  };

  if (!data || !s) return <LoadingBlock />;

  const numField = (
    label: string,
    value: number,
    onChange: (v: number) => void,
    hint: string
  ) => (
    <Field label={label}>
      <input
        type="number"
        dir="ltr"
        min={1}
        className={inputCls}
        value={value}
        onChange={(e) => onChange(Math.max(1, Number(e.target.value) || 1))}
      />
      <p className="mt-1 text-[11px] text-muted-foreground">{hint}</p>
    </Field>
  );

  return (
    <div className="space-y-6">
      {/* التوزيع التلقائي */}
      <section className="rounded-2xl border border-border bg-card p-4 shadow-card sm:p-6">
        <h2 className="mb-4 text-sm font-bold text-foreground">توزيع الليدز التلقائي والجدولة</h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div className="rounded-xl border border-border bg-[#F4F7F6] p-4">
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-foreground">التوزيع التلقائي</span>
              <button
                type="button"
                role="switch"
                aria-checked={s.autoDistribute}
                onClick={() => set_("autoDistribute", !s.autoDistribute)}
                className={`relative h-7 w-12 rounded-full transition ${s.autoDistribute ? "bg-[#0F766E]" : "bg-[#CBD5E1]"}`}
              >
                <span
                  className={`absolute top-1 size-5 rounded-full bg-white transition-all ${s.autoDistribute ? "start-6" : "start-1"}`}
                />
              </button>
            </div>
            <p className="mt-2 text-xs leading-5 text-muted-foreground">
              عند تشغيله تُوزَّع الليدز الجديدة تلقائياً على المندوب الأقل عبئاً.
            </p>
          </div>

          <Field label="جدولة التوزيع اليومي (الوقت)">
            <input type="time" dir="ltr" className={inputCls} value={s.distributionTime} onChange={(e) => set_("distributionTime", e.target.value)} />
            <p className="mt-1 text-[11px] text-muted-foreground">يُوزَّع دفعة الليدز المتراكمة يومياً في هذا التوقيت.</p>
          </Field>

          {numField("حصة رقمية لكل مدير/سيلز (ليدز/يوم)", s.quotaPerUser, (v) => set_("quotaPerUser", v), "الحد اليومي لعدد الليدز لكل مستخدم.")}
          {numField("مدة إعادة توزيع المتأخر (SLA بالساعات)", s.slaHours, (v) => set_("slaHours", v), "إذا لم يُتواصل مع الليد خلال هذه المدة يُعلَّم متأخراً.")}
          {numField("إعادة التوزيع بعد (ساعات)", s.redistributeHours, (v) => set_("redistributeHours", v), "إعادة توزيع الليدز غير المتفاعلة معها.")}
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="قواعد المشروع (اختياري)">
            <input
              className={inputCls}
              dir="ltr"
              placeholder="أسماء مشاريع مفصولة بفاصلة"
              value={(s.rules.projectIds ?? []).join(", ")}
              onChange={(e) =>
                set_("rules", { ...s.rules, projectIds: e.target.value.split(",").map((x) => x.trim()).filter(Boolean) })
              }
            />
            <p className="mt-1 text-[11px] text-muted-foreground">توجيه ليدز مشاريع محددة لمندوبين محددين عند التوزيع.</p>
          </Field>
          <Field label="حد الميزانية الأدنى (ج.م — اختياري)">
            <input
              type="number"
              dir="ltr"
              min={0}
              className={inputCls}
              value={s.rules.budgetMin ?? 0}
              onChange={(e) => set_("rules", { ...s.rules, budgetMin: Number(e.target.value) || 0 })}
            />
            <p className="mt-1 text-[11px] text-muted-foreground">ليدز بأقل من هذا الحد تبقى في قائمة الانتظار.</p>
          </Field>
        </div>

        <button
          type="button"
          onClick={save}
          disabled={saving}
          className="mt-5 inline-flex h-11 items-center gap-2 rounded-xl bg-brand px-8 text-sm font-bold text-brand-foreground transition hover:opacity-90 disabled:opacity-50"
        >
          <Save className="size-4" />
          {saving ? "جارٍ الحفظ..." : "حفظ الإعدادات"}
        </button>
      </section>

      {/* واتساب الذكي */}
      <section className="rounded-2xl border border-border bg-card p-4 shadow-card sm:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-foreground">واتساب الذكي — قوالب الرسائل</h2>
          <span className="rounded-full bg-[#FFFBEB] px-3 py-1 text-xs font-bold text-[#B45309]">
            وضع المحاكاة — بانتظار مفاتيح WhatsApp Cloud API الرسمية
          </span>
        </div>

        {data.templates.length === 0 ? (
          <EmptyBlock label="لا قوالب بعد" />
        ) : (
          <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
            {data.templates.map((t) => (
              <article key={t.id} className="rounded-2xl border border-border bg-[#F8FAF9] p-4">
                <h3 className="text-sm font-bold text-foreground">{t.name}</h3>
                <p className="mt-2 min-h-20 rounded-xl bg-card px-3 py-2 text-sm leading-7 text-foreground border border-border/70">
                  {t.body}
                </p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {t.variables.map((v) => (
                    <code key={v} dir="ltr" className="rounded bg-[#EFF6FF] px-1.5 py-0.5 text-[11px] font-bold text-[#1D4ED8]">
                      {v}
                    </code>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => setTestFor(t)}
                  className="mt-3 inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg bg-brand text-xs font-bold text-brand-foreground transition hover:opacity-90"
                >
                  <Send className="size-3.5" /> إرسال تجريبي
                </button>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* نافذة الإرسال التجريبي */}
      <Modal open={!!testFor} onClose={() => setTestFor(null)} title="إرسال تجريبي — واتساب الذكي">
        {testFor && (
          <div className="space-y-4">
            <Field label="اختر عميلاً محتملاً للمحاكاة">
              <select
                className={inputCls}
                onChange={(e) => {
                  const lead = leads.find((l) => l.id === e.target.value);
                  if (lead) sendTest(testFor, lead.name, lead.projectName ?? undefined);
                }}
                defaultValue=""
              >
                <option value="" disabled>
                  اختر عميلاً...
                </option>
                {leads.map((l) => (
                  <option key={l.id} value={l.id}>{l.name}</option>
                ))}
              </select>
            </Field>
            <div className="rounded-xl bg-[#FFFBEB] px-4 py-3 text-xs leading-6 font-medium text-[#B45309]">
              لن يصل العميل أي رسالة — تُخزَّن رسالة محاكاة في قاعدة البيانات (status=mock) فقط، بانتظار تفعيل
              مفاتيح WhatsApp Cloud API من مالك النظام.
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
