/**
 * IDs de precio LIVE de Stripe para cada plan.
 * Los importes finales con IVA son 9,00 €, 48,00 € y 75,00 €.
 * No se leen de variables de entorno para evitar IDs obsoletos.
 */
export const PRECIOS_STRIPE = {
  mensual: "price_1Ua1eaEcQCiUR7vYK4J6AfTJ",
  semestral: "price_1Ua1eaEcQCiUR7vYjK6MaNki",
  anual: "price_1UpU1xEcQCiUR7vYLcyNmNQg",
} as const;

export type PlanStripe = keyof typeof PRECIOS_STRIPE;

export function esPlanStripe(valor: unknown): valor is PlanStripe {
  return typeof valor === "string" && valor in PRECIOS_STRIPE;
}
