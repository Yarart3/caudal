import { useEffect, useState, type ReactNode } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { useAuth } from './auth/AuthContext';
import { BackupIndicator } from './components/BackupIndicator';
import { Modal } from './components/Modal';
import { useReviewCount } from './hooks/useReviewCount';
import { Logo } from './Logo';
import { usePrivacy } from './privacy';

export type Section = 'Patrimonio' | 'Movimientos' | 'Inversiones' | 'Ajustes' | 'Más';

const SECTIONS: { name: Section; path: string }[] = [
  { name: 'Patrimonio', path: '/patrimonio' },
  { name: 'Movimientos', path: '/movimientos' },
  { name: 'Inversiones', path: '/inversiones' },
  { name: 'Ajustes', path: '/ajustes' },
];

/**
 * Lleva el mes elegido (`?mes=`) de una pestaña a otra: si miras octubre en Patrimonio y pasas
 * a Movimientos, sigues en octubre (R.6). Inversiones no lo usa, pero lo conserva para la vuelta.
 */
function useWithMonth(): (path: string) => string {
  const [params] = useSearchParams();
  const month = params.get('mes');
  return (path) => (month ? `${path}?mes=${encodeURIComponent(month)}` : path);
}

/** Añade un parámetro a una ruta que puede tener ya `?mes=` */
function withParam(path: string, param: string): string {
  return path + (path.includes('?') ? '&' : '?') + param;
}

/**
 * Marco de las pantallas con sesión. En el ordenador, barra lateral y cabecera con el usuario;
 * en el móvil (≤ 760 px), cabecera mínima y barra de abajo con el botón «+» (R.6).
 */
export function AppShell({
  title,
  current,
  printable = false,
  children,
}: {
  title: string;
  current: Section;
  /** Muestra «Imprimir / PDF» (solo en el ordenador) */
  printable?: boolean;
  children: ReactNode;
}) {
  const { user, logout, checkSession } = useAuth();
  const navigate = useNavigate();
  const withMonth = useWithMonth();
  const [leaving, setLeaving] = useState(false);
  const [adding, setAdding] = useState(false);
  const reviewCount = useReviewCount();
  const privacy = usePrivacy();

  // Al volver a la pestaña, comprueba si la sesión ha caducado mientras tanto
  useEffect(() => {
    function onVisible() {
      if (document.visibilityState === 'visible') checkSession();
    }
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [checkSession]);

  if (!user) return null; // RequireAuth ya se encarga de mandar a "¿Quién entra?"

  async function handleLogout() {
    setLeaving(true);
    privacy.setHidden(true); // quien entre después lo verá oculto
    await logout();
    navigate('/entrar', { replace: true });
  }

  function add(path: string) {
    setAdding(false);
    navigate(path);
  }

  const pending = reviewCount ?? 0;

  return (
    <div className="shell">
      <aside className="side no-print">
        <div className="row" style={{ padding: '0 8px' }}>
          <Logo />
          <span className="num" style={{ fontWeight: 700, fontSize: 18 }}>
            Caudal
          </span>
        </div>
        <nav className="sidenav" aria-label="Secciones">
          {SECTIONS.map(({ name, path }) => {
            const on = name === current;
            const count = name === 'Movimientos' ? pending : 0;
            return (
              <button
                key={name}
                type="button"
                className={on ? 'on' : undefined}
                aria-current={on ? 'page' : undefined}
                onClick={() => navigate(withMonth(path))}
              >
                {name}
                {count > 0 && (
                  <span className="count" title={`${count} por revisar`}>
                    {count}
                    <span className="sr-only"> por revisar</span>
                  </span>
                )}
              </button>
            );
          })}
        </nav>
        <div className="sidefoot">
          <strong style={{ color: '#fff' }}>Solo en tu casa</strong>
          <span>Tus datos no salen de tu servidor.</span>
        </div>
      </aside>

      <main className="content">
        <header className="between top">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4, minWidth: 0 }}>
            <h1 className="page-title">{title}</h1>
            <span className="no-print desk-only">
              <BackupIndicator />
            </span>
            <span className="print-only muted" style={{ fontSize: 13 }}>
              Caudal · {user.display_name} · {new Date().toLocaleDateString('es-ES')}
            </span>
          </div>
          <div className="row no-print" style={{ gap: 12 }}>
            <EyeButton
              hidden={privacy.hidden}
              onToggle={() => privacy.setHidden(!privacy.hidden)}
            />
            <div className="row desk-only" style={{ flexWrap: 'wrap', gap: 12 }}>
              {printable && (
                <button
                  type="button"
                  className="btn"
                  onClick={() => window.print()}
                  title="Imprime esta pestaña o guárdala como PDF (elige «Guardar como PDF» en la impresora)"
                >
                  Imprimir / PDF
                </button>
              )}
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => navigate('/movimientos/importar')}
              >
                Importar extracto
              </button>
              <div className="user-pill">
                <span
                  className="avatar"
                  style={{ width: 36, height: 36, fontSize: 15, background: user.color }}
                  aria-hidden="true"
                >
                  {user.initial}
                </span>
                <strong style={{ fontSize: 14 }}>{user.display_name}</strong>
                <button type="button" onClick={handleLogout} disabled={leaving}>
                  {leaving ? 'Saliendo…' : 'Cerrar sesión'}
                </button>
              </div>
            </div>
            <button
              type="button"
              className="avatar mob-only no-print me-btn"
              style={{ background: user.color }}
              onClick={() => navigate(withMonth('/mas'))}
              aria-label={`${user.display_name}: copias de seguridad, ajustes y cerrar sesión`}
            >
              {user.initial}
            </button>
          </div>
        </header>
        {children}
      </main>

      <nav className="bottomnav mob-only no-print" aria-label="Secciones">
        <TabButton
          label="Patrimonio"
          on={current === 'Patrimonio'}
          onClick={() => navigate(withMonth('/patrimonio'))}
          icon={
            <>
              <path d="M3 17l6-6 4 4 8-8" />
              <path d="M15 7h6v6" />
            </>
          }
        />
        <TabButton
          label="Movimientos"
          on={current === 'Movimientos'}
          count={pending}
          onClick={() => navigate(withMonth('/movimientos'))}
          icon={
            <>
              <path d="M7 4v16M3 16l4 4 4-4" />
              <path d="M17 20V4M13 8l4-4 4 4" />
            </>
          }
        />
        <button
          type="button"
          className="plus"
          onClick={() => setAdding(true)}
          aria-label="Añadir: importar extracto, movimiento o compra / venta"
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6">
            <path d="M12 5v14M5 12h14" strokeLinecap="round" />
          </svg>
        </button>
        <TabButton
          label="Inversiones"
          on={current === 'Inversiones'}
          onClick={() => navigate(withMonth('/inversiones'))}
          icon={
            <>
              <path d="M12 3a9 9 0 1 0 9 9h-9z" />
              <path d="M15 3.5A9 9 0 0 1 20.5 9H15z" />
            </>
          }
        />
        <TabButton
          label="Más"
          on={current === 'Más' || current === 'Ajustes'}
          onClick={() => navigate(withMonth('/mas'))}
          icon={<path d="M4 7h16M4 12h16M4 17h16" />}
        />
      </nav>

      {adding && (
        <Modal title="Añadir" onClose={() => setAdding(false)}>
          <div className="add-actions">
            <button type="button" className="act" onClick={() => add('/movimientos/importar')}>
              <strong>Importar extracto</strong>
              <span>Excel de tu banco</span>
            </button>
            <button
              type="button"
              className="act"
              onClick={() => add(withParam(withMonth('/movimientos'), 'nuevo=1'))}
            >
              <strong>Añadir movimiento</strong>
              <span>Un gasto o un ingreso a mano</span>
            </button>
            <button
              type="button"
              className="act"
              onClick={() => add('/inversiones?operacion=nueva')}
            >
              <strong>Añadir compra / venta</strong>
              <span>Una operación en tu cuenta de inversión</span>
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}

function TabButton({
  label,
  on,
  count = 0,
  onClick,
  icon,
}: {
  label: string;
  on: boolean;
  count?: number;
  onClick: () => void;
  icon: ReactNode;
}) {
  return (
    <button
      type="button"
      className={on ? 'tab on' : 'tab'}
      aria-current={on ? 'page' : undefined}
      onClick={onClick}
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
        {icon}
      </svg>
      {label}
      {count > 0 && (
        <span className="tab-count">
          {count}
          <span className="sr-only"> por revisar</span>
        </span>
      )}
    </button>
  );
}

/** El ojo de la cabecera (R.6i): enseña u oculta todas las cantidades de dinero. */
function EyeButton({ hidden, onToggle }: { hidden: boolean; onToggle: () => void }) {
  const label = hidden ? 'Mostrar las cantidades' : 'Ocultar las cantidades';
  return (
    <button
      type="button"
      className="eye-btn"
      onClick={onToggle}
      aria-pressed={!hidden}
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
        {hidden && <path d="M4 4l16 16" />}
      </svg>
    </button>
  );
}
