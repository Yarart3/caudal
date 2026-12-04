import { useContext, useState, type ReactNode } from 'react';
import { ScopeContext, useMoneyHidden } from '../privacy';

// Las piezas del dinero oculto con un ojo por tarjeta (R.6i); la explicación, en privacy.ts.

const STORAGE = 'caudal.eye.';

function loadHidden(id: string): boolean {
  try {
    return localStorage.getItem(STORAGE + id) !== 'visible';
  } catch {
    return true;
  }
}

/**
 * Una tarjeta con su ojo. Empieza oculta, salvo que la última vez se dejara a la vista: lo que
 * se elige se recuerda en este navegador, por tarjeta (`id`; R.6k).
 */
export function MoneyScope({ id, children }: { id: string; children: ReactNode }) {
  const [isHidden, setHidden] = useState(() => loadHidden(id));
  function toggle() {
    const next = !isHidden;
    setHidden(next);
    try {
      if (next) localStorage.removeItem(STORAGE + id);
      else localStorage.setItem(STORAGE + id, 'visible');
    } catch {
      // sin almacenamiento (modo privado): se olvida al recargar
    }
  }
  return (
    <ScopeContext.Provider value={{ hidden: isHidden, toggle }}>{children}</ScopeContext.Provider>
  );
}

/** El ojo de una tarjeta: enseña u oculta sus cantidades. */
export function Eye() {
  const scope = useContext(ScopeContext);
  if (!scope) return null;
  const label = scope.hidden ? 'Mostrar las cantidades' : 'Ocultar las cantidades';
  return (
    <button
      type="button"
      className="eye-btn no-print"
      onClick={scope.toggle}
      aria-pressed={!scope.hidden}
      aria-label={label}
      title={label}
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" />
        <circle cx="12" cy="12" r="3" />
        {scope.hidden && <path d="M4 4l16 16" />}
      </svg>
    </button>
  );
}

/** Una cantidad suelta dentro de una tarjeta con ojo: `<Money>{() => formatEur(x)}</Money>`. */
export function Money({ children }: { children: () => string }) {
  useMoneyHidden();
  return <>{children()}</>;
}
