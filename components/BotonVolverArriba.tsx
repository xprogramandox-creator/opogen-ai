"use client";

import { useEffect, useState } from "react";
import { ArrowUp } from "lucide-react";
import { useTranslations } from "next-intl";

const UMBRAL_SCROLL = 300;

export default function BotonVolverArriba() {
  const t = useTranslations("Convocatorias");
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const actualizar = () => {
      setVisible(window.scrollY > UMBRAL_SCROLL);
    };

    actualizar();
    window.addEventListener("scroll", actualizar, { passive: true });

    return () => window.removeEventListener("scroll", actualizar);
  }, []);

  if (!visible) return null;

  return (
    <button
      type="button"
      onClick={() =>
        window.scrollTo({
          top: 0,
          behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
            ? "auto"
            : "smooth",
        })
      }
      aria-label={t("backToTop")}
      className="fixed bottom-5 right-5 z-40 inline-flex h-11 w-11 items-center justify-center rounded-full border border-white/50 bg-white/70 text-[var(--azul)] shadow-xl backdrop-blur-md transition-transform hover:-translate-y-0.5 hover:bg-white/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--azul)] focus-visible:ring-offset-2 dark:border-white/15 dark:bg-[#141b2d]/75 dark:text-sky-200"
    >
      <ArrowUp className="h-5 w-5" strokeWidth={2.5} aria-hidden="true" />
    </button>
  );
}
