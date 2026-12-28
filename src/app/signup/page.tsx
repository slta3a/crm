import { cookies } from "next/headers";
import { ToastProvider } from "@/components/toast";
import { LanguageProvider } from "@/components/lang";
import { SignupForm } from "@/components/auth/SignupForm";

export const dynamic = "force-dynamic";

export default async function SignupPage() {
  const jar = await cookies();
  const lang = jar.get("insent_lang")?.value === "en" ? "en" : "ar";
  return (
    <ToastProvider>
      <LanguageProvider initial={lang}>
        <SignupForm />
      </LanguageProvider>
    </ToastProvider>
  );
}
