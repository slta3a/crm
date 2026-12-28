import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getOwnerSession } from "@/lib/session";
import { OwnerConsole } from "@/components/owner/OwnerConsole";

export const dynamic = "force-dynamic";

export default async function OwnerPage() {
  const owner = await getOwnerSession();
  if (!owner) redirect("/owner/login");
  const jar = await cookies();
  const lang = jar.get("insent_lang")?.value === "en" ? "en" : "ar";
  return <OwnerConsole lang={lang} />;
}
