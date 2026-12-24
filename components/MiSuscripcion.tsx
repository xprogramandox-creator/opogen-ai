"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import {
  AlertTriangle,
  CalendarDays,
  Check,
  Clock,
  History,
  LockKeyhole,
  RefreshCw,
  RotateCcw,
} from "lucide-react";
import {
  diasCalendarioEntreFechas,
  sumarDiasFecha,
} from "@/lib/pausas-reglas";
import type {
  EstadoPausa,
  PausaHistorialVista,
} from "@/lib/suscripcion-pausas-server";

type Mensaje = { tipo: "ok" | "error"; texto: string };

const CLASE_BOTON =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--azul)] disabled:cursor-not-allowed disabled:opacity-50";

function siguienteFecha(fecha: string): string {
  return sumarDiasFecha(fecha, 1);
}

function estadoHistorialClave(estado: PausaHistorialVista["estado"]): string {
  switch (estado) {
    case "activa":
      return "historyActive";
    case "programada":
      return "historyProgramada";
    case "desbloqueada":
      return "historyUnlocked";
    default:
      return "historyReactivada";
  }
}

export default function MiSuscripcion() {
  const t = useTranslations("MiSuscripcion");
  const locale = useLocale();
  const [estado, setEstado] = useState<EstadoPausa | null>(null);
  const [cargando, setCargando] = useState(true);
  const [errorCarga, setErrorCarga] = useState("");
  const [inicio, setInicio] = useState("");
  const [fin, setFin] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [desbloqueando, setDesbloqueando] = useState(false);
  const [confirmar, setConfirmar] = useState(false);
  const [mensaje, setMensaje] = useState<Mensaje | null>(null);

  const formatearFecha = useCallback(
    (fecha: string | null | undefined) => {
      if (!fecha) return "—";
      const instante = new Date(fecha);
      if (Number.isNaN(instante.getTime())) return fecha;
      return new Intl.DateTimeFormat(locale, {
        day: "numeric",
        month: "long",
        year: "numeric",
        timeZone: "Europe/Madrid",
      }).format(instante);
    },
    [locale],
  );

  const pedirEstado = useCallback(async (): Promise<EstadoPausa> => {
    const respuesta = await fetch("/api/suscripcion/pausa", {
      credentials: "include",
      cache: "no-store",
    });
    const datos = (await respuesta.json().catch(() => ({}))) as {
      estado?: EstadoPausa;
      error?: string;
    };
    if (!respuesta.ok || !datos.estado) {
      throw new Error(datos.error || "No se pudo cargar la suscripción.");
    }
    return datos.estado;
  }, []);

  const cargar = useCallback(async () => {
    setCargando(true);
    setErrorCarga("");
    try {
      const nuevoEstado = await pedirEstado();
      setEstado(nuevoEstado);
      setInicio(nuevoEstado.hoy);
      setFin(siguienteFecha(nuevoEstado.hoy));
    } catch (error) {
      setErrorCarga(
        error instanceof Error ? error.message : "No se pudo cargar la suscripción.",
      );
    } finally {
      setCargando(false);
    }
  }, [pedirEstado]);

  useEffect(() => {
    let activo = true;
    void (async () => {
      try {
        const nuevoEstado = await pedirEstado();
        if (!activo) return;
        setEstado(nuevoEstado);
        setInicio(nuevoEstado.hoy);
        setFin(siguienteFecha(nuevoEstado.hoy));
      } catch (error) {
        if (activo) {
          setErrorCarga(
            error instanceof Error ? error.message : "No se pudo cargar la suscripción.",
          );
        }
      } finally {
        if (activo) setCargando(false);
      }
    })();
    return () => {
      activo = false;
    };
  }, [pedirEstado]);

  const dias = useMemo(() => {
    if (!inicio || !fin || fin <= inicio) return 0;
    const valor = diasCalendarioEntreFechas(inicio, fin);
    return Number.isFinite(valor) ? Math.max(0, valor) : 0;
  }, [inicio, fin]);

  const esElegible = Boolean(estado?.planPausable && (estado.pausasTotales ?? 0) > 0);
  const maxPlan = estado?.plan === "semestral" ? 30 : 60;
  const maxDias = Math.max(
    0,
    Math.min(estado?.diasDisponibles ?? 0, esElegible ? maxPlan : 0),
  );
  const restantes = estado?.pausasRestantes ?? 0;
  const pausaEnCurso = Boolean(estado?.pausaActiva || estado?.pausaProgramada);
  const tipoSeleccionado = !esElegible
    ? null
    : estado?.plan === "semestral"
      ? "semestral"
      : dias <= 30
        ? "A"
        : "B";
  const errorSeleccion =
    dias > 0 && dias > maxDias
      ? t("errorMaxDays", { days: maxDias })
      : estado?.plan === "anual" && dias > 30 && restantes < 2
        ? t("errorOptionB")
        : dias > 0 && inicio < (estado?.hoy ?? inicio)
          ? t("errorInvalid")
          : "";
  const puedeEnviar =
    esElegible &&
    !pausaEnCurso &&
    restantes > 0 &&
    dias > 0 &&
    !errorSeleccion &&
    !enviando;

  async function obtenerCsrf(): Promise<string> {
    const respuesta = await fetch("/api/auth/csrf", {
      credentials: "include",
      cache: "no-store",
    });
    const datos = (await respuesta.json().catch(() => ({}))) as {
      csrfToken?: string;
    };
    if (!respuesta.ok || typeof datos.csrfToken !== "string") {
      throw new Error(t("errorGeneric"));
    }
    return datos.csrfToken;
  }

  function textoError(codigo?: string, maximoDias?: number): string {
    switch (codigo) {
      case "LIMITE_CADUCIDAD":
        return t("errorMaxDays", { days: maximoDias ?? maxDias });
      case "SIN_PAUSAS":
        return t("errorNoPauses");
      case "OPCION_B_NO_DISPONIBLE":
        return t("errorOptionB");
      case "PAUSA_ACTIVA":
        return t("errorActive");
      case "FECHAS_INVALIDAS":
        return t("errorInvalid");
      case "SUSCRIPCION_INACTIVA":
      case "PLAN_NO_PAUSABLE":
        return t("errorInactive");
      case "RATE_LIMITED":
        return t("errorRate");
      default:
        return t("errorGeneric");
    }
  }

  async function pausar(): Promise<void> {
    if (!puedeEnviar) return;
    setEnviando(true);
    setMensaje(null);
    try {
      const csrf = await obtenerCsrf();
      const respuesta = await fetch("/api/suscripcion/pausa", {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
          "X-CSRF-Token": csrf,
        },
        body: JSON.stringify({ inicio, fin }),
      });
      const datos = (await respuesta.json().catch(() => ({}))) as {
        ok?: boolean;
        estado?: EstadoPausa;
        codigo?: string;
        maximoDias?: number;
        error?: string;
      };
      if (!respuesta.ok || !datos.ok || !datos.estado) {
        setMensaje({ tipo: "error", texto: textoError(datos.codigo, datos.maximoDias) });
        return;
      }
      setEstado(datos.estado);
      setMensaje({ tipo: "ok", texto: t("successPause") });
      setInicio(datos.estado.hoy);
      setFin(siguienteFecha(datos.estado.hoy));
    } catch (error) {
      setMensaje({
        tipo: "error",
        texto: error instanceof Error ? error.message : t("errorGeneric"),
      });
    } finally {
      setEnviando(false);
    }
  }

  async function reactivar(): Promise<void> {
    if (desbloqueando) return;
    setDesbloqueando(true);
    setMensaje(null);
    try {
      const csrf = await obtenerCsrf();
      const respuesta = await fetch("/api/suscripcion/pausa/desbloquear", {
        method: "POST",
        credentials: "include",
        headers: { "X-CSRF-Token": csrf },
      });
      const datos = (await respuesta.json().catch(() => ({}))) as {
        ok?: boolean;
        estado?: EstadoPausa;
        codigo?: string;
        maximoDias?: number;
      };
      if (!respuesta.ok || !datos.ok || !datos.estado) {
        setMensaje({ tipo: "error", texto: textoError(datos.codigo, datos.maximoDias) });
        return;
      }
      setEstado(datos.estado);
      setConfirmar(false);
      setMensaje({ tipo: "ok", texto: t("successUnlock") });
      setInicio(datos.estado.hoy);
      setFin(siguienteFecha(datos.estado.hoy));
    } catch (error) {
      setMensaje({
        tipo: "error",
        texto: error instanceof Error ? error.message : t("errorGeneric"),
      });
    } finally {
      setDesbloqueando(false);
    }
  }

  if (cargando && !estado) {
    return (
      <section id="suscripcion" aria-busy="true" className="rounded-3xl border border-[var(--th)] bg-[var(--card)]/80 p-6 text-sm text-[var(--txt2)] shadow-[var(--sombra)] backdrop-blur-xl sm:p-8">
        {t("loading")}
      </section>
    );
  }

  if (errorCarga || !estado) {
    return (
      <section id="suscripcion" className="rounded-3xl border border-[var(--err-b)] bg-[var(--err)] p-6 text-sm text-[var(--err-t)]">
        <p>{errorCarga || t("errorGeneric")}</p>
        <button type="button" onClick={() => void cargar()} className={`${CLASE_BOTON} mt-3 border border-[var(--err-b)]`}>
          <RefreshCw className="h-4 w-4" aria-hidden="true" /> {t("refresh")}
        </button>
      </section>
    );
  }

  return (
    <section
      id="suscripcion"
      aria-labelledby="titulo-mi-suscripcion"
      className="scroll-mt-24 rounded-3xl border border-[var(--th)] bg-[var(--card)]/80 p-6 shadow-[var(--sombra)] backdrop-blur-xl sm:p-8"
    >
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="mb-2 inline-flex items-center gap-2 rounded-full border border-[var(--azul)]/25 bg-[var(--sel)] px-3 py-1.5 text-xs font-bold text-[var(--azul)]">
            <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />
            {t("title")}
          </p>
          <h2 id="titulo-mi-suscripcion" className="text-2xl font-bold tracking-tight text-[var(--txt)]">
            {t("title")}
          </h2>
          <p className="mt-1 text-sm leading-relaxed text-[var(--txt2)]">{t("subtitle")}</p>
        </div>
        <button
          type="button"
          onClick={() => void cargar()}
          aria-label={t("refresh")}
          disabled={cargando}
          className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[var(--th)] bg-[var(--card)] text-[var(--txt2)] transition-colors hover:text-[var(--azul)] disabled:opacity-50"
        >
          <RefreshCw className={`h-4 w-4 ${cargando ? "animate-spin" : ""}`} aria-hidden="true" />
        </button>
      </div>

      <div className="mt-5 grid gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-[var(--th)] bg-[var(--card2)]/60 p-4">
          <p className="text-xs font-bold uppercase tracking-wide text-[var(--txt3)]">{t("plan")}</p>
          <p className="mt-1 text-lg font-black text-[var(--txt)]">
            {estado.plan ? estado.plan.toUpperCase() : "—"}
          </p>
        </div>
        <div className="rounded-2xl border border-[var(--th)] bg-[var(--card2)]/60 p-4">
          <p className="text-xs font-bold uppercase tracking-wide text-[var(--txt3)]">{t("expiry")}</p>
          <p className="mt-1 text-sm font-bold text-[var(--txt)]">
            {estado.fechaCaducidad && estado.fechaCaducidad !== "Sin límite"
              ? formatearFecha(estado.fechaCaducidad)
              : t("noExpiry")}
          </p>
        </div>
        <div className="rounded-2xl border border-[var(--th)] bg-[var(--card2)]/60 p-4">
          <p className="text-xs font-bold uppercase tracking-wide text-[var(--txt3)]">
            {t("pausesRemaining", { remaining: estado.pausasRestantes, total: estado.pausasTotales })}
          </p>
          <div className="mt-2 flex gap-1.5" aria-hidden="true">
            {Array.from({ length: estado.pausasTotales }, (_, i) => (
              <span
                key={i}
                className={`h-2 w-8 rounded-full ${i < estado.pausasRestantes ? "bg-[var(--oro)]" : "bg-[var(--suave2)]"}`}
              />
            ))}
          </div>
        </div>
      </div>

      {mensaje ? (
        <div role={mensaje.tipo === "error" ? "alert" : "status"} className={`mt-5 rounded-xl border px-4 py-3 text-sm font-semibold ${mensaje.tipo === "ok" ? "border-[var(--ok-b)] bg-[var(--ok)] text-[var(--ok-t)]" : "border-[var(--err-b)] bg-[var(--err)] text-[var(--err-t)]"}`}>
          {mensaje.texto}
        </div>
      ) : null}

      {!esElegible ? (
        <div className="mt-5 rounded-2xl border border-[var(--th)] bg-[var(--card2)]/60 p-5">
          <h3 className="text-lg font-bold text-[var(--txt)]">{t("notEligibleTitle")}</h3>
          <p className="mt-1 text-sm leading-relaxed text-[var(--txt2)]">{t("notEligibleText")}</p>
        </div>
      ) : pausaEnCurso ? (
        <div className="mt-5 rounded-2xl border border-amber-200 bg-amber-50/80 p-5 text-amber-950 dark:border-amber-400/25 dark:bg-amber-400/10 dark:text-amber-100">
          <div className="flex items-start gap-3">
            <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-800 dark:bg-amber-400/15 dark:text-amber-100">
              {estado.pausaProgramada ? <Clock className="h-5 w-5" aria-hidden="true" /> : <LockKeyhole className="h-5 w-5" aria-hidden="true" />}
            </span>
            <div>
              <h3 className="text-lg font-bold">
                {estado.pausaProgramada
                  ? t("scheduledTitle", { start: formatearFecha(estado.pausaInicio), end: formatearFecha(estado.pausaFin) })
                  : t("activeTitle", { date: formatearFecha(estado.pausaFin) })}
              </h3>
              <p className="mt-1 text-sm leading-relaxed">
                {estado.pausaProgramada
                  ? t("scheduledText", { start: formatearFecha(estado.pausaInicio), end: formatearFecha(estado.pausaFin) })
                  : t("activeText", { date: formatearFecha(estado.pausaFin) })}
              </p>
            </div>
          </div>

          {!confirmar ? (
            <button
              type="button"
              onClick={() => setConfirmar(true)}
              disabled={desbloqueando}
              className={`${CLASE_BOTON} mt-4 bg-[var(--azul)] text-[var(--btn-txt)] hover:bg-[var(--azul-hover)]`}
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              {desbloqueando ? t("reactivating") : t("reactivateButton")}
            </button>
          ) : (
            <div className="mt-4 rounded-xl border border-amber-300 bg-white/70 p-4 dark:border-amber-400/30 dark:bg-black/10">
              <p className="flex items-start gap-2 text-sm font-bold">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                {t("confirmTitle")}
              </p>
              <p className="mt-2 text-sm leading-relaxed">{t("confirmText")}</p>
              <div className="mt-4 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => void reactivar()}
                  disabled={desbloqueando}
                  className={`${CLASE_BOTON} bg-[var(--azul)] text-[var(--btn-txt)] hover:bg-[var(--azul-hover)]`}
                >
                  <Check className="h-4 w-4" aria-hidden="true" />
                  {desbloqueando ? t("reactivating") : t("confirmButton")}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmar(false)}
                  disabled={desbloqueando}
                  className={`${CLASE_BOTON} border border-[var(--th)] bg-[var(--card)] text-[var(--txt)] hover:bg-[var(--suave)]`}
                >
                  {t("cancelButton")}
                </button>
              </div>
            </div>
          )}
        </div>
      ) : restantes <= 0 ? (
        <div className="mt-5 rounded-2xl border border-[var(--th)] bg-[var(--card2)]/60 p-5">
          <h3 className="text-lg font-bold text-[var(--txt)]">{t("remainingNoneTitle")}</h3>
          <p className="mt-1 text-sm leading-relaxed text-[var(--txt2)]">{t("remainingNoneText")}</p>
        </div>
      ) : (
        <div className="mt-5 rounded-2xl border border-[var(--th)] bg-[var(--card2)]/60 p-5">
          <h3 className="text-lg font-bold text-[var(--txt)]">{t("pauseTitle")}</h3>
          <p className="mt-1 text-sm leading-relaxed text-[var(--txt2)]">{t("pauseDescription")}</p>

          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="pausa-inicio" className="mb-2 block text-sm font-semibold text-[var(--txt2)]">
                {t("startLabel")}
              </label>
              <input
                id="pausa-inicio"
                type="date"
                min={estado.hoy}
                max={estado.fechaCaducidad?.slice(0, 10) || undefined}
                value={inicio}
                onChange={(evento) => setInicio(evento.target.value)}
                className="h-11 w-full rounded-xl border border-[var(--th)] bg-[var(--card)] px-3 text-sm font-semibold text-[var(--txt)] outline-none focus:border-[var(--azul)] focus:ring-2 focus:ring-[var(--azul)]/30"
              />
              <p className="mt-1.5 text-xs leading-relaxed text-[var(--txt3)]">{t("startHelp")}</p>
            </div>
            <div>
              <label htmlFor="pausa-fin" className="mb-2 block text-sm font-semibold text-[var(--txt2)]">
                {t("endLabel")}
              </label>
              <input
                id="pausa-fin"
                type="date"
                min={inicio ? siguienteFecha(inicio) : estado.hoy}
                max={inicio ? sumarDiasFecha(inicio, Math.max(1, maxDias)) : undefined}
                value={fin}
                onChange={(evento) => setFin(evento.target.value)}
                className="h-11 w-full rounded-xl border border-[var(--th)] bg-[var(--card)] px-3 text-sm font-semibold text-[var(--txt)] outline-none focus:border-[var(--azul)] focus:ring-2 focus:ring-[var(--azul)]/30"
              />
              <p className="mt-1.5 text-xs leading-relaxed text-[var(--txt3)]">{t("endHelp")}</p>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[var(--th)] bg-[var(--card)] p-4">
            <div>
              <p className="text-2xl font-black text-[var(--txt)]">
                {dias > 0 ? t("summaryDays", { days: dias }) : "—"}
              </p>
              <p className="mt-1 text-xs font-semibold text-[var(--txt2)]">
                {tipoSeleccionado === "semestral"
                  ? t("summarySemestral")
                  : tipoSeleccionado === "B"
                    ? t("summaryB")
                    : tipoSeleccionado === "A"
                      ? t("summaryA")
                      : ""}
              </p>
            </div>
            <div className="text-right text-xs font-semibold text-[var(--txt3)]">
              <p>{t("maxAvailable", { days: maxDias })}</p>
              <p className="mt-1 max-w-xs text-[var(--txt3)]">{t("expiryLimitHint")}</p>
            </div>
          </div>

          {errorSeleccion ? (
            <p role="alert" className="mt-3 text-sm font-semibold text-[var(--err-t)]">{errorSeleccion}</p>
          ) : null}

          <button
            type="button"
            onClick={() => void pausar()}
            disabled={!puedeEnviar}
            className={`${CLASE_BOTON} mt-4 bg-[var(--azul)] text-[var(--btn-txt)] hover:bg-[var(--azul-hover)]`}
          >
            <Clock className="h-4 w-4" aria-hidden="true" />
            {enviando ? t("pausing") : t("pauseButton")}
          </button>
        </div>
      )}

      <div className="mt-6">
        <h3 className="flex items-center gap-2 text-base font-bold text-[var(--txt)]">
          <History className="h-4 w-4 text-[var(--azul)]" aria-hidden="true" />
          {t("historyTitle")}
        </h3>
        {estado.historial.length === 0 ? (
          <p className="mt-2 text-sm text-[var(--txt3)]">{t("historyEmpty")}</p>
        ) : (
          <ul className="mt-3 space-y-2.5">
            {estado.historial.map((fila) => (
              <li key={fila.id} className="rounded-xl border border-[var(--th)] bg-[var(--card2)]/60 p-3.5 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-bold text-[var(--txt)]">
                    {formatearFecha(fila.inicio)} → {formatearFecha(fila.fin)}
                  </p>
                  <span className="inline-flex rounded-full border border-[var(--th)] bg-[var(--card)] px-2.5 py-1 text-xs font-bold text-[var(--txt2)]">
                    {t(estadoHistorialClave(fila.estado) as "historyActive")}
                  </span>
                </div>
                <p className="mt-1.5 text-xs font-medium text-[var(--txt2)]">
                  {t("historyDays", { solicitados: fila.diasSolicitados, reales: fila.diasReales })}
                </p>
                {fila.fechaDesbloqueo ? (
                  <p className="mt-1 text-xs text-[var(--txt3)]">
                    {t("historyUnlockedAt", { date: formatearFecha(fila.fechaDesbloqueo) })}
                  </p>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
