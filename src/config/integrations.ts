// ============================================================
// سجل حالات التكاملات (Human-in-the-Loop):
// لا تُستخدم أي مفاتيح حقيقية ولا تُرسل أي طلبات خارجية في هذه النسخة.
// كل تكامل خلف config flag: awaiting_credentials | mock | live.
// عند تزويد المالك للمفاتيح يدوياً في بيئة الإنتاج تتحول الحالة إلى live.
// ============================================================

export type IntegrationStatus = "awaiting_credentials" | "mock" | "live";

export interface Integration {
  id: string;
  name: string;
  descAr: string;
  status: IntegrationStatus;
  requiredKeys: string[];
  envVars: string[];
}

export const INTEGRATIONS: Integration[] = [
  {
    id: "meta",
    name: "Meta / Facebook",
    descAr: "استقبال ليدز إعلانات فيسبوك تلقائياً عبر Webhooks",
    status: "awaiting_credentials",
    requiredKeys: ["App ID", "App Secret", "Access Token", "Verify Token", "Webhook URL"],
    envVars: ["META_APP_ID", "META_APP_SECRET", "META_ACCESS_TOKEN", "META_VERIFY_TOKEN", "META_WEBHOOK_URL"],
  },
  {
    id: "instagram",
    name: "Instagram",
    descAr: "جمع الرسائل واستفسارات Instagram Business",
    status: "awaiting_credentials",
    requiredKeys: ["App ID", "App Secret", "Access Token", "Webhook URL"],
    envVars: ["INSTAGRAM_APP_ID", "INSTAGRAM_APP_SECRET", "INSTAGRAM_ACCESS_TOKEN", "INSTAGRAM_WEBHOOK_URL"],
  },
  {
    id: "tiktok",
    name: "TikTok",
    descAr: "ليدز نماذج TikTok Lead Generation",
    status: "awaiting_credentials",
    requiredKeys: ["App ID", "App Secret", "Access Token", "Webhook URL"],
    envVars: ["TIKTOK_APP_ID", "TIKTOK_APP_SECRET", "TIKTOK_ACCESS_TOKEN", "TIKTOK_WEBHOOK_URL"],
  },
  {
    id: "whatsapp",
    name: "WhatsApp Cloud API",
    descAr: "واتساب الذكي: قوالب ومتابعات وردود آلية",
    status: "awaiting_credentials",
    requiredKeys: ["Phone Number ID", "Access Token", "Verify Token", "Webhook URL"],
    envVars: ["WHATSAPP_CLOUD_PHONE_NUMBER_ID", "WHATSAPP_CLOUD_ACCESS_TOKEN", "WHATSAPP_CLOUD_VERIFY_TOKEN", "WHATSAPP_WEBHOOK_URL"],
  },
  {
    id: "gmail",
    name: "Gmail",
    descAr: "بريد الترقيات والتنبيهات المجدولة",
    status: "awaiting_credentials",
    requiredKeys: ["Client ID", "Client Secret", "Refresh Token", "Sender Address"],
    envVars: ["GMAIL_CLIENT_ID", "GMAIL_CLIENT_SECRET", "GMAIL_REFRESH_TOKEN", "GMAIL_SENDER_ADDRESS"],
  },
  {
    id: "instapay",
    name: "InstaPay",
    descAr: "تحصيل مدفوعات الاشتراكات وربط الإيصالات",
    status: "awaiting_credentials",
    requiredKeys: ["Merchant Code", "Merchant Ref", "API Key", "Webhook URL"],
    envVars: ["INSTAPAY_MERCHANT_CODE", "INSTAPAY_MERCHANT_REF", "INSTAPAY_API_KEY", "INSTAPAY_WEBHOOK_URL"],
  },
  {
    id: "voip",
    name: "مزوّد VoIP المعتمد",
    descAr: "تسجيل وتحليل المكالمات بالذكاء الاصطناعي",
    status: "awaiting_credentials",
    requiredKeys: ["Provider", "API Key", "Webhook URL"],
    envVars: ["VOIP_PROVIDER", "VOIP_API_KEY", "VOIP_WEBHOOK_URL"],
  },
];

export const STATUS_CHIP: Record<IntegrationStatus, { label: string; bg: string; fg: string }> = {
  awaiting_credentials: { label: "قيد انتظار مفاتيح الربط", bg: "#FFFBEB", fg: "#B45309" },
  mock: { label: "وضع المحاكاة", bg: "#EFF6FF", fg: "#1D4ED8" },
  live: { label: "متصل", bg: "#ECFDF5", fg: "#047857" },
};

/** بيانات InstaPay للمالك (قيم توضيحية من الإعدادات — قيد التأكيد) */
export const INSTAPAY_OWNER_INFO = {
  accountName: "شركة Insent للبرمجيات (قيد التأكيد)",
  instapayHandle: "insentpay (قيد التأكيد)",
  note: "ستُعرض بيانات محفظة InstaPay الرسمية هنا بعد تأكيدها من مالك النظام",
};

/** بيانات تواصل الفوتر — العناصر غير المؤكدة معلّمة بـ (قيد التأكيد) */
export const CONTACT_INFO = {
  email: "sales@insent-crm.example (قيد التأكيد)",
  domain: "insent-crm.example (قيد التأكيد)",
  phone: "+20 1XX XXX XXXX (قيد التأكيد)",
};
