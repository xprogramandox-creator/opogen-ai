import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowRight,
  Check,
  CloudUpload,
  FileText,
  Settings2,
  Sparkles,
  Star,
  TrendingUp,
} from "lucide-react";
import { routing } from "@/i18n/routing";
import RedirigirSiSesion from "@/components/RedirigirSiSesion";
import JsonLd from "@/components/JsonLd";
import { alternativasIdioma } from "@/lib/seo";
import { traductorEstatico } from "@/lib/traductor-estatico";
import TarjetaOfertaDiferida from "@/components/TarjetaOfertaDiferida";
import ExamenHero from "@/components/ExamenHero";
import RegistrarEventoInvitado from "@/components/RegistrarEventoInvitado";
import TestimoniosDiferidos from "@/components/TestimoniosDiferidos";
import GuiaRapidaDashboard from "@/components/GuiaRapidaDashboard";

const AVATARES_HERO = [
  { inicial: "M", clase: "bg-[#D9362E] text-white" },
  { inicial: "L", clase: "bg-[#B45309] text-white" },
  { inicial: "A", clase: "bg-emerald-700 text-white" },
  { inicial: "J", clase: "bg-violet-700 text-white" },
] as const;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;

  return {
    title: "OpoGen AI | Convierte tus apuntes en exámenes",
    description:
      "Sube tus apuntes y genera exámenes tipo test personalizados con inteligencia artificial. Ideal para oposiciones, bachillerato, universidad y secundaria.",
    alternates: {
      canonical: `https://opogenai.com/${locale}`,
      languages: alternativasIdioma("/"),
    },
  };
}

const pasos = [
  {
    numero: "1",
    id: "upload",
    Icono: CloudUpload,
    pastel:
      "bg-[var(--sel)] text-[var(--azul)] ring-1 ring-[var(--azul)]/20 dark:bg-[var(--sel)] dark:text-[var(--azul)] dark:ring-[var(--azul)]/30",
  },
  {
    numero: "2",
    id: "configure",
    Icono: Settings2,
    pastel:
      "bg-[var(--oro)]/20 text-[var(--oro-t)] ring-1 ring-[var(--oro-b)] dark:bg-[var(--oro)]/15 dark:text-[var(--oro-t)] dark:ring-[var(--oro-b)]",
  },
  {
    numero: "3",
    id: "learn",
    Icono: TrendingUp,
    pastel:
      "bg-[var(--sel)] text-[var(--azul)] ring-1 ring-[var(--azul)]/20 dark:bg-[var(--sel)] dark:text-[var(--azul)] dark:ring-[var(--azul)]/30",
  },
] as const;

export const ensureStatic = "navigation";

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export default async function LandingPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;

  if (!routing.locales.includes(locale as (typeof routing.locales)[number])) {
    notFound();
  }

  const t = traductorEstatico(locale, "Landing");
  

  const organizacion = {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: "OpoGen AI",
    url: "https://opogenai.com",
    logo: "https://opogenai.com/logo-completo.png",
  };

  return (
    <>
      <JsonLd data={organizacion} />

      <a href="#contenido" className="skip-link">
        {t("skip")}
      </a>

      <main
        id="contenido"
        className="relative min-h-app bg-transparent font-sans"
      >
        <RedirigirSiSesion />
        <RegistrarEventoInvitado pagina="landing" accion="visita" />

        {/* HERO */}
        <section
          aria-labelledby="titulo-principal"
          className="relative z-10 border-b border-[#1f1b16]/10 bg-[radial-gradient(ellipse_at_top,_#FFF7F5_0%,_#FFF8E6_60%,_#FFFFFF_100%)] dark:border-[#efe9de]/10 dark:bg-none"
        >
          <div className="mx-auto max-w-6xl px-5 pb-20 pt-14 sm:px-6 lg:pb-28 lg:pt-24">
            <div className="animate-fade-in-up grid grid-cols-1 items-center gap-12 lg:grid-cols-2 lg:gap-16">
              <div className="max-w-xl">
                <h1
                  id="titulo-principal"
                  className="font-serif text-4xl font-medium leading-[1.08] text-[#1f1b16] dark:text-[#efe9de] sm:text-5xl lg:text-6xl"
                >
                  {t("titleStart")}{" "}
                  <span className="text-[var(--azul)]">
                    {t("titleHighlight")}
                  </span>
                </h1>

                <p className="mt-6 max-w-md text-lg leading-relaxed text-[#5e554a] dark:text-[#aaa398]">
                  {t("subtitle")}
                </p>

                <div className="mt-9 flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-4">
                  <Link
                    href="/crear"
                    prefetch={false}
                    className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-[var(--azul)] px-6 text-[15px] font-medium text-white transition-colors hover:bg-[var(--azul-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--azul)] dark:bg-[#efe9de] dark:text-[#12110f] dark:hover:bg-white dark:focus-visible:ring-[var(--azul)]"
                  >
                    {t("ctaPrimary")}
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>

                  <a
                    href="#como-funciona"
                    className="inline-flex h-12 items-center justify-center rounded-xl border border-[#1f1b16]/15 px-6 text-[15px] font-medium text-[#1f1b16] transition-colors hover:bg-[#efe9df] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--azul)] dark:border-[#efe9de]/15 dark:text-[#efe9de] dark:hover:bg-[#262421] dark:focus-visible:ring-[var(--azul)]"
                  >
                    {t("ctaSecondary")}
                  </a>
                </div>

                <div className="mt-5 flex flex-col items-start gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-4">
                  <div className="flex -space-x-2" aria-hidden="true">
                    {AVATARES_HERO.map(({ inicial, clase }) => (
                      <span
                        key={inicial}
                        className={`flex h-9 w-9 items-center justify-center rounded-full text-xs font-black ring-2 ring-[var(--fondo)] ${clase}`}
                      >
                        {inicial}
                      </span>
                    ))}
                  </div>

                  <div className="inline-flex max-w-full flex-wrap items-center gap-x-2 gap-y-1 rounded-2xl border border-[var(--th)] bg-[var(--card)]/80 px-3.5 py-2 shadow-sm backdrop-blur-md">
                    <span className="flex shrink-0 items-center gap-0.5 text-[#D97706]" aria-hidden="true">
                      {Array.from({ length: 5 }, (_, indice) => (
                        <Star key={indice} className="h-3.5 w-3.5 fill-current" strokeWidth={1.5} />
                      ))}
                    </span>
                    <span aria-hidden="true" className="hidden h-4 w-px bg-[var(--th)] sm:block" />
                    <p className="text-xs font-semibold leading-snug text-[var(--txt2)]">
                      {t("socialProof")}
                    </p>
                  </div>
                </div>
              </div>

              <ExamenHero locale={locale} />
            </div>
          </div>
        </section>

        {/* GUÍA RÁPIDA */}
        <div className="relative z-10 px-5 pb-12 pt-12 sm:px-6 sm:pb-14 sm:pt-16">
          <GuiaRapidaDashboard className="mb-0" locale={locale} />
        </div>

        {/* OFERTA PREMIUM */}
        <div className="relative z-10 mx-auto max-w-5xl px-5 pb-4 sm:px-6">
          <TarjetaOfertaDiferida />
        </div>

        {/* TESTIMONIOS */}
        <div className="pt-12 sm:pt-16">
          <TestimoniosDiferidos />
        </div>

        {/* DEMO DE PRODUCTO */}
        <section
          id="demo-producto"
          aria-labelledby="titulo-demo"
          className="relative z-10 mx-auto max-w-6xl px-5 pb-16 sm:px-6"
        >
          <div className="rounded-3xl border border-[var(--th)] bg-[var(--card)]/80 p-6 shadow-[var(--sombra)] backdrop-blur-xl sm:p-8 lg:p-10">
            <div className="grid items-center gap-8 lg:grid-cols-[1fr_1.05fr] lg:gap-12">
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--oro)]/25 bg-[var(--oro)]/15 px-3 py-1 text-xs font-bold uppercase tracking-wide text-[var(--oro-t)]">
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                  {t("demo.eyebrow")}
                </span>

                <h2
                  id="titulo-demo"
                  className="mt-4 text-balance text-3xl font-bold tracking-tight text-[var(--txt)] sm:text-4xl"
                >
                  {t("demo.title")}
                </h2>
                <p className="mt-3 max-w-xl text-pretty text-[var(--txt2)]">
                  {t("demo.subtitle")}
                </p>
              </div>

              <div
                aria-hidden="true"
                className="relative overflow-hidden rounded-2xl border border-[var(--th)] bg-[var(--card2)]/70 p-4 sm:p-5"
              >
                <div className="grid items-center gap-3 sm:grid-cols-[1fr_auto_1.1fr]">
                  <div className="rounded-xl border border-[var(--th)] bg-[var(--card)] p-3.5 shadow-sm">
                    <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--sel)] text-[var(--azul)]">
                      <FileText className="h-4 w-4" strokeWidth={2} />
                    </span>
                    <p className="mt-2 text-xs font-bold text-[var(--txt)]">
                      {t("demo.uploadLabel")}
                    </p>
                    <p className="mt-1 truncate text-xs font-semibold text-[var(--txt2)]">
                      Biología_Básica.pdf
                    </p>
                    <div className="mt-3 space-y-1.5">
                      <span className="block h-1.5 rounded-full bg-[var(--suave2)]" />
                      <span className="block h-1.5 w-2/3 rounded-full bg-[var(--suave2)]" />
                    </div>
                  </div>

                  <ArrowRight
                    className="mx-auto hidden h-4 w-4 text-[var(--oro-t)] sm:block"
                    strokeWidth={2}
                  />

                  <div className="rounded-xl border border-[var(--oro)]/30 bg-[var(--card)] p-3.5 shadow-sm">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-bold text-[var(--txt)]">
                        {t("demo.generatedLabel")}
                      </p>
                      <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-[var(--ok)] text-[var(--ok-t)]">
                        <Check className="h-3 w-3" strokeWidth={3} />
                      </span>
                    </div>
                    <p className="mt-2 text-xs font-semibold text-[var(--txt2)]">
                      {t("demo.generatedMeta")}
                    </p>
                    <div className="mt-3 space-y-1.5">
                      <div className="flex items-center gap-2 rounded-md bg-[var(--sel)] px-2 py-1.5">
                        <span className="text-xs font-bold text-[var(--azul)]">B</span>
                        <span className="h-1.5 flex-1 rounded-full bg-[var(--azul)]/30" />
                      </div>
                      <div className="flex items-center gap-2 rounded-md border border-[var(--th)] px-2 py-1.5">
                        <span className="text-xs font-bold text-[var(--txt3)]">A</span>
                        <span className="h-1.5 flex-1 rounded-full bg-[var(--suave2)]" />
                      </div>
                    </div>
                  </div>
                </div>

                <div className="mt-4 flex items-center gap-2 text-xs font-semibold text-[var(--txt3)]">
                  <span className="h-2 w-2 rounded-full bg-[var(--lima)] motion-safe:animate-pulse" />
                  {t("demo.status")}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* CÓMO FUNCIONA */}
        <section
          id="como-funciona"
          aria-labelledby="titulo-como-funciona"
          className="relative z-10 mx-auto max-w-6xl px-5 pb-16 sm:px-6"
        >
          <div className="rounded-3xl border border-[var(--th)] bg-[var(--card)]/80 px-5 py-8 shadow-xl backdrop-blur-xl sm:px-8 sm:py-10">
          <div className="mb-9 text-center">
            <h2
              id="titulo-como-funciona"
              className="text-balance text-3xl font-bold tracking-tight text-[var(--txt)] sm:text-4xl"
            >
              {t("stepsTitle")}
            </h2>
            <p className="mx-auto mt-3 max-w-2xl text-pretty text-[var(--txt2)]">
              {t("stepsSubtitle")}
            </p>
          </div>

          <ol className="grid grid-cols-1 gap-5 md:grid-cols-3">
            {pasos.map(({ numero, id, Icono, pastel }) => (
              <li key={numero} className="group relative rounded-2xl border border-[var(--th)] bg-[var(--card)]/80 p-6 pt-10 shadow-xl backdrop-blur-xl transition-transform duration-300 hover:scale-[1.02] motion-reduce:transform-none">
                <span className={`absolute -top-4 left-6 flex h-9 w-9 items-center justify-center rounded-full text-sm font-bold shadow-sm ${pastel}`}>
                  {numero}
                </span>
                <Icono
                  className="mb-3 h-7 w-7 text-[var(--azul)]"
                  strokeWidth={2}
                  aria-hidden="true"
                />
                <h3 className="mb-2 text-lg font-bold text-[var(--txt)]">
                  {t(`steps.${id}.title`)}
                </h3>
                <p className="text-sm leading-relaxed text-[var(--txt2)]">
                  {t(`steps.${id}.description`)}
                </p>
              </li>
            ))}
          </ol>
          </div>
        </section>

      </main>
    </>
  );
}
