"use client";
import { localizedFormMessages } from "@/i18n/validation";

import { useI18n } from "@/i18n/LocaleProvider";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { api, errorMessage, type Order } from "@/lib/client-api";
import { useSession } from "./SessionProvider";
export default function Tracking() {
  const { t, locale } = useI18n();
  const { user, loading } = useSession(),
    router = useRouter();
  const [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const number = new FormData(e.currentTarget).get("number");
    try {
      const order = await api<Order>(
        `/api/track?number=${encodeURIComponent(String(number).trim())}`,
      );
      router.push(`/account/orders/${order.id}`);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="tracking-card account-card">
      <span className="account-kicker">{t("IN YOUR CORNER")}</span>
      <h1>{t("Track your order.")}</h1>
      <p className="account-muted">
        {t(
          "Use the order number from your account. You must be signed in to the account that placed the order. ",
        )}
      </p>
      {loading ? (
        <p>{t("Checking your account…")}</p>
      ) : !user ? (
        <Link className="account-button" href="/login?next=/track-order">
          {t("Sign in to track your order ")}
        </Link>
      ) : (
        <form
          {...localizedFormMessages(locale, t)}
          onSubmit={submit}
          className="account-form"
        >
          <label>
            {t("Order number ")}
            <input
              name="number"
              required
              maxLength={64}
              placeholder={t("TMZ-…")}
              autoComplete="off"
            />
          </label>
          {error && (
            <p className="account-error" role="alert">
              {t(error)}
            </p>
          )}
          <button className="account-button" disabled={busy}>
            {t(busy ? "Looking up order…" : "Track order")}
          </button>
          <Link className="account-text-link" href="/account">
            {t("View all my orders ")}
          </Link>
        </form>
      )}
    </section>
  );
}
