// app/recuperar/page.tsx — Pedir enlace de recuperación (spec 006, E1 y E3)
import { RecuperarForm } from './RecuperarForm';

export const metadata = { title: 'Recuperar contraseña' };

export default async function RecuperarPage({
  searchParams,
}: {
  searchParams: Promise<{ enlace?: string }>;
}) {
  const { enlace } = await searchParams;
  return <RecuperarForm enlaceVencido={enlace === 'vencido'} />;
}
