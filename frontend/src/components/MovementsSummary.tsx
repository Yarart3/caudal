import { useCallback, useState, type ReactNode } from 'react';
import { api, type Cashflow } from '../api';
import { useDashboard } from '../hooks/useDashboard';
import { addMonths, formatEur, formatSigned, monthName } from '../format';
import { Blocks } from './Blocks';
import { Donut, IncomeExpenseChart } from './Charts';
import { Kpi } from './Kpi';
import { RecurringCard } from './RecurringCard';
import { MonthSelect } from './MonthSelect';
import { Eye, Money, MoneyScope } from './MoneyScope';

const SIDE_STORAGE = 'caudal.categories.side';

/**
 * Movimientos: el mes y todas las tarjetas, en el orden de Ajustes → Pantallas (R.6m). Las
 * del resumen salen de aquí (indicadores, ingresos vs gastos, gasto por categoría; sin
 * transferencias internas, DISENO 9.1; con `accountId`, solo esa cuenta, R.6k); las demás
 * (presupuestos, lista…) las da la página en `others`.
 */
export function MovementsSummary({
  month,
  onMonth,
  accountId,
  others,
}: {
  month?: string;
  onMonth: (month: string) => void;
  accountId: number | null;
  others: Partial<Record<string, ReactNode>>;
}) {
  // useDashboard necesita una función estable: cambia solo al cambiar de cuenta
  const load = useCallback((m?: string) => api.cashflow(m, accountId), [accountId]);
  const { data, error } = useDashboard(load, month);

  if (error) {
    return (
      <p className="err" role="alert">
        {error}
      </p>
    );
  }
  if (!data) return <p className="muted">Cargando el resumen…</p>;

  const previous = monthName(addMonths(data.month, -1));
  const change = data.expense_change;
  return (
    <>
      <MonthSelect month={data.month} onChange={onMonth} />
      <Blocks
        screen="movimientos"
        blocks={{
          ingresos: (
            <Kpi
              label="Ingresos del mes"
              value={() => formatEur(data.income)}
              hint={`Ingresos de ${monthName(data.month)}`}
              color="var(--good)"
            />
          ),
          gastos: (
            <Kpi
              label="Gastos del mes"
              value={() => formatEur(data.expense)}
              hint={
                change === null
                  ? `Sin gastos en ${previous}`
                  : `${change > 0 ? '+' : ''}${change} % vs ${previous}`
              }
              color="var(--exp-text)"
            />
          ),
          balance: (
            <Kpi
              label="Balance del mes"
              value={() => formatSigned(data.savings)}
              hint={() => `Desde enero: ${formatSigned(data.year_savings)}`}
              color={Number(data.savings) >= 0 ? 'var(--good)' : 'var(--bad)'}
            />
          ),
          recurrentes: <RecurringCard month={data.month} accountId={accountId} />,
          'ingresos-gastos': <IncomeExpenseChart history={data.history} />,
          categorias: <CategoryCard data={data} />,
          ...others,
        }}
      />
    </>
  );
}

/**
 * «Por categoría» (R.6o): el donut de los gastos o de los ingresos del mes, con un selector.
 * Lo elegido se recuerda en este navegador.
 */
function CategoryCard({ data }: { data: Cashflow }) {
  const [side, setSide] = useState<'expense' | 'income'>(() =>
    localStorage.getItem(SIDE_STORAGE) === 'income' ? 'income' : 'expense',
  );
  function choose(next: 'expense' | 'income') {
    setSide(next);
    if (next === 'income') localStorage.setItem(SIDE_STORAGE, 'income');
    else localStorage.removeItem(SIDE_STORAGE);
  }
  const expense = side === 'expense';
  const slices = expense ? data.by_category : data.income_by_category;
  const title = expense ? 'Gasto por categoría' : 'Ingresos por categoría';
  return (
    <MoneyScope id="gasto-por-categoria">
      <div className="card panel">
        <div className="between">
          <h2 className="with-eye">
            {title} <Eye />
          </h2>
          <div className="seg" role="group" aria-label="Gastos o ingresos">
            <button
              type="button"
              className={expense ? 'on' : undefined}
              aria-pressed={expense}
              onClick={() => choose('expense')}
            >
              Gastos
            </button>
            <button
              type="button"
              className={expense ? undefined : 'on'}
              aria-pressed={!expense}
              onClick={() => choose('income')}
            >
              Ingresos
            </button>
          </div>
        </div>
        {slices.length === 0 ? (
          <p className="muted">
            Sin {expense ? 'gastos' : 'ingresos'} en {monthName(data.month)}.
          </p>
        ) : (
          <Donut
            label={title}
            slices={slices.map((c) => ({ label: c.name, amount: c.amount, color: c.color }))}
            center={
              <>
                <span className="muted" style={{ fontSize: 12 }}>
                  Total
                </span>
                <span className="num" style={{ fontWeight: 700, fontSize: 18 }}>
                  <Money>{() => formatEur(expense ? data.expense : data.income)}</Money>
                </span>
              </>
            }
          />
        )}
      </div>
    </MoneyScope>
  );
}
