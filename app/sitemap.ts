import type { MetadataRoute } from "next";
import { connection } from "next/server";
import { alternativasIdioma, IDIOMAS_SITIO } from "@/lib/seo";
import {
  COMUNIDADES,
  SLUG_NACIONAL,
} from "@/lib/convocatorias-comunidades";
import { listarConvocatoriasPublicas } from "@/lib/convocatorias-db";

const BASE = "https://opogenai.com";

const PAGINAS = [
  { ruta: "", prioridad: 1, frecuencia: "weekly" as const },
  { ruta: "/premium", prioridad: 0.9, frecuencia: "monthly" as const },
  { ruta: "/crear", prioridad: 0.8, frecuencia: "monthly" as const },
  { ruta: "/contacto", prioridad: 0.6, frecuencia: "yearly" as const },
  {
    ruta: "/legal/aviso-legal",
    prioridad: 0.3,
    frecuencia: "yearly" as const,
  },
  {
    ruta: "/legal/privacidad",
    prioridad: 0.3,
    frecuencia: "yearly" as const,
  },
];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  await connection();
  const ahora = new Date();
  let convocatorias: Awaited<ReturnType<typeof listarConvocatoriasPublicas>> = [];

  try {
    convocatorias = listarConvocatoriasPublicas();
  } catch {
    // El sitemap debe seguir respondiendo aunque la base aún no exista.
  }

  const paginas = PAGINAS.flatMap(({ ruta, prioridad, frecuencia }) =>
    IDIOMAS_SITIO.map((locale) => ({
      url: `${BASE}/${locale}${ruta}`,
      lastModified: ahora,
      changeFrequency: frecuencia,
      priority: prioridad,
      alternates: {
        languages: alternativasIdioma(ruta || "/"),
      },
    })),
  );

  const comunidades = COMUNIDADES.flatMap((comunidad) =>
    IDIOMAS_SITIO.map((locale) => ({
      url: `${BASE}/${locale}/convocatorias/comunidad/${comunidad.slug}`,
      lastModified: ahora,
      changeFrequency: "weekly" as const,
      priority: 0.7,
      alternates: {
        languages: alternativasIdioma(
          `/convocatorias/comunidad/${comunidad.slug}`,
        ),
      },
    })),
  );

  const nacional = IDIOMAS_SITIO.map((locale) => ({
    url: `${BASE}/${locale}/convocatorias/comunidad/${SLUG_NACIONAL}`,
    lastModified: ahora,
    changeFrequency: "weekly" as const,
    priority: 0.8,
    alternates: {
      languages: alternativasIdioma(
        `/convocatorias/comunidad/${SLUG_NACIONAL}`,
      ),
    },
  }));

  const noticias = convocatorias.flatMap((noticia) =>
    IDIOMAS_SITIO.map((locale) => ({
      url: `${BASE}/${locale}/convocatorias/${noticia.slug}`,
      lastModified: new Date(noticia.fechaPublicacion),
      changeFrequency: "monthly" as const,
      priority: 0.7,
      alternates: {
        languages: alternativasIdioma(`/convocatorias/${noticia.slug}`),
      },
    })),
  );

  return [...paginas, ...comunidades, ...nacional, ...noticias];
}
