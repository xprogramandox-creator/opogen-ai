import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  crearPreguntasReserva,
  esPreguntaValida,
  generarExactamente,
  type PedidoLoteIA,
  type PreguntaGenerada,
  type ResultadoLoteIA,
} from "../lib/generacion-exacta.ts";

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const textoPrueba =
  "La fotosíntesis transforma la energía solar en energía química. La célula es la unidad básica de la vida. " +
  "Los cloroplastos contienen clorofila y participan en la fotosíntesis. Las mitocondrias producen energía para la célula. " +
  "El núcleo contiene el material genético y regula las actividades celulares. Los ribosomas sintetizan proteínas. " +
  "La membrana plasmática controla el intercambio de sustancias con el exterior. El aparato de Golgi modifica y empaqueta proteínas.";

function letras(n: number): string {
  let valor = n;
  let salida = "";
  do {
    salida = String.fromCharCode(97 + (valor % 26)) + salida;
    valor = Math.floor(valor / 26);
  } while (valor > 0);
  return salida.padStart(4, "a");
}

let secuencia = 0;
function pregunta(nueva?: number): PreguntaGenerada {
  const id = nueva ?? ++secuencia;
  const token = letras(id + 101);
  return {
    enunciado: `Pregunta ${id} sobre el concepto ${token} del material`,
    opciones: [
      `Opción ${token} A`,
      `Opción ${token} B`,
      `Opción ${token} C`,
      `Opción ${token} D`,
    ],
    correcta: id % 4,
    explicacion: `Explicación breve ${token}.`,
  };
}

function lote(pedido: PedidoLoteIA, cantidad = pedido.cantidad): ResultadoLoteIA {
  return {
    ok: true,
    preguntas: Array.from({ length: Math.max(0, cantidad) }, () => pregunta()),
  };
}

function opcionesBase(pedirLote: (pedido: PedidoLoteIA) => Promise<ResultadoLoteIA>, solicitadas: number, extra = {}) {
  return {
    solicitadas,
    texto: textoPrueba,
    deadline: Date.now() + 60_000,
    pedirLote,
    ...extra,
  };
}

test("25 solicitadas: DeepSeek devuelve 22 en total y la recuperación llega a 25 exactas", async () => {
  let restantesDeepSeek = 22;
  const peticiones: PedidoLoteIA[] = [];
  const resultado = await generarExactamente(
    opcionesBase(async (pedido) => {
      peticiones.push(pedido);
      if (pedido.proveedor === "DeepSeek") {
        const cantidad = Math.min(pedido.cantidad, restantesDeepSeek);
        restantesDeepSeek -= cantidad;
        return lote(pedido, cantidad);
      }
      return lote(pedido);
    }, 25),
  );
  assert.equal(resultado.ok, true);
  assert.equal(resultado.preguntas.length, 25);
  assert.equal(new Set(resultado.preguntas.map((p) => p.enunciado)).size, 25);
  assert.ok(resultado.preguntas.every(esPreguntaValida));
  assert.equal(resultado.usadasEmergencia, false);
  assert.ok(peticiones.some((p) => p.proveedor === "Gemini" && p.cantidad === 3));
});

test("50 solicitadas se piden en lotes de 10 como máximo", async () => {
  const peticiones: PedidoLoteIA[] = [];
  const resultado = await generarExactamente(
    opcionesBase(async (pedido) => {
      peticiones.push(pedido);
      return lote(pedido);
    }, 50),
  );
  assert.equal(resultado.ok, true);
  assert.equal(resultado.preguntas.length, 50);
  assert.equal(new Set(resultado.preguntas.map((p) => p.enunciado)).size, 50);
  assert.ok(peticiones.length > 0);
  assert.ok(peticiones.every((p) => p.cantidad >= 1 && p.cantidad <= 10));
  assert.equal(Math.max(...peticiones.map((p) => p.cantidad)), 10);
});

test("DeepSeek falla en un lote y Gemini completa el hueco en ese mismo lote", async () => {
  let llamadasDeepSeek = 0;
  const peticiones: PedidoLoteIA[] = [];
  const resultado = await generarExactamente(
    opcionesBase(async (pedido) => {
      peticiones.push(pedido);
      if (pedido.proveedor === "DeepSeek") {
        llamadasDeepSeek += 1;
        if (llamadasDeepSeek === 2) {
          return { ok: false, preguntas: [], error: "DeepSeek 503 simulado" };
        }
        return lote(pedido);
      }
      return lote(pedido);
    }, 30),
  );
  assert.equal(resultado.ok, true);
  assert.equal(resultado.preguntas.length, 30);
  assert.equal(new Set(resultado.preguntas.map((p) => p.enunciado)).size, 30);
  assert.ok(peticiones.some((p) => p.proveedor === "Gemini" && p.fase === "normal" && p.cantidad === 10));
  assert.ok(resultado.solicitudes.some((s) => s.proveedor === "DeepSeek" && s.error?.includes("503")));
});

test("ambas IA devuelven menos en varios intentos: bucle y reserva determinista llegan a 25", async () => {
  let intentosNormales = 0;
  const resultado = await generarExactamente(
    opcionesBase(async (pedido) => {
      if (pedido.fase !== "normal") return { ok: false, preguntas: [], error: "IA de emergencia caída" };
      intentosNormales += 1;
      if (intentosNormales > 6) return { ok: false, preguntas: [], error: "Presupuesto de prueba agotado" };
      if (pedido.proveedor === "DeepSeek") return lote(pedido, Math.min(2, pedido.cantidad));
      return lote(pedido, Math.min(1, pedido.cantidad));
    }, 25, { maxIntentos: 6 }),
  );
  assert.equal(resultado.ok, true);
  assert.equal(resultado.preguntas.length, 25);
  assert.equal(new Set(resultado.preguntas.map((p) => p.enunciado)).size, 25);
  assert.equal(resultado.usadasEmergencia, true);
  assert.ok(resultado.preguntas.every(esPreguntaValida));
  assert.ok(resultado.preguntas.some((p) => p.enunciado.includes("_____")));
});

test("duplicados entre lotes se descartan y se regeneran hasta N", async () => {
  let primeraRespuesta: PreguntaGenerada[] | null = null;
  const peticiones: PedidoLoteIA[] = [];
  const resultado = await generarExactamente(
    opcionesBase(async (pedido) => {
      peticiones.push(pedido);
      if (pedido.proveedor === "DeepSeek") {
        if (!primeraRespuesta) {
          primeraRespuesta = Array.from({ length: pedido.cantidad }, () => pregunta());
          return { ok: true, preguntas: primeraRespuesta };
        }
        // Reenvía las primeras 3 ya generadas y añade nuevas válidas.
        return { ok: true, preguntas: [...primeraRespuesta.slice(0, 3), ...Array.from({ length: 2 }, () => pregunta())] };
      }
      return lote(pedido);
    }, 15),
  );
  assert.equal(resultado.ok, true);
  assert.equal(resultado.preguntas.length, 15);
  assert.equal(new Set(resultado.preguntas.map((p) => p.enunciado)).size, 15);
  assert.ok(peticiones.length > 0);
  assert.ok(resultado.solicitudes.some((s) => s.recibidas > s.aceptadas));
});

test("finishReason length reduce el siguiente lote y Gemini completa el hueco", async () => {
  const peticiones: PedidoLoteIA[] = [];
  let primera = true;
  const resultado = await generarExactamente(
    opcionesBase(async (pedido) => {
      peticiones.push(pedido);
      if (pedido.proveedor === "DeepSeek" && primera) {
        primera = false;
        return { ...lote(pedido, 5), finishReason: "length", truncado: true };
      }
      return lote(pedido);
    }, 20),
  );
  assert.equal(resultado.ok, true);
  assert.equal(resultado.preguntas.length, 20);
  const deepSeekDespues = peticiones.filter((p) => p.proveedor === "DeepSeek").slice(1);
  assert.ok(deepSeekDespues.length > 0);
  assert.ok(deepSeekDespues.every((p) => p.cantidad <= 5));
  assert.ok(peticiones.some((p) => p.proveedor === "Gemini" && p.cantidad === 5));
});

test("caída total: con texto suficiente la reserva local entrega N exactas sin IA", async () => {
  const resultado = await generarExactamente(
    opcionesBase(async () => ({ ok: false, preguntas: [], error: "Ambos proveedores no disponibles" }),
      30,
      { maxIntentos: 2 },
    ),
  );
  assert.equal(resultado.ok, true);
  assert.equal(resultado.preguntas.length, 30);
  assert.equal(new Set(resultado.preguntas.map((p) => p.enunciado)).size, 30);
  assert.ok(resultado.preguntas.every(esPreguntaValida));
  assert.equal(resultado.usadasEmergencia, true);
  assert.ok(resultado.solicitudes.every((s) => typeof s.error === "string"));
});

test("si no hay material utilizable, no devuelve un test incompleto como éxito", async () => {
  const resultado = await generarExactamente({
    solicitadas: 20,
    texto: "",
    maxIntentos: 1,
    deadline: Date.now() + 1000,
    pedirLote: async () => ({ ok: false, preguntas: [], error: "IA caída" }),
  });
  assert.equal(resultado.ok, false);
  assert.ok(resultado.preguntas.length < 20);
});

test("la reserva determinista genera preguntas válidas y sin duplicados aunque la IA falle", () => {
  const reserva = crearPreguntasReserva(textoPrueba, [], 60);
  assert.equal(reserva.length, 60);
  assert.equal(new Set(reserva.map((p) => p.enunciado)).size, 60);
  assert.ok(reserva.every(esPreguntaValida));
});

test("no queda ninguna referencia a Groq en el código ni en .env.example", () => {
  const archivos: string[] = [path.join(raiz, ".env.example")];
  function recorrer(dir: string) {
    for (const entrada of fs.readdirSync(dir, { withFileTypes: true })) {
      if (entrada.name === "node_modules" || entrada.name.startsWith(".")) continue;
      const ruta = path.join(dir, entrada.name);
      if (entrada.isDirectory()) recorrer(ruta);
      else if (/\.(ts|tsx|js|mjs|md)$/.test(entrada.name)) archivos.push(ruta);
    }
  }
  for (const dir of ["app", "lib", "components", "docs"]) recorrer(path.join(raiz, dir));
  const sospechosos = archivos.filter((archivo) => /\bgroq\b|GROQ_API_KEY|GROQ_MODEL/i.test(fs.readFileSync(archivo, "utf8")));
  assert.deepEqual(sospechosos, []);
});
