"use client";
import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useTransition,
  useState,
  type ReactNode,
} from "react";
import { useRouter } from "next/navigation";
import {
  DEFAULT_LOCALE,
  translate,
  type Locale,
  type Translator,
} from "./shared";
import { setWebsiteLocale } from "./actions";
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
  locale,
  children,
}: {
  locale: Locale;
  children: ReactNode;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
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
        startTransition(async () => {
          try {
            await setWebsiteLocale(next);
            router.refresh();
          } catch {
            setError(
              translate(locale, "Could not change language. Please try again."),
            );
          }
        });
      },
    }),
    [locale, pending, error, router],
  );
  return <Context.Provider value={value}>{children}</Context.Provider>;
}
export const useI18n = () => useContext(Context);
