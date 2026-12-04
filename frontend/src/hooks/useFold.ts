import { useState } from 'react';

const STORAGE = 'caudal.fold.';

/**
 * Abierto o cerrado de una tarjeta plegable, recordado en este navegador (R.6n). La primera
 * vez, cerrada.
 */
export function useFold(id: string): [boolean, () => void] {
  const [open, setOpen] = useState(() => {
    try {
      return localStorage.getItem(STORAGE + id) === 'open';
    } catch {
      return false;
    }
  });
  function toggle() {
    const next = !open;
    setOpen(next);
    try {
      if (next) localStorage.setItem(STORAGE + id, 'open');
      else localStorage.removeItem(STORAGE + id);
    } catch {
      // sin almacenamiento: se olvida al recargar
    }
  }
  return [open, toggle];
}
