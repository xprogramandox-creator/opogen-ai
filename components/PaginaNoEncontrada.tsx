import Link from "next/link";
import { traductorEstatico } from "@/lib/traductor-estatico";

export default function PaginaNoEncontrada({ locale = "es" }: { locale?: string }) {
  const t = traductorEstatico(locale, "NotFound");

  return (
    <main
      id="contenido"
      className="flex min-h-app items-center justify-center bg-[var(--fondo)] px-5 py-16"
    >
      <section className="w-full max-w-lg rounded-3xl border border-white/60 bg-white/70 p-8 text-center shadow-2xl backdrop-blur-xl dark:border-white/10 dark:bg-[#141b2d]/70 sm:p-12">
        <p className="text-xs font-black uppercase tracking-[0.25em] text-[var(--azul)]">
          404
        </p>
        <h1 className="mt-3 text-balance text-3xl font-black tracking-[-0.03em] text-[var(--txt)] sm:text-4xl">
          {t("title")}
        </h1>
        <p className="mt-3 text-pretty text-sm leading-relaxed text-[var(--txt2)] sm:text-base">
          {t("description")}
        </p>
        <Link
          href="/"
          className="mt-7 inline-flex h-11 items-center justify-center rounded-xl bg-[var(--azul)] px-5 text-sm font-bold text-white shadow-md transition-colors hover:bg-[var(--azul-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--azul)] focus-visible:ring-offset-2"
        >
          {t("home")}
        </Link>
      </section>
    </main>
  );
}
