import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { db } from "@/lib/db";
import { signAccessToken, signRefreshToken, setAuthCookies } from "@/lib/auth";
import { randomId, sha256 } from "@/lib/hash";
import { parseBody, fail, ipFrom } from "@/lib/api";
import { logAudit } from "@/lib/audit";

export const runtime = "nodejs";

const schema = z.object({
  companyName: z.string().min(2, "اسم الشركة مطلوب (حرفان على الأقل)"),
  name: z.string().min(2, "الاسم مطلوب"),
  email: z.string().email("بريد إلكتروني غير صحيح"),
  phone: z.string().min(8, "رقم الهاتف غير صحيح"),
  password: z.string().min(8, "كلمة المرور 8 أحرف على الأقل"),
});

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const parsed = parseBody(schema, body);
  if (!parsed.ok) return parsed.res;
  const { companyName, name, email, phone, password } = parsed.data;
  const ip = ipFrom(request);

  const exists = await db.user.findUnique({ where: { email } });
  if (exists) return fail(400, "البريد الإلكتروني مستخدم بالفعل — جرّب تسجيل الدخول");

  const passwordHash = await bcrypt.hash(password, 10);

  const tenant = await db.tenant.create({
    data: {
      name: companyName,
      plan: "trial",
      trialEndsAt: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
      importExportUsed: 0,
      firstTimeDiscountUsed: false,
      spaceUsedMb: 12.5,
    },
  });

  const user = await db.user.create({
    data: {
      tenantId: tenant.id,
      name,
      email,
      phone,
      role: "SUPER_ADMIN",
      passwordHash,
    },
  });

  await db.automationSettings.create({ data: { tenantId: tenant.id } });

  const jti = randomId();
  const refresh = await signRefreshToken({ sub: user.id, tid: tenant.id, jti });
  const access = await signAccessToken({
    sub: user.id,
    tid: tenant.id,
    role: "SUPER_ADMIN",
    name: user.name,
    email: user.email,
  });

  await db.refreshToken.create({
    data: {
      userId: user.id,
      tenantId: tenant.id,
      tokenHash: sha256(refresh),
      userAgent: request.headers.get("user-agent") ?? null,
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    },
  });

  await logAudit({
    tenantId: tenant.id,
    actorId: user.id,
    actorName: user.name,
    action: "إنشاء حساب شركة جديد (بدء التجربة 14 يوماً)",
    entity: "Tenant",
    entityId: tenant.id,
    after: { company: companyName, plan: "trial" },
    ip,
  });

  const res = NextResponse.json(
    { user: { id: user.id, name: user.name, email: user.email, role: user.role }, tenant: { id: tenant.id, name: tenant.name, plan: tenant.plan } },
    { status: 201 }
  );
  setAuthCookies(res, { access, refresh });
  return res;
}
