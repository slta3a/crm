/**
 * الشعار الرسمي — صورة واحدة لكل التطبيق (الهيدر، الفوتر، شاشات الدخول،
 * الشريط الجانبي، لوحة المالك). لتبديل النسخة عالية الدقة لاحقاً:
 * استبدل ملف public/brand/logo.png فقط.
 */
export function Logo({ className = "h-7 w-auto", priority = false }: { className?: string; priority?: boolean }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src="/brand/logo.png"
      alt="شعار Insent CRM — علامة insent بلسهم أخضر و CRM باللون الرمادي"
      className={className}
      loading={priority ? "eager" : "lazy"}
      width={140}
      height={40}
    />
  );
}

export function LogoLockup({
  className = "",
  imgClass = "h-7 w-auto",
  title = "insent CRM",
  subtitle = "إصدار 2026",
}: {
  className?: string;
  imgClass?: string;
  title?: string;
  subtitle?: string;
}) {
  return (
    <div className={`flex items-center gap-2 ${className}`}>
      <Logo className={imgClass} priority />
      <div className="flex flex-col leading-tight">
        <span className="text-sm font-semibold text-foreground">{title}</span>
        <span className="text-[11px] text-muted-foreground">{subtitle}</span>
      </div>
    </div>
  );
}
