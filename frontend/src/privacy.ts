import { createContext, useContext, useEffect, useState } from 'react';

/**
 * Dinero oculto (R.6i): cada tarjeta con cantidades tiene su propio ojo y lo elegido se
 * recuerda en el navegador (R.6k); en Movimientos, por banco (R.6o). Al lado del título de cada
 * pantalla, un ojo general lo enseña u oculta todo de golpe (R.6o).
 *
 * Cómo funciona: `MoneyScope` (components/MoneyScope.tsx) guarda si su tarjeta está oculta. Los formateadores de
 * `format.ts` miran `moneyHidden()`, y cada componente que formatea dinero llama primero a
 * `useMoneyHidden()`, que pone ese valor con el de su tarjeta antes de pintar. Como el cuerpo
 * de un componente se ejecuta de un tirón, lo que formatea ve siempre el de su tarjeta. Fuera de
 * una tarjeta con ojo (formularios, vista previa de una importación), el dinero se ve.
 */

export const MASK = '•••';

let hidden = false;

export function moneyHidden(): boolean {
  return hidden;
}

export type Scope = { hidden: boolean; toggle: () => void } | null;
export const ScopeContext = createContext<Scope>(null);

/** Primero en cada componente que formatea dinero: devuelve si su tarjeta lo oculta. */
export function useMoneyHidden(): boolean {
  const scope = useContext(ScopeContext);
  const value = scope?.hidden ?? false;
  // eslint-disable-next-line react-hooks/globals -- a propósito: ver el comentario de arriba
  hidden = value;
  return value;
}

/** Textos que vienen ya escritos del servidor (los avisos): «350 €» → «••• €». */
export function maskMoneyText(text: string): string {
  return hidden ? text.replace(/[-+−]?\d[\d.]*(?:,\d+)?\s?€/g, `${MASK} €`) : text;
}

// ---------- Lo que se recuerda de cada ojo (R.6k) y el ojo general (R.6o) ----------

const STORAGE = 'caudal.eye.'; // + tarjeta: «visible» u «hidden», lo elegido en esa tarjeta
const ALL = 'caudal.eyes'; // «visible» = el ojo general lo enseña todo; sin nada, todo oculto
export const EYES_EVENT = 'caudal:eyes'; // el ojo general ha cambiado: cada tarjeta vuelve a mirar

/**
 * Sufijo de las tarjetas de dentro (R.6o): en Movimientos, cada banco recuerda sus ojos por su
 * cuenta. «Todo» no lleva sufijo (así conserva lo que ya estaba elegido).
 */
export const MoneyScopeSuffix = createContext('');

function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function allVisible(): boolean {
  return read(ALL) === 'visible';
}

/** Lo elegido en esa tarjeta y, si no se ha elegido nada, lo del ojo general */
export function loadHidden(id: string): boolean {
  const own = read(STORAGE + id);
  if (own === 'visible') return false;
  if (own === 'hidden') return true;
  return !allVisible();
}

export function saveHidden(id: string, hidden: boolean): void {
  try {
    localStorage.setItem(STORAGE + id, hidden ? 'hidden' : 'visible');
  } catch {
    // sin almacenamiento (modo privado): se olvida al recargar
  }
}

/** Ojo general (R.6o): todo a la vista u oculto de golpe, en todas las pantallas y bancos. */
export function useAllMoney(): [boolean, () => void] {
  const [visible, setVisible] = useState(allVisible);
  useEffect(() => {
    const update = () => setVisible(allVisible());
    window.addEventListener(EYES_EVENT, update);
    return () => window.removeEventListener(EYES_EVENT, update);
  }, []);
  function toggle() {
    const next = !visible;
    try {
      // Lo elegido tarjeta a tarjeta se olvida: manda el ojo general
      for (let i = localStorage.length - 1; i >= 0; i--) {
        const k = localStorage.key(i);
        if (k?.startsWith(STORAGE)) localStorage.removeItem(k);
      }
      if (next) localStorage.setItem(ALL, 'visible');
      else localStorage.removeItem(ALL);
    } catch {
      // sin almacenamiento: solo cambia lo que se ve ahora
    }
    setVisible(next);
    window.dispatchEvent(new Event(EYES_EVENT));
  }
  return [visible, toggle];
}
