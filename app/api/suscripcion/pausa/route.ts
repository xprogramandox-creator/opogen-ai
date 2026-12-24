import { NextResponse } from "next/server";
import { obtenerUsuarioSesion } from "@/lib/auth-server";
import { ratelimitPausa } from "@/lib/ratelimit";
import { comprobarCsrfPausa, respuestaErrorPausa } from "@/lib/pausas-http";
import {
  obtenerEstadoPausa,
  solicitarPausa,
} from "@/lib/suscripcion-pausas-server";

const SIN_CACHE = { "Cache-Control": "no-store" } as const;

export async function GET() {
  const usuario = await obtenerUsuarioSesion();
  if (!usuario) {
    return NextResponse.json(
      { ok: false, codigo: "NO_AUTENTICADO", error: "No autenticado." },
      { status: 401, headers: SIN_CACHE },
    );
  }

  const estado = await obtenerEstadoPausa(usuario.clave);
  if (!estado) {
    return NextResponse.json(
      { ok: false, codigo: "NO_ENCONTRADO", error: "No se encontró la cuenta." },
      { status: 404, headers: SIN_CACHE },
    );
  }

  return NextResponse.json({ ok: true, estado }, { headers: SIN_CACHE });
}

export async function POST(request: Request) {
  const usuario = await obtenerUsuarioSesion();
  if (!usuario) {
    return NextResponse.json(
      { ok: false, codigo: "NO_AUTENTICADO", error: "No autenticado." },
      { status: 401, headers: SIN_CACHE },
    );
  }

  const csrfError = await comprobarCsrfPausa(request);
  if (csrfError) return csrfError;

  const limite = await ratelimitPausa.limit(usuario.telefono);
  if (!limite.success) {
    const reintentar = limite.reset
      ? Math.max(1, Math.ceil((limite.reset - Date.now()) / 1000))
      : 900;
    return NextResponse.json(
      {
        ok: false,
        codigo: "RATE_LIMITED",
        error: "Demasiadas solicitudes de pausa. Inténtalo de nuevo más tarde.",
      },
      {
        status: 429,
        headers: { ...SIN_CACHE, "Retry-After": String(reintentar) },
      },
    );
  }

  let cuerpo: unknown;
  try {
    cuerpo = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, codigo: "SOLICITUD_INVALIDA", error: "Solicitud no válida." },
      { status: 400, headers: SIN_CACHE },
    );
  }

  if (!cuerpo || typeof cuerpo !== "object") {
    return NextResponse.json(
      { ok: false, codigo: "SOLICITUD_INVALIDA", error: "Solicitud no válida." },
      { status: 400, headers: SIN_CACHE },
    );
  }

  const datos = cuerpo as Record<string, unknown>;
  if (typeof datos.inicio !== "string" || typeof datos.fin !== "string") {
    return NextResponse.json(
      { ok: false, codigo: "FECHAS_INVALIDAS", error: "El rango de fechas no es válido." },
      { status: 400, headers: SIN_CACHE },
    );
  }

  const resultado = await solicitarPausa(usuario.clave, {
    inicio: datos.inicio.trim(),
    fin: datos.fin.trim(),
  });

  if (!resultado.ok) return respuestaErrorPausa(resultado);

  return NextResponse.json(
    {
      ok: true,
      estado: resultado.estado,
      emailEnviado: resultado.emailEnviado,
    },
    { headers: SIN_CACHE },
  );
}
