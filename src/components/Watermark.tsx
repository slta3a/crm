"use client";

import * as React from "react";
import { ShieldCheck } from "lucide-react";

/**
 * علامة مائية دينامية: الاسم | البريد | IP | التوقيت — نص مائل شفاف ~8%
 * فوق الشاشة، pointer-events-none حتى لا تعيق التفاعل. تُقرأ من بيانات
 * الجلسة الحقيقية (IP من x-forwarded-for على الخادم).
 */
export function Watermark({ name, email, ip }: { name: string; email: string; ip: string }) {
  const [time, setTime] = React.useState(() => new Date().toLocaleString("en-GB"));

  React.useEffect(() => {
    const int = setInterval(() => setTime(new Date().toLocaleString("en-GB")), 60_000);
    return () => clearInterval(int);
  }, []);

  const line = `${name} | ${email} | ${ip} | ${time}`;

  return (
    <div aria-hidden="true" className="watermark-layer pointer-events-none fixed inset-0 z-30 overflow-hidden">
      <div className="absolute -inset-x-40 inset-y-0 flex rotate-[ -30deg] flex-col justify-around opacity-[0.08]">
        {Array.from({ length: 26 }).map((_, i) => (
          <div key={i} className="flex gap-16 whitespace-nowrap text-[13px] font-bold text-[#0F172A]">
            <span>{line}</span>
            <span>{line}</span>
            <span>{line}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * علامة مائية تُغذّى من جلسة المستخدم الحقيقية (الاسم/البريد/IP من الخادم)
 */
export function WatermarkFromSession() {
  const [info, setInfo] = React.useState<{ name: string; email: string; ip: string } | null>(null);

  React.useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => r.json())
      .then((b) => {
        if (b?.user) setInfo({ name: b.user.name, email: b.user.email, ip: b.ip ?? "127.0.0.1" });
      })
      .catch(() => {});
  }, []);

  if (!info) return null;
  return <Watermark {...info} />;
}

/**
 * حاوية محتوى محمية: منع النسخ/القص/الكليك الأيمن/السحب + شريحة تنبيه +
 * إخفاء المحتوى عند الطباعة (CSS @media print).
 */
export function ProtectedArea({
  children,
  chip = true,
  className = "",
}: {
  children: React.ReactNode;
  chip?: boolean;
  className?: string;
}) {
  const block = (e: React.SyntheticEvent) => {
    e.preventDefault();
    return false;
  };

  return (
    <div
      className={`protected-area relative ${className}`}
      onCopy={block}
      onCut={block}
      onContextMenu={block}
      onDragStart={block}
    >
      {chip && (
        <div className="no-print mb-4 inline-flex items-center gap-2 rounded-full bg-[#EFF6FF] px-4 py-1.5 text-xs font-medium text-[#1D4ED8]">
          <ShieldCheck className="size-3.5" />
          هذه الشاشة محمية بعلامة مائية وتسجيل نشاط
        </div>
      )}
      {children}
    </div>
  );
}
