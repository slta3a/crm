"use client";

import * as React from "react";
import { apiJson, jsonInit } from "@/lib/client";
import { useToast } from "@/components/toast";
import { LoadingBlock } from "@/components/Charts";
import { WatermarkFromSession, ProtectedArea } from "@/components/Watermark";
import { PIPELINE_STAGES } from "@/lib/constants";
import { egp, egp as money } from "@/lib/format";

interface LeadRow {
  id: string;
  name: string;
  phone: string;
  masked: boolean;
  source: string;
  status: string;
  budget: number | null;
  projectName: string | null;
  assignedName: string | null;
}

/** 4) مراحل البيع — أعمدة مراحل + سحب وإفلات HTML5 + مجاميع القيم */
export default function PipelinePage() {
  const toast = useToast();
  const [leads, setLeads] = React.useState<LeadRow[] | null>(null);
  const [dragId, setDragId] = React.useState<string | null>(null);
  const [overStage, setOverStage] = React.useState<string | null>(null);

  const load = React.useCallback(async () => {
    const r = await apiJson<{ leads: LeadRow[] }>("/api/leads");
    if (r.error) {
      toast.error(r.error);
      setLeads([]);
      return;
    }
    setLeads(r.data!.leads);
  }, [toast]);

  React.useEffect(() => {
    load();
  }, [load]);

  const drop = async (stage: string) => {
    setOverStage(null);
    const id = dragId;
    setDragId(null);
    if (!id) return;
    const current = leads?.find((l) => l.id === id);
    if (current?.status === stage) return;
    const r = await apiJson(`/api/leads/${id}`, jsonInit("PATCH", { status: stage }));
    if (r.error) {
      toast.error(r.error);
      return;
    }
    toast.success(`تم نقل الصفقة إلى مرحلة «${stage}»`);
    await load();
  };

  if (!leads) return <LoadingBlock />;

  return (
    <>
      <WatermarkFromSession />
      <ProtectedArea>
        <div className="mb-4 rounded-xl bg-[#F4F7F6] px-4 py-3 text-xs text-muted-foreground">
          اسحب بطاقة الصفقة وأفلتها على المرحلة التالية لتحديث حالتها فوراً — تُحسب قيمة كل عمود من ميزانيات
          الليدز المخصصة له.
        </div>

        <div className="flex gap-3 overflow-x-auto pb-3 scroll-thin">
          {PIPELINE_STAGES.map((stage) => {
            const items = leads.filter((l) => l.status === stage);
            const sum = items.reduce((s, l) => s + (l.budget ?? 0), 0);
            return (
              <section
                key={stage}
                aria-label={`مرحلة ${stage}`}
                onDragOver={(e) => {
                  e.preventDefault();
                  setOverStage(stage);
                }}
                onDragLeave={() => setOverStage(null)}
                onDrop={(e) => {
                  e.preventDefault();
                  drop(stage);
                }}
                className={`w-64 shrink-0 rounded-2xl border p-3 transition ${
                  overStage === stage ? "border-[#0F766E] bg-[#E6F2F0]" : "border-border bg-card"
                }`}
              >
                <div className="mb-2 flex items-center justify-between gap-2">
                  <span className="text-sm font-bold text-foreground">{stage}</span>
                  <span className="rounded-full bg-[#F1F5F9] px-2 py-0.5 text-xs font-bold tabular-nums text-muted-foreground">
                    {items.length}
                  </span>
                </div>
                <div className="mb-3 rounded-lg bg-[#0F766E]/10 px-3 py-1.5 text-xs font-bold tabular-nums text-[#0F766E]">
                  القيمة: {money(sum)}
                </div>
                <div className="max-h-[56vh] space-y-2 overflow-y-auto scroll-thin">
                  {items.map((l) => (
                    <article
                      key={l.id}
                      draggable
                      onDragStart={() => setDragId(l.id)}
                      onDragEnd={() => setDragId(null)}
                      className={`cursor-grab rounded-xl border border-border bg-card p-3 shadow-sm transition active:cursor-grabbing ${dragId === l.id ? "opacity-40" : ""}`}
                    >
                      <div className="text-sm font-bold text-foreground">{l.name}</div>
                      <div className="mt-1 text-xs text-muted-foreground">{l.projectName ?? "بدون مشروع"}</div>
                      <div className="mt-2 flex items-center justify-between">
                        <span className="text-xs tabular-nums text-muted-foreground" dir="ltr">{l.phone}</span>
                        {l.budget ? <span className="text-xs font-bold tabular-nums text-[#0F766E]">{egp(l.budget)}</span> : null}
                      </div>
                      {l.assignedName && <div className="mt-1 text-[11px] text-muted-foreground">المسؤول: {l.assignedName}</div>}
                    </article>
                  ))}
                  {items.length === 0 && (
                    <div className="rounded-xl border border-dashed border-border/70 p-4 text-center text-xs text-muted-foreground">
                      أفلت صفقة هنا
                    </div>
                  )}
                </div>
              </section>
            );
          })}
        </div>
      </ProtectedArea>
    </>
  );
}
