import Image from "next/image";
import logoRojoCompleto from "@/public/logo-rojo-completo.png";
import MarcaOpoGen from "@/components/MarcaOpoGen";
import { traductorEstatico } from "@/lib/traductor-estatico";
import Link from "next/link";

export default function SiteFooter({ locale = "es" }: { locale?: string } = {}) {
  const t = traductorEstatico(locale, "Footer");

  const prefijo = locale ? `/${locale}` : "";
  const enlacesLegales = [
    { etiqueta: t("legalNotice"), href: "/legal/aviso-legal" },
    { etiqueta: t("privacy"), href: "/legal/privacidad" },
    { etiqueta: t("contact"), href: "/contacto" },
  ];

  return (
    <footer className="relative z-10 border-t border-[var(--th)] bg-[var(--card)] text-[var(--txt3)] backdrop-blur-xl">
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-8 px-5 py-8 sm:px-6 sm:py-10 md:flex-row md:items-start md:justify-between md:gap-12">
        <div className="max-w-sm">
          <Link
            href={prefijo || "/"}
            className="inline-flex flex-col items-start gap-2 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--azul)] focus-visible:ring-offset-2"
            aria-label={t("home")}
          >
            <Image
              src={logoRojoCompleto}
              alt="OpoGen AI"
              width={1000}
              height={373}
              sizes="(max-width: 640px) 110px, 130px"
              className="h-10 w-auto object-contain drop-shadow-sm sm:h-12"
            />
          </Link>

          <p className="mt-3 text-sm leading-relaxed">
            {t("tagline")}
          </p>
        </div>

        <nav aria-label={t("legalInfo")} className="md:pt-1">
          <h2 className="mb-3 text-xs font-semibold text-[var(--txt)]">
            {t("legalInfo")}
          </h2>

          <ul className="flex flex-col gap-2.5 text-sm sm:flex-row sm:flex-wrap sm:gap-x-6">
            {enlacesLegales.map((enlace) => (
              <li key={enlace.href}>
                <Link
                  href={`${prefijo}${enlace.href}`}
                  className="rounded-md transition-colors hover:text-[var(--azul)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--azul)] focus-visible:ring-offset-2"
                >
                  {enlace.etiqueta}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>

      <div className="border-t border-[var(--th)]">
        <div className="mx-auto w-full max-w-7xl px-5 py-5 text-center text-xs sm:px-6">
          <p>
            © 2026{" "}
            <MarcaOpoGen className="font-semibold" />. {t("rights")}
          </p>
        </div>
      </div>
    </footer>
  );
}
