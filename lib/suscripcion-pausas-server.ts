import { writeFile } from "node:fs/promises";
import { conBloqueoUsuario } from "@/lib/file-lock";
import {
  leerUsuario,
  rutaArchivoUsuario,
  serializarDatos,
  type UsuarioRegistrado,
} from "@/lib/auth-server";
import {
  ajustarFechaCaducidad,
  diasCalendarioEntreFechas,
  evaluarDesbloqueoPausa,
  evaluarSolicitudPausa,
  fechaMadridDeInstante,
  normalizarPlanPausable,
  pausaEfectiva,
  pausaProgramada,
  totalesPausasPlan,
  type ErrorSolicitudPausa,
  type PlanPausable,
} from "@/lib/pausas-reglas";
import {
  crearPausaHistorial,
  eliminarPausaHistorial,
  listarPausasPorUsuario,
  marcarAviso3dEnviado,
  marcarPausaDesbloqueada,
  marcarPausaReactivada,
  marcarReactivacionEnviada,
  obtenerUltimaPausaNoDesbloqueada,
  type PausaHistorial,
} from "@/lib/pausas-db";
import {
  enviarCorreoAvisoReactivacionPausa,
  enviarCorreoConfirmacionPausa,
  enviarCorreoDesbloqueoPausa,
  enviarCorreoReactivacionAutomaticaPausa,
} from "@/lib/email";
import { listarUsuarios } from "@/lib/auth-server";

export type EstadoHistorialPausa =
  | "activa"
  | "programada"
  | "desbloqueada"
  | "reactivada";

export type PausaHistorialVista = PausaHistorial & {
  estado: EstadoHistorialPausa;
};

export type EstadoPausa = {
  plan: string | null;
  planPausable: PlanPausable | null;
  fechaCaducidad: string | null;
  fechaCaducidadDia: string | null;
  hoy: string;
  pausasTotales: number;
  pausasUsadas: number;
  pausasRestantes: number;
  pausaActiva: boolean;
  pausaProgramada: boolean;
  pausaInicio: string | null;
  pausaFin: string | null;
  pausaDiasSolicitados: number;
  pausaDiasReales: number;
  historial: PausaHistorialVista[];
};

export type ErrorServicioPausa =
  | ErrorSolicitudPausa
  | { ok: false; codigo: "NO_ENCONTRADO" | "SIN_PAUSA_ACTIVA" };

export function estadoHistorial(
  fila: PausaHistorial,
  ahora: Date,
): EstadoHistorialPausa {
  if (fila.desbloqueada) return "desbloqueada";
  const inicio = Date.parse(fila.inicio);
  const fin = Date.parse(fila.fin);
  const t = ahora.getTime();
  if (Number.isFinite(fin) && t >= fin) return "reactivada";
  if (Number.isFinite(inicio) && t < inicio) return "programada";
  return "activa";
}

export function construirEstadoPausa(
  usuario: UsuarioRegistrado,
  ahora = new Date(),
): EstadoPausa {
  const plan = normalizarPlanPausable(usuario.planContratado);
  const totales = plan ? totalesPausasPlan(plan) : Math.max(0, Math.trunc(usuario.pausasTotales ?? 0));
  const usadas = Math.min(
    totales,
    Math.max(0, Math.trunc(usuario.pausasUsadas ?? 0)),
  );
  const historial = listarPausasPorUsuario(usuario.clave).map((fila) => ({
    ...fila,
    estado: estadoHistorial(fila, ahora),
  }));

  return {
    plan: usuario.planContratado ?? null,
    planPausable: plan,
    fechaCaducidad: usuario.fechaCaducidad ?? null,
    fechaCaducidadDia: usuario.fechaCaducidad
      ? fechaMadridDeInstante(usuario.fechaCaducidad)
      : null,
    hoy: fechaMadridDeInstante(ahora),
    pausasTotales: totales,
    pausasUsadas: usadas,
    pausasRestantes: Math.max(0, totales - usadas),
    pausaActiva: pausaEfectiva(usuario, ahora),
    pausaProgramada: pausaProgramada(usuario, ahora),
    pausaInicio: usuario.pausaInicio ?? null,
    pausaFin: usuario.pausaFin ?? null,
    pausaDiasSolicitados: Math.max(0, Math.trunc(usuario.pausaDiasSolicitados ?? 0)),
    pausaDiasReales: Math.max(0, Math.trunc(usuario.pausaDiasReales ?? 0)),
    historial,
  };
}

export async function obtenerEstadoPausa(
  clave: string,
  ahora = new Date(),
): Promise<EstadoPausa | null> {
  let usuario = await leerUsuario(clave);
  if (!usuario) return null;

  if (
    usuario.pausaActiva &&
    usuario.pausaExtensionAplicada === false &&
    usuario.pausaInicio &&
    Date.parse(usuario.pausaInicio) <= ahora.getTime()
  ) {
    await asegurarExtensionInicio(clave, ahora);
    usuario = await leerUsuario(clave);
    if (!usuario) return null;
  }

  if (
    usuario.pausaActiva &&
    usuario.pausaFin &&
    Number.isFinite(Date.parse(usuario.pausaFin)) &&
    Date.parse(usuario.pausaFin) <= ahora.getTime()
  ) {
    await reactivarPausaVencidaSiProcede(clave, ahora);
    usuario = await leerUsuario(clave);
    if (!usuario) return null;
  }

  return construirEstadoPausa(usuario, ahora);
}

/**
 * Reloj congelado: una pausa programada con inicio futuro no amplía la
 * caducidad al solicitarla. La extensión se aplica cuando llega su inicio.
 */
export async function asegurarExtensionInicio(
  clave: string,
  ahora = new Date(),
): Promise<boolean> {
  return conBloqueoUsuario(clave, async () => {
    const usuario = await leerUsuario(clave);
    if (!usuario?.pausaActiva || !usuario.pausaInicio || !usuario.fechaCaducidad) {
      return false;
    }
    if (usuario.pausaExtensionAplicada !== false) return false;
    const inicio = Date.parse(usuario.pausaInicio);
    if (!Number.isFinite(inicio) || inicio > ahora.getTime()) return false;

    const dias = Math.max(0, Math.trunc(usuario.pausaDiasSolicitados ?? 0));
    const nuevaCaducidad = ajustarFechaCaducidad(usuario.fechaCaducidad, dias);
    if (dias <= 0 || !nuevaCaducidad) return false;

    usuario.fechaCaducidad = nuevaCaducidad;
    usuario.pausaExtensionAplicada = true;
    await escribirUsuario(usuario);
    return true;
  });
}

async function escribirUsuario(usuario: UsuarioRegistrado): Promise<void> {
  await writeFile(
    rutaArchivoUsuario(usuario.clave, usuario.rol),
    serializarDatos(usuario),
    "utf8",
  );
}

/**
 * Job diario: reactiva las pausas cuyo fin ya llegó y envía el aviso de
 * reactivación próxima (3 días antes) sin duplicar envíos.
 */
export async function reactivarPausaVencidaSiProcede(
  clave: string,
  ahora = new Date(),
): Promise<boolean> {
  const datos = await conBloqueoUsuario(clave, async () => {
    const usuario = await leerUsuario(clave);
    if (!usuario?.pausaActiva || !usuario.pausaFin) return null;
    const fin = Date.parse(usuario.pausaFin);
    if (!Number.isFinite(fin) || fin > ahora.getTime()) return null;

    const historial = obtenerUltimaPausaNoDesbloqueada(clave);
    const solicitados = Math.max(
      0,
      Math.trunc(usuario.pausaDiasSolicitados ?? historial?.diasSolicitados ?? 0),
    );

    if (usuario.pausaExtensionAplicada === false) {
      const nuevaCaducidad = ajustarFechaCaducidad(
        usuario.fechaCaducidad ?? "",
        solicitados,
      );
      if (nuevaCaducidad) {
        usuario.fechaCaducidad = nuevaCaducidad;
        usuario.pausaExtensionAplicada = true;
      }
    }

    usuario.pausaActiva = false;
    usuario.pausaDiasReales = solicitados;
    await escribirUsuario(usuario);

    if (historial) {
      marcarPausaReactivada(historial.id, { diasReales: solicitados });
    }

    return {
      nombre: usuario.nombre,
      correo: usuario.correo,
      historialId: historial?.id ?? null,
      fechaReactivacion: usuario.pausaFin ?? ahora.toISOString(),
    };
  });

  if (!datos) return false;

  const envio = await enviarCorreoReactivacionAutomaticaPausa(datos.correo, {
    nombre: datos.nombre,
    fechaReactivacion: datos.fechaReactivacion,
  }).catch((error) => {
    console.error("[pausas] Error enviando email de reactivación", error);
    return { enviado: false };
  });

  if (datos.historialId && envio.enviado) {
    marcarReactivacionEnviada(datos.historialId, ahora.toISOString());
  }
  return true;
}

export async function enviarAvisoReactivacionSiProcede(
  clave: string,
  ahora = new Date(),
): Promise<boolean> {
  const datos = await conBloqueoUsuario(clave, async () => {
    const usuario = await leerUsuario(clave);
    if (!usuario?.pausaActiva || !usuario.pausaFin) return null;
    const fin = Date.parse(usuario.pausaFin);
    if (!Number.isFinite(fin) || fin <= ahora.getTime()) return null;

    const hoy = fechaMadridDeInstante(ahora);
    const finDia = fechaMadridDeInstante(usuario.pausaFin);
    const dias = diasCalendarioEntreFechas(hoy, finDia);
    if (dias <= 0 || dias > 3) return null;

    const historial = obtenerUltimaPausaNoDesbloqueada(clave);
    if (!historial || historial.aviso3dEnviadoEn) return null;

    return {
      nombre: usuario.nombre,
      correo: usuario.correo,
      historialId: historial.id,
      fechaReactivacion: usuario.pausaFin,
    };
  });

  if (!datos) return false;

  const envio = await enviarCorreoAvisoReactivacionPausa(datos.correo, {
    nombre: datos.nombre,
    fechaReactivacion: datos.fechaReactivacion,
  }).catch((error) => {
    console.error("[pausas] Error enviando aviso de reactivación", error);
    return { enviado: false };
  });

  if (!envio.enviado) return false;
  marcarAviso3dEnviado(datos.historialId, ahora.toISOString());
  return true;
}

export async function procesarPausasDiarias(ahora = new Date()): Promise<{
  fecha: string;
  revisados: number;
  reactivadas: number;
  avisos: number;
  errores: number;
}> {
  const usuarios = await listarUsuarios();
  let reactivadas = 0;
  let avisos = 0;
  let errores = 0;

  for (const { usuario } of usuarios) {
    if (!usuario.pausaActiva || !usuario.pausaFin) continue;

    try {
      const fin = Date.parse(usuario.pausaFin);
      if (!Number.isFinite(fin)) continue;

      if (fin <= ahora.getTime()) {
        if (await reactivarPausaVencidaSiProcede(usuario.clave, ahora)) {
          reactivadas += 1;
        }
      } else {
        if (
          usuario.pausaExtensionAplicada === false &&
          usuario.pausaInicio &&
          Date.parse(usuario.pausaInicio) <= ahora.getTime()
        ) {
          await asegurarExtensionInicio(usuario.clave, ahora);
        }
        if (await enviarAvisoReactivacionSiProcede(usuario.clave, ahora)) {
          avisos += 1;
        }
      }
    } catch (error) {
      errores += 1;
      console.error("[pausas] Error procesando usuario", usuario.clave, error);
    }
  }

  return {
    fecha: ahora.toISOString(),
    revisados: usuarios.length,
    reactivadas,
    avisos,
    errores,
  };
}

export async function solicitarPausa(
  clave: string,
  solicitud: { inicio: string; fin: string },
  ahora = new Date(),
):
  Promise<
    | { ok: true; estado: EstadoPausa; emailEnviado: boolean }
    | ErrorServicioPausa
  > {
  await reactivarPausaVencidaSiProcede(clave, ahora);

  const resultado = await conBloqueoUsuario(clave, async () => {
    const usuario = await leerUsuario(clave);
    if (!usuario) return { ok: false as const, codigo: "NO_ENCONTRADO" as const };

    const evaluacion = evaluarSolicitudPausa(usuario, {
      inicio: solicitud.inicio,
      fin: solicitud.fin,
      ahora,
    });
    if (!evaluacion.ok) return evaluacion;

    const historialId = crearPausaHistorial({
      userId: clave,
      plan: evaluacion.plan,
      tipo: evaluacion.tipo,
      diasSolicitados: evaluacion.dias,
      inicio: evaluacion.inicio,
      fin: evaluacion.fin,
      createdAt: ahora.toISOString(),
    });

    usuario.pausasTotales = totalesPausasPlan(evaluacion.plan);
    usuario.pausasUsadas =
      Math.max(0, Math.trunc(usuario.pausasUsadas ?? 0)) +
      evaluacion.pausasConsumidas;
    usuario.pausaActiva = true;
    usuario.pausaInicio = evaluacion.inicio;
    usuario.pausaFin = evaluacion.fin;
    usuario.pausaDiasSolicitados = evaluacion.dias;
    usuario.pausaDiasReales = 0;
    usuario.pausaExtensionAplicada = evaluacion.extensionInmediata;
    usuario.fechaCaducidad = evaluacion.extensionInmediata
      ? evaluacion.fechaCaducidadNueva
      : evaluacion.fechaCaducidadAnterior;

    try {
      await escribirUsuario(usuario);
    } catch (error) {
      eliminarPausaHistorial(historialId);
      throw error;
    }

    return {
      ok: true as const,
      evaluacion,
      nombre: usuario.nombre,
      correo: usuario.correo,
    };
  });

  if (!resultado.ok) return resultado;

  const envio = await enviarCorreoConfirmacionPausa(resultado.correo, {
    nombre: resultado.nombre,
    inicio: resultado.evaluacion.inicio,
    fin: resultado.evaluacion.fin,
    dias: resultado.evaluacion.dias,
    fechaCaducidad: resultado.evaluacion.fechaCaducidadNueva,
  }).catch((error) => {
    console.error("[pausas] Error enviando confirmación de pausa", error);
    return { enviado: false };
  });

  if (!envio.enviado) {
    console.warn("[pausas] Confirmación de pausa no enviada", {
      motivo: "motivo" in envio ? envio.motivo : undefined,
    });
  }

  const estado = await obtenerEstadoPausa(clave, ahora);
  if (!estado) return { ok: false, codigo: "NO_ENCONTRADO" };
  return { ok: true, estado, emailEnviado: envio.enviado };
}

export async function desbloquearPausaAnticipada(
  clave: string,
  ahora = new Date(),
):
  Promise<
    | {
        ok: true;
        diasReales: number;
        diasSolicitados: number;
        estado: EstadoPausa;
        emailEnviado: boolean;
      }
    | ErrorServicioPausa
  > {
  await reactivarPausaVencidaSiProcede(clave, ahora);

  const resultado = await conBloqueoUsuario(clave, async () => {
    const usuario = await leerUsuario(clave);
    if (!usuario) return { ok: false as const, codigo: "NO_ENCONTRADO" as const };

    const evaluacion = evaluarDesbloqueoPausa(usuario, ahora);
    if (!evaluacion.ok) return evaluacion;

    const historial = obtenerUltimaPausaNoDesbloqueada(clave);
    usuario.pausaActiva = false;
    usuario.pausaDiasReales = evaluacion.diasReales;
    usuario.fechaCaducidad = evaluacion.fechaCaducidadNueva;
    await escribirUsuario(usuario);

    if (historial) {
      marcarPausaDesbloqueada(historial.id, {
        diasReales: evaluacion.diasReales,
        fechaDesbloqueo: ahora.toISOString(),
      });
    }

    return {
      ok: true as const,
      evaluacion,
      nombre: usuario.nombre,
      correo: usuario.correo,
    };
  });

  if (!resultado.ok) return resultado;

  const envio = await enviarCorreoDesbloqueoPausa(resultado.correo, {
    nombre: resultado.nombre,
    diasReales: resultado.evaluacion.diasReales,
    fechaCaducidad: resultado.evaluacion.fechaCaducidadNueva,
  }).catch((error) => {
    console.error("[pausas] Error enviando email de desbloqueo", error);
    return { enviado: false };
  });

  const estado = await obtenerEstadoPausa(clave, ahora);
  if (!estado) return { ok: false, codigo: "NO_ENCONTRADO" };
  return {
    ok: true,
    diasReales: resultado.evaluacion.diasReales,
    diasSolicitados: resultado.evaluacion.diasSolicitados,
    estado,
    emailEnviado: envio.enviado,
  };
}
