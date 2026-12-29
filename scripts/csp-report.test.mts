import { test } from "node:test";
import assert from "node:assert/strict";
import { POST } from "../app/api/csp-report/route.ts";

function peticion(ip: string): Request {
  return new Request("http://localhost/api/csp-report", {
    method: "POST",
    headers: {
      "content-type": "application/csp-report",
      "x-real-ip": ip,
    },
    body: '{"csp-report":{"blocked-uri":"inline"}}',
  });
}

test("/api/csp-report: 60 por minuto por IP; la 61 devuelve 429 con Retry-After", async () => {
  const ip = `203.0.113.${Math.floor(Math.random() * 200) + 1}`;
  const warnOriginal = console.warn;
  let avisos = 0;
  console.warn = () => {
    avisos += 1;
  };

  try {
    for (let i = 0; i < 60; i += 1) {
      const respuesta = await POST(peticion(ip));
      assert.equal(respuesta.status, 204, `petición ${i + 1}`);
    }

    const bloqueada1 = await POST(peticion(ip));
    assert.equal(bloqueada1.status, 429);
    const retryAfter = Number(bloqueada1.headers.get("retry-after"));
    assert.ok(Number.isFinite(retryAfter) && retryAfter >= 1 && retryAfter <= 60);
    assert.equal(bloqueada1.headers.get("cache-control"), "no-store");

    const bloqueada2 = await POST(peticion(ip));
    assert.equal(bloqueada2.status, 429);

    // Solo se registran los 60 informes aceptados; las peticiones limitadas
    // no siguen escribiendo en los logs.
    assert.equal(avisos, 60);
  } finally {
    console.warn = warnOriginal;
  }
});

test("/api/csp-report: una IP distinta mantiene su propio cupo", async () => {
  const ip = `198.51.100.${Math.floor(Math.random() * 200) + 1}`;
  const warnOriginal = console.warn;
  console.warn = () => {};
  try {
    const respuesta = await POST(peticion(ip));
    assert.equal(respuesta.status, 204);
  } finally {
    console.warn = warnOriginal;
  }
});
