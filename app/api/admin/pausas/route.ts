import { NextResponse } from "next/server";
import { exigirAdminPanel } from "@/lib/admin-panel-auth";
import { listarUsuarios } from "@/lib/auth-server";
import { listarTodasLasPausas, type PausaHistorial } from "@/lib/pausas-db";
import { estadoHistorial } from "@/lib/suscripcion-pausas-server";
import {
  normalizarPlanPausable,
  totalesPausasPlan,
} from "@/lib/pausas-reglas";

const POR_PAGINA = 24;
type EstadoResumen = "activa" | "desbloqueada" | "reactivada" | "sin_pausa";

function normalizarTexto(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function consumidasDe(filas: PausaHistorial[]): number {
  return filas.reduce((total, fila) => total + (fila.tipo === "B" ? 2 : 1), 0);
}

export async function GET(request: Request) {
  const acceso = await exigirAdminPanel(request);
  if (acceso instanceof NextResponse) return acceso;

  try {
    const url = new URL(request.url);
    const busqueda = normalizarTexto(url.searchParams.get("busqueda") ?? "");
    const filtroEstado = url.searchParams.get("estado") ?? "todas";
    const filtroPlan = url.searchParams.get("plan") ?? "todos";
    const orden = url.searchParams.get("orden") ?? "inicio";
    const direccion = url.searchParams.get("direccion") === "asc" ? "asc" : "desc";
    const paginaSolicitada = Number(url.searchParams.get("pagina") ?? "1");
    const pagina = Number.isFinite(paginaSolicitada)
      ? Math.max(1, Math.trunc(paginaSolicitada))
      : 1;
    const ahora = new Date();

    const usuarios = await listarUsuarios();
    const usuarioPorClave = new Map(usuarios.map((item) => [item.usuario.clave, item.usuario]));
    const filas = listarTodasLasPausas();
    const porUsuario = new Map<string, PausaHistorial[]>();

    for (const fila of filas) {
      const lista = porUsuario.get(fila.userId) ?? [];
      lista.push(fila);
      porUsuario.set(fila.userId, lista);
    }

    const resumenes = [...porUsuario.entries()].map(([clave, historial]) => {
      const ordenadas = [...historial].sort((a, b) => b.id - a.id);
      const ultima = ordenadas[0];
      const usuario = usuarioPorClave.get(clave);
      const plan = (usuario?.planContratado ?? ultima.plan ?? "").toLowerCase();
      const planPausable = normalizarPlanPausable(plan);
      const totales = planPausable
        ? totalesPausasPlan(plan)
        : Math.max(0, Math.trunc(usuario?.pausasTotales ?? 0));
      const usadas = Math.min(
        totales,
        Math.max(0, Math.trunc(usuario?.pausasUsadas ?? consumidasDe(ordenadas))),
      );
      const finUsuario = usuario?.pausaFin ? Date.parse(usuario.pausaFin) : NaN;
      const pausaActiva =
        Boolean(usuario?.pausaActiva) &&
        Number.isFinite(finUsuario) &&
        finUsuario > ahora.getTime();
      const programada =
        pausaActiva &&
        Boolean(usuario?.pausaInicio) &&
        Date.parse(usuario?.pausaInicio ?? "") > ahora.getTime();
      const finUltima = Date.parse(ultima.fin);

      let estado: EstadoResumen;
      if (pausaActiva) estado = "activa";
      else if (ultima.desbloqueada) estado = "desbloqueada";
      else if (Number.isFinite(finUltima) && finUltima <= ahora.getTime()) estado = "reactivada";
      else estado = "sin_pausa";

      const nombre = usuario?.nombreCompleto || usuario?.nombre || "Usuario eliminado";
      const telefono = usuario?.telefono ?? clave;
      const correo = usuario?.correo ?? "";

      return {
        clave,
        nombre,
        telefono,
        correo,
        plan,
        pausasUsadas: usadas,
        pausasTotales: totales,
        estado,
        programada,
        diasSolicitados: Math.max(
          0,
          Math.trunc(ultima?.diasSolicitados ?? usuario?.pausaDiasSolicitados ?? 0),
        ),
        diasReales: Math.max(
          0,
          Math.trunc(ultima?.diasReales ?? usuario?.pausaDiasReales ?? 0),
        ),
        inicio: ultima?.inicio ?? usuario?.pausaInicio ?? null,
        fin: ultima?.fin ?? usuario?.pausaFin ?? null,
        fechaCaducidad: usuario?.fechaCaducidad ?? null,
        fechaDesbloqueo: ultima?.fechaDesbloqueo ?? null,
        historial: ordenadas.map((fila) => ({
          ...fila,
          estado: estadoHistorial(fila, ahora),
        })),
      };
    });

    const filtrados = resumenes.filter((item) => {
      if (filtroEstado !== "todas" && item.estado !== filtroEstado) return false;
      if (filtroPlan !== "todos" && item.plan !== filtroPlan) return false;
      if (busqueda) {
        const texto = normalizarTexto(
          `${item.nombre} ${item.telefono} ${item.correo} ${item.clave}`,
        );
        if (!texto.includes(busqueda)) return false;
      }
      return true;
    });

    const signo = direccion === "asc" ? 1 : -1;
    filtrados.sort((a, b) => {
      if (orden === "dias") {
        return (a.diasSolicitados - b.diasSolicitados) * signo;
      }
      const campo = orden === "fin" ? "fin" : "inicio";
      const fechaA = a[campo] ? Date.parse(a[campo] as string) : 0;
      const fechaB = b[campo] ? Date.parse(b[campo] as string) : 0;
      return (fechaA - fechaB) * signo;
    });

    const total = filtrados.length;
    const paginas = Math.max(1, Math.ceil(total / POR_PAGINA));
    const paginaSegura = Math.min(pagina, paginas);
    const inicio = (paginaSegura - 1) * POR_PAGINA;
    const items = filtrados.slice(inicio, inicio + POR_PAGINA);

    return NextResponse.json(
      {
        items,
        total,
        pagina: paginaSegura,
        paginas,
        porPagina: POR_PAGINA,
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    console.error("[admin-pausas] Error cargando pausas", error);
    return NextResponse.json(
      { error: "No se pudieron cargar las pausas." },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }
}
