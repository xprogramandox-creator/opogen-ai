"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";

const TestimoniosCarrusel = dynamic(
  () => import("@/components/TestimoniosCarrusel"),
  { ssr: false },
);

/**
 * Carga los testimonios solo cuando el bloque se acerca al viewport.
 * Están muy por debajo del hero, así que no deben hidratarse en la carga
 * inicial.
 */
export default function TestimoniosDiferidos() {
  const referencia = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const nodo = referencia.current;
    if (!nodo || visible) return;

    const observador = new IntersectionObserver(
      (entradas) => {
        if (entradas.some((entrada) => entrada.isIntersecting)) {
          setVisible(true);
          observador.disconnect();
        }
      },
      { rootMargin: "300px" },
    );

    observador.observe(nodo);
    return () => observador.disconnect();
  }, [visible]);

  return (
    <div ref={referencia} className="min-h-[18rem]">
      {visible ? <TestimoniosCarrusel /> : null}
    </div>
  );
}
