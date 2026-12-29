export type PreguntaGenerada = {
  enunciado: string;
  opciones: string[];
  correcta: number;
  explicacion?: string;
};

export type ProveedorIA = "DeepSeek" | "Gemini";
export type FaseLoteIA = "normal" | "reformular" | "fragmento";

export type PedidoLoteIA = {
  proveedor: ProveedorIA;
  cantidad: number;
  texto: string;
  evitar: string[];
  fase: FaseLoteIA;
  intento: number;
  preguntasBase?: string[];
};

export type ResultadoLoteIA = {
  ok: boolean;
  preguntas: PreguntaGenerada[];
  finishReason?: string;
  truncado?: boolean;
  error?: string;
};

export type EventoGeneracion = {
  evento: string;
  [clave: string]: unknown;
};

export type OpcionesGeneracionExacta = {
  solicitadas: number;
  existentes?: PreguntaGenerada[];
  evitar?: string[];
  texto: string;
  proveedores?: ProveedorIA[];
  maxIntentos?: number;
  deadline?: number;
  ahora?: () => number;
  pedirLote: (pedido: PedidoLoteIA) => Promise<ResultadoLoteIA>;
  log?: (evento: EventoGeneracion) => void;
};

export type ResultadoGeneracionExacta = {
  ok: boolean;
  preguntas: PreguntaGenerada[];
  intentos: number;
  lotes: number;
  usadasEmergencia: boolean;
  solicitudes: Array<{
    proveedor: ProveedorIA;
    fase: FaseLoteIA;
    cantidad: number;
    recibidas: number;
    aceptadas: number;
    finishReason?: string;
    error?: string;
  }>;
};

const LOTE_INICIAL = 10;
const MAX_INTENTOS_EMERGENCIA_IA = 6;
const MARGEN_TIEMPO_MS = 1_000;
const EXTENSION_EMERGENCIA_MS = 6_000;

const STOPWORDS = new Set(
  (
    "para como pero entre cuando donde desde sobre todo toda todos todas este esta estos estas " +
    "solo según segun mediante durante antes después despues porque aunque también tambien " +
    "puede pueden hacer tiene tienen están estan ser son fue fueron una uno unas unos por con " +
    "que del las los sus sirve forma manera parte otro otra otros otras mismo misma cada " +
    "the and that with from this these those have has are was were will would into over " +
    "pour dans avec entre sur cette comme mais aussi être sont avoir fait plus leur"
  ).split(/\s+/),
);

function normalizarTexto(texto: string): string {
  return texto
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function palabrasClave(texto: string): string[] {
  return normalizarTexto(texto)
    .split(" ")
    .filter((palabra) => palabra.length > 3);
}

function esCasiDuplicada(clave: string, historial: string[]): boolean {
  const nuevas = new Set(palabrasClave(clave));
  if (nuevas.size === 0) return false;

  for (const previa of historial) {
    const previas = new Set(palabrasClave(previa));
    if (previas.size === 0) continue;
    let comunes = 0;
    for (const palabra of nuevas) if (previas.has(palabra)) comunes += 1;
    const union = nuevas.size + previas.size - comunes;
    if (union > 0 && comunes / union >= 0.7) return true;
  }
  return false;
}

export function esPreguntaValida(pregunta: unknown): pregunta is PreguntaGenerada {
  if (!pregunta || typeof pregunta !== "object") return false;
  const p = pregunta as Partial<PreguntaGenerada>;
  if (typeof p.enunciado !== "string" || p.enunciado.trim().length < 8) return false;
  if (!Array.isArray(p.opciones) || p.opciones.length !== 4) return false;
  if (!p.opciones.every((o) => typeof o === "string" && o.trim().length > 0)) return false;
  if (new Set(p.opciones.map((o) => o.trim().toLowerCase())).size !== 4) return false;
  return typeof p.correcta === "number" && Number.isInteger(p.correcta) && p.correcta >= 0 && p.correcta <= 3;
}

function clonar(pregunta: PreguntaGenerada): PreguntaGenerada {
  return {
    enunciado: pregunta.enunciado.trim().replace(/\s+/g, " "),
    opciones: pregunta.opciones.map((opcion) => opcion.trim().replace(/\s+/g, " ")),
    correcta: pregunta.correcta,
    ...(pregunta.explicacion ? { explicacion: pregunta.explicacion.trim().replace(/\s+/g, " ") } : {}),
  };
}

function escaparRegex(texto: string): string {
  return texto.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function extraerOraciones(texto: string): string[] {
  const limpio = texto
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/^#{1,6}\s*/gm, "")
    .replace(/[*_>`~[\]()]/g, " ")
    .replace(/\r/g, "\n")
    .replace(/[ \t]+/g, " ")
    .trim();

  const partes = limpio
    .split(/(?<=[.!?…;])\s+|\n+/)
    .map((parte) => parte.trim())
    .filter((parte) => parte.length >= 30);

  if (partes.length > 0) return partes;

  const trozos: string[] = [];
  for (let i = 0; i < limpio.length; i += 120) {
    const trozo = limpio.slice(i, i + 120).trim();
    if (trozo.length >= 20) trozos.push(trozo);
  }
  return trozos;
}

function extraerFragmentos(texto: string): string[] {
  const oraciones = extraerOraciones(texto);
  const fragmentos: string[] = [];
  for (const oracion of oraciones) {
    if (oracion.length <= 700) fragmentos.push(oracion);
    else {
      for (let i = 0; i < oracion.length; i += 700) {
        fragmentos.push(oracion.slice(i, i + 700));
      }
    }
  }
  return fragmentos.filter((f) => f.trim().length >= 30);
}

function terminosDeOracion(oracion: string): string[] {
  const vistos = new Set<string>();
  const terminos: string[] = [];
  const regex = /[\p{L}\p{N}][\p{L}\p{N}'’-]{2,}/gu;
  for (const match of oracion.matchAll(regex)) {
    const termino = match[0].replace(/[’']+$/g, "");
    const clave = normalizarTexto(termino);
    if (clave.length < 3 || STOPWORDS.has(clave) || vistos.has(clave)) continue;
    if (/^\d+$/.test(clave) && clave.length < 2) continue;
    vistos.add(clave);
    terminos.push(termino);
  }
  return terminos;
}

function hashTexto(texto: string): number {
  let hash = 0;
  for (let i = 0; i < texto.length; i += 1) {
    hash = (hash * 31 + texto.charCodeAt(i)) >>> 0;
  }
  return hash;
}

/**
 * Relleno determinista local (emergencia C). Construye preguntas cloze válidas
 * a partir de frases y términos reales del texto, suficientes para llegar a N
 * mientras haya material léxico en los apuntes.
 */
export function crearPreguntasReserva(
  texto: string,
  existentes: PreguntaGenerada[],
  cantidad: number,
  evitar: string[] = [],
): PreguntaGenerada[] {
  if (cantidad <= 0) return [];
  const resultado: PreguntaGenerada[] = [];
  const usados = new Set([...existentes.map((p) => normalizarTexto(p.enunciado)), ...evitar.map(normalizarTexto)]);
  const terminosGlobales: string[] = [];
  const terminosVistos = new Set<string>();

  for (const oracion of extraerOraciones(texto)) {
    for (const termino of terminosDeOracion(oracion)) {
      const clave = normalizarTexto(termino);
      if (!terminosVistos.has(clave)) {
        terminosVistos.add(clave);
        terminosGlobales.push(termino);
      }
    }
  }

  const distractoresBase = ["Ninguna de las anteriores", "Todas las anteriores", "Otro término distinto", "Un concepto diferente"];
  const inicios = [
    "Según el texto,",
    "De acuerdo con el texto,",
    "A partir del texto,",
    "Lee el texto y responde:",
    "En relación con el texto,",
    "Tras leer el texto,",
    "Fijándote en el texto,",
    "Tal como aparece en el texto,",
    "A partir de la información del texto,",
    "Según el contenido del texto,",
  ];
  const preguntas = [
    "¿qué término completa correctamente la frase?",
    "¿qué palabra falta en la frase?",
    "elige el término que completa el hueco de la frase:",
    "¿cuál de estas opciones encaja en la frase?",
    "completa la frase con la opción correcta:",
    "¿qué término del texto encaja en el espacio en blanco de la frase?",
  ];

  for (const oracion of extraerOraciones(texto)) {
    const terminos = terminosDeOracion(oracion);
    for (const termino of terminos) {
      const regex = new RegExp(escaparRegex(termino), "giu");
      if (!regex.test(oracion)) continue;
      const frase = oracion.replace(regex, "_____");
      for (const inicio of inicios) {
        for (const pregunta of preguntas) {
          if (resultado.length >= cantidad) return resultado;
          const enunciado = `${inicio} ${pregunta} «${frase}»`;
          const clave = normalizarTexto(enunciado);
          if (!clave || usados.has(clave)) continue;

          const opcionesCorrecta = termino.trim().replace(/\s+/g, " ");
          const distractores: string[] = [];
          const usadosOpciones = new Set([normalizarTexto(opcionesCorrecta)]);
          for (const candidato of terminosGlobales) {
            const candidatoLimpio = candidato.trim().replace(/\s+/g, " ");
            const ck = normalizarTexto(candidatoLimpio);
            if (ck && !usadosOpciones.has(ck)) {
              usadosOpciones.add(ck);
              distractores.push(candidatoLimpio);
              if (distractores.length >= 3) break;
            }
          }
          for (const relleno of distractoresBase) {
            if (distractores.length >= 3) break;
            if (!usadosOpciones.has(normalizarTexto(relleno))) {
              usadosOpciones.add(normalizarTexto(relleno));
              distractores.push(relleno);
            }
          }
          if (distractores.length < 3) continue;

          const opciones = [opcionesCorrecta, ...distractores.slice(0, 3)];
          const rotacion = hashTexto(enunciado) % opciones.length;
          const opcionesRotadas = [...opciones.slice(rotacion), ...opciones.slice(0, rotacion)];
          const correcta = opcionesRotadas.findIndex(
            (opcion) => normalizarTexto(opcion) === normalizarTexto(opcionesCorrecta),
          );
          if (correcta < 0) continue;

          usados.add(clave);
          resultado.push({
            enunciado,
            opciones: opcionesRotadas,
            correcta,
            explicacion: "La opción correcta es el término que aparece en el texto original.",
          });
          if (resultado.length >= cantidad) return resultado;
        }
      }
    }
  }

  return resultado;
}

export async function generarExactamente(
  opciones: OpcionesGeneracionExacta,
): Promise<ResultadoGeneracionExacta> {
  const solicitadas = Math.max(0, Math.trunc(opciones.solicitadas));
  const ahora = opciones.ahora ?? (() => Date.now());
  const deadline = opciones.deadline ?? ahora() + 52_000;
  const maxIntentos = Math.max(1, Math.trunc(opciones.maxIntentos ?? 15));
  const proveedores = (opciones.proveedores ?? (["DeepSeek", "Gemini"] as ProveedorIA[])).filter(
    (proveedor, indice, arreglo) => arreglo.indexOf(proveedor) === indice,
  );
  const log = (evento: EventoGeneracion) => opciones.log?.(evento);
  const preguntas: PreguntaGenerada[] = [];
  const historial: string[] = [];
  const vistas = new Set<string>();
  const solicitudes: ResultadoGeneracionExacta["solicitudes"] = [];
  let intentos = 0;
  let lotes = 0;
  let usadasEmergencia = false;

  for (const evitada of opciones.evitar ?? []) {
    const clave = normalizarTexto(evitada);
    if (clave) historial.push(clave);
  }

  function aceptar(candidatas: PreguntaGenerada[] | undefined, exigirCasiDuplicado: boolean): number {
    let aceptadas = 0;
    for (const candidata of candidatas ?? []) {
      if (preguntas.length >= solicitadas) break;
      if (!esPreguntaValida(candidata)) continue;
      const limpia = clonar(candidata);
      const clave = normalizarTexto(limpia.enunciado);
      if (!clave || vistas.has(clave)) continue;
      if (exigirCasiDuplicado && esCasiDuplicada(clave, historial)) continue;
      vistas.add(clave);
      historial.push(clave);
      preguntas.push(limpia);
      aceptadas += 1;
    }
    return aceptadas;
  }

  aceptar(opciones.existentes ?? [], true);

  log({
    evento: "inicio",
    solicitadas,
    existentes: opciones.existentes?.length ?? 0,
    aceptadasIniciales: preguntas.length,
    proveedores,
    maxIntentos,
    deadline,
  });

  async function pedir(
    proveedor: ProveedorIA,
    cantidad: number,
    fase: FaseLoteIA,
    extra: { texto?: string; preguntasBase?: string[] } = {},
  ): Promise<{ aceptadas: number; recibidas: number; finishReason?: string; error?: string }> {
    intentos += 1;
    const numeroIntento = intentos;
    const pedido: PedidoLoteIA = {
      proveedor,
      cantidad,
      texto: extra.texto ?? opciones.texto,
      evitar: [...(opciones.evitar ?? []), ...preguntas.map((p) => p.enunciado)],
      fase,
      intento: numeroIntento,
      ...(extra.preguntasBase ? { preguntasBase: extra.preguntasBase } : {}),
    };
    let respuesta: ResultadoLoteIA;
    try {
      respuesta = await opciones.pedirLote(pedido);
    } catch (error) {
      respuesta = {
        ok: false,
        preguntas: [],
        error: error instanceof Error ? error.message : "Error desconocido del proveedor",
      };
    }
    const antes = preguntas.length;
    const aceptadas = aceptar(respuesta.preguntas ?? [], fase === "normal");
    const registro = {
      proveedor,
      fase,
      cantidad,
      recibidas: respuesta.preguntas?.length ?? 0,
      aceptadas: preguntas.length - antes,
      finishReason: respuesta.finishReason,
      error: respuesta.ok ? undefined : respuesta.error,
    };
    solicitudes.push(registro);
    lotes += 1;
    log({
      evento: "lote",
      intento: numeroIntento,
      faltanAntes: solicitadas - antes,
      faltanDespues: solicitadas - preguntas.length,
      ...registro,
      ...(respuesta.truncado ? { truncado: true } : {}),
    });
    return {
      aceptadas,
      recibidas: respuesta.preguntas?.length ?? 0,
      finishReason: respuesta.finishReason,
      error: registro.error,
    };
  }

  const esTruncado = (finishReason?: string): boolean => {
    const valor = (finishReason ?? "").toLowerCase();
    return valor.includes("length") || valor.includes("max_tokens") || valor.includes("max tokens");
  };

  let tamanoLote = LOTE_INICIAL;
  let indicePreferido = 0;

  while (
    preguntas.length < solicitadas &&
    intentos < maxIntentos &&
    ahora() < deadline - MARGEN_TIEMPO_MS &&
    proveedores.length > 0
  ) {
    const faltan = solicitadas - preguntas.length;
    const objetivoLote = Math.min(faltan, tamanoLote);
    let aceptadasRonda = 0;

    for (let paso = 0; paso < proveedores.length && aceptadasRonda < objetivoLote; paso += 1) {
      if (intentos >= maxIntentos || ahora() >= deadline - MARGEN_TIEMPO_MS) break;
      const proveedor = proveedores[(indicePreferido + paso) % proveedores.length];
      const cantidad = Math.min(objetivoLote - aceptadasRonda, solicitadas - preguntas.length);
      if (cantidad <= 0) break;
      const resultado = await pedir(proveedor, cantidad, "normal");
      aceptadasRonda += resultado.aceptadas;
      if (esTruncado(resultado.finishReason)) {
        tamanoLote = Math.max(1, Math.min(tamanoLote, Math.ceil(cantidad / 2)));
        log({ evento: "reducir-lote", motivo: "finish_reason", nuevoTamano: tamanoLote });
      }
    }

    if (aceptadasRonda === 0) {
      indicePreferido = (indicePreferido + 1) % proveedores.length;
    } else {
      indicePreferido = 0;
    }
  }

  if (preguntas.length < solicitadas) {
    usadasEmergencia = true;
    const limiteTiempoEmergencia = deadline + EXTENSION_EMERGENCIA_MS;
    let intentosEmergencia = 0;

    log({
      evento: "emergencia-inicio",
      faltan: solicitadas - preguntas.length,
      intentos: intentos,
      motivo: intentos >= maxIntentos ? "max-intentos" : ahora() >= deadline - MARGEN_TIEMPO_MS ? "tiempo" : "sin-proveedores",
    });

    // Emergencia A: reformular/variar preguntas existentes con la IA.
    if (preguntas.length > 0 && proveedores.length > 0) {
      for (
        let paso = 0;
        paso < Math.min(2, MAX_INTENTOS_EMERGENCIA_IA) &&
        preguntas.length < solicitadas &&
        intentosEmergencia < MAX_INTENTOS_EMERGENCIA_IA &&
        ahora() < limiteTiempoEmergencia;
        paso += 1
      ) {
        const proveedor = proveedores[(indicePreferido + paso) % proveedores.length];
        const cantidad = Math.min(solicitadas - preguntas.length, tamanoLote, 10);
        await pedir(proveedor, cantidad, "reformular", {
          preguntasBase: preguntas.slice(-12).map((p) => p.enunciado),
        });
        intentosEmergencia += 1;
      }
    }

    // Emergencia B: trocear el material y pedir una pregunta por fragmento.
    if (proveedores.length > 0) {
      const fragmentos = extraerFragmentos(opciones.texto).slice(0, 30);
      for (
        let i = 0;
        i < fragmentos.length &&
        preguntas.length < solicitadas &&
        intentosEmergencia < MAX_INTENTOS_EMERGENCIA_IA &&
        ahora() < limiteTiempoEmergencia;
        i += 1
      ) {
        const proveedor = proveedores[i % proveedores.length];
        await pedir(proveedor, 1, "fragmento", { texto: fragmentos[i] });
        intentosEmergencia += 1;
      }
    }

    // Emergencia C: plantillas deterministas sobre el texto. Garantiza N
    // mientras haya material léxico suficiente, aunque ambas IA estén caídas.
    if (preguntas.length < solicitadas) {
      const reserva = crearPreguntasReserva(
        opciones.texto,
        preguntas,
        solicitadas - preguntas.length,
        [...(opciones.evitar ?? []), ...preguntas.map((p) => p.enunciado)],
      );
      aceptar(reserva, false);
      log({
        evento: "emergencia-reserva",
        generadas: reserva.length,
        aceptadas: preguntas.length,
        faltan: solicitadas - preguntas.length,
      });
    }

    log({
      evento: "emergencia-fin",
      preguntas: preguntas.length,
      solicitadas,
      intentosEmergencia,
      ok: preguntas.length === solicitadas,
    });
  }

  const ok = preguntas.length === solicitadas;
  log({ evento: "fin", ok, preguntas: preguntas.length, solicitadas, intentos, lotes });
  return {
    ok,
    preguntas,
    intentos,
    lotes,
    usadasEmergencia,
    solicitudes,
  };
}
