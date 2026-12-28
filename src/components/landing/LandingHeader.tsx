"use client";

import * as React from "react";
import Link from "next/link";
import { useLang } from "@/components/lang";
import { LanguageToggle } from "@/components/lang";
import { Logo } from "@/components/Logo";

export function LandingHeader() {
  const { t } = useLang();

  const links = [
    { href: "#features", label: "ما هو Insent CRM" },
    { href: "#comparison", label: "المقارنة" },
    { href: "#pricing", label: "الأسعار" },
    { href: "#contact", label: "تواصل معنا" },
  ];

  return (
    <header className="no-print sticky top-0 z-30 border-b border-border glass">
      <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-3">
        <Link href="/" className="flex items-center gap-2" aria-label="الصفحة الرئيسية Insent CRM">
          <Logo className="h-7 w-auto" priority />
          <span className="text-sm font-bold text-foreground">insent CRM</span>
        </Link>

        <nav aria-label="روابط الصفحة" className="ms-6 hidden gap-6 md:flex">
          {links.map((l) => (
            <a key={l.href} href={l.href} className="text-sm font-medium text-muted-foreground transition hover:text-foreground">
              {l.label}
            </a>
          ))}
        </nav>

        <div className="ms-auto flex items-center gap-2">
          <LanguageToggle />
          <Link
            href="/login"
            className="inline-flex h-9 items-center rounded-lg border border-border bg-card px-4 text-sm font-semibold text-foreground transition hover:bg-accent"
          >
            {t("common.login")}
          </Link>
        </div>
      </div>
    </header>
  );
}
