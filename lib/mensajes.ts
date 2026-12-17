import type { NextIntlClientProvider } from "next-intl";
import { routing } from "@/i18n/routing";
import es from "@/messages/es.json";
import en from "@/messages/en.json";
import fr from "@/messages/fr.json";
import de from "@/messages/de.json";
import it from "@/messages/it.json";
import pt from "@/messages/pt.json";

type Locale = (typeof routing.locales)[number];
type Mensajes = Parameters<typeof NextIntlClientProvider>[0]["messages"];

export const mensajesPorLocale: Record<Locale, Mensajes> = {
  es,
  en,
  fr,
  de,
  it,
  pt,
};
