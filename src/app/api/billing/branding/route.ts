import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { fail, parseBody, ipFrom } from "@/lib/api";
import { getSession } from "@/lib/session";
import { logAudit } from "@/lib/audit";

export const runtime = "nodejs";

const schema = z.object({
  locale: z.enum(["ar", "en"]).optional(),
  brandingLogo: z
    .string()
    .startsWith("data:image/", "يجب أن يكون ملف صورة")
    .max(3 * 1024 * 1024, "حجم الشعار كبير — الحد 3 ميجابايت")
    .nullable()
    .optional(),
});

/** تخصيص البرنامج: شعار الشركة + اللغة الافتراضية للفريق */
export async function POST(request: Request) {
  const session = await getSession();
  if (!session) return fail(401, "الجلسة غير صالحة — يرجى تسجيل الدخول");
  if (session.role !== "SUPER_ADMIN") return fail(403, "تخصيص البرنامج متاح لمالك الحساب فقط");

  const body = await request.json().catch(() => null);
  const parsed = parseBody(schema, body);
  if (!parsed.ok) return parsed.res;

  const tenant = await db.tenant.findUnique({ where: { id: session.tenantId } });
  if (!tenant) return fail(404, "الشركة غير موجودة");

  const updated = await db.tenant.update({
    where: { id: tenant.id },
    data: {
      ...(parsed.data.locale ? { locale: parsed.data.locale } : {}),
      ...(parsed.data.brandingLogo !== undefined ? { brandingLogo: parsed.data.brandingLogo } : {}),
    },
  });

  await logAudit({
    tenantId: session.tenantId,
    actorId: session.userId,
    actorName: session.name,
    action: "تحديث تخصيص البرنامج (الشعار/اللغة)",
    entity: "Tenant",
    entityId: tenant.id,
    before: { locale: tenant.locale, hasLogo: Boolean(tenant.brandingLogo) },
    after: { locale: updated.locale, hasLogo: Boolean(updated.brandingLogo) },
    ip: ipFrom(request),
  });

  return NextResponse.json({ ok: true, locale: updated.locale, hasLogo: Boolean(updated.brandingLogo) });
}
