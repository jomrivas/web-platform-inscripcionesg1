'use client';
// Destino del enlace de la plantilla por defecto de Supabase (spec 006, §4.1).
// La sesión llega en el fragmento (#access_token…&type=recovery), que solo
// existe en el navegador; esta página la entrega al servidor y continúa.
import { useEffect } from 'react';
import { AuthShell } from '@/components/familia/AuthShell';

const VENCIDO = '/recuperar?enlace=vencido';

export default function RecuperacionPage() {
  useEffect(() => {
    const hash = new URLSearchParams(window.location.hash.slice(1));
    const query = new URLSearchParams(window.location.search);
    // Saca los tokens de la barra de direcciones y del historial
    window.history.replaceState(null, '', window.location.pathname);

    const accessToken = hash.get('access_token');
    const refreshToken = hash.get('refresh_token');
    const huboError = hash.has('error') || hash.has('error_code') || query.has('error');

    if (huboError || !accessToken || !refreshToken || hash.get('type') !== 'recovery') {
      window.location.replace(VENCIDO);
      return;
    }

    fetch('/auth/recuperacion/sesion', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ access_token: accessToken, refresh_token: refreshToken }),
    })
      .then((r) => (r.ok ? r.json() : { ok: false }))
      .catch(() => ({ ok: false }))
      // Carga completa: la petición lleva la sesión y la cookie recién creadas
      .then((r: { ok: boolean }) => window.location.replace(r.ok ? '/restablecer' : VENCIDO));
  }, []);

  return (
    <AuthShell>
      <p role="status" className="m-0 text-center text-[15px] text-muted">
        Verificando el enlace…
      </p>
    </AuthShell>
  );
}
