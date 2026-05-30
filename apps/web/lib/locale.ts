import { cookies } from "next/headers";

export const SUPPORTED_LOCALES = ["en", "hi"] as const;
export type Locale = (typeof SUPPORTED_LOCALES)[number];
export const DEFAULT_LOCALE: Locale = "en";
export const LOCALE_COOKIE = "wi_locale";

export function getLocale(): Locale {
  const c = cookies().get(LOCALE_COOKIE)?.value;
  return SUPPORTED_LOCALES.includes(c as Locale) ? (c as Locale) : DEFAULT_LOCALE;
}

export async function loadMessages(locale: Locale) {
  return (await import(`../messages/${locale}.json`)).default;
}
