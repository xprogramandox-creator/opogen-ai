"use client";

import { ArrowRight } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { useAuthModal } from "@/components/AuthModalProvider";

type Props = {
  autenticado: boolean;
  registro: string;
  login: string;
  panel: string;
  cuenta: string;
};

export default function BotonesPremium({
  autenticado,
  registro,
  login,
  panel,
  cuenta,
}: Props) {
  const { abrirAuth } = useAuthModal();

  if (autenticado) {
    return (
      <>
        <Link href="/dashboard" className="btn-action btn-examen">
          {panel}
          <ArrowRight className="h-5 w-5" aria-hidden="true" />
        </Link>

        <Link
          href="/cuenta"
          className="text-sm font-semibold text-[var(--txt2)] underline underline-offset-4 hover:text-[var(--azul)]"
        >
          {cuenta}
        </Link>
      </>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => abrirAuth("registro")}
        className="btn-action btn-examen"
      >
        {registro}
        <ArrowRight className="h-5 w-5" aria-hidden="true" />
      </button>

      <button
        type="button"
        onClick={() => abrirAuth("login")}
        className="text-sm font-semibold text-[var(--txt2)] underline underline-offset-4 hover:text-[var(--azul)]"
      >
        {login}
      </button>
    </>
  );
}
