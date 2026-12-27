/**
 * Reglas puras de pausa de suscripción.
 * Las fechas de pausa son días de calendario en Europe/Madrid. El rango
 * [inicio, fin) usa fin exclusivo: la fecha fin es el día de reactivación.
 */
export const MS_DIA = 24 * 60 * 60 * 1000;

export type PlanPausable = "semestral" | "anual";
export type TipoPausa = "semestral" | "A" | "B";

export type DatosPausaUsuario = {
  planContratado?: string;
  fechaCaducidad?: string;
  pausasTotales?: number;
  pausasUsadas?: number;
  pausaActiva?: boolean;
  pausaInicio?: string;
  pausaFin?: string;
  pausaDiasSolicitados?: number;
  pausaDiasReales?: number;
  pausaExtensionAplicada?: boolean;
};

export type ErrorSolicitudPausa = {
  ok: false;
  codigo:
    | "PLAN_NO_PAUSABLE"
    | "SUSCRIPCION_INACTIVA"
    | "PAUSA_ACTIVA"
    | "SIN_PAUSAS"
    | "FECHAS_INVALIDAS"
    | "PAUSA_MAXIMA"
    | "OPCION_B_NO_DISPONIBLE";
  maximoDias?: number;
  pausasRestantes?: number;
  tipoSugerido?: "A" | "semestral";
};

export type SolicitudPausa = {
  ok: true;
  plan: PlanPausable;
  tipo: TipoPausa;
  dias: number;
  pausasConsumidas: number;
  pausasRestantesDespues: number;
  inicio: string;
  fin: string;
  inicioDia: string;
  finDia: string;
  fechaCaducidadAnterior: string;
  fechaCaducidadNueva: string;
  /** true si la pausa empieza hoy y la extensión se aplica al crearla. */
  extensionInmediata: boolean;
};

export type DesbloqueoPausa = {
  ok: true;
  diasSolicitados: number;
  diasReales: number;
  diasDevueltos: number;
  fechaCaducidadAnterior: string;
  fechaCaducidadNueva: string;
};

const DTF_MADRID = new Intl.DateTimeFormat("en-US", {
  timeZone: "Europe/Madrid",
  hourCycle: "h23",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
});

function partesMadrid(fecha: Date): {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
} {
  const partes = DTF_MADRID.formatToParts(fecha);
  const valor = (tipo: Intl.DateTimeFormatPartTypes) =>
    Number(partes.find((parte) => parte.type === tipo)?.value ?? 0);

  return {
    year: valor("year"),
    month: valor("month"),
    day: valor("day"),
    hour: valor("hour"),
    minute: valor("minute"),
    second: valor("second"),
  };
}

export function fechaMadridDeInstante(fecha: Date | string): string {
  const instante = typeof fecha === "string" ? new Date(fecha) : fecha;
  if (Number.isNaN(instante.getTime())) return "";
  const p = partesMadrid(instante);
  return `${String(p.year).padStart(4, "0")}-${String(p.month).padStart(2, "0")}-${String(p.day).padStart(2, "0")}`;
}

export function esFechaDiaValida(fecha: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) return false;
  const [anio, mes, dia] = fecha.split("-").map(Number);
  const d = new Date(Date.UTC(anio, mes - 1, dia));
  return (
    d.getUTCFullYear() === anio &&
    d.getUTCMonth() === mes - 1 &&
    d.getUTCDate() === dia
  );
}

export function sumarDiasFecha(fechaDia: string, dias: number): string {
  const d = new Date(`${fechaDia}T00:00:00.000Z`);
  d.setUTCDate(d.getUTCDate() + dias);
  return d.toISOString().slice(0, 10);
}

export function diasCalendarioEntreFechas(desde: string, hasta: string): number {
  return Math.round(
    (Date.parse(`${hasta}T00:00:00.000Z`) -
      Date.parse(`${desde}T00:00:00.000Z`)) /
      MS_DIA,
  );
}

/** Convierte una fecha/hora local de Madrid a ISO UTC (soporta DST). */
export function fechaHoraMadridAUtc(
  fechaDia: string,
  hora = "00:00:00",
): string | null {
  if (!esFechaDiaValida(fechaDia)) return null;
  const [anio, mes, dia] = fechaDia.split("-").map(Number);
  const [hh, mm, ss] = hora.split(":").map(Number);
  if (![hh, mm, ss].every((n) => Number.isFinite(n))) return null;

  const objetivo = Date.UTC(anio, mes - 1, dia, hh, mm, ss);
  let intento = objetivo;

  for (let i = 0; i < 4; i += 1) {
    const p = partesMadrid(new Date(intento));
    const visto = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
    const delta = objetivo - visto;
    if (delta === 0) break;
    intento += delta;
  }

  return new Date(intento).toISOString();
}

export function normalizarPlanPausable(
  plan: string | null | undefined,
): PlanPausable | null {
  const normalizado = (plan ?? "").trim().toLowerCase();
  if (normalizado === "semestral" || normalizado === "anual") {
    return normalizado;
  }
  return null;
}

export function totalesPausasPlan(plan: string | null | undefined): number {
  const pausable = normalizarPlanPausable(plan);
  if (pausable === "semestral") return 1;
  if (pausable === "anual") return 2;
  return 0;
}

export function diasHastaCaducidad(
  fechaCaducidad: string | undefined,
  ahora = new Date(),
): number {
  if (!fechaCaducidad || Number.isNaN(Date.parse(fechaCaducidad))) return 0;
  const hoy = fechaMadridDeInstante(ahora);
  const caducidad = fechaMadridDeInstante(fechaCaducidad);
  if (!hoy || !caducidad) return 0;
  return Math.max(0, diasCalendarioEntreFechas(hoy, caducidad));
}

export function ajustarFechaCaducidad(
  fechaCaducidad: string,
  deltaDias: number,
): string | null {
  const tiempo = Date.parse(fechaCaducidad);
  if (!Number.isFinite(tiempo)) return null;
  return new Date(tiempo + deltaDias * MS_DIA).toISOString();
}

function pausaReservada(usuario: DatosPausaUsuario, ahora: Date): boolean {
  if (!usuario.pausaActiva) return false;
  const fin = usuario.pausaFin ? Date.parse(usuario.pausaFin) : NaN;
  if (!Number.isFinite(fin)) return Boolean(usuario.pausaActiva);
  return ahora.getTime() < fin;
}

export function pausaEfectiva(
  usuario: DatosPausaUsuario,
  ahora = new Date(),
): boolean {
  if (!usuario.pausaActiva || !usuario.pausaInicio || !usuario.pausaFin) {
    return false;
  }
  const inicio = Date.parse(usuario.pausaInicio);
  const fin = Date.parse(usuario.pausaFin);
  if (!Number.isFinite(inicio) || !Number.isFinite(fin)) return false;
  const t = ahora.getTime();
  return t >= inicio && t < fin;
}

export function pausaProgramada(
  usuario: DatosPausaUsuario,
  ahora = new Date(),
): boolean {
  if (!usuario.pausaActiva || !usuario.pausaInicio || !usuario.pausaFin) {
    return false;
  }
  const inicio = Date.parse(usuario.pausaInicio);
  const fin = Date.parse(usuario.pausaFin);
  if (!Number.isFinite(inicio) || !Number.isFinite(fin)) return false;
  const t = ahora.getTime();
  return t < inicio && t < fin;
}

export function evaluarSolicitudPausa(
  usuario: DatosPausaUsuario,
  solicitud: { inicio: string; fin: string; ahora?: Date },
): SolicitudPausa | ErrorSolicitudPausa {
  const ahora = solicitud.ahora ?? new Date();
  const plan = normalizarPlanPausable(usuario.planContratado);
  if (!plan) return { ok: false, codigo: "PLAN_NO_PAUSABLE" };

  if (pausaReservada(usuario, ahora)) {
    return { ok: false, codigo: "PAUSA_ACTIVA" };
  }

  const fechaCaducidad = usuario.fechaCaducidad;
  if (!fechaCaducidad || !Number.isFinite(Date.parse(fechaCaducidad))) {
    return { ok: false, codigo: "SUSCRIPCION_INACTIVA" };
  }

  const totales = totalesPausasPlan(plan);
  const usadas = Math.max(0, Math.trunc(usuario.pausasUsadas ?? 0));
  const restantes = Math.max(0, totales - usadas);
  if (restantes <= 0) return { ok: false, codigo: "SIN_PAUSAS", pausasRestantes: 0 };

  const hoy = fechaMadridDeInstante(ahora);
  const caducidadDia = fechaMadridDeInstante(fechaCaducidad);
  const disponibles = diasHastaCaducidad(fechaCaducidad, ahora);

  if (disponibles <= 0) return { ok: false, codigo: "SUSCRIPCION_INACTIVA" };
  if (
    !esFechaDiaValida(solicitud.inicio) ||
    !esFechaDiaValida(solicitud.fin) ||
    solicitud.inicio < hoy ||
    solicitud.inicio > caducidadDia ||
    solicitud.fin <= solicitud.inicio
  ) {
    return { ok: false, codigo: "FECHAS_INVALIDAS" };
  }

  // Reloj congelado: la duración solo está limitada por el máximo del plan.
  // Puede superar los días que queden hasta la caducidad actual; el inicio
  // sigue teniendo que estar dentro de la suscripción activa.
  const dias = diasCalendarioEntreFechas(solicitud.inicio, solicitud.fin);

  let tipo: TipoPausa;
  let consumidas: number;

  if (plan === "semestral") {
    if (dias > 30) {
      return { ok: false, codigo: "PAUSA_MAXIMA", maximoDias: 30, pausasRestantes: restantes };
    }
    tipo = "semestral";
    consumidas = 1;
  } else if (dias <= 30) {
    tipo = "A";
    consumidas = 1;
  } else if (dias > 60) {
    return { ok: false, codigo: "PAUSA_MAXIMA", maximoDias: 60, pausasRestantes: restantes };
  } else {
    if (restantes < 2) {
      return {
        ok: false,
        codigo: "OPCION_B_NO_DISPONIBLE",
        maximoDias: 30,
        pausasRestantes: restantes,
        tipoSugerido: "A",
      };
    }
    tipo = "B";
    consumidas = 2;
  }

  if (restantes < consumidas) {
    return { ok: false, codigo: "SIN_PAUSAS", pausasRestantes: restantes };
  }

  const inicioIso = fechaHoraMadridAUtc(solicitud.inicio);
  const finIso = fechaHoraMadridAUtc(solicitud.fin);
  const nuevaCaducidad = ajustarFechaCaducidad(fechaCaducidad, dias);
  if (!inicioIso || !finIso || !nuevaCaducidad) {
    return { ok: false, codigo: "FECHAS_INVALIDAS" };
  }

  return {
    ok: true,
    plan,
    tipo,
    dias,
    pausasConsumidas: consumidas,
    pausasRestantesDespues: restantes - consumidas,
    inicio: inicioIso,
    fin: finIso,
    inicioDia: solicitud.inicio,
    finDia: solicitud.fin,
    fechaCaducidadAnterior: fechaCaducidad,
    fechaCaducidadNueva: nuevaCaducidad,
    extensionInmediata: solicitud.inicio === hoy,
  };
}

export function evaluarDesbloqueoPausa(
  usuario: DatosPausaUsuario,
  ahora = new Date(),
): DesbloqueoPausa | { ok: false; codigo: "SIN_PAUSA_ACTIVA" | "FECHAS_INVALIDAS" } {
  if (!usuario.pausaActiva || !usuario.pausaInicio || !usuario.pausaFin) {
    return { ok: false, codigo: "SIN_PAUSA_ACTIVA" };
  }
  const inicioDia = fechaMadridDeInstante(usuario.pausaInicio);
  const finIso = Date.parse(usuario.pausaFin);
  if (!inicioDia || !Number.isFinite(finIso) || !usuario.fechaCaducidad) {
    return { ok: false, codigo: "FECHAS_INVALIDAS" };
  }
  const solicitados = Math.max(0, Math.trunc(usuario.pausaDiasSolicitados ?? 0));
  const hoy = fechaMadridDeInstante(ahora);
  const transcurridos = Math.max(0, diasCalendarioEntreFechas(inicioDia, hoy));
  const reales = Math.min(solicitados, transcurridos);
  const devueltos = solicitados - reales;
  const extensionAplicada = usuario.pausaExtensionAplicada ?? true;
  const nuevaCaducidad = ajustarFechaCaducidad(
    usuario.fechaCaducidad,
    extensionAplicada ? -devueltos : reales,
  );
  if (!nuevaCaducidad) return { ok: false, codigo: "FECHAS_INVALIDAS" };

  return {
    ok: true,
    diasSolicitados: solicitados,
    diasReales: reales,
    diasDevueltos: devueltos,
    fechaCaducidadAnterior: usuario.fechaCaducidad,
    fechaCaducidadNueva: nuevaCaducidad,
  };
}
