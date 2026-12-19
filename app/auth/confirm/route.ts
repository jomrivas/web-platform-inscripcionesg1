// app/auth/confirm/route.ts
// Verifica los enlaces de correo con token_hash + verifyOtp. Funcionan aunque
// el enlace se abra en un navegador distinto del que lo pidió.
//   - type=recovery → /restablecer con la cookie de recuperación (spec 006)
//   - type=signup | email → cuenta confirmada y sesión iniciada (spec 007, E2)
// Cualquier otro type, o un enlace vencido o usado, explica que venció (R1).
import type { EmailOtpType } from '@supabase/supabase-js';
import { NextResponse, type NextRequest } from 'next/server';
import { createClient } from '@/lib/supabase-server';
import { COOKIE_RECUPERACION, VIGENCIA_RECUPERACION_SEG, rutaInterna } from '@/lib/recuperacion';

const CONFIRMACION: EmailOtpType[] = ['signup', 'email'];

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const tokenHash = searchParams.get('token_hash');
  const type = searchParams.get('type') as EmailOtpType | null;
  const esRecuperacion = type === 'recovery';
  const esConfirmacion = type !== null && CONFIRMACION.includes(type);

  // Redirige al mismo host por el que llegó el enlace: las cookies de sesión
  // quedan en ese host (en desarrollo, request.url puede venir como localhost
  // aunque el enlace sea 127.0.0.1).
  const host = request.headers.get('x-forwarded-host') ?? request.headers.get('host');
  const proto = request.headers.get('x-forwarded-proto') ?? request.nextUrl.protocol.replace(':', '');
  const origen = host ? `${proto}://${host}` : request.nextUrl.origin;

  const vencido = new URL(
    esRecuperacion ? '/recuperar?enlace=vencido' : '/login?enlace=vencido',
    origen
  );

  if (!tokenHash || !type || (!esRecuperacion && !esConfirmacion)) {
    return NextResponse.redirect(vencido);
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });

  // Enlace vencido o ya usado → se explica y se ofrece pedir otro (006-E3, 007-E3)
  if (error) return NextResponse.redirect(vencido);

  if (esRecuperacion) {
    const next = rutaInterna(searchParams.get('next'), '/restablecer');
    const respuesta = NextResponse.redirect(new URL(next, origen));
    respuesta.cookies.set(COOKIE_RECUPERACION, '1', {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      maxAge: VIGENCIA_RECUPERACION_SEG,
    });
    return respuesta;
  }

  // Confirmación de cuenta: los admins van a su panel (007-E2)
  let destino = rutaInterna(searchParams.get('next'), '/dashboard');
  if (data.user) {
    const { data: rol } = await supabase
      .from('user_roles')
      .select('role')
      .eq('user_id', data.user.id)
      .single();
    if (rol?.role === 'admin') destino = '/admin';
  }
  return NextResponse.redirect(new URL(destino, origen));
}
