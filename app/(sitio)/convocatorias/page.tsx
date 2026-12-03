import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { connection } from "next/server";
import { Link } from "@/i18n/navigation";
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

function extracto(cuerpo: string): string {
  const limpio = cuerpo.replace(/\s+/g, " ").trim();
  return limpio.length > 180 ? `${limpio.slice(0, 177).trimEnd()}…` : limpio;
}

export default async function ConvocatoriasPage() {
  await connection();

  const [locale, t, convocatorias] = await Promise.all([
    getLocale(),
    getTranslations("Convocatorias"),
    Promise.resolve(listarConvocatoriasPublicas()),
  ]);

  const formato = new Intl.DateTimeFormat(locale, { dateStyle: "long" });

  return (
    <main id="contenido" className="min-h-app bg-transparent font-sans">
      <section className="mx-auto max-w-5xl px-5 py-12 sm:px-6 sm:py-16">
        <header className="max-w-2xl">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-[var(--azul)]">
            OpoGen AI
          </p>
          <h1 className="mt-2 text-balance text-3xl font-bold tracking-tight text-[var(--txt)] sm:text-4xl">
            {t("title")}
          </h1>
          <p className="mt-3 text-pretty leading-relaxed text-[var(--txt2)]">
            {t("subtitle")}
          </p>
        </header>

        {convocatorias.length === 0 ? (
          <p className="mt-10 rounded-2xl border border-dashed border-[var(--th)] bg-[var(--card)] p-6 text-sm text-[var(--txt2)]">
            {t("empty")}
          </p>
        ) : (
          <div className="mt-10 grid gap-5 sm:grid-cols-2">
            {convocatorias.map((noticia) => (
              <article
                key={noticia.id}
                className="group flex flex-col rounded-3xl border border-white/40 bg-gradient-to-br from-sky-100/80 to-blue-300/65 p-5 shadow-xl ring-1 ring-inset ring-sky-200/40 backdrop-blur-md transition-transform duration-300 hover:-translate-y-1 dark:border-white/10 dark:bg-none dark:bg-[#141b2d]/50 dark:ring-sky-400/20 motion-reduce:transform-none sm:p-6"
              >
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  {noticia.categoria ? (
                    <span className="rounded-full bg-[var(--azul)] px-2.5 py-1 font-bold text-white">
                      {noticia.categoria}
                    </span>
                  ) : null}
                  <time
                    dateTime={noticia.fechaPublicacion}
                    className="font-semibold text-[var(--txt2)]"
                  >
                    {formato.format(new Date(noticia.fechaPublicacion))}
                  </time>
                </div>

                <h2 className="mt-3 text-xl font-bold leading-snug text-[var(--txt)]">
                  <Link
                    href={`/convocatorias/${noticia.slug}`}
                    className="rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--azul)]"
                  >
                    {noticia.titulo}
                  </Link>
                </h2>

                <p className="mt-2 flex-1 text-sm leading-relaxed text-[var(--txt2)]">
                  {extracto(noticia.cuerpo)}
                </p>

                <div className="mt-4 flex items-center justify-between gap-3 border-t border-white/40 pt-3 text-xs dark:border-white/10">
                  <span className="truncate text-[var(--txt3)]">
                    {noticia.fuente ? `${t("source")}: ${noticia.fuente}` : ""}
                  </span>
                  <Link
                    href={`/convocatorias/${noticia.slug}`}
                    className="shrink-0 font-bold text-[var(--azul)] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--azul)]"
                  >
                    {t("readMore")} →
                  </Link>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
