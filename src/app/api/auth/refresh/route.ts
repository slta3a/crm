import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { db } from "@/lib/db";
import { REFRESH_COOKIE, signAccessToken, signRefreshToken, setAuthCookies } from "@/lib/auth";
import { randomId, sha256 } from "@/lib/hash";
import { fail } from "@/lib/api";
import { verifyJwt } from "@/lib/auth";
import type { Role } from "@/lib/constants";

export const runtime = "nodejs";

/** تدوير رمز التجديد (rotating refresh): الرمز القديم يُلغى ويصدر رمز جديد */
export async function POST() {
  const jar = await cookies();
  const raw = jar.get(REFRESH_COOKIE)?.value;
  if (!raw) return fail(401, "لا توجد جلسة صالحة — يرجى تسجيل الدخول");

  const payload = await verifyJwt(raw);
  if (!payload || payload.typ !== "refresh") {
    return fail(401, "انتهت صلاحية الجلسة — يرجى تسجيل الدخول من جديد");
  }

  const row = await db.refreshToken.findFirst({
    where: { tokenHash: sha256(raw), revokedAt: null, expiresAt: { gt: new Date() } },
  });
  if (!row) {
    return fail(401, "انتهت صلاحية الجلسة — يرجى تسجيل الدخول من جديد");
  }
  const user = await db.user.findUnique({ where: { id: row.userId } });
  if (!user || !user.isActive) {
    return fail(401, "انتهت صلاحية الجلسة — يرجى تسجيل الدخول من جديد");
  }

  // التدوير: إصدار رمز جديد وإبطال القديم في نفس الصف (نفس الجلسة)
  const newJti = randomId();
  const newRefresh = await signRefreshToken({ sub: user.id, tid: row.tenantId ?? "", jti: newJti });
  const access = await signAccessToken({
    sub: user.id,
    tid: row.tenantId ?? "",
    role: user.role as Role,
    name: user.name,
    email: user.email,
  });

  await db.refreshToken.update({
    where: { id: row.id },
    data: {
      tokenHash: sha256(newRefresh),
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    },
  });

  const res = NextResponse.json({ ok: true, user: { name: user.name, role: user.role } });
  setAuthCookies(res, { access, refresh: newRefresh });
  return res;
}
