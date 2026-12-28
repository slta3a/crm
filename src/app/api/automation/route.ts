import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { ok, fail, parseBody, ipFrom } from "@/lib/api";
import { getSession } from "@/lib/session";
import { logAudit } from "@/lib/audit";

export const runtime = "nodejs";

interface WATemplate {
  id: string;
  name: string;
  body: string;
  variables: string[];
}

const DEFAULT_TEMPLATES: WATemplate[] = [
  {
    id: "wa-t1",
    name: "ترحيب بعميل جديد",
    body: "أهلاً {{name}} 👋 معك {{project}} — سعدنا باهتمامك، هل تفضل تحديد موعد معاينة قريباً؟",
    variables: ["{{name}}", "{{project}}"],
  },
  {
    id: "wa-t2",
    name: "تذكير بموعد المعاينة",
    body: "تذكير ل{{name}}: موعد المعاينة في {{project}} غداً — أكد من فضلك.",
    variables: ["{{name}}", "{{project}}"],
  },
  {
    id: "wa-t3",
    name: "متابعة عرض سعر",
    body: "{{name}}، تابعنا بخصوص عرض {{project}} — العرض ساري لنهاية الأسبوع.",
    variables: ["{{name}}", "{{project}}"],
  },
];

async function ensureSettings(tenantId: string) {
  const existing = await db.automationSettings.findUnique({ where: { tenantId } });
  if (existing) return existing;
  return db.automationSettings.create({
    data: {
      tenantId,
      whatsappTemplates: JSON.stringify(DEFAULT_TEMPLATES),
    },
  });
}

export async function GET() {
  const session = await getSession();
  if (!session) return fail(401, "الجلسة غير صالحة — يرجى تسجيل الدخول");

  const settings = await ensureSettings(session.tenantId);
  let templates: WATemplate[] = DEFAULT_TEMPLATES;
  try {
    const parsedT = JSON.parse(settings.whatsappTemplates || "[]");
    if (Array.isArray(parsedT) && parsedT.length > 0) templates = parsedT;
  } catch {
    templates = DEFAULT_TEMPLATES;
  }

  return ok({
    settings: {
      autoDistribute: settings.autoDistribute,
      distributionTime: settings.distributionTime,
      quotaPerUser: settings.quotaPerUser,
      slaHours: settings.slaHours,
      redistributeHours: settings.redistributeHours,
      rules: safeJson(settings.rules),
    },
    templates,
  });
}

function safeJson(s: string): Record<string, unknown> {
  try {
    return JSON.parse(s || "{}");
  } catch {
    return {};
  }
}

const putSchema = z.object({
  autoDistribute: z.boolean().optional(),
  distributionTime: z
    .string()
    .regex(/^\d{2}:\d{2}$/, "صيغة الوقت يجب أن تكون HH:MM")
    .optional(),
  quotaPerUser: z.number().int().min(1).max(500).optional(),
  slaHours: z.number().int().min(1).max(720).optional(),
  redistributeHours: z.number().int().min(1).max(720).optional(),
  rules: z
    .object({
      projectIds: z.array(z.string()).optional(),
      budgetMin: z.number().int().min(0).optional(),
    })
    .optional(),
});

export async function PUT(request: Request) {
  const session = await getSession();
  if (!session) return fail(401, "الجلسة غير صالحة — يرجى تسجيل الدخول");
  if (session.role === "SALES") return fail(403, "تعديل إعدادات الأتمتة متاح لمالك الحساب والمديرين فقط");

  const body = await request.json().catch(() => null);
  const parsed = parseBody(putSchema, body);
  if (!parsed.ok) return parsed.res;

  const before = await ensureSettings(session.tenantId);
  const updated = await db.automationSettings.update({
    where: { tenantId: session.tenantId },
    data: {
      ...(parsed.data.autoDistribute !== undefined ? { autoDistribute: parsed.data.autoDistribute } : {}),
      ...(parsed.data.distributionTime ? { distributionTime: parsed.data.distributionTime } : {}),
      ...(parsed.data.quotaPerUser !== undefined ? { quotaPerUser: parsed.data.quotaPerUser } : {}),
      ...(parsed.data.slaHours !== undefined ? { slaHours: parsed.data.slaHours } : {}),
      ...(parsed.data.redistributeHours !== undefined
        ? { redistributeHours: parsed.data.redistributeHours }
        : {}),
      ...(parsed.data.rules !== undefined ? { rules: JSON.stringify(parsed.data.rules) } : {}),
    },
  });

  await logAudit({
    tenantId: session.tenantId,
    actorId: session.userId,
    actorName: session.name,
    action: "تحديث إعدادات الأتمتة والتوزيع التلقائي",
    entity: "AutomationSettings",
    entityId: updated.id,
    before: { autoDistribute: before.autoDistribute, quotaPerUser: before.quotaPerUser },
    after: { autoDistribute: updated.autoDistribute, quotaPerUser: updated.quotaPerUser },
    ip: ipFrom(request),
  });

  return NextResponse.json({ ok: true });
}
