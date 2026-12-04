import { useContext, useEffect, useState, type ReactNode } from 'react';
import {
  EYES_EVENT,
  loadHidden,
  MoneyScopeSuffix,
  saveHidden,
  ScopeContext,
  useAllMoney,
  useMoneyHidden,
} from '../privacy';

// Las piezas del dinero oculto con un ojo por tarjeta (R.6i); la explicación, en privacy.ts.

/**
 * Una tarjeta con su ojo. Empieza como diga el ojo general (oculta, si nunca se ha tocado),
 * salvo que en esa tarjeta se eligiera otra cosa: se recuerda en este navegador, por tarjeta
 * (`id`; R.6k) y, dentro de `MoneyScopeSuffix`, por banco (R.6o).
 */
export function MoneyScope({ id, children }: { id: string; children: ReactNode }) {
  const key = id + useContext(MoneyScopeSuffix);
  // `key`: al cambiar de banco, la tarjeta lee lo suyo desde cero
  return (
    <Scope key={key} storageKey={key}>
      {children}
    </Scope>
  );
}

function Scope({ storageKey, children }: { storageKey: string; children: ReactNode }) {
  const [isHidden, setHidden] = useState(() => loadHidden(storageKey));
  useEffect(() => {
    const update = () => setHidden(loadHidden(storageKey));
    window.addEventListener(EYES_EVENT, update);
    return () => window.removeEventListener(EYES_EVENT, update);
  }, [storageKey]);
  function toggle() {
    const next = !isHidden;
    setHidden(next);
    saveHidden(storageKey, next);
  }
  return (
    <ScopeContext.Provider value={{ hidden: isHidden, toggle }}>{children}</ScopeContext.Provider>
  );
}

function EyeIcon({ crossed }: { crossed: boolean }) {
  return (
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
      {crossed && <path d="M4 4l16 16" />}
    </svg>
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
      <EyeIcon crossed={scope.hidden} />
    </button>
  );
}

/** El ojo general, al lado del título de cada pantalla */
export function AllMoneyEye() {
  const [visible, toggle] = useAllMoney();
  const label = visible ? 'Ocultar todas las cantidades' : 'Mostrar todas las cantidades';
  return (
    <button
      type="button"
      className="eye-btn eye-all no-print"
      onClick={toggle}
      aria-pressed={visible}
      aria-label={label}
      title={label}
    >
      <EyeIcon crossed={!visible} />
    </button>
  );
}

/** Una cantidad suelta dentro de una tarjeta con ojo: `<Money>{() => formatEur(x)}</Money>`. */
export function Money({ children }: { children: () => string }) {
  useMoneyHidden();
  return <>{children()}</>;
}
