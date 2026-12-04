import { useContext, useState, type ReactNode } from 'react';
import { ScopeContext, useMoneyHidden } from '../privacy';

// Las piezas del dinero oculto con un ojo por tarjeta (R.6i); la explicación, en privacy.ts.

/** Una tarjeta con su ojo: lo de dentro empieza oculto. */
export function MoneyScope({ children }: { children: ReactNode }) {
  const [isHidden, setHidden] = useState(true);
  return (
    <ScopeContext.Provider value={{ hidden: isHidden, toggle: () => setHidden(!isHidden) }}>
      {children}
    </ScopeContext.Provider>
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
