// app/auth/confirm/route.ts
// Verifica el enlace del correo de recuperación (spec 006, §4 y E2/E3).
// Usa token_hash + verifyOtp: funciona aunque el enlace se abra en un
// navegador distinto del que lo pidió (A3).
import type { EmailOtpType } from '@supabase/supabase-js';
import { NextResponse, type NextRequest } from 'next/server';
import { createClient } from '@/lib/supabase-server';
import { COOKIE_RECUPERACION, VIGENCIA_RECUPERACION_SEG, rutaInterna } from '@/lib/recuperacion';

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const tokenHash = searchParams.get('token_hash');
  const type = searchParams.get('type') as EmailOtpType | null;
  const next = rutaInterna(searchParams.get('next'), '/restablecer');

  // Redirige al mismo host por el que llegó el enlace: las cookies de sesión
  // quedan en ese host (en desarrollo, request.url puede venir como localhost
  // aunque el enlace sea 127.0.0.1).
  const host = request.headers.get('x-forwarded-host') ?? request.headers.get('host');
  const proto = request.headers.get('x-forwarded-proto') ?? request.nextUrl.protocol.replace(':', '');
  const origen = host ? `${proto}://${host}` : request.nextUrl.origin;

  const vencido = new URL('/recuperar?enlace=vencido', origen);

  if (!tokenHash || type !== 'recovery') return NextResponse.redirect(vencido);

  const supabase = await createClient();
  const { error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });

  // Enlace vencido (1 h) o ya usado → se explica y se ofrece pedir otro (E3)
  if (error) return NextResponse.redirect(vencido);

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
