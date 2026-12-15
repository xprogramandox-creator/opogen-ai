import { mkdirSync } from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { RUTA_DATOS } from "@/lib/rutas";

export type AmbitoLimiteDiario = "invitado" | "freemium";

export const LIMITES_TESTS_DIARIOS: Record<AmbitoLimiteDiario, number> = {
  invitado: 1,
  freemium: 3,
};

export const MENSAJE_LIMITE_TEST_INVITADO =
  "Has alcanzado tu límite diario de 1 test. Regístrate gratis para generar 3 tests al día.";

export const MENSAJE_LIMITE_TEST_FREEMIUM =
  "Has alcanzado tu límite diario de 3 tests. Hazte Premium para generar tests ilimitados.";

export type EstadoLimiteDiario = {
  ambito: AmbitoLimiteDiario;
  identificador: string;
  dia: string;
  usos: number;
  maximo: number;
  restantes: number;
  agotado: boolean;
  mensaje: string;
  segundosRestantes: number;
};

export type LimiteTestsPublico = Omit<
  EstadoLimiteDiario,
  "ambito" | "identificador"
>;

const DIRECTORIO = path.join(RUTA_DATOS, ".admin");
const ARCHIVO = path.join(DIRECTORIO, "limites.sqlite");
const globalDb = globalThis as typeof globalThis & {
  __opogenLimitesDb?: DatabaseSync;
};

function abrirDb(): DatabaseSync {
  if (!globalDb.__opogenLimitesDb) {
    mkdirSync(DIRECTORIO, { recursive: true });
    const db = new DatabaseSync(ARCHIVO);
    db.exec("PRAGMA journal_mode = WAL;");
    db.exec(`
      CREATE TABLE IF NOT EXISTS limites_generacion_diaria (
        ambito TEXT NOT NULL,
        identificador TEXT NOT NULL,
        dia TEXT NOT NULL,
        usos INTEGER NOT NULL DEFAULT 0,
        actualizado_en TEXT NOT NULL,
        PRIMARY KEY (ambito, identificador, dia)
      );
      CREATE INDEX IF NOT EXISTS idx_limites_diarios_dia
        ON limites_generacion_diaria (dia);
    `);
    globalDb.__opogenLimitesDb = db;
  }

  return globalDb.__opogenLimitesDb;
}

export function diaMadrid(fecha: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Madrid",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(fecha);
}

export function segundosHastaMedianocheMadrid(fecha: Date = new Date()): number {
  const partes = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Madrid",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(fecha);
  const valor = (tipo: string) =>
    Number(partes.find((parte) => parte.type === tipo)?.value ?? 0);
  const transcurridos = valor("hour") * 3600 + valor("minute") * 60 + valor("second");

  return Math.max(1, 24 * 3600 - transcurridos);
}

function mensaje(ambito: AmbitoLimiteDiario): string {
  return ambito === "invitado"
    ? MENSAJE_LIMITE_TEST_INVITADO
    : MENSAJE_LIMITE_TEST_FREEMIUM;
}

function describir(
  ambito: AmbitoLimiteDiario,
  identificador: string,
  dia: string,
  usos: number,
): EstadoLimiteDiario {
  const maximo = LIMITES_TESTS_DIARIOS[ambito];
  const restantes = Math.max(0, maximo - usos);

  return {
    ambito,
    identificador,
    dia,
    usos,
    maximo,
    restantes,
    agotado: restantes === 0,
    mensaje: mensaje(ambito),
    segundosRestantes: segundosHastaMedianocheMadrid(),
  };
}

export function leerLimiteDiario(
  ambito: AmbitoLimiteDiario,
  identificador: string,
  fecha: Date = new Date(),
): EstadoLimiteDiario {
  const db = abrirDb();
  const dia = diaMadrid(fecha);
  const fila = db
    .prepare(
      "SELECT usos FROM limites_generacion_diaria WHERE ambito = ? AND identificador = ? AND dia = ?",
    )
    .get(ambito, identificador, dia) as { usos?: number } | undefined;
  const usos = Math.max(0, Number(fila?.usos || 0));

  return describir(ambito, identificador, dia, usos);
}

export function registrarUsoDiario(
  ambito: AmbitoLimiteDiario,
  identificador: string,
  fecha: Date = new Date(),
): EstadoLimiteDiario {
  const db = abrirDb();
  const dia = diaMadrid(fecha);
  const ahora = new Date().toISOString();

  db.prepare(
    `INSERT INTO limites_generacion_diaria
       (ambito, identificador, dia, usos, actualizado_en)
     VALUES (?, ?, ?, 1, ?)
     ON CONFLICT(ambito, identificador, dia) DO UPDATE SET
       usos = usos + 1,
       actualizado_en = excluded.actualizado_en`,
  ).run(ambito, identificador, dia, ahora);

  const fila = db
    .prepare(
      "SELECT usos FROM limites_generacion_diaria WHERE ambito = ? AND identificador = ? AND dia = ?",
    )
    .get(ambito, identificador, dia) as { usos?: number } | undefined;

  return describir(ambito, identificador, dia, Math.max(0, Number(fila?.usos || 0)));
}

export function describirLimiteDiario(
  estado: EstadoLimiteDiario,
): LimiteTestsPublico {
  return {
    dia: estado.dia,
    usos: estado.usos,
    maximo: estado.maximo,
    restantes: estado.restantes,
    agotado: estado.agotado,
    mensaje: estado.mensaje,
    segundosRestantes: estado.segundosRestantes,
  };
}
