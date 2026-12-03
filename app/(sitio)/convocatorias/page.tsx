import type { Metadata } from "next";
import { connection } from "next/server";
import { getLocale, getTranslations } from "next-intl/server";
import ListaConvocatorias from "@/components/ListaConvocatorias";
import { listarConvocatoriasPublicas } from "@/lib/convocatorias-db";
import { alternativasIdioma } from "@/lib/seo";

export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
  await connection();

  const [locale, t] = await Promise.all([
    getLocale(),
    getTranslations("Convocatorias"),
  ]);

  return {
    title: t("title"),
    description: t("subtitle"),
    alternates: {
      canonical: `https://opogenai.com/${locale}/convocatorias`,
      languages: alternativasIdioma("/convocatorias"),
    },
  };
}

export default async function ConvocatoriasPage() {
  await connection();
  const noticias = await Promise.resolve(listarConvocatoriasPublicas());

  return <ListaConvocatorias noticias={noticias} activa="todas" />;
}
