import { api } from '../api';
import { formatDate, formatEur, formatMonth, formatMonthShort } from '../format';
import { useDashboard } from '../hooks/useDashboard';

const loadForecast = (month?: string) => api.forecast(month);
const TOP_CATEGORIES = 5;

/**
 * Previsión del gasto del mes siguiente al elegido (Fase 5): los recurrentes que tocan ese mes
 * más la media del resto del gasto de los últimos 3 meses con movimientos.
 */
export function ForecastCard({ month }: { month?: string }) {
  const { data, error } = useDashboard(loadForecast, month);
  const top = data?.categories.slice(0, TOP_CATEGORIES) ?? [];

  return (
    <div className="card panel">
      <div className="between">
        <h2>Previsión de gasto</h2>
        {data && data.based_on.length > 0 && (
          <span className="muted" style={{ fontSize: 13 }}>
            {formatMonth(data.month)}
          </span>
        )}
      </div>
      {error && (
        <p className="err" role="alert">
          {error}
        </p>
      )}
      {!data && !error && <p className="muted">Cargando…</p>}
      {data && data.based_on.length === 0 && (
        <p className="muted">
          Cuando importes algún extracto, aquí verás cuánto vas a gastar el mes que viene.
        </p>
      )}
      {data && data.based_on.length > 0 && (
        <>
          <div>
            <div className="num" style={{ fontSize: 28, fontWeight: 600 }}>
              {formatEur(data.total)}
            </div>
            <span className="muted" style={{ fontSize: 13 }}>
              {formatEur(data.recurring_total)} de pagos recurrentes +{' '}
              {formatEur(data.variable_average)} de media del resto (
              {data.based_on.map(formatMonthShort).join(', ')})
            </span>
          </div>
          {top.map((category) => (
            <div className="list-row" key={category.category_id ?? 'none'}>
              <span className="row" style={{ gap: 8 }}>
                <span className="dot" style={{ background: category.color }} />
                {category.name}
              </span>
              <span className="num" style={{ whiteSpace: 'nowrap' }}>
                {formatEur(category.amount)}
              </span>
            </div>
          ))}
          {data.recurring.length > 0 && (
            <span className="muted" style={{ fontSize: 13 }}>
              Recurrentes previstos:{' '}
              {data.recurring
                .map((r) => `${r.description} (${formatEur(r.amount)}, ${formatDate(r.date)})`)
                .join(' · ')}
            </span>
          )}
          {data.based_on.length < 3 && (
            <span className="muted" style={{ fontSize: 13 }}>
              Solo hay {data.based_on.length} {data.based_on.length === 1 ? 'mes' : 'meses'} con
              movimientos: la previsión mejorará con más historial.
            </span>
          )}
        </>
      )}
    </div>
  );
}
