"use client";

import * as React from "react";
import { KeyRound, BarChart3 } from "lucide-react";
import { apiJson } from "@/lib/client";
import { useToast } from "@/components/toast";
import { Modal } from "@/components/Modal";
import { LoadingBlock, EmptyBlock, IntegrationChip } from "@/components/Charts";
import { STATUS_CHIP, type Integration } from "@/config/integrations";
import { egp, num } from "@/lib/format";

interface Campaign {
  id: string;
  channel: string;
  name: string;
  clicks: number;
  leadsCount: number;
  costEgp: number;
}

const CHANNEL_LABEL: Record<string, string> = {
  meta: "Meta / Facebook",
  instagram: "Instagram",
  tiktok: "TikTok",
  whatsapp: "WhatsApp",
};

/** 8) الحملات الإعلانية — موصلات التكامل (بانتظار المفاتيح) + إحصاءات تجريبية */
export default function CampaignsPage() {
  const toast = useToast();
  const [integrations, setIntegrations] = React.useState<Integration[] | null>(null);
  const [campaigns, setCampaigns] = React.useState<Campaign[] | null>(null);
  const [connectFor, setConnectFor] = React.useState<Integration | null>(null);

  React.useEffect(() => {
    apiJson<{ integrations: Integration[]; campaigns: Campaign[] }>("/api/campaigns")
      .then((r) => {
        if (r.error) {
          toast.error(r.error);
          return;
        }
        setIntegrations(r.data!.integrations);
        setCampaigns(r.data!.campaigns);
      })
      .catch(() => toast.error("تعذر تحميل الحملات"));
  }, [toast]);

  if (!integrations || !campaigns) return <LoadingBlock />;

  return (
    <div className="space-y-6">
      {/* بطاقات الموصلات */}
      <section>
        <h2 className="mb-4 text-sm font-bold text-foreground">موصلات مصادر الليدز</h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {integrations.map((i) => {
            const chip = STATUS_CHIP[i.status];
            return (
              <article key={i.id} className="rounded-2xl border border-border bg-card p-4 shadow-card">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-foreground">{i.name}</h3>
                </div>
                <p className="mt-2 min-h-10 text-xs leading-5 text-muted-foreground">{i.descAr}</p>
                <div className="mt-3">
                  <IntegrationChip label={chip.label} bg={chip.bg} fg={chip.fg} />
                </div>
                <button
                  type="button"
                  disabled={i.status !== "live"}
                  onClick={() => setConnectFor(i)}
                  className="mt-4 inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg border border-border bg-[#F4F7F6] px-3 text-xs font-bold text-muted-foreground"
                  title="ربط الحساب — بانتظار مفاتيح الربط من مالك النظام"
                >
                  <KeyRound className="size-3.5" />
                  ربط الحساب
                </button>
              </article>
            );
          })}
        </div>
      </section>

      {/* إحصاءات تجريبية */}
      <section className="rounded-2xl border border-border bg-card shadow-card">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border p-4">
          <h2 className="flex items-center gap-2 text-sm font-bold text-foreground">
            <BarChart3 className="size-4 text-[#0F766E]" />
            إحصاءات الحملات
          </h2>
          <span className="rounded-full bg-[#EFF6FF] px-3 py-1 text-xs font-bold text-[#1D4ED8]">بيانات تجريبية</span>
        </div>
        {campaigns.length === 0 ? (
          <div className="p-6">
            <EmptyBlock label="لا حملات بعد — تُعرض إحصاءات حقيقية بعد ربط الحسابات" />
          </div>
        ) : (
          <div className="overflow-x-auto scroll-thin">
            <table className="w-full min-w-[680px] text-sm">
              <thead>
                <tr className="border-b border-border bg-[#F4F7F6] text-xs text-muted-foreground">
                  <th scope="col" className="px-4 py-3 text-start font-semibold">الحملة</th>
                  <th scope="col" className="px-4 py-3 text-start font-semibold">القناة</th>
                  <th scope="col" className="px-4 py-3 text-center font-semibold">النقرات</th>
                  <th scope="col" className="px-4 py-3 text-center font-semibold">الليدز</th>
                  <th scope="col" className="px-4 py-3 text-center font-semibold">التكلفة</th>
                  <th scope="col" className="px-4 py-3 text-center font-semibold">تكلفة الليد</th>
                </tr>
              </thead>
              <tbody>
                {campaigns.map((c) => {
                  const cpl = c.leadsCount > 0 ? c.costEgp / c.leadsCount : 0;
                  return (
                    <tr key={c.id} className="border-b border-border/60 last:border-0">
                      <td className="px-4 py-3 text-start font-semibold text-foreground">{c.name}</td>
                      <td className="px-4 py-3 text-start text-muted-foreground">{CHANNEL_LABEL[c.channel] ?? c.channel}</td>
                      <td className="px-4 py-3 text-center tabular-nums text-foreground">{num(c.clicks)}</td>
                      <td className="px-4 py-3 text-center tabular-nums text-foreground">{num(c.leadsCount)}</td>
                      <td className="px-4 py-3 text-center tabular-nums text-foreground">{egp(c.costEgp)}</td>
                      <td className="px-4 py-3 text-center tabular-nums text-[#0F766E]">{c.leadsCount > 0 ? egp(cpl) : "—"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <p className="border-t border-border p-3 text-center text-xs text-muted-foreground">
          هذه الإحصاءات محاكية من بيانات تجريبية داخلية — تُستبدل بالأرقام الحقيقية بعد تفعيل مفاتيح الربط.
        </p>
      </section>

      {/* نافذة المفاتيح المطلوبة */}
      <Modal open={!!connectFor} onClose={() => setConnectFor(null)} title={`ربط حساب ${connectFor?.name ?? ""}`}>
        {connectFor && (
          <div className="space-y-4">
            <div className="rounded-xl bg-[#FFFBEB] px-4 py-3 text-xs leading-6 font-medium text-[#B45309]">
              الحساب غير مربوط بعد — هذه هي المفاتيح التي يجب أن يزوّد بها مالك النظام فريق Insent لتفعيل
              التكامل (قرار يدوي — لا يُرسل أي طلب خارجي حالياً):
            </div>
            <ul className="space-y-2">
              {connectFor.requiredKeys.map((k) => (
                <li key={k} className="flex items-center gap-3 rounded-xl border border-border bg-card px-4 py-2.5 text-sm font-semibold text-foreground">
                  <KeyRound className="size-4 text-[#B45309]" />
                  {k}
                </li>
              ))}
            </ul>
            <div className="rounded-xl bg-[#F4F7F6] p-3 text-xs leading-6 text-muted-foreground">
              متغيرات البيئة المقابلة: <span dir="ltr">{connectFor.envVars.join(", ")}</span> — جميعها فارغة في
              .env.example بانتظار التفعيل.
            </div>
            <button
              type="button"
              onClick={() => setConnectFor(null)}
              className="inline-flex h-11 w-full items-center justify-center rounded-xl bg-brand text-sm font-bold text-brand-foreground"
            >
              فهمت — بانتظار مفاتيح الربط
            </button>
          </div>
        )}
      </Modal>
    </div>
  );
}
