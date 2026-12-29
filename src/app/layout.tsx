import type { Metadata } from "next";
import { Poppins, Barlow_Condensed } from "next/font/google";
import CommerceProvider from "@/components/account/CommerceSync";
import { SessionProvider } from "@/components/account/SessionProvider";
import "./globals.css";
import "./refinements.css";
import "./studio.css";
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
export const metadata: Metadata = {
  title: {
    default: "TAMEEZ LIVE — Made for the fight",
    template: "%s | TAMEEZ LIVE",
  },
  description:
    "Discover Tameez boxing gloves, training essentials and fight equipment. Built for the work. Made for the fight.",
};
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" data-scroll-behavior="smooth">
      <body className={`${body.variable} ${display.variable}`}>
        <SessionProvider>
          <CommerceProvider>{children}</CommerceProvider>
        </SessionProvider>
      </body>
    </html>
  );
}
