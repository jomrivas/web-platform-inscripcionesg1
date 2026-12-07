// app/restablecer/page.tsx — Contraseña nueva (spec 006, E4 y E5)
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase-server';
import { COOKIE_RECUPERACION } from '@/lib/recuperacion';
import { RestablecerForm } from './RestablecerForm';

export const metadata = { title: 'Contraseña nueva' };

export default async function RestablecerPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const recuperacion = (await cookies()).get(COOKIE_RECUPERACION)?.value === '1';

  // Solo se llega aquí desde un enlace de recuperación válido (E5)
  if (!user || !recuperacion) redirect('/recuperar');

  return <RestablecerForm />;
}
