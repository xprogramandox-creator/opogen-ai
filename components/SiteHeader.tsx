import Link from "next/link";
import AuthControls from "@/components/AuthControls";
import LogoOpoGen from "@/components/LogoOpoGen";
import SelectorIdioma from "@/components/SelectorIdioma";
import SidebarToggle from "@/components/SidebarToggle";
import ThemeToggle from "@/components/ThemeToggle";
import { traductorEstatico } from "@/lib/traductor-estatico";

type SiteHeaderProps = {
  backHref?: string;
  showBrand?: boolean;
  /** La página usa barra lateral: en móvil se muestra el botón de menú. */
  conSidebar?: boolean;
  title?: string;
  /** Tema inicial estático para la landing (evita leer cookies en servidor). */
  temaInicial?: "claro" | "oscuro";
  /** Idioma para los textos del Header (por defecto español). */
  locale?: string;
};

export default async function SiteHeader({
  backHref,
  showBrand = false,
  conSidebar = false,
  title,
  temaInicial: temaInicialExplicito,
  locale = "es",
}: SiteHeaderProps) {
  const temaInicial = temaInicialExplicito ?? "claro";
  const t = traductorEstatico(locale, "Header");

  return (
    <header
      className="sticky top-0 z-50 w-full border-b border-[var(--th)]"
      style={{ backgroundColor: "var(--fondo)" }}
    >
      <div className="mx-auto flex h-[72px] w-full max-w-7xl items-center justify-between gap-2 px-3 py-2 sm:gap-4 sm:px-6">
        <div className="flex min-w-0 shrink-0 items-center gap-2 sm:gap-3">
          {conSidebar ? <SidebarToggle /> : null}

          {backHref ? (
            <Link
              href={backHref}
              prefetch={false}
              className="flex shrink-0 items-center gap-2 rounded-lg border border-[var(--th)] bg-[var(--card)] px-3 py-2 text-sm font-bold text-[var(--txt)] shadow-sm transition-colors hover:bg-[var(--suave2)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--azul)] focus-visible:ring-offset-2"
              aria-label="Volver"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
                focusable="false"
              >
                <path d="m15 18-6-6 6-6" />
              </svg>

              <span className="hidden sm:inline">Volver</span>
            </Link>
          ) : null}

          {showBrand ? (
            <Link
              href="/"
              className="flex min-w-0 items-center gap-2 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--azul)] focus-visible:ring-offset-2 sm:gap-3"
              aria-label="OpoGen AI, página de inicio"
            >
              <LogoOpoGen />
            </Link>
          ) : null}

          {title ? (
            <span className="truncate border-l border-[var(--th)] pl-3 text-lg font-semibold text-[var(--txt)] sm:text-xl">
              {title}
            </span>
          ) : null}
        </div>

        <nav
          aria-label={t("convocatorias")}
          className="flex min-w-0 flex-1 items-center justify-center px-2 sm:px-6"
        >
          <Link
            href="/convocatorias"
            prefetch={false}
            className="inline-flex h-10 shrink-0 items-center justify-center rounded-full bg-[var(--azul)] px-3 text-xs font-bold whitespace-nowrap text-white shadow-sm transition-colors hover:bg-[var(--azul-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--azul)] focus-visible:ring-offset-2 sm:h-11 sm:px-4 sm:text-sm"
          >
            {t("convocatorias")}
          </Link>
        </nav>

        <div className="flex shrink-0 items-center justify-end gap-1.5 sm:gap-2">
          <AuthControls />
          <div className="hidden sm:block">
            <SelectorIdioma />
          </div>
          <ThemeToggle temaInicial={temaInicial} />
        </div>
      </div>
    </header>
  );
}
