import { useRef, useState } from 'react';
import { errorMessage } from '../api';
import { useFold } from '../hooks/useFold';
import { saveLayout, useSavedLayout } from '../hooks/useLayout';
import { FoldTitle } from './FoldTitle';
import { resolveLayout, SCREENS, type BlockDef, type SavedLayout, type Screen } from '../layout';

/**
 * Ajustes → Pantallas (R.6m): qué tarjetas salen en Patrimonio, Movimientos e Inversiones y en
 * qué orden. Se guarda al momento en el servidor: es igual en el móvil y en el ordenador. Los
 * indicadores van siempre en la fila de arriba; el resto, debajo.
 */
export function ScreensCard() {
  const server = useSavedLayout();
  // Lo que se ve cambia al momento; al servidor se manda en orden, uno detrás de otro, para que
  // ningún clic se pierda aunque se pulse rápido
  const [local, setLocal] = useState<SavedLayout | null | undefined>(undefined);
  const saved = local !== undefined ? local : server;
  const queue = useRef<Promise<void>>(Promise.resolve());
  const [open, toggleOpen] = useFold('screens');
  const [screen, setScreen] = useState<Screen>('movimientos');
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null);
  const blocks = resolveLayout(screen, saved ?? null);
  const kpis = blocks.filter((b) => b.size === 'kpi');
  const cards = blocks.filter((b) => b.size !== 'kpi');

  function store(next: BlockDef[] | null) {
    const rest = { ...(saved ?? {}) };
    if (next === null) delete rest[screen];
    else rest[screen] = next.map((b) => ({ id: b.id, visible: b.visible }));
    const layout = Object.keys(rest).length > 0 ? rest : null;
    setLocal(layout);
    setStatus({ ok: true, text: 'Guardando…' });
    queue.current = queue.current.then(() =>
      saveLayout(layout).then(
        () => setStatus({ ok: true, text: 'Guardado' }),
        (err: unknown) => setStatus({ ok: false, text: errorMessage(err) }),
      ),
    );
  }

  /** Cambia una lista (indicadores o tarjetas) y guarda la pantalla entera */
  function change(group: BlockDef[], next: BlockDef[]) {
    store(group === kpis ? [...next, ...cards] : [...kpis, ...next]);
  }

  function toggle(group: BlockDef[], id: string) {
    change(
      group,
      group.map((b) => (b.id === id ? { ...b, visible: !b.visible } : b)),
    );
  }

  function move(group: BlockDef[], index: number, step: -1 | 1) {
    const next = [...group];
    const [item] = next.splice(index, 1);
    next.splice(index + step, 0, item);
    change(group, next);
  }

  const title = SCREENS.find((s) => s.screen === screen)?.title ?? '';

  return (
    <section className="card panel">
      <FoldTitle
        id="fold-screens"
        title="Pantallas"
        count={SCREENS.length}
        open={open}
        onToggle={toggleOpen}
      />
      {open && (
        <>
          <p className="muted" style={{ fontSize: 13, margin: 0 }}>
            Elige qué se ve en cada pestaña y en qué orden, y el orden de la barra lateral. Lo que
            quites no se borra: puedes volver a ponerlo cuando quieras. Se guarda al momento y vale
            también en el móvil.
          </p>
          <div className="seg" role="group" aria-label="Pantalla">
            {SCREENS.map((s) => (
              <button
                key={s.screen}
                type="button"
                className={screen === s.screen ? 'on' : undefined}
                aria-pressed={screen === s.screen}
                onClick={() => {
                  setScreen(s.screen);
                  setStatus(null);
                }}
              >
                {s.title}
              </button>
            ))}
          </div>
          {saved === undefined ? (
            <p className="muted">Cargando…</p>
          ) : screen === 'barra' ? (
            <div className="screens-lists">
              <BlockList
                title="Orden de las pestañas (en el móvil, Ajustes va en «Más»)"
                group={cards}
                fixed
                onToggle={() => undefined}
                onMove={(i, step) => move(cards, i, step)}
              />
            </div>
          ) : (
            <div className="screens-lists">
              <BlockList
                title="Indicadores (fila de arriba)"
                group={kpis}
                onToggle={(id) => toggle(kpis, id)}
                onMove={(i, step) => move(kpis, i, step)}
              />
              <BlockList
                title="Tarjetas"
                group={cards}
                onToggle={(id) => toggle(cards, id)}
                onMove={(i, step) => move(cards, i, step)}
              />
            </div>
          )}
          <div className="row" style={{ gap: 12, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-sm"
              disabled={!saved?.[screen]}
              onClick={() => store(null)}
            >
              Volver al orden de fábrica de {screen === 'barra' ? 'la barra lateral' : title}
            </button>
            {status && (
              <span className={status.ok ? 'muted' : 'err'} role="status" style={{ fontSize: 13 }}>
                {status.text}
              </span>
            )}
          </div>
        </>
      )}
    </section>
  );
}

function BlockList({
  title,
  group,
  fixed = false,
  onToggle,
  onMove,
}: {
  title: string;
  group: BlockDef[];
  /** Solo se ordenan, sin casilla para ocultar (la barra lateral) */
  fixed?: boolean;
  onToggle: (id: string) => void;
  onMove: (index: number, step: -1 | 1) => void;
}) {
  return (
    <div>
      <h3 className="muted" style={{ fontSize: 13, margin: '0 0 6px' }}>
        {title}
      </h3>
      <ul className="screens-list">
        {group.map((b, i) => (
          <li key={b.id} className={b.visible ? undefined : 'off'}>
            {fixed ? (
              <span>{b.label}</span>
            ) : (
              <label className="check" style={{ minHeight: 0 }}>
                <input type="checkbox" checked={b.visible} onChange={() => onToggle(b.id)} />
                {b.label}
              </label>
            )}
            <span className="row" style={{ gap: 4 }}>
              <button
                type="button"
                className="btn btn-sm move-btn"
                disabled={i === 0}
                onClick={() => onMove(i, -1)}
                aria-label={`Subir «${b.label}»`}
                title="Subir"
              >
                ▲
              </button>
              <button
                type="button"
                className="btn btn-sm move-btn"
                disabled={i === group.length - 1}
                onClick={() => onMove(i, 1)}
                aria-label={`Bajar «${b.label}»`}
                title="Bajar"
              >
                ▼
              </button>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
