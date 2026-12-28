import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { fail, ipFrom } from "@/lib/api";
import { getSession } from "@/lib/session";
import { withTenant } from "@/lib/scope";
import { logAudit } from "@/lib/audit";
import { calcPricing } from "@/lib/pricing";

export const runtime = "nodejs";

const schema = z.object({
  plan: z.enum(["basic", "standard", "enterprise"]),
  users: z.coerce.number().int().min(1).max(100000),
  months: z.coerce.number().refine((m) => [1, 6, 12].includes(m), "المدة يجب أن تكون شهراً أو 6 شهور أو سنة"),
  refNumber: z.string().min(4, "الرقم المرجعي مطلوب (من إيصال InstaPay)"),
});

/**
 * إرسال طلب تفعيل اشتراك: يُحسب المبلغ من المحرك الرسمي على الخادم،
 * ويُرفق الإيصال (يُخزَّن محلياً كـ data URL — لا يُرسل لأي جهة خارجية)،
 * ويبقى الطلب "بانتظار تأكيد المالك" حتى يعتمده مالك النظام من لوحة /owner.
 */
export async function POST(request: Request) {
  const session = await getSession();
  if (!session) return fail(401, "الجلسة غير صالحة — يرجى تسجيل الدخول");
  if (session.role !== "SUPER_ADMIN") return fail(403, "إرسال طلبات الاشتراك متاح لمالك الحساب فقط");

  const form = await request.formData().catch(() => null);
  if (!form) return fail(400, "نموذج غير صحيح");

  const raw = {
    plan: String(form.get("plan") ?? ""),
    users: form.get("users"),
    months: form.get("months"),
    refNumber: String(form.get("refNumber") ?? ""),
    note: String(form.get("note") ?? ""),
  };
  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    return fail(400, `بيانات غير صالحة: ${parsed.error.issues[0]?.message ?? ""}`);
  }

  const receipt = form.get("receipt");
  let receiptData: string | null = null;
  if (receipt instanceof File && receipt.size > 0) {
    if (receipt.size > 2 * 1024 * 1024) return fail(400, "حجم الإيصال كبير — الحد 2 ميجابايت");
    const buffer = Buffer.from(await receipt.arrayBuffer());
    receiptData = `data:${receipt.type || "image/jpeg"};base64,${buffer.toString("base64")}`;
  }

  const tenant = await db.tenant.findUnique({ where: { id: session.tenantId } });
  if (!tenant) return fail(404, "الشركة غير موجودة");

  const firstTime = !tenant.firstTimeDiscountUsed;
  const pricing = calcPricing({
    plan: parsed.data.plan,
    users: parsed.data.users,
    months: parsed.data.months,
    firstTimeDiscount: firstTime,
  });

  const request_ = await db.paymentRequest.create({
    data: {
      ...withTenant(session, {}),
      plan: parsed.data.plan,
      months: parsed.data.months,
      usersCount: parsed.data.users,
      amountEgp: pricing.finalTotal,
      refNumber: parsed.data.refNumber,
      receiptData,
      note: raw.note || null,
      status: "pending",
    },
  });

  await logAudit({
    tenantId: session.tenantId,
    actorId: session.userId,
    actorName: session.name,
    action: "إرسال طلب تفعيل اشتراك مع إيصال InstaPay",
    entity: "PaymentRequest",
    entityId: request_.id,
    after: { plan: parsed.data.plan, months: parsed.data.months, amount: pricing.finalTotal, ref: parsed.data.refNumber },
    ip: ipFrom(request),
  });

  return NextResponse.json(
    {
      ok: true,
      paymentRequest: { id: request_.id, amountEgp: request_.amountEgp, status: "بانتظار تأكيد المالك" },
      pricing,
    },
    { status: 201 },
  );
}
