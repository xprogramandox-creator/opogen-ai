import { test } from "node:test";
import assert from "node:assert/strict";
import {
  contieneMarcadoresParser,
  contieneMuletillaReferencia,
  esOpcionCorrupta,
  limpiarMarcadoresFuente,
  validarCalidadPregunta,
  type PreguntaCalidad,
} from "../lib/calidad-preguntas.ts";
import { crearPreguntasReserva, generarExactamente } from "../lib/generacion-exacta.ts";

const textoLimpio =
  "La fotosíntesis transforma la energía solar en energía química. La célula es la unidad básica de la vida. Los cloroplastos contienen clorofila y participan en la fotosíntesis. Las mitocondrias producen energía para la célula. El aparato de Golgi modifica y empaqueta proteínas.";
const textoSucio = [
  "--- DOCUMENTO 1 ---",
  "===== Page 1 =====",
  "P1-H0-C0",
  textoLimpio,
  "--- FIN DOCUMENTO 1 ---",
].join("\n");

function preguntaBase(): PreguntaCalidad {
  return {
    enunciado: "¿Qué orgánulo transforma la energía solar en energía química?",
    opciones: ["Cloroplasto", "Mitocondria", "Ribosoma", "Membrana"],
    correcta: 0,
    explicacion: "El cloroplasto realiza la fotosíntesis y transforma la energía solar.",
  };
}

test("limpia marcadores de documento y página antes de generar", () => {
  const limpio = limpiarMarcadoresFuente(textoSucio);
  assert.equal(contieneMarcadoresParser(limpio), false);
  assert.equal(limpio.includes("---"), false);
  assert.equal(limpio.includes("Page"), false);
  assert.equal(limpio.includes("P1-H0-C0"), false);
  assert.ok(limpio.includes("La fotosíntesis transforma la energía solar en energía química."));
});

test("el validador rechaza muletillas de referencia al inicio o en cualquier parte", () => {
  const frases = [
    "Según el texto, ¿qué orgánulo transforma la energía solar en energía química?",
    "De acuerdo con el material, ¿qué orgánulo transforma la energía solar en energía química?",
    "Conforme al texto, ¿qué orgánulo transforma la energía solar en energía química?",
    "Atendiendo al texto aportado, ¿qué orgánulo transforma la energía solar en energía química?",
    "Según las referencias bibliográficas facilitadas, ¿qué es la fotosíntesis?",
    "¿Qué proceso describe la energía solar? Según la bibliografía recogida, la fotosíntesis.",
    "Tal y como se indica en el texto, ¿qué orgánulo transforma la energía solar en energía química?",
    "¿Según lo dispuesto en el texto, qué orgánulo transforma la energía solar en energía química?",
  ];
  for (const frase of frases) {
    assert.equal(contieneMuletillaReferencia(frase), true, frase);
    const resultado = validarCalidadPregunta({ ...preguntaBase(), enunciado: frase }, { textoOrigen: textoLimpio });
    assert.equal(resultado.ok, false, frase);
    assert.ok(resultado.motivos.includes("MULETILLA_REFERENCIA"), frase);
  }
  const directa = validarCalidadPregunta(preguntaBase(), { textoOrigen: textoLimpio });
  assert.equal(directa.ok, true);
});

test("el motor rechaza y regenera preguntas con muletillas", async () => {
  let llamada = 0;
  let secuencia = 0;
  function nueva(pedido: number, mala = false): PreguntaCalidad {
    secuencia += 1;
    const t = `v${String(secuencia).padStart(4, "0")}`;
    return {
      enunciado: mala
        ? "Según el texto, ¿qué orgánulo transforma la energía solar en energía química?"
        : `¿Qué proceso celular describe el concepto ${t}?`,
      opciones: [`Opción ${t} A`, `Opción ${t} B`, `Opción ${t} C`, `Opción ${t} D`],
      correcta: pedido % 4,
      explicacion: "La opción correcta se basa en la información del material.",
    };
  }
  const resultado = await generarExactamente({
    solicitadas: 2,
    texto: textoLimpio,
    deadline: Date.now() + 60_000,
    pedirLote: async (pedido) => {
      llamada += 1;
      const malas = llamada === 1 ? [nueva(0, true)] : [];
      return {
        ok: true,
        preguntas: [...malas, ...Array.from({ length: pedido.cantidad - malas.length }, () => nueva(secuencia))].slice(0, pedido.cantidad),
      };
    },
  });
  assert.equal(resultado.ok, true);
  assert.equal(resultado.preguntas.length, 2);
  assert.ok(resultado.rechazadasCalidad >= 1);
  assert.ok(resultado.preguntas.every((p) => !contieneMuletillaReferencia(p.enunciado)));
  assert.ok(resultado.preguntas.every((p) => p.enunciado.length > 0));
});

test("el validador final rechaza marcadores y opciones corruptas o siglas aleatorias", () => {
  const conMarcador = validarCalidadPregunta({
    ...preguntaBase(),
    enunciado: "--- DOCUMENTO 1 --- ¿Qué orgánulo realiza la fotosíntesis?",
  }, { textoOrigen: textoLimpio });
  assert.equal(conMarcador.ok, false);
  assert.ok(conMarcador.motivos.includes("MARCADOR_PARSER"));

  const conPage = validarCalidadPregunta({
    ...preguntaBase(),
    enunciado: "¿Qué orgánulo realiza la fotosíntesis? ===== Page 1 =====",
  }, { textoOrigen: textoLimpio });
  assert.equal(conPage.ok, false);
  assert.ok(conPage.motivos.includes("MARCADOR_PARSER"));

  const siglas = validarCalidadPregunta({
    ...preguntaBase(),
    opciones: ["AIN", "BIN", "CIN", "FIN"],
    correcta: 1,
  }, { textoOrigen: textoLimpio });
  assert.equal(siglas.ok, false);
  assert.ok(siglas.motivos.includes("OPCION_CORRUPTA"));
  assert.equal(esOpcionCorrupta("AIN"), true);
  assert.equal(esOpcionCorrupta("A"), true);
  assert.equal(esOpcionCorrupta("ADN"), false);

  const opcionCorta = validarCalidadPregunta({
    ...preguntaBase(),
    opciones: ["Cloroplasto", "Mitocondria", "Ribosoma", "A"],
  }, { textoOrigen: textoLimpio });
  assert.equal(opcionCorta.ok, false);
  assert.ok(opcionCorta.motivos.includes("OPCION_CORRUPTA"));
});

test("el cloze de emergencia solo usa frases completas y palabras reales, sin marcadores", () => {
  const reserva = crearPreguntasReserva(textoSucio, [], 8);
  assert.equal(reserva.length, 8);
  const palabrasFuente = new Set(
    limpiarMarcadoresFuente(textoSucio)
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .match(/[a-z]+/g),
  );
  for (const p of reserva) {
    assert.equal(contieneMarcadoresParser(p.enunciado), false);
    assert.equal(contieneMuletillaReferencia(p.enunciado), false);
    assert.ok(p.opciones.every((o) => o.length >= 4));
    assert.ok(p.opciones.every((o) => !esOpcionCorrupta(o)));
    assert.ok(p.opciones.every((o) => palabrasFuente.has(o.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, ""))));
    assert.equal(validarCalidadPregunta(p, { textoOrigen: textoLimpio }).ok, true);
    const frase = /«(.+)»/.exec(p.enunciado)?.[1] ?? "";
    const palabras = (frase.replace(/_+/g, " ").match(/[\p{L}\p{N}]+/gu) ?? []).length;
    assert.ok(palabras >= 6, p.enunciado);
  }
});

test("con solo marcadores y frases demasiado cortas, la reserva no inventa cloze roto", () => {
  const reservado = crearPreguntasReserva(
    "--- DOCUMENTO 1 ---\n===== Page 1 =====\nLa célula es vida.\nEl núcleo es grande.",
    [],
    10,
  );
  assert.equal(reservado.length, 0);
});

test("el motor con texto sucio y sin IA no devuelve preguntas con marcadores", async () => {
  const resultado = await generarExactamente({
    solicitadas: 10,
    texto: textoSucio,
    maxIntentos: 1,
    deadline: Date.now() + 60_000,
    proveedores: [],
    pedirLote: async () => ({ ok: false, preguntas: [], error: "IA caída" }),
  });
  assert.equal(resultado.ok, true);
  assert.equal(resultado.preguntas.length, 10);
  assert.ok(resultado.preguntas.every((p) => !contieneMarcadoresParser(p.enunciado)));
  assert.ok(resultado.preguntas.every((p) => p.opciones.every((o) => !contieneMarcadoresParser(o))));
  assert.ok(resultado.preguntas.every((p) => p.opciones.every((o) => o.length >= 4)));
});
