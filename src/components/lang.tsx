"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Languages } from "lucide-react";
import { dict, type Lang } from "@/lib/i18n";

const LangContext = React.createContext<{ lang: Lang; t: (k: string) => string; toggle: () => void } | null>(null);

export function LanguageProvider({ initial, children }: { initial: Lang; children: React.ReactNode }) {
  const [lang, setLang] = React.useState<Lang>(initial);
  const router = useRouter();

  const toggle = React.useCallback(() => {
    const next: Lang = lang === "ar" ? "en" : "ar";
    document.cookie = `insent_lang=${next}; path=/; max-age=${60 * 60 * 24 * 365}; samesite=lax`;
    setLang(next);
    router.refresh();
  }, [lang, router]);

  const value = React.useMemo(
    () => ({
      lang,
      t: (k: string) => dict[lang][k] ?? dict.ar[k] ?? k,
      toggle,
    }),
    [lang, toggle]
  );

  return <LangContext.Provider value={value}>{children}</LangContext.Provider>;
}

export function useLang() {
  const ctx = React.useContext(LangContext);
  if (!ctx) throw new Error("useLang يجب أن يُستخدم داخل LanguageProvider");
  return ctx;
}

/** زر تبديل اللغة — يقلب الاتجاه والقاموس فوراً */
export function LanguageToggle({ className = "" }: { className?: string }) {
  const { t, toggle } = useLang();
  return (
    <button
      type="button"
      onClick={toggle}
      title="تبديل اللغة / Switch language"
      className={`inline-flex h-9 items-center gap-2 rounded-lg border border-border bg-card px-3 text-sm font-medium text-foreground transition hover:bg-accent ${className}`}
    >
      <Languages className="size-4" />
      <span>{t("common.language")}</span>
    </button>
  );
}
