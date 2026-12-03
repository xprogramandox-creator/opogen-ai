import { NextResponse } from "next/server";
import {
  exigirAdminPanel,
  limitarAccionAdmin,
  respuestaCsrfInvalida,
  verificarCsrfAdmin,
} from "@/lib/admin-panel-auth";
import {
  crearConvocatoria,
  listarConvocatoriasAdmin,
  type EstadoConvocatoria,
} from "@/lib/convocatorias-db";

export async function GET(request: Request) {
  const acceso = await exigirAdminPanel(request);
  if (acceso instanceof NextResponse) return acceso;

  try {
    return NextResponse.json({
      convocatorias: listarConvocatoriasAdmin(),
    });
  } catch {
    return NextResponse.json(
      { error: "No se pudieron cargar las convocatorias." },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  const acceso = await exigirAdminPanel(request);
  if (acceso instanceof NextResponse) return acceso;

  if (!(await verificarCsrfAdmin(request))) {
    return respuestaCsrfInvalida();
  }

  if (!limitarAccionAdmin(request, "convocatorias-crear")) {
    return NextResponse.json(
      { error: "Demasiadas acciones. Espera un minuto." },
      { status: 429 },
    );
  }

  const cuerpo: unknown = await request.json().catch(() => null);
  if (!cuerpo || typeof cuerpo !== "object") {
    return NextResponse.json({ error: "Datos no válidos." }, { status: 400 });
  }

  const datos = cuerpo as Record<string, unknown>;
  const estado =
    datos.estado === "pendiente" ? ("pendiente" as EstadoConvocatoria) : "publicada";

  try {
    const convocatoria = crearConvocatoria({
      titulo: String(datos.titulo ?? ""),
      cuerpo: String(datos.cuerpo ?? ""),
      fuente: String(datos.fuente ?? ""),
      categoria: String(datos.categoria ?? ""),
      duracionDias: Number(datos.duracionDias),
      estado,
    });

    return NextResponse.json({ convocatoria }, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "No se pudo crear la convocatoria.",
      },
      { status: 400 },
    );
  }
}
