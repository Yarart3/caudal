import type { Account } from '../api';

/** «Todo · imagin · Wise · …»: de qué banco es lo que se ve (R.6k; en Patrimonio, R.6o). */
export function BankTabs({
  banks,
  value,
  onChange,
}: {
  banks: Account[];
  value: number | null;
  onChange: (id: number | null) => void;
}) {
  if (banks.length < 2) return null;
  return (
    <div className="seg bank-tabs" role="group" aria-label="Banco">
      {[{ id: null, name: 'Todo' }, ...banks].map((b) => (
        <button
          key={b.id ?? 'todo'}
          type="button"
          className={value === b.id ? 'on' : undefined}
          aria-pressed={value === b.id}
          onClick={() => onChange(b.id)}
        >
          {b.name}
        </button>
      ))}
    </div>
  );
}
