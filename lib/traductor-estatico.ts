import { createTranslator } from "use-intl/core";
import { routing } from "@/i18n/routing";
import { mensajesPorLocale } from "@/lib/mensajes";

type Locale = (typeof routing.locales)[number];

export function traductorEstatico(locale: string, namespace: string) {
  const localeValido = routing.locales.includes(locale as Locale)
    ? (locale as Locale)
    : routing.defaultLocale;

  return createTranslator({
    locale: localeValido,
    messages: mensajesPorLocale[localeValido] ?? {},
    namespace,
  });
}
