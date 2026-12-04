import os from "node:os";
import { NextResponse } from "next/server";
import { ejecutarIngestaConvocatorias } from "@/lib/convocatorias-ingesta";

export const maxDuration = 300;

function normalizarSecreto(valor: string | null | undefined): string {
  return (valor ?? "")
    .trim()
    .replace(/^Bearer\s+/i, "")
    .replace(/^["']+|["']+$/g, "")
    .trim();
}

function tokenDe(request: Request): string {
  const cabecera = request.headers.get("authorization")?.trim() ?? "";
  const bearer = cabecera.match(/^Bearer\s+(.+)$/i)?.[1];

  return normalizarSecreto(bearer ?? cabecera);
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

  const token = tokenDe(request);
  if (token === secreto) return { ok: true };

  const cabeceraDirecta = normalizarSecreto(
    request.headers.get("x-cron-secret"),
  );
  if (cabeceraDirecta && cabeceraDirecta === secreto) return { ok: true };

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
  console.log(
    "[CRON DEBUG] CRON_SECRET existe:",
    Boolean(process.env.CRON_SECRET),
  );
  console.log(
    "[CRON DEBUG] Longitud:",
    process.env.CRON_SECRET?.length,
  );
  console.log("[CRON DEBUG] NODE_ENV:", process.env.NODE_ENV);
  console.log(
    "[CRON DEBUG] APP_URL existe:",
    Boolean(process.env.APP_URL),
    "NEXT_PUBLIC_APP_URL existe:",
    Boolean(process.env.NEXT_PUBLIC_APP_URL),
  );
  console.log(
    "[CRON DEBUG] claves relevantes:",
    Object.keys(process.env)
      .filter((clave) => /CRON|SECRET|APP_URL|COOLIFY|RAILPACK|NIXPACK/i.test(clave))
      .sort()
      .join(",") || "(ninguna)",
  );
  console.log(
    "[CRON DEBUG] runtime:",
    JSON.stringify({
      pid: process.pid,
      hostname: os.hostname(),
      cwd: process.cwd(),
      argv: process.argv,
      port: process.env.PORT,
      hostnameEnv: process.env.HOSTNAME,
    }),
  );

  const acceso = autorizado(request);

  if (!acceso.ok) {
    return NextResponse.json(
      { error: "No autorizado.", motivo: acceso.motivo },
      { status: 401 },
    );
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
