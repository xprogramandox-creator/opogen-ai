import type { Metadata } from "next";
import { connection } from "next/server";
import { getLocale, getTranslations } from "next-intl/server";
import ListaConvocatorias from "@/components/ListaConvocatorias";
import {
  contarConvocatoriasPublicas,
  listarConvocatoriasPublicas,
} from "@/lib/convocatorias-db";
import {
  CONVOCATORIAS_POR_PAGINA,
  desplazamientoDePagina,
  paginaDesde,
  totalDePaginas,
} from "@/lib/convocatorias-paginacion";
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

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function ConvocatoriasPage({ searchParams }: Props) {
  await connection();

  const parametros = await searchParams;
  const busqueda =
    typeof parametros.q === "string" ? parametros.q.trim().slice(0, 120) : "";
  const solicitada = paginaDesde(parametros.page);
  const total = contarConvocatoriasPublicas({ busqueda });
  const totalPaginas = totalDePaginas(total);
  const pagina = Math.min(solicitada, totalPaginas);
  const noticias = listarConvocatoriasPublicas({
    limite: CONVOCATORIAS_POR_PAGINA,
    desplazamiento: desplazamientoDePagina(pagina),
    busqueda,
    resumen: true,
  });

  return (
    <ListaConvocatorias
      noticias={noticias}
      activa="todas"
      pagina={pagina}
      totalPaginas={totalPaginas}
      total={total}
      busquedaInicial={busqueda}
    />
  );
}
