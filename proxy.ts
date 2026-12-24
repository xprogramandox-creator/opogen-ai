import createMiddleware from "next-intl/middleware";
import { NextRequest, NextResponse } from "next/server";
import { createHash, randomUUID } from "node:crypto";
import { isIP } from "node:net";
import path from "node:path";
import { existsSync, readFileSync } from "node:fs";
import { open, type CountryResponse, type Reader } from "maxmind";
import { CLAVE_ADMIN } from "./lib/planes";
import { LOCALE_COOKIE, routing } from "./i18n/routing";

/*
 * Proxy (antiguo middleware) de OpoGen AI.
 *
 * Orden de decisiones:
 *   1. /admin exige sesión de administrador (404 si no lo es).
 *   2. Las rutas con prefijo de idioma (/es, /it/...) se reescriben a la ruta
 *      interna sin prefijo, como hasta ahora.
 *   3. Las rutas SIN prefijo, en navegación de documento, sin cookie de idioma,
 *      que no sean de un bot y con detección activada, se redirigen al idioma
 *      del país de la IP. El resto (bots, API, fetch, cookie ya elegida...)
 *      mantiene el comportamiento anterior con next-intl o con la cabecera
 *      interna x-opogen-locale.
 *
 * El proxy de Next.js 16 corre siempre en el runtime de Node.js, así que se
 * puede leer el mmdb de MaxMind con `node:fs` sin configuración extra.
 */

const handleI18nRouting = createMiddleware(routing);

const LOCALES = routing.locales;

/** CSP con nonce por petición. En desarrollo se permite eval para HMR. */
function cspConNonce(nonce: string): string {
  const evalDesarrollo =
    process.env.NODE_ENV !== "production" ? " 'unsafe-eval'" : "";

  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${evalDesarrollo}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' blob: data:",
    "font-src 'self'",
    "connect-src 'self'",
    "frame-src 'none'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join("; ");
}
const LANDING_ESTATICA_RE = new RegExp(
  `^/(?:${LOCALES.join("|")})/?$`,
);

const hashesLandingCache = new Map<string, string[]>();

function localeLandingEstatica(pathname: string): string | null {
  const match = pathname.match(LANDING_ESTATICA_RE);
  if (!match) return null;
  return pathname.split("/").filter(Boolean)[0] ?? null;
}

function extraerHashesInline(html: string): string[] {
  const hashes = new Set<string>();
  const scriptRe = /<script\b([^>]*)>([\s\S]*?)<\/script>/gi;

  for (const match of html.matchAll(scriptRe)) {
    const atributos = match[1] ?? "";
    const contenido = match[2] ?? "";

    if (/\bsrc\s*=/.test(atributos) || !contenido) continue;

    const digest = createHash("sha256")
      .update(contenido, "utf8")
      .digest("base64");
    hashes.add(`'sha256-${digest}'`);
  }

  return [...hashes];
}

function hashesLanding(locale: string): string[] {
  const cached = hashesLandingCache.get(locale);
  if (cached) return cached;

  const archivo = `${locale}.html`;
  const candidatos = [
    path.join(process.cwd(), ".next", "server", "app", archivo),
    path.join(
      process.cwd(),
      ".next",
      "standalone",
      ".next",
      "server",
      "app",
      archivo,
    ),
  ];

  for (const ruta of candidatos) {
    if (!existsSync(ruta)) continue;

    const hashes = extraerHashesInline(readFileSync(ruta, "utf8"));
    if (hashes.length > 0) {
      hashesLandingCache.set(locale, hashes);
      return hashes;
    }
  }

  return [];
}

function cspLandingConHashes(hashes: string[]): string {
  const scriptSrc = ["'self'", ...hashes].join(" ");

  return [
    "default-src 'self'",
    `script-src ${scriptSrc}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' blob: data:",
    "font-src 'self'",
    "connect-src 'self'",
    "frame-src 'none'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    "report-uri /api/csp-report",
  ].join("; ");
}

const COOKIE_SESION = "opoquiz_sesion";
const SECRETO_DESARROLLO =
  "opoquiz-desarrollo-local-sin-valor-real";

/* =========================================================
   Detección de país por IP
   ========================================================= */

/** País ISO-3166 alpha-2 → idioma soportado. */
const LOCALE_POR_PAIS: Record<string, string> = {
  IT: "it",
  FR: "fr",
  DE: "de",
  PT: "pt",
  ES: "es",
};

/** País detectado pero sin idioma propio (o no detectado) → inglés. */
const LOCALE_POR_DEFECTO_PAIS = "en";

const TTL_PAIS_MS = 24 * 60 * 60 * 1000;
const TTL_FALLO_MS = 60 * 60 * 1000;
const MAX_ENTRADAS_CACHE = 5000;
const TIMEOUT_API_MS = 2000;

const RUTA_GEOLITE2 =
  process.env.GEOLITE2_DB_PATH?.trim() ||
  path.join(
    /* turbopackIgnore: true */ process.env.DATA_DIR?.trim() || "/app/datos",
    "geolite2",
    "GeoLite2-Country.mmdb",
  );

type EntradaPais = { pais: string | null; expira: number };

const cachePaises = new Map<string, EntradaPais>();

let lectorGeolite: Promise<Reader<CountryResponse> | null> | null = null;

/** Feature flag para apagar la detección sin tocar código. */
function deteccionPorIpActiva(): boolean {
  const valor = (process.env.IP_LOCALE_DETECTION ?? "on").trim().toLowerCase();

  return !["off", "0", "false", "no", "disabled"].includes(valor);
}

/** Reader de MaxMind abierto una sola vez (singleton por proceso). */
async function obtenerLectorGeolite(): Promise<Reader<CountryResponse> | null> {
  if (!lectorGeolite) {
    lectorGeolite = (async () => {
      try {
        const fs = await import("node:fs/promises");

        await fs.access(RUTA_GEOLITE2);

        return await open<CountryResponse>(RUTA_GEOLITE2);
      } catch {
        // Sin mmdb (o ilegible) se usará la API externa como respaldo.
        return null;
      }
    })();
  }

  return lectorGeolite;
}

function esIpPrivadaOEspecial(ip: string): boolean {
  if (isIP(ip) === 6) {
    return (
      ip === "::1" ||
      ip.startsWith("fc") ||
      ip.startsWith("fd") ||
      ip.startsWith("fe80")
    );
  }

  const [a, b] = ip.split(".").map(Number);

  return (
    a === 0 ||
    a === 10 ||
    a === 127 ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168)
  );
}

/** IP real del cliente según las cabeceras que inyecta Coolify/Traefik. */
function getClientIp(request: NextRequest): string | null {
  const reenviada = request.headers.get("x-forwarded-for");

  if (reenviada) {
    const primera = reenviada.split(",")[0]?.trim();

    if (primera && isIP(primera)) {
      return primera;
    }
  }

  const real = request.headers.get("x-real-ip")?.trim() ??
    request.headers.get("cf-connecting-ip")?.trim();

  if (real && isIP(real)) {
    return real;
  }

  return null;
}

/** Respaldo sin mmdb: API gratuita con timeout corto. */
async function paisPorApiExterna(ip: string): Promise<string | null> {
  const base = (process.env.IP_LOCALE_API?.trim() || "https://ipapi.co").replace(
    /\/+$/,
    "",
  );

  try {
    const respuesta = await fetch(`${base}/${encodeURIComponent(ip)}/country/`, {
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT_API_MS),
      headers: { "User-Agent": "OpoGenAI-locale/1.0" },
    });

    if (!respuesta.ok) {
      return null;
    }

    const texto = (await respuesta.text()).trim().toUpperCase();

    return /^[A-Z]{2}$/.test(texto) ? texto : null;
  } catch {
    // Timeout, red caída o respuesta rara: se trata como "no detectado".
    return null;
  }
}

function guardarEnCache(ip: string, pais: string | null): void {
  if (cachePaises.size >= MAX_ENTRADAS_CACHE) {
    const ahora = Date.now();

    for (const [clave, entrada] of cachePaises) {
      if (entrada.expira <= ahora) {
        cachePaises.delete(clave);
      }
    }

    // Si sigue lleno, se descarta la entrada más antigua (un Map conserva el
    // orden de inserción).
    if (cachePaises.size >= MAX_ENTRADAS_CACHE) {
      const primera = cachePaises.keys().next().value;
      if (primera) cachePaises.delete(primera);
    }
  }

  cachePaises.set(ip, {
    pais,
    expira: Date.now() + (pais ? TTL_PAIS_MS : TTL_FALLO_MS),
  });
}

/**
 * País ISO-3166 de una IP. Usa el mmdb local y, si no está disponible, la API
 * externa. La IP solo vive en memoria durante la petición y en una caché en
 * memoria; no se guarda ni se registra.
 */
async function getCountryForIp(ip: string): Promise<string | null> {
  const cacheado = cachePaises.get(ip);

  if (cacheado && cacheado.expira > Date.now()) {
    return cacheado.pais;
  }

  const lector = await obtenerLectorGeolite();
  let pais: string | null = null;

  if (lector) {
    try {
      const datos = lector.get(ip);

      pais =
        datos?.country?.iso_code?.toUpperCase() ??
        datos?.registered_country?.iso_code?.toUpperCase() ??
        null;
    } catch {
      pais = null;
    }
  }

  if (!pais) {
    pais = await paisPorApiExterna(ip);
  }

  guardarEnCache(ip, pais);

  return pais;
}

/** País del cliente a partir de las cabeceras de la petición. */
async function getCountryFromRequest(
  request: NextRequest,
): Promise<string | null> {
  const ip = getClientIp(request);

  if (!ip || esIpPrivadaOEspecial(ip)) {
    return null;
  }

  return getCountryForIp(ip);
}

/** Solo hay detección si la petición trae una IP pública real. */
function hayIpPublica(request: NextRequest): boolean {
  const ip = getClientIp(request);

  return Boolean(ip) && !esIpPrivadaOEspecial(ip as string);
}

function pickLocaleFromCountry(pais: string | null): string {
  if (!pais) {
    return LOCALE_POR_DEFECTO_PAIS;
  }

  return LOCALE_POR_PAIS[pais.toUpperCase()] ?? LOCALE_POR_DEFECTO_PAIS;
}

/* =========================================================
   Bots y tipo de petición
   ========================================================= */

const RE_BOT =
  /bot|crawl|spider|slurp|bingpreview|yandex|baidu|duckduck|facebookexternalhit|twitterbot|linkedinbot|whatsapp|telegram|applebot|petalbot|semrush|ahrefs|mj12bot|seznam|qwant|gptbot|chatgpt-user|claudebot|perplexitybot|google-inspectiontool/i;

function esBot(request: NextRequest): boolean {
  const ua = request.headers.get("user-agent") ?? "";

  return ua.length > 0 && RE_BOT.test(ua);
}

/** Solo se redirige al navegar a una página, nunca a fetch/XHR/JSON. */
function esNavegacionDeDocumento(request: NextRequest): boolean {
  if (request.method !== "GET" && request.method !== "HEAD") {
    return false;
  }

  if (request.headers.get("x-requested-with")) {
    return false;
  }

  const destino = request.headers.get("sec-fetch-dest");

  if (destino) {
    return destino === "document";
  }

  return (request.headers.get("accept") ?? "").includes("text/html");
}

/* =========================================================
   Sesión de administrador
   ========================================================= */

function base64UrlABytes(
  valor: string,
): Uint8Array<ArrayBuffer> | null {
  try {
    const base64 = valor
      .replace(/-/g, "+")
      .replace(/_/g, "/")
      .padEnd(Math.ceil(valor.length / 4) * 4, "=");
    const binario = atob(base64);

    return Uint8Array.from(binario, (caracter) =>
      caracter.charCodeAt(0),
    );
  } catch {
    return null;
  }
}

async function claveDeSesion(request: NextRequest): Promise<string | null> {
  const cookie = request.cookies.get(COOKIE_SESION)?.value;
  if (!cookie) return null;

  const partes = cookie.split(".");
  if (partes.length !== 2) return null;

  const [datos, firma] = partes;
  const firmaBytes = base64UrlABytes(firma);
  const datosBytes = base64UrlABytes(datos);
  if (!firmaBytes || !datosBytes) return null;

  const secreto =
    process.env.AUTH_SECRET?.trim() ||
    (process.env.NODE_ENV === "production" ? "" : SECRETO_DESARROLLO);
  if (!secreto) return null;

  try {
    const clave = await crypto.subtle.importKey(
      "raw",
      new TextEncoder().encode(secreto),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["verify"],
    );
    const valida = await crypto.subtle.verify(
      "HMAC",
      clave,
      firmaBytes,
      new TextEncoder().encode(datos),
    );
    if (!valida) return null;
    return new TextDecoder().decode(datosBytes);
  } catch {
    return null;
  }
}

async function esSesionAdmin(request: NextRequest): Promise<boolean> {
  return (await claveDeSesion(request)) === CLAVE_ADMIN;
}

/* =========================================================
   Guard de cuenta con pausa de suscripción
   ========================================================= */

const API_PERMITIDAS_EN_PAUSA = new Set([
  "/api/suscripcion/pausa",
  "/api/suscripcion/pausa/desbloquear",
  "/api/auth/logout",
  "/api/auth/session",
  "/api/auth/csrf",
]);

const PAGINAS_APP_BLOQUEADAS = [
  "/dashboard",
  "/crear",
  "/mi-espacio",
  "/agenda",
  "/estadisticas",
  "/arcade",
  "/kids",
  "/checkout",
];

function leerPausaEfectivaDesdeDisco(clave: string, ahora = Date.now()): boolean {
  if (!/^\d{1,4}_\d{4,15}$/.test(clave)) return false;
  const dataDir = process.env.DATA_DIR?.trim() || "/app/datos";

  for (const carpeta of ["Premium", "Freemium"]) {
    try {
      const texto = readFileSync(
        /* turbopackIgnore: true */ path.join(dataDir, carpeta, clave, "datos.txt"),
        "utf8",
      );
      const valor = (nombre: string) =>
        texto.match(new RegExp(`^${nombre}\\s*:\\s*(.+)$`, "mi"))?.[1]?.trim() ?? "";
      if (valor("PausaActiva").toLowerCase() !== "true") return false;
      const inicio = Date.parse(valor("PausaInicio"));
      const fin = Date.parse(valor("PausaFin"));
      if (!Number.isFinite(inicio) || !Number.isFinite(fin)) return false;
      return ahora >= inicio && ahora < fin;
    } catch {
      // El usuario puede estar en la otra carpeta de plan.
    }
  }
  return false;
}

function rutaSinLocale(pathname: string): {
  ruta: string;
  localizada: boolean;
  locale: string | null;
} {
  const primer = pathname.split("/")[1];
  if (esLocale(primer)) {
    return {
      ruta: pathname.replace(new RegExp(`^/${primer}`), "") || "/",
      localizada: true,
      locale: primer,
    };
  }
  return { ruta: pathname, localizada: false, locale: null };
}

function esRutaBloqueadaPorPausa(ruta: string): boolean {
  if (ruta.startsWith("/api/")) return !API_PERMITIDAS_EN_PAUSA.has(ruta);
  return PAGINAS_APP_BLOQUEADAS.some(
    (pagina) => ruta === pagina || ruta.startsWith(`${pagina}/`),
  );
}

/* =========================================================
   Locales
   ========================================================= */

function esLocale(valor: string | undefined): valor is (typeof LOCALES)[number] {
  return Boolean(valor && LOCALES.includes(valor as (typeof LOCALES)[number]));
}

function detectarLocale(request: NextRequest): string {
  const primerSegmento = request.nextUrl.pathname.split("/")[1];

  if (esLocale(primerSegmento)) {
    return primerSegmento;
  }

  const cookie = request.cookies.get(LOCALE_COOKIE)?.value;

  if (esLocale(cookie)) {
    return cookie;
  }

  const acceptLanguage =
    request.headers.get("accept-language")?.toLowerCase() ?? "";

  for (const locale of LOCALES) {
    if (
      new RegExp(`(^|[,;\\s])${locale}([-;,\\s]|$)`).test(
        acceptLanguage,
      )
    ) {
      return locale;
    }
  }

  return routing.defaultLocale;
}

function opcionesCookieIdioma() {
  return {
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
    sameSite: "lax" as const,
    secure: true,
  };
}

/**
 * Deja que next-intl resuelva la ruta, pero con el idioma ya decidido por IP:
 * se le inyecta la cookie NEXT_LOCALE solo en esta petición. Así no se duplica
 * la lógica de prefijos, redirecciones ni cookies de next-intl.
 */
function enrutarConLocale(
  request: NextRequest,
  locale: string,
): NextResponse {
  const cabeceras = new Headers(request.headers);
  const cookiePrevia = cabeceras.get("cookie");
  const cookieLocale = `${LOCALE_COOKIE}=${locale}`;

  cabeceras.set(
    "cookie",
    cookiePrevia ? `${cookiePrevia}; ${cookieLocale}` : cookieLocale,
  );

  const conLocale = new NextRequest(request.nextUrl, {
    headers: cabeceras,
    method: request.method,
  });
  const respuesta = handleI18nRouting(conLocale);

  // Sin cookie previa, se persiste el idioma elegido por país para que las
  // siguientes navegaciones no repitan la consulta.
  if (!request.cookies.get(LOCALE_COOKIE)?.value) {
    respuesta.cookies.set(
      LOCALE_COOKIE,
      locale,
      opcionesCookieIdioma(),
    );
  }

  return respuesta;
}

/* =========================================================
   Rutas válidas y 404
   ========================================================= */

const RUTAS_LOCALIZADAS_VALIDAS = new Set([
  "convocatorias",
  "agenda",
  "arcade",
  "checkout",
  "contacto",
  "crear",
  "cuenta",
  "dashboard",
  "estadisticas",
  "forgot-password",
  "kids",
  "legal",
  "mi-espacio",
  "premium",
  "reset-password",
  "restablecer-contrasena",
  "empieza",
  "_not-found",
]);

const RUTAS_SIN_LOCALE_VALIDAS = new Set([
  ...RUTAS_LOCALIZADAS_VALIDAS,
  "empieza",
  "admin",
]);

/* =========================================================
   Proxy
   ========================================================= */

export default async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const nonce = Buffer.from(randomUUID()).toString("base64");

  // Next.js lee el nonce de esta cabecera para aplicarlo a sus scripts.
  request.headers.set("x-nonce", nonce);

  const localeLanding = localeLandingEstatica(pathname);

  const conCsp = (respuesta: NextResponse): NextResponse => {
    if (localeLanding) {
      // La landing estática no lleva nonce en el HTML: usamos hashes y la
      // dejamos en Report-Only para validar antes de aplicar la política.
      respuesta.headers.set(
        "Content-Security-Policy-Report-Only",
        cspLandingConHashes(hashesLanding(localeLanding)),
      );
    } else {
      respuesta.headers.set("Content-Security-Policy", cspConNonce(nonce));
    }
    return respuesta;
  };

  const noEncontrada = (): NextResponse => {
    const url = request.nextUrl.clone();
    url.pathname = "/_not-found";
    url.search = "";
    return conCsp(NextResponse.rewrite(url, { status: 404 }));
  };

  // El panel de administración no debe revelar su existencia. Comprobamos
  // la sesión antes de renderizar y devolvemos un 404 real si no es admin.
  if (pathname === "/admin" || pathname.startsWith("/admin/")) {
    if (!(await esSesionAdmin(request))) {
      return conCsp(
        new NextResponse("Página no encontrada", {
          status: 404,
          headers: {
            "Content-Type": "text/plain; charset=utf-8",
            "Cache-Control": "no-store",
          },
        }),
      );
    }
  }

  // Cuenta con pausa activa: bloquea la app premium y las APIs de
  // modificación; solo permite Mi suscripción, logout y desbloqueo.
  if (request.cookies.get(COOKIE_SESION)?.value) {
    const { ruta, localizada, locale } = rutaSinLocale(pathname);
    if (esRutaBloqueadaPorPausa(ruta)) {
      const clave = await claveDeSesion(request);
      if (clave && leerPausaEfectivaDesdeDisco(clave)) {
        if (ruta.startsWith("/api/")) {
          return conCsp(
            NextResponse.json(
              {
                ok: false,
                codigo: "CUENTA_EN_PAUSA",
                error:
                  "Tu suscripción está en pausa. Puedes reactivarla desde Mi suscripción.",
              },
              { status: 423, headers: { "Cache-Control": "no-store" } },
            ),
          );
        }

        const destino = request.nextUrl.clone();
        destino.pathname = localizada && locale ? `/${locale}/cuenta` : "/cuenta";
        destino.search = "";
        destino.hash = "#suscripcion";
        const redireccion = NextResponse.redirect(destino, 307);
        redireccion.headers.set("Cache-Control", "no-store");
        return conCsp(redireccion);
      }
    }
  }

  // Las rutas API no usan el enrutado por idioma; si no están bloqueadas por
  // una pausa, siguen su curso normal sin pasar por next-intl.
  if (pathname.startsWith("/api/")) {
    return conCsp(NextResponse.next());
  }

  const primerSegmento = pathname.split("/")[1];
  const yaLocalizada = esLocale(primerSegmento);
  const esPortada =
    pathname === "/" ||
    new RegExp(`^/(${LOCALES.join("|")})/?$`).test(pathname);

  // Una URL que ya lleva idioma nunca se redirige por IP.
  if (yaLocalizada) {
    // La portada localizada (/es, /it...) la resuelve next-intl.
    if (esPortada) {
      return conCsp(handleI18nRouting(request));
    }

    const resto = pathname.replace(new RegExp(`^/${primerSegmento}`), "") || "/";
    const primerResto = resto.split("/")[1] ?? "";

    if (!RUTAS_LOCALIZADAS_VALIDAS.has(primerResto)) {
      return noEncontrada();
    }

    // Rutas internas sin prefijo, pero con idioma en la URL: se reescriben a
    // la ruta real manteniendo el idioma en la cabecera y en la cookie.
    const locale = primerSegmento;
    const headers = new Headers(request.headers);
    headers.set("x-opogen-locale", locale);
    headers.set("x-opogen-pathname", pathname);

    const url = request.nextUrl.clone();
    url.pathname =
      pathname.replace(new RegExp(`^/${primerSegmento}`), "") || "/";

    const response = NextResponse.rewrite(url, {
      request: { headers },
    });
    response.cookies.set(LOCALE_COOKIE, locale, opcionesCookieIdioma());

    return conCsp(response);
  }

  const cookieIdioma = request.cookies.get(LOCALE_COOKIE)?.value;

  // Detección por país: solo documento, sin cookie, sin bots y con la función
  // activa. Si falla cualquier condición se mantiene el comportamiento previo.
  const puedeDetectarPorIp =
    deteccionPorIpActiva() &&
    !cookieIdioma &&
    !esBot(request) &&
    esNavegacionDeDocumento(request) &&
    hayIpPublica(request);

  if (puedeDetectarPorIp) {
    const pais = await getCountryFromRequest(request);
    const locale = pickLocaleFromCountry(pais);
    const respuesta = enrutarConLocale(request, locale);

    // Si next-intl no redirigiese (por ejemplo, por una ruta ya resuelta),
    // se fuerza la redirección preservando ruta y query.
    if (respuesta.status >= 300 && respuesta.status < 400) {
      return conCsp(respuesta);
    }

    const url = request.nextUrl.clone();
    url.pathname = `/${locale}${pathname === "/" ? "" : pathname}`;

    const redireccion = NextResponse.redirect(url, 307);
    redireccion.cookies.set(
      LOCALE_COOKIE,
      locale,
      opcionesCookieIdioma(),
    );

    return conCsp(redireccion);
  }

  // Portada sin detección por IP (bots, cookie previa o función apagada):
  // next-intl negocia Accept-Language y redirige. Se mantiene el 308 de SEO.
  if (esPortada) {
    const response = handleI18nRouting(request);

    if (response.status === 307) {
      const destino = response.headers.get("location");

      if (destino) {
        const permanente = NextResponse.redirect(
          new URL(destino, request.url),
          308,
        );

        for (const cookie of response.cookies.getAll()) {
          permanente.cookies.set(
            cookie.name,
            cookie.value,
            cookie,
          );
        }

        return conCsp(permanente);
      }
    }

    return conCsp(response);
  }

  // Una URL sin prefijo que no es la portada ni una ruta raíz conocida no
  // debe caer en la página de inicio: se devuelve un 404 real.
  if (!RUTAS_SIN_LOCALE_VALIDAS.has(primerSegmento)) {
    return noEncontrada();
  }

  // Resto de rutas sin prefijo: se determina el idioma para que la cabecera
  // pueda traducirse con el mismo locale (comportamiento original).
  const locale = detectarLocale(request);
  const headers = new Headers(request.headers);
  headers.set("x-opogen-locale", locale);
  headers.set("x-opogen-pathname", pathname);

  const response = NextResponse.next({ request: { headers } });
  response.cookies.set(LOCALE_COOKIE, locale, opcionesCookieIdioma());

  return conCsp(response);
}

export const config = {
  // Se incluyen las APIs para que el guard de cuenta pausada también las
  // proteja. Recursos internos de Next y archivos estáticos siguen excluidos.
  matcher: "/((?!_next|_vercel|.*\\..*).*)",
};
