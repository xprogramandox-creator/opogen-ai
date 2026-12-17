export function esFechaValida(
  valor: string | null | undefined,
): valor is string {
  if (!valor) return false;
  return !Number.isNaN(new Date(valor).getTime());
}

export function diasHastaFecha(fechaIso: string): number {
  if (!esFechaValida(fechaIso)) return Number.POSITIVE_INFINITY;

  return Math.ceil(
    (new Date(fechaIso).getTime() - Date.now()) /
      (24 * 60 * 60 * 1000),
  );
}

export function formatearFecha(
  fechaIso: string,
  locale: string,
): string {
  if (!esFechaValida(fechaIso)) return fechaIso;

  return new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date(fechaIso));
}
