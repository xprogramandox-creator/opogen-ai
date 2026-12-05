export const COMUNIDADES = [
  { slug: "andalucia", nombre: "Andalucía" },
  { slug: "aragon", nombre: "Aragón" },
  { slug: "asturias", nombre: "Asturias" },
  { slug: "baleares", nombre: "Baleares" },
  { slug: "canarias", nombre: "Canarias" },
  { slug: "cantabria", nombre: "Cantabria" },
  { slug: "castilla-la-mancha", nombre: "Castilla-La Mancha" },
  { slug: "castilla-y-leon", nombre: "Castilla y León" },
  { slug: "cataluna", nombre: "Cataluña" },
  { slug: "comunidad-valenciana", nombre: "Comunidad Valenciana" },
  { slug: "extremadura", nombre: "Extremadura" },
  { slug: "galicia", nombre: "Galicia" },
  { slug: "la-rioja", nombre: "La Rioja" },
  { slug: "madrid", nombre: "Madrid" },
  { slug: "murcia", nombre: "Murcia" },
  { slug: "navarra", nombre: "Navarra" },
  { slug: "pais-vasco", nombre: "País Vasco" },
  { slug: "ceuta", nombre: "Ceuta" },
  { slug: "melilla", nombre: "Melilla" },
] as const;

export const SLUG_NACIONAL = "nacional";
export const NOMBRE_NACIONAL = "Nacional / Estatal";

function sinAcentos(valor: string): string {
  return valor
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

const ALIAS_COMUNIDADES: Record<string, string> = {
  andalucia: "Andalucía",
  aragon: "Aragón",
  asturias: "Asturias",
  "principado de asturias": "Asturias",
  baleares: "Baleares",
  "illes balears": "Baleares",
  "islas baleares": "Baleares",
  canarias: "Canarias",
  cantabria: "Cantabria",
  "castilla la mancha": "Castilla-La Mancha",
  "castilla-la mancha": "Castilla-La Mancha",
  "castilla y leon": "Castilla y León",
  cataluna: "Cataluña",
  "comunidad valenciana": "Comunidad Valenciana",
  "comunitat valenciana": "Comunidad Valenciana",
  extremadura: "Extremadura",
  galicia: "Galicia",
  "la rioja": "La Rioja",
  rioja: "La Rioja",
  madrid: "Madrid",
  "comunidad de madrid": "Madrid",
  murcia: "Murcia",
  "region de murcia": "Murcia",
  navarra: "Navarra",
  "comunidad foral de navarra": "Navarra",
  "pais vasco": "País Vasco",
  "servicio aragones de salud": "Aragón",
  "servicio murciano de salud": "Murcia",
  "servicio riojano de salud": "La Rioja",
  "servicio andaluz de salud": "Andalucía",
  "servicio gallego de salud": "Galicia",
  "servicio valenciano de salud": "Comunidad Valenciana",
  "servicio canario de salud": "Canarias",
  "servicio cantabro de salud": "Cantabria",
  "servicio de salud de castilla-la mancha": "Castilla-La Mancha",
  "servicio de salud de castilla y leon": "Castilla y León",
  euskadi: "País Vasco",
  ceuta: "Ceuta",
  melilla: "Melilla",
  estatal: "Estatal",
  nacional: "Estatal",
  estado: "Estatal",
};

const PROVINCIAS: Record<string, string> = {
  almeria: "Andalucía",
  cadiz: "Andalucía",
  cordoba: "Andalucía",
  granada: "Andalucía",
  huelva: "Andalucía",
  jaen: "Andalucía",
  malaga: "Andalucía",
  sevilla: "Andalucía",
  huesca: "Aragón",
  teruel: "Aragón",
  zaragoza: "Aragón",
  asturias: "Asturias",
  baleares: "Baleares",
  "illes balears": "Baleares",
  mallorca: "Baleares",
  menorca: "Baleares",
  ibiza: "Baleares",
  "las palmas": "Canarias",
  "santa cruz de tenerife": "Canarias",
  tenerife: "Canarias",
  cantabria: "Cantabria",
  albacete: "Castilla-La Mancha",
  "ciudad real": "Castilla-La Mancha",
  cuenca: "Castilla-La Mancha",
  guadalajara: "Castilla-La Mancha",
  toledo: "Castilla-La Mancha",
  avila: "Castilla y León",
  burgos: "Castilla y León",
  leon: "Castilla y León",
  palencia: "Castilla y León",
  salamanca: "Castilla y León",
  segovia: "Castilla y León",
  soria: "Castilla y León",
  valladolid: "Castilla y León",
  zamora: "Castilla y León",
  barcelona: "Cataluña",
  girona: "Cataluña",
  gerona: "Cataluña",
  lleida: "Cataluña",
  lerida: "Cataluña",
  tarragona: "Cataluña",
  alicante: "Comunidad Valenciana",
  castellon: "Comunidad Valenciana",
  valencia: "Comunidad Valenciana",
  badajoz: "Extremadura",
  caceres: "Extremadura",
  "a coruna": "Galicia",
  lugo: "Galicia",
  ourense: "Galicia",
  orense: "Galicia",
  pontevedra: "Galicia",
  "la rioja": "La Rioja",
  logrono: "La Rioja",
  madrid: "Madrid",
  murcia: "Murcia",
  navarra: "Navarra",
  pamplona: "Navarra",
  alava: "País Vasco",
  guipuzcoa: "País Vasco",
  vizcaya: "País Vasco",
  bizkaia: "País Vasco",
  gipuzkoa: "País Vasco",
  araba: "País Vasco",
  bilbao: "País Vasco",
  barakaldo: "País Vasco",
  "san sebastian": "País Vasco",
  vitoria: "País Vasco",
  ceuta: "Ceuta",
  melilla: "Melilla",
};

export function normalizarComunidad(valor: string | null | undefined): string {
  if (!valor) return "";
  const limpio = sinAcentos(valor);
  if (!limpio) return "";
  if (ALIAS_COMUNIDADES[limpio]) return ALIAS_COMUNIDADES[limpio];

  for (const [alias, comunidad] of Object.entries(ALIAS_COMUNIDADES)) {
    if (limpio.includes(alias)) return comunidad;
  }

  return "";
}

export function inferirComunidad(...textos: Array<string | null | undefined>): string {
  const texto = sinAcentos(textos.filter(Boolean).join(" "));
  if (!texto) return "";

  const directa = normalizarComunidad(textos.join(" "));
  if (directa) return directa;

  for (const [provincia, comunidad] of Object.entries(PROVINCIAS)) {
    if (texto.includes(provincia)) return comunidad;
  }

  return "";
}

export function comunidadPorSlug(slug: string) {
  return COMUNIDADES.find((item) => item.slug === slug);
}

export function slugDeComunidad(nombre: string): string {
  return normalizarComunidad(nombre)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function esNacional(_categoria: string, comunidad: string): boolean {
  return normalizarComunidad(comunidad) === "Estatal";
}

/**
 * Distingue organismos estatales de los autonómicos/locales. La presencia de
 * una administración territorial tiene prioridad sobre palabras como
 * "justicia" o "seguridad".
 */
export function esOrganismoEstatal(...textos: Array<string | null | undefined>): boolean {
  const texto = sinAcentos(textos.filter(Boolean).join(" "));
  if (!texto) return false;

  if (
    /(comunidad autonoma|comunidad foral|ciudad autonoma|consejeria|ayuntamiento|diputacion|generalitat|junta de|gobierno de|servicio .* de salud|servicio de salud)/.test(
      texto,
    )
  ) {
    return false;
  }

  return /(ministerio|policia nacional|guardia civil|sociedad estatal correos|correos|instituciones penitenciarias|hacienda|seguridad social|consejo general del poder judicial|cortes generales|administracion general del estado|organizacion nacional|organismo autonomo)/.test(
    texto,
  );
}
