import { useStore } from '../../lib/store';
import { peso } from '../../lib/format';
import { ConfirmButton, EditText } from '../../components/ui';
import type { Row } from '../../lib/db';

const QUICK = ['Venue', 'Printing and signage', 'Giveaway prizes', 'Marketing and ads', 'Supplies', 'Staff and runners'];

export default function BudgetTab({ event }: { event: Row }) {
  const { rows, add, patch, del } = useStore();
  const items = rows.budget_items.filter((b) => b.event_id === event.id);
  const income = items.filter((b) => b.kind === 'income');
  const expense = items.filter((b) => b.kind === 'expense');
  const confirmed = rows.event_merchants.filter((m) => m.event_id === event.id && m.status === 'Confirmed');
  const fees = confirmed.filter((m) => m.paid).reduce((s, m) => s + (Number(m.fee) || 0), 0);
  const pending = confirmed.filter((m) => !m.paid).reduce((s, m) => s + (Number(m.fee) || 0), 0);
  const sum = (a: Row[]) => a.reduce((s, b) => s + (Number(b.amount) || 0), 0);
  const totalIn = fees + sum(income);
  const totalOut = sum(expense);
  const profit = totalIn - totalOut;

  const addItem = (kind: string, label = '') => add('budget_items', { event_id: event.id, kind, label, amount: 0, note: '' });

  const lines = (list: Row[], kind: string) => (
    <>
      {list.map((b) => (
        <div className="line" key={b.id}>
          <EditText value={b.label} onCommit={(v) => patch('budget_items', b.id, { label: v })} placeholder={kind === 'income' ? 'e.g. Sponsor' : 'e.g. Venue'} />
          <EditText type="number" className="amt" value={b.amount} onCommit={(v) => patch('budget_items', b.id, { amount: Number(v) || 0 })} />
          <ConfirmButton className="small" label="✕" confirmLabel="Sure?" onConfirm={() => del('budget_items', b.id)} />
        </div>
      ))}
    </>
  );

  return (
    <div>
      <div className="stats">
        <div className="stat">
          <div className="stat-n">{peso(totalIn)}</div>
          <div className="stat-l">Income so far</div>
        </div>
        <div className="stat">
          <div className="stat-n">{peso(totalOut)}</div>
          <div className="stat-l">Expenses</div>
        </div>
        <div className={'stat ' + (profit >= 0 ? 'good' : 'bad')}>
          <div className="stat-n">{peso(profit)}</div>
          <div className="stat-l">Profit so far</div>
        </div>
        <div className="stat">
          <div className="stat-n">{peso(profit + pending)}</div>
          <div className="stat-l">Profit once the remaining {peso(pending)} of table fees is paid</div>
        </div>
      </div>

      <div className="two">
        <section className="card">
          <h2>Income</h2>
          <div className="line auto">
            <span>Table fees collected</span>
            <span className="amt-static">{peso(fees)}</span>
            <span className="muted small">auto</span>
          </div>
          {lines(income, 'income')}
          <div className="actions">
            <button className="btn" onClick={() => addItem('income')}>
              + Add income
            </button>
          </div>
        </section>
        <section className="card">
          <h2>Expenses</h2>
          {lines(expense, 'expense')}
          <div className="actions wrap">
            <button className="btn" onClick={() => addItem('expense')}>
              + Add expense
            </button>
            {QUICK.filter((q) => !expense.some((e) => e.label === q)).map((q) => (
              <button key={q} className="chip" onClick={() => addItem('expense', q)}>
                + {q}
              </button>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
