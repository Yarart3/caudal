import {
  useEffect,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { useAuth } from './auth/AuthContext';
import { BackupIndicator } from './components/BackupIndicator';
import { Modal } from './components/Modal';
import { AllMoneyEye } from './components/MoneyScope';
import { useScreenLayout } from './hooks/useLayout';
import { useReviewCount } from './hooks/useReviewCount';
import { Logo } from './Logo';

export type Section = 'Patrimonio' | 'Movimientos' | 'Inversiones' | 'Ajustes' | 'Más';

type Tab = { id: string; name: Section; path: string; icon: ReactNode };

/** Las pestañas, con su icono (el mismo en la barra lateral plegada y en la de abajo del móvil) */
const SECTIONS: Tab[] = [
  {
    id: 'patrimonio',
    name: 'Patrimonio',
    path: '/patrimonio',
    icon: (
      <>
        <path d="M12 3a9 9 0 1 0 9 9h-9z" />
        <path d="M15 3.5A9 9 0 0 1 20.5 9H15z" />
      </>
    ),
  },
  {
    id: 'movimientos',
    name: 'Movimientos',
    path: '/movimientos',
    icon: (
      <>
        <path d="M7 4v16M3 16l4 4 4-4" />
        <path d="M17 20V4M13 8l4-4 4 4" />
      </>
    ),
  },
  {
    id: 'inversiones',
    name: 'Inversiones',
    path: '/inversiones',
    icon: (
      <>
        <path d="M3 17l6-6 4 4 8-8" />
        <path d="M15 7h6v6" />
      </>
    ),
  },
  {
    id: 'ajustes',
    name: 'Ajustes',
    path: '/ajustes',
    icon: (
      <>
        <path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0" />
        <circle cx="16" cy="6" r="2" />
        <circle cx="10" cy="12" r="2" />
        <circle cx="18" cy="18" r="2" />
      </>
    ),
  },
];

/** Las pestañas en el orden de Ajustes → Pantallas → Barra lateral (R.6o) */
function useTabs(): Tab[] {
  const order = useScreenLayout('barra');
  return order.flatMap((b) => SECTIONS.filter((t) => t.id === b.id));
}

function Icon({ children }: { children: ReactNode }) {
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
      {children}
    </svg>
  );
}

// Ancho de la barra lateral y si está plegada (R.6o). Es cosa de cada equipo (localStorage),
// como el tema: en el Mac y en el PC no tiene por qué ser igual.
const SIDE_STORAGE = 'caudal.side';
const SIDE_DEFAULT = 232;
const SIDE_MIN = 180;
const SIDE_MAX = 360;
const SIDE_FOLDED = 68;
/** Al arrastrar el borde por debajo de esto, se pliega */
const SIDE_FOLD_AT = 130;

type SideState = { width: number; folded: boolean };

const clampWidth = (w: number) => Math.round(Math.min(SIDE_MAX, Math.max(SIDE_MIN, w)));

function loadSide(): SideState {
  try {
    const saved = JSON.parse(localStorage.getItem(SIDE_STORAGE) ?? 'null') as SideState | null;
    if (saved && typeof saved.width === 'number' && typeof saved.folded === 'boolean') {
      return { width: clampWidth(saved.width), folded: saved.folded };
    }
  } catch {
    // Lo guardado no vale: el de fábrica
  }
  return { width: SIDE_DEFAULT, folded: false };
}

function saveSide(side: SideState) {
  localStorage.setItem(SIDE_STORAGE, JSON.stringify(side));
}

/** Plegar y cambiar el ancho de la barra lateral, arrastrando el borde o con el teclado */
function useSide() {
  const [side, setSide] = useState<SideState>(loadSide);
  const [dragging, setDragging] = useState(false);

  function update(next: SideState) {
    setSide(next);
    saveSide(next);
  }

  function fromPointer(x: number): SideState {
    // La barra empieza en el borde izquierdo de la ventana: el ancho es la x del ratón
    return x < SIDE_FOLD_AT ? { ...side, folded: true } : { width: clampWidth(x), folded: false };
  }

  const grip = {
    onPointerDown(e: PointerEvent<HTMLDivElement>) {
      e.preventDefault();
      e.currentTarget.setPointerCapture(e.pointerId);
      setDragging(true);
    },
    onPointerMove(e: PointerEvent<HTMLDivElement>) {
      if (dragging) setSide(fromPointer(e.clientX));
    },
    onPointerUp(e: PointerEvent<HTMLDivElement>) {
      if (!dragging) return;
      setDragging(false);
      update(fromPointer(e.clientX));
    },
    onDoubleClick() {
      update({ width: SIDE_DEFAULT, folded: false });
    },
    onKeyDown(e: KeyboardEvent<HTMLDivElement>) {
      const step = e.key === 'ArrowLeft' ? -16 : e.key === 'ArrowRight' ? 16 : 0;
      if (step === 0) return;
      e.preventDefault();
      if (side.folded) {
        if (step > 0) update({ ...side, folded: false });
      } else if (step < 0 && side.width <= SIDE_MIN) {
        update({ ...side, folded: true });
      } else {
        update({ width: clampWidth(side.width + step), folded: false });
      }
    },
  };

  return {
    folded: side.folded,
    width: side.folded ? SIDE_FOLDED : side.width,
    dragging,
    toggle: () => update({ ...side, folded: !side.folded }),
    grip,
  };
}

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
  const tabs = useTabs();
  const side = useSide();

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
    await logout();
    navigate('/entrar', { replace: true });
  }

  function add(path: string) {
    setAdding(false);
    navigate(path);
  }

  const pending = reviewCount ?? 0;
  // En el móvil, Ajustes va dentro de «Más»: abajo, las otras tres en el orden elegido
  const mobileTabs = tabs.filter((t) => t.id !== 'ajustes');
  const tabButton = ({ name, path, icon }: Tab) => (
    <TabButton
      key={name}
      label={name}
      on={current === name}
      count={name === 'Movimientos' ? pending : 0}
      onClick={() => navigate(withMonth(path))}
      icon={icon}
    />
  );

  return (
    <div
      className={side.dragging ? 'shell resizing' : 'shell'}
      style={{ '--side-w': `${side.width}px` } as CSSProperties}
    >
      <aside className={side.folded ? 'side no-print folded' : 'side no-print'}>
        <div className="side-head">
          <Logo />
          <span className="num side-text" style={{ fontWeight: 700, fontSize: 18 }}>
            Caudal
          </span>
          <button
            type="button"
            className="side-fold"
            onClick={side.toggle}
            aria-expanded={!side.folded}
            aria-label={side.folded ? 'Desplegar la barra lateral' : 'Plegar la barra lateral'}
            title={side.folded ? 'Desplegar' : 'Plegar'}
          >
            <Icon>
              <rect x="3" y="4" width="18" height="16" rx="2" />
              <path d="M9 4v16" />
              <path d={side.folded ? 'M13 10l2 2-2 2' : 'M16 10l-2 2 2 2'} />
            </Icon>
          </button>
        </div>
        <nav className="sidenav" aria-label="Secciones">
          {tabs.map(({ name, path, icon }) => {
            const on = name === current;
            const count = name === 'Movimientos' ? pending : 0;
            return (
              <button
                key={name}
                type="button"
                className={on ? 'on' : undefined}
                aria-current={on ? 'page' : undefined}
                aria-label={side.folded ? name : undefined}
                title={side.folded ? name : undefined}
                onClick={() => navigate(withMonth(path))}
              >
                <Icon>{icon}</Icon>
                <span className="side-text">{name}</span>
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
        <div className="side-user">
          <span
            className="avatar"
            style={{ width: 36, height: 36, fontSize: 15, background: user.color }}
            title={side.folded ? user.display_name : undefined}
            aria-hidden="true"
          >
            {user.initial}
          </span>
          <strong className="side-text side-user-name">{user.display_name}</strong>
          <button
            type="button"
            className="side-fold"
            onClick={handleLogout}
            disabled={leaving}
            aria-label="Cerrar sesión"
            title={leaving ? 'Saliendo…' : 'Cerrar sesión'}
          >
            <Icon>
              <path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3" />
              <path d="M10 17l-5-5 5-5M5 12h11" />
            </Icon>
          </button>
        </div>
        <div
          className="side-grip"
          role="separator"
          aria-orientation="vertical"
          aria-label="Ancho de la barra lateral (flechas para cambiarlo, doble clic para el de fábrica)"
          aria-valuemin={SIDE_FOLDED}
          aria-valuemax={SIDE_MAX}
          aria-valuenow={side.width}
          tabIndex={0}
          title="Arrastra para cambiar el ancho · doble clic: el de fábrica"
          {...side.grip}
        />
      </aside>

      <main className="content">
        <header className="between top">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4, minWidth: 0 }}>
            <span className="with-eye">
              <h1 className="page-title">{title}</h1>
              <AllMoneyEye />
            </span>
            <span className="no-print desk-only">
              <BackupIndicator />
            </span>
            <span className="print-only muted" style={{ fontSize: 13 }}>
              Caudal · {user.display_name} · {new Date().toLocaleDateString('es-ES')}
            </span>
          </div>
          <div className="row no-print desk-only" style={{ flexWrap: 'wrap', gap: 12 }}>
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
        </header>
        {children}
      </main>

      <nav className="bottomnav mob-only no-print" aria-label="Secciones">
        {mobileTabs.slice(0, 2).map(tabButton)}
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
        {mobileTabs.slice(2).map(tabButton)}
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
      <Icon>{icon}</Icon>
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
