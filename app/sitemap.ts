import type { MetadataRoute } from "next";
import { alternativasIdioma, IDIOMAS_SITIO } from "@/lib/seo";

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

export default function sitemap(): MetadataRoute.Sitemap {
  const ahora = new Date();

  return PAGINAS.flatMap(({ ruta, prioridad, frecuencia }) =>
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
}
