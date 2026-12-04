import { createContext, useContext } from 'react';

/**
 * Dinero oculto (R.6i): cada tarjeta con cantidades tiene su propio ojo. Al abrir la pantalla
 * salen como «••• €» y el ojo de esa tarjeta las enseña solo en ella. No se guarda: al recargar
 * o volver a entrar, vuelven a estar ocultas.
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
