import { cookies } from "next/headers";
import { ToastProvider } from "@/components/toast";
import { LanguageProvider } from "@/components/lang";
import { LoginForm } from "@/components/auth/LoginForm";

export const dynamic = "force-dynamic";

export default async function LoginPage() {
  const jar = await cookies();
  const lang = jar.get("insent_lang")?.value === "en" ? "en" : "ar";
  return (
    <ToastProvider>
      <LanguageProvider initial={lang}>
        <LoginForm />
      </LanguageProvider>
    </ToastProvider>
  );
}
