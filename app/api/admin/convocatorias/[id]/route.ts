import { NextResponse } from "next/server";
import {
  exigirAdminPanel,
  limitarAccionAdmin,
  respuestaCsrfInvalida,
  verificarCsrfAdmin,
} from "@/lib/admin-panel-auth";
import {
  cambiarEstadoConvocatoria,
  eliminarConvocatoria,
  ESTADOS_CONVOCATORIA,
  type EstadoConvocatoria,
} from "@/lib/convocatorias-db";

type Contexto = { params: Promise<{ id: string }> };

function idValido(valor: string): number | null {
  const id = Number(valor);
  return Number.isInteger(id) && id > 0 ? id : null;
}

export async function PATCH(request: Request, { params }: Contexto) {
  const acceso = await exigirAdminPanel(request);
  if (acceso instanceof NextResponse) return acceso;

  if (!(await verificarCsrfAdmin(request))) {
    return respuestaCsrfInvalida();
  }

  if (!limitarAccionAdmin(request, "convocatorias-estado")) {
    return NextResponse.json(
      { error: "Demasiadas acciones. Espera un minuto." },
      { status: 429 },
    );
  }

  const { id: idTexto } = await params;
  const id = idValido(idTexto);
  if (!id) {
    return NextResponse.json({ error: "ID no válido." }, { status: 400 });
  }

  const cuerpo: unknown = await request.json().catch(() => null);
  const estado =
    cuerpo && typeof cuerpo === "object"
      ? (cuerpo as Record<string, unknown>).estado
      : null;

  if (
    typeof estado !== "string" ||
    !(ESTADOS_CONVOCATORIA as readonly string[]).includes(estado)
  ) {
    return NextResponse.json({ error: "Estado no válido." }, { status: 400 });
  }

  try {
    const actualizada = cambiarEstadoConvocatoria(
      id,
      estado as EstadoConvocatoria,
    );

    if (!actualizada) {
      return NextResponse.json(
        { error: "Convocatoria no encontrada." },
        { status: 404 },
      );
    }

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json(
      { error: "No se pudo actualizar la convocatoria." },
      { status: 500 },
    );
  }
}

export async function DELETE(request: Request, { params }: Contexto) {
  const acceso = await exigirAdminPanel(request);
  if (acceso instanceof NextResponse) return acceso;

  if (!(await verificarCsrfAdmin(request))) {
    return respuestaCsrfInvalida();
  }

  if (!limitarAccionAdmin(request, "convocatorias-eliminar")) {
    return NextResponse.json(
      { error: "Demasiadas acciones. Espera un minuto." },
      { status: 429 },
    );
  }

  const { id: idTexto } = await params;
  const id = idValido(idTexto);
  if (!id) {
    return NextResponse.json({ error: "ID no válido." }, { status: 400 });
  }

  try {
    const eliminada = eliminarConvocatoria(id);

    if (!eliminada) {
      return NextResponse.json(
        { error: "Convocatoria no encontrada." },
        { status: 404 },
      );
    }

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json(
      { error: "No se pudo eliminar la convocatoria." },
      { status: 500 },
    );
  }
}
