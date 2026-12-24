import type { Metadata } from "next";
import { Poppins } from "next/font/google";
import { LogoLoader } from "@/components/LogoLoader";
import "./globals.css";

const poppins = Poppins({
  subsets: ["latin"],
  variable: "--font-poppins",
  weight: ["400", "500", "600", "700", "800"],
});

export const metadata: Metadata = {
  title: "Tameez Live",
  description: "Tameez Live e-commerce platform",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body className={poppins.variable}>
        <LogoLoader />
        <div className="site-shell">{children}</div>
      </body>
    </html>
  );
}
