import {
  BarChart3,
  CalendarDays,
  FileText,
  Files,
  FolderOpen,
  Gamepad2,
} from "lucide-react";
import { traductorEstatico } from "@/lib/traductor-estatico";

type ChipKey =
  | "withAI"
  | "free"
  | "yourNotes"
  | "personalized"
  | "yourProgress"
  | "playAndLearn"
  | "organize"
  | "keyDates"
  | "atYourPace";

const TARJETAS = [
  {
    clave: "miEspacio",
    Icono: FolderOpen,
    chips: ["yourNotes", "withAI", "organize"],
    span: "sm:col-span-2 lg:col-span-2",
    iconoFondo: "bg-[var(--sel)] text-[var(--azul)]",
    halo: "from-[var(--azul)]/20 via-[var(--sel)]/15 to-transparent",
    chipFondo: "border-[var(--azul)]/20 bg-[var(--sel)] text-[var(--azul)]",
  },
  {
    clave: "miAgenda",
    Icono: CalendarDays,
    chips: ["keyDates", "atYourPace", "organize"],
    span: "sm:col-span-1 lg:col-span-1",
    iconoFondo: "bg-[var(--lima)]/15 text-[#4D7C0F] dark:text-[var(--lima)]",
    halo: "from-[var(--lima)]/20 via-transparent to-transparent",
    chipFondo: "border-[var(--lima)]/30 bg-[var(--lima)]/15 text-[#4D7C0F] dark:text-[var(--lima)]",
  },
  {
    clave: "estadisticas",
    Icono: BarChart3,
    chips: ["yourProgress", "personalized", "atYourPace"],
    span: "sm:col-span-1 lg:col-span-1",
    iconoFondo: "bg-[var(--oro)]/20 text-[var(--oro-t)]",
    halo: "from-[var(--oro)]/25 via-transparent to-transparent",
    chipFondo: "border-[var(--oro)]/30 bg-[var(--oro)]/15 text-[var(--oro-t)]",
  },
  {
    clave: "test",
    Icono: FileText,
    chips: ["withAI", "personalized", "free"],
    span: "sm:col-span-1 lg:col-span-1",
    iconoFondo: "bg-[var(--sel)] text-[var(--azul)]",
    halo: "from-[var(--azul)]/20 via-transparent to-transparent",
    chipFondo: "border-[var(--azul)]/20 bg-[var(--sel)] text-[var(--azul)]",
  },
  {
    clave: "arcade",
    Icono: Gamepad2,
    chips: ["playAndLearn", "yourProgress", "atYourPace"],
    span: "sm:col-span-1 lg:col-span-1",
    iconoFondo: "bg-[var(--oro)]/20 text-[var(--oro-t)]",
    halo: "from-[var(--oro)]/25 via-transparent to-transparent",
    chipFondo: "border-[var(--oro)]/30 bg-[var(--oro)]/15 text-[var(--oro-t)]",
  },
  {
    clave: "testMixtos",
    Icono: Files,
    chips: ["yourNotes", "personalized", "atYourPace"],
    span: "sm:col-span-2 lg:col-span-3",
    iconoFondo: "bg-[var(--oro)]/20 text-[var(--oro-t)]",
    halo: "from-[var(--oro)]/25 via-transparent to-transparent",
    chipFondo: "border-[var(--oro)]/30 bg-[var(--oro)]/15 text-[var(--oro-t)]",
  },
] as const;

type Props = {
  /** Permite ajustar el espaciado exterior (por defecto, el del Dashboard). */
  className?: string;
  locale?: string;
};

/**
 * Bento de la Guía rápida (Dashboard y Landing): tarjetas de cristal con
 * acentos coral, dorado y lima. En móvil se apila en una columna y en
 * tablet/escritorio forma una cuadrícula con una pieza destacada más ancha.
 */
export default function GuiaRapidaDashboard({ className, locale = "es" }: Props) {
  const t = traductorEstatico(locale, "Dashboard.guiaRapida");

  return (
    <section
      id="guia-rapida"
      aria-labelledby="guia-rapida-titulo"
      className={`mx-auto w-full max-w-5xl scroll-mt-24 ${className ?? "mb-8"}`}
    >
      <div className="mb-5">
        <h2
          id="guia-rapida-titulo"
          className="text-2xl font-black tracking-tight text-[var(--txt)] sm:text-3xl"
        >
          {t("title")}
        </h2>
        <p className="mt-1 max-w-2xl text-sm leading-relaxed text-[var(--txt2)] sm:text-base">
          {t("subtitle")}
        </p>
      </div>

      <ul
        role="list"
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5 lg:grid-cols-3"
      >
        {TARJETAS.map(
          ({ clave, Icono, chips, span, iconoFondo, halo, chipFondo }) => (
            <li key={clave} className={span}>
              <article className="group relative flex min-h-[220px] h-full flex-col overflow-hidden rounded-3xl border border-[var(--th)] bg-[var(--card)]/80 p-5 text-left shadow-[var(--sombra)] backdrop-blur-xl transition-transform duration-200 hover:-translate-y-1 motion-reduce:transform-none sm:p-6">
                <span
                  aria-hidden="true"
                  className={`pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full bg-gradient-to-br blur-2xl ${halo}`}
                />
                <div className="relative flex flex-1 flex-col">
                  <span
                    className={`mb-4 inline-flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl ${iconoFondo}`}
                  >
                    <Icono className="h-8 w-8" strokeWidth={1.8} aria-hidden="true" />
                  </span>

                  <h3
                    className={`font-black tracking-tight text-[var(--txt)] ${
                      clave === "miEspacio" || clave === "testMixtos" ? "text-2xl sm:text-3xl" : "text-xl"
                    }`}
                  >
                    {t(`${clave}.title`)}
                  </h3>
                  <p className="mt-2 max-w-xl text-sm leading-relaxed text-[var(--txt2)]">
                    {t(`${clave}.description`)}
                  </p>

                  <div className="mt-auto flex flex-wrap gap-1.5 pt-5">
                    {chips.map((chip) => (
                      <span
                        key={chip}
                        className={`inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-bold leading-none ${chipFondo}`}
                      >
                        {t(`chips.${chip}` as `chips.${ChipKey}`)}
                      </span>
                    ))}
                  </div>
                </div>
              </article>
            </li>
          ),
        )}

      </ul>
    </section>
  );
}
