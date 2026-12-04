import { useCallback, type ReactNode } from 'react';
import { api } from '../api';
import { useDashboard } from '../hooks/useDashboard';
import { addMonths, formatEur, formatEurRounded, monthName } from '../format';
import { Blocks } from './Blocks';
import { Donut, IncomeExpenseChart } from './Charts';
import { Kpi } from './Kpi';
import { RecurringCard } from './RecurringCard';
import { MonthSelect } from './MonthSelect';
import { Eye, Money, MoneyScope } from './MoneyScope';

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
          dinero: (
            <Kpi
              label="Dinero en cuentas"
              value={() => formatEur(data.cash_total)}
              hint="Liquidez disponible"
            />
          ),
          ingresos: (
            <Kpi
              label="Ingresos del mes"
              value={() => formatEurRounded(data.income)}
              hint={`Ingresos de ${monthName(data.month)}`}
              color="var(--good)"
            />
          ),
          gastos: (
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
          ),
          'tasa-ahorro': (
            <Kpi
              label="Tasa de ahorro"
              value={data.savings_rate === null ? '—' : `${data.savings_rate} %`}
              hint={() => `Ahorrado: ${formatEurRounded(data.savings)}`}
            />
          ),
          recurrentes: <RecurringCard month={data.month} accountId={accountId} />,
          'ingresos-gastos': <IncomeExpenseChart history={data.history} />,
          categorias: (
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
          ),
          ...others,
        }}
      />
    </>
  );
}
