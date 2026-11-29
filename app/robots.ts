import type { MetadataRoute } from "next";

const PRIVADAS = [
  "/admin",
  "/api",
  "/dashboard",
  "/mi-espacio",
  "/cuenta",
  "/estadisticas",
  "/agenda",
  "/arcade",
  "/kids",
  "/checkout",
  "/forgot-password",
  "/reset-password",
  "/restablecer-contrasena",
];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: PRIVADAS.flatMap((ruta) => [ruta, `/*${ruta}`]),
      },
    ],
    sitemap: "https://opogenai.com/sitemap.xml",
    host: "https://opogenai.com",
  };
}
