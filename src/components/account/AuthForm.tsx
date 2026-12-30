"use client";
import { localizedFormMessages } from "@/i18n/validation";
/* eslint-disable @next/next/no-img-element */

import { useI18n } from "@/i18n/LocaleProvider";
import LanguageSwitcher from "@/i18n/LanguageSwitcher";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { api, errorMessage } from "@/lib/client-api";
import { useSession } from "./SessionProvider";
import { Eye, EyeOff, ArrowLeft, ArrowRight, LoaderCircle } from "lucide-react";
type Mode = "login" | "signup" | "forgot" | "reset";
export default function AuthForm({ mode }: { mode: Mode }) {
  const { t, locale } = useI18n();
  const router = useRouter(),
    params = useSearchParams();
  const { refresh } = useSession();
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [success, setSuccess] = useState(""),
    [visible, setVisible] = useState(false);
  const titles = {
    login: "Back in your corner.",
    signup: "Your next round starts here.",
    forgot: "Reset your password.",
    reset: "Choose a new password.",
  };
  const safeNext = (value: string | null) =>
    value?.startsWith("/") && !value.startsWith("//") && !value.includes("\\")
      ? value
      : "/account";
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    const form = new FormData(event.currentTarget);
    try {
      if (mode === "forgot") {
        await api("/api/auth/forgot-password", {
          method: "POST",
          body: JSON.stringify({ email: form.get("email") }),
        });
        setSuccess(
          "If an account exists for this address, password reset instructions have been requested.",
        );
        return;
      }
      if (mode === "reset") {
        const token = params.get("token");
        if (!token)
          throw new Error(
            "This reset link is missing its token. Request a new link.",
          );
        await api("/api/auth/reset-password", {
          method: "POST",
          body: JSON.stringify({ token, password: form.get("password") }),
        });
        setSuccess(
          "Your password has been changed. Sign in with your new password.",
        );
        return;
      }
      await api(`/api/auth/${mode}`, {
        method: "POST",
        body: JSON.stringify({
          email: form.get("email"),
          password: form.get("password"),
          ...(mode === "signup" ? { name: form.get("name") } : {}),
        }),
      });
      const current = await refresh();
      if (!current)
        throw new Error(
          "Your session could not be started. Please sign in again.",
        );
      router.replace(safeNext(params.get("next")));
      router.refresh();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="account-surface auth-layout">
      <section className="auth-content">
        <div className="auth-topbar">
          <Link href="/" className="auth-back">
            <ArrowLeft size={16} />
            {t(" Back to the store ")}
          </Link>
          <LanguageSwitcher />
        </div>
        <div className="auth-inner">
          <Link
            href="/"
            className="auth-brand"
            aria-label={t("Tameez Live home")}
          >
            <img src="/logo.svg" alt={t("Tameez")} width={100} height={100} />
          </Link>
          <span className="account-kicker">
            {t("TAMEEZ LIVE / YOUR ACCOUNT")}
          </span>
          <h1>{t(titles[mode])}</h1>
          <p className="account-muted">
            {t(
              mode === "login"
                ? "Sign in to manage your orders, addresses and saved gear."
                : mode === "signup"
                  ? "Create an account to place orders and keep track of your gear."
                  : "We’ll help you get back into your account.",
            )}
          </p>
          {success ? (
            <div className="account-success" role="status">
              <p>{t(success)}</p>
              <Link href="/login" className="account-button">
                {t("Back to sign in ")}
              </Link>
            </div>
          ) : (
            <form
              {...localizedFormMessages(locale, t)}
              onSubmit={submit}
              className="account-form"
            >
              {mode === "signup" && (
                <label>
                  {t("Full name ")}
                  <input
                    name="name"
                    autoComplete="name"
                    required
                    minLength={2}
                    maxLength={100}
                  />
                </label>
              )}
              {mode !== "reset" && (
                <label>
                  {t("Email address ")}
                  <input
                    name="email"
                    type="email"
                    spellCheck={false}
                    autoComplete="email"
                    required
                    maxLength={254}
                  />
                </label>
              )}
              {mode !== "forgot" && (
                <label>
                  {t("Password ")}
                  <div className="password-field">
                    <input
                      name="password"
                      dir="ltr"
                      aria-label={t("Password")}
                      type={visible ? "text" : "password"}
                      autoComplete={
                        mode === "login" ? "current-password" : "new-password"
                      }
                      required
                      minLength={mode === "login" ? 1 : 12}
                      maxLength={72}
                    />
                    <button
                      type="button"
                      aria-label={t(
                        visible ? "Hide password" : "Show password",
                      )}
                      onClick={() => setVisible(!visible)}
                    >
                      {visible ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                  </div>
                  {mode !== "login" && (
                    <small>
                      {t(
                        "Use at least 12 characters. A unique passphrase works well. ",
                      )}
                    </small>
                  )}
                </label>
              )}
              {mode === "login" && (
                <Link href="/forgot-password" className="account-text-link">
                  {t("Forgot your password? ")}
                </Link>
              )}
              {error && (
                <p className="account-error" role="alert">
                  {t(error)}
                </p>
              )}
              <button className="account-button" disabled={busy} type="submit">
                {busy ? (
                  <>
                    <LoaderCircle size={17} className="spin" />
                    {t(" Please wait ")}
                  </>
                ) : (
                  <>
                    {t(
                      mode === "login"
                        ? "Sign in"
                        : mode === "signup"
                          ? "Create account"
                          : mode === "forgot"
                            ? "Request reset link"
                            : "Change password",
                    )}
                    <ArrowRight size={17} />
                  </>
                )}
              </button>
            </form>
          )}
          <p className="auth-switch">
            {mode === "login" ? (
              <>
                {t("New to Tameez?")}
                {t(" ")}
                <Link
                  href={`/signup${params.get("next") ? `?next=${encodeURIComponent(safeNext(params.get("next")))}` : ""}`}
                >
                  {t("Create an account ")}
                </Link>
              </>
            ) : mode === "signup" ? (
              <>
                {t("Already have an account? ")}
                <Link href="/login">{t("Sign in")}</Link>
              </>
            ) : null}
          </p>
        </div>
        <p className="auth-footer">
          {t("Respect the craft. Bring the fight.")}
        </p>
      </section>
      <aside className="auth-image">
        <img
          src="/images/studio/model-hero-portrait.webp"
          alt={t("Tameez studio athlete wearing illustrated boxing gloves")}
          width={1122}
          height={1402}
        />
        <div>
          <p>
            {t("MADE FOR ")}
            <br />
            {locale === "en" && t("THE ")}
            <span>{t("FIGHT.")}</span>
          </p>
        </div>
      </aside>
    </main>
  );
}
