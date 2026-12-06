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
      className="fixed bottom-6 right-6 z-40 inline-flex h-14 w-14 items-center justify-center rounded-full border border-white/60 bg-rose-400/90 text-white shadow-xl backdrop-blur-md transition-all hover:-translate-y-1 hover:bg-rose-500/95 hover:shadow-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-rose-500 dark:border-white/20 dark:bg-rose-500/70 dark:hover:bg-rose-500/85 sm:h-16 sm:w-16"
    >
      <ArrowUp
        className="h-6 w-6 sm:h-7 sm:w-7"
        strokeWidth={2.5}
        aria-hidden="true"
      />
    </button>
  );
}
