import { useEffect, useState, type ReactNode } from 'react';
import {
  api,
  type Account,
  type Benchmark,
  type InvestmentSummary,
  type Operation,
  type Position,
  type Positions,
} from '../api';
import { onDataChanged } from '../events';
import {
  formatDate,
  formatEur,
  formatEurRounded,
  formatMonth,
  formatMonthYearShort,
  formatPercent,
  formatPrice,
  formatShares,
  formatSignedRounded,
} from '../format';
import { kindLabel } from '../investmentLabels';
import { FoldTitle } from './FoldTitle';
import { InvestmentChartCard } from './InvestmentChart';
import { Blocks } from './Blocks';
import { Kpi } from './Kpi';
import { RealizedCard } from './RealizedCard';
import { useMoneyHidden } from '../privacy';
import { Eye, MoneyScope } from './MoneyScope';

const GOOD = 'var(--good)';
const WARN = 'var(--warn)';
const TAGS = {
  delay: { text: '~15 min', background: 'var(--soft)', color: 'var(--neutral)' },
  close: { text: 'Cierre', background: 'var(--info-bg)', color: 'var(--info)' },
  manual: { text: 'A mano', background: 'var(--soft)', color: 'var(--neutral)' },
  stale: { text: 'Desactualizado', background: 'var(--warn-bg)', color: WARN },
};

const signColor = (amount: string) => (Number(amount) >= 0 ? GOOD : 'var(--bad)');
const months = (count: number) => `${count} ${count === 1 ? 'mes seguido' : 'meses seguidos'}`;

/**
 * La pestaña Inversiones (Fase 3, parte 3.5), con las tarjetas en el orden de Ajustes →
 * Pantallas (R.6m): indicadores, gráfico con las posiciones, aportaciones, rentabilidad por año,
 * costes y, si se ponen, la comparativa con un indexado, dividendos y ganancias por año. Las de
 * la página (operaciones, productos…) llegan en `others`. Solo enseña datos: no da
 * recomendaciones.
 */
export function PortfolioOverview({
  summary,
  positionsByAccount,
  allPositions,
  accounts,
  operations,
  longTerm,
  onAddOperation,
  others,
}: {
  summary: InvestmentSummary;
  positionsByAccount: { account: Account; positions: Positions }[];
  allPositions: Positions;
  accounts: Account[];
  /** Las de la cuenta que se ve (con «Solo largo plazo», solo esos productos): dividendos */
  operations: Operation[];
  longTerm: boolean;
  onAddOperation: () => void;
  others: Partial<Record<string, ReactNode>>;
}) {
  const s = summary;
  const [sort, setSort] = useState<PositionSort>(loadSort);

  function changeSort(next: PositionSort) {
    setSort(next);
    saveSort(next);
  }
  // Sin operaciones todavía: solo las tarjetas de la página (apuntar, productos, importar…)
  const portfolio: Partial<Record<string, ReactNode>> = !s.has_investments
    ? {}
    : {
        valor: (
          <Kpi
            label="Valor de las inversiones"
            value={() => formatEurRounded(s.value)}
            hint={() => `Invertido: ${formatEurRounded(s.cost)}`}
            color="var(--inv)"
          />
        ),
        plusvalia: (
          <Kpi
            label="Plusvalía"
            value={() => formatSignedRounded(s.gain)}
            hint={
              s.gain_pct === null
                ? 'De lo que aún tienes'
                : `${formatPercent(s.gain_pct, { signed: true })} sobre lo invertido`
            }
            color={signColor(s.gain)}
          />
        ),
        tir: (
          <Kpi
            label="Rentabilidad anual (TIR)"
            value={s.xirr === null ? '—' : formatPercent(s.xirr, { signed: true })}
            hint="Tiene en cuenta cuándo aportaste"
          />
        ),
        aportado: (
          <Kpi
            label="Aportado en 12 meses"
            value={() => formatEurRounded(s.contributed_12m)}
            hint={s.streak > 0 ? `Racha: ${months(s.streak)}` : 'Compras menos ventas'}
          />
        ),
        grafico: (
          <InvestmentChartCard accounts={accounts} longTerm={longTerm}>
            {(accountId) => {
              const entry = positionsByAccount.find((e) => e.account.id === accountId);
              return (
                <PositionsCard
                  id={accountId ?? 0}
                  title={
                    entry ? `Posiciones · ${entry.account.name}` : 'Posiciones · Todas las cuentas'
                  }
                  positions={entry ? entry.positions : allPositions}
                  showBroker={!entry}
                  asOf={s.as_of}
                  sort={sort}
                  onSort={changeSort}
                  onAdd={onAddOperation}
                />
              );
            }}
          </InvestmentChartCard>
        ),
        aportaciones: <ContributionsCard summary={s} />,
        rentabilidad: <YearReturnsCard summary={s} />,
        riesgo: <CostsCard summary={s} />,
        indexado: <BenchmarkCard longTerm={longTerm} />,
        dividendos: <DividendsCard summary={s} operations={operations} />,
        ganancias: <RealizedCard longTerm={longTerm} />,
      };
  return (
    <>
      {s.missing_prices.length > 0 && (
        <p className="err" role="status">
          Sin precio de hoy para {s.missing_prices.join(', ')}: no cuenta{' '}
          {s.missing_prices.length === 1 ? 'en el valor' : 'n en el valor'} ni en la plusvalía.
          Prueba a actualizar los precios.
        </p>
      )}
      <Blocks screen="inversiones" blocks={{ ...portfolio, ...others }} />
      {s.has_investments && (
        <p className="muted" style={{ fontSize: 12, margin: 0 }}>
          Caudal muestra datos, no da recomendaciones de compra o venta ni es asesoramiento
          financiero. Los precios son de fuentes gratuitas y pueden diferir de los del broker.
        </p>
      )}
    </>
  );
}

/** Con su propio ojo para el dinero (R.6i) */
function PositionsCard(props: Parameters<typeof PositionsCardBody>[0]) {
  return (
    <MoneyScope id="PositionsCard">
      <PositionsCardBody {...props} />
    </MoneyScope>
  );
}

/**
 * Posiciones de la cuenta elegida en el gráfico (R.6h), dentro de su misma tarjeta: plegable y
 * con el orden compartido. Con «Todas las cuentas», todas juntas y con la columna del broker.
 */
function PositionsCardBody({
  id,
  title,
  positions,
  showBroker,
  asOf,
  sort,
  onSort: change,
  onAdd,
}: {
  id: number;
  title: string;
  positions: Positions;
  showBroker: boolean;
  asOf: string;
  sort: PositionSort;
  onSort: (next: PositionSort) => void;
  onAdd: () => void;
}) {
  useMoneyHidden();
  const [open, setOpen] = useState(false);
  const items = sortPositions(positions.items, sort);

  function header(key: SortKey, label: string, right = true) {
    const on = sort.key === key;
    const arrow = on ? (sort.dir === 'desc' ? '▾' : '▴') : '';
    return (
      <th
        className={right ? 'r' : undefined}
        aria-sort={on ? (sort.dir === 'desc' ? 'descending' : 'ascending') : undefined}
      >
        <button
          type="button"
          className={`sort-btn${on ? ' on' : ''}`}
          onClick={() =>
            change(
              on
                ? { key, dir: sort.dir === 'desc' ? 'asc' : 'desc' }
                : { key, dir: SORTS[key].text ? 'asc' : 'desc' },
            )
          }
        >
          {label}
          <span aria-hidden="true" className="sort-arrow">
            {arrow}
          </span>
        </button>
      </th>
    );
  }

  return (
    <div className="chart-positions">
      <div className="between">
        <span className="with-eye">
          <FoldTitle
            id={`fold-positions-${id}`}
            title={title}
            count={positions.items.length}
            open={open}
            onToggle={() => setOpen(!open)}
          />
          <Eye />
        </span>
        <button type="button" className="btn btn-sm" style={{ minHeight: 40 }} onClick={onAdd}>
          + Añadir compra / venta
        </button>
      </div>
      {!open ? null : positions.items.length === 0 ? (
        <p className="muted">Ahora mismo no tienes participaciones en esta cuenta.</p>
      ) : (
        <>
          <div className="field mob-only" style={{ margin: 0 }}>
            <label htmlFor={`pos-sort-${id}`}>Ordenar por</label>
            <select
              id={`pos-sort-${id}`}
              value={`${sort.key}:${sort.dir}`}
              onChange={(e) => {
                const [key, dir] = e.target.value.split(':') as [SortKey, SortDir];
                change({ key, dir });
              }}
            >
              {MOBILE_OPTIONS.map(([key, dir, label]) => (
                <option key={`${key}:${dir}`} value={`${key}:${dir}`}>
                  {label}
                </option>
              ))}
            </select>
          </div>
          <div style={{ overflowX: 'auto' }}>
            <table style={{ minWidth: 820 }}>
              <thead>
                <tr>
                  {header('name', 'Producto', false)}
                  {header('kind', 'Tipo', false)}
                  {showBroker && <th>Broker</th>}
                  <th className="r">Participaciones</th>
                  <th className="r">Precio medio</th>
                  <th className="r">Precio actual</th>
                  {header('value', 'Valor')}
                  {header('gain', 'Plusvalía')}
                  {header('gain_pct', '%')}
                  {header('weight', 'Peso')}
                </tr>
              </thead>
              <tbody>
                {items.map((p) => (
                  <PositionRow key={p.product_id} p={p} asOf={asOf} showBroker={showBroker} />
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}

// ---------- Ordenar «Mis posiciones» (R.6f) ----------

type SortKey = 'name' | 'kind' | 'value' | 'gain' | 'gain_pct' | 'weight';
type SortDir = 'asc' | 'desc';
type PositionSort = { key: SortKey; dir: SortDir };

const SORT_STORAGE = 'caudal.positions.sort';
const DEFAULT_SORT: PositionSort = { key: 'value', dir: 'desc' };

/** Cómo se compara cada columna. Las de texto empiezan A→Z; las de números, de mayor a menor */
const SORTS: Record<SortKey, { text: boolean; get: (p: Position) => string | number | null }> = {
  name: { text: true, get: (p) => p.name },
  kind: { text: true, get: (p) => kindLabel(p.kind) },
  value: { text: false, get: (p) => (p.value === null ? null : Number(p.value)) },
  gain: { text: false, get: (p) => (p.gain === null ? null : Number(p.gain)) },
  gain_pct: { text: false, get: (p) => (p.gain_pct === null ? null : Number(p.gain_pct)) },
  weight: { text: false, get: (p) => (p.weight === null ? null : Number(p.weight)) },
};

const MOBILE_OPTIONS: [SortKey, SortDir, string][] = [
  ['value', 'desc', 'Valor (mayor primero)'],
  ['value', 'asc', 'Valor (menor primero)'],
  ['gain', 'desc', 'Plusvalía en € (mayor primero)'],
  ['gain', 'asc', 'Plusvalía en € (menor primero)'],
  ['gain_pct', 'desc', 'Plusvalía en % (mayor primero)'],
  ['gain_pct', 'asc', 'Plusvalía en % (menor primero)'],
  ['weight', 'desc', 'Peso (mayor primero)'],
  ['weight', 'asc', 'Peso (menor primero)'],
  ['name', 'asc', 'Nombre (A → Z)'],
  ['name', 'desc', 'Nombre (Z → A)'],
  ['kind', 'asc', 'Tipo (A → Z)'],
  ['kind', 'desc', 'Tipo (Z → A)'],
];

function loadSort(): PositionSort {
  try {
    const saved = JSON.parse(localStorage.getItem(SORT_STORAGE) ?? 'null') as PositionSort | null;
    if (saved && saved.key in SORTS && (saved.dir === 'asc' || saved.dir === 'desc')) return saved;
  } catch {
    // Un valor raro guardado: se usa el orden por defecto
  }
  return DEFAULT_SORT;
}

function saveSort(sort: PositionSort) {
  try {
    localStorage.setItem(SORT_STORAGE, JSON.stringify(sort));
  } catch {
    // Navegación privada sin almacenamiento: el orden vale solo para esta visita
  }
}

const collator = new Intl.Collator('es-ES', { sensitivity: 'base', numeric: true });

/** Ordena sin tocar la lista original. Lo que no tiene dato (sin precio) va siempre al final */
function sortPositions(items: Position[], { key, dir }: PositionSort): Position[] {
  const { get } = SORTS[key];
  const sign = dir === 'asc' ? 1 : -1;
  return [...items].sort((a, b) => {
    const x = get(a);
    const y = get(b);
    if (x === null || y === null) {
      if (x === y) return collator.compare(a.name, b.name);
      return x === null ? 1 : -1;
    }
    const diff =
      typeof x === 'string' || typeof y === 'string'
        ? collator.compare(String(x), String(y))
        : x - y;
    return diff !== 0 ? sign * diff : collator.compare(a.name, b.name);
  });
}

function PositionRow({ p, asOf, showBroker }: { p: Position; asOf: string; showBroker: boolean }) {
  useMoneyHidden();
  const manual = p.price === null && p.value !== null;
  const tag = p.stale
    ? TAGS.stale
    : manual
      ? TAGS.manual
      : p.price_date === asOf
        ? TAGS.delay
        : TAGS.close;
  const tagTitle =
    p.price_date === null
      ? undefined
      : `Precio del ${formatDate(p.price_date)}${p.stale ? ' (no se ha podido actualizar)' : ''}`;
  return (
    <tr>
      <td>
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <strong>{p.name}</strong>
          <span className="muted" style={{ fontSize: 12 }}>
            {p.isin ?? p.symbol}
          </span>
        </div>
      </td>
      <td className="muted">{kindLabel(p.kind)}</td>
      {showBroker && <td className="muted">{p.accounts.join(' · ')}</td>}
      <td className="r tnum">{formatShares(p.shares)}</td>
      <td className="r tnum muted">
        {p.average_price === null ? '—' : formatPrice(p.average_price, 'EUR')}
      </td>
      <td className="r" style={{ whiteSpace: 'nowrap' }}>
        {p.price !== null && p.price_currency !== null ? (
          <span className="tnum">{formatPrice(p.price, p.price_currency)}</span>
        ) : (
          !manual && <span className="muted">Sin precio</span>
        )}{' '}
        {(p.price !== null || manual) && (
          <span
            className="badge"
            style={{ background: tag.background, color: tag.color }}
            title={tagTitle}
          >
            {tag.text}
          </span>
        )}
      </td>
      <td className="r tnum" style={{ fontWeight: 700 }}>
        {p.value === null ? '—' : formatEur(p.value)}
      </td>
      <td
        className="r tnum"
        style={{
          fontWeight: 700,
          whiteSpace: 'nowrap',
          color: p.gain === null ? undefined : signColor(p.gain),
        }}
      >
        {p.gain === null ? '—' : `${Number(p.gain) > 0 ? '+' : ''}${formatEur(p.gain)}`}
      </td>
      <td
        className="r tnum"
        style={{
          whiteSpace: 'nowrap',
          color: p.gain_pct === null ? undefined : signColor(p.gain_pct),
        }}
      >
        {p.gain_pct === null ? '—' : formatPercent(p.gain_pct, { signed: true })}
      </td>
      <td className="r muted" style={{ whiteSpace: 'nowrap' }}>
        {p.weight === null ? '—' : formatPercent(p.weight, { digits: 0 })}
      </td>
    </tr>
  );
}

/** Con su propio ojo para el dinero (R.6i) */
function ContributionsCard(props: { summary: InvestmentSummary }) {
  return (
    <MoneyScope id="ContributionsCard">
      <ContributionsCardBody {...props} />
    </MoneyScope>
  );
}

function ContributionsCardBody({ summary }: { summary: InvestmentSummary }) {
  useMoneyHidden();
  const items = summary.contributions;
  const max = Math.max(...items.map((m) => Number(m.amount)), 0);
  return (
    <div className="card panel">
      <div className="between">
        <h2 className="with-eye">
          Aportaciones <Eye />
        </h2>
        <span className="muted" style={{ fontSize: 13 }}>
          {formatEurRounded(summary.contributed_12m)} en 12 meses
        </span>
      </div>
      <div
        className="contrib-bars"
        role="img"
        aria-label="Aportación neta de cada uno de los últimos 12 meses"
      >
        {items.map((m) => {
          const amount = Number(m.amount);
          return (
            <div
              key={m.month}
              title={`${formatMonth(m.month)}: ${formatEur(m.amount)}`}
              style={{ height: max > 0 && amount > 0 ? Math.max(2, (amount / max) * 120) : 0 }}
            />
          );
        })}
      </div>
      <div className="between muted" style={{ fontSize: 12 }}>
        <span>{formatMonthYearShort(items[0].month)}</span>
        <span>{formatMonthYearShort(items[items.length - 1].month)}</span>
      </div>
      <span className="muted" style={{ fontSize: 13 }}>
        {summary.streak > 0 ? (
          <>
            Racha: <strong style={{ color: 'var(--ink)' }}>{months(summary.streak)}</strong>{' '}
            aportando
          </>
        ) : (
          'Cada barra es lo comprado menos lo vendido ese mes.'
        )}
      </span>
    </div>
  );
}

function YearReturnsCard({ summary }: { summary: InvestmentSummary }) {
  const years = [...summary.year_returns].reverse();
  const thisYear = summary.as_of.slice(0, 4);
  return (
    <div className="card panel" style={{ gap: 10 }}>
      <h2>Rentabilidad por año</h2>
      {years.length === 0 ? (
        <p className="muted" style={{ margin: 0 }}>
          Aparecerá cuando haya precios desde tu primera compra.
        </p>
      ) : (
        years.map((y) => (
          <div className="list-row" key={y.year}>
            <span>
              {y.year}
              {String(y.year) === thisYear && <span className="muted"> · hasta hoy</span>}
            </span>
            <span className="tnum" style={{ fontWeight: 700, color: signColor(y.return_pct) }}>
              {formatPercent(y.return_pct, { signed: true })}
            </span>
          </div>
        ))
      )}
      <span className="muted" style={{ fontSize: 12 }}>
        Sin contar lo que aportaste ese año (método Dietz modificado).
      </span>
    </div>
  );
}

/** Con su propio ojo para el dinero (R.6i) */
function CostsCard(props: { summary: InvestmentSummary }) {
  return (
    <MoneyScope id="CostsCard">
      <CostsCardBody {...props} />
    </MoneyScope>
  );
}

function CostsCardBody({ summary }: { summary: InvestmentSummary }) {
  useMoneyHidden();
  const rows: [string, string, string?][] = [
    [
      'Peor caída',
      summary.max_drawdown === null ? '—' : formatPercent(summary.max_drawdown),
      'Lo máximo que llegó a bajar desde un máximo, sin contar aportaciones',
    ],
    ['Plusvalía realizada', formatSignedRounded(summary.realized), 'De lo que ya vendiste (FIFO)'],
    ['Dividendos cobrados', formatEur(summary.dividends), 'Desde el principio'],
    [
      'Comisiones de los fondos',
      `${formatEur(summary.ter_annual)} al año`,
      'Valor de hoy × TER de cada producto (estimado)',
    ],
    ['Otras comisiones pagadas', formatEur(summary.fees), 'Las apuntadas como «Comisión»'],
  ];
  return (
    <div className="card panel" style={{ gap: 10 }}>
      <h2 className="with-eye">
        Riesgo y costes <Eye />
      </h2>
      {rows.map(([label, value, help]) => (
        <div className="list-row" key={label} title={help}>
          <span>{label}</span>
          <span className="tnum" style={{ fontWeight: 700, whiteSpace: 'nowrap' }}>
            {value}
          </span>
        </div>
      ))}
    </div>
  );
}

/** ¿Y si todo fuera a un indexado? (Fase 3): se pide solo si la tarjeta se ve (R.6m) */
function BenchmarkCard(props: { longTerm: boolean }) {
  return (
    <MoneyScope id="BenchmarkCard">
      <BenchmarkCardBody {...props} />
    </MoneyScope>
  );
}

function BenchmarkCardBody({ longTerm }: { longTerm: boolean }) {
  useMoneyHidden();
  const [benchmark, setBenchmark] = useState<Benchmark | null>(null);
  const [failed, setFailed] = useState(false);
  const [reload, setReload] = useState(0);
  useEffect(() => {
    let alive = true;
    api
      .benchmark(longTerm)
      .then((result) => {
        if (!alive) return;
        setBenchmark(result);
        setFailed(false);
      })
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, [longTerm, reload]);
  useEffect(() => onDataChanged(() => setReload((n) => n + 1)), []);

  return (
    <div className="card panel" style={{ gap: 12 }}>
      <h2 className="with-eye">
        ¿Y si todo fuera a un indexado? <Eye />
      </h2>
      <span className="muted" style={{ fontSize: 13 }}>
        Mismas compras y ventas, mismas fechas
      </span>
      {failed && <p className="muted">No se ha podido calcular ahora mismo.</p>}
      {!benchmark && !failed && <p className="muted">Calculando…</p>}
      {benchmark && (
        <>
          <div className="list-row">
            <span style={{ fontWeight: 700 }}>Mi cartera</span>
            <span className="tnum">
              <strong>{formatEurRounded(benchmark.value)}</strong>
            </span>
          </div>
          {benchmark.items.map((b) => (
            <div
              className="list-row"
              key={b.key}
              title={
                b.xirr === null ? undefined : `TIR: ${formatPercent(b.xirr, { signed: true })}`
              }
            >
              <span>{b.name}</span>
              {b.available && b.value !== null && b.diff !== null ? (
                <span className="tnum" style={{ whiteSpace: 'nowrap' }}>
                  <strong>{formatEurRounded(b.value)}</strong>{' '}
                  <span style={{ fontSize: 13, color: Number(b.diff) > 0 ? WARN : GOOD }}>
                    {formatSignedRounded(b.diff)}
                  </span>
                </span>
              ) : (
                <span className="muted" style={{ fontSize: 13 }}>
                  Sin datos
                </span>
              )}
            </div>
          ))}
          {benchmark.xirr !== null && (
            <span className="muted" style={{ fontSize: 12 }}>
              Tu TIR: {formatPercent(benchmark.xirr, { signed: true })}. Pasa el ratón por cada
              índice para ver la suya.
            </span>
          )}
        </>
      )}
    </div>
  );
}

function DividendsCard(props: { summary: InvestmentSummary; operations: Operation[] }) {
  return (
    <MoneyScope id="DividendsCard">
      <DividendsCardBody {...props} />
    </MoneyScope>
  );
}

function DividendsCardBody({
  summary,
  operations,
}: {
  summary: InvestmentSummary;
  operations: Operation[];
}) {
  useMoneyHidden();
  const dividends = operations.filter((op) => op.kind === 'dividend').slice(0, 5);
  return (
    <div className="card panel" style={{ gap: 10 }}>
      <div className="between">
        <h2 className="with-eye">
          Dividendos <Eye />
        </h2>
        <span className="muted" style={{ fontSize: 13 }}>
          {formatEur(summary.dividends_12m)} en 12 meses
        </span>
      </div>
      {dividends.length === 0 ? (
        <p className="muted" style={{ margin: 0 }}>
          Todavía no has apuntado dividendos. Los de tus ETF de acumulación se reinvierten solos.
        </p>
      ) : (
        dividends.map((op) => (
          <div className="list-row" key={op.id}>
            <span>
              <strong>{op.product_name}</strong>{' '}
              <span className="muted">· {formatDate(op.date)}</span>
            </span>
            <span className="tnum" style={{ fontWeight: 700, color: GOOD, whiteSpace: 'nowrap' }}>
              +{formatEur(op.amount_eur)}
            </span>
          </div>
        ))
      )}
    </div>
  );
}
