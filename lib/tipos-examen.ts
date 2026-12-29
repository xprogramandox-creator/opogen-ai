export const TIPOS_EXAMEN = [
  { id: "oposicion", etiqueta: "examTypeOposicion" },
  { id: "primaria", etiqueta: "examTypePrimaria" },
  { id: "secundaria", etiqueta: "examTypeSecundaria" },
  { id: "bachillerato", etiqueta: "examTypeBachillerato" },
  { id: "universidad_fp", etiqueta: "examTypeUniversidadFp" },
  { id: "otro", etiqueta: "examTypeOtro" },
] as const;

export type TipoExamen = (typeof TIPOS_EXAMEN)[number]["id"];

export type OpcionPerfil = {
  id: string;
  etiqueta: string;
};

export const PERFILES_POR_TIPO: Record<TipoExamen, readonly OpcionPerfil[]> = {
  oposicion: [
    { id: "principiante", etiqueta: "studentProfileBeginner" },
    { id: "intermedio", etiqueta: "studentProfileIntermediate" },
    { id: "avanzado", etiqueta: "studentProfileAdvanced" },
  ],
  primaria: [
    { id: "1_primaria", etiqueta: "studentProfilePrimaria1" },
    { id: "2_primaria", etiqueta: "studentProfilePrimaria2" },
    { id: "3_primaria", etiqueta: "studentProfilePrimaria3" },
    { id: "4_primaria", etiqueta: "studentProfilePrimaria4" },
    { id: "5_primaria", etiqueta: "studentProfilePrimaria5" },
    { id: "6_primaria", etiqueta: "studentProfilePrimaria6" },
  ],
  secundaria: [
    { id: "1_eso", etiqueta: "studentProfileEso1" },
    { id: "2_eso", etiqueta: "studentProfileEso2" },
    { id: "3_eso", etiqueta: "studentProfileEso3" },
    { id: "4_eso", etiqueta: "studentProfileEso4" },
  ],
  bachillerato: [
    { id: "1_bachillerato", etiqueta: "studentProfileBachillerato1" },
    { id: "2_bachillerato", etiqueta: "studentProfileBachillerato2" },
  ],
  universidad_fp: [
    { id: "universidad", etiqueta: "studentProfileUniversidad" },
    { id: "fp_grado_medio", etiqueta: "studentProfileFpMedio" },
    { id: "fp_grado_superior", etiqueta: "studentProfileFpSuperior" },
    { id: "posgrado", etiqueta: "studentProfilePosgrado" },
  ],
  otro: [{ id: "general", etiqueta: "studentProfileOtro" }],
};

export const PERFIL_POR_DEFECTO: Record<TipoExamen, string> = {
  oposicion: "intermedio",
  primaria: "6_primaria",
  secundaria: "3_eso",
  bachillerato: "2_bachillerato",
  universidad_fp: "universidad",
  otro: "general",
};

/** Valor de tipoEstudio (identificador interno) derivado del tipo de examen. */
export const TIPO_ESTUDIO_POR_TIPO_EXAMEN: Record<TipoExamen, string> = {
  oposicion: "oposiciones",
  primaria: "primaria",
  secundaria: "secundaria",
  bachillerato: "bachillerato",
  universidad_fp: "universidad",
  otro: "otro",
};

/** Nombre canónico usado por las reglas de edad y los prompts. */
export const TIPO_ESTUDIO_CANONICO_POR_TIPO_EXAMEN: Record<TipoExamen, string> = {
  oposicion: "Oposiciones",
  primaria: "Primaria",
  secundaria: "Secundaria",
  bachillerato: "Bachillerato",
  universidad_fp: "Universidad",
  otro: "Otro",
};

export type ResultadoParametrosExamen =
  | {
      ok: true;
      tipoExamen: TipoExamen;
      perfilEstudiante: string;
    }
  | {
      ok: false;
      codigo: "TIPO_EXAMEN_INVALIDO" | "PERFIL_INVALIDO";
      error: string;
    };

export function normalizarTipoExamen(valor: unknown): TipoExamen | null {
  if (valor === undefined || valor === null || valor === "") return "oposicion";
  if (typeof valor !== "string") return null;
  const normalizado = valor.trim().toLowerCase();
  if (!normalizado) return "oposicion";
  return TIPOS_EXAMEN.some((tipo) => tipo.id === normalizado)
    ? (normalizado as TipoExamen)
    : null;
}

export function normalizarPerfilEstudiante(
  tipoExamen: TipoExamen,
  valor: unknown,
): string | null {
  if (valor === undefined || valor === null) return PERFIL_POR_DEFECTO[tipoExamen];
  if (typeof valor !== "string") return null;
  const normalizado = valor.trim().toLowerCase();
  if (!normalizado) return PERFIL_POR_DEFECTO[tipoExamen];
  return PERFILES_POR_TIPO[tipoExamen].some((perfil) => perfil.id === normalizado)
    ? normalizado
    : null;
}

export function validarParametrosExamen(
  tipoRaw: unknown,
  perfilRaw: unknown,
): ResultadoParametrosExamen {
  const tipoExamen = normalizarTipoExamen(tipoRaw);
  if (!tipoExamen) {
    return {
      ok: false,
      codigo: "TIPO_EXAMEN_INVALIDO",
      error:
        "El tipo de examen no es válido. Usa oposicion, primaria, secundaria, bachillerato, universidad_fp u otro.",
    };
  }
  const perfilEstudiante = normalizarPerfilEstudiante(tipoExamen, perfilRaw);
  if (!perfilEstudiante) {
    return {
      ok: false,
      codigo: "PERFIL_INVALIDO",
      error:
        "El perfil del estudiante no es válido para el tipo de examen seleccionado.",
    };
  }
  return { ok: true, tipoExamen, perfilEstudiante };
}

export function esTipoExamenEducativo(tipoExamen: TipoExamen): boolean {
  return tipoExamen !== "oposicion";
}
