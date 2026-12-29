# Generación exacta de N preguntas

`POST /api/generar` usa `generarExactamente()` (`lib/generacion-exacta.ts`) para
entregar siempre el número de preguntas solicitado, no una cantidad parcial.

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
5. Cada respuesta se valida: enunciado, 4 opciones distintas, una correcta y
   sin duplicados exactos ni casi duplicados (Jaccard >= 0,7).
6. El prompt pide expresamente exactamente X preguntas y un array JSON con X
   elementos. DeepSeek usa `response_format: json_object`; Gemini usa
   `responseMimeType: application/json`.
7. Si el proveedor devuelve `finishReason`/`finish_reason` de corte por tokens
   (`length` o `MAX_TOKENS`), se reduce el tamaño del siguiente lote y se
   continúa.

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
