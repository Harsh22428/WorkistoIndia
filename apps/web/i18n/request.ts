import { getRequestConfig } from "next-intl/server";
import { getLocale, loadMessages } from "@/lib/locale";

export default getRequestConfig(async () => {
  const locale = getLocale();
  const messages = await loadMessages(locale);
  return { locale, messages };
});
