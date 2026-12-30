"use client";
import { useI18n } from "@/i18n/LocaleProvider";
import Link from "next/link";
export default function NotFound() {
  const { t } = useI18n();
  return (
    <main className="not-found">
      <p>{t("TAMEEZ LIVE")}</p>
      <h1>{t("OUT OF BOUNDS.")}</h1>
      <p>{t("This page is not in the ring.")}</p>
      <Link className="button button-dark" href="/">
        {t("Back to the store ")}
      </Link>
    </main>
  );
}
