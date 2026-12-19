'use client';
// Reenviar el correo de confirmación de cuenta (spec 007, E4/E5).
// El mensaje es siempre el mismo: no revela si la cuenta existe ni si ya
// estaba confirmada (R3). El botón espera 60 s entre envíos.
import { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase';
import { mensajeAuth } from '@/lib/authErrors';
import { Button } from '@/components/ui/Button';
import { ESPERA_REENVIO_SEG, MENSAJE_REENVIADO } from '@/lib/confirmacion';

export function ReenviarConfirmacion({ email }: { email: string }) {
  const [espera, setEspera] = useState(0);
  const [mensaje, setMensaje] = useState('');
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    if (espera <= 0) return;
    const t = setTimeout(() => setEspera((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [espera]);

  const reenviar = async () => {
    setError('');
    setMensaje('');
    setEnviando(true);
    const { error: e } = await createClient().auth.resend({
      type: 'signup',
      email: email.trim(),
      options: { emailRedirectTo: `${window.location.origin}/auth/confirm` },
    });
    setEnviando(false);
    // Solo errores que no dependen de la cuenta (límite de envíos, red)
    if (e && (e.status === 429 || e.status === undefined || e.status >= 500)) {
      setError(mensajeAuth(e));
      return;
    }
    setMensaje(MENSAJE_REENVIADO);
    setEspera(ESPERA_REENVIO_SEG);
  };

  return (
    <div className="flex flex-col gap-3">
      <Button
        variant="secondary"
        size="lg"
        fullWidth
        onClick={reenviar}
        disabled={!email || enviando || espera > 0}
      >
        {enviando
          ? 'Enviando...'
          : espera > 0
            ? `Reenviar correo (${espera} s)`
            : 'Reenviar correo de confirmación'}
      </Button>
      {mensaje && (
        <p role="status" className="m-0 rounded-control bg-brand-soft px-4 py-3 text-[15px] leading-normal text-ink">
          {mensaje}
        </p>
      )}
      {error && (
        <p role="alert" className="m-0 rounded-control bg-danger-soft px-4 py-3 text-sm font-bold text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
