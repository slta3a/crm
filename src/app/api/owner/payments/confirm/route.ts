import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { fail, parseBody, ipFrom } from "@/lib/api";
import { getOwnerSession } from "@/lib/session";
import { logAudit } from "@/lib/audit";
import { PLANS } from "@/lib/pricing";

export const runtime = "nodejs";

const schema = z.object({ id: z.string().min(1) });

/**
 * تأكيد الدفع وتفعيل الاشتراك (يدوي — Human-in-the-Loop):
 * يحدّث باقة المستأجر + تاريخ الانتهاء + يستهلك خصم أول مرة (إن وُجد) +
 * يفتح الرفع/السحب حسب الباقة + ينشئ فاتورة + سجل تدقيق.
 */
export async function POST(request: Request) {
  const owner = await getOwnerSession();
  if (!owner) return fail(401, "لوحة مالك النظام تتطلب تسجيل دخول منفصلاً");

  const body = await request.json().catch(() => null);
  const parsed = parseBody(schema, body);
  if (!parsed.ok) return parsed.res;

  const payment = await db.paymentRequest.findUnique({ where: { id: parsed.data.id } });
  if (!payment) return fail(404, "طلب الدفع غير موجود");
  if (payment.status !== "pending") return fail(400, "تمت معالجة هذا الطلب من قبل");

  const tenant = await db.tenant.findUnique({ where: { id: payment.tenantId } });
  if (!tenant) return fail(404, "الشركة غير موجودة");

  const paidUntil = new Date(Date.now() + payment.months * 30 * 24 * 60 * 60 * 1000);
  const invoiceNumber = `INS-${new Date().getFullYear()}-${String(Date.now()).slice(-6)}`;

  const [updatedTenant, invoice] = await Promise.all([
    db.tenant.update({
      where: { id: tenant.id },
      data: {
        plan: payment.plan,
        paidUntil,
        firstTimeDiscountUsed: true, // خصم المدة لأول مرة فقط — يُستهلك بمجرد منحه
        importExportUsed: 0,
      },
    }),
    db.invoice.create({
      data: {
        tenantId: tenant.id,
        number: invoiceNumber,
        amountEgp: payment.amountEgp,
        description: `تفعيل باقة ${PLANS[payment.plan as keyof typeof PLANS]?.label ?? payment.plan} لمدة ${payment.months} شهر — ${payment.usersCount} مستخدم`,
        status: "paid",
      },
    }),
    db.paymentRequest.update({ where: { id: payment.id }, data: { status: "confirmed" } }),
  ] as const);

  await logAudit({
    tenantId: tenant.id,
    actorName: "مالك النظام",
    action: "تأكيد دفع InstaPay وتفعيل الاشتراك",
    entity: "Tenant",
    entityId: tenant.id,
    before: { plan: tenant.plan, paidUntil: tenant.paidUntil },
    after: { plan: updatedTenant.plan, paidUntil: updatedTenant.paidUntil, invoice: invoiceNumber, amount: payment.amountEgp, ref: payment.refNumber },
    ip: ipFrom(request),
  });

  return NextResponse.json({
    ok: true,
    tenant: { id: updatedTenant.id, plan: updatedTenant.plan, paidUntil: updatedTenant.paidUntil },
    invoice: { number: invoice.number, amountEgp: invoice.amountEgp },
  });
}
