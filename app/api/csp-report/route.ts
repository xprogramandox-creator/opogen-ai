import { obtenerIpCliente } from "../../../lib/ip.ts";
import { consumirLimite } from "../../../lib/rate-limit.ts";

const LIMITE_PETICIONES_CSP = 60;
const VENTANA_LIMITE_CSP_MS = 60_000;

export async function POST(request: Request) {
  const ip = obtenerIpCliente(request);
  const limite = consumirLimite(
    `csp-report:${ip}`,
    LIMITE_PETICIONES_CSP,
    VENTANA_LIMITE_CSP_MS,
  );

  if (!limite.permitido) {
    return new Response(null, {
      status: 429,
      headers: {
        "Retry-After": String(limite.reintentarEnSegundos),
        "Cache-Control": "no-store",
      },
    });
  }

  let cuerpo: unknown;

  try {
    cuerpo = await request.json();
  } catch {
    cuerpo = await request.text();
  }

  console.warn("[CSP]", JSON.stringify(cuerpo).slice(0, 4000));

  return new Response(null, {
    status: 204,
    headers: { "Cache-Control": "no-store" },
  });
}
