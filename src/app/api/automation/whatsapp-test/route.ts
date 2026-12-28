import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { fail, parseBody, ipFrom } from "@/lib/api";
import { getSession } from "@/lib/session";
import { withTenant } from "@/lib/scope";
import { logAudit } from "@/lib/audit";

export const runtime = "nodejs";

const schema = z.object({
  templateId: z.string().min(1, "القالب مطلوب"),
  toName: z.string().min(2, "اسم المستلم مطلوب"),
  projectName: z.string().optional(),
});

/**
 * إرسال تجريبي (MOCK) لقالب واتساب — لا تُرسل رسالة حقيقية:
 * يُخزَّن صف MockMessage بحالة mock، وينتظر تفعيل WhatsApp Cloud API
 * بتزويد مفاتيح الربط من مالك النظام.
 */
export async function POST(request: Request) {
  const session = await getSession();
  if (!session) return fail(401, "الجلسة غير صالحة — يرجى تسجيل الدخول");

  const body = await request.json().catch(() => null);
  const parsed = parseBody(schema, body);
  if (!parsed.ok) return parsed.res;

  const settings = await db.automationSettings.findUnique({ where: { tenantId: session.tenantId } });
  let templates: { id: string; name: string; body: string }[] = [];
  try {
    templates = JSON.parse(settings?.whatsappTemplates || "[]");
  } catch {
    templates = [];
  }
  const tpl = templates.find((t) => t.id === parsed.data.templateId);
  if (!tpl) return fail(404, "القالب غير موجود");

  const rendered = tpl.body
    .replaceAll("{{name}}", parsed.data.toName)
    .replaceAll("{{project}}", parsed.data.projectName || "المشروع المعروض");

  const message = await db.mockMessage.create({
    data: {
      ...withTenant(session, {}),
      channel: "whatsapp",
      toName: parsed.data.toName,
      body: rendered,
      status: "mock",
    },
  });

  await logAudit({
    tenantId: session.tenantId,
    actorId: session.userId,
    actorName: session.name,
    action: `إرسال تجريبي لقالب واتساب «${tpl.name}» (وضع المحاكاة)`,
    entity: "MockMessage",
    entityId: message.id,
    after: { to: parsed.data.toName, body: rendered },
    ip: ipFrom(request),
  });

  return NextResponse.json({
    ok: true,
    message: { id: message.id, body: rendered, status: "mock", note: "وضع المحاكاة — بانتظار مفاتيح WhatsApp Cloud API الرسمية" },
  });
}
