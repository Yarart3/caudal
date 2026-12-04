import { createContext, useContext } from 'react';

/**
 * Ocultar el dinero (R.6i): por defecto, todas las cantidades salen como «••• €» para que nadie
 * las vea de reojo en la pantalla; con el ojo de la cabecera se enseñan. No se guarda: al
 * recargar la página o al volver a entrar, vuelven a estar ocultas.
 *
 * Los formateadores de `format.ts` miran `moneyHidden()`. `App` guarda el estado y, al cambiarlo,
 * vuelve a pintar todas las pantallas, así que no hace falta tocar cada componente.
 */

export const MASK = '•••';

let hidden = true;

export function moneyHidden(): boolean {
  return hidden;
}

/** Solo lo llama `App`, antes de pintar las pantallas. */
export function syncMoneyHidden(value: boolean): void {
  hidden = value;
}

/** Textos que vienen ya escritos del servidor (los avisos): «350 €» → «••• €». */
export function maskMoneyText(text: string): string {
  return hidden ? text.replace(/[-+−]?\d[\d.]*(?:,\d+)?\s?€/g, `${MASK} €`) : text;
}

export type Privacy = { hidden: boolean; setHidden: (value: boolean) => void };

export const PrivacyContext = createContext<Privacy>({ hidden: true, setHidden: () => {} });

export function usePrivacy(): Privacy {
  return useContext(PrivacyContext);
}
