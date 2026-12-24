"use client";

import { Fragment, useDeferredValue, useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { ChevronDown, ChevronLeft, ChevronRight, RefreshCw, Search, X } from "lucide-react";

type FilaHistorial = {
  id: number;
  userId: string;
  plan: string;
  tipo: string;
  diasSolicitados: number;
  diasReales: number;
  inicio: string;
  fin: string;
  desbloqueada: boolean;
  fechaDesbloqueo: string | null;
  createdAt: string;
  estado: string;
};

type ItemPausa = {
  clave: string;
  nombre: string;
  telefono: string;
  correo: string;
  plan: string;
  pausasUsadas: number;
  pausasTotales: number;
  estado: "activa" | "desbloqueada" | "reactivada" | "sin_pausa";
  programada: boolean;
  diasSolicitados: number;
  diasReales: number;
  inicio: string | null;
  fin: string | null;
  fechaCaducidad: string | null;
  fechaDesbloqueo: string | null;
  historial: FilaHistorial[];
};

type RespuestaAdminPausas = {
  items?: ItemPausa[];
  total?: number;
  pagina?: number;
  paginas?: number;
  error?: string;
};

type Orden = "inicio" | "fin" | "dias";

export default function AdminPausas() {
  const t = useTranslations("AdminPausas");
  const locale = useLocale();
  const [items, setItems] = useState<ItemPausa[]>([]);
  const [pagina, setPagina] = useState(1);
  const [paginas, setPaginas] = useState(1);
  const [busqueda, setBusqueda] = useState("");
  const busquedaDiferida = useDeferredValue(busqueda);
  const [estadoFiltro, setEstadoFiltro] = useState("todas");
  const [planFiltro, setPlanFiltro] = useState("todos");
  const [orden, setOrden] = useState<Orden>("inicio");
  const [direccion, setDireccion] = useState<"asc" | "desc">("desc");
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");
  const [expandido, setExpandido] = useState<string | null>(null);
  const [recarga, setRecarga] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams({
      pagina: String(pagina),
      estado: estadoFiltro,
      plan: planFiltro,
      orden,
      direccion,
    });
    if (busquedaDiferida.trim()) params.set("busqueda", busquedaDiferida.trim());

    void (async () => {
      try {
        const respuesta = await fetch(`/api/admin/pausas?${params.toString()}`, {
          credentials: "include",
          cache: "no-store",
          signal: controller.signal,
        });
        const datos = (await respuesta.json().catch(() => ({}))) as RespuestaAdminPausas;
        if (!respuesta.ok) throw new Error(datos.error || t("error"));
        if (controller.signal.aborted) return;
        setItems(datos.items ?? []);
        setPaginas(datos.paginas ?? 1);
        if (datos.pagina && datos.pagina !== pagina) setPagina(datos.pagina);
        setError("");
      } catch (err) {
        if (controller.signal.aborted) return;
        setError(err instanceof Error ? err.message : t("error"));
      } finally {
        if (!controller.signal.aborted) setCargando(false);
      }
    })();

    return () => controller.abort();
  }, [pagina, busquedaDiferida, estadoFiltro, planFiltro, orden, direccion, recarga, t]);

  function formatoFecha(valor: string | null): string {
    if (!valor) return "—";
    if (valor === "Sin límite") return valor;
    const fecha = new Date(valor);
    if (Number.isNaN(fecha.getTime())) return valor;
    return new Intl.DateTimeFormat(locale, {
      day: "2-digit",
      month: "short",
      year: "numeric",
      timeZone: "Europe/Madrid",
    }).format(fecha);
  }

  function etiquetaEstado(item: ItemPausa): string {
    if (item.estado === "activa") return item.programada ? t("statusScheduled") : t("statusActive");
    if (item.estado === "desbloqueada") return t("statusUnlocked");
    if (item.estado === "reactivada") return t("statusReactivated");
    return t("statusNoPause");
  }

  function claseEstado(item: ItemPausa): string {
    if (item.estado === "activa") {
      return "border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-400/30 dark:bg-amber-400/10 dark:text-amber-100";
    }
    if (item.estado === "desbloqueada") {
      return "border-sky-200 bg-sky-50 text-sky-800 dark:border-sky-400/30 dark:bg-sky-400/10 dark:text-sky-100";
    }
    if (item.estado === "reactivada") {
      return "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-400/30 dark:bg-emerald-400/10 dark:text-emerald-100";
    }
    return "border-[var(--th)] bg-[var(--card2)] text-[var(--txt2)]";
  }

  function etiquetaTipo(tipo: string): string {
    if (tipo === "semestral") return t("typeSemestral");
    if (tipo === "B") return t("typeB");
    return t("typeA");
  }

  function cambiarFiltro(cambio: () => void): void {
    setCargando(true);
    setExpandido(null);
    setPagina(1);
    cambio();
  }

  function ordenarPor(campo: Orden): void {
    setCargando(true);
    if (orden === campo) {
      setDireccion((actual) => (actual === "asc" ? "desc" : "asc"));
    } else {
      setOrden(campo);
      setDireccion("desc");
    }
    setPagina(1);
  }

  function irAPagina(destino: number): void {
    const siguiente = Math.min(paginas, Math.max(1, destino));
    if (siguiente === pagina) return;
    setCargando(true);
    setExpandido(null);
    setPagina(siguiente);
  }

  const columnas = 11;

  return (
    <section aria-labelledby="titulo-admin-pausas" className="space-y-5">
      <div>
        <h2 id="titulo-admin-pausas" className="text-2xl font-bold text-[var(--txt)]">
          {t("title")}
        </h2>
        <p className="mt-1 text-sm text-[var(--txt2)]">{t("subtitle")}</p>
      </div>

      <div className="rounded-2xl border border-[var(--th)] bg-[var(--card)]/80 p-4 shadow-[var(--sombra)] backdrop-blur-xl">
        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-4">
          <div className="lg:col-span-2">
            <label htmlFor="admin-pausas-busqueda" className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-[var(--txt3)]">
              {t("searchLabel")}
            </label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--txt3)]" aria-hidden="true" />
              <input
                id="admin-pausas-busqueda"
                type="search"
                value={busqueda}
                onChange={(evento) => cambiarFiltro(() => setBusqueda(evento.target.value))}
                placeholder={t("searchPlaceholder")}
                className="h-11 w-full rounded-xl border border-[var(--th)] bg-[var(--card2)] pl-9 pr-9 text-sm text-[var(--txt)] outline-none focus:border-[var(--azul)] focus:ring-2 focus:ring-[var(--azul)]/30"
              />
              {busqueda ? (
                <button type="button" onClick={() => cambiarFiltro(() => setBusqueda(""))} aria-label={t("clearFilters")} className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full p-1 text-[var(--txt3)] hover:text-[var(--txt)]">
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              ) : null}
            </div>
          </div>

          <div>
            <label htmlFor="admin-pausas-estado" className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-[var(--txt3)]">
              {t("filterStatus")}
            </label>
            <select
              id="admin-pausas-estado"
              value={estadoFiltro}
              onChange={(evento) => cambiarFiltro(() => setEstadoFiltro(evento.target.value))}
              className="h-11 w-full rounded-xl border border-[var(--th)] bg-[var(--card2)] px-3 text-sm font-semibold text-[var(--txt)] outline-none focus:border-[var(--azul)]"
            >
              <option value="todas">{t("all")}</option>
              <option value="activa">{t("statusActive")}</option>
              <option value="desbloqueada">{t("statusUnlocked")}</option>
              <option value="reactivada">{t("statusReactivated")}</option>
            </select>
          </div>

          <div>
            <label htmlFor="admin-pausas-plan" className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-[var(--txt3)]">
              {t("filterPlan")}
            </label>
            <select
              id="admin-pausas-plan"
              value={planFiltro}
              onChange={(evento) => cambiarFiltro(() => setPlanFiltro(evento.target.value))}
              className="h-11 w-full rounded-xl border border-[var(--th)] bg-[var(--card2)] px-3 text-sm font-semibold text-[var(--txt)] outline-none focus:border-[var(--azul)]"
            >
              <option value="todos">{t("all")}</option>
              <option value="anual">{t("planAnnual")}</option>
              <option value="semestral">{t("planSemestral")}</option>
            </select>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-3">
          <span className="text-xs font-bold uppercase tracking-wide text-[var(--txt3)]">{t("sortLabel")}</span>
          {(["inicio", "fin", "dias"] as const).map((campo) => (
            <button
              key={campo}
              type="button"
              onClick={() => ordenarPor(campo)}
              className={`inline-flex items-center gap-1 rounded-full border px-3 py-1.5 text-xs font-bold transition-colors ${
                orden === campo
                  ? "border-[var(--azul)]/40 bg-[var(--sel)] text-[var(--azul)]"
                  : "border-[var(--th)] bg-[var(--card2)] text-[var(--txt2)] hover:text-[var(--txt)]"
              }`}
              aria-pressed={orden === campo}
            >
              {campo === "inicio" ? t("sortStart") : campo === "fin" ? t("sortEnd") : t("sortDays")}
              {orden === campo ? (direccion === "asc" ? " ↑" : " ↓") : ""}
            </button>
          ))}
          {(busqueda || estadoFiltro !== "todas" || planFiltro !== "todos") ? (
            <button
              type="button"
              onClick={() =>
                cambiarFiltro(() => {
                  setBusqueda("");
                  setEstadoFiltro("todas");
                  setPlanFiltro("todos");
                })
              }
              className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs font-bold text-[var(--txt3)] hover:text-[var(--txt)]"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
              {t("clearFilters")}
            </button>
          ) : null}
          <button
            type="button"
            onClick={() => {
              setCargando(true);
              setRecarga((valor) => valor + 1);
            }}
            className="ml-auto inline-flex h-9 w-9 items-center justify-center rounded-full border border-[var(--th)] bg-[var(--card2)] text-[var(--txt2)] transition-colors hover:text-[var(--azul)]"
            aria-label={t("retry")}
            title={t("retry")}
          >
            <RefreshCw className={`h-4 w-4 ${cargando ? "animate-spin" : ""}`} aria-hidden="true" />
          </button>
        </div>
      </div>

      {error ? (
        <div role="alert" className="rounded-2xl border border-[var(--err-b)] bg-[var(--err)] p-4 text-sm font-semibold text-[var(--err-t)]">
          {error}
        </div>
      ) : null}

      <div className="overflow-hidden rounded-3xl border border-[var(--th)] bg-[var(--card)]/80 shadow-[var(--sombra)] backdrop-blur-xl">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1250px] text-left text-sm">
            <thead className="border-b border-[var(--th)] bg-[var(--card2)]/70 text-xs uppercase tracking-wide text-[var(--txt3)]">
              <tr>
                <th className="px-4 py-3 font-bold">{t("columnUser")}</th>
                <th className="px-4 py-3 font-bold">{t("columnPlan")}</th>
                <th className="px-4 py-3 font-bold">{t("columnPauses")}</th>
                <th className="px-4 py-3 font-bold">{t("columnStatus")}</th>
                <th className="px-4 py-3 font-bold">{t("columnRequested")}</th>
                <th className="px-4 py-3 font-bold">{t("columnReal")}</th>
                <th className="px-4 py-3 font-bold">{t("columnStart")}</th>
                <th className="px-4 py-3 font-bold">{t("columnEnd")}</th>
                <th className="px-4 py-3 font-bold">{t("columnExpiry")}</th>
                <th className="px-4 py-3 font-bold">{t("columnUnlockedAt")}</th>
                <th className="px-4 py-3 font-bold">{t("actions")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--th)]">
              {cargando && items.length === 0 ? (
                <tr>
                  <td colSpan={columnas} className="px-4 py-10 text-center text-sm text-[var(--txt3)]">
                    {t("loading")}
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={columnas} className="px-4 py-10 text-center text-sm text-[var(--txt3)]">
                    {t("empty")}
                  </td>
                </tr>
              ) : (
                items.map((item) => (
                  <Fragment key={item.clave}>
                    <tr className="align-top">
                      <td className="px-4 py-3">
                        <p className="font-bold text-[var(--txt)]">{item.nombre}</p>
                        <p className="mt-0.5 text-xs text-[var(--txt3)]">{item.telefono}</p>
                        {item.correo ? <p className="text-xs text-[var(--txt3)]">{item.correo}</p> : null}
                      </td>
                      <td className="px-4 py-3 font-semibold text-[var(--txt2)]">
                        {item.plan === "anual"
                          ? t("planAnnual")
                          : item.plan === "semestral"
                            ? t("planSemestral")
                            : item.plan || "—"}
                      </td>
                      <td className="px-4 py-3 font-bold text-[var(--txt)]">
                        {item.pausasUsadas}/{item.pausasTotales}
                      </td>
                      <td className="px-4 py-3">
                        <span className={`inline-flex rounded-full border px-2.5 py-1 text-xs font-bold ${claseEstado(item)}`}>
                          {etiquetaEstado(item)}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-[var(--txt2)]">{t("days", { days: item.diasSolicitados })}</td>
                      <td className="px-4 py-3 text-[var(--txt2)]">{t("days", { days: item.diasReales })}</td>
                      <td className="whitespace-nowrap px-4 py-3 text-[var(--txt2)]">{formatoFecha(item.inicio)}</td>
                      <td className="whitespace-nowrap px-4 py-3 text-[var(--txt2)]">{formatoFecha(item.fin)}</td>
                      <td className="whitespace-nowrap px-4 py-3 text-[var(--txt2)]">{formatoFecha(item.fechaCaducidad)}</td>
                      <td className="whitespace-nowrap px-4 py-3 text-[var(--txt2)]">{formatoFecha(item.fechaDesbloqueo)}</td>
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          onClick={() => setExpandido((actual) => (actual === item.clave ? null : item.clave))}
                          aria-expanded={expandido === item.clave}
                          className="inline-flex items-center gap-1 rounded-lg border border-[var(--th)] bg-[var(--card2)] px-2.5 py-1.5 text-xs font-bold text-[var(--txt2)] transition-colors hover:text-[var(--azul)]"
                        >
                          <ChevronDown className={`h-3.5 w-3.5 transition-transform ${expandido === item.clave ? "rotate-180" : ""}`} aria-hidden="true" />
                          {expandido === item.clave ? t("hideHistory") : t("historyButton")}
                        </button>
                      </td>
                    </tr>
                    {expandido === item.clave ? (
                      <tr>
                        <td colSpan={columnas} className="bg-[var(--card2)]/40 px-4 py-4">
                          <h3 className="text-sm font-bold text-[var(--txt)]">
                            {t("historyTitle", { name: item.nombre })}
                          </h3>
                          <ul className="mt-3 grid gap-2">
                            {item.historial.map((fila) => (
                              <li key={fila.id} className="flex flex-wrap items-center justify-between gap-x-5 gap-y-1 rounded-xl border border-[var(--th)] bg-[var(--card)]/80 px-3.5 py-2.5 text-xs text-[var(--txt2)]">
                                <span className="font-bold text-[var(--txt)]">{formatoFecha(fila.inicio)} → {formatoFecha(fila.fin)}</span>
                                <span>{etiquetaTipo(fila.tipo)}</span>
                                <span>{t("days", { days: fila.diasSolicitados })} / {t("days", { days: fila.diasReales })}</span>
                                <span>
                                  {fila.desbloqueada
                                    ? t("statusUnlocked")
                                    : fila.estado === "programada"
                                      ? t("statusScheduled")
                                      : fila.estado === "activa"
                                        ? t("statusActive")
                                        : t("statusReactivated")}
                                </span>
                                {fila.fechaDesbloqueo ? <span>{formatoFecha(fila.fechaDesbloqueo)}</span> : null}
                              </li>
                            ))}
                          </ul>
                        </td>
                      </tr>
                    ) : null}
                  </Fragment>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-[var(--txt2)]">
        <p>{t("pageInfo", { page: pagina, total: paginas })}</p>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => irAPagina(pagina - 1)}
            disabled={pagina <= 1 || cargando}
            aria-label={t("previous")}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[var(--th)] bg-[var(--card)] px-3 text-xs font-bold text-[var(--txt2)] disabled:cursor-not-allowed disabled:opacity-40"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            {t("previous")}
          </button>
          <button
            type="button"
            onClick={() => irAPagina(pagina + 1)}
            disabled={pagina >= paginas || cargando}
            aria-label={t("next")}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[var(--th)] bg-[var(--card)] px-3 text-xs font-bold text-[var(--txt2)] disabled:cursor-not-allowed disabled:opacity-40"
          >
            {t("next")}
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </section>
  );
}
