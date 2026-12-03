import { NextResponse } from "next/server";
import { ejecutarIngestaConvocatorias } from "@/lib/convocatorias-ingesta";

export const maxDuration = 300;

function autorizado(request: Request): boolean {
  const secreto = process.env.CRON_SECRET;
  if (!secreto) return false;

  const cabecera = request.headers.get("authorization");
  if (cabecera === `Bearer ${secreto}`) return true;

  const parametro = new URL(request.url).searchParams.get("secret");
  return parametro === secreto;
}

export async function GET(request: Request) {
  if (!autorizado(request)) {
    return NextResponse.json({ error: "No autorizado." }, { status: 401 });
  }

  try {
    const resumen = await ejecutarIngestaConvocatorias();
    return NextResponse.json(resumen);
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "No se pudo ejecutar la ingesta.",
      },
      { status: 500 },
    );
  }
}
