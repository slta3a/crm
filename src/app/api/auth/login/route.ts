import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { db } from "@/lib/db";
import { signAccessToken, signRefreshToken, setAuthCookies } from "@/lib/auth";
import { randomId, sha256 } from "@/lib/hash";
import { parseBody, fail, ipFrom } from "@/lib/api";
import { isBlocked, registerFail, clearKey } from "@/lib/ratelimit";
import { logAudit } from "@/lib/audit";
import type { Role } from "@/lib/constants";

export const runtime = "nodejs";

const schema = z.object({
  email: z.string().email("بريد إلكتروني غير صحيح"),
  password: z.string().min(1, "كلمة المرور مطلوبة"),
});

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const parsed = parseBody(schema, body);
  if (!parsed.ok) return parsed.res;
  const { email, password } = parsed.data;
  const ip = ipFrom(request);
  const key = `${email}|${ip}`;

  // حد المحاولات: 5 محاولات فاشلة / 15 دقيقة لكل بريد+IP
  const rl = isBlocked(key, 5);
  if (rl.blocked) {
    return fail(429, `تم تجاوز عدد المحاولات المسموح بها — حاول مجدداً بعد ${Math.ceil(rl.retryInSec / 60)} دقيقة`);
  }

  const user = await db.user.findUnique({ where: { email } });
  if (!user || !user.isActive) {
    registerFail(key);
    return fail(401, "بيانات الدخول غير صحيحة");
  }

  const tenant = await db.tenant.findUnique({ where: { id: user.tenantId } });
  if (!tenant) {
    registerFail(key);
    return fail(401, "بيانات الدخول غير صحيحة");
  }

  const valid = await bcrypt.compare(password, user.passwordHash);
  if (!valid) {
    registerFail(key);
    return fail(401, "بيانات الدخول غير صحيحة");
  }

  clearKey(key);

  const jti = randomId();
  const refresh = await signRefreshToken({ sub: user.id, tid: user.tenantId, jti });
  const access = await signAccessToken({
    sub: user.id,
    tid: user.tenantId,
    role: user.role as Role,
    name: user.name,
    email: user.email,
  });

  await db.refreshToken.create({
    data: {
      userId: user.id,
      tenantId: user.tenantId,
      tokenHash: sha256(refresh),
      userAgent: request.headers.get("user-agent") ?? null,
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    },
  });

  await logAudit({
    tenantId: user.tenantId,
    actorId: user.id,
    actorName: user.name,
    action: "تسجيل دخول",
    entity: "User",
    entityId: user.id,
    ip,
  });

  const res = NextResponse.json({
    user: { id: user.id, name: user.name, email: user.email, role: user.role },
    tenant: { id: user.tenantId, name: tenant.name, plan: tenant.plan },
  });
  setAuthCookies(res, { access, refresh });
  return res;
}
