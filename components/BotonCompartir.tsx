"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Copy, MessageCircle, Send, Share2, AtSign } from "lucide-react";
import { useTranslations } from "next-intl";

type Props = {
  titulo: string;
  url?: string;
  className?: string;
};

function urlCompleta(url?: string): string {
  if (!url) return window.location.href;
  if (/^https?:\/\//i.test(url)) return url;
  return new URL(url, window.location.origin).toString();
}

export default function BotonCompartir({ titulo, url, className = "" }: Props) {
  const t = useTranslations("Convocatorias");
  const [abierto, setAbierto] = useState(false);
  const [copiado, setCopiado] = useState(false);
  const contenedorRef = useRef<HTMLDivElement>(null);
  const nativoDisponible =
    typeof navigator !== "undefined" && typeof navigator.share === "function";

  useEffect(() => {
    if (!abierto) return;

    const cerrarFuera = (evento: PointerEvent) => {
      if (!contenedorRef.current?.contains(evento.target as Node)) {
        setAbierto(false);
      }
    };
    const cerrarEscape = (evento: KeyboardEvent) => {
      if (evento.key === "Escape") setAbierto(false);
    };

    document.addEventListener("pointerdown", cerrarFuera);
    document.addEventListener("keydown", cerrarEscape);
    return () => {
      document.removeEventListener("pointerdown", cerrarFuera);
      document.removeEventListener("keydown", cerrarEscape);
    };
  }, [abierto]);

  useEffect(() => {
    if (!copiado) return;
    const id = window.setTimeout(() => setCopiado(false), 2200);
    return () => window.clearTimeout(id);
  }, [copiado]);

  function compartirNativo(): void {
    const enlace = urlCompleta(url);
    setAbierto(false);

    void navigator
      .share({ title: titulo, text: titulo, url: enlace })
      .catch(() => {});
  }

  async function copiar(): Promise<void> {
    const enlace = urlCompleta(url);

    try {
      await navigator.clipboard.writeText(enlace);
      setCopiado(true);
    } catch {
      const area = document.createElement("textarea");
      area.value = enlace;
      area.style.position = "fixed";
      area.style.opacity = "0";
      document.body.appendChild(area);
      area.select();
      document.execCommand("copy");
      area.remove();
      setCopiado(true);
    }
  }

  function abrirEnlace(destino: string): void {
    window.open(destino, "_blank", "noopener,noreferrer");
    setAbierto(false);
  }

  const enlace = typeof window !== "undefined" ? urlCompleta(url) : "";
  const texto = encodeURIComponent(`${titulo} ${enlace}`.trim());
  const urlCodificada = encodeURIComponent(enlace);

  const opciones = [
    {
      key: "whatsapp",
      label: "WhatsApp",
      icono: MessageCircle,
      href: `https://wa.me/?text=${texto}`,
    },
    {
      key: "telegram",
      label: "Telegram",
      icono: Send,
      href: `https://t.me/share/url?url=${urlCodificada}&text=${encodeURIComponent(titulo)}`,
    },
    {
      key: "x",
      label: "X / Twitter",
      icono: AtSign,
      href: `https://twitter.com/intent/tweet?text=${encodeURIComponent(titulo)}&url=${urlCodificada}`,
    },
  ];

  return (
    <div ref={contenedorRef} className={`relative inline-flex ${className}`}>
      <button
        type="button"
        onClick={() => setAbierto((valor) => !valor)}
        aria-label={t("share")}
        aria-haspopup="menu"
        aria-expanded={abierto}
        className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[var(--th)] bg-white/50 text-[var(--txt2)] backdrop-blur-md transition-colors hover:bg-white/80 hover:text-[var(--azul)] dark:bg-white/5 dark:hover:bg-white/10"
      >
        <Share2 className="h-4 w-4" strokeWidth={2.2} aria-hidden="true" />
      </button>

      {abierto ? (
        <div
          role="menu"
          aria-label={t("share")}
          className="absolute bottom-full right-0 z-50 mb-2 w-56 overflow-hidden rounded-2xl border border-white/60 bg-white/85 p-1.5 shadow-2xl backdrop-blur-xl dark:border-white/15 dark:bg-[#141b2d]/90"
        >
          {nativoDisponible ? (
            <button
              type="button"
              role="menuitem"
              onClick={compartirNativo}
              className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm font-semibold text-[var(--txt)] hover:bg-white/70 dark:hover:bg-white/10"
            >
              <Share2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              {t("shareNative")}
            </button>
          ) : null}

          {opciones.map(({ key, label, icono: Icono, href }) => (
            <button
              key={key}
              type="button"
              role="menuitem"
              onClick={() => abrirEnlace(href)}
              className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm font-semibold text-[var(--txt)] hover:bg-white/70 dark:hover:bg-white/10"
            >
              <Icono className="h-4 w-4 shrink-0" aria-hidden="true" />
              {label}
            </button>
          ))}

          <button
            type="button"
            role="menuitem"
            onClick={() => void copiar()}
            className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm font-semibold text-[var(--txt)] hover:bg-white/70 dark:hover:bg-white/10"
          >
            {copiado ? (
              <Check className="h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
            ) : (
              <Copy className="h-4 w-4 shrink-0" aria-hidden="true" />
            )}
            {copiado ? t("shareCopied") : t("shareCopy")}
          </button>
        </div>
      ) : null}
    </div>
  );
}
