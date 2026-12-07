// lib/useHidratado.ts
// true solo en el cliente ya hidratado. Sirve para deshabilitar un envío hasta
// que React controle el formulario: en un celular lento, pulsar antes haría un
// POST nativo que recarga la página y borra lo escrito (spec 006).
import { useSyncExternalStore } from 'react';

const suscribir = () => () => {};

export function useHidratado(): boolean {
  return useSyncExternalStore(suscribir, () => true, () => false);
}
