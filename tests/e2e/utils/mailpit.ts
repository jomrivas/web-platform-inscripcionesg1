// tests/e2e/utils/mailpit.ts
// Lee el buzón de prueba local (Mailpit) para obtener el enlace de
// recuperación (spec 006, A2). Solo funciona contra Supabase local.
import './env';

const MAILPIT_URL = process.env.MAILPIT_URL || 'http://127.0.0.1:55324';

type MailpitSearch = { messages: { ID: string; Subject: string }[] };

function query(email: string) {
  return encodeURIComponent(`to:"${email}"`);
}

export async function vaciarBuzon(email: string): Promise<void> {
  await fetch(`${MAILPIT_URL}/api/v1/search?query=${query(email)}`, { method: 'DELETE' });
}

export async function contarCorreos(email: string): Promise<number> {
  const res = await fetch(`${MAILPIT_URL}/api/v1/search?query=${query(email)}`);
  const data = (await res.json()) as MailpitSearch;
  return data.messages?.length ?? 0;
}

/** Espera el correo de recuperación y devuelve asunto y enlace. */
export const esperarEnlaceRecuperacion = (email: string, timeoutMs?: number) =>
  esperarEnlaceCorreo(email, timeoutMs);

/** Espera el correo más reciente con enlace de Auth (confirmación o
 *  recuperación) y devuelve asunto y enlace. */
export async function esperarEnlaceCorreo(
  email: string,
  timeoutMs = 20_000
): Promise<{ asunto: string; enlace: string }> {
  const limite = Date.now() + timeoutMs;
  while (Date.now() < limite) {
    const res = await fetch(`${MAILPIT_URL}/api/v1/search?query=${query(email)}`);
    const data = (await res.json()) as MailpitSearch;
    const msg = data.messages?.[0];
    if (msg) {
      const detalle = await fetch(`${MAILPIT_URL}/api/v1/message/${msg.ID}`);
      const { HTML } = (await detalle.json()) as { HTML: string };
      // Plantilla propia: /auth/confirm. Plantilla por defecto: /auth/v1/verify.
      const href = HTML.match(/href="([^"]*\/auth\/(?:confirm|v1\/verify)[^"]*)"/)?.[1];
      if (!href) throw new Error('El correo no trae un enlace de recuperación');
      return { asunto: msg.Subject, enlace: href.replace(/&amp;/g, '&') };
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`No llegó el correo a ${email}`);
}
