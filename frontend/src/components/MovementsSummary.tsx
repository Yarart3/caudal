import { useCallback } from 'react';
import { api } from '../api';
import { useDashboard } from '../hooks/useDashboard';
import { addMonths, formatEurRounded, monthName } from '../format';
import { Donut, IncomeExpenseChart } from './Charts';
import { Kpi } from './Kpi';
import { MonthSelect } from './MonthSelect';
import { Eye, Money, MoneyScope } from './MoneyScope';

/** Parte de arriba de Movimientos: 4 indicadores, ingresos vs gastos y gasto por categoría.
 * Sin transferencias internas (DISENO 9.1). Con `accountId`, solo esa cuenta (R.6k). */
export function MovementsSummary({
  month,
  onMonth,
  accountId,
}: {
  month?: string;
  onMonth: (month: string) => void;
  accountId: number | null;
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
      <section className="k4">
        <Kpi
          label="Dinero en cuentas"
          value={() => formatEurRounded(data.cash_total)}
          hint="Liquidez disponible"
        />
        <Kpi
          label="Ingresos del mes"
          value={() => formatEurRounded(data.income)}
          hint={`Ingresos de ${monthName(data.month)}`}
          color="var(--good)"
        />
        <Kpi
          label="Gastos del mes"
          value={() => formatEurRounded(data.expense)}
          hint={
            change === null
              ? `Sin gastos en ${previous}`
              : `${change > 0 ? '+' : ''}${change} % vs ${previous}`
          }
          color="var(--exp-text)"
        />
        <Kpi
          label="Tasa de ahorro"
          value={data.savings_rate === null ? '—' : `${data.savings_rate} %`}
          hint={() => `Ahorrado: ${formatEurRounded(data.savings)}`}
        />
      </section>
      <section className="r2">
        <IncomeExpenseChart history={data.history} />
        <MoneyScope id="gasto-por-categoria">
          <div className="card panel">
            <h2 className="with-eye">
              Gasto por categoría <Eye />
            </h2>
            {data.by_category.length === 0 ? (
              <p className="muted">Sin gastos en {monthName(data.month)}.</p>
            ) : (
              <Donut
                label="Gasto por categoría"
                slices={data.by_category.map((c) => ({
                  label: c.name,
                  amount: c.amount,
                  color: c.color,
                }))}
                center={
                  <>
                    <span className="muted" style={{ fontSize: 12 }}>
                      Total
                    </span>
                    <span className="num" style={{ fontWeight: 700, fontSize: 18 }}>
                      <Money>{() => formatEurRounded(data.expense)}</Money>
                    </span>
                  </>
                }
              />
            )}
          </div>
        </MoneyScope>
      </section>
    </>
  );
}
