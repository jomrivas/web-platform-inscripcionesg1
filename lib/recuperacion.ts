// lib/recuperacion.ts
// Recuperación de contraseña (spec 006): constantes compartidas entre la ruta
// que verifica el enlace, el proxy y la pantalla de contraseña nueva.

/** Cookie que marca que la sesión actual viene de un enlace de recuperación
 *  (E5). Se crea en /auth/confirm y se borra al guardar la contraseña. */
export const COOKIE_RECUPERACION = 'g1_recuperacion';

/** Vigencia del permiso para cambiar la contraseña: la misma que el enlace (R6). */
export const VIGENCIA_RECUPERACION_SEG = 60 * 60;

/** Mínimo de caracteres de una contraseña (R2, R5). */
export const MIN_PASSWORD = 8;

/** Mensaje neutro tras pedir el enlace: igual exista o no la cuenta (R1). */
export const MENSAJE_ENVIADO =
  'Si existe una cuenta con ese correo, te enviamos un enlace para crear una contraseña nueva. Revisa tu bandeja de entrada y la carpeta de spam. El enlace vence en 1 hora.';

/** Texto del modal informativo antes de guardar (E4, R7). */
export const MENSAJE_SESIONES = 'Al cambiar tu contraseña, se cerrarán las demás sesiones abiertas.';

/** Solo se permite volver a rutas internas (evita redirecciones abiertas). */
export function rutaInterna(next: string | null, porDefecto = '/dashboard'): string {
  if (!next || !next.startsWith('/') || next.startsWith('//')) return porDefecto;
  return next;
}
