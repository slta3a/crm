import { NextResponse } from "next/server";
import { z } from "zod";
import bcrypt from "bcryptjs";
import { db } from "@/lib/db";
import { ok, fail, parseBody, ipFrom } from "@/lib/api";
import { getSession } from "@/lib/session";
import { withTenant } from "@/lib/scope";
import { logAudit } from "@/lib/audit";
import { ROLES } from "@/lib/constants";

export const runtime = "nodejs";

export async function GET() {
  const session = await getSession();
  if (!session) return fail(401, "الجلسة غير صالحة — يرجى تسجيل الدخول");

  const users = await db.user.findMany({
    where: withTenant(session, {}),
    orderBy: [{ role: "asc" }, { name: "asc" }],
  });
  const userMap = new Map(users.map((u) => [u.id, u]));
  const leads = await db.lead.findMany({
    where: withTenant(session, {}),
    select: { assignedTo: true },
  });

  return ok({
    users: users.map((u) => ({
      id: u.id,
      name: u.name,
      email: u.email,
      phone: u.phone,
      role: u.role,
      managerId: u.managerId,
      managerName: u.managerId ? userMap.get(u.managerId)?.name ?? null : null,
      whatsappLink: u.whatsappLink,
      isActive: u.isActive,
      leadsCount: leads.filter((l) => l.assignedTo === u.id).length,
      createdAt: u.createdAt,
    })),
    canManage: session.role === "SUPER_ADMIN",
    managers: users.filter((u) => u.role === "MANAGER" || u.role === "SUPER_ADMIN").map((u) => ({ id: u.id, name: u.name, role: u.role })),
  });
}

const schema = z.object({
  name: z.string().min(2, "الاسم مطلوب"),
  email: z.string().email("بريد إلكتروني غير صحيح"),
  password: z.string().min(8, "كلمة المرور 8 أحرف على الأقل"),
  phone: z.string().min(8, "رقم الهاتف غير صحيح").optional(),
  role: z.enum(["MANAGER", "SALES"], { message: "الدور يجب أن يكون مديراً أو مندوباً" }),
  managerId: z.string().nullable().optional(),
  whatsappLink: z.string().max(300).nullable().optional(),
});

export async function POST(request: Request) {
  const session = await getSession();
  if (!session) return fail(401, "الجلسة غير صالحة — يرجى تسجيل الدخول");
  if (session.role !== "SUPER_ADMIN") return fail(403, "إضافة مستخدمين متاحة لمالك الحساب فقط");

  const body = await request.json().catch(() => null);
  const parsed = parseBody(schema, body);
  if (!parsed.ok) return parsed.res;

  const exists = await db.user.findUnique({ where: { email: parsed.data.email } });
  if (exists) return fail(400, "البريد الإلكتروني مستخدم بالفعل");

  const user = await db.user.create({
    data: {
      ...withTenant(session, {}),
      name: parsed.data.name,
      email: parsed.data.email,
      passwordHash: await bcrypt.hash(parsed.data.password, 10),
      phone: parsed.data.phone ?? null,
      role: parsed.data.role,
      managerId: parsed.data.managerId ?? null,
      whatsappLink: parsed.data.whatsappLink ?? null,
    },
  });

  await logAudit({
    tenantId: session.tenantId,
    actorId: session.userId,
    actorName: session.name,
    action: `إضافة مستخدم جديد (${parsed.data.role})`,
    entity: "User",
    entityId: user.id,
    after: { name: user.name, email: user.email, role: user.role, managerId: user.managerId },
    ip: ipFrom(request),
  });

  return NextResponse.json({ user: { id: user.id, name: user.name, role: user.role } }, { status: 201 });
}
