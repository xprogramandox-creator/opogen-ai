import { mkdirSync } from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { RUTA_DATOS } from "@/lib/rutas";

const ARCHIVO = path.join(
  /* turbopackIgnore: true */ RUTA_DATOS,
  "pausas.sqlite",
);

type GlobalConPausas = typeof globalThis & {
  __opogenPausasDb?: DatabaseSync;
};

export type PausaHistorial = {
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
  aviso3dEnviadoEn: string | null;
  reactivacionEnviadaEn: string | null;
};

type FilaHistorial = {
  id: number;
  user_id: string;
  plan: string;
  tipo: string;
  dias_solicitados: number;
  dias_reales: number;
  inicio: string;
  fin: string;
  desbloqueada: number;
  fecha_desbloqueo: string | null;
  created_at: string;
  aviso_3d_enviado_en: string | null;
  reactivacion_enviada_en: string | null;
};

function abrirDb(): DatabaseSync {
  const global = globalThis as GlobalConPausas;
  if (!global.__opogenPausasDb) {
    mkdirSync(RUTA_DATOS, { recursive: true });
    const db = new DatabaseSync(ARCHIVO);
    db.exec("PRAGMA journal_mode = WAL;");
    db.exec("PRAGMA busy_timeout = 5000;");
    db.exec(`
      CREATE TABLE IF NOT EXISTS pausas_historial (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id TEXT NOT NULL,
        plan TEXT NOT NULL,
        tipo TEXT NOT NULL CHECK (tipo IN ('semestral', 'A', 'B')),
        dias_solicitados INTEGER NOT NULL,
        dias_reales INTEGER NOT NULL DEFAULT 0,
        inicio TEXT NOT NULL,
        fin TEXT NOT NULL,
        desbloqueada INTEGER NOT NULL DEFAULT 0,
        fecha_desbloqueo TEXT,
        created_at TEXT NOT NULL,
        aviso_3d_enviado_en TEXT,
        reactivacion_enviada_en TEXT
      );
      CREATE INDEX IF NOT EXISTS idx_pausas_usuario ON pausas_historial(user_id);
      CREATE INDEX IF NOT EXISTS idx_pausas_fin ON pausas_historial(fin);
      CREATE INDEX IF NOT EXISTS idx_pausas_estado ON pausas_historial(desbloqueada, fin);
    `);
    global.__opogenPausasDb = db;
  }
  return global.__opogenPausasDb;
}

function aHistorial(fila: FilaHistorial): PausaHistorial {
  return {
    id: fila.id,
    userId: fila.user_id,
    plan: fila.plan,
    tipo: fila.tipo,
    diasSolicitados: fila.dias_solicitados,
    diasReales: fila.dias_reales,
    inicio: fila.inicio,
    fin: fila.fin,
    desbloqueada: Boolean(fila.desbloqueada),
    fechaDesbloqueo: fila.fecha_desbloqueo,
    createdAt: fila.created_at,
    aviso3dEnviadoEn: fila.aviso_3d_enviado_en,
    reactivacionEnviadaEn: fila.reactivacion_enviada_en,
  };
}

export function crearPausaHistorial(datos: {
  userId: string;
  plan: string;
  tipo: string;
  diasSolicitados: number;
  inicio: string;
  fin: string;
  createdAt?: string;
}): number {
  const db = abrirDb();
  const resultado = db
    .prepare(
      `INSERT INTO pausas_historial
        (user_id, plan, tipo, dias_solicitados, dias_reales, inicio, fin, desbloqueada, created_at)
       VALUES (?, ?, ?, ?, 0, ?, ?, 0, ?)`,
    )
    .run(
      datos.userId,
      datos.plan,
      datos.tipo,
      datos.diasSolicitados,
      datos.inicio,
      datos.fin,
      datos.createdAt ?? new Date().toISOString(),
    );
  return Number(resultado.lastInsertRowid);
}

export function listarPausasPorUsuario(userId: string): PausaHistorial[] {
  const filas = abrirDb()
    .prepare("SELECT * FROM pausas_historial WHERE user_id = ? ORDER BY id DESC")
    .all(userId) as unknown as FilaHistorial[];
  return filas.map(aHistorial);
}

export function listarTodasLasPausas(): PausaHistorial[] {
  const filas = abrirDb()
    .prepare("SELECT * FROM pausas_historial ORDER BY id DESC")
    .all() as unknown as FilaHistorial[];
  return filas.map(aHistorial);
}

export function obtenerPausaHistorial(id: number): PausaHistorial | null {
  const fila = abrirDb()
    .prepare("SELECT * FROM pausas_historial WHERE id = ?")
    .get(id) as unknown as FilaHistorial | undefined;
  return fila ? aHistorial(fila) : null;
}

export function obtenerUltimaPausaNoDesbloqueada(
  userId: string,
): PausaHistorial | null {
  const fila = abrirDb()
    .prepare(
      "SELECT * FROM pausas_historial WHERE user_id = ? AND desbloqueada = 0 ORDER BY id DESC LIMIT 1",
    )
    .get(userId) as unknown as FilaHistorial | undefined;
  return fila ? aHistorial(fila) : null;
}

export function marcarPausaDesbloqueada(
  id: number,
  datos: { diasReales: number; fechaDesbloqueo: string },
): void {
  abrirDb()
    .prepare(
      "UPDATE pausas_historial SET desbloqueada = 1, dias_reales = ?, fecha_desbloqueo = ? WHERE id = ?",
    )
    .run(datos.diasReales, datos.fechaDesbloqueo, id);
}

export function marcarPausaReactivada(
  id: number,
  datos: { diasReales: number },
): void {
  abrirDb()
    .prepare(
      "UPDATE pausas_historial SET dias_reales = ? WHERE id = ?",
    )
    .run(datos.diasReales, id);
}

export function marcarAviso3dEnviado(id: number, fechaIso: string): void {
  abrirDb()
    .prepare("UPDATE pausas_historial SET aviso_3d_enviado_en = ? WHERE id = ?")
    .run(fechaIso, id);
}

export function marcarReactivacionEnviada(id: number, fechaIso: string): void {
  abrirDb()
    .prepare("UPDATE pausas_historial SET reactivacion_enviada_en = ? WHERE id = ?")
    .run(fechaIso, id);
}

export function eliminarPausaHistorial(id: number): void {
  abrirDb().prepare("DELETE FROM pausas_historial WHERE id = ?").run(id);
}

/**
 * Una renovación cierra cualquier pausa abierta del ciclo anterior. Así el
 * historial no sigue mostrando como activa una pausa que ya no pertenece a la
 * suscripción vigente.
 */
export function cerrarPausasAbiertasPorRenovacion(
  userId: string,
  fechaIso: string,
): void {
  abrirDb()
    .prepare(
      `UPDATE pausas_historial
       SET fin = ?, dias_reales = dias_solicitados
       WHERE user_id = ? AND desbloqueada = 0 AND fin > ?`,
    )
    .run(fechaIso, userId, fechaIso);
}
