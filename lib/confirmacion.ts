// lib/confirmacion.ts — Confirmación de cuenta (spec 007)

/** Segundos de espera entre reenvíos del correo de confirmación (E5). */
export const ESPERA_REENVIO_SEG = 60;

/** Mensaje neutro tras reenviar: no revela si la cuenta existe (R3). */
export const MENSAJE_REENVIADO =
  'Si hay una cuenta pendiente de confirmar con ese correo, te enviamos un nuevo enlace. Revisa tu bandeja de entrada y la carpeta de spam.';

/** Tras crear la cuenta (E1). */
export const MENSAJE_CUENTA_CREADA =
  'Te enviamos un correo para confirmar tu cuenta. Abre el enlace para empezar a usar la plataforma.';

/** Enlace de confirmación vencido o usado (E3). */
export const MENSAJE_ENLACE_VENCIDO = 'El enlace venció o ya fue usado. Puedes pedir uno nuevo.';
