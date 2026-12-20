import { createHash } from "node:crypto";
import { extractText } from "unpdf";
import {
  eliminarCaducadas,
  guardarBorradorConvocatoria,
  limpiarConvocatoriasManuales,
  limpiarTodasConvocatoriasUnaVez,
  publicarPendientes,
} from "@/lib/convocatorias-db";
import {
  esOrganismoEstatal,
  inferirComunidad,
  normalizarComunidad,
} from "@/lib/convocatorias-comunidades";
import type { PlazaPorTurno } from "@/lib/convocatorias-db";

const UA =
  "Mozilla/5.0 (compatible; OpoGenBot/1.0; +https://opogenai.com)";

const BASE_SESCAM =
  "https://sanidad.castillalamancha.es/profesionales/atencion-al-profesional/bolsas-constituidas/otras-convocatorias";
const BASE_SMS = "https://sms.carm.es/oposicionsms";
const BASE_CORREOS = "https://empleo.correos.com/";
const BASE_PAG =
  "https://administracion.gob.es/pag_Home/empleoBecas/boletines.html";

const DURACION_BORRADOR_DIAS = Number(
  process.env.CONVOCATORIAS_DURACION_DIAS || 30,
);

export type ItemDetectado = {
  titulo: string;
  organismo: string;
  plazas: string;
  plazasPorTurno?: PlazaPorTurno[];
  plazo: string;
  enlace: string;
  categoria: string;
  categoriaPuesto?: string;
  especialidad?: string;
  comunidad: string;
  cuerpo: string;
  fuente: string;
  origen: string;
  externaId: string;
};

export type ResultadoFuente = {
  fuente: string;
  estado: "ok" | "sin_novedades" | "bloqueado" | "error";
  detectadas: number;
  importadas: number;
  actualizadas: number;
  avisos: string[];
};

export type ResumenIngesta = {
  ejecutadaEn: string;
  limpieza: {
    resetTotal: number;
    manualesEliminadas: number;
    caducadasEliminadas: number;
    pendientesPublicadas: number;
  };
  resultados: ResultadoFuente[];
};

function limpiarHtml(valor: string): string {
  return valor
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/\s+/g, " ")
    .trim();
}

function normalizarTitulo(valor: string): string {
  let titulo = valor
    .replace(/\s+/g, " ")
    .replace(/^convocatoria[.:\s-]*/i, "")
    .trim();

  // Restos de columnas/saltos del PDF que llegan como prefijo de una palabra.
  const reparaciones: Array<[RegExp, string]> = [
    [/^NISTRACIÓN\b/i, "ADMINISTRACIÓN"],
    [/^TARIAS\b/i, "SECRETARÍAS"],
    [/^MIENTO\b/i, "AYUNTAMIENTO"],
    [/^CIÓN\b/i, "DIPUTACIÓN"],
  ];
  for (const [patron, completo] of reparaciones) {
    if (patron.test(titulo)) {
      titulo = titulo.replace(patron, completo);
      break;
    }
  }

  return titulo
    .replace(/^(FUNCIÓN PÚBLICA|DEL GOBIERNO|DE LA FUNCIÓN PÚBLICA)\s+/i, "")
    .trim();
}

function absoluteUrl(href: string, base: string): string {
  try {
    return new URL(href, base).toString();
  } catch {
    return base;
  }
}

function categoriaDeTexto(texto: string, organismo = ""): string {
  const todo = `${texto} ${organismo}`.toLowerCase();

  if (/correos|sociedad estatal correos/.test(todo)) return "Correos";
  if (
    /polic[ií]a nacional|guardia civil|instituciones penitenciarias|seguridad ciudadana|ministerio del interior/.test(
      todo,
    )
  ) {
    return "Seguridad";
  }
  if (/justicia|juzgado|fiscal|letrad|tramitaci[oó]n procesal/.test(todo)) {
    return "Justicia";
  }
  if (
    /sanidad|salud|celador|tcae|enfermer|m[eé]dic|facultativ|matrona|farmac[eé]utic|t[eé]cnico sanitario|servicio (riojano|murciano|andaluz|gallego|valenciano|canario|aragon[eé]s|c[aá]ntabro|manchego)|pinche/.test(
      todo,
    )
  ) {
    return "Sanidad";
  }
  if (/mantenimiento|limpieza|limpiador|jardin/.test(todo)) return "Local";
  if (/ayuntamiento|diputaci[oó]n|municip|administraci[oó]n local/.test(todo)) {
    return "Local";
  }
  if (
    /comunidad aut[oó]noma|comunidad foral|ciudad aut[oó]noma|principado|junta de|generalitat|gobierno de|consejer[ií]a|servicio de salud/.test(
      todo,
    )
  ) {
    return "Autonómica";
  }
  return "Estatal";
}

function categoriaFinal(
  categoria: string,
  organismo: string,
  titulo: string,
): string {
  if (!esOrganismoEstatal(organismo, titulo)) return categoria;

  if (/defensa/i.test(organismo)) return "Defensa";
  if (/correos/i.test(organismo)) return "Correos";
  if (/justicia/i.test(organismo)) return "Justicia";
  if (/interior|polic[ií]a nacional|guardia civil|penitenciari/i.test(organismo)) {
    return "Seguridad";
  }

  return categoria === "Sanidad" ? "Estatal" : categoria;
}

function normalizarCategoriaParaTexto(valor: string): string {
  return valor
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

function limpiarCategoriaPuesto(valor: string): string {
  return valor
    .replace(/\s+/g, " ")
    .replace(/^[:\-–\s]+/, "")
    .replace(/[.;,].*$/, "")
    .trim()
    .slice(0, 80);
}

const TRABAJOS_CATEGORIA: Array<[RegExp, string]> = [
  [/\bcelador(?:a)?s?\b/, "Celador"],
  [/\bcocinero(?:a)?s?\b/, "Cocinero"],
  [/\badministrativ[oa]s?\b/, "Administrativo"],
  [/\benfermer[oa]s?\b/, "Enfermero"],
  [/\bbomber[oa]s?\b/, "Bombero"],
  [/\bpolicia(?: nacional| local)?\b/, "Policía"],
  [/\bconserje(?:s)?\b/, "Conserje"],
  [/\bpen(?:on|ones)?\b/, "Peón"],
  [/\boperari[oa]s?\b/, "Operario"],
  [/\blimpiador(?:a|as|es)?\b/, "Limpiador"],
  [/\bjardinero(?:a)?s?\b/, "Jardinero"],
  [/\bsocorrista(?:s)?\b/, "Socorrista"],
  [/\bmonitor(?:a|as|es)?\b/, "Monitor"],
  [/\bconductor(?:a|as|es)?\b/, "Conductor"],
  [/\bordenanza(?:s)?\b/, "Ordenanza"],
  [/\btecnico(?:a)?s?\b/, "Técnico"],
  [/\bfisioterapeuta(?:s)?\b/, "Fisioterapeuta"],
  [/\bfarmaceutic[oa]s?\b/, "Farmacéutico"],
  [/\bmatrona(?:s)?\b/, "Matrona"],
  [/\bmedico(?:a)?s?\b/, "Médico"],
];

function trabajoCanonico(valor: string): string {
  const normalizado = normalizarCategoriaParaTexto(valor);

  for (const [patron, etiqueta] of TRABAJOS_CATEGORIA) {
    if (patron.test(normalizado)) return etiqueta;
  }

  return "";
}

export function extraerCategoriaPuesto(
  texto: string,
  contexto: {
    organismo?: string;
    categoria?: string;
    titulo?: string;
  } = {},
): string {
  const titulo = contexto.titulo ?? "";
  const organismo = contexto.organismo ?? "";
  const normalizado = normalizarCategoriaParaTexto(
    `${titulo} ${texto} ${organismo}`,
  );

  if (/gestion administrativa/.test(normalizado)) {
    return "Gestión Administrativa";
  }

  if (
    /cuerpos? docentes? universitarios?|personal docente e investigador|profesor(?:a|es)? titulares? de universidad/.test(
      normalizado,
    )
  ) {
    return "Docente universitario";
  }

  const esLocal =
    /administracion local|ayuntamiento|diputacion|municipio/.test(
      normalizado,
    ) || contexto.categoria === "Local";

  const trabajoEnTitulo = trabajoCanonico(titulo);
  if (trabajoEnTitulo) return trabajoEnTitulo;

  const etiqueta =
    /(?:plaza|puesto|categor[ií]a|escala)\s+(?:de\s+|:\s*)?([^.;,\n()]{2,90})/gi;
  const candidatos: string[] = [];

  for (const coincidencia of `${texto} ${titulo}`.matchAll(etiqueta)) {
    const candidato = limpiarCategoriaPuesto(coincidencia[1] ?? "");
    if (!candidato || candidato.length > 80) continue;
    if (
      /https?:\/\/|www\.|\.(?:es|com|org|net|gob|gov|edu)(?:[\/\s]|$)/i.test(
        candidato,
      )
    ) {
      continue;
    }

    const trabajo = trabajoCanonico(candidato);
    if (trabajo) return trabajo;
    candidatos.push(candidato);
  }

  if (esLocal) return "Administración Local";

  return candidatos[0] ?? "";
}

export function extraerPlazas(texto: string): string {
  const patrones = [
    /(?:n[uú]mero de\s+)?(?:plazas?|puestos?|vacantes?)\s*[:=]?\s*(?:convocad[oa]s?\s*[:=]?\s*)?([0-9][0-9.]*)/i,
    /([0-9][0-9.]*)\s*(?:plazas?|puestos?|vacantes?)\b/i,
    /(?:se convocan|convocad[oa]s?|se ofertan)\s*(?:un total de\s*)?([0-9][0-9.]*)\s*(?:plazas?|puestos?|vacantes?)/i,
  ];

  for (const patron of patrones) {
    const match = texto.match(patron);
    if (match?.[1]) return match[1];
  }

  return "";
}

const NUMEROS_PALABRA: Record<string, number> = {
  cero: 0,
  un: 1,
  uno: 1,
  una: 1,
  dos: 2,
  tres: 3,
  cuatro: 4,
  cinco: 5,
  seis: 6,
  siete: 7,
  ocho: 8,
  nueve: 9,
  diez: 10,
  once: 11,
  doce: 12,
  trece: 13,
  catorce: 14,
  quince: 15,
  dieciseis: 16,
  diecisiete: 17,
  dieciocho: 18,
  diecinueve: 19,
  veinte: 20,
  veintiun: 21,
  veintiuna: 21,
  veintiuno: 21,
  veintidos: 22,
  veintitres: 23,
  veinticuatro: 24,
  veinticinco: 25,
  veintiseis: 26,
  veintisiete: 27,
  veintiocho: 28,
  veintinueve: 29,
  treinta: 30,
  cuarenta: 40,
  cincuenta: 50,
  sesenta: 60,
  setenta: 70,
  ochenta: 80,
  noventa: 90,
  cien: 100,
  ciento: 100,
  doscientos: 200,
  trescientos: 300,
  cuatrocientos: 400,
  quinientos: 500,
  seiscientos: 600,
  setecientos: 700,
  ochocientos: 800,
  novecientos: 900,
};

const PALABRAS_NUMERO = Object.keys(NUMEROS_PALABRA).join("|");
const PATRON_NUMERO = `\\d{1,4}(?:[.,]\\d{3})?|(?:${PALABRAS_NUMERO})(?:\\s+(?:(?:y)\\s+)?(?:${PALABRAS_NUMERO})){0,4}`;

function normalizarParaComparar(valor: string): string {
  return valor
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function normalizarNumeroTexto(valor: string): number | null {
  const limpio = normalizarParaComparar(valor).replace(/[.,]/g, "");

  if (/^\d+$/.test(limpio)) return Number(limpio);

  let total = 0;

  for (const token of limpio.split(" ")) {
    if (token === "y") continue;
    const numero = NUMEROS_PALABRA[token];
    if (numero === undefined) return null;
    total += numero;
  }

  return total;
}

function extraerNumeroMasCercano(oracion: string, posicion: number): number | null {
  // Solo cantidades seguidas de "plazas", "puestos" o "vacantes". Así se
  // descartan fechas, años, números de boletín y referencias.
  const cantidadRe = new RegExp(
    `(${PATRON_NUMERO})\\s+(?:plazas?|puestos?|vacantes?)`,
    "gi",
  );
  let mejorAntes: { distancia: number; numero: number } | null = null;
  let mejorDespues: { distancia: number; numero: number } | null = null;

  for (const coincidencia of oracion.matchAll(cantidadRe)) {
    const inicio = coincidencia.index ?? 0;
    const fin = inicio + coincidencia[0].length;
    const numero = normalizarNumeroTexto(coincidencia[1] ?? "");

    if (numero === null || numero <= 0) continue;

    if (fin <= posicion) {
      const distancia = posicion - fin;
      if (!mejorAntes || distancia < mejorAntes.distancia) {
        mejorAntes = { distancia, numero };
      }
    } else {
      const distancia = inicio - posicion;
      if (!mejorDespues || distancia < mejorDespues.distancia) {
        mejorDespues = { distancia, numero };
      }
    }
  }

  // En textos como "quince plazas ... turno de acceso libre, trece plazas
  // ... promoción interna", la cantidad del turno va antes del nombre del
  // turno. Si existe una cantidad anterior, tiene prioridad.
  return mejorAntes?.numero ?? mejorDespues?.numero ?? null;
}

function etiquetaTurno(valor: string): string {
  const turno = normalizarParaComparar(valor);

  if (turno.includes("promocion interna vertical")) {
    return "Promoción interna vertical";
  }
  if (turno.includes("promocion interna")) return "Promoción interna";
  if (turno.includes("discapacidad")) return "Discapacidad";
  if (turno.includes("reserva")) return "Reserva";
  if (turno.includes("acceso libre") || turno.includes("libre")) {
    return "Turno libre";
  }

  return valor.trim();
}

const TURNO_RE = /\b(?:promoci[oó]n\s+interna\s+vertical|promoci[oó]n\s+interna|turno\s+(?:de\s+)?acceso\s+libre|acceso\s+libre|turno\s+(?:de\s+)?libre|discapacidad|turno\s+de\s+reserva|reserva)\b/gi;
const TURNO_TEST_RE = new RegExp(TURNO_RE.source, "i");

export function extraerPlazasPorTurno(texto: string): {
  plazasPorTurno: PlazaPorTurno[];
  plazas: string;
} {
  const limpio = texto.replace(/\.{3,}|…/g, " ").replace(/\s+/g, " ").trim();
  const oraciones = limpio.split(/(?<=[.!?;])\s+|\n+/);
  const acumulado = new Map<string, number>();

  for (let indiceOracion = 0; indiceOracion < oraciones.length; indiceOracion += 1) {
    const oracion = oraciones[indiceOracion];
    const etiquetas = [...oracion.matchAll(TURNO_RE)];
    if (etiquetas.length === 0) continue;

    for (let indice = 0; indice < etiquetas.length; indice += 1) {
      const etiqueta = etiquetas[indice];
      const posicion = etiqueta.index ?? 0;
      let numero = extraerNumeroMasCercano(oracion, posicion);

      // Algunas bases separan la cantidad y el turno en dos frases del mismo
      // párrafo: "Dos plazas ... . En turno libre." Si la frase del turno no
      // tiene cantidad, se hereda la última cantidad de la frase anterior.
      if (numero === null && etiquetas.length === 1 && indiceOracion > 0) {
        const anterior = oraciones[indiceOracion - 1] ?? "";
        if (!TURNO_TEST_RE.test(anterior)) {
          numero = extraerNumeroMasCercano(anterior, anterior.length);
        }
      }

      const turno = etiquetaTurno(etiqueta[0]);

      if (numero !== null && numero > 0) {
        acumulado.set(turno, (acumulado.get(turno) ?? 0) + numero);
      }
    }
  }

  const plazasPorTurno = [...acumulado.entries()].map(([turno, plazas]) => ({
    turno,
    plazas,
  }));
  const total = plazasPorTurno.reduce((suma, turno) => suma + turno.plazas, 0);

  return {
    plazasPorTurno,
    plazas: total > 0 ? String(total) : "",
  };
}

export function extraerTextoBOE(html: string): string {
  const inicio = html.search(/<div[^>]+id=["']textoxslt["'][^>]*>/i);

  if (inicio >= 0) {
    const resto = html.slice(inicio);
    const fin = resto.search(
      /id=["'](?:panelAnalisis|analisis)["']/i,
    );
    return limpiarHtml(fin >= 0 ? resto.slice(0, fin) : resto);
  }

  return limpiarHtml(html);
}

async function enriquecerItemBOE(item: ItemDetectado): Promise<ItemDetectado> {
  try {
    const html = await fetchTexto(item.enlace);
    const texto = extraerTextoBOE(html);
    const extraido = extraerPlazasPorTurno(texto);

    const plazo = extraerPlazo(texto) || item.plazo;
    const categoriaPuesto =
      extraerCategoriaPuesto(texto, {
        organismo: item.organismo,
        categoria: item.categoria,
        titulo: item.titulo,
      }) ||
      item.categoriaPuesto ||
      "";

    if (extraido.plazasPorTurno.length > 0) {
      return {
        ...item,
        plazas: extraido.plazas,
        plazasPorTurno: extraido.plazasPorTurno,
        plazo,
        categoriaPuesto,
      };
    }

    const total = extraerPlazas(texto) || item.plazas;
    return { ...item, plazas: total, plazo, categoriaPuesto };
  } catch {
    return item;
  }
}

const MESES_FECHA: Record<string, number> = {
  enero: 1,
  febrero: 2,
  marzo: 3,
  abril: 4,
  mayo: 5,
  junio: 6,
  julio: 7,
  agosto: 8,
  septiembre: 9,
  setiembre: 9,
  octubre: 10,
  noviembre: 11,
  diciembre: 12,
};

function fechaDesdeTexto(texto: string): Date | null {
  const numerica = texto.match(/\b(\d{1,2})\/(\d{1,2})\/(\d{4})\b/);
  if (numerica) {
    const fecha = new Date(
      Date.UTC(Number(numerica[3]), Number(numerica[2]) - 1, Number(numerica[1])),
    );
    return Number.isNaN(fecha.getTime()) ? null : fecha;
  }

  const textual = texto.match(
    /\b(\d{1,2})\s+de\s+([a-záéíóú]+)\s+de\s+(\d{4})\b/i,
  );
  if (!textual) return null;

  const mes = MESES_FECHA[textual[2].toLowerCase()];
  if (!mes) return null;

  const fecha = new Date(Date.UTC(Number(textual[3]), mes - 1, Number(textual[1])));
  return Number.isNaN(fecha.getTime()) ? null : fecha;
}

function formatearFecha(fecha: Date): string {
  const dia = String(fecha.getUTCDate()).padStart(2, "0");
  const mes = String(fecha.getUTCMonth() + 1).padStart(2, "0");
  return `${dia}/${mes}/${fecha.getUTCFullYear()}`;
}

function sumarDiasHabiles(fecha: Date, dias: number): Date {
  const resultado = new Date(fecha.getTime());
  let restantes = dias;

  while (restantes > 0) {
    resultado.setUTCDate(resultado.getUTCDate() + 1);
    const diaSemana = resultado.getUTCDay();
    if (diaSemana !== 0 && diaSemana !== 6) restantes -= 1;
  }

  return resultado;
}

function extraerPlazoPdf(bloque: string): string {
  const fin = bloque.match(
    /Fin del plazo[^:]*:\s*([\s\S]*?)(?=\n(?:Observaciones|BOLET[IÍ]N|Referencia:|$))/i,
  )?.[1]?.replace(/\s+/g, " ").trim();

  if (fin) {
    const fechaDirecta = fechaDesdeTexto(fin);
    if (fechaDirecta) return formatearFecha(fechaDirecta);
  }

  const observaciones =
    bloque.match(/Observaciones al plazo[^:]*:\s*([^\n]+)/i)?.[1] ?? "";
  const textoRelativo = `${fin ?? ""} ${observaciones}`.trim();
  const relativo = textoRelativo.match(
    new RegExp(
      `(${PATRON_NUMERO})\\s+d[ií]as?\\s+(h[aá]biles|naturales)`,
      "i",
    ),
  );

  if (relativo) {
    const dias = normalizarNumeroTexto(relativo[1] ?? "");
    const publicacion = bloque.match(
      /BOLET[IÍ]N OFICIAL[^\n]*?\bde\s+\d{1,2}\s+de\s+[a-záéíóú]+\s+de\s+\d{4}/i,
    );

    if (dias && publicacion) {
      const fechaBase = fechaDesdeTexto(publicacion[0]);
      if (fechaBase) {
        const inicio = new Date(fechaBase.getTime());
        inicio.setUTCDate(inicio.getUTCDate() + 1);
        const finCalculado = /h[aá]biles/i.test(relativo[2] ?? "")
          ? sumarDiasHabiles(inicio, dias)
          : new Date(inicio.getTime() + dias * 86_400_000);
        return formatearFecha(finCalculado);
      }
    }
  }

  return fin || extraerPlazo(bloque);
}

function extraerPlazasPdf(bloque: string): {
  plazas: string;
  plazasPorTurno: PlazaPorTurno[];
} {
  const campo = bloque.match(
    /Plazas:\s*([\s\S]*?)(?=\n(?:BOLET[IÍ]N|Fin del plazo|Observaciones|Referencia:|Convocatorias de Empleo Público)|$)/i,
  )?.[1];

  if (!campo) {
    return { plazas: extraerPlazas(bloque), plazasPorTurno: [] };
  }

  const texto = campo.replace(/\s+/g, " ").trim();
  const sinSufijo = texto
    .replace(/,?\s*para\s+[\s\S]*$/i, "")
    .replace(/^[,;\s]+|[,;\s]+$/g, "")
    .trim();

  const totalConvocadas = texto.match(/Convocadas?\s*:\s*(\d+)/i)?.[1] ?? "";
  const turnos: PlazaPorTurno[] = [];
  const turnoRe =
    /(?:Libre|Acceso\s+libre|Promoci[oó]n\s+interna(?:\s+vertical)?|Discapacidad|Reserva)\s*:\s*(\d+)/gi;

  for (const coincidencia of texto.matchAll(turnoRe)) {
    const etiqueta = coincidencia[0].split(":")[0]?.trim() ?? "";
    const turno = etiquetaTurno(etiqueta);
    const plazas = Number(coincidencia[1]);

    if (plazas > 0) turnos.push({ turno, plazas });
  }

  if (turnos.length > 0) {
    const total = turnos.reduce((suma, turno) => suma + turno.plazas, 0);
    return { plazas: String(total), plazasPorTurno: turnos };
  }

  if (totalConvocadas) {
    return { plazas: totalConvocadas, plazasPorTurno: [] };
  }

  const total = extraerPlazas(texto);
  if (total) return { plazas: total, plazasPorTurno: [] };

  // "Bolsa de empleo" es una descripción válida del campo aunque no sea un
  // número. Así no se muestra "Ver bases" cuando el PDF sí trae información.
  return { plazas: sinSufijo, plazasPorTurno: [] };
}

function normalizarValorPlazo(valor: string): string {
  const limpio = valor.replace(/\s+/g, " ").trim();

  if (!limpio || /[\r\n]/.test(valor)) return "";
  if (
    /https?:\/\/|www\.|\.(?:es|com|org|net|edu|gob|gov|info|biz|cat|eu|gal)(?:[\/\s]|$)/i.test(
      limpio,
    )
  ) {
    return "";
  }

  const hasta = limpio.match(/hasta\s+(?:el\s+)?([^.;]{3,80})/i);
  if (hasta) {
    const fecha = fechaDesdeTexto(hasta[1]);
    if (fecha) return formatearFecha(fecha);
  }

  const relativo = limpio.match(
    new RegExp(
      `(${PATRON_NUMERO})\\s+d[ií]as?\\s+(h[aá]biles|naturales)`,
      "i",
    ),
  );
  if (relativo) return relativo[0].replace(/\s+/g, " ").trim();

  const fecha = fechaDesdeTexto(limpio);
  if (fecha) return formatearFecha(fecha);

  return "";
}

export function esPlazoValido(valor: string): boolean {
  return normalizarValorPlazo(valor) !== "";
}

export function extraerPlazo(texto: string): string {
  const fin = texto.match(
    /fin del plazo[^:\n]*:\s*([^\n;]{1,160})/i,
  )?.[1];

  if (fin) {
    const normalizado = normalizarValorPlazo(fin.slice(0, 100));
    if (normalizado) return normalizado;
  }

  const etiqueta = /plazo de presentaci[oó]n/gi;

  for (const coincidencia of texto.matchAll(etiqueta)) {
    const inicio = coincidencia.index ?? 0;
    const candidato = texto.slice(inicio, inicio + 100);

    // Si en el candidato aparece una URL, se descarta: un enlace de solicitud
    // no es un plazo.
    const normalizado = normalizarValorPlazo(candidato);
    if (normalizado) return normalizado;
  }

  return "";
}

/** Pares de ciudad que el PDF suele partir en dos líneas. */
const CIUDADES_EN_DOS_LINEAS: Array<[string, string]> = [
  ["CIUDAD", "REAL"],
  ["PALMA DE", "MALLORCA"],
  ["SANTA CRUZ DE", "TENERIFE"],
  ["LAS", "PALMAS"],
  ["SAN", "SEBASTIÁN"],
  ["SANTIAGO DE", "COMPOSTELA"],
  ["ALCALÁ DE", "HENARES"],
  ["CASTELLÓN DE LA", "PLANA"],
  ["VITORIA", "GASTEIZ"],
];

function esContinuacionDeCiudad(actual: string, siguiente: string): boolean {
  const a = actual.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase();
  const b = siguiente.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase();
  return CIUDADES_EN_DOS_LINEAS.some(
    ([inicio, fin]) => a.endsWith(inicio) && b.startsWith(fin),
  );
}

/**
 * Une líneas del PDF respetando palabras partidas con guion:
 * "INFORMA-" + "CIÓN" -> "INFORMACIÓN".
 */
function unirLineasTitulo(lineas: string[]): string {
  let resultado = "";

  for (const linea of lineas) {
    const limpia = linea.trim();
    if (!limpia) continue;
    if (/^convocatorias de empleo p[uú]blico$/i.test(limpia)) continue;
    if (/^\d+$/.test(limpia)) continue;

    if (!resultado) {
      resultado = limpia;
    } else if (resultado.endsWith("-")) {
      resultado = `${resultado.slice(0, -1)}${limpia}`;
    } else {
      resultado = `${resultado} ${limpia}`;
    }
  }

  return normalizarTitulo(resultado);
}

export async function fetchTexto(url: string): Promise<string> {
  const controller = new AbortController();
  const temporizador = setTimeout(() => controller.abort(), 25_000);

  try {
    const respuesta = await fetch(url, {
      headers: { "User-Agent": UA, Accept: "text/html,application/xml" },
      signal: controller.signal,
      cache: "no-store",
    });

    if (!respuesta.ok) {
      throw new Error(`HTTP ${respuesta.status} en ${url}`);
    }

    return await respuesta.text();
  } finally {
    clearTimeout(temporizador);
  }
}

function fechasBoletines(cantidad = 5): string[] {
  const fechas: string[] = [];
  const hoy = new Date();

  for (let indice = 0; indice < cantidad; indice += 1) {
    const fecha = new Date(hoy.getTime() - indice * 86_400_000);
    const dia = fecha.getUTCDay();

    if (dia === 0 || dia === 6) continue;

    const y = fecha.getUTCFullYear();
    const m = String(fecha.getUTCMonth() + 1).padStart(2, "0");
    const d = String(fecha.getUTCDate()).padStart(2, "0");
    fechas.push(`${y}${m}${d}`);
  }

  return fechas;
}

function parsearBOE(xml: string): ItemDetectado[] {
  const seccion = xml.match(
    /<seccion\s+codigo="2B"[^>]*>([\s\S]*?)<\/seccion>/i,
  )?.[1];

  if (!seccion) return [];

  const items: ItemDetectado[] = [];
  const departamentos = seccion.matchAll(
    /<departamento\s+([^>]*)>([\s\S]*?)<\/departamento>/gi,
  );

  for (const departamento of departamentos) {
    const atributos = departamento[1];
    const contenido = departamento[2];
    const organismo =
      atributos.match(/nombre="([^"]+)"/i)?.[1] ?? "Administración General del Estado";
    const epigrafe =
      contenido.match(/<epigrafe\s+nombre="([^"]+)"/i)?.[1] ?? "";

    for (const item of contenido.matchAll(/<item>([\s\S]*?)<\/item>/gi)) {
      const bloque = item[1];
      const titulo = limpiarHtml(
        bloque.match(/<titulo>([\s\S]*?)<\/titulo>/i)?.[1] ?? "",
      );
      const identificador =
        limpiarHtml(
          bloque.match(/<identificador>([\s\S]*?)<\/identificador>/i)?.[1] ?? "",
        ) || "";
      const url =
        limpiarHtml(bloque.match(/<url_html>([\s\S]*?)<\/url_html>/i)?.[1] ?? "") ||
        `https://www.boe.es/diario_boe/txt.php?id=${identificador}`;

      if (!titulo || !identificador) continue;

      const esConvocatoria =
        /convoc|proceso selectivo|oposici|selecci[oó]n|concurso|plazas?/i.test(
          `${titulo} ${epigrafe}`,
        ) &&
        !/relaci[oó]n de aspirantes|resultado|nombramiento|adjudicaci[oó]n|correcci[oó]n|formalizaci[oó]n|declaraci[oó]n de desierto/i.test(
          titulo,
        );

      if (!esConvocatoria) continue;

      const categoria = categoriaFinal(
        categoriaDeTexto(`${titulo} ${epigrafe}`, organismo),
        organismo,
        `${titulo} ${epigrafe}`,
      );
      const estatal = esOrganismoEstatal(organismo, titulo, epigrafe);
      const comunidad = estatal
        ? "Estatal"
        : inferirComunidad(organismo, titulo) ||
          (categoria === "Estatal" ? "Estatal" : "");

      items.push({
        titulo,
        organismo,
        plazas: extraerPlazas(titulo),
        plazo: extraerPlazo(titulo),
        enlace: url,
        categoria,
        categoriaPuesto: extraerCategoriaPuesto(`${titulo} ${epigrafe}`, {
          organismo,
          categoria,
          titulo,
        }),
        comunidad,
        cuerpo: `${titulo}\n\nOrganismo: ${organismo}${
          epigrafe ? `\nSección: ${epigrafe}` : ""
        }\nFuente: Boletín Oficial del Estado (BOE)\nEnlace: ${url}`,
        fuente: "BOE",
        origen: "boe",
        externaId: `boe-${identificador}`,
      });
    }
  }

  return items;
}

function unirLineasCampoPdf(campo: string): string {
  let resultado = "";

  for (const linea of campo
    .split("\n")
    .map((valor) => valor.trim())
    .filter(Boolean)) {
    if (!resultado) {
      resultado = linea;
    } else if (resultado.endsWith("-")) {
      resultado = `${resultado.slice(0, -1)}${linea}`;
    } else {
      resultado = `${resultado} ${linea}`;
    }
  }

  return resultado.replace(/\s+/g, " ").trim();
}

function extraerEspecialidadPdf(bloque: string): string {
  const campo = bloque.match(
    /(?:Titulaci[oó]n|Especialidad):\s*([\s\S]*?)(?=\n(?:Plazas:|BOLET[IÍ]N|Fin del plazo|Observaciones|Referencia:|Convocatorias de Empleo Público)|$)/i,
  )?.[1];

  if (!campo) return "";

  const texto = unirLineasCampoPdf(campo)
    .replace(/[.;]+$/g, "")
    .trim();

  if (!texto) return "";

  const especialista = texto.match(
    /(?:especialista|especialidad)\s+en\s+([^.;]+)/i,
  )?.[1];

  if (especialista) {
    return especialista.replace(/[.;]+$/g, "").trim().slice(0, 200);
  }

  return texto.slice(0, 240);
}

export function parsearBoletinPdf(texto: string, enlacePdf: string): ItemDetectado[] {
  const limpio = texto
    .replace(/\r/g, "")
    .replace(/\n{3,}/g, "\n\n")
    .replace(
      /PROCESOS DE [AÁ]MBITO DE LA CA\s*\n\s*(?=[A-ZÁÉÍÓÚÑ])/gi,
      "PROCESOS DE ÁMBITO DE LA CA ",
    );
  const bloques: Array<{
    bloque: string;
    referencia: string;
    posicion: number;
  }> = [];

  const encabezados = [...limpio.matchAll(
    /PROCESOS DE [AÁ]MBITO (?:DE LA CA|NACIONAL|INTERNACIONAL)[^\n]*/gi,
  )].map((coincidencia) => ({
    posicion: coincidencia.index ?? 0,
    texto: coincidencia[0],
  }));

  function comunidadEnPosicion(posicion: number): string {
    let ultimo = "";
    for (const encabezado of encabezados) {
      if (encabezado.posicion > posicion) break;
      ultimo = encabezado.texto;
    }
    return normalizarComunidad(ultimo);
  }
  const coincidencias = [...limpio.matchAll(/Referencia:\s*(\d+)/gi)];
  let inicio = 0;

  for (const coincidencia of coincidencias) {
    const indice = coincidencia.index ?? 0;
    const bloque = limpio.slice(inicio, indice).trim();
    if (bloque.length > 40) {
      bloques.push({
        bloque,
        referencia: coincidencia[1],
        posicion: inicio,
      });
    }
    inicio = indice + coincidencia[0].length;
  }

  const items: ItemDetectado[] = [];

  for (const { bloque, referencia, posicion } of bloques) {
    const lineas = bloque
      .split("\n")
      .map((linea) => linea.trim())
      .filter(Boolean);

    const indiceVia = lineas.findIndex((linea) => /^v[ií]a:/i.test(linea));
    // Sin Vía no es una ficha de convocatoria; evita colar portadas o índices.
    if (indiceVia < 0) continue;
    const antesDeVia = lineas.slice(0, indiceVia);
    const indiceOrganismo = antesDeVia.findIndex((linea) =>
      /^(MINISTERIO|CONSEJER[IÍ]A|CONSELL|DEPARTAMENTO|AYUNTAMIENTO|DIPUTACI[OÓ]N|UNIVERSIDAD|COMUNIDAD|SERVICIO|GERENCIA|AGENCIA|ENTIDAD|CORTES|PARLAMENTO|SOCIEDAD|INSTITUTO|CONSORCIO|FUNDACI[OÓ]N|ORGANISMO|ADMINISTRACI[OÓ]N|CIUDAD)/i.test(
        linea,
      ),
    );
    let indiceCuerpo = indiceOrganismo >= 0 ? indiceOrganismo : 0;
    const lineasOrganismo: string[] = [];

    while (indiceCuerpo < antesDeVia.length) {
      const linea = antesDeVia[indiceCuerpo];
      lineasOrganismo.push(linea);
      const siguiente = antesDeVia[indiceCuerpo + 1] ?? "";
      const continuacion =
        linea.endsWith("-") ||
        esContinuacionDeCiudad(linea, siguiente) ||
        /^(DE|DEL|LA|EL|LOS|LAS|Y|EN|POR|PARA|CON|SIN|AL|DEL GOBIERNO|DE LA|FUNCIÓN|PÚBLICA|PUBLICA|CIA|CIÓN|TAL|Y PORTAVOCÍA)\b/i.test(
          siguiente,
        );

      if (continuacion && indiceCuerpo + 1 < antesDeVia.length) {
        indiceCuerpo += 1;
        continue;
      }
      break;
    }

    const organismo = unirLineasTitulo(lineasOrganismo);
    const cuerpo = unirLineasTitulo(antesDeVia.slice(indiceCuerpo + 1));
    const titulo = normalizarTitulo(
      `${cuerpo || organismo}${organismo && cuerpo ? ` - ${organismo}` : ""}`,
    );
    if (!titulo || !referencia) continue;

    const plazasPdf = extraerPlazasPdf(bloque);
    const plazas = plazasPdf.plazas;
    const plazo = extraerPlazoPdf(bloque);
    const categoria = categoriaFinal(
      categoriaDeTexto(`${titulo} ${organismo}`, organismo),
      organismo,
      titulo,
    );
    const estatal = esOrganismoEstatal(organismo, titulo);
    const comunidad =
      (estatal ? "Estatal" : inferirComunidad(organismo, titulo)) ||
      comunidadEnPosicion(posicion) ||
      (categoria === "Estatal" ? "Estatal" : "");

    items.push({
      titulo,
      organismo,
      plazas,
      plazasPorTurno: plazasPdf.plazasPorTurno,
      plazo,
      enlace: enlacePdf,
      categoria,
      categoriaPuesto: extraerCategoriaPuesto(`${cuerpo} ${bloque}`, {
        organismo,
        categoria,
        titulo: cuerpo || titulo,
      }),
      especialidad: extraerEspecialidadPdf(bloque),
      comunidad,
      cuerpo: `${titulo}\n\nOrganismo: ${organismo}${
        plazas ? `\nPlazas: ${plazas}` : ""
      }${plazo ? `\nPlazo de presentación: ${plazo}` : ""}\n\nFuente: Boletín semanal de empleo público (administracion.gob.es)\nEnlace al boletín: ${enlacePdf}`,
      fuente: "Boletín semanal de empleo público",
      origen: "pag",
      externaId: `pag-${referencia}`,
    });
  }

  return items;
}

async function scrapearBOE(): Promise<ItemDetectado[]> {
  const detectadas: ItemDetectado[] = [];
  const vistos = new Set<string>();

  for (const fecha of fechasBoletines()) {
    try {
      const xml = await fetchTexto(
        `https://www.boe.es/datosabiertos/api/boe/sumario/${fecha}`,
      );
      const items = parsearBOE(xml);
      const enriquecidos: ItemDetectado[] = [];

      // Descarga el texto completo en lotes para no saturar el BOE.
      for (let indice = 0; indice < items.length; indice += 4) {
        const lote = await Promise.all(
          items.slice(indice, indice + 4).map(enriquecerItemBOE),
        );
        enriquecidos.push(...lote);
      }

      for (const item of enriquecidos) {
        if (!vistos.has(item.externaId)) {
          vistos.add(item.externaId);
          detectadas.push(item);
        }
      }
    } catch {
      // Los fines de semana o días sin sumario no deben romper la ingesta.
    }
  }

  return detectadas;
}

async function scrapearBoletinPAG(): Promise<ItemDetectado[]> {
  const html = await fetchTexto(BASE_PAG);
  const href = html.match(
    /href="([^"]*Boletin_Convocatorias_Empleo_[^"]+\.pdf)"/i,
  )?.[1];

  if (!href) throw new Error("No se encontró el PDF del boletín semanal.");

  const enlacePdf = absoluteUrl(href, "https://administracion.gob.es");
  const respuesta = await fetch(enlacePdf, {
    headers: { "User-Agent": UA },
    cache: "no-store",
  });

  if (!respuesta.ok) {
    throw new Error(`HTTP ${respuesta.status} al descargar el boletín.`);
  }

  const bytes = new Uint8Array(await respuesta.arrayBuffer());
  const { text } = await extractText(bytes, { mergePages: true });

  return parsearBoletinPdf(text, enlacePdf);
}

function scrapearSESCAM(html: string): ItemDetectado[] {
  const items: ItemDetectado[] = [];
  const vistos = new Set<string>();
  const enlaces = html.matchAll(/<a\b[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi);

  for (const enlace of enlaces) {
    const href = enlace[1];
    const texto = limpiarHtml(enlace[2]);
    if (!/\/content\/convocatoria|convocatoria/i.test(href)) continue;
    if (!/convocatoria/i.test(texto) && !/celador|tcae|enfermer|m[eé]dic|facultativ|sanitari/i.test(texto)) {
      continue;
    }

    const absoluta = absoluteUrl(href, "https://sanidad.castillalamancha.es");
    if (vistos.has(absoluta)) continue;
    vistos.add(absoluta);
    const titulo = normalizarTitulo(texto) || "Convocatoria SESCAM";
    if (/^otras convocatorias/i.test(titulo)) continue;

    items.push({
      titulo,
      organismo: "SESCAM",
      plazas: extraerPlazas(texto),
      plazo: "",
      enlace: absoluta,
      categoria: categoriaDeTexto(titulo, "SESCAM sanidad"),
      comunidad: normalizarComunidad("Castilla-La Mancha"),
      cuerpo: `${titulo}\n\nOrganismo: SESCAM\nComunidad: Castilla-La Mancha\n\nFuente: Portal de empleo del SESCAM\nEnlace: ${absoluta}`,
      fuente: "SESCAM",
      origen: "sescam",
      externaId: `sescam-${createHash("sha1").update(absoluta).digest("hex").slice(0, 16)}`,
    });
  }

  return items;
}

function scrapearSMS(html: string): ItemDetectado[] {
  if (/radware|validate\.perfdrive|SSJSInternal/i.test(html)) {
    return [];
  }

  const items: ItemDetectado[] = [];
  const vistos = new Set<string>();
  const enlaces = html.matchAll(/<a\b[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi);

  for (const enlace of enlaces) {
    const href = enlace[1];
    const texto = limpiarHtml(enlace[2]);
    if (!/convocatoria|oposici[oó]n|proceso selectivo|plazas?/i.test(texto)) continue;
    if (!/convocatoria|oposici[oó]n|proceso|plaza/i.test(href)) continue;

    const absoluta = absoluteUrl(href, "https://sms.carm.es");
    if (vistos.has(absoluta)) continue;
    vistos.add(absoluta);

    items.push({
      titulo: normalizarTitulo(texto),
      organismo: "SMS",
      plazas: extraerPlazas(texto),
      plazo: "",
      enlace: absoluta,
      categoria: "Sanidad",
      comunidad: normalizarComunidad("Murcia"),
      cuerpo: `${texto}\n\nOrganismo: Servicio Murciano de Salud\nComunidad: Región de Murcia\n\nFuente: Portal de oposiciones del SMS\nEnlace: ${absoluta}`,
      fuente: "SMS",
      origen: "sms",
      externaId: `sms-${createHash("sha1").update(absoluta).digest("hex").slice(0, 16)}`,
    });
  }

  return items;
}

function scrapearCorreos(html: string): ItemDetectado[] {
  const items: ItemDetectado[] = [];
  const enlaces = html.matchAll(/<a\b[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi);

  for (const enlace of enlaces) {
    const href = enlace[1];
    const texto = limpiarHtml(enlace[2]);
    const esOferta =
      /convocatoria|oposici[oó]n|proceso selectivo/i.test(texto) &&
      /plazas?|personal|empleo/i.test(`${texto} ${href}`);

    if (!esOferta) continue;

    const absoluta = absoluteUrl(href, "https://empleo.correos.com");
    items.push({
      titulo: normalizarTitulo(texto),
      organismo: "Correos",
      plazas: extraerPlazas(texto),
      plazo: "",
      enlace: absoluta,
      categoria: "Correos",
      comunidad: "",
      cuerpo: `${texto}\n\nOrganismo: Correos\n\nFuente: Portal de empleo de Correos\nEnlace: ${absoluta}`,
      fuente: "Correos",
      origen: "correos",
      externaId: `correos-${createHash("sha1").update(absoluta).digest("hex").slice(0, 16)}`,
    });
  }

  return items;
}

async function ejecutarFuente(
  nombre: string,
  cargar: () => Promise<ItemDetectado[]>,
  estadoVacio: ResultadoFuente["estado"] = "sin_novedades",
): Promise<ResultadoFuente> {
  try {
    const items = await cargar();
    let importadas = 0;
    let actualizadas = 0;

    for (const item of items) {
      if (
        guardarBorradorConvocatoria({
          titulo: item.titulo,
          cuerpo: item.cuerpo,
          fuente: item.fuente,
          categoria: item.categoria,
          categoriaPuesto: item.categoriaPuesto,
          especialidad: item.especialidad,
          comunidad: item.comunidad,
          organismo: item.organismo,
          plazas: item.plazas,
          plazasPorTurno: item.plazasPorTurno,
          plazo: item.plazo,
          enlace: item.enlace,
          origen: item.origen,
          externaId: item.externaId,
          duracionDias: DURACION_BORRADOR_DIAS,
        })
      ) {
        importadas += 1;
      } else {
        actualizadas += 1;
      }
    }

    return {
      fuente: nombre,
      estado: items.length > 0 ? "ok" : estadoVacio,
      detectadas: items.length,
      importadas,
      actualizadas,
      avisos: [],
    };
  } catch (error) {
    return {
      fuente: nombre,
      estado: "error",
      detectadas: 0,
      importadas: 0,
      actualizadas: 0,
      avisos: [error instanceof Error ? error.message : "Error desconocido."],
    };
  }
}

export async function ejecutarIngestaConvocatorias(): Promise<ResumenIngesta> {
  // Borrado único de la base heredada. La marca interna evita repetirlo.
  const resetTotal = limpiarTodasConvocatoriasUnaVez();
  // Solo el cron puede insertar noticias: fuera filas manuales, caducadas y
  // cualquier pendiente antiguo.
  const manualesEliminadas = limpiarConvocatoriasManuales();
  const caducadasEliminadas = eliminarCaducadas();
  const pendientesPublicadas = publicarPendientes();
  const resultados: ResultadoFuente[] = [];

  resultados.push(
    await ejecutarFuente("BOE - Oposiciones y concursos", scrapearBOE),
  );
  resultados.push(
    await ejecutarFuente("Boletín semanal de empleo público", scrapearBoletinPAG),
  );

  const sescam = await ejecutarFuente("SESCAM - Castilla-La Mancha", async () => {
    const html = await fetchTexto(BASE_SESCAM);
    return scrapearSESCAM(html);
  });
  resultados.push(sescam);

  const sms = await ejecutarFuente("SMS - Región de Murcia", async () => {
    const html = await fetchTexto(BASE_SMS);
    if (/radware|validate\.perfdrive|SSJSInternal/i.test(html)) {
      throw new Error("El portal SMS ha devuelto un captcha; no se puede scrapear.");
    }
    return scrapearSMS(html);
  });
  resultados.push(sms);

  const correos = await ejecutarFuente("Correos - Portal de empleo", async () => {
    const html = await fetchTexto(BASE_CORREOS);
    return scrapearCorreos(html);
  });
  resultados.push(correos);

  return {
    ejecutadaEn: new Date().toISOString(),
    limpieza: {
      resetTotal,
      manualesEliminadas,
      caducadasEliminadas,
      pendientesPublicadas,
    },
    resultados,
  };
}
