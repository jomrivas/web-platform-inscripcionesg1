// lib/duiPorAnio.ts — Spec 008: una ficha de adulto vigente por DUI y año.
// La base lanza SQLSTATE 23505 con HINT 'dui_por_anio' (migración
// 20261221215134_dui_por_anio.sql); aquí se traduce a un mensaje en español.

type ErrorDb = { code?: string; hint?: string | null; message?: string } | null | undefined;

export function esDuiDuplicadoPorAnio(error: ErrorDb): boolean {
  return error?.code === '23505' && error?.hint === 'dui_por_anio';
}

/** Mensaje de R4. */
export function mensajeDuiDuplicado(dui: string, anio: number): string {
  return `Ya hay una ficha de adulto vigente con el DUI ${dui} para ${anio}. Si fue rechazada, puedes enviar una nueva.`;
}

/** Mensaje de R5 (admin reactivando una ficha rechazada). */
export const MENSAJE_REACTIVAR_DUPLICADO =
  'No se puede cambiar el estado: ese DUI ya tiene otra ficha de adulto vigente en el mismo año.';
