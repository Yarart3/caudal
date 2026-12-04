import type { CSSProperties, ReactNode } from 'react';
import { useScreenLayout } from '../hooks/useLayout';
import type { Screen } from '../layout';

/**
 * Pinta las tarjetas de una pantalla en el orden de Ajustes → Pantallas (R.6m): primero la fila
 * de indicadores y después el resto en una rejilla. `blocks` da el contenido de cada una; si es
 * null o no está (por ejemplo, sin inversiones todavía), no se pinta.
 */
export function Blocks({
  screen,
  blocks,
}: {
  screen: Screen;
  blocks: Partial<Record<string, ReactNode>>;
}) {
  const layout = useScreenLayout(screen).filter((b) => b.visible && blocks[b.id] != null);
  const kpis = layout.filter((b) => b.size === 'kpi');
  const cards = layout.filter((b) => b.size !== 'kpi');
  return (
    <>
      {kpis.length > 0 && (
        // Con menos de 4 indicadores, se reparten el ancho (sin hueco al final)
        <section className="k4" style={{ '--kpis': Math.min(4, kpis.length) } as CSSProperties}>
          {kpis.map((b) => (
            <BlockSlot key={b.id}>{blocks[b.id]}</BlockSlot>
          ))}
        </section>
      )}
      {cards.length > 0 && (
        <section className="blocks">
          {cards.map((b) => (
            <div key={b.id} className={`block b-${b.size}`}>
              {blocks[b.id]}
            </div>
          ))}
        </section>
      )}
    </>
  );
}

function BlockSlot({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
