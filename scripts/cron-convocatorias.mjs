#!/usr/bin/env node
/**
 * Lanzador para un cron externo (Coolify, systemd, cron de Linux).
 * Programar una vez al día:
 *   CRON_SECRET=... node scripts/cron-convocatorias.mjs
 */
const base = process.env.APP_URL || "https://opogenai.com";
const secreto = process.env.CRON_SECRET;

if (!secreto) {
  console.error("Falta CRON_SECRET.");
  process.exit(1);
}

const respuesta = await fetch(`${base}/api/cron/convocatorias`, {
  headers: { Authorization: `Bearer ${secreto}` },
});

const cuerpo = await respuesta.text();
console.log(cuerpo);

if (!respuesta.ok) process.exit(1);
