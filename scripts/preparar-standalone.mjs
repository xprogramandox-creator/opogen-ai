#!/usr/bin/env node
/**
 * Next no copia .next/static dentro de .next/standalone al generar el build.
 * El Dockerfile lo copia por separado; para `npm run start` local/Railpack
 * hacemos la misma preparación antes de arrancar.
 */
import { cpSync, existsSync, mkdirSync } from "node:fs";
import path from "node:path";

const raiz = process.cwd();
const standalone = path.join(raiz, ".next", "standalone");
const staticOrigen = path.join(raiz, ".next", "static");
const staticDestino = path.join(standalone, ".next", "static");

if (!existsSync(path.join(standalone, "server.js"))) {
  console.warn("[standalone] No existe .next/standalone/server.js; ejecuta npm run build.");
  process.exit(0);
}

if (existsSync(staticOrigen)) {
  mkdirSync(path.dirname(staticDestino), { recursive: true });
  cpSync(staticOrigen, staticDestino, { recursive: true });
}

const publicOrigen = path.join(raiz, "public");
const publicDestino = path.join(standalone, "public");
if (existsSync(publicOrigen)) {
  cpSync(publicOrigen, publicDestino, { recursive: true });
}

console.log("[standalone] Recursos estáticos preparados.");
