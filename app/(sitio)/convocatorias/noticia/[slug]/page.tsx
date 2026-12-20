import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { connection } from "next/server";
import { Link } from "@/i18n/navigation";
import JsonLd from "@/components/JsonLd";
import BotonVolverArriba from "@/components/BotonVolverArriba";
import PlazasConvocatoria from "@/components/PlazasConvocatoria";
import { esFechaValida } from "@/lib/fechas";
import BotonCompartir from "@/components/BotonCompartir";
import { obtenerConvocatoriaPublica } from "@/lib/convocatorias-db";
import { alternativasIdioma } from "@/lib/seo";

export const instant = false;

type Props = { params: Promise<{ slug: string }> };

function extracto(cuerpo: string): string {
  const limpio = cuerpo.replace(/\s+/g, " ").trim();
  return limpio.length > 160 ? `${limpio.slice(0, 157).trimEnd()}…` : limpio;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  await connection();

  const [{ slug }, locale, t] = await Promise.all([
    params,
    getLocale(),
    getTranslations("Convocatorias"),
  ]);
  const noticia = obtenerConvocatoriaPublica(slug);

  if (!noticia) {
    return {
      title: t("notFound"),
      robots: { index: false, follow: false },
    };
  }

  return {
    title: noticia.titulo,
    description: extracto(noticia.cuerpo),
    alternates: {
      canonical: `https://opogenai.com/${locale}/convocatorias/noticia/${noticia.slug}`,
      languages: alternativasIdioma(`/convocatorias/noticia/${noticia.slug}`),
    },
  };
}

export default async function ConvocatoriaDetallePage({ params }: Props) {
  await connection();

  const [{ slug }, locale, t] = await Promise.all([
    params,
    getLocale(),
    getTranslations("Convocatorias"),
  ]);
  const noticia = obtenerConvocatoriaPublica(slug);

  if (!noticia) notFound();

  const esCorreccion = /corrigen? errores|correcci[oó]n de errores|rectificaci[oó]n/i.test(noticia.titulo);
  const formato = new Intl.DateTimeFormat(locale, { dateStyle: "long" });
  const articulo = {
    "@context": "https://schema.org",
    "@type": "NewsArticle",
    headline: noticia.titulo,
    description: extracto(noticia.cuerpo),
    datePublished: noticia.fechaPublicacion,
    dateModified: noticia.fechaPublicacion,
    articleSection: noticia.categoria || undefined,
    author: { "@type": "Organization", name: "OpoGen AI" },
    publisher: {
      "@type": "Organization",
      name: "OpoGen AI",
      logo: {
        "@type": "ImageObject",
        url: "https://opogenai.com/logo-completo.png",
      },
    },
    mainEntityOfPage: `https://opogenai.com/${locale}/convocatorias/noticia/${noticia.slug}`,
  };

  return (
    <main id="contenido" className="min-h-app bg-transparent font-sans">
      <JsonLd data={articulo} />

      <article className="mx-auto max-w-3xl px-5 py-12 sm:px-6 sm:py-16">
        <Link
          href="/convocatorias"
          className="inline-flex items-center gap-2 rounded-xl border border-[var(--th)] bg-[var(--card)] px-3.5 py-2 text-sm font-bold text-[var(--txt2)] transition-colors hover:text-[var(--azul)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--azul)]"
        >
          <span aria-hidden="true">←</span>
          {t("back")}
        </Link>

        <header className="mt-8">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            {noticia.categoria ? (
              <span className="rounded-full bg-[var(--azul)] px-2.5 py-1 font-bold text-white">
                {noticia.categoria}
              </span>
            ) : null}
            <time
              dateTime={
                esFechaValida(noticia.fechaPublicacion)
                  ? noticia.fechaPublicacion
                  : undefined
              }
              className="font-semibold text-[var(--txt3)]"
            >
              {esFechaValida(noticia.fechaPublicacion)
                ? formato.format(new Date(noticia.fechaPublicacion))
                : noticia.fechaPublicacion || t("notSpecified")}
            </time>
          </div>

          <h1 className="mt-3 text-balance text-3xl font-bold tracking-tight text-[var(--txt)] sm:text-4xl">
            {noticia.titulo}
          </h1>

          {noticia.categoriaPuesto || noticia.especialidad ? (
            <p className="mt-3">
              <span className="inline-flex max-w-full flex-wrap whitespace-normal break-words rounded-2xl border border-[var(--azul)]/20 bg-[var(--sel)] px-3 py-1 text-left text-sm font-bold leading-snug text-[var(--azul)]">
                {[noticia.categoriaPuesto, noticia.especialidad]
                  .filter(Boolean)
                  .join(" · ")}
              </span>
            </p>
          ) : null}

          <div className="mt-3 flex flex-wrap items-center gap-3">
            <BotonCompartir titulo={noticia.titulo} />
            {noticia.fuente ? (
              <p className="text-sm text-[var(--txt3)]">
                {t("source")}: {noticia.fuente}
              </p>
            ) : null}
          </div>

          <dl className="mt-5 grid gap-3 rounded-2xl border border-[var(--th)] bg-[var(--card)] p-4 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-xs font-bold uppercase tracking-wide text-[var(--txt3)]">
                {t("organism")}
              </dt>
              <dd className="mt-0.5 font-semibold text-[var(--txt2)]">
                {noticia.organismo || t("notSpecified")}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-bold uppercase tracking-wide text-[var(--txt3)]">
                {t("community")}
              </dt>
              <dd className="mt-0.5 font-semibold text-[var(--txt2)]">
                {noticia.comunidad || t("notSpecified")}
              </dd>
            </div>
            {!esCorreccion ? (
              <div>
                <dt className="text-xs font-bold uppercase tracking-wide text-[var(--txt3)]">
                  {t("places")}
                </dt>
                <dd className="mt-0.5 font-semibold text-[var(--txt2)]">
                  <PlazasConvocatoria
                    plazas={noticia.plazas}
                    plazasPorTurno={noticia.plazasPorTurno}
                    verBases={t("seeBases")}
                  />
                </dd>
              </div>
            ) : null}
            <div>
              <dt className="text-xs font-bold uppercase tracking-wide text-[var(--txt3)]">
                {t("deadline")}
              </dt>
              <dd className="mt-0.5 font-semibold text-[var(--txt2)]">
                {noticia.plazo || t("notSpecified")}
              </dd>
            </div>
          </dl>
        </header>

        <div className="mt-8 rounded-3xl border border-white/40 bg-gradient-to-br from-sky-100/80 to-blue-300/65 p-6 shadow-xl ring-1 ring-inset ring-sky-200/40 backdrop-blur-md dark:border-white/10 dark:bg-none dark:bg-[#141b2d]/50 dark:ring-sky-400/20 sm:p-8">
          <p className="whitespace-pre-line text-base leading-relaxed text-[var(--txt2)]">
            {noticia.cuerpo}
          </p>
        </div>
      </article>

      <BotonVolverArriba />
    </main>
  );
}
