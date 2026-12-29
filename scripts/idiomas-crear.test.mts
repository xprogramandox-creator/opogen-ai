import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PERFILES_POR_TIPO, TIPOS_EXAMEN } from "../lib/tipos-examen.ts";

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const idiomas = ["es", "en", "fr", "de", "it", "pt"];

test("las etiquetas de tipoExamen, perfilEstudiante y opcionesPorPregunta existen en los 6 idiomas", () => {
  const keys = [
    "optionsCount",
    "optionCount",
    "optionCountAdapted",
    "optionsHelp",
    "examType",
    "examTypeHelp",
    "studentProfile",
    "studentProfileHelp",
    ...TIPOS_EXAMEN.map((tipo) => tipo.etiqueta),
    ...Object.values(PERFILES_POR_TIPO).flat().map((perfil) => perfil.etiqueta),
  ];
  for (const idioma of idiomas) {
    const mensajes = JSON.parse(fs.readFileSync(path.join(raiz, "messages", `${idioma}.json`), "utf8"));
    const crear = mensajes.CrearTest;
    for (const key of keys) {
      assert.equal(typeof crear[key], "string", `${idioma}: falta ${key}`);
      assert.ok(crear[key].trim().length > 0, `${idioma}: ${key} está vacío`);
    }
    assert.ok(crear.errors.invalidExamType, `${idioma}: falta errors.invalidExamType`);
    assert.ok(crear.errors.invalidProfile, `${idioma}: falta errors.invalidProfile`);
  }
});
