'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { createClient as createImplicitClient } from '@supabase/supabase-js';
import { mensajeAuth } from '@/lib/authErrors';
import { MENSAJE_ENVIADO } from '@/lib/recuperacion';
import { AuthFooter } from '@/components/familia/AuthFooter';
import { AuthShell } from '@/components/familia/AuthShell';
import { Button } from '@/components/ui/Button';
import { Field, Input } from '@/components/ui/Field';
import { useHidratado } from '@/lib/useHidratado';


export function RecuperarForm({ enlaceVencido }: { enlaceVencido: boolean }) {
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [enviado, setEnviado] = useState(false);
  const [loading, setLoading] = useState(false);
  const hidratado = useHidratado();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    // Flujo implícito (spec 006, §4.1): con la plantilla por defecto de
    // Supabase el enlace vuelve con la sesión en el fragmento, sin depender
    // de un verificador guardado en este navegador. Con la plantilla propia
    // (§7.1) el enlace va a /auth/confirm y redirectTo no se usa.
    const supabase = createImplicitClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        auth: {
          flowType: 'implicit',
          persistSession: false,
          autoRefreshToken: false,
          detectSessionInUrl: false,
          storageKey: 'g1-solicitud-recuperacion',
        },
      }
    );
    const { error: resetError } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/auth/recuperacion`,
    });

    setLoading(false);

    // Solo se muestran errores que no dependen de si la cuenta existe
    // (límite de envíos, red). Todo lo demás da el mensaje neutro (R1).
    if (resetError && (resetError.status === 429 || resetError.status === undefined || resetError.status >= 500)) {
      setError(mensajeAuth(resetError));
      return;
    }
    setEnviado(true);
  };

  return (
    <AuthShell>
      <div className="flex flex-col gap-1">
        <h1 className="m-0 text-[22px] font-extrabold lg:text-3xl lg:font-black lg:tracking-tight">
          Recupera tu contraseña
        </h1>
        <p className="m-0 text-[15px] leading-normal text-muted">
          Escribe el correo con el que te registraste y te enviaremos un enlace.
        </p>
      </div>

      {enlaceVencido && !enviado && (
        <p role="alert" className="m-0 rounded-control bg-danger-soft px-4 py-3 text-sm font-bold text-danger">
          El enlace venció o ya fue usado. Pide uno nuevo.
        </p>
      )}

      {enviado ? (
        <p role="status" className="m-0 rounded-control bg-brand-soft px-4 py-3 text-[15px] leading-normal text-ink">
          {MENSAJE_ENVIADO}
        </p>
      ) : (
        <form onSubmit={handleSubmit} method="post" className="flex flex-col gap-5">
          <Field label="Correo electrónico" id="email">
            {(a) => (
              <Input
                type="email"
                name="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="tu@correo.com"
                {...a}
              />
            )}
          </Field>

          {error && (
            <p role="alert" className="m-0 rounded-control bg-danger-soft px-4 py-3 text-sm font-bold text-danger">
              {error}
            </p>
          )}

          <Button type="submit" size="lg" fullWidth disabled={!hidratado || loading}>
            {loading ? 'Enviando...' : 'Enviar enlace'}
          </Button>
        </form>
      )}

      <p className="m-0 text-center text-[15px] text-muted">
        <Link href="/login" className="inline-flex min-h-11 items-center font-extrabold text-brand no-underline hover:underline">
          Volver a iniciar sesión
        </Link>
      </p>
      <AuthFooter />
    </AuthShell>
  );
}
