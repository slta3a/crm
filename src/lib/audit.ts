import { db } from "./db";

/** سجل التدقيق — يوثّق: تسجيل الدخول، تعديلات الليدز، الاستيراد/التصدير، الفوترة... */
export async function logAudit(params: {
  tenantId?: string;
  actorId?: string;
  actorName: string;
  action: string;
  entity: string;
  entityId?: string;
  before?: unknown;
  after?: unknown;
  ip?: string;
}): Promise<void> {
  try {
    await db.auditLog.create({
      data: {
        tenantId: params.tenantId ?? null,
        actorId: params.actorId ?? null,
        actorName: params.actorName,
        action: params.action,
        entity: params.entity,
        entityId: params.entityId ?? null,
        before: params.before === undefined ? null : JSON.stringify(params.before),
        after: params.after === undefined ? null : JSON.stringify(params.after),
        ip: params.ip ?? null,
      },
    });
  } catch {
    // لا نُفشل العملية الأصلية بسبب فشل التدقيق
  }
}
