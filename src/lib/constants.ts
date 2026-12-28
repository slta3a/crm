// Domain constants — Arabic-first labels + status color system (pastel pairs).

export const LEAD_STATUSES = [
  "جديد",
  "تم التواصل",
  "مؤهل",
  "غير مؤهل",
  "متابعة",
  "معاينة",
  "حجز",
  "تعاقد",
  "مرفوض",
] as const;
export type LeadStatus = (typeof LEAD_STATUSES)[number];

export const LEAD_SOURCES = ["Facebook", "Instagram", "TikTok", "WhatsApp", "Meta", "يدوي"] as const;
export type LeadSource = (typeof LEAD_SOURCES)[number];

export const SENTIMENTS = ["مهتم", "غير مهتم", "محايد", "جديد"] as const;

export const PIPELINE_STAGES = ["جديد", "تم التواصل", "مؤهل", "معاينة", "حجز", "تعاقد"] as const;

export const APPOINTMENT_TYPES = ["معاينة", "متابعة", "تذكير"] as const;

export const UNIT_TYPES = ["شقة", "فيلا", "دوبلكس", "مكتب", "محل"] as const;
export const UNIT_STATUSES = ["متاح", "محجوز", "مباع"] as const;

export const ROLES = ["SUPER_ADMIN", "MANAGER", "SALES"] as const;
export type Role = (typeof ROLES)[number];

export const ROLE_LABELS: Record<Role, { ar: string; en: string }> = {
  SUPER_ADMIN: { ar: "مالك الحساب", en: "Account Owner" },
  MANAGER: { ar: "مدير مبيعات", en: "Sales Manager" },
  SALES: { ar: "مندوب مبيعات", en: "Sales Rep" },
};

// Status badge pastel pairs (bg / text) — one consistent family.
export const STATUS_META: Record<string, { bg: string; fg: string }> = {
  "جديد": { bg: "#EFF6FF", fg: "#1D4ED8" },
  "تم التواصل": { bg: "#E0F2FE", fg: "#0369A1" },
  "مؤهل": { bg: "#DCFCE7", fg: "#15803D" },
  "غير مؤهل": { bg: "#F1F5F9", fg: "#475569" },
  "متابعة": { bg: "#FFFBEB", fg: "#B45309" },
  "معاينة": { bg: "#ECFEFF", fg: "#0E7490" },
  "حجز": { bg: "#ECFDF5", fg: "#047857" },
  "تعاقد": { bg: "#ECFDF5", fg: "#047857" },
  "مرفوض": { bg: "#FEF2F2", fg: "#B91C1C" },
  "متأخر": { bg: "#FEF2F2", fg: "#B91C1C" },
  "متاح": { bg: "#ECFDF5", fg: "#047857" },
  "محجوز": { bg: "#FFFBEB", fg: "#B45309" },
  "مباع": { bg: "#F1F5F9", fg: "#475569" },
  "نشط": { bg: "#ECFDF5", fg: "#047857" },
  "تجربة": { bg: "#EFF6FF", fg: "#1D4ED8" },
  "منتهي": { bg: "#FEF2F2", fg: "#B91C1C" },
  "بانتظار تأكيد المالك": { bg: "#FFFBEB", fg: "#B45309" },
  "pending": { bg: "#FFFBEB", fg: "#B45309" },
  "confirmed": { bg: "#ECFDF5", fg: "#047857" },
  "rejected": { bg: "#FEF2F2", fg: "#B91C1C" },
  "paid": { bg: "#ECFDF5", fg: "#047857" },
  "new": { bg: "#EFF6FF", fg: "#1D4ED8" },
  "قيد انتظار مفاتيح الربط": { bg: "#FFFBEB", fg: "#B45309" },
};

export const SOURCE_COLORS: Record<string, string> = {
  Facebook: "#1D4ED8",
  Instagram: "#B45309",
  TikTok: "#0F172A",
  WhatsApp: "#047857",
  Meta: "#0F766E",
  يدوي: "#64748B",
};

export const GOAL_TYPES: Record<string, { ar: string; unit: string }> = {
  calls: { ar: "مكالمات", unit: "مكالمة" },
  viewings: { ar: "معاينات", unit: "معاينة" },
  sales: { ar: "مبيعات (تعاقد)", unit: "تعاقد" },
};

export const EMPLOYEE_RANGES = ["1-5", "6-15", "16-50", "51-100", "101+"] as const;
export const COMPANY_FIELDS = [
  "تسويق عقاري",
  "استثمار عقاري",
  "تطوير عقاري",
  "أخرى",
] as const;
