import { traductorEstatico } from "@/lib/traductor-estatico";

type Props = {
  className?: string;
  locale?: string;
  /** Variante para incluir la tarjeta dentro del Bento Grid de la landing. */
  bento?: boolean;
};

/**
 * Tarjeta informativa de la Zona Kids. Comparte el formato de las tarjetas de
 * la Guía rápida (icono a la izquierda, texto a la derecha) y no es clicable.
 */
export default function TarjetaZonaKids({ className, locale = "es", bento = false }: Props) {
  const t = traductorEstatico(locale, "KidsCard");

  if (bento) {
    return (
      <article className="relative flex h-full min-h-[200px] flex-col gap-4 overflow-hidden rounded-3xl border border-[var(--th)] bg-[var(--card)]/80 p-5 text-left shadow-[var(--sombra)] backdrop-blur-xl sm:flex-row sm:items-center sm:gap-6 sm:p-6">
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full bg-gradient-to-br from-[var(--oro)]/25 via-transparent to-transparent blur-2xl"
        />
        <span
          className="relative mb-1 inline-flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-white/80 text-3xl shadow-sm dark:bg-slate-900/60 sm:mb-0"
          aria-hidden="true"
        >
          🧒
        </span>

        <div className="relative min-w-0">
          <span className="inline-flex rounded-full border border-[var(--azul)]/35 bg-[var(--sel)] px-2.5 py-1 text-xs font-black uppercase tracking-wider text-[var(--azul)]">
            {t("badge")}
          </span>

          <h3
            id="titulo-zona-kids"
            className="mt-2 text-xl font-black tracking-tight text-[var(--txt)]"
          >
            {t("title")}
          </h3>

          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[var(--txt2)]">
            {t("description")}
          </p>
        </div>
      </article>
    );
  }

  return (
    <section
      aria-labelledby="titulo-zona-kids"
      className={`mx-auto w-full max-w-5xl ${className ?? ""}`}
    >
      <article className="flex items-center gap-4 rounded-2xl border border-[var(--kids-card-border)] bg-[var(--kids-card)] p-4 shadow-[var(--sombra)] backdrop-blur-xl sm:p-5">
        <span
          className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-white/80 text-3xl shadow-sm dark:bg-slate-900/60"
          aria-hidden="true"
        >
          🧒
        </span>

        <div className="min-w-0">
          <span className="inline-flex rounded-full border border-[var(--azul)]/35 bg-[var(--sel)] px-2.5 py-1 text-xs font-black uppercase tracking-wider text-[var(--azul)]">
            {t("badge")}
          </span>

          <h2
            id="titulo-zona-kids"
            className="mt-1 text-base font-bold tracking-tight text-[var(--txt)]"
          >
            {t("title")}
          </h2>

          <p className="mt-0.5 text-sm leading-relaxed text-[var(--txt2)]">
            {t("description")}
          </p>
        </div>
      </article>
    </section>
  );
}
