import { useState } from 'react';
import type { Account } from '../api';

function load(storage: string): number | null {
  try {
    const id = Number(localStorage.getItem(storage));
    return Number.isInteger(id) && id > 0 ? id : null;
  } catch {
    return null;
  }
}

function save(storage: string, id: number | null) {
  try {
    if (id === null) localStorage.removeItem(storage);
    else localStorage.setItem(storage, String(id));
  } catch {
    // sin almacenamiento: se olvida al recargar
  }
}

/**
 * El banco elegido en las pestañas de arriba (Movimientos, R.6k; Patrimonio, R.6o), recordado
 * en este navegador con `storage`. Si el recordado ya no está entre `banks`, «Todo» (null).
 */
export function useBank(
  storage: string,
  banks: Account[],
): [number | null, (id: number | null) => void] {
  const [chosen, setChosen] = useState<number | null>(() => load(storage));
  const account = banks.some((a) => a.id === chosen) ? chosen : null;
  function choose(id: number | null) {
    setChosen(id);
    save(storage, id);
  }
  return [account, choose];
}
