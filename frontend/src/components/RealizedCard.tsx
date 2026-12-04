import { useEffect, useState } from 'react';
import { api, errorMessage, type RealizedYear } from '../api';
import { onDataChanged } from '../events';
import { formatDate, formatEur, formatShares } from '../format';
import { useMoneyHidden } from '../privacy';
import { Eye, MoneyScope } from './MoneyScope';

const signColor = (amount: string) => (Number(amount) >= 0 ? 'var(--good)' : 'var(--bad)');
const signed = (amount: string) => (Number(amount) > 0 ? '+' : '') + formatEur(amount);

/**
 * Ganancias realizadas por año (Fase 5): lo ganado o perdido en las ventas (FIFO por producto),
 * los dividendos y las comisiones de cada año. Informativo: no es la declaración de la renta.
 */
export function RealizedCard(props: { longTerm: boolean }) {
  return (
    <MoneyScope id="RealizedCard">
      <RealizedCardBody {...props} />
    </MoneyScope>
  );
}

function RealizedCardBody({ longTerm }: { longTerm: boolean }) {
  useMoneyHidden();
  const [years, setYears] = useState<RealizedYear[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let alive = true;
    api
      .realized(longTerm)
      .then((result) => {
        if (!alive) return;
        setYears(result);
        setError(null);
      })
      .catch((err: unknown) => alive && setError(errorMessage(err)));
    return () => {
      alive = false;
    };
  }, [longTerm, reload]);

  useEffect(() => onDataChanged(() => setReload((n) => n + 1)), []);

  return (
    <section className="card panel">
      <h2 className="with-eye">
        Ganancias realizadas por año <Eye />
      </h2>
      {error && (
        <p className="err" role="alert">
          {error}
        </p>
      )}
      {years === null && !error && <p className="muted">Cargando…</p>}
      {years !== null && years.length === 0 && (
        <p className="muted" style={{ margin: 0 }}>
          Aparecerán cuando apuntes una venta, un dividendo o una comisión.
        </p>
      )}
      {years?.map((y) => (
        <details key={y.year} className="realized-year">
          <summary className="list-row">
            <span>
              <strong>{y.year}</strong>{' '}
              <span className="muted">
                · {y.sales.length} {y.sales.length === 1 ? 'venta' : 'ventas'}
                {Number(y.dividends) > 0 && ` · dividendos ${formatEur(y.dividends)}`}
                {Number(y.fees) > 0 && ` · comisiones ${formatEur(y.fees)}`}
              </span>
            </span>
            <span className="tnum" style={{ fontWeight: 700, color: signColor(y.net) }}>
              {signed(y.net)}
            </span>
          </summary>
          {y.sales.length > 0 && (
            <div style={{ overflowX: 'auto' }}>
              <table style={{ minWidth: 560 }}>
                <thead>
                  <tr>
                    <th>Fecha</th>
                    <th>Producto</th>
                    <th className="r">Participaciones</th>
                    <th className="r">Coste</th>
                    <th className="r">Venta</th>
                    <th className="r">Resultado</th>
                  </tr>
                </thead>
                <tbody>
                  {y.sales.map((s, i) => (
                    <tr key={`${s.product_id}-${s.date}-${i}`}>
                      <td>{formatDate(s.date)}</td>
                      <td>{s.product_name}</td>
                      <td className="r tnum">{formatShares(s.shares)}</td>
                      <td className="r tnum">{formatEur(s.cost)}</td>
                      <td className="r tnum">{formatEur(s.proceeds)}</td>
                      <td className="r tnum" style={{ fontWeight: 600, color: signColor(s.gain) }}>
                        {signed(s.gain)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="muted" style={{ fontSize: 13, margin: '6px 0 0' }}>
                Ganancias {formatEur(y.gains)} · pérdidas {formatEur(y.losses)}
              </p>
            </div>
          )}
        </details>
      ))}
      <span className="muted" style={{ fontSize: 12 }}>
        Coste por FIFO (se venden primero las participaciones más antiguas de cada producto, sumando
        todas las cuentas). Es informativo: no aplica reglas fiscales como la de los dos meses.
      </span>
    </section>
  );
}
