"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Archive, CalendarClock, CheckCircle2, Plus, RefreshCw, Trash2 } from "lucide-react";

type Estado = "pendiente" | "publicada" | "archivada";

type Convocatoria = {
  id: number;
  titulo: string;
  slug: string;
  fechaPublicacion: string;
  cuerpo: string;
  fuente: string;
  categoria: string;
  comunidad: string;
  organismo: string;
  plazas: string;
  plazo: string;
  enlace: string;
  origen: string;
  externaId: string;
  duracionDias: number;
  estado: Estado;
  fechaCaducidad: string;
};

const DURACIONES = [7, 15, 30, 90];

const formatoFecha = new Intl.DateTimeFormat("es-ES", {
  dateStyle: "medium",
  timeStyle: "short",
});

function formatearFecha(valor: string): string {
  const fecha = new Date(valor);
  return Number.isNaN(fecha.getTime()) ? "—" : formatoFecha.format(fecha);
}

function etiquetaEstado(estado: Estado): string {
  if (estado === "publicada") return "Publicada";
  if (estado === "pendiente") return "Pendiente";
  return "Archivada";
}

function claseEstado(estado: Estado): string {
  if (estado === "publicada") {
    return "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-200";
  }
  if (estado === "pendiente") {
    return "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200";
  }
  return "bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300";
}

export default function AdminConvocatorias() {
  const router = useRouter();
  const [convocatorias, setConvocatorias] = useState<Convocatoria[]>([]);
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [csrf, setCsrf] = useState("");
  const [error, setError] = useState("");
  const [titulo, setTitulo] = useState("");
  const [cuerpo, setCuerpo] = useState("");
  const [fuente, setFuente] = useState("");
  const [categoria, setCategoria] = useState("");
  const [duracion, setDuracion] = useState(30);
  const [estadoInicial, setEstadoInicial] = useState<Estado>("publicada");

  const cargar = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/convocatorias", {
        cache: "no-store",
        credentials: "include",
      });

      if (res.status === 403 || res.status === 401) {
        router.push("/dashboard");
        return;
      }

      if (!res.ok) throw new Error("No se pudieron cargar las convocatorias.");

      const datos = (await res.json()) as { convocatorias?: Convocatoria[] };
      setConvocatorias(Array.isArray(datos.convocatorias) ? datos.convocatorias : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error al cargar.");
    } finally {
      setCargando(false);
    }
  }, [router]);

  useEffect(() => {
    const id = window.setTimeout(() => void cargar(), 0);
    return () => window.clearTimeout(id);
  }, [cargar]);

  useEffect(() => {
    let cancelado = false;

    void fetch("/api/auth/csrf", { credentials: "include" })
      .then((res) => (res.ok ? res.json() : null))
      .then((datos: { csrfToken?: unknown } | null) => {
        if (!cancelado && typeof datos?.csrfToken === "string") {
          setCsrf(datos.csrfToken);
        }
      })
      .catch(() => {});

    return () => {
      cancelado = true;
    };
  }, []);

  const recargar = useCallback(async () => {
    setCargando(true);
    setError("");
    await cargar();
  }, [cargar]);

  const activas = useMemo(
    () => convocatorias.filter((item) => item.estado === "publicada").length,
    [convocatorias],
  );

  async function crear(evento: React.FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    setError("");
    setGuardando(true);

    try {
      const res = await fetch("/api/admin/convocatorias", {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
          ...(csrf ? { "X-CSRF-Token": csrf } : {}),
        },
        body: JSON.stringify({
          titulo,
          cuerpo,
          fuente,
          categoria,
          duracionDias: duracion,
          estado: estadoInicial,
        }),
      });

      const datos = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(datos.error || "No se pudo crear la noticia.");

      setTitulo("");
      setCuerpo("");
      setFuente("");
      setCategoria("");
      setDuracion(30);
      setEstadoInicial("publicada");
      await recargar();
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo crear la noticia.");
    } finally {
      setGuardando(false);
    }
  }

  async function publicar(id: number) {
    setError("");
    try {
      const res = await fetch(`/api/admin/convocatorias/${id}`, {
        method: "PATCH",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
          ...(csrf ? { "X-CSRF-Token": csrf } : {}),
        },
        body: JSON.stringify({ estado: "publicada" }),
      });

      if (!res.ok) {
        const datos = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(datos.error || "No se pudo publicar.");
      }

      await recargar();
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo publicar.");
    }
  }

  async function archivar(id: number) {
    setError("");
    try {
      const res = await fetch(`/api/admin/convocatorias/${id}`, {
        method: "PATCH",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
          ...(csrf ? { "X-CSRF-Token": csrf } : {}),
        },
        body: JSON.stringify({ estado: "archivada" }),
      });

      if (!res.ok) {
        const datos = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(datos.error || "No se pudo archivar.");
      }

      await recargar();
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo archivar.");
    }
  }

  async function eliminar(id: number) {
    if (!window.confirm("¿Eliminar esta convocatoria definitivamente?")) return;
    setError("");

    try {
      const res = await fetch(`/api/admin/convocatorias/${id}`, {
        method: "DELETE",
        credentials: "include",
        headers: csrf ? { "X-CSRF-Token": csrf } : undefined,
      });

      if (!res.ok) {
        const datos = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(datos.error || "No se pudo eliminar.");
      }

      await recargar();
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo eliminar.");
    }
  }

  return (
    <main className="min-h-app bg-transparent px-4 py-8 sm:px-6">
      <div className="mx-auto max-w-6xl">
        <header className="mb-6">
          <p className="text-sm font-bold text-[var(--txt2)]">Panel Admin</p>
          <h1 className="mt-1 text-3xl font-bold text-[var(--txt)] sm:text-4xl">
            Convocatorias y Noticias
          </h1>
          <p className="mt-1 text-sm text-[var(--txt2)]">
            Publica noticias con caducidad automática. {activas} activas de{" "}
            {convocatorias.length}.
          </p>
        </header>

        {error ? (
          <p className="mb-4 rounded-xl border border-red-300 bg-red-50 p-3 text-sm font-semibold text-red-700">
            {error}
          </p>
        ) : null}

        <section className="mb-6 rounded-3xl border border-[var(--th)] bg-[var(--card)] p-5 shadow-[var(--sombra)] sm:p-6">
          <h2 className="flex items-center gap-2 text-lg font-bold text-[var(--txt)]">
            <Plus className="h-5 w-5 text-[var(--azul)]" aria-hidden="true" />
            Nueva convocatoria
          </h2>

          <form onSubmit={crear} className="mt-4 grid gap-4">
            <label className="grid gap-1.5 text-sm font-semibold text-[var(--txt)]">
              Título
              <input
                required
                value={titulo}
                onChange={(evento) => setTitulo(evento.target.value)}
                maxLength={180}
                className="rounded-xl border border-[var(--th)] bg-[var(--card2)] px-3 py-2.5 text-sm font-normal outline-none focus:border-[var(--azul)]"
                placeholder="Título de la convocatoria"
              />
            </label>

            <label className="grid gap-1.5 text-sm font-semibold text-[var(--txt)]">
              Cuerpo
              <textarea
                required
                value={cuerpo}
                onChange={(evento) => setCuerpo(evento.target.value)}
                rows={5}
                className="rounded-xl border border-[var(--th)] bg-[var(--card2)] px-3 py-2.5 text-sm font-normal outline-none focus:border-[var(--azul)]"
                placeholder="Contenido de la noticia"
              />
            </label>

            <div className="grid gap-4 sm:grid-cols-2">
              <label className="grid gap-1.5 text-sm font-semibold text-[var(--txt)]">
                Fuente
                <input
                  value={fuente}
                  onChange={(evento) => setFuente(evento.target.value)}
                  maxLength={200}
                  className="rounded-xl border border-[var(--th)] bg-[var(--card2)] px-3 py-2.5 text-sm font-normal outline-none focus:border-[var(--azul)]"
                  placeholder="BOE, universidad, medio..."
                />
              </label>

              <label className="grid gap-1.5 text-sm font-semibold text-[var(--txt)]">
                Categoría
                <input
                  value={categoria}
                  onChange={(evento) => setCategoria(evento.target.value)}
                  maxLength={100}
                  className="rounded-xl border border-[var(--th)] bg-[var(--card2)] px-3 py-2.5 text-sm font-normal outline-none focus:border-[var(--azul)]"
                  placeholder="Oposiciones, becas, empleo..."
                />
              </label>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="grid gap-1.5 text-sm font-semibold text-[var(--txt)]">
                Duración (días)
                <div className="flex flex-wrap gap-2">
                  {DURACIONES.map((dias) => (
                    <button
                      key={dias}
                      type="button"
                      onClick={() => setDuracion(dias)}
                      className={`rounded-lg border px-3 py-2 text-xs font-bold ${
                        duracion === dias
                          ? "border-[var(--azul)] bg-[var(--sel)] text-[var(--azul)]"
                          : "border-[var(--th)] bg-[var(--card2)] text-[var(--txt2)]"
                      }`}
                    >
                      {dias} días
                    </button>
                  ))}
                  <input
                    type="number"
                    min={1}
                    max={3650}
                    value={duracion}
                    onChange={(evento) =>
                      setDuracion(Math.max(1, Number(evento.target.value) || 1))
                    }
                    aria-label="Duración personalizada en días"
                    className="w-24 rounded-lg border border-[var(--th)] bg-[var(--card2)] px-3 py-2 text-xs font-normal text-[var(--txt)] outline-none focus:border-[var(--azul)]"
                  />
                </div>
                <p className="text-xs font-normal text-[var(--txt3)]">
                  Se ocultará y archivará automáticamente al vencer.
                </p>
              </div>

              <label className="grid gap-1.5 text-sm font-semibold text-[var(--txt)]">
                Estado inicial
                <select
                  value={estadoInicial}
                  onChange={(evento) =>
                    setEstadoInicial(evento.target.value as Estado)
                  }
                  className="rounded-xl border border-[var(--th)] bg-[var(--card2)] px-3 py-2.5 text-sm font-normal outline-none focus:border-[var(--azul)]"
                >
                  <option value="publicada">Publicada</option>
                  <option value="pendiente">Pendiente</option>
                </select>
              </label>
            </div>

            <button
              type="submit"
              disabled={guardando}
              className="inline-flex w-fit items-center gap-2 rounded-xl bg-[var(--azul)] px-5 py-2.5 text-sm font-bold text-white disabled:cursor-wait disabled:opacity-70"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              {guardando ? "Creando…" : "Crear convocatoria"}
            </button>
          </form>
        </section>

        <section className="rounded-3xl border border-[var(--th)] bg-[var(--card)] shadow-[var(--sombra)]">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--th)] p-5">
            <h2 className="text-lg font-bold text-[var(--txt)]">
              Noticias publicadas
            </h2>
            <button
              type="button"
              onClick={() => void recargar()}
              disabled={cargando}
              className="inline-flex items-center gap-2 rounded-xl border border-[var(--th)] px-3 py-2 text-xs font-bold text-[var(--txt2)] disabled:opacity-60"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${cargando ? "animate-spin" : ""}`}
                aria-hidden="true"
              />
              Actualizar
            </button>
          </div>

          {convocatorias.length === 0 && !cargando ? (
            <p className="p-6 text-sm text-[var(--txt2)]">
              Todavía no hay convocatorias. Crea la primera con el formulario.
            </p>
          ) : null}

          <div className="divide-y divide-[var(--th)]">
            {convocatorias.map((item) => (
              <article key={item.id} className="grid gap-3 p-4 sm:p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${claseEstado(item.estado)}`}
                      >
                        {etiquetaEstado(item.estado)}
                      </span>
                      {item.categoria ? (
                        <span className="text-xs font-semibold text-[var(--txt3)]">
                          {item.categoria}
                        </span>
                      ) : null}
                    </div>
                    <h3 className="mt-1 text-base font-bold text-[var(--txt)]">
                      {item.titulo}
                    </h3>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {item.estado !== "publicada" ? (
                      <button
                        type="button"
                        onClick={() => void publicar(item.id)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 px-2.5 py-1.5 text-xs font-bold text-emerald-800"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                        Publicar
                      </button>
                    ) : null}
                    {item.estado !== "archivada" ? (
                      <button
                        type="button"
                        onClick={() => void archivar(item.id)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--th)] px-2.5 py-1.5 text-xs font-bold text-[var(--txt2)]"
                      >
                        <Archive className="h-3.5 w-3.5" aria-hidden="true" />
                        Archivar
                      </button>
                    ) : null}
                    <button
                      type="button"
                      onClick={() => void eliminar(item.id)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-red-300 px-2.5 py-1.5 text-xs font-bold text-red-700"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Eliminar
                    </button>
                  </div>
                </div>

                <p className="line-clamp-2 text-sm leading-relaxed text-[var(--txt2)]">
                  {item.cuerpo}
                </p>

                <dl className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-[var(--txt3)]">
                  {item.organismo ? (
                    <div>
                      <dt className="sr-only">Organismo</dt>
                      <dd className="font-semibold text-[var(--txt2)]">
                        {item.organismo}
                      </dd>
                    </div>
                  ) : null}
                  {item.comunidad ? (
                    <div>
                      <dt className="sr-only">Comunidad</dt>
                      <dd>{item.comunidad}</dd>
                    </div>
                  ) : null}
                  {item.plazas ? (
                    <div>
                      <dt className="sr-only">Plazas</dt>
                      <dd>{item.plazas} plazas</dd>
                    </div>
                  ) : null}
                  {item.plazo ? (
                    <div>
                      <dt className="sr-only">Plazo</dt>
                      <dd>Plazo: {item.plazo}</dd>
                    </div>
                  ) : null}
                  <div className="inline-flex items-center gap-1">
                    <CalendarClock className="h-3.5 w-3.5" aria-hidden="true" />
                    <dt className="sr-only">Publicación</dt>
                    <dd>{formatearFecha(item.fechaPublicacion)}</dd>
                  </div>
                  <div>
                    <dt className="sr-only">Duración</dt>
                    <dd>{item.duracionDias} días</dd>
                  </div>
                  <div>
                    <dt className="sr-only">Caduca</dt>
                    <dd className="font-semibold text-[var(--txt2)]">
                      Caduca: {formatearFecha(item.fechaCaducidad)}
                    </dd>
                  </div>
                  {item.enlace ? (
                    <div>
                      <dt className="sr-only">Fuente</dt>
                      <dd>
                        <a
                          href={item.enlace}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-semibold text-[var(--azul)] underline underline-offset-2"
                        >
                          Fuente oficial
                        </a>
                      </dd>
                    </div>
                  ) : null}
                </dl>
              </article>
            ))}
          </div>
        </section>
      </div>
    </main>
  );
}
