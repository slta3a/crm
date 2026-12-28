import { cookies } from "next/headers";
import { ToastProvider } from "@/components/toast";
import { OwnerLoginForm } from "@/components/owner/OwnerLoginForm";

export const dynamic = "force-dynamic";

export default async function OwnerLoginPage() {
  const jar = await cookies();
  const lang = jar.get("insent_lang")?.value === "en" ? "en" : "ar";
  return (
    <ToastProvider>
      <OwnerLoginForm />
    </ToastProvider>
  );
}
