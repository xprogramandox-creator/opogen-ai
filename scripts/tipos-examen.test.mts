import { test } from "node:test";
import assert from "node:assert/strict";
import {
  PERFIL_POR_DEFECTO,
  PERFILES_POR_TIPO,
  TIPO_ESTUDIO_CANONICO_POR_TIPO_EXAMEN,
  TIPO_ESTUDIO_POR_TIPO_EXAMEN,
  TIPOS_EXAMEN,
  esTipoExamenEducativo,
  normalizarPerfilEstudiante,
  normalizarTipoExamen,
  validarParametrosExamen,
} from "../lib/tipos-examen.ts";
import { esFuenteNormativa, distribucionCorrectas, validarCalidadPregunta } from "../lib/calidad-preguntas.ts";
import { generarExactamente, type PedidoLoteIA, type PreguntaGenerada } from "../lib/generacion-exacta.ts";

let sec = 0;
function claveUnica(): string {
  sec += 1;
  return Array.from(String(sec * 9973))
    .map((d) => String.fromCharCode(97 + Number(d)))
    .join("");
}

function pregunta(nOpciones = 4, indice = 0, extra: Partial<PreguntaGenerada> = {}): PreguntaGenerada {
  const t = `q${String(sec + 1).padStart(4, "0")}`;
  sec += 1;
  const opciones = ["A", "B", "C", "D"].slice(0, nOpciones).map((letra) => `Opción ${t} ${letra}`);
  return {
    enunciado: `Concepto ${t} ${claveUnica()}`,
    opciones,
    correcta: indice % nOpciones,
    explicacion: "La opción correcta se deduce de la información del texto.",
    ...extra,
  };
}

test("parámetros por defecto y validación de tipoExamen", () => {
  const porDefecto = validarParametrosExamen(undefined, undefined);
  assert.deepEqual(porDefecto, { ok: true, tipoExamen: "oposicion", perfilEstudiante: "intermedio" });
  const invalido = validarParametrosExamen("universidad", undefined);
  assert.equal(invalido.ok, false);
  if (!invalido.ok) assert.equal(invalido.codigo, "TIPO_EXAMEN_INVALIDO");
  assert.equal(normalizarTipoExamen("otro"), "otro");
  assert.equal(normalizarTipoExamen("NO_EXISTE"), null);
  assert.equal(TIPOS_EXAMEN.length, 6);
  assert.equal(esTipoExamenEducativo("secundaria"), true);
  assert.equal(esTipoExamenEducativo("oposicion"), false);
});

test("valores derivados por tipoExamen cuando el cliente no envía tipoEstudio ni perfil", () => {
  const esperado = {
    oposicion: { perfil: "intermedio", tipoEstudio: "oposiciones", canonico: "Oposiciones" },
    primaria: { perfil: "6_primaria", tipoEstudio: "primaria", canonico: "Primaria" },
    secundaria: { perfil: "3_eso", tipoEstudio: "secundaria", canonico: "Secundaria" },
    bachillerato: { perfil: "2_bachillerato", tipoEstudio: "bachillerato", canonico: "Bachillerato" },
    universidad_fp: { perfil: "universidad", tipoEstudio: "universidad", canonico: "Universidad" },
    otro: { perfil: "general", tipoEstudio: "otro", canonico: "Otro" },
  } as const;
  for (const tipo of TIPOS_EXAMEN) {
    const resultado = validarParametrosExamen(tipo.id, undefined);
    assert.equal(resultado.ok, true);
    if (resultado.ok) assert.equal(resultado.perfilEstudiante, esperado[tipo.id].perfil);
    assert.equal(PERFIL_POR_DEFECTO[tipo.id], esperado[tipo.id].perfil);
    assert.equal(TIPO_ESTUDIO_POR_TIPO_EXAMEN[tipo.id], esperado[tipo.id].tipoEstudio);
    assert.equal(TIPO_ESTUDIO_CANONICO_POR_TIPO_EXAMEN[tipo.id], esperado[tipo.id].canonico);
  }
});

test("perfilEstudiante por defecto y rechazo de perfiles incoherentes", () => {
  assert.equal(PERFIL_POR_DEFECTO.primaria, "6_primaria");
  assert.equal(normalizarPerfilEstudiante("secundaria", undefined), "3_eso");
  const primaria = validarParametrosExamen("primaria", "6_primaria");
  assert.equal(primaria.ok, true);
  if (primaria.ok) assert.equal(primaria.perfilEstudiante, "6_primaria");
  const secundaria = validarParametrosExamen("secundaria", "3_eso");
  assert.equal(secundaria.ok, true);
  const incoherente = validarParametrosExamen("primaria", "3_eso");
  assert.equal(incoherente.ok, false);
  if (!incoherente.ok) assert.equal(incoherente.codigo, "PERFIL_INVALIDO");
  const noExiste = validarParametrosExamen("oposicion", "experto");
  assert.equal(noExiste.ok, false);
  if (!noExiste.ok) assert.equal(noExiste.codigo, "PERFIL_INVALIDO");
  assert.equal(PERFILES_POR_TIPO.secundaria.length, 4);
  assert.equal(PERFILES_POR_TIPO.oposicion.length, 3);
});

test("fuente educativa no normativa no exige cita legal", () => {
  const texto = "La célula es la unidad básica de la vida. Las mitocondrias producen energía para la célula. Los ribosomas sintetizan proteínas.";
  assert.equal(esFuenteNormativa(texto), false);
  const preguntaSinCita = {
    enunciado: "¿Qué orgánulo produce energía para la célula?",
    opciones: ["Opción A", "Opción B", "Opción C", "Opción D"],
    correcta: 0,
    explicacion: "La mitocondria produce energía para la célula según el texto.",
  };
  const resultado = validarCalidadPregunta(preguntaSinCita, {
    opcionesPorPregunta: 4,
    textoOrigen: texto,
    exigirReferenciaNormativa: false,
  });
  assert.equal(resultado.ok, true);
  const fuenteLegal = "La Ley 14/1986 regula el Sistema Nacional de Salud.";
  assert.equal(esFuenteNormativa(fuenteLegal), true);
  const sinCita = validarCalidadPregunta(preguntaSinCita, {
    opcionesPorPregunta: 4,
    textoOrigen: fuenteLegal,
    exigirReferenciaNormativa: true,
  });
  assert.equal(sinCita.ok, false);
  assert.ok(sinCita.motivos.includes("REFERENCIA_NORMATIVA_AUSENTE"));
});

test("secundaria 3º ESO: N exactas, conceptuales/aplicadas, sin cita legal obligatoria y distribución equilibrada", async () => {
  const texto = "La célula es la unidad básica de la vida. Las mitocondrias producen energía para la célula. Los ribosomas sintetizan proteínas. La membrana plasmática controla el intercambio de sustancias con el exterior.";
  const pedidos: PedidoLoteIA[] = [];
  const eventos: Array<Record<string, unknown>> = [];
  const resultado = await generarExactamente({
    solicitadas: 12,
    texto,
    tipoExamen: "secundaria",
    perfilEstudiante: "3_eso",
    opcionesPorPregunta: 4,
    exigirReferenciaNormativa: esFuenteNormativa(texto),
    deadline: Date.now() + 60_000,
    log: (evento) => eventos.push(evento),
    pedirLote: async (pedido) => {
      pedidos.push(pedido);
      return { ok: true, preguntas: Array.from({ length: pedido.cantidad }, () => pregunta(4, sec % 4)) };
    },
  });
  assert.equal(resultado.ok, true);
  assert.equal(resultado.preguntas.length, 12);
  assert.ok(resultado.preguntas.every((p) => p.opciones.length === 4));
  assert.ok(resultado.preguntas.every((p) => p.explicacion && p.explicacion.length > 0));
  assert.equal(new Set(resultado.preguntas.map((p) => p.enunciado)).size, 12);
  assert.ok(resultado.preguntas.every((p) => !/\b(?:Ley|artículo|Constitución|Estatuto)\b/i.test(`${p.enunciado} ${p.explicacion}`)));
  assert.ok(Math.max(...distribucionCorrectas(resultado.preguntas, 4)) <= 12 / 2);
  assert.ok(eventos.some((e) => e.evento === "inicio" && e.tipoExamen === "secundaria" && e.perfilEstudiante === "3_eso"));
  assert.ok(eventos.some((e) => e.evento === "fin" && e.tipoExamen === "secundaria" && e.perfilEstudiante === "3_eso"));
  assert.ok(pedidos.length > 0);
});

test("primaria 6º con 3 opciones: N exactas, opciones cortas y homogéneas, sin prohibidas", async () => {
  const texto = "Las plantas fabrican su alimento mediante la fotosíntesis. Las raíces absorben agua y sales minerales del suelo. Las hojas captan la luz solar. Las flores producen semillas y frutos.";
  const resultado = await generarExactamente({
    solicitadas: 10,
    texto,
    tipoExamen: "primaria",
    perfilEstudiante: "6_primaria",
    opcionesPorPregunta: 3,
    deadline: Date.now() + 60_000,
    pedirLote: async (pedido) => ({
      ok: true,
      preguntas: Array.from({ length: pedido.cantidad }, () => pregunta(3, sec % 3)),
    }),
  });
  assert.equal(resultado.ok, true);
  assert.equal(resultado.preguntas.length, 10);
  assert.ok(resultado.preguntas.every((p) => p.opciones.length === 3));
  assert.ok(resultado.preguntas.every((p) => p.opciones.every((o) => o.length <= 40)));
  assert.ok(resultado.preguntas.every((p) => {
    const ls = p.opciones.map((o) => o.length);
    return Math.max(...ls) <= Math.min(...ls) * 1.4;
  }));
  assert.ok(resultado.preguntas.every((p) => p.opciones.every((o) => !/(todas|ninguna)\s+(las|de las)/i.test(o))));
  assert.ok(Math.max(...distribucionCorrectas(resultado.preguntas, 3)) <= 10 / 2);
  assert.equal(new Set(resultado.preguntas.map((p) => p.enunciado)).size, 10);
});
