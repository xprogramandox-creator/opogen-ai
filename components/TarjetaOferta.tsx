"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { Check, Crown, Gem, X } from "lucide-react";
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
  const [mostrarMensual, setMostrarMensual] = useState(false);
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
              ? "border-[var(--oro)]/60"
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
                    ? "bg-[var(--oro)] text-[#1F2937]"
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
                    ? "text-[var(--oro-t)]"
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
          className={`w-full border-y border-[var(--th)] px-4 py-5 text-center ${
            esRecomendado
              ? "bg-[var(--azul)] text-[var(--btn-txt)]"
              : esMejor
                ? "bg-[var(--oro)] text-[#1F2937]"
                : "bg-[var(--sel)] text-[var(--txt)]"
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

          <p className="mt-2 text-xs font-medium opacity-75">
            {t("offer.vatIncluded")}
          </p>

          <p className="mt-2 text-sm leading-snug opacity-85">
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
                ? "bg-[var(--oro)] text-[#1F2937] hover:brightness-95"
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
          <article className="relative flex h-full flex-col overflow-hidden rounded-2xl border border-[var(--th)] bg-[var(--card)] text-left shadow-md">
            <div className="flex min-h-[88px] flex-col items-center justify-center gap-1.5 px-4 pb-3 pt-4">
              <span className="inline-flex rounded-full border border-[var(--th)] bg-[var(--card2)] px-2.5 py-1 text-xs font-bold uppercase tracking-wide text-[var(--txt2)]">
                {t("offer.freemium.badge")}
              </span>
              <p className="text-sm font-bold uppercase tracking-[0.16em] text-[var(--txt3)]">
                {t("offer.freemium.name")}
              </p>
            </div>

            <div className="w-full border-y border-[var(--th)] bg-[var(--card2)] px-4 py-5 text-center text-[var(--txt)]">
              <p className="flex flex-wrap items-baseline justify-center gap-x-1.5">
                <span className="text-3xl font-extrabold tracking-tight">
                  {formatoMoneda.format(0)}
                </span>
                <span className="text-sm font-semibold text-[var(--txt3)]">
                  {t("offer.perMonth")}
                </span>
              </p>
              <p className="mt-2 text-xs font-medium text-[var(--txt3)]">
                {t("offer.freemium.vat")}
              </p>
              <p className="mt-2 text-sm leading-snug text-[var(--txt2)]">
                {t("offer.freemium.detail")}
              </p>
            </div>

            <ul className="flex flex-1 flex-col gap-2 px-4 py-4">
              <li className="flex items-start gap-2 text-xs font-medium leading-snug text-[var(--txt2)]">
                <Check
                  className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--ok-t)]"
                  strokeWidth={3}
                  aria-hidden="true"
                />
                {t("offer.freemium.benefits.daily")}
              </li>
              {(["noPdf", "noSummary", "noKids", "noSpace", "noAgenda", "noStats"] as const).map(
                (limite) => (
                  <li
                    key={limite}
                    className="flex items-start gap-2 text-xs font-medium leading-snug text-[var(--txt3)]"
                  >
                    <X
                      className="mt-0.5 h-3.5 w-3.5 shrink-0 text-red-500"
                      strokeWidth={3}
                      aria-hidden="true"
                    />
                    {t(`offer.freemium.limits.${limite}`)}
                  </li>
                ),
              )}
            </ul>

            <div className="px-4 pb-4">
              <button
                type="button"
                onClick={() => abrirAuth("registro")}
                className="inline-flex min-h-11 w-full items-center justify-center rounded-xl border-2 border-[var(--azul)] bg-[var(--card)] px-4 py-2.5 text-sm font-bold text-[var(--azul)] transition-colors hover:bg-[var(--sel)]"
              >
                {t("offer.freemium.cta")}
              </button>
            </div>
          </article>

          {planes
            .filter(({ id }) => id !== "monthly")
            .map(({ id, Icono }) => renderPlan(id, Icono))}
        </div>

        <div className="mt-6 text-center">
          <button
            type="button"
            onClick={() => setMostrarMensual((visible) => !visible)}
            aria-expanded={mostrarMensual}
            aria-controls="plan-mensual"
            className="inline-flex items-center justify-center rounded-xl border border-[var(--th)] bg-[var(--card2)] px-4 py-2.5 text-sm font-bold text-[var(--txt2)] transition-colors hover:bg-[var(--suave)]"
          >
            {mostrarMensual
              ? t("offer.monthlyHide")
              : t("offer.monthlyShow")}
          </button>
        </div>

        {mostrarMensual ? (
          <div id="plan-mensual" className="mx-auto mt-5 w-full max-w-sm">
            {renderPlan("monthly", null)}
          </div>
        ) : null}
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
