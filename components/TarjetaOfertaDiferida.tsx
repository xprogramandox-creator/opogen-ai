"use client";

import dynamic from "next/dynamic";
import { useSesion } from "@/components/SessionProvider";

function SkeletonOferta() {
  return (
    <section aria-hidden="true" className="relative mb-8">
      <div className="mt-4 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4 lg:gap-8">
        {Array.from({ length: 4 }, (_, indice) => (
          <div
            key={indice}
            className="min-h-[360px] animate-pulse rounded-xl border border-[var(--th)] bg-[var(--card)] shadow-md"
          >
            <div className="mx-auto mt-6 h-5 w-24 rounded-full bg-[var(--suave2)]" />
            <div className="mx-auto mt-3 h-8 w-20 rounded-lg bg-[var(--suave2)]" />
            <div className="mt-6 h-4 w-3/4 rounded-lg bg-[var(--suave2)]" />
            <div className="mx-auto mt-4 h-4 w-1/2 rounded-lg bg-[var(--suave2)]" />
            <div className="mx-5 mt-5 h-11 rounded-xl bg-[var(--suave2)]" />
          </div>
        ))}
      </div>
    </section>
  );
}

const TarjetaOferta = dynamic(() => import("@/components/TarjetaOferta"), {
  ssr: false,
  loading: () => <SkeletonOferta />,
});

export default function TarjetaOfertaDiferida() {
  const { cargando } = useSesion();

  // En la landing estática no hay sesión en servidor: esperamos a que el
  // SessionProvider resuelva la sesión antes de montar la oferta personalizada.
  if (cargando) {
    return <SkeletonOferta />;
  }

  return <TarjetaOferta />;
}
