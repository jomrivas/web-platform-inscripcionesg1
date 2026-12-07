// app/auth/recuperacion/sesion/route.ts
// Recibe la sesión del enlace de la plantilla por defecto (spec 006, §4.1),
// la crea en el servidor y marca la recuperación. Solo se acepta un token
// emitido por un enlace de correo (amr = otp/recovery) hace menos de 1 hora:
// la app no tiene ingreso por enlace mágico ni código, así que ese método
// solo puede venir de la recuperación.
import { NextResponse, type NextRequest } from 'next/server';
import { createClient } from '@/lib/supabase-server';
import { COOKIE_RECUPERACION, VIGENCIA_RECUPERACION_SEG } from '@/lib/recuperacion';

type Amr = { method?: string; timestamp?: number }[];

const METODOS_POR_CORREO = ['otp', 'recovery'];

function vieneDeEnlaceReciente(accessToken: string): boolean {
  try {
    const payload = JSON.parse(Buffer.from(accessToken.split('.')[1], 'base64url').toString('utf8'));
    const ahora = Math.floor(Date.now() / 1000);
    return ((payload.amr ?? []) as Amr).some(
      (a) =>
        METODOS_POR_CORREO.includes(a.method ?? '') &&
        typeof a.timestamp === 'number' &&
        ahora - a.timestamp <= VIGENCIA_RECUPERACION_SEG
    );
  } catch {
    return false;
  }
}

export async function POST(request: NextRequest) {
  const body = (await request.json().catch(() => null)) as
    | { access_token?: unknown; refresh_token?: unknown }
    | null;
  const accessToken = typeof body?.access_token === 'string' ? body.access_token : '';
  const refreshToken = typeof body?.refresh_token === 'string' ? body.refresh_token : '';
  if (!accessToken || !refreshToken) return NextResponse.json({ ok: false }, { status: 400 });

  const supabase = await createClient();
  // setSession valida el token con Supabase y guarda la sesión en cookies
  const { data, error } = await supabase.auth.setSession({
    access_token: accessToken,
    refresh_token: refreshToken,
  });

  if (error || !data.session || !vieneDeEnlaceReciente(data.session.access_token)) {
    if (data?.session) await supabase.auth.signOut({ scope: 'local' });
    return NextResponse.json({ ok: false }, { status: 401 });
  }

  const respuesta = NextResponse.json({ ok: true });
  respuesta.cookies.set(COOKIE_RECUPERACION, '1', {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: VIGENCIA_RECUPERACION_SEG,
  });
  return respuesta;
}
