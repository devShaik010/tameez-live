"use server";
import { cookies } from "next/headers";
import { isLocale, LOCALE_COOKIE } from "./shared";
export async function setWebsiteLocale(value: string) {
  if (!isLocale(value)) throw new Error("Unsupported language");
  (await cookies()).set(LOCALE_COOKIE, value, {
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
    sameSite: "lax",
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
  });
}
