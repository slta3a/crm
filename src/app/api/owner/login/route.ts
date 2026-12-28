import { NextResponse } from "next/server";
import { z } from "zod";
import { fail, parseBody, ipFrom } from "@/lib/api";
import { signOwnerToken, setOwnerCookie } from "@/lib/auth";
import { isBlocked, registerFail, clearKey } from "@/lib/ratelimit";
import { logAudit } from "@/lib/audit";

export const runtime = "nodejs";

const schema = z.object({
  email: z.string().email("بريد إلكتروني غير صحيح"),
  password: z.string().min(1, "كلمة المرور مطلوبة"),
});

/** دخول منفصل تماماً لمالك النظام — كوكي وجلسة مستقلان عن جلسات المستأجرين */
export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const parsed = parseBody(schema, body);
  if (!parsed.ok) return parsed.res;

  const envEmail = process.env.OWNER_EMAIL || "owner@insent.local";
  const envPassword = process.env.OWNER_PASSWORD || "Owner@2026";

  const key = `owner|${ipFrom(request)}`;
  const rl = isBlocked(key, 5);
  if (rl.blocked) {
    return fail(429, `تم تجاوز عدد المحاولات — حاول مجدداً بعد ${Math.ceil(rl.retryInSec / 60)} دقيقة`);
  }

  const emailOk = parsed.data.email.trim().toLowerCase() === envEmail.trim().toLowerCase();
  const passOk = parsed.data.password === envPassword;
  if (!emailOk || !passOk) {
    registerFail(key);
    return fail(401, "بيانات مالك النظام غير صحيحة");
  }

  clearKey(key);
  const token = await signOwnerToken("مالك النظام");
  await logAudit({
    actorName: "مالك النظام",
    action: "تسجيل دخول إلى لوحة مالك النظام",
    entity: "OwnerConsole",
    ip: ipFrom(request),
  });

  const res = NextResponse.json({ ok: true, name: "مالك النظام" });
  setOwnerCookie(res, token);
  return res;
}
