"use client";

import { useLocale, useTranslations } from "next-intl";
import { usePathname, useRouter } from "next/navigation";
import { routing, LOCALE_COOKIE } from "@/i18n/routing";
import { Globe } from "lucide-react";

const ETIQUETAS: Record<string, string> = {
  es: "ES",
  en: "EN",
  fr: "FR",
  de: "DE",
  it: "IT",
  pt: "PT",
};

export default function SelectorIdioma() {
  const locale = useLocale();
  const t = useTranslations("Header");
  const pathname = usePathname();
  const router = useRouter();

  function cambiarIdioma(nuevo: string): void {
    if (!routing.locales.includes(nuevo as (typeof routing.locales)[number])) {
      return;
    }

    document.cookie = `${LOCALE_COOKIE}=${nuevo}; path=/; max-age=31536000; samesite=lax${
      window.location.protocol === "https:" ? "; secure" : ""
    }`;

    const prefijo = new RegExp(
      `^/(${routing.locales.join("|")})(?=/|$)`,
    );
    const tienePrefijo = prefijo.test(pathname);

    let destino: string;

    if (tienePrefijo) {
      // /es -> /en, /es/crear -> /en/crear, /fr/mi-espacio -> /de/mi-espacio
      const sinPrefijo = pathname.replace(prefijo, "") || "/";
      destino = `/${nuevo}${sinPrefijo === "/" ? "" : sinPrefijo}`;
    } else {
      // Rutas de la app que no llevan prefijo (/crear, /mi-espacio…):
      // se mantiene la misma ruta y el idioma se resuelve por la cookie.
      destino = pathname === "/" ? `/${nuevo}` : pathname;
    }

    router.push(
      `${destino}${window.location.search}${window.location.hash}`,
    );
    router.refresh();
  }

  return (
    <label className="inline-flex h-11 shrink-0 items-center gap-1 rounded-full border border-[var(--th)] bg-[var(--card)] px-2.5 text-[var(--txt)] transition-colors focus-within:ring-2 focus-within:ring-[var(--azul)] focus-within:ring-offset-2">
      <span className="sr-only">{t("language")}</span>
      <Globe
        className="h-4 w-4 shrink-0 text-[var(--txt2)]"
        strokeWidth={2}
        aria-hidden="true"
      />
      <select
        value={locale}
        onChange={(evento) => cambiarIdioma(evento.target.value)}
        aria-label={t("language")}
        className="min-h-11 cursor-pointer rounded-full bg-transparent pr-0.5 text-sm font-bold text-[var(--txt)] outline-none dark:text-white"
      >
        {routing.locales.map((codigo) => (
          <option
            key={codigo}
            value={codigo}
            className="bg-[var(--card)] text-[var(--txt)] dark:bg-slate-800 dark:text-white"
          >
            {ETIQUETAS[codigo] ?? codigo.toUpperCase()}
          </option>
        ))}
      </select>
    </label>
  );
}
