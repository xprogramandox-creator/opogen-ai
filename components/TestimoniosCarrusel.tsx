"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { esFechaValida } from "@/lib/fechas";
import { ChevronLeft, ChevronRight, Quote, Star } from "lucide-react";

type Testimonio = {
  id: number;
  nombreVisible: string;
  texto: string;
  fecha: string;
  oposicion?: string;
  puntuacion?: number;
};

const AVATAR_COLORES = [
  "bg-[#D9362E]",
  "bg-[#B45309]",
  "bg-emerald-700",
  "bg-violet-700",
  "bg-sky-700",
] as const;

function inicialDe(nombre: string): string {
  return nombre.trim().charAt(0).toUpperCase() || "?";
}

const INTERVALO_MS = 6_000;
const SALIDA_MS = 280;
const ENTRADA_MS = 560;

type Fase = "quieta" | "salida" | "entrada";

export default function TestimoniosCarrusel() {
  const t = useTranslations("Landing.testimonials");
  const locale = useLocale();
  const [testimonios, setTestimonios] = useState<Testimonio[]>([]);
  const [indice, setIndice] = useState(0);
  const [fase, setFase] = useState<Fase>("quieta");
  const [pausado, setPausado] = useState(false);
  const animando = useRef(false);
  const reducido = useRef(false);
  const temporizadorSalida = useRef<number | null>(null);
  const temporizadorEntrada = useRef<number | null>(null);

  useEffect(() => {
    reducido.current =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    return () => {
      if (temporizadorSalida.current) {
        window.clearTimeout(temporizadorSalida.current);
      }
      if (temporizadorEntrada.current) {
        window.clearTimeout(temporizadorEntrada.current);
      }
    };
  }, []);

  useEffect(() => {
    let activo = true;

    void (async () => {
      try {
        const res = await fetch(
          `/api/testimonios/aprobados?locale=${encodeURIComponent(locale)}`,
          { cache: "no-store" },
        );

        if (!res.ok) return;

        const datos = (await res.json().catch(() => ({}))) as {
          testimonios?: unknown;
        };
        const lista = Array.isArray(datos.testimonios)
          ? (datos.testimonios.filter(
              (item): item is Testimonio =>
                Boolean(
                  item &&
                    typeof item === "object" &&
                    typeof (item as Testimonio).nombreVisible === "string" &&
                    typeof (item as Testimonio).texto === "string",
                ),
            ) as Testimonio[])
          : [];

        if (activo) {
          setTestimonios(lista);
          setIndice(0);
          setFase("quieta");
        }
      } catch {
        // Sin testimonios no se muestra la sección.
      }
    })();

    return () => {
      activo = false;
    };
  }, [locale]);

  const total = testimonios.length;

  const irA = useCallback(
    (destino: number) => {
      if (total < 2 || animando.current) return;

      const normalizado = ((destino % total) + total) % total;

      if (normalizado === indice) return;

      if (reducido.current) {
        setIndice(normalizado);
        return;
      }

      animando.current = true;
      setFase("salida");

      temporizadorSalida.current = window.setTimeout(() => {
        setIndice(normalizado);
        setFase("entrada");

        temporizadorEntrada.current = window.setTimeout(() => {
          setFase("quieta");
          animando.current = false;
        }, ENTRADA_MS);
      }, SALIDA_MS);
    },
    [indice, total],
  );

  const avanzar = useCallback(() => irA(indice + 1), [indice, irA]);
  const retroceder = useCallback(() => irA(indice - 1), [indice, irA]);

  useEffect(() => {
    if (total < 2 || pausado) return;

    const id = window.setInterval(avanzar, INTERVALO_MS);

    return () => window.clearInterval(id);
  }, [total, pausado, avanzar]);

  const fechas = useMemo(() => {
    const formato = new Intl.DateTimeFormat(locale, {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });

    return new Map(
      testimonios.map((testimonio) => [
        testimonio.id,
        esFechaValida(testimonio.fecha)
          ? formato.format(new Date(testimonio.fecha))
          : testimonio.fecha,
      ]),
    );
  }, [testimonios, locale]);

  if (total === 0) return null;

  const visibles = Array.from(
    { length: Math.min(3, total) },
    (_, posicion) => testimonios[(indice + posicion) % total],
  );
  const claseAnimacion =
    fase === "salida"
      ? "animate-testimonio-salida"
      : fase === "entrada"
        ? "animate-testimonio-entrada"
        : "";

  return (
    <section
      aria-labelledby="titulo-testimonios"
      aria-roledescription="carousel"
      className="relative z-10 mx-auto max-w-6xl px-5 pb-16 sm:px-6"
      onMouseEnter={() => setPausado(true)}
      onMouseLeave={() => setPausado(false)}
      onFocusCapture={() => setPausado(true)}
      onBlurCapture={() => setPausado(false)}
    >
      <div className="mb-8 text-center">
        <h2
          id="titulo-testimonios"
          className="text-balance text-3xl font-bold tracking-tight text-[var(--txt)] sm:text-4xl"
        >
          {t("title")}
        </h2>
        <p className="mx-auto mt-3 max-w-2xl text-pretty text-[var(--txt2)]">
          {t("subtitle")}
        </p>
      </div>

      <div
        className={`grid grid-cols-1 items-stretch gap-5 md:grid-cols-3 md:gap-6 ${claseAnimacion}`}
        aria-live="polite"
        aria-atomic="false"
      >
        {visibles.map((testimonio, posicion) => {
          const puntuacion = testimonio.puntuacion ?? 5;
          const inicial = inicialDe(
            testimonio.nombreVisible || t("anonymous"),
          );
          const colorAvatar =
            AVATAR_COLORES[
              Math.abs(testimonio.id + indice + posicion) %
                AVATAR_COLORES.length
            ];

          return (
            <figure
              key={testimonio.id}
              className={`h-full flex-col rounded-3xl border border-[var(--th)] bg-[var(--card)]/80 p-5 shadow-xl backdrop-blur-xl sm:p-6 ${
                posicion === 0 ? "flex" : "hidden md:flex"
              }`}
            >
              <figcaption className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 items-center gap-3">
                  <span
                    aria-hidden="true"
                    className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-sm font-black text-white shadow-sm ${colorAvatar}`}
                  >
                    {inicial}
                  </span>
                  <div className="min-w-0">
                    <span className="block truncate text-sm font-bold text-[var(--txt)]">
                      {testimonio.nombreVisible || t("anonymous")}
                    </span>
                    <span className="mt-0.5 block text-xs leading-snug text-[var(--txt3)]">
                      {testimonio.oposicion || t("genericOpposition")}
                    </span>
                  </div>
                </div>

                <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[var(--oro)]/30 bg-[var(--oro)]/15 px-2.5 py-1 text-xs font-bold text-[var(--oro-t)]">
                  <Star
                    className="h-3 w-3 fill-current"
                    strokeWidth={1.5}
                    aria-hidden="true"
                  />
                  {puntuacion}/5
                </span>
              </figcaption>

              <Quote
                className="mt-4 h-5 w-5 shrink-0 text-[var(--azul)]"
                strokeWidth={2}
                aria-hidden="true"
              />
              <blockquote className="mt-2 flex-1 text-sm leading-relaxed text-[var(--txt2)]">
                “{testimonio.texto}”
              </blockquote>

              <div className="mt-4 border-t border-[var(--th)] pt-3 text-xs text-[var(--txt3)]">
                {fechas.get(testimonio.id) ?? ""}
              </div>
            </figure>
          );
        })}
      </div>

      {total > 1 ? (
        <div className="mt-5 flex items-center justify-center gap-4">
          <button
            type="button"
            onClick={retroceder}
            aria-label={t("previous")}
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[var(--th)] bg-[var(--card)] text-[var(--txt2)] transition-colors hover:border-[var(--azul)]/40 hover:text-[var(--azul)]"
          >
            <ChevronLeft className="h-4 w-4" strokeWidth={2.5} aria-hidden="true" />
          </button>

          <div className="flex items-center gap-1.5">
            {testimonios.map((item, posicion) => (
              <button
                key={item.id}
                type="button"
                onClick={() => irA(posicion)}
                aria-label={`${posicion + 1} / ${total}`}
                aria-current={posicion === indice ? "true" : undefined}
                className={`h-2 rounded-full transition-all ${
                  posicion === indice
                    ? "w-5 bg-[var(--azul)]"
                    : "w-2 bg-[var(--txt3)]/40 hover:bg-[var(--azul)]/50"
                }`}
              />
            ))}
          </div>

          <button
            type="button"
            onClick={avanzar}
            aria-label={t("next")}
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[var(--th)] bg-[var(--card)] text-[var(--txt2)] transition-colors hover:border-[var(--azul)]/40 hover:text-[var(--azul)]"
          >
            <ChevronRight className="h-4 w-4" strokeWidth={2.5} aria-hidden="true" />
          </button>
        </div>
      ) : null}
    </section>
  );
}
