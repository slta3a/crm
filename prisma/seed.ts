/**
 * Insent CRM 2026 — Seed
 * شركة الأفق للتسويق العقاري (تجربة كاملة بكل البيانات) + شركة ثانية قرب انتهاء الاشتراك
 * + طلب دفع معلق بإيصال نموذجي + سجلات تدقيق.
 */
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const db = new PrismaClient();

async function main() {
  console.log("🚀 بدء تعبئة البيانات التجريبية...");

  const pass = await bcrypt.hash("Demo@2026", 10);

  // ============ المستأجر الأول: شركة الأفق ============
  const tenant = await db.tenant.create({
    data: {
      name: "شركة الأفق للتسويق العقاري",
      plan: "trial",
      trialEndsAt: new Date(Date.now() + 13 * 24 * 60 * 60 * 1000),
      importExportUsed: 0,
      firstTimeDiscountUsed: false,
      spaceUsedMb: 86.4,
    },
  });

  const admin = await db.user.create({
    data: {
      tenantId: tenant.id,
      name: "أحمد الأفق",
      email: "admin@demo.insent",
      passwordHash: pass,
      phone: "01000000001",
      role: "SUPER_ADMIN",
    },
  });
  const manager = await db.user.create({
    data: {
      tenantId: tenant.id,
      name: "منى عبد الرحمن",
      email: "manager@demo.insent",
      passwordHash: pass,
      phone: "01000000002",
      role: "MANAGER",
      managerId: admin.id,
      whatsappLink: "https://wa.me/201000000002",
    },
  });
  const sales2 = await db.user.create({
    data: {
      tenantId: tenant.id,
      name: "سالم جمال",
      email: "sales2@demo.insent",
      passwordHash: pass,
      phone: "01000000004",
      role: "SALES",
      managerId: manager.id,
      whatsappLink: "https://wa.me/201000000004",
    },
  });
  const sales = await db.user.create({
    data: {
      tenantId: tenant.id,
      name: "كريم مصطفى",
      email: "sales@demo.insent",
      passwordHash: pass,
      phone: "01000000003",
      role: "SALES",
      managerId: manager.id,
      whatsappLink: "https://wa.me/201000000003",
    },
  });

  // ============ المشاريع والوحدات ============
  const p1 = await db.project.create({
    data: {
      tenantId: tenant.id,
      name: "كمبوند الأفق هايتس",
      location: "التجمع الخامس — القاهرة الجديدة",
      description: "كمبوند سكني متكامل بوحدات متنوعة وخدمات متكاملة",
    },
  });
  const p2 = await db.project.create({
    data: {
      tenantId: tenant.id,
      name: "برج النيل بيزنس",
      location: "وسط البلد — القاهرة",
      description: "برج إداري بمكاتب مجهزة وإطلالة نيلية",
    },
  });
  const p3 = await db.project.create({
    data: {
      tenantId: tenant.id,
      name: "باي فرونت الساحل",
      location: "الساحل الشمالي — كيلو 190",
      description: "شاليهات فيلا بإطلالة بحرية مباشرة",
    },
  });

  const units: { projectId: string; code: string; type: string; price: number; area: number; status: string }[] = [];
  const unitDefs: [string, string, number][] = [
    ["A-101", "شقة", 120],
    ["A-102", "شقة", 135],
    ["A-201", "دوبلكس", 220],
    ["V-301", "فيلا", 350],
    ["A-103", "شقة", 110],
    ["B-501", "مكتب", 80],
    ["B-502", "مكتب", 95],
    ["B-601", "محل", 60],
    ["C-701", "فيلا", 300],
    ["C-702", "شقة", 105],
  ];
  for (const [code, type, area] of unitDefs) {
    const projectId = code.startsWith("A") ? p1.id : code.startsWith("B") ? p2.id : p3.id;
    const price = area * (code.startsWith("B") ? 45000 : 25000);
    const status = Math.random() > 0.85 ? (Math.random() > 0.5 ? "محجوز" : "مباع") : "متاح";
    units.push({ projectId, code, type, price, area, status });
  }
  for (const u of units) {
    await db.unit.create({ data: { tenantId: tenant.id, ...u } });
  }

  // ============ 30 ليد عربي واقعي ============
  const names = [
    "محمود السيد", "نورهان عادل", "طارق حسن", "داليا إبراهيم", "أيمن فتحي",
    "سلمى جاد", "حسام الدين علي", "مريم طلعت", "عمر الشاذلي", "هند بركات",
    "يوسف نبيل", "أمنية صابر", "خالد منصور", "رانيا سمير", "شريف عادل",
    "بسمة حلمي", "معتز عبد العال", "ندى فؤاد", "عمرو الشريف", "غادة ثابت",
    "فادي رمضان", "لبنى مرعي", "هاني مجدي", "صابرين الحديدي", "وليد عزمي",
    "إيمان راضي", "مصطفى قنديل", "رهف النجار", "زياد الديب", "أكرم بهجت",
  ];
  const statuses = [
    "جديد", "تم التواصل", "مؤهل", "غير مؤهل", "متابعة",
    "معاينة", "حجز", "تعاقد", "مرفوض",
  ];
  const sources = ["Facebook", "Instagram", "TikTok", "WhatsApp", "Meta", "يدوي"];
  const sentiments = ["مهتم", "غير مهتم", "محايد", "جديد"];
  const projectNames = [p1, p2, p3];
  const assignees = [sales, sales2, manager, admin];

  const now = Date.now();
  const leads = [];
  for (let i = 0; i < 30; i++) {
    const status = statuses[i % statuses.length];
    const source = sources[i % sources.length];
    const project = projectNames[i % 3];
    const assignee = i % 10 === 9 ? null : assignees[i % 4];
    const sentiment =
      status === "تعاقد" || status === "حجز" ? "مهتم"
      : status === "مرفوض" || status === "غير مؤهل" ? "غير مهتم"
      : status === "جديد" ? "جديد"
      : sentiments[i % 4];
    const createdAt = new Date(now - (i * 31 + 12) * 60 * 60 * 1000);
    const hasContacted = status !== "جديد";
    const lead = await db.lead.create({
      data: {
        tenantId: tenant.id,
        name: names[i],
        phone: `0100${String(10000000 + i * 7331).padStart(8, "0")}`.slice(0, 11),
        source,
        status,
        sentiment,
        budget: [1_200_000, 2_500_000, 900_000, 3_800_000, 1_750_000, 5_200_000][i % 6],
        projectId: project.id,
        assignedTo: assignee?.id ?? null,
        notes:
          i % 3 === 0
            ? "طلب تفاصيل أنظمة السداد والتشطيب"
            : i % 3 === 1
              ? "مهتم بمعاينة وحدة بإطلالة مميزة"
              : "يفضل التواصل بعد الخامسة مساءً",
        interactions: hasContacted ? 1 + (i % 5) : 0,
        responseMinutes: hasContacted ? 8 + ((i * 13) % 180) : null,
        lastContactAt: hasContacted ? new Date(now - (i * 5 + 3) * 60 * 60 * 1000) : null,
        createdAt,
      },
    });
    leads.push(lead);
  }

  // ============ المهام ============
  const taskDefs: [string, number, number, boolean][] = [
    ["الرد على استفسارات وحدة A-201", -3, 1, false],
    ["تجهيز عرض سعر لكمبوند الأفق", -1, 1, false],
    ["الاتصال بعملاء المتابعة", 0, 1, false],
    ["تحديث بيانات ليدز تيك توك", 0, 1, false],
    ["تأكيد موعد معاينة برج النيل", 1, 1, false],
    ["مراجعة عقود الحجز", 2, 1, false],
    ["متابعة الليدز غير المتواصل معها", -5, 1, false],
    ["إعداد تقرير المصادر الأسبوعي", 0, 1, true],
  ];
  for (const [title, dayOffset, hour, done] of taskDefs) {
    await db.task.create({
      data: {
        tenantId: tenant.id,
        title,
        leadId: leads[Math.abs(dayOffset) % leads.length].id,
        assigneeId: sales.id,
        dueAt: new Date(now + dayOffset * 24 * 60 * 60 * 1000 + hour * 60 * 60 * 1000),
        done,
      },
    });
  }

  // ============ المواعيد ============
  const apptTypes = ["معاينة", "متابعة", "تذكير"];
  const leadByStatus = new Map<string, typeof leads>();
  for (const l of leads) {
    leadByStatus.set(l.status, [...(leadByStatus.get(l.status) ?? []), l]);
  }
  for (let i = 0; i < 10; i++) {
    const type = apptTypes[i % 3];
    const pool = leadByStatus.get(type === "معاينة" ? "معاينة" : "متابعة") ?? leads;
    const day = 3 + i * 2;
    await db.appointment.create({
      data: {
        tenantId: tenant.id,
        title:
          type === "معاينة" ? `معاينة وحدة ${units[i % units.length].code}` : type === "متابعة" ? `متابعة ${pool[i % pool.length].name}` : `تذكير بموعد ${pool[i % pool.length].name}`,
        type,
        leadId: pool[i % pool.length].id,
        at: new Date(now + day * 24 * 60 * 60 * 1000 + (10 + i) * 60 * 60 * 1000),
        createdBy: manager.id,
      },
    });
  }

  // ============ الحملات (إحصاءات تجريبية) ============
  const campaignDefs: [string, string, number, number, number][] = [
    ["meta", "حملة ريسبونسيف — تجمع الخامس", 1240, 38, 5800],
    ["meta", "حملة ليدز — برج النيل", 860, 24, 3600],
    ["instagram", "ستوري ريلز — كمبوند الأفق", 2100, 31, 4100],
    ["instagram", "ريلز — وحدات جاهزة", 1450, 19, 2600],
    ["tiktok", "فيديوهات مشاهدة — الساحل", 3100, 42, 5200],
    ["tiktok", "تحدٍ — جولة داخل الوحدات", 2800, 27, 3300],
    ["whatsapp", "رسائل جماعية — قوائم القدماء", 0, 16, 900],
    ["whatsapp", "قوالب متابعة — حجوزات", 0, 9, 500],
  ];
  for (const [channel, name, clicks, leadsCount, cost] of campaignDefs) {
    await db.campaign.create({
      data: { tenantId: tenant.id, channel, name, clicks, leadsCount, costEgp: cost, isMock: true },
    });
  }

  // ============ إعدادات الأتمتة + قوالب واتساب ============
  const templates = [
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
  await db.automationSettings.create({
    data: {
      tenantId: tenant.id,
      autoDistribute: true,
      distributionTime: "09:00",
      quotaPerUser: 10,
      slaHours: 24,
      redistributeHours: 48,
      rules: "{}",
      whatsappTemplates: JSON.stringify(templates),
    },
  });

  // ============ الأهداف ============

  const monthStart = new Date();
  monthStart.setDate(1);
  const monthEnd = new Date(monthStart.getFullYear(), monthStart.getMonth() + 1, 0);

  const goals = await db.$transaction([
    db.goal.create({
      data: {
        tenantId: tenant.id,
        userId: sales.id,
        scope: "individual",
        type: "calls",
        target: 150,
        periodStart: monthStart,
        periodEnd: monthEnd,
      },
    }),
    db.goal.create({
      data: {
        tenantId: tenant.id,
        userId: sales2.id,
        scope: "individual",
        type: "viewings",
        target: 12,
        periodStart: monthStart,
        periodEnd: monthEnd,
      },
    }),
    db.goal.create({
      data: {
        tenantId: tenant.id,
        userId: manager.id,
        scope: "individual",
        type: "sales",
        target: 5,
        periodStart: monthStart,
        periodEnd: monthEnd,
      },
    }),
    db.goal.create({
      data: {
        tenantId: tenant.id,
        scope: "team",
        type: "calls",
        target: 500,
        periodStart: monthStart,
        periodEnd: monthEnd,
      },
    }),
    db.goal.create({
      data: {
        tenantId: tenant.id,
        scope: "team",
        type: "sales",
        target: 20,
        periodStart: monthStart,
        periodEnd: monthEnd,
      },
    }),
  ]);
  console.log(`✔ ${goals.length} أهداف`);

  // ============ نصوص مكالمات تجريبية مع اعتراضات ============
  const transcripts: [string, string[], string | null][] = [
    ["العميل: السلام عليكم، شوفت الإعلان بتاع كمبوند الأفق. السعر إيه؟\nالمندوب: تتفضل، الشقق تبدأ من 1.2 مليون وأنظمة سداد لمدة 7 سنوات.\nالعميل: السعر شايفه عالي شوية، والمقدم ممكن يقل؟", ["السعر", "المقدم"], "اعتراض سعر ومقدم — يُقترح عرض دخول ميسّر"],
    ["العميل: الموقع بعيد عن المدارس؟\nالمندوب: فيه مدرسة دولية على بعد 5 دقائق فقط.\nالعميل: طيب فترة السداد كام سنة؟", ["الموقع", "فترة السداد"], null],
    ["العميل: عايز أعرف تفاصيل آخر عن وحدة فيلات الساحل، المقدم كام وإيه أنظمة التقسيط؟", ["المقدم", "فترة السداد"], null],
    ["العميل: السعر بالنسبة للمتر مينفعش، الحاجة الوحيدة اللي هتقنعني مكانها محدودش\nالمندوب: الوحدة دي إطلالة بحر مباشرة، وده بفرق في القيمة", ["السعر", "الموقع"], "العميل حساس للسعر — اقتراح وحدة أصغر"],
    ["العميل: بفكر في الاستثمار، فترة السداد طويلة ممكن؟\nالمندوب: عندنا 10 سنين بنسبة ثابتة", ["فترة السداد"], null],
    ["العميل: قريب من محل شغلي؟\nالمندوب: وسط البلد على بعد ربع ساعة\nالعميل: تمام، اشحنلي التفاصيل", ["الموقع"], null],
  ];
  for (let i = 0; i < transcripts.length; i++) {
    const [transcript, tags, summary] = transcripts[i];
    await db.callLog.create({
      data: {
        tenantId: tenant.id,
        leadId: leads[i * 4].id,
        userId: [sales, sales2, manager][i % 3].id,
        durationSec: 90 + i * 37,
        transcript,
        objectionTags: JSON.stringify(tags),
        summary,
        isMock: true,
      },
    });
  }

  // ============ فاتورة نموذجية (مؤرشفة) ============
  await db.invoice.create({
    data: {
      tenantId: tenant.id,
      number: "INS-2026-000001",
      amountEgp: 0,
      description: "فترة تجريبية 14 يوماً — بدون رسوم",
      status: "paid",
    },
  });

  // ============ سجل تدقيق نموذجي ============
  await db.auditLog.createMany({
    data: [
      {
        tenantId: tenant.id,
        actorId: admin.id,
        actorName: "أحمد الأفق",
        action: "إنشاء حساب الشركة وبدء الفترة التجريبية",
        entity: "Tenant",
        entityId: tenant.id,
        after: JSON.stringify({ name: "شركة الأفق للتسويق العقاري", plan: "trial" }),
        ip: "41.79.2.14",
      },
      {
        tenantId: tenant.id,
        actorId: manager.id,
        actorName: "منى عبد الرحمن",
        action: "استيراد دفعة ليدز من حملة فيسبوك",
        entity: "Lead",
        after: JSON.stringify({ imported: 12 }),
        ip: "41.79.2.19",
      },
      {
        tenantId: tenant.id,
        actorId: sales.id,
        actorName: "كريم مصطفى",
        action: "تغيير حالة الليد إلى «معاينة»",
        entity: "Lead",
        before: JSON.stringify({ status: "متابعة" }),
        after: JSON.stringify({ status: "معاينة" }),
        ip: "41.79.2.31",
      },
    ],
  });

  // ============ المستأجر الثاني: قرب انتهاء الاشتراك ============
  const tenant2 = await db.tenant.create({
    data: {
      name: "مجموعة الفيصل للاستثمار العقاري",
      plan: "standard",
      paidUntil: new Date(now + 5 * 24 * 60 * 60 * 1000),
      importExportUsed: 0,
      firstTimeDiscountUsed: true,
      spaceUsedMb: 412.8,
    },
  });
  const admin2 = await db.user.create({
    data: {
      tenantId: tenant2.id,
      name: "فهد الفيصل",
      email: "fahad@demo2.insent",
      passwordHash: pass,
      phone: "01100000001",
      role: "SUPER_ADMIN",
    },
  });
  const m2 = await db.user.create({
    data: { tenantId: tenant2.id, name: "لمياء حسني", email: "lamia@demo2.insent", passwordHash: pass, phone: "01100000002", role: "MANAGER", managerId: admin2.id },
  });
  await db.user.create({
    data: { tenantId: tenant2.id, name: "شادي رفعت", email: "shady@demo2.insent", passwordHash: pass, phone: "01100000003", role: "SALES", managerId: m2.id },
  });
  const p4 = await db.project.create({
    data: { tenantId: tenant2.id, name: "الفيصل ريزيدنس", location: "الشيخ زايد" },
  });
  for (const [code, price] of [["R-01", 1800000], ["R-02", 1950000], ["R-03", 2100000]] as [string, number][]) {
    await db.unit.create({ data: { tenantId: tenant2.id, projectId: p4.id, code, type: "شقة", price, area: 140, status: "متاح" } });
  }
  for (let i = 0; i < 8; i++) {
    await db.lead.create({
      data: {
        tenantId: tenant2.id,
        name: ["هالة رفعت", "عابد شاهين", "جنى حمود", "رامي مختار", "سميحة نصار", "نادر قدري", "علا لبيب", "فرح أنيس"][i],
        phone: `0111${String(20000000 + i * 131).padStart(8, "0")}`.slice(0, 11),
        source: ["Facebook", "Instagram", "WhatsApp", "Meta"][i % 4],
        status: ["جديد", "تم التواصل", "مؤهل", "متابعة"][i % 4],
        sentiment: "مهتم",
        budget: 2_000_000 + i * 100_000,
        projectId: p4.id,
        assignedTo: i % 2 === 0 ? admin2.id : m2.id,
        interactions: i,
        lastContactAt: i % 2 === 0 ? new Date(now - i * 3600_000) : null,
      },
    });
  }
  await db.automationSettings.create({ data: { tenantId: tenant2.id, whatsappTemplates: JSON.stringify(templates) } });
  await db.invoice.create({
    data: {
      tenantId: tenant2.id,
      number: "INS-2026-000002",
      amountEgp: 10080,
      description: "باقة 12 مستخدماً — 12 شهر (بخصم أول مرة 20%)",
      status: "paid",
    },
  });
  await db.auditLog.create({
    data: {
      tenantId: tenant2.id,
      actorId: admin2.id,
      actorName: "مالك النظام",
      action: "تأكيد دفع InstaPay وتفعيل الاشتراك (standard)",
      entity: "Tenant",
      entityId: tenant2.id,
      before: JSON.stringify({ plan: "trial" }),
      after: JSON.stringify({ plan: "standard", months: 12 }),
      ip: "197.35.9.4",
    },
  });

  // ============ طلب دفع معلق بإيصال نموذجي ============
  // (PNG صغير مُضمّن كـ data URL — 1x1 شفاف غير كافٍ، ننشئ إيصالاً بسيطاً)
  const sampleReceipt = makeSampleReceiptPng();
  await db.paymentRequest.create({
    data: {
      tenantId: tenant.id,
      plan: "standard",
      months: 12,
      usersCount: 12,
      amountEgp: 9600,
      refNumber: "INS-REF-2026-0142",
      receiptData: sampleReceipt,
      note: "تحويل InstaPay من حساب الشركة — بانتظار المراجعة",
      status: "pending",
    },
  });

  console.log("✅ اكتملت التعبئة:");
  console.log("   - المستأجر 1: شركة الأفق للتسويق العقاري (تجربة 14 يوماً) + 30 ليد + 3 مندوبين");
  console.log("   - المستأجر 2: مجموعة الفيصل (اشتراك standard ينتهي خلال 5 أيام — لتنبيهات التجديد)");
  console.log("   - طلب دفع معلق بإيصال نموذجي لتجربة زر «تأكيد الدفع» في لوحة المالك");
  console.log("\n🔑 حسابات الدخول التجريبية (كلمة المرور Demo@2026):");
  console.log("   admin@demo.insent (مالك) / manager@demo.insent (مدير) / sales@demo.insent (مندوب)");
  console.log("   لوحة المالك: owner@insent.local / Owner@2026");
}

/** إيصال نموذجي بسيط (data URL) بكسل واحد رمادي — يُعرض في لوحة المالك */
function makeSampleReceiptPng(): string {
  // 1x1 بكسل رمادي شفاف — يكفي لإظهار صورة في بطاقة الإيصال
  return "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkqPhfDwAChAI+wiHnLgAAAABJRU5ErkJggg==";
}

main()
  .catch((e) => {
    console.error("فشل التعبئة:", e);
    process.exit(1);
  })
  .finally(async () => {
    await db.$disconnect();
  });
