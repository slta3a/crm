// ============================================================
// Insent CRM 2026 — Pricing Engine (LOCKED business rules)
// Pure functions only — shared by the landing calculator,
// the billing screen, the API and the owner console.
// ============================================================

export type PlanId = "trial" | "basic" | "standard" | "enterprise";
export type PaidPlanId = "basic" | "standard" | "enterprise";

export const PLANS: Record<
  PlanId,
  { id: PlanId; users: number; priceMonthly: number; unitQuota: number | null; label: string; note: string }
> = {
  trial: {
    id: "trial",
    users: 5,
    priceMonthly: 0,
    unitQuota: 300,
    label: "فترة تجريبية",
    note: "14 يوماً بدون بطاقة — بحد رفع/سحب 2 مرات",
  },
  basic: {
    id: "basic",
    users: 5,
    priceMonthly: 500,
    unitQuota: 300,
    label: "باقة 5 مستخدمين",
    note: "حد 300 وحدة",
  },
  standard: {
    id: "standard",
    users: 12,
    priceMonthly: 1000,
    unitQuota: 1500,
    label: "باقة 12 مستخدماً",
    note: "حد 1500 وحدة",
  },
  enterprise: {
    id: "enterprise",
    users: 30,
    priceMonthly: 2500,
    unitQuota: null, // unlimited
    label: "باقة 30 مستخداً",
    note: "عدد الوحدات لا نهائي",
  },
};

export const DURATION_OPTIONS = [
  { months: 1, label: "شهر", discount: 0 },
  { months: 6, label: "6 شهور", discount: 0.16 },
  { months: 12, label: "سنة", discount: 0.2 },
] as const;

/** ج.م لكل مستخدم إضافي فوق 30 مستخداً / شهرياً */
export const EXTRA_USER_FEE = 100;

/** حد عمليات الرفع/السحب خلال الفترة التجريبية */
export const TRIAL_IMPORT_EXPORT_LIMIT = 2;

/** خصومات العدد (volume) — مقفلة */
export function volumeDiscountPct(users: number): number {
  if (users >= 1000) return 0.23;
  if (users >= 100) return 0.12;
  if (users >= 35) return 0.1;
  return 0;
}

export interface PricingInput {
  plan: PaidPlanId;
  users: number;
  months: number; // 1 | 6 | 12
  /** true فقط إذا لم يستهلك المستأجر خصم المدة الأولى من قبل (tenant.firstTimeDiscountUsed) */
  firstTimeDiscount: boolean;
}

export interface PricingResult {
  plan: PaidPlanId;
  planLabel: string;
  users: number;
  includedUsers: number;
  extraUsers: number;
  extraUserFeeMonthly: number;
  monthlyTotal: number;
  months: number;
  subtotalBeforeDiscount: number;
  durationPct: number;
  volumePct: number;
  durationAmount: number;
  volumeAmount: number;
  appliedPct: number;
  appliedKind: "duration" | "volume" | "none";
  appliedAmount: number;
  finalTotal: number;
}

/**
 * محرك التسعير — القواعد المقفلة:
 * 1) سعر الباقة الشهري + (المستخدمون فوق حد الباقة × 100 ج.م/شهر).
 * 2) خصم المدة (16% لـ6 شهور، 20% لسنة) لأول مرة فقط.
 * 3) خصم العدد (35+ → 10%، 100+ → 12%، 1000+ → 23%).
 * 4) القاعدة المقفلة (قرار المالك): عند اجتماع خصم المدة وخصم العدد
 *    يُطبق الأعلى فقط — لا تجميع أبداً.
 */
export function calcPricing(input: PricingInput): PricingResult {
  const plan = PLANS[input.plan];
  const users = Math.max(1, Math.floor(input.users || 1));
  const months = DURATION_OPTIONS.some((d) => d.months === input.months) ? input.months : 1;

  const extraUsers = Math.max(0, users - plan.users);
  const extraUserFeeMonthly = extraUsers * EXTRA_USER_FEE;
  const monthlyTotal = plan.priceMonthly + extraUserFeeMonthly;
  const subtotalBeforeDiscount = monthlyTotal * months;

  // خصم المدة — أول مرة فقط
  const durationPct = input.firstTimeDiscount
    ? (DURATION_OPTIONS.find((d) => d.months === months)?.discount ?? 0)
    : 0;

  const volumePct = volumeDiscountPct(users);

  const durationAmount = subtotalBeforeDiscount * durationPct;
  const volumeAmount = subtotalBeforeDiscount * volumePct;

  // LOCKED: الأعلى فقط — لا تجميع
  let appliedPct = 0;
  let appliedKind: PricingResult["appliedKind"] = "none";
  let appliedAmount = 0;
  if (durationAmount > 0 || volumeAmount > 0) {
    if (durationAmount >= volumeAmount && durationAmount > 0) {
      appliedPct = durationPct;
      appliedKind = "duration";
      appliedAmount = durationAmount;
    } else {
      appliedPct = volumePct;
      appliedKind = "volume";
      appliedAmount = volumeAmount;
    }
  }

  const finalTotal = subtotalBeforeDiscount - appliedAmount;

  return {
    plan: input.plan,
    planLabel: plan.label,
    users,
    includedUsers: plan.users,
    extraUsers,
    extraUserFeeMonthly,
    monthlyTotal,
    months,
    subtotalBeforeDiscount,
    durationPct,
    volumePct,
    durationAmount,
    volumeAmount,
    appliedPct,
    appliedKind,
    appliedAmount,
    finalTotal,
  };
}

export interface TrialTenantLike {
  plan: string;
  paidUntil: Date | string | null;
  importExportUsed: number;
}

/** هل ما زال المستأجر في الفترة التجريبية غير المدفوعة؟ */
export function isTrialUnpaid(t: TrialTenantLike): boolean {
  return t.plan === "trial" && !t.paidUntil;
}

/** التحقق من حد الرفع/السحب خلال التجربة (2 عمليات إجمالاً) */
export function canUseImportExport(t: TrialTenantLike): { ok: boolean; used: number } {
  if (!isTrialUnpaid(t)) return { ok: true, used: t.importExportUsed };
  return { ok: t.importExportUsed < TRIAL_IMPORT_EXPORT_LIMIT, used: t.importExportUsed };
}

export const TRIAL_LIMIT_MESSAGE =
  "استُنفد حد الرفع/السحب في الفترة التجريبية — فعّل الاشتراك للمتابعة (بياناتك محفوظة)";
export const SALES_EXPORT_BLOCKED_MESSAGE =
  "تصدير البيانات متاح لمالك الحساب والمديرين فقط — تواصل مع المالك لتفعيل التصدير";
export const FORBIDDEN_MESSAGE = "ليست لديك صلاحية تنفيذ هذا الإجراء";
