"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/** يعمل عند انتهاء صلاحية التوكن القصير مع وجود رمز تجديد: يجدد ثم يعيد التحميل */
export function AutoRefresh() {
  const router = useRouter();

  useEffect(() => {
    let alive = true;
    fetch("/api/auth/refresh", { method: "POST" })
      .then((r) => {
        if (!alive) return;
        if (r.ok) router.refresh();
        else router.replace("/login");
      })
      .catch(() => {
        if (alive) router.replace("/login");
      });
    return () => {
      alive = false;
    };
  }, [router]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background">
      <p className="text-sm text-muted-foreground">جارٍ تجديد الجلسة...</p>
    </div>
  );
}
