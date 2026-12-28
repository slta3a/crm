import { db } from "@/lib/db";
import { fail, ipFrom } from "@/lib/api";
import { getSession } from "@/lib/session";
import { withTenant } from "@/lib/scope";
import { logAudit } from "@/lib/audit";
import { canUseImportExport, TRIAL_LIMIT_MESSAGE } from "@/lib/pricing";
import { parseCsv } from "@/lib/csv";
import { LEAD_SOURCES } from "@/lib/constants";
import { NextResponse } from "next/server";

export const runtime = "nodejs";

const MAX_ROWS = 500;

export async function POST(request: Request) {
  const session = await getSession();
  if (!session) return fail(401, "الجلسة غير صالحة — يرجى تسجيل الدخول");

  const form = await request.formData().catch(() => null);
  const file = form?.get("file");
  if (!file || !(file instanceof File)) return fail(400, "الرجاء اختيار ملف CSV أولاً");
  const text = await file.text();
  const rows = parseCsv(text);
  if (rows.length < 2) return fail(400, "الملف فارغ أو لا يحتوي بيانات — استخدم النموذج المرفق كمرجع");

  // حد الفترة التجريبية: 2 عمليات رفع/سحب إجمالاً — الثالثة مرفوضة
  const tenant = await db.tenant.findUnique({ where: { id: session.tenantId } });
  if (!tenant) return fail(404, "الشركة غير موجودة");
  const gate = canUseImportExport(tenant);
  if (!gate.ok) return fail(403, TRIAL_LIMIT_MESSAGE);

  const headers = rows[0].map((h) => h.trim().toLowerCase());
  const idx = (names: string[]) => headers.findIndex((h) => names.includes(h));
  const iName = idx(["الاسم", "name"]);
  const iPhone = idx(["الهاتف", "الهاتف/الجوال", "phone", "mobile"]);
  const iSource = idx(["المصدر", "source"]);
  const iProject = idx(["المشروع", "project"]);
  const iBudget = idx(["الميزانية", "budget"]);
  const iNotes = idx(["ملاحظات", "notes"]);

  if (iName < 0 || iPhone < 0) {
    return fail(400, "الأعمدة الإلزامية (الاسم، الهاتف) غير موجودة في الملف");
  }

  let imported = 0;
  let skipped = 0;

  for (const row of rows.slice(1, MAX_ROWS + 1)) {
    const name = (row[iName] ?? "").trim();
    const phone = (row[iPhone] ?? "").replace(/[^\d+]/g, "").trim();
    if (name.length < 2 || phone.length < 8) {
      skipped++;
      continue;
    }
    let source = (iSource >= 0 ? (row[iSource] ?? "").trim() : "") || "يدوي";
    if (!(LEAD_SOURCES as readonly string[]).includes(source)) source = "يدوي";
    const projectCell = iProject >= 0 ? (row[iProject] ?? "").trim() : "";
    let projectId: string | null = null;
    if (projectCell) {
      const project = await db.project.findFirst({ where: withTenant(session, { name: projectCell }) });
      if (project) projectId = project.id;
    }
    const budgetCell = iBudget >= 0 ? (row[iBudget] ?? "").replace(/[^\d]/g, "") : "";
    const notes = iNotes >= 0 ? (row[iNotes] ?? "").trim() : "";

    await db.lead.create({
      data: {
        ...withTenant(session, {}),
        name,
        phone,
        source,
        status: "جديد",
        sentiment: "جديد",
        projectId,
        budget: budgetCell ? parseInt(budgetCell, 10) : null,
        notes: notes || null,
        assignedTo: session.role === "SALES" ? session.userId : null,
      },
    });
    imported++;
  }

  // استهلاك عملية من حد التجربة + التدقيق
  await db.tenant.update({
    where: { id: session.tenantId },
    data: { importExportUsed: { increment: 1 } },
  });

  await logAudit({
    tenantId: session.tenantId,
    actorId: session.userId,
    actorName: session.name,
    action: "استيراد ليدز من ملف CSV",
    entity: "Lead",
    after: { imported, skipped, fileName: file.name },
    ip: ipFrom(request),
  });

  return NextResponse.json({
    ok: true,
    imported,
    skipped,
    remainingTrialOps: Math.max(0, 2 - (gate.used + 1)),
  });
}
