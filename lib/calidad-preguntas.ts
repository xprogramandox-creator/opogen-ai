export type PreguntaCalidad = {
  enunciado: string;
  opciones: string[];
  correcta: number;
  explicacion?: string;
  excepcionOpcionesProhibidas?: boolean;
};

export type OpcionesCalidad = {
  opcionesPorPregunta?: number;
  textoOrigen?: string;
  exigirExplicacion?: boolean;
  exigirReferenciaNormativa?: boolean;
};

export type IncidenciaCalidad = {
  indice?: number;
  codigo: string;
  detalle: string;
};

export type ResultadoCalidad = {
  ok: boolean;
  motivos: string[];
  incidencias: IncidenciaCalidad[];
};

export type BloqueTexto = {
  nombre: string;
  texto: string;
};

export type BloqueRepartido = BloqueTexto & {
  cantidad: number;
};

const REFERENCIA_NORMATIVA =
  /\b(?:ley(?:\s+org[aá]nica)?\s+\d+\/\d{4}|real\s+decreto(?:\s+legislativo)?\s+\d+\/\d{4}|decreto(?:\s+legislativo)?\s+\d+\/\d{4}|constituci[oó]n(?:\s+espa[nñ]ola)?|estatuto\s+(?:de\s+autonom[ií]a(?:\s+de\s+castilla[-\s]la\s+mancha)?|marco|clm|castilla[-\s]la\s+mancha)|art[ií]culos?\s+\d+(?:\.\d+)?|arts?\.\s*\d+(?:\.\d+)?|disposici[oó]n\s+[a-záéíóúñ]+(?:\s+[a-záéíóúñ]+)?|directiva\s+\d+\/\d+)/giu;

const NEGACION_RE =
  /\b(?:no|incorrect[ao]s?|fals[ao]s?|excepto|salvo|ningun[ao]|not|incorrect|false)\b/giu;

const PREGUNTA_ABIERTA_RE =
  /\b(?:en\s+tu\s+opini[oó]n|seg[uú]n\s+tu\s+opini[oó]n|qu[eé]\s+opinas|qu[eé]\s+piensas|crees\s+que|consideras\s+que|reflexiona|desarrolla\s+(?:el|la|tu)|argumenta|valora\s+(?:el|la|tu)|con\s+tus\s+palabras|expresa\s+libremente|tu\s+opini[oó]n)\b/iu;

const FUENTE_NORMATIVA_RE =
  /\b(?:ley(?:\s+org[aá]nica)?\s+\d+\/\d{4}|real\s+decreto(?:\s+legislativo)?\s+\d+\/\d{4}|decreto(?:\s+legislativo)?\s+\d+\/\d{4}|constituci[oó]n\s+espa[nñ]ola|estatuto\s+(?:marco|de\s+autonom[ií]a)|art[ií]culos?\s+\d+|arts?\.\s*\d+)\b/iu;

const MARCADOR_PARSER_RE =
  /-{3,}|={3,}|\b(?:documento|document|page|p[áa]gina)\b|\bP\d+-H\d+-C\d+\b/iu;

const MULETILLA_REFERENCIA_RE =
  /\b(?:seg[uú]n|de\s+acuerdo\s+(?:con|al)|conforme\s+(?:al|a|con)|atendiendo\s+(?:al|a)|tal\s+(?:y\s+)?como(?:\s+se\s+\w+)?|seg[uú]n\s+lo\s+dispuesto\s+en|de\s+conformidad\s+con|en\s+funci[oó]n\s+de)\s+(?:(?:a|de|en|con)\s+)?(?:(?:al|a\s+la|a\s+los|a\s+las|a\s+lo|el|la|los|las|lo|un|una|unos|unas|su|sus|del|de\s+la|de\s+los|de\s+las|en\s+el|en\s+la|en\s+los|en\s+las)\s+)?(?:texto|material|documento|apuntes|bibliograf[ií]a|referencias?|fuentes?|extracto|contenido|informaci[oó]n)\b/iu;

const SIGLAS_CONOCIDAS = new Set([
  "adn", "arn", "iva", "irpf", "onu", "ue", "otan", "oms", "eso", "fp",
  "tic", "tac", "tdah", "tea", "cee", "acnee", "epi", "ppe", "pcr", "dni",
  "nie", "nif", "ccaa",
]);

const PATRONES_BLOQUE: Array<{ nombre: string; regex: RegExp }> = [
  { nombre: "Constitución", regex: /\bconstituci[oó]n(?:\s+espa[nñ]ola)?\b/iu },
  { nombre: "Estatuto Marco", regex: /\bestatuto\s+marco\b/iu },
  {
    nombre: "Estatuto CLM",
    regex:
      /\bestatuto\s+(?:de\s+autonom[ií]a(?:\s+de\s+castilla[-\s]la\s+mancha)?|clm|castilla[-\s]la\s+mancha)\b/iu,
  },
  {
    nombre: "Sanitario",
    regex:
      /\b(?:sistema\s+nacional\s+de\s+salud|sanidad|sanitario|ley\s+14\/1986|ley\s+16\/2003|ley\s+7\/2018)\b/iu,
  },
  {
    nombre: "Prevención",
    regex: /\bprevenci[oó]n(?:\s+de\s+riesgos\s+laborales)?\b/iu,
  },
  {
    nombre: "Funciones del celador",
    regex: /\b(?:funciones\s+del\s+celador|celador(?:es)?)\b/iu,
  },
];

function normalizarOpcaion(opcion: string): string {
  return opcion
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function extraerReferenciasNormativas(texto: string): string[] {
  const vistas = new Set<string>();
  const referencias: string[] = [];
  for (const match of texto.matchAll(new RegExp(REFERENCIA_NORMATIVA.source, REFERENCIA_NORMATIVA.flags))) {
    const referencia = match[0].trim();
    const clave = normalizarOpcaion(referencia);
    if (clave && !vistas.has(clave)) {
      vistas.add(clave);
      referencias.push(referencia);
    }
  }
  return referencias;
}

function tieneReferenciaNormativa(texto: string): boolean {
  REFERENCIA_NORMATIVA.lastIndex = 0;
  const tiene = REFERENCIA_NORMATIVA.test(texto);
  REFERENCIA_NORMATIVA.lastIndex = 0;
  return tiene;
}

/** Indica si la fuente es claramente normativa (ley, artículo, estatuto...). */
export function esFuenteNormativa(texto: string): boolean {
  return FUENTE_NORMATIVA_RE.test(texto);
}

export function contieneMarcadoresParser(texto: string): boolean {
  return MARCADOR_PARSER_RE.test(texto);
}

/** Detecta fórmulas que remiten al texto/fuente en lugar de ir directas al contenido. */
export function contieneMuletillaReferencia(texto: string): boolean {
  return MULETILLA_REFERENCIA_RE.test(texto);
}

/**
 * Quita marcas internas de MarkItDown/PDF antes de construir prompts o
 * preguntas locales: separadores, marcas de página/documento y coordenadas de
 * layout como P1-H0-C0.
 */
export function limpiarMarcadoresFuente(texto: string): string {
  return texto
    .replace(/\r\n?/g, "\n")
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/^[ \t]*(?:-{3,}|={3,}|_{3,})[^\n]*$/gm, "")
    .replace(
      /^[ \t]*(?:INICIO|FIN)?\s*(?:_{2,}\s*)?(?:DOCUMENTO|DOCUMENT|PAGE|P[ÁA]GINA)\b[^\n]*$/gim,
      "",
    )
    .replace(
      /^[ \t]*(?:P[ÁA]GINA|PAGE)\s+\d+(?:\s*(?:de|of)\s*\d+)?[ \t]*$/gim,
      "",
    )
    .replace(/^[ \t]*\[(?:P[ÁA]GINA|PAGE)\s*\d+\][ \t]*$/gim, "")
    .replace(/\bP\d+-H\d+-C\d+(?:-\w+)*\b/g, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function esOpcionCorrupta(opcion: string): boolean {
  const texto = opcion.trim();
  if (texto.length < 2) return true;
  if (/^[A-ZÁÉÍÓÚÜÑ]{2,3}$/.test(texto) && !SIGLAS_CONOCIDAS.has(normalizarOpcaion(texto))) {
    return true;
  }
  return contieneMarcadoresParser(texto);
}

export function contarNegaciones(texto: string): number {
  return [...texto.matchAll(new RegExp(NEGACION_RE.source, NEGACION_RE.flags))].length;
}

export function esPreguntaNegativa(enunciado: string): boolean {
  return contarNegaciones(enunciado) > 0;
}

export function esOpcionProhibida(opcion: string): boolean {
  const n = normalizarOpcaion(opcion);
  if (!n) return false;
  if (/^(?:todas|ninguna)\b.*\b(?:anteriores|opciones|alternativas|respuestas|ellas|ellos)\b/.test(n)) {
    return true;
  }
  if (/^(?:todas|ninguna)(?:\s+(?:las|los))?(?:\s+(?:opciones|alternativas|respuestas))?(?:\s+(?:anteriores|ellas|ellos))?$/.test(n)) {
    return true;
  }
  return /^(?:all|none)(?:\s+of)?\s+the\s+above$/.test(n);
}

export function validarCalidadPregunta(
  pregunta: unknown,
  opciones: OpcionesCalidad = {},
): ResultadoCalidad {
  const incidencias: IncidenciaCalidad[] = [];
  const opcionesEsperadas = opciones.opcionesPorPregunta ?? 4;
  const exigirExplicacion = opciones.exigirExplicacion ?? true;
  const p = (pregunta ?? {}) as Partial<PreguntaCalidad>;
  const motivos: string[] = [];

  const anotar = (codigo: string, detalle: string) => {
    motivos.push(codigo);
    incidencias.push({ codigo, detalle });
  };

  if (opcionesEsperadas !== 3 && opcionesEsperadas !== 4) {
    anotar("CONFIGURACION_OPCIONES", "La configuración solo admite 3 o 4 opciones.");
  }

  const enunciado = typeof p.enunciado === "string" ? p.enunciado.trim() : "";
  const listaOpciones = Array.isArray(p.opciones) ? p.opciones : [];
  const correcta = p.correcta;
  const explicacion = typeof p.explicacion === "string" ? p.explicacion.trim() : "";

  if (enunciado.length < 8) {
    anotar("ENUNCIADO_INVALIDO", "El enunciado está vacío o es demasiado corto.");
  }

  if (listaOpciones.length !== opcionesEsperadas) {
    anotar(
      "OPCIONES_COUNT",
      `Se esperaban ${opcionesEsperadas} opciones y hay ${listaOpciones.length}.`,
    );
  }

  if (
    listaOpciones.some(
      (opcion) => typeof opcion !== "string" || opcion.trim().length === 0,
    )
  ) {
    anotar("OPCIONES_VACIAS", "Hay opciones vacías o que no son texto.");
  }

  if (
    typeof correcta !== "number" ||
    !Number.isInteger(correcta) ||
    correcta < 0 ||
    correcta >= listaOpciones.length
  ) {
    anotar("CORRECTA_INVALIDA", "La opción correcta no es un índice válido.");
  }

  const opcionesTexto = listaOpciones.filter(
    (opcion): opcion is string => typeof opcion === "string",
  );
  const opcionesNormalizadas = opcionesTexto.map(normalizarOpcaion);
  if (new Set(opcionesNormalizadas).size !== opcionesNormalizadas.length) {
    anotar("OPCIONES_DUPLICADAS", "Las opciones no pueden repetirse.");
  }

  if (contieneMuletillaReferencia(enunciado)) {
    anotar(
      "MULETILLA_REFERENCIA",
      "El enunciado no debe remitir al texto, material, documento o bibliografía; debe ir directo al contenido.",
    );
  }

  if (contieneMarcadoresParser(enunciado)) {
    anotar(
      "MARCADOR_PARSER",
      "El enunciado contiene marcadores internos del parser (documento, página, guiones o símbolos).",
    );
  }

  if (opcionesTexto.some(esOpcionCorrupta)) {
    anotar(
      "OPCION_CORRUPTA",
      "Hay opciones vacías, demasiado cortas, siglas sin sentido o marcadores del parser.",
    );
  }

  if (exigirExplicacion && explicacion.length < 8) {
    anotar("EXPLICACION_AUSENTE", "Falta la explicación de la respuesta correcta.");
  }

  if (!p.excepcionOpcionesProhibidas) {
    if (opcionesTexto.some(esOpcionProhibida)) {
      anotar(
        "OPCION_PROHIBIDA",
        "No se admite «todas las anteriores» ni «ninguna de las anteriores» sin excepción justificada.",
      );
    }
  }

  const longitudes = opcionesTexto.map((opcion) => opcion.trim().length).filter((n) => n > 0);
  if (longitudes.length >= 2) {
    const minima = Math.min(...longitudes);
    const maxima = Math.max(...longitudes);
    if (minima > 0 && maxima > minima * 1.4) {
      anotar(
        "OPCIONES_LONGITUD",
        "Una opción es más de un 40 % más larga que la más corta.",
      );
    }
  }

  const negaciones = contarNegaciones(enunciado);
  if (negaciones > 1) {
    anotar("DOBLE_NEGACION", "El enunciado contiene más de una marca de negación.");
  }
  if (negaciones > 0) {
    const justificaNegacion = contarNegaciones(explicacion) > 0;
    if (!justificaNegacion) {
      anotar(
        "NEGACION_NO_JUSTIFICADA",
        "En una pregunta negativa, la explicación debe justificar que la opción correcta es la que NO cumple lo pedido.",
      );
    }
  }

  if (PREGUNTA_ABIERTA_RE.test(enunciado)) {
    anotar("PREGUNTA_OPINION", "No se admiten preguntas de opinión o desarrollo abierto.");
  }

  const referenciasFuente = extraerReferenciasNormativas(opciones.textoOrigen ?? "");
  if ((opciones.exigirReferenciaNormativa ?? true) && referenciasFuente.length > 0) {
    const textoPregunta = `${enunciado} ${explicacion}`;
    if (!tieneReferenciaNormativa(textoPregunta)) {
      anotar(
        "REFERENCIA_NORMATIVA_AUSENTE",
        `El texto de origen menciona ${referenciasFuente[0]} y la pregunta o su explicación debe citar la referencia.`,
      );
    }
  }

  return { ok: motivos.length === 0, motivos, incidencias };
}

export function validarCalidadTest(
  preguntas: unknown[],
  opciones: OpcionesCalidad & { solicitadas?: number } = {},
): ResultadoCalidad {
  const incidencias: IncidenciaCalidad[] = [];
  const opcionesEsperadas = opciones.opcionesPorPregunta ?? 4;
  const solicitadas = opciones.solicitadas;
  const motivos: string[] = [];

  const anotar = (codigo: string, detalle: string, indice?: number) => {
    if (!motivos.includes(codigo)) motivos.push(codigo);
    incidencias.push({ ...(indice !== undefined ? { indice } : {}), codigo, detalle });
  };

  if (solicitadas !== undefined && preguntas.length !== solicitadas) {
    anotar("CANTIDAD", `Se esperaban ${solicitadas} preguntas y hay ${preguntas.length}.`);
  }

  const enunciados = new Set<string>();
  for (let indice = 0; indice < preguntas.length; indice += 1) {
    const resultado = validarCalidadPregunta(preguntas[indice], opciones);
    for (const incidencia of resultado.incidencias) {
      anotar(incidencia.codigo, incidencia.detalle, indice);
    }
    const p = (preguntas[indice] ?? {}) as Partial<PreguntaCalidad>;
    const clave = normalizarOpcaion(typeof p.enunciado === "string" ? p.enunciado : "");
    if (clave) {
      if (enunciados.has(clave)) {
        anotar("ENUNCIADO_DUPLICADO", "Hay un enunciado duplicado.", indice);
      }
      enunciados.add(clave);
    }
  }

  if (preguntas.length >= 2) {
    const distribucion = Array.from({ length: opcionesEsperadas }, () => 0);
    for (const pregunta of preguntas) {
      const p = (pregunta ?? {}) as Partial<PreguntaCalidad>;
      if (typeof p.correcta === "number" && Number.isInteger(p.correcta) && p.correcta >= 0 && p.correcta < opcionesEsperadas) {
        distribucion[p.correcta] += 1;
      }
    }
    const maximo = Math.max(...distribucion);
    if (maximo > preguntas.length / 2) {
      anotar(
        "DISTRIBUCION_CORRECTAS",
        "Más del 50 % de las respuestas correctas están en la misma letra.",
      );
    }
  }

  return { ok: motivos.length === 0, motivos, incidencias };
}

export function equilibrarCorrectas<T extends PreguntaCalidad>(
  preguntas: T[],
  aleatorio: () => number = Math.random,
): T[] {
  if (preguntas.length === 0) return [];
  const primera = preguntas[0];
  const opcionesBase = Math.max(2, primera.opciones.length);
  const posiciones: number[] = [];
  for (let i = 0; i < preguntas.length; i += 1) {
    posiciones.push(i % opcionesBase);
  }
  for (let i = posiciones.length - 1; i > 0; i -= 1) {
    const j = Math.floor(aleatorio() * (i + 1));
    [posiciones[i], posiciones[j]] = [posiciones[j], posiciones[i]];
  }

  return preguntas.map((pregunta, indice) => {
    const opciones = pregunta.opciones;
    const n = opciones.length;
    if (n === 0 || pregunta.correcta < 0 || pregunta.correcta >= n) return pregunta;
    const destino = posiciones[indice] % n;
    const desplazamiento = (destino - pregunta.correcta + n) % n;
    if (desplazamiento === 0) return pregunta;
    const rotadas = opciones.map(
      (_, posicion) => opciones[(posicion - desplazamiento + n) % n],
    );
    return { ...pregunta, opciones: rotadas, correcta: destino };
  });
}

export function distribucionCorrectas(
  preguntas: Array<Pick<PreguntaCalidad, "correcta">>,
  opcionesPorPregunta = 4,
): number[] {
  const distribucion = Array.from({ length: opcionesPorPregunta }, () => 0);
  for (const pregunta of preguntas) {
    if (
      Number.isInteger(pregunta.correcta) &&
      pregunta.correcta >= 0 &&
      pregunta.correcta < opcionesPorPregunta
    ) {
      distribucion[pregunta.correcta] += 1;
    }
  }
  return distribucion;
}

function nombreBloqueConocido(texto: string): string | null {
  for (const patron of PATRONES_BLOQUE) {
    if (patron.regex.test(texto)) return patron.nombre;
  }
  return null;
}

function nombreDesdeTitulo(titulo: string, indice: number): string {
  const conocido = nombreBloqueConocido(titulo);
  if (conocido) return conocido;
  const limpio = titulo
    .replace(/^#{1,6}\s*/, "")
    .replace(/^(?:bloque|tema|unidad)\s*\d*\s*[:.\-–—]?\s*/iu, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 80);
  return limpio || `Bloque ${indice + 1}`;
}

/**
 * Detecta bloques por encabezados (Markdown, «BLOQUE 1», «Tema 2», nombres de
 * bloque conocidos) o, si no los hay, agrupando párrafos etiquetados.
 */
export function detectarBloques(texto: string): BloqueTexto[] {
  const lineas = texto.replace(/\r/g, "").split("\n");
  const encabezados: Array<{ indice: number; nombre: string }> = [];

  for (let i = 0; i < lineas.length; i += 1) {
    const linea = lineas[i].trim();
    if (!linea) continue;
    const markdown = /^#{1,6}\s+(.+)$/.exec(linea);
    const numerado = /^(?:bloque|tema|unidad)\b\s*\d*\s*[:.\-–—]?\s*(.*)$/iu.exec(linea);
    const conocido = nombreBloqueConocido(linea);
    const pareceTituloConocido =
      Boolean(conocido) &&
      linea.length <= 60 &&
      linea.split(/\s+/).length <= 6 &&
      !/^(?:la|el|los|las|un|una|este|esta|seg[uú]n|conforme|de\s+acuerdo)\b/iu.test(linea) &&
      !/[.!?;]$/.test(linea);
    const esEncabezado =
      Boolean(markdown) ||
      Boolean(numerado) ||
      pareceTituloConocido;
    if (esEncabezado) {
      encabezados.push({ indice: i, nombre: nombreDesdeTitulo(linea, encabezados.length) });
    }
  }

  if (encabezados.length >= 2) {
    const bloques: BloqueTexto[] = [];
    for (let i = 0; i < encabezados.length; i += 1) {
      const inicio = encabezados[i].indice + 1;
      const fin = i + 1 < encabezados.length ? encabezados[i + 1].indice : lineas.length;
      const contenido = lineas.slice(inicio, fin).join("\n").trim();
      if (contenido.length >= 20) {
        bloques.push({ nombre: encabezados[i].nombre, texto: contenido });
      }
    }
    if (bloques.length >= 2) return bloques;
  }

  const parrafos = texto
    .replace(/\r/g, "")
    .split(/\n\s*\n+/)
    .map((parrafo) => parrafo.trim())
    .filter((parrafo) => parrafo.length >= 20);
  const grupos = new Map<string, string[]>();
  for (const parrafo of parrafos) {
    const nombre = nombreBloqueConocido(parrafo);
    if (!nombre) continue;
    const lista = grupos.get(nombre) || [];
    lista.push(parrafo);
    grupos.set(nombre, lista);
  }
  if (grupos.size >= 2) {
    return [...grupos.entries()].map(([nombre, lista]) => ({
      nombre,
      texto: lista.join("\n\n"),
    }));
  }

  return [{ nombre: "General", texto }];
}

export function repartirPorBloque(
  total: number,
  bloques: BloqueTexto[],
): BloqueRepartido[] {
  if (bloques.length === 0 || total <= 0) return [];
  const base = Math.floor(total / bloques.length);
  const resto = total % bloques.length;
  return bloques.map((bloque, indice) => ({
    ...bloque,
    cantidad: base + (indice < resto ? 1 : 0),
  }));
}

export function indiceBloqueParaPregunta(
  pregunta: PreguntaCalidad,
  bloques: BloqueTexto[],
): number {
  const texto = normalizarOpcaion(`${pregunta.enunciado} ${pregunta.explicacion ?? ""}`);
  let mejor = 0;
  let mejoresPuntos = -1;
  for (let i = 0; i < bloques.length; i += 1) {
    const nombre = bloques[i].nombre;
    let puntos = 0;
    for (const palabra of normalizarOpcaion(nombre).split(" ").filter((p) => p.length > 3)) {
      if (texto.includes(palabra)) puntos += 1;
    }
    if (puntos > mejoresPuntos) {
      mejoresPuntos = puntos;
      mejor = i;
    }
  }
  return mejor;
}
