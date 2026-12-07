export const CONVOCATORIAS_POR_PAGINA = 24;

export function paginaDesde(valor: unknown): number {
  const numero = Number(Array.isArray(valor) ? valor[0] : valor);
  return Number.isFinite(numero) && numero > 0 ? Math.floor(numero) : 1;
}

export function totalDePaginas(total: number): number {
  return Math.max(1, Math.ceil(total / CONVOCATORIAS_POR_PAGINA));
}

export function desplazamientoDePagina(pagina: number): number {
  return (Math.max(1, pagina) - 1) * CONVOCATORIAS_POR_PAGINA;
}
