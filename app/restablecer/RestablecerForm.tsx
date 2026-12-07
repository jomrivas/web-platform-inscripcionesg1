'use client';

import React, { useEffect, useRef, useState, useTransition } from 'react';
import { AuthFooter } from '@/components/familia/AuthFooter';
import { AuthShell } from '@/components/familia/AuthShell';
import { Button } from '@/components/ui/Button';
import { Field, Input } from '@/components/ui/Field';
import { MENSAJE_SESIONES, MIN_PASSWORD } from '@/lib/recuperacion';
import { useHidratado } from '@/lib/useHidratado';
import { cambiarContrasena } from './actions';


export function RestablecerForm() {
  const [password, setPassword] = useState('');
  const [confirmacion, setConfirmacion] = useState('');
  const [error, setError] = useState('');
  const [avisoAbierto, setAvisoAbierto] = useState(false);
  const [pendiente, startTransition] = useTransition();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const hidratado = useHidratado();

  useEffect(() => {
    const d = dialogRef.current;
    if (!d) return;
    if (avisoAbierto && !d.open) d.showModal();
    if (!avisoAbierto && d.open) d.close();
  }, [avisoAbierto]);

  // Validación en el cliente (R2): si falla, no se abre el modal
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (password.length < MIN_PASSWORD) {
      setError(`La contraseña debe tener al menos ${MIN_PASSWORD} caracteres.`);
      return;
    }
    if (password !== confirmacion) {
      setError('Las contraseñas no coinciden.');
      return;
    }
    setAvisoAbierto(true);
  };

  // El modal es solo informativo: OK continúa con el cambio
  const handleOk = () => {
    setAvisoAbierto(false);
    startTransition(async () => {
      const r = await cambiarContrasena(password, confirmacion);
      if (r?.error) setError(r.error);
    });
  };

  return (
    <AuthShell>
      <div className="flex flex-col gap-1">
        <h1 className="m-0 text-[22px] font-extrabold lg:text-3xl lg:font-black lg:tracking-tight">
          Crea tu contraseña nueva
        </h1>
        <p className="m-0 text-[15px] leading-normal text-muted">
          Usa al menos {MIN_PASSWORD} caracteres.
        </p>
      </div>

      <form onSubmit={handleSubmit} method="post" className="flex flex-col gap-5" noValidate>
        <Field label="Contraseña nueva" id="password">
          {(a) => (
            <Input
              type="password"
              name="password"
              autoComplete="new-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={`Mínimo ${MIN_PASSWORD} caracteres`}
              {...a}
            />
          )}
        </Field>

        <Field label="Confirma la contraseña" id="confirmPassword">
          {(a) => (
            <Input
              type="password"
              name="confirmPassword"
              autoComplete="new-password"
              required
              value={confirmacion}
              onChange={(e) => setConfirmacion(e.target.value)}
              placeholder="Repite la contraseña"
              {...a}
            />
          )}
        </Field>

        {error && (
          <p role="alert" className="m-0 rounded-control bg-danger-soft px-4 py-3 text-sm font-bold text-danger">
            {error}
          </p>
        )}

        <Button type="submit" size="lg" fullWidth disabled={!hidratado || pendiente}>
          {pendiente ? 'Guardando...' : 'Guardar contraseña'}
        </Button>
      </form>

      <dialog
        ref={dialogRef}
        aria-labelledby="aviso-sesiones-titulo"
        aria-describedby="aviso-sesiones-texto"
        onCancel={(e) => {
          // Esc no lo cierra sin confirmar: el único camino es OK
          e.preventDefault();
        }}
        className="m-auto w-[min(92vw,420px)] rounded-2xl border-0 bg-surface p-6 text-ink shadow-xl backdrop:bg-ink/50"
      >
        <h2 id="aviso-sesiones-titulo" className="m-0 text-lg font-extrabold">
          Aviso
        </h2>
        <p id="aviso-sesiones-texto" className="mt-2 mb-6 text-[15px] leading-normal text-ink-soft">
          {MENSAJE_SESIONES}
        </p>
        <Button size="lg" fullWidth onClick={handleOk} autoFocus>
          OK
        </Button>
      </dialog>

      <AuthFooter />
    </AuthShell>
  );
}
