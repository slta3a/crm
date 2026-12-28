import { db } from "./db";
import type { Session } from "./session";

/**
 * ============================================================
 * نقطة التحقق الوحيدة (choke point) لعزل بيانات المستأجرين:
 * كل استعلام على مستوى الـ API يجب أن يمر عبر withTenant()
 * لحقن tenantId من الجلسة — لا يُكتب tenantId يدوياً في أي مكان آخر.
 * ============================================================
 */
export function withTenant<T extends object>(session: Session, where?: T): T & { tenantId: string } {
  return { ...(where ?? ({} as T)), tenantId: session.tenantId } as T & { tenantId: string };
}

/**
 * معرّفات المستخدمين الذين يُسمح للجلسة الحالية برؤية بياناتهم
 * (هرمية الصلاحيات): المالك = كل الفريق، المدير = فريقه، السيلز = نفسه فقط.
 */
export async function visibleUserIds(session: Session): Promise<string[]> {
  if (session.role === "SUPER_ADMIN") {
    const users = await db.user.findMany({
      where: { tenantId: session.tenantId },
      select: { id: true },
    });
    return users.map((u) => u.id);
  }
  if (session.role === "MANAGER") {
    const team = await db.user.findMany({
      where: { tenantId: session.tenantId, OR: [{ id: session.userId }, { managerId: session.userId }] },
      select: { id: true },
    });
    return team.map((u) => u.id);
  }
  return [session.userId];
}

/** مستخدمو الفريق (للتعيين والاختيار) حسب الصلاحية */
export async function assignableUsers(session: Session) {
  const ids = await visibleUserIds(session);
  const users = await db.user.findMany({
    where: { tenantId: session.tenantId, isActive: true, id: { in: ids } },
    select: { id: true, name: true, role: true },
    orderBy: { name: "asc" },
  });
  return users;
}
