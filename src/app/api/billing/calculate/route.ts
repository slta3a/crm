import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { fail, parseBody } from "@/lib/api";
import { getSession } from "@/lib/session";
import { calcPricing } from "@/lib/pricing";

export const runtime = "nodejs";

const schema = z.object({
  plan: z.enum(["basic", "standard", "enterprise"]),
  users: z.number().int().min(1).max(100000),
  months: z.union([z.literal(1), z.literal(6), z.literal(12)]),
});

/** حساب السعر من المحرك الرسمي (نفس الدالة المستخدمة في الواجهة) */
export async function POST(request: Request) {
  const session = await getSession();
  if (!session) return fail(401, "الجلسة غير صالحة — يرجى تسجيل الدخول");

  const body = await request.json().catch(() => null);
  const parsed = parseBody(schema, body);
  if (!parsed.ok) return parsed.res;

  const tenant = await db.tenant.findUnique({ where: { id: session.tenantId } });
  const firstTime = tenant ? !tenant.firstTimeDiscountUsed : true;

  const result = calcPricing({
    plan: parsed.data.plan,
    users: parsed.data.users,
    months: parsed.data.months,
    firstTimeDiscount: firstTime,
  });

  return NextResponse.json({ result, firstTimeDiscountEligible: firstTime });
}
