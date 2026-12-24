import { NextResponse } from "next/server";
import { obtenerTokenCSRFDesdeCookie, verificarTokenCSRF } from "@/lib/csrf";
import type { ErrorServicioPausa } from "@/lib/suscripcion-pausas-server";

const SIN_CACHE = { "Cache-Control": "no-store" } as const;

export function respuestaErrorPausa(
  resultado: ErrorServicioPausa,
): NextResponse {
  let estado = 400;
  let mensaje = "No se pudo completar la operación.";

  switch (resultado.codigo) {
    case "NO_ENCONTRADO":
      estado = 404;
      mensaje = "No se encontró la cuenta.";
      break;
    case "PLAN_NO_PAUSABLE":
      mensaje = "Tu plan no permite pausas de suscripción.";
      break;
    case "SUSCRIPCION_INACTIVA":
      estado = 403;
      mensaje = "Solo puedes pausar una suscripción activa.";
      break;
    case "PAUSA_ACTIVA":
      estado = 409;
      mensaje = "Ya tienes una pausa activa o programada.";
      break;
    case "SIN_PAUSAS":
      estado = 409;
      mensaje = "No te quedan pausas disponibles.";
      break;
    case "SIN_PAUSA_ACTIVA":
      estado = 409;
      mensaje = "No tienes ninguna pausa activa.";
      break;
    case "FECHAS_INVALIDAS":
      mensaje = "El rango de fechas no es válido.";
      break;
    case "LIMITE_CADUCIDAD":
      estado = 409;
      mensaje = `Solo puedes pausar hasta ${resultado.maximoDias ?? 0} días, los que quedan hasta tu caducidad.`;
      break;
    case "PAUSA_MAXIMA":
      mensaje = `La duración máxima para este tipo de pausa es de ${resultado.maximoDias ?? 30} días.`;
      break;
    case "OPCION_B_NO_DISPONIBLE":
      estado = 409;
      mensaje = "La Opción B consume las 2 pausas y no te quedan suficientes. Puedes solicitar hasta 30 días con la Opción A.";
      break;
  }

  return NextResponse.json(
    {
      ok: false,
      codigo: resultado.codigo,
      error: mensaje,
      ...("maximoDias" in resultado && resultado.maximoDias !== undefined
        ? { maximoDias: resultado.maximoDias }
        : {}),
      ...("pausasRestantes" in resultado && resultado.pausasRestantes !== undefined
        ? { pausasRestantes: resultado.pausasRestantes }
        : {}),
      ...("tipoSugerido" in resultado && resultado.tipoSugerido
        ? { tipoSugerido: resultado.tipoSugerido }
        : {}),
    },
    { status: estado, headers: SIN_CACHE },
  );
}

export async function comprobarCsrfPausa(
  request: Request,
): Promise<NextResponse | null> {
  const cookie = await obtenerTokenCSRFDesdeCookie();
  if (!verificarTokenCSRF(request, cookie)) {
    return NextResponse.json(
      { ok: false, codigo: "CSRF_INVALIDO", error: "Token CSRF inválido." },
      { status: 403, headers: SIN_CACHE },
    );
  }
  return null;
}
