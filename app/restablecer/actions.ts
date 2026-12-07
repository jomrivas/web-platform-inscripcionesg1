'use server';
// Guarda la contraseña nueva (spec 006, E4). Valida en el servidor (C5, R2)
// y cierra las demás sesiones del usuario (R7).
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase-server';
import { mensajeAuth } from '@/lib/authErrors';
import { COOKIE_RECUPERACION, MIN_PASSWORD } from '@/lib/recuperacion';

export async function cambiarContrasena(
  password: string,
  confirmacion: string
): Promise<{ error: string }> {
  if (typeof password !== 'string' || password.length < MIN_PASSWORD) {
    return { error: `La contraseña debe tener al menos ${MIN_PASSWORD} caracteres.` };
  }
  if (password !== confirmacion) {
    return { error: 'Las contraseñas no coinciden.' };
  }

  const cookieStore = await cookies();
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user || cookieStore.get(COOKIE_RECUPERACION)?.value !== '1') {
    redirect('/recuperar?enlace=vencido');
  }

  const { error } = await supabase.auth.updateUser({ password });
  if (error) return { error: mensajeAuth(error) };

  // R7: la sesión actual sigue abierta; las demás quedan cerradas
  await supabase.auth.signOut({ scope: 'others' });
  cookieStore.delete(COOKIE_RECUPERACION);

  const { data: roleData } = await supabase
    .from('user_roles')
    .select('role')
    .eq('user_id', user.id)
    .single();

  redirect(roleData?.role === 'admin' ? '/admin' : '/dashboard');
}
