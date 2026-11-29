import type { ReactNode } from "react";
import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { alternativasIdioma } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const [locale, t] = await Promise.all([
    getLocale(),
    getTranslations("Contacto"),
  ]);

  return {
    title: t("title"),
    description: t("intro"),
    alternates: {
      canonical: `https://opogenai.com/${locale}/contacto`,
      languages: alternativasIdioma("/contacto"),
    },
  };
}

export default function ContactoLayout({ children }: { children: ReactNode }) {
  return children;
}
