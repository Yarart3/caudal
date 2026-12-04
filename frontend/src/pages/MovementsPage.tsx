import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import {
  api,
  errorMessage,
  type StatusFilter,
  type TagCount,
  type Transaction,
  type TransactionFilters,
} from '../api';
import { AppShell } from '../AppShell';
import { AlertsCard } from '../components/AlertsCard';
import { BudgetsCard } from '../components/BudgetsCard';
import { ForecastCard } from '../components/ForecastCard';
import { CategorySelect } from '../components/CategorySelect';
import { MovementsSummary } from '../components/MovementsSummary';
import { StatusBadge } from '../components/StatusBadge';
import { TransactionDialog } from '../components/TransactionDialog';
import { onDataChanged } from '../events';
import { formatDate, formatMonth, formatSigned, recentMonths } from '../format';
import { useDebounced } from '../hooks/useDebounced';
import { useLookups } from '../hooks/useLookups';
import { useMonthParam } from '../hooks/useMonthParam';
import { Eye, Money, MoneyScope } from '../components/MoneyScope';
import { MoneyScopeSuffix } from '../privacy';
import { FoldTitle } from '../components/FoldTitle';
import { useFold } from '../hooks/useFold';

const PAGE_SIZE = 100;
const MONTHS = recentMonths(24);
const STATUSES: { value: StatusFilter; label: string }[] = [
  { value: 'review', label: 'Por revisar' },
  { value: 'auto', label: 'Automática' },
  { value: 'manual', label: 'Puesta a mano' },
  { value: 'internal', label: 'Transferencias internas' },
];

type Filters = {
  q: string;
  month: string;
  category: number | null;
  status: StatusFilter | '';
  tag: string;
};
const NO_FILTERS: Filters = {
  q: '',
  month: '',
  category: null,
  status: '',
  tag: '',
};

type Loaded = { key: string; items: Transaction[]; total: number };
/** null = cerrado · 'new' = alta · Transaction = edición */
type Editing = null | 'new' | Transaction;

const BANK_STORAGE = 'caudal.movements.bank';

/** El banco elegido arriba en Movimientos se recuerda en este navegador (R.6k). */
function loadBank(): number | null {
  try {
    const id = Number(localStorage.getItem(BANK_STORAGE));
    return Number.isInteger(id) && id > 0 ? id : null;
  } catch {
    return null;
  }
}

function saveBank(id: number | null) {
  try {
    if (id === null) localStorage.removeItem(BANK_STORAGE);
    else localStorage.setItem(BANK_STORAGE, String(id));
  } catch {
    // sin almacenamiento: se olvida al recargar
  }
}

/**
 * Pestaña Movimientos (DISENO 3.2): indicadores y gráficos del mes (MovementsSummary) y tabla
 * con buscador y filtros, alta, edición y borrado.
 */
export function MovementsPage() {
  const navigate = useNavigate();
  const [month, setMonth] = useMonthParam();
  const { lookups, error: lookupError } = useLookups();
  const [tableOpen, toggleTable] = useFold('movements');
  const [filters, setFilters] = useState<Filters>(NO_FILTERS);
  const [chosen, setChosen] = useState<number | null>(loadBank);
  // Bancos de las pestañas de arriba (R.6k): las cuentas con dinero, no las de solo inversión
  const banks = lookups?.accounts.filter((a) => a.kind !== 'investment') ?? [];
  // Si el banco recordado ya no existe, «Todo»
  const account = banks.some((a) => a.id === chosen) ? chosen : null;
  function chooseBank(id: number | null) {
    setChosen(id);
    saveBank(id);
  }
  const q = useDebounced(filters.q.trim(), 300);
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reload, setReload] = useState(0);
  const [moreBusy, setMoreBusy] = useState(false);
  const [editing, setEditing] = useState<Editing>(null);
  // «+» → «Añadir movimiento» desde cualquier pestaña del móvil llega con ?nuevo=1
  const [params, setParams] = useSearchParams();
  const wantsNew = params.get('nuevo') === '1' && (lookups?.accounts.length ?? 0) > 0;
  const dialog: Editing = editing ?? (wantsNew ? 'new' : null);
  function closeDialog() {
    setEditing(null);
    if (params.has('nuevo')) {
      setParams(
        (current) => {
          const next = new URLSearchParams(current);
          next.delete('nuevo');
          return next;
        },
        { replace: true },
      );
    }
  }
  const [message, setMessage] = useState<string | null>(null);
  const [reviewCount, setReviewCount] = useState(0);
  const [tags, setTags] = useState<TagCount[]>([]);

  const query: TransactionFilters = useMemo(
    () => ({
      q: q || undefined,
      month: filters.month || undefined,
      category: filters.category ?? undefined,
      status: filters.status || undefined,
      account: account ?? undefined,
      tag: filters.tag || undefined,
    }),
    [q, filters.month, filters.category, filters.status, account, filters.tag],
  );
  const key = JSON.stringify(query);

  // Primera página con los filtros actuales. Se vuelve a pedir si cambian los datos.
  useEffect(() => {
    let alive = true;
    api
      .transactions({ ...query, limit: PAGE_SIZE })
      .then((page) => {
        if (!alive) return;
        setLoaded({ key, ...page });
        setError(null);
      })
      .catch((err: unknown) => alive && setError(errorMessage(err)));
    api
      .transactions({ status: 'review', limit: 0 })
      .then((page) => alive && setReviewCount(page.total))
      .catch(() => undefined);
    api
      .transactionTags()
      .then((list) => alive && setTags(list))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [query, key, reload]);

  useEffect(() => onDataChanged(() => setReload((n) => n + 1)), []);

  async function loadMore() {
    if (!loaded) return;
    setMoreBusy(true);
    try {
      const page = await api.transactions({
        ...query,
        limit: PAGE_SIZE,
        offset: loaded.items.length,
      });
      setLoaded({ key: loaded.key, items: [...loaded.items, ...page.items], total: page.total });
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setMoreBusy(false);
    }
  }

  const accountName = (id: number) => lookups?.accounts.find((a) => a.id === id)?.name ?? '';
  const categoryName = (id: number | null) =>
    id === null ? null : (lookups?.categories.find((c) => c.id === id)?.name ?? null);
  const loading = loaded === null || loaded.key !== key;
  const hasFilters = JSON.stringify(filters) !== JSON.stringify(NO_FILTERS);
  const set = (changes: Partial<Filters>) => setFilters((f) => ({ ...f, ...changes }));

  return (
    <AppShell title="Movimientos" current="Movimientos" printable>
      {(error || lookupError) && (
        <p className="err" role="alert">
          {error ?? lookupError}
        </p>
      )}
      {message && (
        <p className="ok" role="status">
          {message}
        </p>
      )}

      {reviewCount > 0 && (
        <div className="infobar">
          <span>
            <strong style={{ color: 'var(--ink)' }}>{reviewCount}</strong>{' '}
            {reviewCount === 1 ? 'movimiento por revisar' : 'movimientos por revisar'}: ponles
            categoría para que cuenten bien en los totales.
          </span>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => navigate('/movimientos/revisar')}
          >
            Revisar ahora
          </button>
        </div>
      )}

      {banks.length > 1 && (
        <div className="seg bank-tabs" role="group" aria-label="Banco">
          {[{ id: null, name: 'Todo' }, ...banks].map((b) => (
            <button
              key={b.id ?? 'todo'}
              type="button"
              className={account === b.id ? 'on' : undefined}
              aria-pressed={account === b.id}
              onClick={() => chooseBank(b.id)}
            >
              {b.name}
            </button>
          ))}
        </div>
      )}
      {/* Cada banco recuerda sus ojos (R.6o): ocultar en «Todo» no oculta en imagin */}
      <MoneyScopeSuffix.Provider value={account === null ? '' : `@${account}`}>
        <MovementsSummary
          month={month}
          onMonth={setMonth}
          accountId={account}
          others={{
            presupuestos: <BudgetsCard month={month} />,
            avisos: <AlertsCard month={month} />,
            prevision: <ForecastCard month={month} />,
            tabla: (
              <MoneyScope id="tabla-movimientos">
                <section className="card panel">
                  <div className="between">
                    <span className="with-eye">
                      <FoldTitle
                        id="fold-movements"
                        title="Movimientos"
                        count={loaded?.total ?? 0}
                        open={tableOpen}
                        onToggle={toggleTable}
                      />
                      <Eye />
                    </span>
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => setEditing('new')}
                      disabled={!lookups || lookups.accounts.length === 0}
                    >
                      + Añadir movimiento
                    </button>
                  </div>
                  {tableOpen && (
                    <>
                      <div className="filters">
                        <div className="field grow">
                          <label htmlFor="f-buscar">Buscar</label>
                          <input
                            id="f-buscar"
                            type="search"
                            placeholder="Concepto, categoría o nota…"
                            value={filters.q}
                            onChange={(e) => set({ q: e.target.value })}
                          />
                        </div>
                        <div className="field">
                          <label htmlFor="f-mes">Mes</label>
                          <select
                            id="f-mes"
                            value={filters.month}
                            onChange={(e) => set({ month: e.target.value })}
                          >
                            <option value="">Todos</option>
                            {MONTHS.map((m) => (
                              <option key={m} value={m}>
                                {formatMonth(m)}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div className="field">
                          <label htmlFor="f-categoria">Categoría</label>
                          <CategorySelect
                            id="f-categoria"
                            categories={lookups?.categories ?? []}
                            value={filters.category}
                            onChange={(category) => set({ category })}
                            emptyLabel="Todas"
                          />
                        </div>
                        <div className="field">
                          <label htmlFor="f-estado">Estado</label>
                          <select
                            id="f-estado"
                            value={filters.status}
                            onChange={(e) => set({ status: e.target.value as StatusFilter | '' })}
                          >
                            <option value="">Todos</option>
                            {STATUSES.map((s) => (
                              <option key={s.value} value={s.value}>
                                {s.label}
                              </option>
                            ))}
                          </select>
                        </div>
                        {(tags.length > 0 || filters.tag) && (
                          <div className="field">
                            <label htmlFor="f-etiqueta">Etiqueta</label>
                            <select
                              id="f-etiqueta"
                              value={filters.tag}
                              onChange={(e) => set({ tag: e.target.value })}
                            >
                              <option value="">Todas</option>
                              {tags.map((t) => (
                                <option key={t.name} value={t.name}>
                                  {t.name} ({t.transactions})
                                </option>
                              ))}
                            </select>
                          </div>
                        )}
                      </div>

                      <div className="between muted" style={{ fontSize: 13 }}>
                        <span aria-live="polite">
                          {loading
                            ? 'Cargando…'
                            : `${loaded.total} ${loaded.total === 1 ? 'movimiento' : 'movimientos'}`}
                        </span>
                        <span className="row no-print" style={{ gap: 12 }}>
                          {hasFilters && (
                            <button
                              type="button"
                              className="link-btn"
                              onClick={() => setFilters(NO_FILTERS)}
                            >
                              Quitar filtros
                            </button>
                          )}
                          {!loading && loaded.total > 0 && (
                            <a
                              className="link-btn"
                              href={api.exportTransactionsUrl(query)}
                              download
                            >
                              Exportar a Excel
                            </a>
                          )}
                        </span>
                      </div>

                      {!loading && loaded.items.length === 0 ? (
                        <p className="muted">
                          {hasFilters
                            ? 'Ningún movimiento con estos filtros.'
                            : 'Todavía no hay movimientos. Importa un extracto o añade uno a mano.'}
                        </p>
                      ) : (
                        <div style={{ overflowX: 'auto' }}>
                          <table style={{ minWidth: 680 }} aria-busy={loading}>
                            <thead>
                              <tr>
                                <th>Fecha</th>
                                <th>Cuenta</th>
                                <th>Concepto</th>
                                <th>Categoría</th>
                                <th className="r">Importe</th>
                                <th className="r">
                                  <span className="sr-only">Acciones</span>
                                </th>
                              </tr>
                            </thead>
                            <tbody style={{ opacity: loading ? 0.5 : 1 }}>
                              {(loaded?.items ?? []).map((tx) => (
                                <tr key={tx.id}>
                                  <td className="muted tnum" style={{ whiteSpace: 'nowrap' }}>
                                    {formatDate(tx.date)}
                                  </td>
                                  <td className="muted">{accountName(tx.account_id)}</td>
                                  <td style={{ fontWeight: 600 }}>
                                    {tx.description}
                                    {tx.tags.length > 0 && (
                                      <span className="tag-list" style={{ marginTop: 4 }}>
                                        {tx.tags.map((t) => (
                                          <span key={t} className="tag">
                                            {t}
                                          </span>
                                        ))}
                                      </span>
                                    )}
                                    {tx.note && <span className="tx-note">{tx.note}</span>}
                                  </td>
                                  <td>
                                    <span
                                      className="row"
                                      style={{ gap: 6, display: 'inline-flex' }}
                                    >
                                      {categoryName(tx.category_id) ??
                                        (tx.is_internal_transfer ? (
                                          ''
                                        ) : (
                                          <span className="muted">—</span>
                                        ))}
                                      <StatusBadge tx={tx} />
                                    </span>
                                  </td>
                                  <td
                                    className="r tnum"
                                    style={{
                                      fontWeight: 700,
                                      whiteSpace: 'nowrap',
                                      color: tx.is_internal_transfer
                                        ? 'var(--muted)'
                                        : Number(tx.amount) > 0
                                          ? 'var(--good)'
                                          : 'var(--ink)',
                                    }}
                                  >
                                    <Money>{() => formatSigned(tx.amount)}</Money>
                                  </td>
                                  <td className="r">
                                    <button
                                      type="button"
                                      className="btn btn-sm"
                                      onClick={() => setEditing(tx)}
                                      disabled={!lookups}
                                      aria-label={`Editar ${tx.description}`}
                                    >
                                      Editar
                                    </button>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}

                      {!loading && loaded.items.length < loaded.total && (
                        <button
                          type="button"
                          className="btn"
                          onClick={loadMore}
                          disabled={moreBusy}
                        >
                          {moreBusy
                            ? 'Cargando…'
                            : `Ver más (${loaded.total - loaded.items.length} más)`}
                        </button>
                      )}
                    </>
                  )}
                </section>
              </MoneyScope>
            ),
          }}
        />
      </MoneyScopeSuffix.Provider>

      {dialog !== null && lookups && (
        <TransactionDialog
          tx={dialog === 'new' ? null : dialog}
          accounts={lookups.accounts}
          categories={lookups.categories}
          onClose={closeDialog}
          onFinished={(text) => {
            closeDialog();
            setMessage(text);
          }}
        />
      )}
    </AppShell>
  );
}
