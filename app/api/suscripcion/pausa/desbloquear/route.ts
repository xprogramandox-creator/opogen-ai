import { NextResponse } from "next/server";
import { obtenerUsuarioSesion } from "@/lib/auth-server";
import { ratelimitPausa } from "@/lib/ratelimit";
import { comprobarCsrfPausa, respuestaErrorPausa } from "@/lib/pausas-http";
import { desbloquearPausaAnticipada } from "@/lib/suscripcion-pausas-server";

const SIN_CACHE = { "Cache-Control": "no-store" } as const;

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

  const resultado = await desbloquearPausaAnticipada(usuario.clave);

  if (!resultado.ok) return respuestaErrorPausa(resultado);

  return NextResponse.json(
    {
      ok: true,
      diasReales: resultado.diasReales,
      diasSolicitados: resultado.diasSolicitados,
      estado: resultado.estado,
      emailEnviado: resultado.emailEnviado,
    },
    { headers: SIN_CACHE },
  );
}
