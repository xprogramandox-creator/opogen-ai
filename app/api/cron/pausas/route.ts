import { NextResponse } from "next/server";
import { procesarPausasDiarias } from "@/lib/suscripcion-pausas-server";

export const maxDuration = 300;

function normalizarSecreto(valor: string | null | undefined): string {
  return (valor ?? "")
    .trim()
    .replace(/^Bearer\s+/i, "")
    .replace(/^["']+|["']+$/g, "")
    .trim();
}

function autorizado(request: Request): boolean {
  const secreto = normalizarSecreto(process.env.CRON_SECRET);
  if (!secreto) return false;
  const cabecera = request.headers.get("authorization")?.trim() ?? "";
  const bearer = cabecera.match(/^Bearer\s+(.+)$/i)?.[1];
  return (
    normalizarSecreto(bearer ?? cabecera) === secreto ||
    normalizarSecreto(request.headers.get("x-cron-secret")) === secreto
  );
}

export async function GET(request: Request) {
  if (!autorizado(request)) {
    return NextResponse.json(
      { error: "No autorizado." },
      { status: 401, headers: { "Cache-Control": "no-store" } },
    );
  }

  try {
    const resumen = await procesarPausasDiarias();
    return NextResponse.json(resumen, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "No se pudo ejecutar el job de pausas.",
      },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }
}
