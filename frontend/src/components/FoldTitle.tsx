/** Título de una tarjeta plegable: un botón con ▸/▾, el nombre y cuántos elementos tiene */
export function FoldTitle({
  id,
  title,
  count,
  open,
  onToggle,
}: {
  id: string;
  title: string;
  count: number;
  open: boolean;
  onToggle: () => void;
}) {
  return (
    <h2 id={id}>
      <button type="button" className="fold-btn" aria-expanded={open} onClick={onToggle}>
        <span aria-hidden="true" className="muted">
          {open ? '▾' : '▸'}
        </span>{' '}
        {title} <span className="muted fold-count">{count}</span>
      </button>
    </h2>
  );
}
