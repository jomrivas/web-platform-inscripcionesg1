// lib/authErrors.ts
// Mensajes de Supabase Auth en español para ingreso y registro.
// Se traduce por código de error (estable); el texto original de Supabase
// nunca llega a la pantalla en inglés.

const POR_CODIGO: Record<string, string> = {
  invalid_credentials: 'Correo o contraseña incorrectos',
  email_not_confirmed: 'Aún no confirmas tu correo. Revisa tu bandeja de entrada.',
  user_already_exists: 'Ya existe una cuenta con este correo. Inicia sesión.',
  email_exists: 'Ya existe una cuenta con este correo. Inicia sesión.',
  weak_password: 'La contraseña es muy débil. Usa al menos 6 caracteres y combina letras y números.',
  same_password: 'La nueva contraseña debe ser distinta de la anterior.',
  email_address_invalid: 'El correo no es válido. Revisa que esté bien escrito.',
  validation_failed: 'Revisa que el correo y la contraseña estén bien escritos.',
  signup_disabled: 'El registro de cuentas nuevas está desactivado por ahora.',
  email_provider_disabled: 'El ingreso con correo está desactivado por ahora.',
  provider_disabled: 'El ingreso con correo está desactivado por ahora.',
  user_banned: 'Esta cuenta está suspendida. Escribe al equipo del grupo.',
  over_request_rate_limit: 'Demasiados intentos. Espera unos minutos y vuelve a intentar.',
  over_email_send_rate_limit: 'Se enviaron demasiados correos. Espera unos minutos y vuelve a intentar.',
  request_timeout: 'El servidor tardó demasiado en responder. Intenta de nuevo.',
  unexpected_failure: 'Ocurrió un error inesperado. Intenta de nuevo en unos minutos.',
};

const GENERICO = 'No se pudo completar la operación. Intenta de nuevo en unos minutos.';

/** Mensaje en español para un error de Supabase Auth. */
export function mensajeAuth(error: { code?: string; message?: string; status?: number } | null | undefined): string {
  if (!error) return GENERICO;
  if (error.code && POR_CODIGO[error.code]) return POR_CODIGO[error.code];
  // Respaldo para versiones o respuestas sin código
  if (error.message === 'Invalid login credentials') return POR_CODIGO.invalid_credentials;
  if (error.status === 429) return POR_CODIGO.over_request_rate_limit;
  if (typeof navigator !== 'undefined' && !navigator.onLine) return 'Sin conexión a internet. Revisa tu red e intenta de nuevo.';
  return GENERICO;
}
