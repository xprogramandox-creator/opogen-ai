import { test } from "node:test";
import assert from "node:assert/strict";
import {
  enviarCorreoAvisoReactivacionPausa,
  enviarCorreoConfirmacionPausa,
  enviarCorreoDesbloqueoPausa,
  enviarCorreoReactivacionAutomaticaPausa,
} from "../lib/email.ts";

test("emails de pausa: asunto, fecha exacta y días reales en el payload de Resend", async () => {
  process.env.RESEND_API_KEY = "re_test";
  process.env.EMAIL_FROM = "OpoGen AI <test@example.com>";
  const enviados: Array<{ url: string; body: { subject: string; text: string; html: string } }> = [];
  const fetchOriginal = globalThis.fetch;
  globalThis.fetch = (async (url: string | URL | Request, init?: RequestInit) => {
    enviados.push({
      url: String(url),
      body: JSON.parse(String(init?.body ?? "{}")),
    });
    return new Response(JSON.stringify({ id: "test" }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  }) as typeof fetch;

  try {
    const inicio = "2026-06-14T22:00:00.000Z"; // 15 junio Madrid
    const fin = "2026-06-29T22:00:00.000Z"; // 30 junio Madrid
    const confirmacion = await enviarCorreoConfirmacionPausa("alumno@example.com", {
      nombre: "María R.",
      inicio,
      fin,
      dias: 15,
      fechaCaducidad: "2026-07-15T10:00:00.000Z",
    });
    assert.equal(confirmacion.enviado, true);
    assert.match(enviados[0].body.subject, /pausa/i);
    assert.match(enviados[0].body.text, /15 de junio de 2026/);
    assert.match(enviados[0].body.text, /30 de junio de 2026/);
    assert.match(enviados[0].body.text, /15 días/);

    const aviso = await enviarCorreoAvisoReactivacionPausa("alumno@example.com", {
      nombre: "María R.",
      fechaReactivacion: fin,
    });
    assert.equal(aviso.enviado, true);
    assert.match(enviados[1].body.text, /30 de junio de 2026/);
    assert.match(enviados[1].body.subject, /30 de junio de 2026/);

    const desbloqueo = await enviarCorreoDesbloqueoPausa("alumno@example.com", {
      nombre: "María R.",
      diasReales: 5,
      fechaCaducidad: "2026-06-20T10:00:00.000Z",
    });
    assert.equal(desbloqueo.enviado, true);
    assert.match(enviados[2].body.text, /5 días reales/);
    assert.match(enviados[2].body.text, /20 de junio de 2026/);

    const reactivacion = await enviarCorreoReactivacionAutomaticaPausa("alumno@example.com", {
      nombre: "María R.",
      fechaReactivacion: fin,
    });
    assert.equal(reactivacion.enviado, true);
    assert.match(enviados[3].body.text, /30 de junio de 2026/);
    assert.match(enviados[3].body.text, /activa de nuevo/);
  } finally {
    globalThis.fetch = fetchOriginal;
  }
});
