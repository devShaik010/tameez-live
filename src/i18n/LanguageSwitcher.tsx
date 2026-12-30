"use client";
import { useI18n } from "./LocaleProvider";
export default function LanguageSwitcher() {
  const { locale, t, changeLocale, pending, error } = useI18n();
  return (
    <div className="language-control">
      <div
        className="language-switch"
        role="group"
        aria-label={t("Website language")}
        aria-busy={pending}
        dir="ltr"
      >
        <button
          type="button"
          lang="en"
          aria-pressed={locale === "en"}
          disabled={pending}
          onClick={() => changeLocale("en")}
        >
          EN
        </button>
        <button
          type="button"
          lang="ar"
          aria-pressed={locale === "ar"}
          disabled={pending}
          onClick={() => changeLocale("ar")}
        >
          العربية
        </button>
      </div>
      <span className="sr-only" role="status">
        {pending ? t("Changing language…") : ""}
      </span>
      {error && (
        <p className="language-error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
