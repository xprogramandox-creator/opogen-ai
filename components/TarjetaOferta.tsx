"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { Check, Crown, Gem } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useSesion } from "@/components/SessionProvider";
import { useAuthModal } from "@/components/AuthModalProvider";
import type { PlanCheckout } from "@/components/CheckoutForm";
import type { PlanStripe } from "@/lib/plan-pendiente";

const CheckoutModal = dynamic(
  () => import("@/components/CheckoutModal"),
  { ssr: false },
);

const planes = [
  { id: "monthly", Icono: null },
  { id: "semestral", Icono: Crown },
  { id: "annual", Icono: Gem },
] as const;

const PRECIOS_BASE: Record<(typeof planes)[number]["id"], number> = {
  monthly: 7.44,
  semestral: 39.67,
  annual: 61.98,
};

const IVA = 0.21;

const PLAN_STRIPE: Record<(typeof planes)[number]["id"], PlanStripe> = {
  monthly: "mensual",
  semestral: "semestral",
  annual: "anual",
};

const ventajas = ["unlimited", "questions", "pdf", "space"] as const;

export default function TarjetaOferta() {
  const t = useTranslations("Dashboard");
  const locale = useLocale();
  const router = useRouter();
  const { sesion, cargando } = useSesion();
  const { abrirAuth } = useAuthModal();
  const [planCheckout, setPlanCheckout] =
    useState<PlanCheckout | null>(null);
  const formatoMoneda = new Intl.NumberFormat(locale, {
    style: "currency",
    currency: "EUR",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

  function elegirPlan(id: (typeof planes)[number]["id"]) {
    if (cargando) return;

    if (sesion) {
      if (!sesion.correo || !sesion.telefono) {
        router.push(`/checkout?plan=${PLAN_STRIPE[id]}`);
        return;
      }

      setPlanCheckout(PLAN_STRIPE[id]);
      return;
    }

    // Invitado: registro completo con el plan y la duración ya elegidos.
    // AuthDialog continúa automáticamente hacia Stripe tras crear la cuenta.
    abrirAuth("registro", {
      plan: "premium",
      duracion: PLAN_STRIPE[id],
    });
  }

  function renderPlan(
    id: (typeof planes)[number]["id"],
    Icono: (typeof planes)[number]["Icono"],
  ) {
    const nombre = t(`offer.plans.${id}.name`);
    const precioBase = PRECIOS_BASE[id] * (1 + IVA);
    const detalle = t(`offer.plans.${id}.detail`);
    const badge = t(`offer.plans.${id}.badge`);
    const esRecomendado = id === "semestral";
    const esMejor = id === "annual";

    return (
      <article
        key={id}
        data-plan={id}
        className={`group relative flex h-full flex-col overflow-hidden rounded-2xl border bg-[var(--card)] text-left shadow-md transition-all duration-200 hover:shadow-lg motion-reduce:transform-none md:z-10 ${
          esRecomendado
            ? "border-[var(--azul)] shadow-lg ring-1 ring-[var(--azul)]/20 md:-translate-y-2 md:scale-[1.025]"
            : esMejor
              ? "border-amber-200 dark:border-amber-400/30"
              : "border-[var(--th)]"
        }`}
      >
        <div className="flex min-h-[88px] flex-col items-center justify-center gap-1.5 px-4 pb-3 pt-4">
          {badge ? (
            <span
              className={`inline-flex rounded-full px-2.5 py-1 text-xs font-bold uppercase tracking-wide ${
                esRecomendado
                  ? "bg-[var(--sel)] text-[var(--azul)]"
                  : esMejor
                    ? "bg-gradient-to-r from-[#F59E0B] to-[#D97706] text-[#1F2937]"
                    : "bg-[var(--suave)] text-[var(--txt2)]"
              }`}
            >
              {badge}
            </span>
          ) : null}

          {Icono ? (
            <Icono
              className={`h-6 w-6 ${
                esRecomendado
                  ? "text-[var(--azul)]"
                  : esMejor
                    ? "text-[#B45309] dark:text-[#FBBF24]"
                    : "text-[var(--txt3)]"
              }`}
              strokeWidth={2}
              aria-hidden="true"
            />
          ) : null}

          <p className="text-sm font-bold uppercase tracking-[0.16em] text-[var(--txt3)]">
            {nombre}
          </p>
        </div>

        <div
          className={`w-full border-y px-4 py-5 text-center ${
            esRecomendado
              ? "border-[var(--azul)] bg-[var(--azul)] text-[var(--btn-txt)]"
              : esMejor
                ? "border-amber-200 bg-amber-50/80 text-amber-900 dark:border-amber-400/25 dark:bg-amber-400/10 dark:text-amber-100"
                : "border-[var(--th)] bg-[var(--sel)] text-[var(--txt)]"
          }`}
        >
          <p className="flex flex-wrap items-baseline justify-center gap-x-1.5">
            <span
              className={`font-extrabold tracking-tight ${
                esRecomendado ? "text-4xl sm:text-5xl" : "text-3xl"
              }`}
            >
              {formatoMoneda.format(precioBase)}
            </span>
            {id === "monthly" ? (
              <span className="text-sm font-semibold opacity-75">
                {t("offer.perMonth")}
              </span>
            ) : null}
          </p>

          <p className={`mt-2 text-xs font-medium ${esMejor ? "" : "opacity-75"}`}>
            {t("offer.vatIncluded")}
          </p>

          <p className={`mt-2 text-sm leading-snug ${esMejor ? "" : "opacity-85"}`}>
            {detalle}
          </p>
        </div>

        <ul className="flex flex-1 flex-col gap-2 px-4 py-4">
          {ventajas.map((ventaja) => (
            <li
              key={ventaja}
              className="flex items-start gap-2 text-sm font-medium leading-snug text-[var(--txt2)]"
            >
              <Check
                className="mt-0.5 h-4 w-4 shrink-0 text-[var(--ok-t)]"
                strokeWidth={3}
                aria-hidden="true"
              />
              {t(`offer.benefits.${ventaja}`)}
            </li>
          ))}
        </ul>

        <div className="px-4 pb-4">
          <button
            type="button"
            onClick={() => elegirPlan(id)}
            aria-label={`${t("offer.choose")} ${nombre}`}
            className={`inline-flex min-h-11 w-full items-center justify-center rounded-xl px-4 py-2.5 text-sm font-bold transition-colors ${
              esMejor
                ? "bg-amber-100 text-amber-900 hover:bg-amber-200 dark:bg-amber-400/15 dark:text-amber-100 dark:hover:bg-amber-400/25"
                : "bg-[var(--azul)] text-[var(--btn-txt)] hover:bg-[var(--azul-hover)]"
            }`}
          >
            {t("offer.choose")}
          </button>
        </div>
      </article>
    );
  }

  return (
    <>
      <section aria-label={t("offer.title")} className="relative mb-8">
        <div className="text-center">
          <h2 className="text-balance text-2xl font-black tracking-tight text-[var(--txt)] sm:text-3xl">
            {t("offer.title")}
          </h2>
        </div>

        <div className="mt-6 grid grid-cols-1 items-stretch gap-5 md:grid-cols-3 lg:gap-6">
          {planes.map(({ id, Icono }) => renderPlan(id, Icono))}
        </div>

        <aside className="mt-5 flex flex-col items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-slate-50 px-5 py-4 text-center text-slate-700 shadow-sm sm:flex-row sm:text-left dark:border-slate-700 dark:bg-slate-900/60 dark:text-slate-300">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center justify-center gap-2 sm:justify-start">
              <span className="inline-flex rounded-full border border-slate-300 bg-slate-200 px-2.5 py-1 text-xs font-bold uppercase tracking-wide text-slate-700 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100">
                {t("offer.freemium.badge")}
              </span>
              <span className="text-sm font-bold text-slate-900 dark:text-slate-100">
                {t("offer.freemium.name")}
              </span>
            </div>
            <p className="mt-2 text-base font-bold text-slate-900 dark:text-slate-100">
              {t("offer.freemium.tryFirst")}
            </p>
            <p className="mt-1 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
              {t("offer.freemium.benefits.daily")} {t("offer.freemium.detail")}
            </p>
          </div>
          <button
            type="button"
            onClick={() => abrirAuth("registro")}
            className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-xl border border-slate-300 bg-slate-800 px-4 py-2.5 text-sm font-bold text-white transition-colors hover:bg-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-500 focus-visible:ring-offset-2 dark:border-slate-600 dark:bg-slate-200 dark:text-slate-900 dark:hover:bg-white"
          >
            {t("offer.freemium.cta")}
          </button>
        </aside>
      </section>

      {planCheckout && sesion?.correo && sesion.telefono ? (
        <CheckoutModal
          plan={planCheckout}
          usuario={{
            nombre: sesion.nombre,
            correo: sesion.correo,
            telefono: sesion.telefono,
          }}
          onClose={() => setPlanCheckout(null)}
        />
      ) : null}
    </>
  );
}
