"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  ChartPie,
  Users,
  Columns3,
  ListTodo,
  Calendar,
  Building2,
  Megaphone,
  Zap,
  Target,
  ClipboardList,
  History,
  UsersRound,
  CreditCard,
  Settings2,
  LogOut,
  Menu,
  X,
  Hourglass,
} from "lucide-react";
import { LogoLockup } from "@/components/Logo";
import { LanguageToggle, useLang, LanguageProvider } from "@/components/lang";
import { ToastProvider } from "@/components/toast";

export interface ShellUser {
  name: string;
  email: string;
  role: string;
  roleLabel: string;
}
export interface ShellTenant {
  name: string;
  plan: string;
  planLabel: string;
  trialDaysLeft: number | null;
}

const NAV: { href: string; key: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { href: "/dashboard", key: "nav.dashboard", icon: LayoutDashboard },
  { href: "/dashboard/insights", key: "nav.insights", icon: ChartPie },
  { href: "/dashboard/leads", key: "nav.leads", icon: Users },
  { href: "/dashboard/pipeline", key: "nav.pipeline", icon: Columns3 },
  { href: "/dashboard/tasks", key: "nav.tasks", icon: ListTodo },
  { href: "/dashboard/calendar", key: "nav.calendar", icon: Calendar },
  { href: "/dashboard/projects", key: "nav.projects", icon: Building2 },
  { href: "/dashboard/campaigns", key: "nav.campaigns", icon: Megaphone },
  { href: "/dashboard/automation", key: "nav.automation", icon: Zap },
  { href: "/dashboard/goals", key: "nav.goals", icon: Target },
  { href: "/dashboard/reports", key: "nav.reports", icon: ClipboardList },
  { href: "/dashboard/audit", key: "nav.audit", icon: History },
  { href: "/dashboard/team", key: "nav.team", icon: UsersRound },
  { href: "/dashboard/billing", key: "nav.billing", icon: CreditCard },
  { href: "/dashboard/settings", key: "nav.settings", icon: Settings2 },
];

const BOTTOM_NAV = [NAV[0], NAV[2], NAV[4], NAV[5]];

function isActive(pathname: string, href: string) {
  if (href === "/dashboard") return pathname === "/dashboard";
  return pathname.startsWith(href);
}

function SessionKeeper() {
  React.useEffect(() => {
    const int = setInterval(() => {
      fetch("/api/auth/refresh", { method: "POST" }).catch(() => {});
    }, 10 * 60 * 1000);
    return () => clearInterval(int);
  }, []);
  return null;
}

export function DashboardShell(props: {
  user: ShellUser;
  tenant: ShellTenant;
  lang: "ar" | "en";
  children: React.ReactNode;
}) {
  // المزوّد يجب أن يُغلّف المكوّن نفسه (لا أن يُرسم داخله) حتى يعمل useLang هنا وفي كل الشاشات
  return (
    <LanguageProvider initial={props.lang}>
      <ShellInner {...props} />
    </LanguageProvider>
  );
}

function ShellInner({
  user,
  tenant,
  children,
}: {
  user: ShellUser;
  tenant: ShellTenant;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [drawerOpen, setDrawerOpen] = React.useState(false);
  const { t } = useLang();

  const current = NAV.find((n) => isActive(pathname, n.href));
  const pageTitle = current ? t(current.key) : t("nav.dashboard");

  const logout = async () => {
    await fetch("/api/auth/logout", { method: "POST" }).catch(() => {});
    router.replace("/login");
    router.refresh();
  };

  const trialBanner =
    tenant.plan === "trial" && tenant.trialDaysLeft !== null ? (
      <div className="no-print flex flex-wrap items-center justify-between gap-2 border-b border-[#FFE7C2] bg-[#FFFBEB] px-4 py-2 text-xs font-medium text-[#B45309] lg:px-6">
        <span className="inline-flex items-center gap-2">
          <Hourglass className="size-3.5" />
          {t("trial.banner")} {tenant.trialDaysLeft} {t("trial.days")}
        </span>
        <Link href="/dashboard/billing" className="rounded-full bg-[#B45309] px-3 py-1 text-white transition hover:opacity-90">
          ترقية الباقة
        </Link>
      </div>
    ) : null;

  const navList = (
    <nav aria-label="القائمة الجانبية" className="flex-1 space-y-0.5 overflow-y-auto scroll-thin px-3 py-4">
      {NAV.map((item) => {
        const Icon = item.icon;
        const active = isActive(pathname, item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={() => setDrawerOpen(false)}
            className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
              active
                ? "bg-[#E6F2F0] text-[#0F766E]"
                : "text-muted-foreground hover:bg-accent hover:text-foreground"
            }`}
            aria-current={active ? "page" : undefined}
          >
            <Icon className="h-5 w-5 shrink-0" />
            <span className="truncate">{t(item.key)}</span>
          </Link>
        );
      })}
    </nav>
  );

  const userChip = (
    <div className="border-t border-border px-3 py-3">
      <div className="flex items-center gap-3 rounded-xl bg-[#F4F7F6] p-3">
        <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-[#0F766E] text-sm font-bold text-white">
          {user.name.slice(0, 1)}
        </div>
        <div className="min-w-0 flex-1">
          <div className="truncate text-sm font-semibold text-foreground">{user.name}</div>
          <div className="truncate text-xs text-muted-foreground">{user.roleLabel}</div>
        </div>
      </div>
      <button
        type="button"
        onClick={logout}
        className="mt-2 flex w-full items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium text-[#B91C1C] transition hover:bg-[#FEF2F2]"
      >
        <LogOut className="size-4" />
        {t("common.logout")}
      </button>
    </div>
  );

  return (
    <ToastProvider>
      <SessionKeeper />
      <div className="flex min-h-screen bg-background">
        {/* الشريط الجانبي — يمين في العربية تلقائياً بفضل dir=rtl */}
        <aside className="no-print sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-e border-border bg-card lg:flex">
          <div className="border-b border-border px-4 py-4">
            <LogoLockup />
          </div>
          {navList}
          {userChip}
        </aside>

        <div className="flex min-h-screen w-full min-w-0 flex-1 flex-col">
          {/* الشريط العلوي */}
          <header className="no-print sticky top-0 z-20 border-b border-border bg-card/90 backdrop-blur supports-[backdrop-filter]:bg-card/75">
            <div className="flex items-center gap-3 px-4 py-3 lg:px-6">
              <button
                type="button"
                aria-label={t("common.menu")}
                onClick={() => setDrawerOpen(true)}
                className="flex size-9 items-center justify-center rounded-lg border border-border bg-card text-foreground transition hover:bg-accent lg:hidden"
              >
                <Menu className="size-5" />
              </button>
              <div className="lg:hidden">
                <LogoLockup imgClass="h-6 w-auto" />
              </div>
              <h1 className="hidden text-base font-bold text-foreground lg:block">{pageTitle}</h1>
              <div className="ms-auto flex items-center gap-2">
                <LanguageToggle />
                <button
                  type="button"
                  onClick={logout}
                  title={t("common.logout")}
                  className="flex size-9 items-center justify-center rounded-lg border border-border bg-card text-[#B91C1C] transition hover:bg-[#FEF2F2] lg:hidden"
                >
                  <LogOut className="size-4" />
                </button>
              </div>
            </div>
            {trialBanner}
          </header>

          <main className="flex-1 px-4 pb-28 pt-4 lg:px-6 lg:pb-8 lg:pt-6">{children}</main>

          <footer className="no-print mt-auto border-t border-border bg-card px-4 py-3 text-center text-xs text-muted-foreground lg:px-6">
            {tenant.name} — {tenant.planLabel} · Insent CRM 2026
          </footer>
        </div>

        {/* قائمة الجوال الزجاجية */}
        {drawerOpen && (
          <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="قائمة التنقل">
            <div className="absolute inset-0 bg-black/40" onClick={() => setDrawerOpen(false)} />
            <div className="glass absolute inset-y-0 end-0 flex w-80 max-w-[85vw] flex-col border border-border">
              <div className="flex items-center justify-between border-b border-border px-4 py-3">
                <LogoLockup />
                <button
                  type="button"
                  aria-label="إغلاق القائمة"
                  onClick={() => setDrawerOpen(false)}
                  className="flex size-9 items-center justify-center rounded-lg text-foreground transition hover:bg-accent"
                >
                  <X className="size-5" />
                </button>
              </div>
              {navList}
              {userChip}
            </div>
          </div>
        )}

        {/* شريط التنقل السفلي (شاشات صغيرة) — زجاجي */}
        <nav
          aria-label="التنقل السفلي"
          className="glass no-print fixed inset-x-0 bottom-0 z-40 flex items-stretch border-t border-border lg:hidden"
          style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
        >
          {BOTTOM_NAV.map((item) => {
            const Icon = item.icon;
            const active = isActive(pathname, item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex min-w-0 flex-1 flex-col items-center gap-1 px-1 py-2.5 text-[11px] font-medium transition ${
                  active ? "text-[#0F766E]" : "text-muted-foreground"
                }`}
                aria-current={active ? "page" : undefined}
              >
                <Icon className="size-5" />
                <span className="truncate">{t(item.key)}</span>
              </Link>
            );
          })}
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            className="flex min-w-0 flex-1 flex-col items-center gap-1 px-1 py-2.5 text-[11px] font-medium text-muted-foreground transition hover:text-foreground"
          >
            <Menu className="size-5" />
            <span className="truncate">{t("common.more")}</span>
          </button>
        </nav>
      </div>
      </ToastProvider>
  );
}
