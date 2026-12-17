import { NextResponse } from "next/server";
import { reingestarConvocatoriasExistentes } from "@/lib/convocatorias-backfill";

export const maxDuration = 300;

function normalizarSecreto(valor: string | null | undefined): string {
  return (valor ?? "")
    .trim()
    .replace(/^Bearer\s+/i, "")
    .replace(/^["']+|["']+$/g, "")
    .trim();
}

function autorizado(request: Request):
  | { ok: true }
  | { ok: false; motivo: string } {
  const secreto = normalizarSecreto(process.env.CRON_SECRET);

  if (!secreto) {
    return {
      ok: false,
      motivo: "CRON_SECRET no está definido en el entorno de ejecución.",
    };
  }

  const cabecera = request.headers.get("authorization")?.trim() ?? "";
  const bearer = cabecera.match(/^Bearer\s+(.+)$/i)?.[1];
  const token = normalizarSecreto(bearer ?? cabecera);

  if (token === secreto) return { ok: true };

  const directa = normalizarSecreto(request.headers.get("x-cron-secret"));
  if (directa && directa === secreto) return { ok: true };

  const parametro = normalizarSecreto(
    new URL(request.url).searchParams.get("secret"),
  );
  if (parametro && parametro === secreto) return { ok: true };

  return {
    ok: false,
    motivo: token
      ? "El token recibido no coincide con CRON_SECRET."
      : "Falta la cabecera Authorization: Bearer <CRON_SECRET>.",
  };
}

export async function GET(request: Request) {
  const acceso = autorizado(request);

  if (!acceso.ok) {
    return NextResponse.json(
      { error: "No autorizado.", motivo: acceso.motivo },
      { status: 401 },
    );
  }

  try {
    const resumen = await reingestarConvocatoriasExistentes();
    return NextResponse.json({
      ejecutadaEn: new Date().toISOString(),
      ...resumen,
    });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "No se pudo ejecutar el backfill.",
      },
      { status: 500 },
    );
  }
}
