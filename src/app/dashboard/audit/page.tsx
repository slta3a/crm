"use client";

import * as React from "react";
import { apiJson } from "@/lib/client";
import { useToast } from "@/components/toast";
import { LoadingBlock, EmptyBlock } from "@/components/Charts";
import { fmtDateTime } from "@/lib/format";

interface Log {
  id: string;
  actorName: string;
  action: string;
  entity: string;
  entityId: string | null;
  before: string | null;
  after: string | null;
  ip: string | null;
  createdAt: string;
}

const ENTITY_LABEL: Record<string, string> = {
  Lead: "عميل محتمل",
  Task: "مهمة",
  User: "مستخدم",
  Project: "مشروع",
  Unit: "وحدة",
  Appointment: "موعد",
  Goal: "هدف",
  AutomationSettings: "إعدادات أتمتة",
  Tenant: "بيانات الشركة",
  PaymentRequest: "طلب دفع",
  Invoice: "فاتورة",
  SupportTicket: "تذكرة دعم",
  MockMessage: "رسالة محاكاة",
  OwnerConsole: "لوحة المالك",
  ContactSubmission: "رسالة تواصل",
};

/** 12) سجل التعديلات — تدقيق مفصل على مستوى الهرمية */
export default function AuditPage() {
  const toast = useToast();
  const [logs, setLogs] = React.useState<Log[] | null>(null);
  const [q, setQ] = React.useState("");
  const [entity, setEntity] = React.useState("");

  React.useEffect(() => {
    setLogs(null);
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (entity) params.set("entity", entity);
    apiJson<{ logs: Log[] }>(`/api/audit?${params.toString()}`)
      .then((r) => {
        if (r.error) {
          toast.error(r.error);
          setLogs([]);
          return;
        }
        setLogs(r.data!.logs);
      })
      .catch(() => toast.error("تعذر تحميل السجل"));
  }, [q, entity, toast]);

  return (
    <div className="space-y-4">
      <div className="no-print flex flex-wrap gap-2">
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="بحث في الأفعال/الأسماء..."
          className="h-10 w-56 rounded-lg border border-border bg-card px-3 text-sm outline-none transition focus:border-[#0F766E]"
          aria-label="بحث في سجل التعديلات"
        />
        <select value={entity} onChange={(e) => setEntity(e.target.value)} className="h-10 rounded-lg border border-border bg-card px-3 text-sm" aria-label="تصفية بالنوع">
          <option value="">كل الأنواع</option>
          {Object.entries(ENTITY_LABEL).map(([k, v]) => (
            <option key={k} value={k}>{v}</option>
          ))}
        </select>
        <p className="ms-auto self-center text-xs text-muted-foreground">
          السجل مرئي حسب صلاحيتك: السيلز أفعاله فقط، المدير أفعال فريقه، المالك كل شيء
        </p>
      </div>

      {!logs ? (
        <LoadingBlock />
      ) : logs.length === 0 ? (
        <EmptyBlock label="لا سجلات تطابق الفلاتر" />
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-border bg-card shadow-card scroll-thin">
          <table className="w-full min-w-[900px] text-sm">
            <thead>
              <tr className="border-b border-border bg-[#F4F7F6] text-xs text-muted-foreground">
                <th scope="col" className="px-3 py-3 text-start font-semibold">الوقت</th>
                <th scope="col" className="px-3 py-3 text-start font-semibold">المستخدم</th>
                <th scope="col" className="px-3 py-3 text-start font-semibold">الإجراء</th>
                <th scope="col" className="px-3 py-3 text-start font-semibold">النوع</th>
                <th scope="col" className="px-3 py-3 text-start font-semibold">قبل</th>
                <th scope="col" className="px-3 py-3 text-start font-semibold">بعد</th>
                <th scope="col" className="px-3 py-3 text-start font-semibold">IP</th>
              </tr>
            </thead>
            <tbody>
              {logs.map((l) => (
                <tr key={l.id} className="border-b border-border/60 last:border-0 align-top">
                  <td className="whitespace-nowrap px-3 py-3 text-xs text-muted-foreground">{fmtDateTime(l.createdAt)}</td>
                  <td className="px-3 py-3 text-start font-semibold text-foreground">{l.actorName}</td>
                  <td className="px-3 py-3 text-start text-foreground">{l.action}</td>
                  <td className="px-3 py-3 text-start text-xs text-muted-foreground">{ENTITY_LABEL[l.entity] ?? l.entity}</td>
                  <td dir="ltr" className="max-w-44 truncate px-3 py-3 text-xs text-muted-foreground" title={l.before ?? ""}>
                    {l.before ?? "—"}
                  </td>
                  <td dir="ltr" className="max-w-44 truncate px-3 py-3 text-xs text-muted-foreground" title={l.after ?? ""}>
                    {l.after ?? "—"}
                  </td>
                  <td dir="ltr" className="whitespace-nowrap px-3 py-3 text-xs tabular-nums text-muted-foreground">{l.ip ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
