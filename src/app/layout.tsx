import type { Metadata } from "next";
import { Poppins, Barlow_Condensed, Noto_Sans_Arabic } from "next/font/google";
import { getLocale } from "@/i18n/server";
import { LocaleProvider } from "@/i18n/LocaleProvider";
import CommerceProvider from "@/components/account/CommerceSync";
import { SessionProvider } from "@/components/account/SessionProvider";
import "./globals.css";
import "./refinements.css";
import "./studio.css";
import "./locale.css";
const arabic = Noto_Sans_Arabic({
  subsets: ["arabic", "latin"],
  variable: "--font-arabic",
  display: "swap",
});
const body = Poppins({
  subsets: ["latin"],
  variable: "--font-body",
  weight: ["400", "500", "600", "700"],
});
const display = Barlow_Condensed({
  subsets: ["latin"],
  variable: "--font-display",
  weight: ["600", "700", "800", "900"],
});
export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  return {
    title: {
      default:
        locale === "ar"
          ? "تميّز لايف — استعد لجولتك"
          : "TAMEEZ LIVE — Made for the fight",
      template: locale === "ar" ? "%s | تميّز لايف" : "%s | TAMEEZ LIVE",
    },
    description:
      locale === "ar"
        ? "اكتشف قفازات الملاكمة ومستلزمات التدريب من تميّز. اختر معداتك واستعد لجولتك القادمة."
        : "Discover Tameez boxing gloves, training essentials and fight equipment. Built for the work. Made for the fight.",
  };
}
export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const locale = await getLocale();
  return (
    <html
      lang={locale}
      dir={locale === "ar" ? "rtl" : "ltr"}
      data-scroll-behavior="smooth"
    >
      <body
        className={`${body.variable} ${display.variable} ${arabic.variable}`}
      >
        <LocaleProvider locale={locale}>
          <SessionProvider>
            <CommerceProvider>{children}</CommerceProvider>
          </SessionProvider>
        </LocaleProvider>
      </body>
    </html>
  );
}
