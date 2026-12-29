import { test } from "node:test";
import assert from "node:assert/strict";
import {
  detectarBloques,
  distribucionCorrectas,
  equilibrarCorrectas,
  repartirPorBloque,
  validarCalidadPregunta,
  validarCalidadTest,
  type PreguntaCalidad,
} from "../lib/calidad-preguntas.ts";
import {
  generarExactamente,
  type PedidoLoteIA,
} from "../lib/generacion-exacta.ts";

const textoNormal =
  "La célula es la unidad básica de la vida. El núcleo contiene el material genético y regula las actividades celulares. Las mitocondrias producen energía para la célula. Los ribosomas sintetizan proteínas.";

let sec = 0;
function pregunta(correcta = 0, opciones = 4, extra: Partial<PreguntaCalidad> = {}): PreguntaCalidad {
  sec += 1;
  const t = `t${String(sec).padStart(4, "0")}`;
  const clave = Array.from(String(sec * 7919))
    .map((digito) => String.fromCharCode(97 + Number(digito)))
    .join("");
  return {
    enunciado: `Concepto ${t} ${clave}`,
    opciones: ["A", "B", "C", "D"].slice(0, opciones).map((letra) => `Opción ${t} ${letra}`),
    correcta,
    explicacion: "La opción correcta coincide con la información del texto.",
    ...extra,
  };
}

test("acepta 4 opciones en modo normal y 3 en modo adaptado; rechaza otras cantidades", () => {
  assert.equal(validarCalidadPregunta(pregunta(0, 4), { textoOrigen: textoNormal }).ok, true);
  assert.equal(validarCalidadPregunta(pregunta(0, 3), { opcionesPorPregunta: 3, textoOrigen: textoNormal }).ok, true);
  const dos = validarCalidadPregunta(pregunta(0, 4).opciones.slice(0, 2).length ? { ...pregunta(0, 4), opciones: ["Núcleo", "Mitocondria"] } : {}, { textoOrigen: textoNormal });
  assert.equal(dos.ok, false);
  assert.ok(dos.motivos.includes("OPCIONES_COUNT"));
  const cinco = { ...pregunta(0, 4), opciones: ["Núcleo", "Mitocondria", "Ribosoma", "Membrana", "Citoplasma"] };
  assert.equal(validarCalidadPregunta(cinco, { textoOrigen: textoNormal }).ok, false);
  assert.equal(validarCalidadPregunta(pregunta(0, 3), { opcionesPorPregunta: 4, textoOrigen: textoNormal }).ok, false);
});

test("rechaza distractores demasiado largos (>40 %) y acepta opciones homogéneas", () => {
  const homogenea = { ...pregunta(0, 4), opciones: ["Núcleo A", "Núcleo B", "Núcleo C", "Núcleo D"] };
  assert.equal(validarCalidadPregunta(homogenea, { textoOrigen: textoNormal }).ok, true);
  const larga = { ...pregunta(0, 4), opciones: ["Núcleo", "Mitocondria", "Ribosoma", "La membrana plasmática que controla el intercambio"] };
  const resultado = validarCalidadPregunta(larga, { textoOrigen: textoNormal });
  assert.equal(resultado.ok, false);
  assert.ok(resultado.motivos.includes("OPCIONES_LONGITUD"));
});

test("rechaza todas/ninguna de las anteriores salvo excepción explícita", () => {
  const prohibida = {
    ...pregunta(0, 4),
    opciones: ["Ninguna de las anteriores", "Opción B correcta adicional", "Opción C correcta adicional", "Opción D correcta adicional"],
    correcta: 1,
  };
  const resultado = validarCalidadPregunta(prohibida, { textoOrigen: textoNormal });
  assert.equal(resultado.ok, false);
  assert.ok(resultado.motivos.includes("OPCION_PROHIBIDA"));
  const excepcion = { ...prohibida, excepcionOpcionesProhibidas: true, explicacion: "Excepción justificada: ninguna de las anteriores opciones describe el proceso." };
  assert.equal(validarCalidadPregunta(excepcion, { textoOrigen: textoNormal }).ok, true);
  const otra = {
    ...pregunta(0, 4),
    opciones: ["Todas las anteriores", "Opción B correcta adicional", "Opción C correcta adicional", "Opción D correcta adicional"],
    correcta: 1,
  };
  assert.equal(validarCalidadPregunta(otra, { textoOrigen: textoNormal }).ok, false);
});

test("valida negaciones: exige justificación y rechaza doble negación", () => {
  const negativa = {
    ...pregunta(1, 4),
    enunciado: "¿Cuál de las siguientes NO corresponde a una función del núcleo celular?",
    explicacion: "La opción B es incorrecta porque describe una función de la mitocondria.",
  };
  assert.equal(validarCalidadPregunta(negativa, { textoOrigen: textoNormal }).ok, true);
  const malJustificada = { ...negativa, explicacion: "La opción B es una afirmación verdadera." };
  const mala = validarCalidadPregunta(malJustificada, { textoOrigen: textoNormal });
  assert.equal(mala.ok, false);
  assert.ok(mala.motivos.includes("NEGACION_NO_JUSTIFICADA"));
  const doble = { ...negativa, enunciado: "¿Cuál de las siguientes NO es incorrecta sobre el núcleo?", explicacion: "La opción B no es correcta." };
  const dobleResultado = validarCalidadPregunta(doble, { textoOrigen: textoNormal });
  assert.equal(dobleResultado.ok, false);
  assert.ok(dobleResultado.motivos.includes("DOBLE_NEGACION"));
});

test("exige explicación no vacía y rechaza preguntas de opinión o desarrollo abierto", () => {
  const sinExplicacion = { ...pregunta(0, 4), explicacion: "" };
  const r1 = validarCalidadPregunta(sinExplicacion, { textoOrigen: textoNormal });
  assert.equal(r1.ok, false);
  assert.ok(r1.motivos.includes("EXPLICACION_AUSENTE"));
  const opinion = { ...pregunta(0, 4), enunciado: "En tu opinión, ¿qué opinas sobre la célula?" };
  const r2 = validarCalidadPregunta(opinion, { textoOrigen: textoNormal });
  assert.equal(r2.ok, false);
  assert.ok(r2.motivos.includes("PREGUNTA_OPINION"));
});

test("si el texto menciona una norma, exige cita en el enunciado o en la explicación", () => {
  const fuente = "Según la Ley 14/1986, de 25 de abril, General de Sanidad, el Sistema Nacional de Salud garantiza la asistencia.";
  const sinCita = { ...pregunta(0, 4), enunciado: "¿Qué garantiza el Sistema Nacional de Salud?", explicacion: "Garantiza la asistencia." };
  const r1 = validarCalidadPregunta(sinCita, { textoOrigen: fuente });
  assert.equal(r1.ok, false);
  assert.ok(r1.motivos.includes("REFERENCIA_NORMATIVA_AUSENTE"));
  const conCita = { ...sinCita, explicacion: "Según la Ley 14/1986, el Sistema Nacional de Salud garantiza la asistencia." };
  assert.equal(validarCalidadPregunta(conCita, { textoOrigen: fuente }).ok, true);
  const enEnunciado = { ...sinCita, enunciado: "Según la Ley 14/1986, ¿qué garantiza el Sistema Nacional de Salud?" };
  assert.equal(validarCalidadPregunta(enEnunciado, { textoOrigen: fuente }).ok, true);
});

test("valida y equilibra la distribución de la letra correcta en 25 y 50 preguntas", () => {
  const todasA = Array.from({ length: 25 }, () => pregunta(0, 4));
  const mala = validarCalidadTest(todasA, { opcionesPorPregunta: 4, textoOrigen: textoNormal, solicitadas: 25 });
  assert.equal(mala.ok, false);
  assert.ok(mala.motivos.includes("DISTRIBUCION_CORRECTAS"));
  const equilibradas = equilibrarCorrectas(todasA, () => 0.42);
  const distribucion = distribucionCorrectas(equilibradas, 4);
  assert.ok(Math.max(...distribucion) <= 25 / 2);
  assert.equal(distribucion.reduce((a, b) => a + b, 0), 25);
  assert.deepEqual(
    equilibradas.map((p) => p.opciones[p.correcta]),
    todasA.map((p) => p.opciones[p.correcta]),
  );
  assert.equal(validarCalidadTest(equilibradas, { opcionesPorPregunta: 4, textoOrigen: textoNormal, solicitadas: 25 }).ok, true);
  const cincuenta = equilibrarCorrectas(Array.from({ length: 50 }, () => pregunta(0, 4)), () => 0.7);
  assert.ok(Math.max(...distribucionCorrectas(cincuenta, 4)) <= 25);
});

test("detecta bloques por encabezados y reparte N de forma equilibrada", () => {
  const fuente = [
    "BLOQUE 1: CÉLULAS",
    "La célula es la unidad básica de la vida. El núcleo contiene el material genético y regula las actividades celulares. Los ribosomas sintetizan proteínas.",
    "",
    "BLOQUE 2: TEJIDOS",
    "Los tejidos están formados por células que trabajan de forma coordinada. El tejido epitelial recubre las superficies del organismo.",
  ].join("\n");
  const bloques = detectarBloques(fuente);
  assert.equal(bloques.length, 2);
  const repartidas = repartirPorBloque(25, bloques);
  assert.deepEqual(repartidas.map((b) => b.cantidad), [13, 12]);
  assert.equal(repartidas.reduce((a, b) => a + b.cantidad, 0), 25);
});

test("el motor respeta el reparto por bloques y registra la distribución", async () => {
  const fuente = [
    "BLOQUE 1: CÉLULAS",
    "La célula es la unidad básica de la vida. El núcleo contiene el material genético y regula las actividades celulares. Los ribosomas sintetizan proteínas.",
    "",
    "BLOQUE 2: TEJIDOS",
    "Los tejidos están formados por células que trabajan de forma coordinada. El tejido epitelial recubre las superficies del organismo.",
  ].join("\n");
  const pedidos: PedidoLoteIA[] = [];
  const eventos: Array<Record<string, unknown>> = [];
  const resultado = await generarExactamente({
    solicitadas: 25,
    texto: fuente,
    deadline: Date.now() + 60_000,
    log: (evento) => eventos.push(evento),
    pedirLote: async (pedido) => {
      pedidos.push(pedido);
      return {
        ok: true,
        preguntas: Array.from({ length: pedido.cantidad }, () => pregunta(sec % 4, 4)),
      };
    },
  });
  assert.equal(resultado.ok, true);
  assert.equal(resultado.preguntas.length, 25);
  assert.deepEqual(resultado.bloques.map((b) => b.preguntas), [13, 12]);
  assert.equal(pedidos.reduce((a, b) => a + b.cantidad, 0), 25);
  assert.ok(pedidos.every((p) => p.bloque === "CÉLULAS" || p.bloque === "TEJIDOS"));
  assert.ok(eventos.some((e) => e.evento === "bloques" && Array.isArray(e.distribucion)));
});

test("el motor en modo adaptado entrega N con 3 opciones y rechaza preguntas de baja calidad", async () => {
  let primera = true;
  const pedidos: PedidoLoteIA[] = [];
  const resultado = await generarExactamente({
    solicitadas: 10,
    texto: textoNormal,
    opcionesPorPregunta: 3,
    deadline: Date.now() + 60_000,
    pedirLote: async (pedido) => {
      pedidos.push(pedido);
      if (primera) {
        primera = false;
        const mala = pregunta(0, 3, {
          enunciado: "¿Cuál de las siguientes NO corresponde a una función del núcleo?",
          explicacion: "La opción B es una afirmación verdadera.",
        });
        return { ok: true, preguntas: [mala, ...Array.from({ length: Math.max(0, pedido.cantidad - 1) }, () => pregunta(sec % 3, 3))] };
      }
      return { ok: true, preguntas: Array.from({ length: pedido.cantidad }, () => pregunta(sec % 3, 3)) };
    },
  });
  assert.equal(resultado.ok, true);
  assert.equal(resultado.preguntas.length, 10);
  assert.ok(resultado.preguntas.every((p) => p.opciones.length === 3));
  assert.ok(resultado.rechazadasCalidad >= 1);
  assert.ok(resultado.preguntas.every((p) => p.explicacion && p.explicacion.trim().length > 0));
  assert.ok(pedidos.some((p) => p.cantidad === 10));
});

test("una pregunta 4/4 sin explicación o con opción prohibida no pasa la validación del test", () => {
  const buenas = Array.from({ length: 4 }, (_, indice) => pregunta(indice, 4));
  assert.equal(validarCalidadTest(buenas, { opcionesPorPregunta: 4, textoOrigen: textoNormal }).ok, true);
  const mala = [...buenas];
  mala[1] = { ...mala[1], explicacion: "" };
  assert.equal(validarCalidadTest(mala, { opcionesPorPregunta: 4, textoOrigen: textoNormal }).ok, false);
});
