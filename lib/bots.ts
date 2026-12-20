const PATRON_USER_AGENT_BOT =
  /googlebot|google-extended|googleother|bingbot|bingpreview|yahoo!?\s*slurp|duckduckbot|baiduspider|yandexbot|facebookexternalhit|twitterbot|linkedinbot|slackbot|discordbot|whatsapp|crawler|spider|puppeteer|playwright|headless|curl(?:\/|\s|$)|wget(?:\/|\s|$)|bot\b/i;

const RANGOS_IP_BOTS: Array<[string, number]> = [
  // Meta
  ["57.141.0.0", 16],
  ["69.171.0.0", 16],
  ["173.252.0.0", 16],
  // Google
  ["66.249.64.0", 19],
  ["209.85.128.0", 17],
  // Bing / Microsoft
  ["40.77.167.0", 24],
  ["157.55.39.0", 24],
  ["207.46.13.0", 24],
  ["13.66.139.0", 24],
  // Yandex
  ["5.255.253.0", 24],
  ["77.88.55.0", 24],
  // DuckDuckBot y Baiduspider
  ["20.191.45.212", 32],
  ["220.181.108.0", 24],
];

function ipv4AEntero(ip: string): number | null {
  const valor = ip.trim().replace(/^::ffff:/i, "");
  const partes = valor.split(".");

  if (partes.length !== 4) return null;

  let numero = 0;

  for (const parte of partes) {
    if (!/^\d{1,3}$/.test(parte)) return null;

    const octeto = Number(parte);
    if (octeto > 255) return null;

    numero = ((numero << 8) | octeto) >>> 0;
  }

  return numero;
}

function ipEnRango(ip: string, base: string, prefijo: number): boolean {
  const valorIp = ipv4AEntero(ip);
  const valorBase = ipv4AEntero(base);

  if (valorIp === null || valorBase === null) return false;

  const mascara =
    prefijo === 0 ? 0 : (0xffffffff << (32 - prefijo)) >>> 0;

  return (valorIp & mascara) === (valorBase & mascara);
}

export function esBot(userAgent: string | null | undefined): boolean {
  if (!userAgent) return false;
  return PATRON_USER_AGENT_BOT.test(userAgent);
}

export function esBotIP(ip: string | null | undefined): boolean {
  if (!ip) return false;
  return RANGOS_IP_BOTS.some(([base, prefijo]) =>
    ipEnRango(ip, base, prefijo),
  );
}
