import type { Metadata } from "next";
import { headers } from "next/headers";
import { getLocale } from "next-intl/server";
import { alternativasIdioma } from "@/lib/seo";

export async function generarMetadataRaiz(): Promise<Metadata> {
  const locale = await getLocale();
  const cabeceras = await headers();
  const pathname = cabeceras.get("x-opogen-pathname") || "/";
  const sinPrefijo =
    pathname.replace(
      /^\/(?:es|en|fr|de|it|pt)(?=\/|$)/,
      "",
    ) || "/";
  const canonicalPath =
    sinPrefijo === "/" ? `/${locale}` : `/${locale}${sinPrefijo}`;
  const canonical = new URL(canonicalPath, "https://opogenai.com").toString();

  return {
    metadataBase: new URL("https://opogenai.com"),
    icons: {
      icon: [{ url: "/favicon.svg", type: "image/svg+xml" }],
      shortcut: "/favicon.ico",
    },
    alternates: {
      canonical,
      languages: alternativasIdioma(sinPrefijo),
    },
    title: {
      default: "OpoGen AI | Exámenes tipo test con tus apuntes",
      template: "%s | OpoGen AI",
    },
    description:
      "Sube tus apuntes y genera exámenes tipo test personalizados para oposiciones, bachillerato, universidad y secundaria.",
    applicationName: "OpoGen AI",
    keywords: [
      "exámenes",
      "test",
      "apuntes",
      "inteligencia artificial",
      "oposiciones",
      "estudio",
    ],
    authors: [{ name: "OpoGen AI" }],
    openGraph: {
      title: "OpoGen AI",
      description:
        "Convierte tus apuntes en exámenes personalizados en segundos.",
      type: "website",
      locale: "es_ES",
      siteName: "OpoGen AI",
      url: canonical,
    },
    twitter: {
      card: "summary_large_image",
      title: "OpoGen AI",
      description:
        "Convierte tus apuntes en exámenes personalizados en segundos.",
    },
    robots: { index: true, follow: true },
  };
}
