"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { useTranslations } from "next-intl";
import { useSesion } from "@/components/SessionProvider";

/** Solo se muestra a visitantes sin sesión que llegan a una página sin sidebar. */
export default function BotonVolverInicioInvitado({
  locale,
}: {
  locale: string;
}) {
  const t = useTranslations("Header");
  const { sesion, cargando } = useSesion();

  if (cargando || sesion) return null;

  return (
    <div className="mx-auto w-full max-w-6xl px-5 pt-5 sm:px-6">
      <Link
        href={`/${locale}`}
        className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[var(--azul)] px-4 py-2.5 text-sm font-bold text-white shadow-sm transition-colors hover:bg-[var(--azul-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--azul)] focus-visible:ring-offset-2"
      >
        <ArrowLeft className="h-4 w-4" strokeWidth={2.5} aria-hidden="true" />
        {t("volverInicio")}
      </Link>
    </div>
  );
}
