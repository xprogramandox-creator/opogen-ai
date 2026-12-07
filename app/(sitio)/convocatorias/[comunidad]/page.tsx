import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { obtenerConvocatoriaPublica } from "@/lib/convocatorias-db";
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
import {
  NOMBRE_NACIONAL,
  SLUG_NACIONAL,
  comunidadPorSlug,
} from "@/lib/convocatorias-comunidades";
import { alternativasIdioma } from "@/lib/seo";

export const instant = false;

type Props = {
  params: Promise<{ comunidad: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

function datosComunidad(slug: string) {
  if (slug === SLUG_NACIONAL) {
    return { slug, nombre: NOMBRE_NACIONAL, nacional: true };
  }
  const comunidad = comunidadPorSlug(slug);
  return comunidad ? { ...comunidad, nacional: false } : null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  await connection();

  const [{ comunidad: slug }, locale, t] = await Promise.all([
    params,
    getLocale(),
    getTranslations("Convocatorias"),
  ]);
  const comunidad = datosComunidad(slug);

  if (!comunidad) {
    return {
      title: t("notFound"),
      robots: { index: false, follow: false },
    };
  }

  const ruta = `/convocatorias/${slug}`;
  return {
    title: `${comunidad.nombre} | ${t("title")}`,
    description: comunidad.nacional
      ? t("nationalSubtitle")
      : t("communitySubtitle", { comunidad: comunidad.nombre }),
    alternates: {
      canonical: `https://opogenai.com/${locale}${ruta}`,
      languages: alternativasIdioma(ruta),
    },
  };
}

export default async function ConvocatoriasComunidadPage({
  params,
  searchParams,
}: Props) {
  await connection();

  const [{ comunidad: slug }, t] = await Promise.all([
    params,
    getTranslations("Convocatorias"),
  ]);
  const comunidad = datosComunidad(slug);
  if (!comunidad) {
    const noticia = obtenerConvocatoriaPublica(slug);
    if (noticia) redirect(`/convocatorias/noticia/${noticia.slug}`);
    notFound();
  }

  const parametros = await searchParams;
  const busqueda =
    typeof parametros.q === "string" ? parametros.q.trim().slice(0, 120) : "";
  const solicitada = paginaDesde(parametros.page);
  const filtro = comunidad.nacional
    ? { nacional: true as const, busqueda }
    : { comunidad: comunidad.nombre, busqueda };
  const total = contarConvocatoriasPublicas(filtro);
  const totalPaginas = totalDePaginas(total);
  const pagina = Math.min(solicitada, totalPaginas);
  const noticias = listarConvocatoriasPublicas({
    ...filtro,
    limite: CONVOCATORIAS_POR_PAGINA,
    desplazamiento: desplazamientoDePagina(pagina),
    resumen: true,
  });

  return (
    <ListaConvocatorias
      noticias={noticias}
      activa={slug}
      pagina={pagina}
      totalPaginas={totalPaginas}
      total={total}
      busquedaInicial={busqueda}
      titulo={comunidad.nombre}
      subtitulo={
        comunidad.nacional
          ? t("nationalSubtitle")
          : t("communitySubtitle", { comunidad: comunidad.nombre })
      }
    />
  );
}
