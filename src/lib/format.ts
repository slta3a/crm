/** تنسيقات العرض — أرقام لاتينية بفواصل + ج.م كما في المواصفة (1,250 ج.م) */

export function egp(n: number | null | undefined): string {
  if (n === null || n === undefined || Number.isNaN(n)) return "0 ج.م";
  return `${new Intl.NumberFormat("en-US").format(Math.round(n))} ج.م`;
}

export function num(n: number | null | undefined): string {
  if (n === null || n === undefined || Number.isNaN(n)) return "0";
  return new Intl.NumberFormat("en-US").format(n);
}

export function pct(n: number | null | undefined, digits = 1): string {
  if (n === null || n === undefined || Number.isNaN(n)) return "0%";
  return `${n.toFixed(digits).replace(/\.0$/, "")}%`;
}

/** إخفاء رقم الهاتف للسيلز: 010****89 (لا يظهر الرقم الكامل في الـ UI/DOM) */
export function maskPhone(phone: string): string {
  const p = (phone || "").replace(/\s+/g, "");
  if (p.length < 5) return "****";
  return `${p.slice(0, 3)}****${p.slice(-2)}`;
}

const arDateFmt = () =>
  new Intl.DateTimeFormat("ar-EG-u-nu-latn", { day: "numeric", month: "long", year: "numeric" });
const arDateTimeFmt = () =>
  new Intl.DateTimeFormat("ar-EG-u-nu-latn", {
    day: "numeric",
    month: "long",
    hour: "2-digit",
    minute: "2-digit",
  });
const arTimeFmt = () =>
  new Intl.DateTimeFormat("ar-EG-u-nu-latn", { hour: "2-digit", minute: "2-digit" });

export function fmtDate(d: Date | string | null | undefined): string {
  if (!d) return "—";
  try {
    return arDateFmt().format(new Date(d));
  } catch {
    return "—";
  }
}

export function fmtDateTime(d: Date | string | null | undefined): string {
  if (!d) return "—";
  try {
    return arDateTimeFmt().format(new Date(d));
  } catch {
    return "—";
  }
}

export function fmtTime(d: Date | string | null | undefined): string {
  if (!d) return "—";
  try {
    return arTimeFmt().format(new Date(d));
  } catch {
    return "—";
  }
}

export function daysLeft(d: Date | string | null | undefined): number | null {
  if (!d) return null;
  const ms = new Date(d).getTime() - Date.now();
  return Math.max(0, Math.ceil(ms / (24 * 60 * 60 * 1000)));
}

/** رابط واتساب من رقم مصري 01xxxxxxxxx → wa.me/20xxxxxxxxxx */
export function waLink(phone: string): string {
  const p = (phone || "").replace(/\D+/g, "");
  if (p.startsWith("20")) return `https://wa.me/${p}`;
  if (p.startsWith("0")) return `https://wa.me/20${p.slice(1)}`;
  return `https://wa.me/${p}`;
}
