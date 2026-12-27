import { test } from "node:test";
import assert from "node:assert/strict";
import {
  evaluarDesbloqueoPausa,
  evaluarSolicitudPausa,
  fechaHoraMadridAUtc,
  pausaEfectiva,
  pausaProgramada,
  totalesPausasPlan,
  type DatosPausaUsuario,
} from "../lib/pausas-reglas.ts";

const AHORA = new Date("2026-06-01T10:00:00.000Z"); // 12:00 en Madrid

function usuarioSemestral(extra: Partial<DatosPausaUsuario> = {}): DatosPausaUsuario {
  return {
    planContratado: "semestral",
    fechaCaducidad: "2026-06-20T10:00:00.000Z",
    pausasUsadas: 0,
    pausaActiva: false,
    ...extra,
  };
}

function usuarioAnual(extra: Partial<DatosPausaUsuario> = {}): DatosPausaUsuario {
  return {
    planContratado: "anual",
    fechaCaducidad: "2026-12-01T10:00:00.000Z",
    pausasUsadas: 0,
    pausaActiva: false,
    ...extra,
  };
}

test("plan mensual y freemium no pueden pausar", () => {
  assert.deepEqual(
    evaluarSolicitudPausa(
      { ...usuarioSemestral(), planContratado: "mensual" },
      { inicio: "2026-06-01", fin: "2026-06-02", ahora: AHORA },
    ),
    { ok: false, codigo: "PLAN_NO_PAUSABLE" },
  );
  assert.equal(totalesPausasPlan("mensual"), 0);
});

test("semestral: una pausa de 1 a 30 días y extensión de caducidad", () => {
  const resultado = evaluarSolicitudPausa(usuarioSemestral(), {
    inicio: "2026-06-01",
    fin: "2026-06-16",
    ahora: AHORA,
  });
  assert.equal(resultado.ok, true);
  if (!resultado.ok) return;
  assert.equal(resultado.tipo, "semestral");
  assert.equal(resultado.dias, 15);
  assert.equal(resultado.pausasConsumidas, 1);
  assert.equal(resultado.pausasRestantesDespues, 0);
  assert.equal(resultado.fechaCaducidadNueva, "2026-07-05T10:00:00.000Z");

  const segundo = evaluarSolicitudPausa(
    usuarioSemestral({ pausasUsadas: 1 }),
    { inicio: "2026-06-01", fin: "2026-06-02", ahora: AHORA },
  );
  assert.equal(segundo.ok, false);
  if (!segundo.ok) assert.equal(segundo.codigo, "SIN_PAUSAS");
});

test("reloj congelado: semestral con 10 días restantes puede pausar 28 días", () => {
  const usuario = usuarioSemestral({
    fechaCaducidad: "2026-06-11T10:00:00.000Z", // quedan 10 días desde el 1 de junio
  });
  const resultado = evaluarSolicitudPausa(usuario, {
    inicio: "2026-06-01",
    fin: "2026-06-29",
    ahora: AHORA,
  });
  assert.equal(resultado.ok, true);
  if (!resultado.ok) return;
  assert.equal(resultado.tipo, "semestral");
  assert.equal(resultado.dias, 28);
  assert.equal(resultado.fechaCaducidadNueva, "2026-07-09T10:00:00.000Z");
  assert.equal(resultado.extensionInmediata, true);
});

test("semestral: sigue limitado a 30 días por el máximo del plan", () => {
  const demasiado = evaluarSolicitudPausa(
    usuarioSemestral({ fechaCaducidad: "2026-06-20T10:00:00.000Z" }),
    { inicio: "2026-06-01", fin: "2026-07-02", ahora: AHORA },
  );
  assert.equal(demasiado.ok, false);
  if (!demasiado.ok) {
    assert.equal(demasiado.codigo, "PAUSA_MAXIMA");
    assert.equal(demasiado.maximoDias, 30);
  }
});

test("anual A: dos pausas de hasta 30 días, cada una consume una", () => {
  const primera = evaluarSolicitudPausa(usuarioAnual(), {
    inicio: "2026-06-01",
    fin: "2026-06-16",
    ahora: AHORA,
  });
  assert.equal(primera.ok, true);
  if (!primera.ok) return;
  assert.equal(primera.tipo, "A");
  assert.equal(primera.pausasRestantesDespues, 1);

  const segunda = evaluarSolicitudPausa(
    usuarioAnual({
      pausasUsadas: 1,
      fechaCaducidad: "2026-12-16T10:00:00.000Z",
    }),
    { inicio: "2026-07-01", fin: "2026-07-31", ahora: AHORA },
  );
  assert.equal(segunda.ok, true);
  if (segunda.ok) {
    assert.equal(segunda.tipo, "A");
    assert.equal(segunda.dias, 30);
    assert.equal(segunda.pausasConsumidas, 1);
    assert.equal(segunda.pausasRestantesDespues, 0);
  }
});

test("anual B: 31-60 días consume las dos pausas; menos de 31 es A", () => {
  const b = evaluarSolicitudPausa(usuarioAnual(), {
    inicio: "2026-06-01",
    fin: "2026-07-16",
    ahora: AHORA,
  });
  assert.equal(b.ok, true);
  if (b.ok) {
    assert.equal(b.tipo, "B");
    assert.equal(b.dias, 45);
    assert.equal(b.pausasConsumidas, 2);
    assert.equal(b.pausasRestantesDespues, 0);
  }

  const a = evaluarSolicitudPausa(usuarioAnual(), {
    inicio: "2026-06-01",
    fin: "2026-06-30",
    ahora: AHORA,
  });
  assert.equal(a.ok, true);
  if (a.ok) {
    assert.equal(a.tipo, "A");
    assert.equal(a.pausasConsumidas, 1);
  }

  const sesenta = evaluarSolicitudPausa(usuarioAnual(), {
    inicio: "2026-06-01",
    fin: "2026-07-31",
    ahora: AHORA,
  });
  assert.equal(sesenta.ok, true);
  if (sesenta.ok) {
    assert.equal(sesenta.tipo, "B");
    assert.equal(sesenta.dias, 60);
  }

  const sesentaYUno = evaluarSolicitudPausa(usuarioAnual(), {
    inicio: "2026-06-01",
    fin: "2026-08-01",
    ahora: AHORA,
  });
  assert.equal(sesentaYUno.ok, false);
  if (!sesentaYUno.ok) {
    assert.equal(sesentaYUno.codigo, "PAUSA_MAXIMA");
    assert.equal(sesentaYUno.maximoDias, 60);
  }
});

test("anual B: no disponible con una sola pausa restante y redirige a A", () => {
  const resultado = evaluarSolicitudPausa(
    usuarioAnual({ pausasUsadas: 1 }),
    { inicio: "2026-06-01", fin: "2026-07-02", ahora: AHORA },
  );
  assert.equal(resultado.ok, false);
  if (!resultado.ok) {
    assert.equal(resultado.codigo, "OPCION_B_NO_DISPONIBLE");
    assert.equal(resultado.maximoDias, 30);
    assert.equal(resultado.tipoSugerido, "A");
  }
});

test("reloj congelado: anual B también se concede con solo 10 días restantes", () => {
  const resultado = evaluarSolicitudPausa(
    usuarioAnual({ fechaCaducidad: "2026-06-11T10:00:00.000Z" }),
    { inicio: "2026-06-01", fin: "2026-07-16", ahora: AHORA },
  );
  assert.equal(resultado.ok, true);
  if (!resultado.ok) return;
  assert.equal(resultado.tipo, "B");
  assert.equal(resultado.dias, 45);
  assert.equal(resultado.fechaCaducidadNueva, "2026-07-26T10:00:00.000Z");
});

test("inicio futuro: no se extiende la caducidad hasta que la pausa empieza", () => {
  const resultado = evaluarSolicitudPausa(
    usuarioSemestral({ fechaCaducidad: "2026-06-20T10:00:00.000Z" }),
    { inicio: "2026-06-05", fin: "2026-06-19", ahora: AHORA },
  );
  assert.equal(resultado.ok, true);
  if (!resultado.ok) return;
  assert.equal(resultado.extensionInmediata, false);
  assert.equal(resultado.fechaCaducidadNueva, "2026-07-04T10:00:00.000Z");

  const desbloqueoAntesDeEmpezar = evaluarDesbloqueoPausa(
    usuarioSemestral({
      pausasUsadas: 1,
      pausaActiva: true,
      pausaInicio: resultado.inicio,
      pausaFin: resultado.fin,
      pausaDiasSolicitados: 14,
      pausaExtensionAplicada: false,
      fechaCaducidad: "2026-06-20T10:00:00.000Z",
    }),
    AHORA,
  );
  assert.equal(desbloqueoAntesDeEmpezar.ok, true);
  if (desbloqueoAntesDeEmpezar.ok) {
    assert.equal(desbloqueoAntesDeEmpezar.diasReales, 0);
    assert.equal(
      desbloqueoAntesDeEmpezar.fechaCaducidadNueva,
      "2026-06-20T10:00:00.000Z",
    );
  }
});

test("fechas: fin exclusivo, no pasadas, no iguales y soporte de zona horaria", () => {
  assert.equal(fechaHoraMadridAUtc("2026-06-16"), "2026-06-15T22:00:00.000Z");
  assert.equal(fechaHoraMadridAUtc("2026-01-16"), "2026-01-15T23:00:00.000Z");

  const pasada = evaluarSolicitudPausa(usuarioSemestral(), {
    inicio: "2026-05-31",
    fin: "2026-06-02",
    ahora: AHORA,
  });
  assert.equal(pasada.ok, false);
  if (!pasada.ok) assert.equal(pasada.codigo, "FECHAS_INVALIDAS");

  const igual = evaluarSolicitudPausa(usuarioSemestral(), {
    inicio: "2026-06-01",
    fin: "2026-06-01",
    ahora: AHORA,
  });
  assert.equal(igual.ok, false);

  const excluyente = evaluarSolicitudPausa(usuarioSemestral(), {
    inicio: "2026-06-01",
    fin: "2026-06-02",
    ahora: AHORA,
  });
  assert.equal(excluyente.ok, true);
  if (excluyente.ok) assert.equal(excluyente.dias, 1);
});

test("desbloqueo anticipado: devuelve días no pausados y permite 0 el mismo día", () => {
  const base = usuarioSemestral({
    pausasUsadas: 1,
    pausaActiva: true,
    pausaInicio: "2026-05-31T22:00:00.000Z", // 1 junio Madrid
    pausaFin: "2026-06-15T22:00:00.000Z", // 16 junio Madrid
    pausaDiasSolicitados: 15,
    fechaCaducidad: "2026-07-05T10:00:00.000Z",
  });

  const aLosCincoDias = evaluarDesbloqueoPausa(
    base,
    new Date("2026-06-06T10:00:00.000Z"),
  );
  assert.equal(aLosCincoDias.ok, true);
  if (aLosCincoDias.ok) {
    assert.equal(aLosCincoDias.diasReales, 5);
    assert.equal(aLosCincoDias.diasDevueltos, 10);
    assert.equal(aLosCincoDias.fechaCaducidadNueva, "2026-06-25T10:00:00.000Z");
  }

  const mismoDia = evaluarDesbloqueoPausa(base, AHORA);
  assert.equal(mismoDia.ok, true);
  if (mismoDia.ok) {
    assert.equal(mismoDia.diasReales, 0);
    assert.equal(mismoDia.diasDevueltos, 15);
    assert.equal(mismoDia.fechaCaducidadNueva, "2026-06-20T10:00:00.000Z");
  }
});

test("desbloqueo con extensión diferida suma solo los días reales a la caducidad original", () => {
  const base = usuarioSemestral({
    pausasUsadas: 1,
    pausaActiva: true,
    pausaInicio: "2026-05-31T22:00:00.000Z",
    pausaFin: "2026-06-15T22:00:00.000Z",
    pausaDiasSolicitados: 15,
    pausaExtensionAplicada: false,
    fechaCaducidad: "2026-06-20T10:00:00.000Z",
  });
  const resultado = evaluarDesbloqueoPausa(
    base,
    new Date("2026-06-06T10:00:00.000Z"),
  );
  assert.equal(resultado.ok, true);
  if (resultado.ok) {
    assert.equal(resultado.diasReales, 5);
    assert.equal(resultado.fechaCaducidadNueva, "2026-06-25T10:00:00.000Z");
  }
});

test("estado efectivo y programado según inicio/fin", () => {
  const base = usuarioAnual({
    pausaActiva: true,
    pausaInicio: "2026-06-05T22:00:00.000Z",
    pausaFin: "2026-06-20T22:00:00.000Z",
    pausaDiasSolicitados: 15,
  });
  assert.equal(pausaProgramada(base, AHORA), true);
  assert.equal(pausaEfectiva(base, AHORA), false);
  assert.equal(pausaEfectiva(base, new Date("2026-06-06T10:00:00.000Z")), true);
  assert.equal(pausaEfectiva(base, new Date("2026-06-21T10:00:00.000Z")), false);
});
