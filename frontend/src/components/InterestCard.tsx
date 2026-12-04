import { useEffect, useState, type FormEvent } from 'react';
import { api, errorMessage, type Account, type AccountInterest } from '../api';
import { notifyDataChanged } from '../events';
import {
  formatDate,
  formatEur,
  formatRate,
  formatSigned,
  parseEsAmount,
  parseRatePercent,
  todayIso,
} from '../format';
import { useFold } from '../hooks/useFold';
import { useMoneyHidden } from '../privacy';
import { FoldTitle } from './FoldTitle';
import { Eye, MoneyScope } from './MoneyScope';

/**
 * Ajustes → Intereses (R.6o). El fondo monetario de Wise rinde cada día sin apuntar nada en el
 * extracto: aquí se pone el interés anual (por periodos) y, de vez en cuando, el saldo real que
 * enseña la app del banco. Caudal suma los intereses al saldo, nunca como movimientos.
 */
export function InterestCard() {
  const [open, toggleOpen] = useFold('interest');
  const [accounts, setAccounts] = useState<Account[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open || accounts !== null) return;
    api
      .accounts()
      .then((all) => setAccounts(all.filter((a) => a.kind !== 'investment')))
      .catch((err: unknown) => setError(errorMessage(err)));
  }, [open, accounts]);

  return (
    <section className="card panel">
      <FoldTitle
        id="fold-interest"
        title="Intereses de las cuentas"
        count={accounts?.length ?? 0}
        open={open}
        onToggle={toggleOpen}
      />
      {open &&
        (error ? (
          <p className="err">{error}</p>
        ) : accounts === null ? (
          <p className="muted">Cargando…</p>
        ) : accounts.length === 0 ? (
          <p className="muted">Todavía no tienes cuentas de gasto.</p>
        ) : (
          <MoneyScope id="InterestCard">
            <InterestBody accounts={accounts} />
          </MoneyScope>
        ))}
    </section>
  );
}

function InterestBody({ accounts }: { accounts: Account[] }) {
  useMoneyHidden();
  // Primero la que es «fondo monetario» (Wise), que es para lo que sirve esto
  const [accountId, setAccountId] = useState<number>(
    () => (accounts.find((a) => a.liquidity_type === 'money_market') ?? accounts[0]).id,
  );
  // Lo cargado, con la cuenta de la que es: al cambiar de cuenta, «Cargando…» hasta que llegue
  const [loaded, setLoaded] = useState<{ id: number; data: AccountInterest } | null>(null);
  const data = loaded?.id === accountId ? loaded.data : null;
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [rate, setRate] = useState('');
  const [rateDate, setRateDate] = useState(todayIso);
  const [real, setReal] = useState('');
  const [realDate, setRealDate] = useState(todayIso);

  useEffect(() => {
    let alive = true;
    api
      .interest(accountId)
      .then((result) => alive && setLoaded({ id: accountId, data: result }))
      .catch((err: unknown) => alive && setError(errorMessage(err)));
    return () => {
      alive = false;
    };
  }, [accountId]);

  async function run(action: () => Promise<AccountInterest | void>, done: string) {
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const result = await action();
      setLoaded({ id: accountId, data: result ?? (await api.interest(accountId)) });
      setMessage(done);
      notifyDataChanged();
      return true;
    } catch (err) {
      setError(errorMessage(err));
      return false;
    } finally {
      setBusy(false);
    }
  }

  const parsedRate = parseRatePercent(rate);
  const parsedReal = parseEsAmount(real);

  async function saveRate(event: FormEvent) {
    event.preventDefault();
    if (parsedRate === null) return;
    const ok = await run(
      () => api.saveInterestRate(accountId, rateDate, parsedRate),
      `Interés guardado: ${formatRate(parsedRate)} desde el ${formatDate(rateDate)}`,
    );
    if (ok) setRate('');
  }

  async function saveReal(event: FormEvent) {
    event.preventDefault();
    if (parsedReal === null) return;
    const ok = await run(
      () => api.saveInterestAdjustment(accountId, realDate, parsedReal),
      `Ajustado al saldo real del ${formatDate(realDate)}`,
    );
    if (ok) setReal('');
  }

  return (
    <>
      <p className="muted" style={{ fontSize: 13, margin: 0 }}>
        Para cuentas que rinden cada día sin apuntarlo en el extracto, como el fondo monetario de
        Wise. Pon el interés anual y, de vez en cuando, el saldo real que enseña la app del banco:
        Caudal suma los intereses al saldo cada día (desde las 00:00), sin crear movimientos. Es una
        estimación: si se separa, vuelve a ajustar.
      </p>
      <div className="field" style={{ margin: 0, maxWidth: 260 }}>
        <label htmlFor="interest-account">Cuenta</label>
        <select
          id="interest-account"
          value={accountId}
          onChange={(e) => {
            setAccountId(Number(e.target.value));
            setMessage(null);
            setError(null);
          }}
        >
          {accounts.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name}
            </option>
          ))}
        </select>
      </div>

      {data === null ? (
        !error && <p className="muted">Cargando…</p>
      ) : (
        <>
          <div className="with-eye" style={{ flexWrap: 'wrap', gap: 8 }}>
            <span>
              Hoy: <strong className="tnum">{formatEur(data.total)}</strong>{' '}
              <span className="muted tnum">
                (movimientos {formatEur(data.balance)} · intereses {formatSigned(data.interest)})
              </span>
            </span>
            <Eye />
          </div>

          <div className="screens-lists">
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <h3 className="sub">Interés anual</h3>
              {data.rates.length === 0 ? (
                <p className="muted" style={{ margin: 0, fontSize: 14 }}>
                  Sin interés: no se estima nada.
                </p>
              ) : (
                <ul className="edit-list">
                  {data.rates.map((r) => (
                    <li key={r.id} className="between">
                      <span>
                        Desde el {formatDate(r.start_date)} ·{' '}
                        <strong className="tnum">{formatRate(r.rate)}</strong>
                      </span>
                      <button
                        type="button"
                        className="btn btn-sm"
                        disabled={busy}
                        onClick={() =>
                          run(() => api.deleteInterestRate(accountId, r.id), 'Interés quitado')
                        }
                      >
                        Quitar
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              <form
                className="row"
                style={{ flexWrap: 'wrap', alignItems: 'flex-end' }}
                onSubmit={saveRate}
                noValidate
              >
                <div className="field" style={{ flex: '1 1 90px', margin: 0 }}>
                  <label htmlFor="interest-rate">Interés (%)</label>
                  <input
                    id="interest-rate"
                    type="text"
                    inputMode="decimal"
                    placeholder="2,32"
                    value={rate}
                    onChange={(e) => setRate(e.target.value)}
                  />
                </div>
                <div className="field" style={{ flex: '1 1 140px', margin: 0 }}>
                  <label htmlFor="interest-rate-date">Desde</label>
                  <input
                    id="interest-rate-date"
                    type="date"
                    value={rateDate}
                    onChange={(e) => setRateDate(e.target.value)}
                  />
                </div>
                <button
                  type="submit"
                  className="btn"
                  disabled={busy || parsedRate === null || rateDate === ''}
                >
                  Guardar
                </button>
              </form>
              <span className="muted" style={{ fontSize: 12 }}>
                Si el banco cambia el interés, añade el nuevo con su fecha: los días de antes siguen
                con el anterior.
              </span>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <h3 className="sub">Ajustar al saldo real</h3>
              {data.adjustments.length > 0 && (
                <ul className="edit-list">
                  {data.adjustments.map((a) => (
                    <li key={a.id} className="between">
                      <span>
                        {formatDate(a.date)} ·{' '}
                        <strong className="tnum">{formatEur(a.real_balance)}</strong>
                      </span>
                      <button
                        type="button"
                        className="btn btn-sm"
                        disabled={busy}
                        onClick={() =>
                          run(() => api.deleteInterestAdjustment(accountId, a.id), 'Ajuste quitado')
                        }
                      >
                        Quitar
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              <form
                className="row"
                style={{ flexWrap: 'wrap', alignItems: 'flex-end' }}
                onSubmit={saveReal}
                noValidate
              >
                <div className="field" style={{ flex: '1 1 110px', margin: 0 }}>
                  <label htmlFor="interest-real">Saldo en la app del banco</label>
                  <input
                    id="interest-real"
                    type="text"
                    inputMode="decimal"
                    placeholder="0,00"
                    value={real}
                    onChange={(e) => setReal(e.target.value)}
                  />
                </div>
                <div className="field" style={{ flex: '1 1 140px', margin: 0 }}>
                  <label htmlFor="interest-real-date">Día</label>
                  <input
                    id="interest-real-date"
                    type="date"
                    max={data.today}
                    value={realDate}
                    onChange={(e) => setRealDate(e.target.value)}
                  />
                </div>
                <button
                  type="submit"
                  className="btn"
                  disabled={busy || parsedReal === null || realDate === ''}
                >
                  Ajustar
                </button>
              </form>
              <span className="muted" style={{ fontSize: 12 }}>
                Lo que los movimientos no explican hasta ese día cuenta como intereses. Importa
                antes el extracto hasta ese día.
              </span>
            </div>
          </div>
        </>
      )}
      {error && (
        <p className="err" role="alert">
          {error}
        </p>
      )}
      {message && (
        <p className="ok" role="status">
          {message}
        </p>
      )}
    </>
  );
}
