// proxy.ts (raíz del proyecto)
// Protege rutas privadas y refresca la sesión de Supabase en cada request

import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';

export async function proxy(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          );
          supabaseResponse = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const path = request.nextUrl.pathname;

  // Rutas públicas (no requieren login). Recuperar contraseña: spec 006, R3
  const publicPaths = ['/login', '/signup', '/', '/recuperar', '/auth/confirm', '/auth/recuperacion', '/auth/recuperacion/sesion'];
  const isPublicPath = publicPaths.includes(path);

  // /restablecer sin sesión → pedir un enlace nuevo (E5)
  if (!user && path === '/restablecer') {
    const url = request.nextUrl.clone();
    url.pathname = '/recuperar';
    url.search = '';
    return NextResponse.redirect(url);
  }

  // Si no hay usuario y la ruta no es pública → redirigir a login
  if (!user && !isPublicPath) {
    const url = request.nextUrl.clone();
    url.pathname = '/login';
    return NextResponse.redirect(url);
  }

  // Si hay usuario y trata de ir a login/signup/recuperar → redirigir a dashboard
  if (user && (path === '/login' || path === '/signup' || path === '/recuperar')) {
    const url = request.nextUrl.clone();
    url.pathname = '/dashboard';
    return NextResponse.redirect(url);
  }

  // Proteger rutas /admin: verificar rol
  if (user && path.startsWith('/admin')) {
    const { data: roleData } = await supabase
      .from('user_roles')
      .select('role')
      .eq('user_id', user.id)
      .single();

    if (!roleData || roleData.role !== 'admin') {
      const url = request.nextUrl.clone();
      url.pathname = '/dashboard';
      return NextResponse.redirect(url);
    }
  }

  return supabaseResponse;
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
};
