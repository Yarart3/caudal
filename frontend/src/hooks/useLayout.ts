import { useEffect, useState } from 'react';
import { api } from '../api';
import { resolveLayout, type BlockDef, type SavedLayout, type Screen } from '../layout';

// Lo guardado en el servidor, una sola vez por sesión del navegador; al cambiarlo en Ajustes se
// avisa a las pantallas abiertas (R.6m).
let cache: SavedLayout | null | undefined; // undefined = aún no se ha pedido
let pending: Promise<SavedLayout | null> | null = null;
const listeners = new Set<() => void>();

function load(): Promise<SavedLayout | null> {
  pending ??= api
    .layout()
    .then((body) => {
      cache = body.layout;
      return cache;
    })
    .catch(() => {
      pending = null;
      return null; // sin conexión: el orden de fábrica
    });
  return pending;
}

/** Guarda lo elegido (null = orden de fábrica) y repinta las pantallas que lo usan. */
export async function saveLayout(next: SavedLayout | null): Promise<void> {
  const body = await api.saveLayout(next);
  cache = body.layout;
  listeners.forEach((notify) => notify());
}

/** Lo guardado tal cual (para Ajustes). `undefined` mientras carga. */
export function useSavedLayout(): SavedLayout | null | undefined {
  const [value, setValue] = useState(cache);
  useEffect(() => {
    const update = () => setValue(cache);
    listeners.add(update);
    if (cache === undefined) void load().then(update);
    return () => {
      listeners.delete(update);
    };
  }, []);
  return value;
}

/** Las tarjetas de una pantalla, en orden. Mientras carga, el orden de fábrica. */
export function useScreenLayout(screen: Screen): BlockDef[] {
  const saved = useSavedLayout();
  return resolveLayout(screen, saved ?? null);
}

/** Al cerrar sesión: el siguiente usuario tiene lo suyo. */
export function forgetLayout(): void {
  cache = undefined;
  pending = null;
}
