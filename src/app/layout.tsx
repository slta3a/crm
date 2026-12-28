import type { Metadata } from "next";
import { cookies } from "next/headers";
import { IBM_Plex_Sans_Arabic, Inter, Cairo } from "next/font/google";
import "./globals.css";

const plexArabic = IBM_Plex_Sans_Arabic({
  subsets: ["arabic", "latin"],
  weight: ["300", "400", "500", "600", "700"],
  variable: "--font-plex",
  display: "swap",
});

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const cairo = Cairo({
  subsets: ["arabic", "latin"],
  variable: "--font-cairo",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Insent CRM 2026 — منصة CRM متخصصة لشركات التسويق والاستثمار العقاري",
  description:
    "Insent CRM 2026: توزيع تلقائي لليدز، حاسبة بالجنيه مع InstaPay، ذكاء اصطناعي للمكالمات، عزل صارم لبيانات كل شركة، وحماية بيانات السيلز — عربي RTL كامل.",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const jar = await cookies();
  const lang = jar.get("insent_lang")?.value === "en" ? "en" : "ar";
  const dir = lang === "en" ? "ltr" : "rtl";

  return (
    <html lang={lang} dir={dir} className={`${plexArabic.variable} ${inter.variable} ${cairo.variable}`}>
      <body>{children}</body>
    </html>
  );
}
