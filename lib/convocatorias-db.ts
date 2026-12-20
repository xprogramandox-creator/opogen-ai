import { mkdirSync } from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { RUTA_DATOS } from "@/lib/rutas";

const DIRECTORIO = path.join(
  /* turbopackIgnore: true */
  RUTA_DATOS,
  ".admin",
);
const ARCHIVO = path.join(
  /* turbopackIgnore: true */
  DIRECTORIO,
  "convocatorias.sqlite",
);

export const ESTADOS_CONVOCATORIA = [
  "pendiente",
  "publicada",
  "archivada",
] as const;

export type EstadoConvocatoria = (typeof ESTADOS_CONVOCATORIA)[number];

export type PlazaPorTurno = {
  turno: string;
  plazas: number;
};

export type Convocatoria = {
  id: number;
  titulo: string;
  slug: string;
  fechaPublicacion: string;
  cuerpo: string;
  fuente: string;
  categoria: string;
  categoriaPuesto: string;
  especialidad: string;
  comunidad: string;
  organismo: string;
  plazas: string;
  plazasPorTurno: PlazaPorTurno[];
  plazo: string;
  enlace: string;
  origen: string;
  externaId: string;
  duracionDias: number;
  estado: EstadoConvocatoria;
  fechaCaducidad: string;
};

type FilaConvocatoria = {
  id: number;
  titulo: string;
  slug: string;
  fecha_publicacion: string;
  cuerpo: string;
  fuente: string;
  categoria: string;
  categoria_puesto: string | null;
  especialidad: string | null;
  comunidad: string | null;
  organismo: string | null;
  plazas: string | null;
  plazas_por_turno: string | null;
  plazo: string | null;
  enlace: string | null;
  origen: string | null;
  externa_id: string | null;
  duracion_dias: number;
  estado: string;
  fecha_caducidad: string;
};

type EntradaConvocatoria = {
  titulo: string;
  cuerpo: string;
  fuente: string;
  categoria: string;
  categoriaPuesto?: string;
  especialidad?: string;
  comunidad?: string;
  organismo?: string;
  plazas?: string;
  plazasPorTurno?: PlazaPorTurno[];
  plazo?: string;
  enlace?: string;
  origen?: string;
  externaId?: string;
  duracionDias: number;
  estado?: EstadoConvocatoria;
  /** Solo para importaciones o pruebas; la API pública usa la fecha actual. */
  fechaPublicacion?: string;
};

const globalDb = globalThis as typeof globalThis & {
  __opogenConvocatoriasDb?: DatabaseSync;
};

function abrirDb(): DatabaseSync {
  if (!globalDb.__opogenConvocatoriasDb) {
    mkdirSync(DIRECTORIO, { recursive: true });
    const db = new DatabaseSync(ARCHIVO);
    db.exec("PRAGMA journal_mode = WAL;");
    db.exec(`
      CREATE TABLE IF NOT EXISTS convocatorias (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        titulo TEXT NOT NULL,
        slug TEXT NOT NULL UNIQUE,
        fecha_publicacion TEXT NOT NULL,
        cuerpo TEXT NOT NULL,
        fuente TEXT NOT NULL DEFAULT '',
        categoria TEXT NOT NULL DEFAULT '',
        categoria_puesto TEXT NOT NULL DEFAULT '',
        especialidad TEXT NOT NULL DEFAULT '',
        comunidad TEXT NOT NULL DEFAULT '',
        organismo TEXT NOT NULL DEFAULT '',
        plazas TEXT NOT NULL DEFAULT '',
        plazas_por_turno TEXT NOT NULL DEFAULT '[]',
        plazo TEXT NOT NULL DEFAULT '',
        enlace TEXT NOT NULL DEFAULT '',
        origen TEXT NOT NULL DEFAULT '',
        externa_id TEXT,
        duracion_dias INTEGER NOT NULL CHECK (duracion_dias > 0),
        estado TEXT NOT NULL DEFAULT 'publicada'
          CHECK (estado IN ('pendiente', 'publicada', 'archivada')),
        fecha_caducidad TEXT NOT NULL,
        creada_en TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_convocatorias_publicas
        ON convocatorias (estado, fecha_caducidad DESC);
    `);

    // Migración para bases creadas antes de añadir los campos de ingesta.
    const columnas = new Set(
      (db.prepare("PRAGMA table_info(convocatorias)").all() as { name: string }[])
        .map((columna) => columna.name),
    );
    const nuevas: Array<[string, string]> = [
      ["categoria_puesto", "TEXT NOT NULL DEFAULT ''"],
      ["especialidad", "TEXT NOT NULL DEFAULT ''"],
      ["comunidad", "TEXT NOT NULL DEFAULT ''"],
      ["organismo", "TEXT NOT NULL DEFAULT ''"],
      ["plazas", "TEXT NOT NULL DEFAULT ''"],
      ["plazas_por_turno", "TEXT NOT NULL DEFAULT '[]'"],
      ["plazo", "TEXT NOT NULL DEFAULT ''"],
      ["enlace", "TEXT NOT NULL DEFAULT ''"],
      ["origen", "TEXT NOT NULL DEFAULT ''"],
      ["externa_id", "TEXT"],
    ];
    for (const [nombre, tipo] of nuevas) {
      if (!columnas.has(nombre)) {
        db.exec(`ALTER TABLE convocatorias ADD COLUMN ${nombre} ${tipo}`);
      }
    }
    db.exec(`
      CREATE UNIQUE INDEX IF NOT EXISTS idx_convocatorias_externa
        ON convocatorias (origen, externa_id)
        WHERE externa_id IS NOT NULL;
    `);

    globalDb.__opogenConvocatoriasDb = db;
  }

  return globalDb.__opogenConvocatoriasDb;
}

function normalizarPlazasPorTurno(valor: unknown): PlazaPorTurno[] {
  let datos: unknown = valor;

  if (typeof valor === "string") {
    try {
      datos = JSON.parse(valor);
    } catch {
      datos = [];
    }
  }

  if (!Array.isArray(datos)) return [];

  return datos
    .map((item) => {
      if (!item || typeof item !== "object") return null;

      const turno =
        typeof (item as { turno?: unknown }).turno === "string"
          ? (item as { turno: string }).turno.trim()
          : "";
      const plazas = Number((item as { plazas?: unknown }).plazas);

      if (!turno || !Number.isFinite(plazas) || plazas < 0) return null;

      return { turno, plazas: Math.trunc(plazas) } satisfies PlazaPorTurno;
    })
    .filter((item): item is PlazaPorTurno => item !== null);
}

function mapear(fila: FilaConvocatoria): Convocatoria {
  return {
    id: fila.id,
    titulo: fila.titulo,
    slug: fila.slug,
    fechaPublicacion: fila.fecha_publicacion,
    cuerpo: fila.cuerpo,
    fuente: fila.fuente,
    categoria: fila.categoria,
    categoriaPuesto: fila.categoria_puesto ?? "",
    especialidad: fila.especialidad ?? "",
    comunidad: fila.comunidad ?? "",
    organismo: fila.organismo ?? "",
    plazas: fila.plazas ?? "",
    plazasPorTurno: normalizarPlazasPorTurno(fila.plazas_por_turno),
    plazo: fila.plazo ?? "",
    enlace: fila.enlace ?? "",
    origen: fila.origen ?? "",
    externaId: fila.externa_id ?? "",
    duracionDias: fila.duracion_dias,
    estado: fila.estado as EstadoConvocatoria,
    fechaCaducidad: fila.fecha_caducidad,
  };
}

function normalizarTexto(valor: unknown, campo: string): string {
  if (typeof valor !== "string" || !valor.trim()) {
    throw new Error(`El campo ${campo} es obligatorio.`);
  }
  return valor.trim();
}

function crearSlug(titulo: string): string {
  return titulo
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 90) || "noticia";
}

function slugUnico(db: DatabaseSync, base: string): string {
  let slug = base;
  let sufijo = 2;

  while (
    db.prepare("SELECT 1 FROM convocatorias WHERE slug = ?").get(slug)
  ) {
    slug = `${base.slice(0, 82)}-${sufijo}`;
    sufijo += 1;
  }

  return slug;
}

export function eliminarCaducadas(): number {
  const db = abrirDb();
  const resultado = db
    .prepare("DELETE FROM convocatorias WHERE fecha_caducidad <= ?")
    .run(new Date().toISOString());

  return Number(resultado.changes);
}

export function publicarPendientes(): number {
  const db = abrirDb();
  const resultado = db
    .prepare(
      `UPDATE convocatorias
       SET estado = 'publicada'
       WHERE estado = 'pendiente' AND fecha_caducidad > ?`,
    )
    .run(new Date().toISOString());

  return Number(resultado.changes);
}

/**
 * Limpieza única de la base anterior. La marca evita que un cron posterior
 * vuelva a borrar las noticias recién importadas.
 */
export function limpiarTodasConvocatoriasUnaVez(): number {
  const db = abrirDb();
  db.exec(`
    CREATE TABLE IF NOT EXISTS convocatorias_meta (
      clave TEXT PRIMARY KEY,
      valor TEXT NOT NULL
    );
  `);
  const marca = "reset_inicial_2026_12";
  const yaHecho = db
    .prepare("SELECT 1 FROM convocatorias_meta WHERE clave = ?")
    .get(marca);

  if (yaHecho) return 0;

  const resultado = db.prepare("DELETE FROM convocatorias").run();
  db.prepare("INSERT INTO convocatorias_meta (clave, valor) VALUES (?, ?)")
    .run(marca, new Date().toISOString());

  return Number(resultado.changes);
}

/** Limpia filas creadas a mano o sin origen; solo el cron inserta noticias. */
export function limpiarConvocatoriasManuales(): number {
  const db = abrirDb();
  const resultado = db
    .prepare(
      "DELETE FROM convocatorias WHERE TRIM(origen) = '' OR origen = 'manual'",
    )
    .run();

  return Number(resultado.changes);
}

export function listarConvocatoriasAdmin(): Convocatoria[] {
  const db = abrirDb();
  eliminarCaducadas();

  return db
    .prepare("SELECT * FROM convocatorias ORDER BY fecha_publicacion DESC, id DESC")
    .all()
    .map((fila) => mapear(fila as FilaConvocatoria));
}

export type OpcionesListaConvocatorias = {
  limite?: number;
  desplazamiento?: number;
  comunidad?: string;
  nacional?: boolean;
  busqueda?: string;
  resumen?: boolean;
};

const CAMPOS_RESUMEN = `
  id, titulo, slug, fecha_publicacion,
  substr(cuerpo, 1, 320) AS cuerpo,
  fuente, categoria, categoria_puesto, especialidad, comunidad, organismo,
  plazas, plazas_por_turno, plazo, enlace, origen, externa_id,
  duracion_dias, estado, fecha_caducidad
`;

function filtroPublico(opciones: OpcionesListaConvocatorias): {
  where: string;
  parametros: Array<string | number>;
} {
  const condiciones = [
    "estado = 'publicada'",
    "fecha_caducidad > ?",
  ];
  const parametros: Array<string | number> = [
    new Date().toISOString(),
  ];

  if (opciones.nacional) {
    condiciones.push(
      "(comunidad = 'Estatal' OR categoria IN ('Estatal', 'Defensa', 'Correos', 'Seguridad', 'Justicia'))",
    );
  } else if (opciones.comunidad?.trim()) {
    const comunidad = opciones.comunidad.trim();
    condiciones.push(
      "(comunidad = ? OR (TRIM(comunidad) = '' AND (organismo LIKE ? OR titulo LIKE ?)))",
    );
    parametros.push(comunidad, `%${comunidad}%`, `%${comunidad}%`);
  }

  const busqueda = opciones.busqueda?.trim();

  if (busqueda) {
    const patron = `%${busqueda}%`;
    condiciones.push(
      "(titulo LIKE ? OR cuerpo LIKE ? OR organismo LIKE ? OR categoria LIKE ? OR categoria_puesto LIKE ? OR especialidad LIKE ? OR comunidad LIKE ?)",
    );
    parametros.push(patron, patron, patron, patron, patron, patron, patron);
  }

  return {
    where: condiciones.join(" AND "),
    parametros,
  };
}

export function listarConvocatoriasPublicas(
  opciones: OpcionesListaConvocatorias = {},
): Convocatoria[] {
  const db = abrirDb();
  const { where, parametros } = filtroPublico(opciones);
  const campos = opciones.resumen ? CAMPOS_RESUMEN : "*";
  const limite =
    typeof opciones.limite === "number" && opciones.limite > 0
      ? Math.floor(opciones.limite)
      : null;
  const desplazamiento =
    typeof opciones.desplazamiento === "number" &&
    opciones.desplazamiento > 0
      ? Math.floor(opciones.desplazamiento)
      : 0;
  const paginacion = limite ? " LIMIT ? OFFSET ?" : "";
  const parametrosConsulta = limite
    ? [...parametros, limite, desplazamiento]
    : parametros;

  return db
    .prepare(
      `SELECT ${campos} FROM convocatorias
       WHERE ${where}
       ORDER BY fecha_publicacion DESC, id DESC${paginacion}`,
    )
    .all(...parametrosConsulta)
    .map((fila) => mapear(fila as FilaConvocatoria));
}

export function contarConvocatoriasPublicas(
  opciones: Pick<
    OpcionesListaConvocatorias,
    "comunidad" | "nacional" | "busqueda"
  > = {},
): number {
  const db = abrirDb();
  const { where, parametros } = filtroPublico(opciones);
  const fila = db
    .prepare(`SELECT COUNT(*) AS total FROM convocatorias WHERE ${where}`)
    .get(...parametros) as { total?: number } | undefined;

  return Number(fila?.total || 0);
}

export function obtenerConvocatoriaPublica(
  slug: string,
): Convocatoria | null {
  const db = abrirDb();

  const fila = db
    .prepare(
      `SELECT * FROM convocatorias
       WHERE slug = ? AND estado = 'publicada' AND fecha_caducidad > ?`,
    )
    .get(slug, new Date().toISOString());

  return fila ? mapear(fila as FilaConvocatoria) : null;
}

export function crearConvocatoria(
  entrada: EntradaConvocatoria,
): Convocatoria {
  const db = abrirDb();
  const titulo = normalizarTexto(entrada.titulo, "título");
  const cuerpo = normalizarTexto(entrada.cuerpo, "cuerpo");
  const fuente =
    typeof entrada.fuente === "string" ? entrada.fuente.trim() : "";
  const categoria =
    typeof entrada.categoria === "string" ? entrada.categoria.trim() : "";
  const categoriaPuesto =
    typeof entrada.categoriaPuesto === "string"
      ? entrada.categoriaPuesto.trim()
      : "";
  const especialidad =
    typeof entrada.especialidad === "string"
      ? entrada.especialidad.trim()
      : "";
  const comunidad =
    typeof entrada.comunidad === "string" ? entrada.comunidad.trim() : "";
  const organismo =
    typeof entrada.organismo === "string" ? entrada.organismo.trim() : "";
  const plazasPorTurno = normalizarPlazasPorTurno(entrada.plazasPorTurno);
  const totalTurnos = plazasPorTurno.reduce(
    (total, turno) => total + turno.plazas,
    0,
  );
  const plazas =
    typeof entrada.plazas === "string" && entrada.plazas.trim()
      ? entrada.plazas.trim()
      : totalTurnos > 0
        ? String(totalTurnos)
        : "";
  const plazo = typeof entrada.plazo === "string" ? entrada.plazo.trim() : "";
  const enlace = typeof entrada.enlace === "string" ? entrada.enlace.trim() : "";
  const origen = typeof entrada.origen === "string" ? entrada.origen.trim() : "";
  const externaId =
    typeof entrada.externaId === "string" ? entrada.externaId.trim() : "";
  const duracionDias = Number(entrada.duracionDias);

  if (!Number.isInteger(duracionDias) || duracionDias < 1 || duracionDias > 3650) {
    throw new Error("La duración debe ser un número entero entre 1 y 3650 días.");
  }

  const fechaPublicacion = entrada.fechaPublicacion
    ? new Date(entrada.fechaPublicacion)
    : new Date();

  if (Number.isNaN(fechaPublicacion.getTime())) {
    throw new Error("La fecha de publicación no es válida.");
  }

  const fechaCaducidad = new Date(
    fechaPublicacion.getTime() + duracionDias * 24 * 60 * 60 * 1000,
  );
  const estado: EstadoConvocatoria =
    entrada.estado && ESTADOS_CONVOCATORIA.includes(entrada.estado)
      ? entrada.estado
      : "publicada";
  const slug = slugUnico(db, crearSlug(titulo));

  const resultado = db
    .prepare(
      `INSERT INTO convocatorias
       (titulo, slug, fecha_publicacion, cuerpo, fuente, categoria,
        categoria_puesto, especialidad, comunidad, organismo, plazas, plazas_por_turno, plazo, enlace, origen,
        externa_id, duracion_dias, estado, fecha_caducidad, creada_en)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      titulo,
      slug,
      fechaPublicacion.toISOString(),
      cuerpo,
      fuente,
      categoria,
      categoriaPuesto,
      especialidad,
      comunidad,
      organismo,
      plazas,
      JSON.stringify(plazasPorTurno),
      plazo,
      enlace,
      origen,
      externaId || null,
      duracionDias,
      estado,
      fechaCaducidad.toISOString(),
      new Date().toISOString(),
    );

  const fila = db
    .prepare("SELECT * FROM convocatorias WHERE id = ?")
    .get(Number(resultado.lastInsertRowid));

  return mapear(fila as FilaConvocatoria);
}

export function cambiarEstadoConvocatoria(
  id: number,
  estado: EstadoConvocatoria,
): boolean {
  if (!ESTADOS_CONVOCATORIA.includes(estado)) {
    throw new Error("Estado no válido.");
  }

  const db = abrirDb();
  const resultado = db
    .prepare("UPDATE convocatorias SET estado = ? WHERE id = ?")
    .run(estado, id);

  return Number(resultado.changes) > 0;
}

export function eliminarConvocatoria(id: number): boolean {
  const db = abrirDb();
  const resultado = db
    .prepare("DELETE FROM convocatorias WHERE id = ?")
    .run(id);

  return Number(resultado.changes) > 0;
}

/**
 * Guarda una convocatoria detectada por el cron y la publica automáticamente.
 * La clave (origen, externaId) evita duplicados entre ejecuciones diarias.
 */
export function actualizarPlazasYPlazoConvocatoria(
  id: number,
  plazas: string,
  plazasPorTurno: PlazaPorTurno[],
  plazo: string,
): boolean {
  const db = abrirDb();
  const resultado = db
    .prepare(
      `UPDATE convocatorias
       SET plazas = ?, plazas_por_turno = ?, plazo = ?
       WHERE id = ?`,
    )
    .run(
      plazas.trim(),
      JSON.stringify(normalizarPlazasPorTurno(plazasPorTurno)),
      plazo.trim(),
      id,
    );

  return Number(resultado.changes) > 0;
}

export function actualizarCategoriaPuestoConvocatoria(
  id: number,
  categoriaPuesto: string,
): boolean {
  const db = abrirDb();
  const resultado = db
    .prepare(
      `UPDATE convocatorias
       SET categoria_puesto = ?
       WHERE id = ?`,
    )
    .run(categoriaPuesto.trim(), id);

  return Number(resultado.changes) > 0;
}

export function actualizarEspecialidadConvocatoria(
  id: number,
  especialidad: string,
): boolean {
  const db = abrirDb();
  const resultado = db
    .prepare(
      `UPDATE convocatorias
       SET especialidad = ?
       WHERE id = ?`,
    )
    .run(especialidad.trim(), id);

  return Number(resultado.changes) > 0;
}

export function guardarBorradorConvocatoria(
  entrada: EntradaConvocatoria & { externaId: string },
): boolean {
  const db = abrirDb();
  const existente = db
    .prepare("SELECT id, estado FROM convocatorias WHERE origen = ? AND externa_id = ?")
    .get(entrada.origen ?? "", entrada.externaId) as
    | { id: number; estado: string }
    | undefined;

  if (existente) {
    // Se actualizan también los registros ya existentes: así el cron corrige
    // títulos/cuerpos antiguos (por ejemplo, títulos cortados por el PDF).
    db.prepare(
      `UPDATE convocatorias
       SET titulo = ?, cuerpo = ?, fuente = ?, categoria = ?, categoria_puesto = ?, especialidad = ?,
           comunidad = ?, organismo = ?, plazas = ?, plazas_por_turno = ?,
           plazo = ?, enlace = ?, estado = 'publicada'
       WHERE id = ?`,
    ).run(
      entrada.titulo.trim(),
      entrada.cuerpo.trim(),
      entrada.fuente?.trim() ?? "",
      entrada.categoria?.trim() ?? "",
      entrada.categoriaPuesto?.trim() ?? "",
      entrada.especialidad?.trim() ?? "",
      entrada.comunidad?.trim() ?? "",
      entrada.organismo?.trim() ?? "",
      entrada.plazas?.trim() ?? "",
      JSON.stringify(normalizarPlazasPorTurno(entrada.plazasPorTurno)),
      entrada.plazo?.trim() ?? "",
      entrada.enlace?.trim() ?? "",
      existente.id,
    );

    return false;
  }

  crearConvocatoria({ ...entrada, estado: "publicada" });
  return true;
}
