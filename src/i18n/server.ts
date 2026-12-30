import "server-only";
import { cookies } from "next/headers";
import { DEFAULT_LOCALE, LOCALE_COOKIE, isLocale, translate } from "./shared";
export async function getLocale() {
  const value = (await cookies()).get(LOCALE_COOKIE)?.value;
  return isLocale(value) ? value : DEFAULT_LOCALE;
}
export async function getI18n() {
  const locale = await getLocale();
  return {
    locale,
    t: (message: string | number | null | undefined) =>
      translate(locale, message),
  };
}
