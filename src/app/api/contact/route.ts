import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { parseBody, ipFrom } from "@/lib/api";
import { logAudit } from "@/lib/audit";
import { COMPANY_FIELDS, EMPLOYEE_RANGES } from "@/lib/constants";

export const runtime = "nodejs";

const schema = z.object({
  name: z.string().max(120).optional(),
  email: z.string().email("البريد الإلكتروني مطلوب بشكل صحيح"),
  phone: z.string().min(8, "رقم الهاتف مطلوب (8 أرقام على الأقل)"),
  company: z.string().max(160).optional(),
  field: z.string().max(60).optional(),
  employees: z.string().max(20).optional(),
  message: z.string().max(2000).optional(),
});

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const parsed = parseBody(schema, body);
  if (!parsed.ok) return parsed.res;
  const d = parsed.data;

  const submission = await db.contactSubmission.create({
    data: {
      name: d.name ?? null,
      email: d.email,
      phone: d.phone,
      company: d.company ?? null,
      field: d.field ?? null,
      employees: d.employees ?? null,
      message: d.message ?? null,
      emailStatus: "queued_mock",
    },
  });

  // إدراج وظيفة بريد وهمية (stubbed email job): صف قاعدة بيانات + سطر سجل فقط.
  // لا يُرسل أي بريد حقيقي في هذه النسخة (بانتظار مفاتيح Gmail من مالك النظام).
  console.log(
    `[MOCK EMAIL QUEUED] contact submission id=${submission.id} → ${d.email} (status=queued_mock, no real email sent)`
  );
  await logAudit({
    actorName: "زائر الموقع",
    action: "رسالة تواصل جديدة من صفحة الهبوط",
    entity: "ContactSubmission",
    entityId: submission.id,
    after: { email: d.email, phone: d.phone },
    ip: ipFrom(request),
  });

  return NextResponse.json(
    { ok: true, message: "تم استلام رسالتك — سيتواصل معك فريق Insent" },
    { status: 201 },
  );
}
