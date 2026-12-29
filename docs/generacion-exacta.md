# Generación exacta de N preguntas

`POST /api/generar` usa `generarExactamente()` (`lib/generacion-exacta.ts`) para
entregar siempre el número de preguntas solicitado, no una cantidad parcial.

### Configuración de opciones

- `opcionesPorPregunta` admite **4** (valor por defecto) o **3** (modo
  adaptado/discapacidad intelectual). Cualquier otro valor devuelve `400`.
- El cliente de `crear` envía la selección al endpoint y acepta preguntas de
  3 o 4 opciones. Los PDF y la normalización compartida también admiten ambas.

### Tipo de examen y perfil del estudiante

`tipoExamen` admite `oposicion` (por defecto si no se informa), `primaria`,
`secundaria`, `bachillerato`, `universidad_fp` y `otro`. Cualquier otro valor
devuelve `400 TIPO_EXAMEN_INVALIDO`.

El cliente nuevo no envía `perfilEstudiante` ni `tipoEstudio`: se derivan de
`tipoExamen`. Si un cliente antiguo los envía, se aceptan como opcionales y se
validan; la ausencia no es un error.

Valores derivados por defecto:

| `tipoExamen` | `perfilEstudiante` | `tipoEstudio` |
| --- | --- | --- |
| `oposicion` | `intermedio` | `oposiciones` |
| `primaria` | `6_primaria` | `primaria` |
| `secundaria` | `3_eso` | `secundaria` |
| `bachillerato` | `2_bachillerato` | `bachillerato` |
| `universidad_fp` | `universidad` | `universidad` |
| `otro` | `general` | `otro` |

Los perfiles permitidos si se informan dependen del tipo:

- `oposicion`: `principiante`, `intermedio`, `avanzado`.
- `primaria`: `1_primaria` ... `6_primaria`.
- `secundaria`: `1_eso` ... `4_eso`.
- `bachillerato`: `1_bachillerato`, `2_bachillerato`.
- `universidad_fp`: `universidad`, `fp_grado_medio`, `fp_grado_superior`,
  `posgrado`.
- `otro`: `general`.

Un perfil que no corresponde al tipo devuelve `400 PERFIL_INVALIDO`.

El prompt se bifurca:

- `oposicion`: mismas reglas de estilo oficial de oposiciones descritas
  abajo.
- Educación (`primaria`, `secundaria`, `bachillerato`, `universidad_fp`,
  `otro`): preguntas adaptadas al nivel, con vocabulario y dificultad
  adecuados, priorizando comprensión, aplicación y casos/problemas, sin exigir
  cita normativa salvo que la fuente sea normativa. Se mantienen distractores
  plausibles, opciones homogéneas, sin «todas/ninguna», explicación
  obligatoria y prohibición de opinión, desarrollo abierto y doble negación.

La pantalla de creación solo pide tipo de examen, idioma, número de preguntas y
opciones por pregunta; los antiguos selectores de perfil del estudiante y tipo
de estudio ya no se muestran. Las etiquetas están traducidas en los seis
idiomas.

## Proveedores

- Orden principal: **DeepSeek**.
- Fallback: **Gemini**.
- No hay otros proveedores de generación de preguntas.

## Flujo normal

1. Se validan las preguntas ya aportadas por el cliente y se descartan
   duplicados.
2. Mientras faltan preguntas se piden lotes de tamaño `min(faltan, 10)`.
3. Cada lote va primero a DeepSeek. Si falla o devuelve menos de lo pedido,
   Gemini recibe únicamente el hueco restante de ese lote.
4. Todos los enunciados ya aceptados se envían como lista de evitados para no
   repetir preguntas entre lotes.
5. Cada respuesta se valida: enunciado, 3 o 4 opciones distintas según la
   configuración, una correcta, sin duplicados exactos ni casi duplicados
   (Jaccard >= 0,7) y con las reglas de calidad oficiales.
6. El prompt pide expresamente exactamente X preguntas y un array JSON con X
   elementos. DeepSeek usa `response_format: json_object`; Gemini usa
   `responseMimeType: application/json`.
7. Si el proveedor devuelve `finishReason`/`finish_reason` de corte por tokens
   (`length` o `MAX_TOKENS`), se reduce el tamaño del siguiente lote y se
   continúa.

## Calidad y estilo oficial

El prompt oficial (activo en los tests normales; no en Arcade ni Kids) pide:

- enunciados directos, autónomos y factuales, con la referencia normativa
  cuando el apunte la cita;
- un único hecho por pregunta y negativas controladas (la explicación debe
  justificar la opción que NO cumple);
- distractores plausibles, homogéneos en longitud y categoría, sin opciones
  absurdas ni «todas/ninguna de las anteriores» (salvo
  `excepcionOpcionesProhibidas: true` justificada);
- sin preguntas de opinión, desarrollo abierto ni doble negación;
- explicación breve de 1-2 frases en todas las preguntas;
- variación equilibrada de la letra correcta.

El validador (`lib/calidad-preguntas.ts`) rechaza y obliga a regenerar una
pregunta si:

- no tiene exactamente 3 o 4 opciones según la configuración;
- una opción supera en más del 40 % a la más corta;
- contiene una opción prohibida sin excepción explícita;
- el enunciado es negativo y la explicación no justifica la negación;
- hay doble negación, opinión o desarrollo abierto;
- falta la explicación;
- el texto de origen cita una ley/artículo y la pregunta y la explicación no
  incluyen ninguna referencia normativa.

Al final del test se comprueba la distribución de respuestas correctas y se
equilibra la posición de la correcta entre las letras, sin cambiar qué opción
es la correcta.

## Sin muletillas de fuente y sin marcadores del parser

Todos los prompts de examen (oposición y educación) prohíben fórmulas como
«Según el texto», «De acuerdo con el material», «Conforme al texto»,
«Atendiendo al texto», «Según las referencias bibliográficas facilitadas» o
«Tal y como se indica en el texto». La pregunta debe formular directamente el
concepto, hecho o norma; la referencia legal solo se integra cuando forma
parte esencial del hecho evaluado. El validador rechaza la pregunta y obliga a
regenerarla si detecta estas muletillas.

`limpiarMarcadoresFuente()` elimina marcas internas como `--- DOCUMENTO 1 ---`,
`===== Page 1 =====` o `P1-H0-C0` antes de enviar el texto a la IA y antes de
cualquier generación local. El validador rechaza además enunciados con `---`,
`DOCUMENTO`, `PAGE`, `=====` o coordenadas del parser, y opciones demasiado
cortas, siglas aleatorias o con marcadores.

El cloze determinista de emergencia ya no inventa variantes de palabras: solo
usa frases completas (al menos 6 palabras, sin símbolos raros) y opciones que
son palabras reales del texto. Si no hay material suficiente, no devuelve
preguntas corruptas: el endpoint responde `503` reintentable y no guarda ni
descuenta el test.

## Bloques temáticos

`detectarBloques()` reconoce encabezados Markdown, líneas `BLOQUE/TEMA/UNIDAD`
y nombres de bloques habituales (Constitución, Estatuto CLM, Sanitario,
Estatuto Marco, Prevención, Funciones del celador), además de párrafos
etiquetados. Las N preguntas se reparten de forma equilibrada entre los
bloques detectados. Cada lote incluye su bloque en el log `[GenerarExacto]` y
la distribución final aparece en los eventos `bloques`/`fin`.

## Límites y emergencia

- Hasta 15 intentos de IA en el bucle normal.
- Fecha límite normal: 50 s; la fase de emergencia tiene hasta 6 s
  adicionales para llamadas de IA. Después se usa la reserva local, que es
  inmediata.
- Emergencia A: pedir a la IA variantes nuevas a partir de las preguntas ya
  generadas.
- Emergencia B: dividir el texto en fragmentos y pedir una pregunta por
  fragmento.
- Emergencia C: `crearPreguntasReserva()` construye preguntas cloze válidas y
  únicas a partir de frases y términos reales del texto, sin depender de la IA.
  Mientras el texto tenga material léxico suficiente, se alcanza N incluso si
  ambos proveedores fallan.

## Contadores y respuesta

- Un test solo se considera completado si tiene exactamente N preguntas.
- Los límites diarios, usos de invitado, estadísticas y créditos se registran
  **después** de comprobar que el test está completo.
- Si después de todas las pasadas no se alcanza N (por ejemplo, texto sin
  material léxico suficiente), se devuelve `503` con `codigo: "IA_ERROR"` y
  `reintentable: true`, sin guardar ni descontar nada. No se devuelve nunca un
  test parcial como éxito.
- El cliente de `crear` espera hasta 75 s para permitir la recuperación del
  servidor.

## Logs internos

Los eventos del motor se registran en servidor con el prefijo
`[GenerarExacto]` e incluyen: proveedor, fase, intento, cantidad pedida,
recibidas, aceptadas, faltan antes/después, `finishReason` y causa de error.
No se muestran al usuario.

## Pruebas

```bash
npm run test:generacion
```

Incluye 25 solicitadas con 22 de DeepSeek, 50 en lotes de 10, fallo de
DeepSeek con hueco completado por Gemini, devoluciones parciales repetidas con
reserva de emergencia, duplicados entre lotes, reducción por `finishReason`,
caída total y ausencia de referencias al proveedor eliminado.

Incluye también las pruebas de `scripts/calidad-preguntas.test.mts` sobre
opciones 3/4, homogeneidad, opciones prohibidas, negaciones, referencias
normativas, explicaciones, distribución de letras y reparto por bloques.
