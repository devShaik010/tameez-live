"use client";
import { localizedFormMessages } from "@/i18n/validation";

import { useI18n } from "@/i18n/LocaleProvider";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { BACKEND_UNAVAILABLE } from "@/lib/ui";
import { useAccount } from "./AccountContext";
export default function Tracking() {
  const { t, locale } = useI18n();
  const { user, loading } = useAccount();
  const [error, setError] = useState(""),
    [busy] = useState(false);
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(BACKEND_UNAVAILABLE);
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
