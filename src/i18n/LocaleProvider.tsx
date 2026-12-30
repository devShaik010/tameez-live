"use client";
/* eslint-disable react-hooks/set-state-in-effect */
import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  DEFAULT_LOCALE,
  LOCALE_COOKIE,
  isLocale,
  translate,
  type Locale,
  type Translator,
} from "./shared";
type LocaleContext = {
  locale: Locale;
  t: Translator;
  changeLocale: (locale: Locale) => void;
  pending: boolean;
  error: string;
};
const Context = createContext<LocaleContext>({
  locale: DEFAULT_LOCALE,
  t: (message) => translate(DEFAULT_LOCALE, message),
  changeLocale: () => {},
  pending: false,
  error: "",
});
export function LocaleProvider({
  locale: initialLocale,
  children,
}: {
  locale: Locale;
  children: ReactNode;
}) {
  const [locale, setLocale] = useState(initialLocale);
  const pending = false;
  useEffect(() => {
    try {
      const saved = localStorage.getItem(LOCALE_COOKIE);
      if (isLocale(saved)) setLocale(saved);
    } catch {
      // Use the rendered language when browser storage is unavailable.
    }
  }, []);
  const [error, setError] = useState("");
  useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = locale === "ar" ? "rtl" : "ltr";
  }, [locale]);
  const value = useMemo<LocaleContext>(
    () => ({
      locale,
      t: (message) => translate(locale, message),
      pending,
      error,
      changeLocale: (next) => {
        if (next === locale || pending) return;
        setError("");
        setLocale(next);
        try {
          localStorage.setItem(LOCALE_COOKIE, next);
          document.cookie = `${LOCALE_COOKIE}=${next}; Path=/; Max-Age=31536000; SameSite=Lax`;
        } catch {
          // The selected language remains usable when browser storage is unavailable.
        }
      },
    }),
    [locale, pending, error],
  );
  return <Context.Provider value={value}>{children}</Context.Provider>;
}
export const useI18n = () => useContext(Context);
