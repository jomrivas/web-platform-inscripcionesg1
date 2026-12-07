// scripts/cambiar-password.mjs
// Cambia la contraseña de una cuenta con la clave de servicio de Supabase.
// La contraseña se escribe oculta en la terminal; no queda en el historial.
//
//   node scripts/cambiar-password.mjs <correo> [archivo-env]
//   node scripts/cambiar-password.mjs admin@ejemplo.com .env.production.local
//
// Por defecto usa .env.local (Supabase local).
import fs from 'node:fs';
import { stdin, stdout } from 'node:process';

const [correo, envFile = '.env.local'] = process.argv.slice(2);
if (!correo) {
  console.error('Uso: node scripts/cambiar-password.mjs <correo> [archivo-env]');
  process.exit(1);
}

const env = Object.fromEntries(
  fs.readFileSync(envFile, 'utf8').split(/\r?\n/)
    .map((l) => l.match(/^\s*(\w+)\s*=\s*"?(.*?)"?\s*$/)).filter(Boolean).map((m) => [m[1], m[2]]),
);
const url = env.NEXT_PUBLIC_SUPABASE_URL;
const key = env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) throw new Error(`Faltan NEXT_PUBLIC_SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY en ${envFile}`);

// Lectura oculta: no se muestran los caracteres
function leerOculto(pregunta) {
  return new Promise((resolve) => {
    stdout.write(pregunta);
    let valor = '';
    stdin.setRawMode(true);
    stdin.resume();
    stdin.setEncoding('utf8');
    const alTeclear = (ch) => {
      if (ch === '\r' || ch === '\n') {
        stdin.setRawMode(false); stdin.pause(); stdin.off('data', alTeclear);
        stdout.write('\n'); resolve(valor);
      } else if (ch === '\u0003') { process.exit(130); }
      else if (ch === '\u0008' || ch === '\u007f') { valor = valor.slice(0, -1); }
      else { valor += ch; }
    };
    stdin.on('data', alTeclear);
  });
}

const h = { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' };
const lista = await fetch(`${url}/auth/v1/admin/users?per_page=1000`, { headers: h }).then((r) => r.json());
const usuario = lista.users?.find((u) => u.email?.toLowerCase() === correo.toLowerCase());
if (!usuario) throw new Error(`No existe una cuenta con el correo ${correo} en ${new URL(url).host}`);

console.log(`Cuenta encontrada en ${new URL(url).host}: ${usuario.email}`);
const p1 = await leerOculto('Contraseña nueva (mínimo 8 caracteres): ');
const p2 = await leerOculto('Repítela: ');
if (p1 !== p2) { console.error('No coinciden. No se cambió nada.'); process.exit(1); }
if (p1.length < 8) { console.error('Muy corta. No se cambió nada.'); process.exit(1); }

const r = await fetch(`${url}/auth/v1/admin/users/${usuario.id}`, { method: 'PUT', headers: h, body: JSON.stringify({ password: p1 }) });
if (!r.ok) { console.error(`Supabase respondió ${r.status}. No se cambió.`); process.exit(1); }
console.log('Contraseña actualizada. Ya puedes iniciar sesión.');
