"use client";

import { useEffect, useMemo, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import BotonVolverArriba from "@/components/BotonVolverArriba";
import MarcaOpoGen from "@/components/MarcaOpoGen";
import BotonCompartir from "@/components/BotonCompartir";
import PlazasConvocatoria from "@/components/PlazasConvocatoria";
import { esFechaValida } from "@/lib/fechas";
import type { Convocatoria } from "@/lib/convocatorias-db";
import {
  COMUNIDADES,
  NOMBRE_NACIONAL,
  SLUG_NACIONAL,
  esNacional,
  inferirComunidad,
  normalizarComunidad,
} from "@/lib/convocatorias-comunidades";

type Props = {
  noticias: Convocatoria[];
  activa: string;
  titulo?: string;
  subtitulo?: string;
  pagina?: number;
  totalPaginas?: number;
  total?: number;
  busquedaInicial?: string;
};

function sinAcentos(valor: string): string {
  return valor
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

function paginasVisibles(actual: number, total: number): number[] {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);

  const inicio = Math.max(1, Math.min(actual - 2, total - 6));
  return Array.from({ length: 7 }, (_, i) => inicio + i);
}

function extracto(cuerpo: string): string {
  const limpio = cuerpo.replace(/\s+/g, " ").trim();
  return limpio.length > 180 ? `${limpio.slice(0, 177).trimEnd()}…` : limpio;
}

function comunidadDeNoticia(noticia: Convocatoria): string {
  return (
    normalizarComunidad(noticia.comunidad) ||
    inferirComunidad(noticia.organismo, noticia.titulo) ||
    ""
  );
}

export function filtrarConvocatorias(
  noticias: Convocatoria[],
  activa: string,
): Convocatoria[] {
  if (activa === "todas") return noticias;

  if (activa === SLUG_NACIONAL) {
    return noticias.filter((noticia) =>
      esNacional(noticia.categoria, comunidadDeNoticia(noticia)),
    );
  }

  const comunidad = COMUNIDADES.find((item) => item.slug === activa);
  if (!comunidad) return [];

  return noticias.filter(
    (noticia) => comunidadDeNoticia(noticia) === comunidad.nombre,
  );
}

export default function ListaConvocatorias({
  noticias,
  activa,
  titulo,
  subtitulo,
  pagina = 1,
  totalPaginas = 1,
  total,
  busquedaInicial = "",
}: Props) {
  const t = useTranslations("Convocatorias");
  const locale = useLocale();
  const router = useRouter();
  const pathname = usePathname();
  const [busqueda, setBusqueda] = useState(busquedaInicial);

  const formato = useMemo(
    () => new Intl.DateTimeFormat(locale, { dateStyle: "long" }),
    [locale],
  );

  useEffect(() => {
    if (busqueda === busquedaInicial) return;

    const id = window.setTimeout(() => {
      const parametros = new URLSearchParams();

      if (busqueda.trim()) parametros.set("q", busqueda.trim());

      const query = parametros.toString();
      router.replace(`${pathname}${query ? `?${query}` : ""}`, {
        scroll: false,
      });
    }, 350);

    return () => window.clearTimeout(id);
  }, [busqueda, busquedaInicial, pathname, router]);

  const visibles = useMemo(() => {
    const termino = sinAcentos(busqueda.trim());

    if (!termino) return noticias;

    return noticias.filter((noticia) =>
      sinAcentos(
        `${noticia.titulo} ${noticia.cuerpo} ${noticia.organismo} ${noticia.categoria} ${noticia.comunidad}`,
      ).includes(termino),
    );
  }, [noticias, busqueda]);

  const totalResultados = total ?? noticias.length;

  function cambiarPagina(destino: number): void {
    if (destino < 1 || destino > totalPaginas || destino === pagina) return;

    const parametros = new URLSearchParams();
    if (busqueda.trim()) parametros.set("q", busqueda.trim());
    if (destino > 1) parametros.set("page", String(destino));

    const query = parametros.toString();
    router.push(`${pathname}${query ? `?${query}` : ""}`);
  }

  function cambiarComunidad(destino: string): void {
    const base = pathname.replace(/\/convocatorias(?:\/.*)?$/, "");
    const ruta = `${base}/convocatorias${destino === "todas" ? "" : `/${destino}`}`;
    const parametros = new URLSearchParams();
    if (busqueda.trim()) parametros.set("q", busqueda.trim());
    const query = parametros.toString();
    router.push(`${ruta}${query ? `?${query}` : ""}`);
  }

  return (
    <main id="contenido" className="min-h-app bg-transparent font-sans">
      <section className="mx-auto max-w-5xl px-5 py-12 sm:px-6 sm:py-16">
        <header className="max-w-2xl">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-[var(--azul)]">
            <MarcaOpoGen />
          </p>
          <h1 className="mt-2 text-balance text-3xl font-bold tracking-tight text-[var(--txt)] sm:text-4xl">
            {titulo ?? t("title")}
          </h1>
          <p className="mt-3 text-pretty leading-relaxed text-[var(--txt2)]">
            {subtitulo ?? t("subtitle")}
          </p>
        </header>

        <div className="mt-7 grid gap-3 sm:grid-cols-[minmax(0,1fr)_280px]">
          <label className="grid gap-1.5 text-xs font-bold uppercase tracking-wide text-[var(--txt2)]">
            {t("search")}
            <input
              type="search"
              value={busqueda}
              onChange={(evento) => setBusqueda(evento.target.value)}
              placeholder={t("searchPlaceholder")}
              className="h-11 w-full rounded-xl border border-[var(--th)] bg-[var(--card)] px-3.5 text-sm font-normal normal-case tracking-normal text-[var(--txt)] outline-none placeholder:text-[var(--txt3)] focus:border-[var(--azul)] focus:ring-2 focus:ring-[var(--azul)]/25"
            />
          </label>

          <label className="grid gap-1.5 text-xs font-bold uppercase tracking-wide text-[var(--txt2)]">
            {t("communityFilter")}
            <select
              value={activa}
              onChange={(evento) => cambiarComunidad(evento.target.value)}
              className="h-11 w-full rounded-xl border border-[var(--th)] bg-[var(--card)] px-3.5 text-sm font-normal normal-case tracking-normal text-[var(--txt)] outline-none focus:border-[var(--azul)] focus:ring-2 focus:ring-[var(--azul)]/25"
            >
              <option value="todas">{t("all")}</option>
              <option value={SLUG_NACIONAL}>{NOMBRE_NACIONAL}</option>
              {COMUNIDADES.map((comunidad) => (
                <option key={comunidad.slug} value={comunidad.slug}>
                  {comunidad.nombre}
                </option>
              ))}
            </select>
          </label>
        </div>

        <p className="mt-4 text-xs font-semibold text-[var(--txt3)]" role="status">
          {totalResultados} {t("results")}
        </p>

        {visibles.length === 0 ? (
          <p className="mt-6 rounded-2xl border border-dashed border-[var(--th)] bg-[var(--card)] p-6 text-sm text-[var(--txt2)]">
            {t("noResults")}
          </p>
        ) : (
          <div className="mt-6 grid gap-5 sm:grid-cols-2">
            {visibles.map((noticia) => {
              const esCorreccion = /corrigen? errores|correcci[oó]n de errores|rectificaci[oó]n/i.test(
                noticia.titulo,
              );

              return (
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
                  {noticia.comunidad ? (
                    <span className="rounded-full bg-white/60 px-2.5 py-1 font-semibold text-[var(--txt2)] dark:bg-white/10">
                      {noticia.comunidad}
                    </span>
                  ) : null}
                  <time
                    dateTime={
                      esFechaValida(noticia.fechaPublicacion)
                        ? noticia.fechaPublicacion
                        : undefined
                    }
                    className="font-semibold text-[var(--txt2)]"
                  >
                    {esFechaValida(noticia.fechaPublicacion)
                      ? formato.format(new Date(noticia.fechaPublicacion))
                      : noticia.fechaPublicacion || t("notSpecified")}
                  </time>
                </div>

                <h2 className="mt-3 text-xl font-bold leading-snug text-[var(--txt)]">
                  <Link
                    href={`/convocatorias/noticia/${noticia.slug}`}
                    prefetch={false}
                    className="rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--azul)]"
                  >
                    {noticia.titulo}
                  </Link>
                </h2>

                {noticia.categoriaPuesto || noticia.especialidad ? (
                  <span className="mt-2 inline-flex max-w-full flex-wrap whitespace-normal break-words rounded-2xl border border-[var(--azul)]/20 bg-[var(--sel)] px-2.5 py-1 text-left text-xs font-bold leading-snug text-[var(--azul)]">
                    {[noticia.categoriaPuesto, noticia.especialidad]
                      .filter(Boolean)
                      .join(" · ")}
                  </span>
                ) : null}

                {noticia.organismo ? (
                  <p className="mt-2 text-xs font-bold text-[var(--txt2)]">
                    {noticia.organismo}
                  </p>
                ) : null}

                <p className="mt-2 flex-1 text-sm leading-relaxed text-[var(--txt2)]">
                  {extracto(noticia.cuerpo)}
                </p>

                <dl
                  className={`mt-3 grid gap-2 text-xs ${
                    esCorreccion ? "grid-cols-2" : "grid-cols-3"
                  }`}
                >
                  <div>
                    <dt className="text-[var(--txt3)]">{t("community")}</dt>
                    <dd className="font-semibold text-[var(--txt2)]">
                      {noticia.comunidad || t("notSpecified")}
                    </dd>
                  </div>
                  {!esCorreccion ? (
                    <div>
                      <dt className="text-[var(--txt3)]">{t("places")}</dt>
                      <dd className="font-semibold text-[var(--txt2)]">
                        <PlazasConvocatoria
                          plazas={noticia.plazas}
                          plazasPorTurno={noticia.plazasPorTurno}
                          verBases={t("seeBases")}
                        />
                      </dd>
                    </div>
                  ) : null}
                  <div>
                    <dt className="text-[var(--txt3)]">{t("deadline")}</dt>
                    <dd className="font-semibold text-[var(--txt2)]">
                      {noticia.plazo || t("notSpecified")}
                    </dd>
                  </div>
                </dl>

                <div className="mt-4 flex items-center justify-between gap-2 border-t border-white/40 pt-3 text-xs dark:border-white/10">
                  <span className="truncate text-[var(--txt3)]">
                    {noticia.fuente ? `${t("source")}: ${noticia.fuente}` : ""}
                  </span>
                  <BotonCompartir
                    titulo={noticia.titulo}
                    url={`/convocatorias/noticia/${noticia.slug}`}
                    className="shrink-0"
                  />
                  <Link
                    href={`/convocatorias/noticia/${noticia.slug}`}
                    prefetch={false}
                    className="shrink-0 font-bold text-[var(--azul)] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--azul)]"
                  >
                    {t("readMore")} →
                  </Link>
                </div>
              </article>
              );
            })}
          </div>
        )}
        {totalPaginas > 1 ? (
          <nav
            aria-label={t("pagination")}
            className="mt-8 flex flex-wrap items-center justify-center gap-2 rounded-2xl border border-white/40 bg-[var(--card)]/70 p-3 shadow-lg backdrop-blur-md dark:border-white/10 dark:bg-[#141b2d]/60"
          >
            <button
              type="button"
              onClick={() => cambiarPagina(pagina - 1)}
              disabled={pagina <= 1}
              className="rounded-xl border border-[var(--th)] bg-[var(--card2)] px-3 py-2 text-sm font-bold text-[var(--txt)] disabled:cursor-not-allowed disabled:opacity-40"
            >
              ← {t("previous")}
            </button>

            {paginasVisibles(pagina, totalPaginas).map((numero) => (
              <button
                key={numero}
                type="button"
                onClick={() => cambiarPagina(numero)}
                aria-current={numero === pagina ? "page" : undefined}
                className={`h-10 min-w-10 rounded-xl px-3 text-sm font-bold transition-colors ${
                  numero === pagina
                    ? "bg-[var(--azul)] text-white"
                    : "border border-[var(--th)] bg-[var(--card2)] text-[var(--txt2)] hover:text-[var(--txt)]"
                }`}
              >
                {numero}
              </button>
            ))}

            <button
              type="button"
              onClick={() => cambiarPagina(pagina + 1)}
              disabled={pagina >= totalPaginas}
              className="rounded-xl border border-[var(--th)] bg-[var(--card2)] px-3 py-2 text-sm font-bold text-[var(--txt)] disabled:cursor-not-allowed disabled:opacity-40"
            >
              {t("next")} →
            </button>

            <span className="w-full text-center text-xs font-semibold text-[var(--txt3)] sm:w-auto">
              {t("page")} {pagina} / {totalPaginas}
            </span>
          </nav>
        ) : null}
      </section>

      <BotonVolverArriba />
    </main>
  );
}
