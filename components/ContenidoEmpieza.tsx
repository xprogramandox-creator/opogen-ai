"use client";

import Image from "next/image";
import { ArrowRight, BadgeCheck, ListChecks, Sparkles, UploadCloud } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { Link } from "@/i18n/navigation";
import { useAuthModal } from "@/components/AuthModalProvider";
import { useSesion } from "@/components/SessionProvider";
import MarcaOpoGen from "@/components/MarcaOpoGen";

const BENEFICIOS = [
  { icono: UploadCloud, titulo: "benefit1Title", texto: "benefit1Desc" },
  { icono: ListChecks, titulo: "benefit2Title", texto: "benefit2Desc" },
  { icono: BadgeCheck, titulo: "benefit3Title", texto: "benefit3Desc" },
] as const;

export default function ContenidoEmpieza() {
  const t = useTranslations("Empieza");
  const { abrirAuth } = useAuthModal();
  const { sesion } = useSesion();
  const router = useRouter();

  function empezar(): void {
    if (sesion) {
      router.push("/crear");
      return;
    }

    abrirAuth("registro");
  }

  return (
    <main className="relative min-h-screen overflow-hidden bg-[var(--fondo)] text-[var(--txt)]">
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 -z-10 bg-[radial-gradient(circle_at_15%_5%,rgba(34,195,214,0.22),transparent_40%),radial-gradient(circle_at_85%_25%,rgba(79,91,213,0.18),transparent_45%),radial-gradient(circle_at_50%_100%,rgba(139,92,246,0.12),transparent_50%)]"
      />

      <section aria-labelledby="empieza-titulo" className="relative">
        <div className="relative mx-auto w-full max-w-[1600px] overflow-hidden border-b border-white/30 bg-[var(--card)]/30 shadow-2xl backdrop-blur-md dark:border-white/10">
          <Image
            src="/landing-hero.jpg"
            alt={t("heroAlt")}
            width={1376}
            height={768}
            priority
            sizes="100vw"
            className="h-auto w-full object-cover"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-[var(--fondo)] to-transparent sm:h-32"
          />
        </div>

        <div className="relative z-10 mx-auto -mt-14 max-w-5xl px-4 sm:-mt-20 sm:px-6">
          <div className="rounded-[2rem] border border-white/60 bg-white/60 p-6 shadow-2xl backdrop-blur-xl dark:border-white/15 dark:bg-[#141b2d]/70 sm:p-10">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="inline-flex items-center gap-2 rounded-full border border-[var(--th)] bg-white/50 px-3 py-1.5 text-xs font-bold uppercase tracking-[0.16em] text-[var(--txt2)] dark:bg-white/5">
                <Sparkles className="h-3.5 w-3.5 text-[var(--azul)]" aria-hidden="true" />
                {t("eyebrow")}
              </span>
              <Link
                href="/"
                className="text-xs font-bold text-[var(--txt2)] underline-offset-4 hover:text-[var(--azul)] hover:underline"
              >
                {t("home")}
              </Link>
            </div>

            <h1
              id="empieza-titulo"
              className="mt-5 max-w-4xl text-balance text-4xl font-black leading-[1.05] tracking-[-0.04em] text-slate-950 dark:text-white sm:text-6xl lg:text-7xl"
            >
              {t("title")}
            </h1>

            <p className="mt-5 max-w-2xl text-pretty text-base leading-relaxed text-slate-700 dark:text-slate-300 sm:text-lg">
              {t("subtitle")}
            </p>

            <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:items-center">
              <button
                type="button"
                onClick={empezar}
                className="inline-flex h-12 items-center justify-center gap-2 rounded-2xl bg-[var(--azul)] px-6 text-sm font-black text-white shadow-lg transition-transform hover:-translate-y-0.5 hover:bg-[var(--azul-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--azul)] focus-visible:ring-offset-2"
              >
                {t("cta")}
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => abrirAuth("login")}
                className="inline-flex h-12 items-center justify-center rounded-2xl border border-[var(--th)] bg-white/40 px-6 text-sm font-bold text-[var(--txt)] backdrop-blur-md transition-colors hover:bg-white/70 dark:bg-white/5 dark:hover:bg-white/10"
              >
                {t("login")}
              </button>
              <span className="text-xs font-semibold text-[var(--txt3)]">
                {t("noCard")}
              </span>
            </div>

            <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-semibold text-[var(--txt3)]">
              <span className="inline-flex items-center gap-1.5">
                <BadgeCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                {t("proof1")}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <BadgeCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                {t("proof2")}
              </span>
            </div>
          </div>
        </div>
      </section>

      <section aria-labelledby="empieza-beneficios" className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
        <div className="max-w-2xl">
          <p className="text-xs font-black uppercase tracking-[0.2em] text-[var(--azul)]">
            {t("benefitsEyebrow")}
          </p>
          <h2
            id="empieza-beneficios"
            className="mt-2 text-balance text-3xl font-black tracking-[-0.03em] sm:text-4xl"
          >
            {t("benefitsTitle")}
          </h2>
        </div>

        <div className="mt-8 grid gap-4 md:grid-cols-3">
          {BENEFICIOS.map(({ icono: Icono, titulo, texto }) => (
            <article
              key={titulo}
              className="rounded-3xl border border-white/60 bg-white/55 p-6 shadow-xl backdrop-blur-xl transition-transform hover:-translate-y-1 dark:border-white/10 dark:bg-white/5"
            >
              <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-[var(--azul)]/10 text-[var(--azul)]">
                <Icono className="h-5 w-5" strokeWidth={2.2} aria-hidden="true" />
              </span>
              <h3 className="mt-5 text-lg font-black tracking-[-0.02em]">
                {t(titulo)}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[var(--txt2)]">
                {t(texto)}
              </p>
            </article>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-5xl px-4 pb-16 sm:px-6 sm:pb-24">
        <div className="relative overflow-hidden rounded-[2rem] border border-white/50 bg-gradient-to-br from-[#4f5bd5] via-[#6d5ce7] to-[#22c3d6] p-8 text-white shadow-2xl sm:p-12">
          <div
            aria-hidden="true"
            className="absolute -right-16 -top-20 h-64 w-64 rounded-full bg-white/15 blur-3xl"
          />
          <div className="relative max-w-2xl">
            <p className="text-xs font-black uppercase tracking-[0.2em] text-white/75">
              OpoGen AI
            </p>
            <h2 className="mt-3 text-balance text-3xl font-black tracking-[-0.03em] sm:text-5xl">
              {t("ctaTitle")}
            </h2>
            <p className="mt-3 max-w-xl text-sm leading-relaxed text-white/85 sm:text-base">
              {t("ctaText")}
            </p>
            <button
              type="button"
              onClick={empezar}
              className="mt-6 inline-flex h-12 items-center gap-2 rounded-2xl bg-white px-6 text-sm font-black text-[#4f5bd5] shadow-lg transition-transform hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#4f5bd5]"
            >
              {t("cta")}
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </section>

      <footer className="border-t border-[var(--th)] px-4 py-6 text-center text-xs text-[var(--txt3)]">
        <MarcaOpoGen className="font-bold" /> · {t("footer")}
      </footer>
    </main>
  );
}
