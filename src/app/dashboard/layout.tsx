import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import { db } from "@/lib/db";
import { ROLE_LABELS } from "@/lib/constants";
import { DashboardShell } from "@/components/DashboardShell";
import { AutoRefresh } from "@/components/AutoRefresh";

export const dynamic = "force-dynamic";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  // الجلسة من الـ JWT في الكوكيز فقط — الدور والمستأجر يُشتقان هنا ولا يُؤخذان من العميل
  const session = await getSession();
  if (!session) {
    const jar = await cookies();
    if (jar.has("insent_rt")) {
      // انتهى توكن الوصول لكن رمز التجديد موجود → جدد ثم أعد العرض
      return <AutoRefresh />;
    }
    redirect("/login");
  }

  const [user, tenant, jar] = await Promise.all([
    db.user.findUnique({ where: { id: session.userId } }),
    db.tenant.findUnique({ where: { id: session.tenantId } }),
    cookies(),
  ]);
  if (!user || !tenant || !user.isActive) redirect("/login");

  const lang = jar.get("insent_lang")?.value === "en" ? "en" : "ar";
  const trialDaysLeft = tenant.trialEndsAt
    ? Math.max(0, Math.ceil((new Date(tenant.trialEndsAt).getTime() - Date.now()) / 86400000))
    : null;

  return (
    <DashboardShell
      user={{
        name: user.name,
        email: user.email,
        role: user.role,
        roleLabel: ROLE_LABELS[user.role as keyof typeof ROLE_LABELS]?.ar ?? user.role,
      }}
      tenant={{
        name: tenant.name,
        plan: tenant.plan,
        planLabel:
          tenant.plan === "trial"
            ? "الفترة التجريبية"
            : tenant.plan === "basic"
              ? "باقة 5 مستخدمين"
              : tenant.plan === "standard"
                ? "باقة 12 مستخدماً"
                : "باقة 30 مستخداً",
        trialDaysLeft,
      }}
      lang={lang}
    >
      {children}
    </DashboardShell>
  );
}
