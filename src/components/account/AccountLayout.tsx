"use client";
import { useI18n } from "@/i18n/LocaleProvider";
/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import type { ReactNode } from "react";
import "./account.css";
import LanguageSwitcher from "@/i18n/LanguageSwitcher";
export default function AccountLayout({
  children,
}: {
  children: ReactNode;
}) {
  const { t } = useI18n();
  return (
    <div className="account-surface">
      <header className="account-header">
        <LanguageSwitcher />
        <Link href="/" aria-label={t("Tameez Live home")}>
          <img src="/logo.svg" alt={t("Tameez")} width={66} height={66} />
        </Link>
        <nav aria-label={t("Customer navigation")}>
          <Link href="/collections/all">{t("Shop")}</Link>
          <Link href="/account">{t("My account")}</Link>
          <Link href="/track-order">{t("Track order")}</Link>
          <Link href="/checkout">{t("Checkout")}</Link>
        </nav>
      </header>
      <main className="account-main">{children}</main>
      <footer className="account-footer">
        <span>
          © {new Date().getFullYear()}
          {t(" Tameez Live")}
        </span>
        <div>
          <Link href="/pages/privacy">{t("Privacy")}</Link>
          <Link href="/pages/shipping-returns">{t("Delivery & returns")}</Link>
          <Link href="/pages/contact">{t("Help")}</Link>
        </div>
      </footer>
    </div>
  );
}
