import { useState } from 'react';
import {
  type Quote,
  type DB,
  rs,
  receipt,
  methods,
  standardPayments,
} from '../../../packages/shared/src/domain.js';
import { account, insights, paymentDay, conversion } from '../../../packages/shared/src/finance.js';
import { ContactDialog, Dropdown } from './controls.js';
import { ask } from './feedback.js';
import './finance.css';

export function Payments({
  db,
  q,
  close,
  update,
  status,
}: {
  db: DB;
  q: Quote;
  close: () => void;
  update: (s: string) => void;
  status: string;
}) {
  const { total, paid, balance, entries, stages } = account(q, db);
  const [error, setError] = useState('');
  const [adding, add] = useState(false);
  const next = stages.find((m) => m.dueAmount > 0);
  return (
    <ContactDialog title="Payments" close={close}>
      <div className="ledger">
        <div className="between">
          <b>
            {q.name} · {q.number}
          </b>
          <small>{status}</small>
        </div>
        <p>
          {db.people.find((x) => x.id === q.person)?.name} · Latest saved V{q.versions.length} ·{' '}
          {rs(total)}
        </p>
        <div className="pay-hero">
          <div className="between">
            <div>
              Received<strong>{rs(paid)}</strong>
            </div>
            <div>
              {balance < 0 ? 'Credit' : balance === 0 ? 'Paid in full' : 'Remaining'}
              <strong>{rs(Math.abs(balance))}</strong>
            </div>
          </div>
          <progress value={Math.min(total, paid)} max={total || 1} />
        </div>
        {balance < 0 && (
          <p role="alert">Receipts exceed this revision. Review the credit with your client.</p>
        )}
        {balance > 0 &&
          !q.archived &&
          (!adding ? (
            <button className="primary" onClick={() => add(true)}>
              ＋ Record payment
            </button>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const data = new FormData(e.currentTarget);
                const parsed = receipt.safeParse({
                  id: crypto.randomUUID(),
                  amount: Number(data.get('amount')),
                  date: data.get('date'),
                  method: data.get('method'),
                  note: data.get('note'),
                });
                if (!parsed.success || parsed.data.date > paymentDay())
                  return setError('Enter a valid amount and a date up to today.');
                if (parsed.data.amount > balance)
                  return setError(
                    'The remaining balance is ' + rs(balance) + '. Enter that amount or less.',
                  );
                q.ledger ??= {
                  plan: structuredClone(db.payments ?? standardPayments()),
                  entries: [],
                };
                q.ledger.entries.push(parsed.data);
                add(false);
                setError('');
                update('Payment recorded');
              }}
            >
              <div className="pay-grid">
                <label>
                  Received ₹
                  <input
                    name="amount"
                    type="number"
                    inputMode="decimal"
                    min="0.01"
                    step="0.01"
                    required
                    placeholder={String(next?.dueAmount ?? balance)}
                  />
                </label>
                <label>
                  Received on
                  <input
                    name="date"
                    type="date"
                    required
                    max={paymentDay()}
                    defaultValue={paymentDay()}
                  />
                </label>
                <label>
                  Method
                  <Dropdown name="method">
                    {methods.map((m) => (
                      <option key={m}>{m}</option>
                    ))}
                  </Dropdown>
                </label>
                <label>
                  Reference or note
                  <input name="note" maxLength={500} placeholder="Optional" />
                </label>
              </div>
              {error && <p role="alert">{error}</p>}
              <div className="actions">
                <button type="submit" className="primary">
                  Save payment
                </button>
                <button
                  type="button"
                  onClick={() => {
                    add(false);
                    setError('');
                  }}
                >
                  Cancel
                </button>
              </div>
            </form>
          ))}
        {q.archived && <p>Restore this quotation to manage payments.</p>}
        <h3>Milestones</h3>
        <p>
          Payments cover milestones in order. Percentages lock at the first payment. Amounts follow
          the latest saved version.
        </p>
        {stages.map((m, i) => (
          <div className="pay-line" key={i}>
            <div>
              <b>
                {m.name} · {m.percent}%
              </b>
              <p>{m.due}</p>
            </div>
            <div>
              {m.dueAmount === 0 ? '✓ Paid' : m.applied ? 'Partial' : 'Pending'}
              <p>
                {rs(m.applied)} / {rs(m.amount)}
              </p>
            </div>
          </div>
        ))}
        <h3>Payment history</h3>
        {!entries.length && <p>No payments recorded.</p>}
        {[...entries]
          .reverse()
          .sort((a, b) => b.date.localeCompare(a.date))
          .map((r) => (
            <div key={r.id} className="pay-line">
              <div>
                <b>
                  {rs(r.amount)} · {r.method}
                </b>
                <p>
                  {r.date} {r.note}
                </p>
              </div>
              {r.voided
                ? 'Voided'
                : !q.archived && (
                    <button
                      onClick={async () => {
                        if (
                          await ask(
                            'Void payment?',
                            rs(r.amount) +
                              ' will be removed from collections. The entry will stay in history.',
                            'Void payment',
                          )
                        ) {
                          r.voided = true;
                          update('Payment voided');
                        }
                      }}
                    >
                      Void
                    </button>
                  )}
            </div>
          ))}
      </div>
    </ContactDialog>
  );
}

const colors = ['#a3b9a1', '#ca895c', '#235643', '#984637', '#bfb4a5'];
export function Insights({ db, track }: { db: DB; track: (q: Quote) => void }) {
  const [period, setPeriod] = useState(6),
    [month, select] = useState<number>(),
    [search, query] = useState(''),
    [filter, pick] = useState('All'),
    [limit, more] = useState(5);
  const { months, distribution, total, received, credit, outstanding, pipeline, approved } =
    insights(db, period);
  const { converted, known, percent } = conversion(db);
  const peak = Math.max(1, ...months.flatMap((x) => [x.paid, x.quoted]));
  const selected = months[month ?? period - 1];
  let angle = 0;
  const ring = distribution
    .map(({ count }, i) => {
      const start = angle;
      angle += (count / (total || 1)) * 360;
      return colors[i] + ' ' + start + 'deg ' + angle + 'deg';
    })
    .join(',');
  const people = new Map(db.people.map((x) => [x.id, x.name]));
  const projects = db.quotes
    .filter((q) => q.versions.length)
    .map((q) => {
      const { paid, balance } = account(q, db),
        name = people.get(q.person);
      const state =
        balance < 0
          ? 'Credit'
          : balance === 0
            ? 'Paid'
            : paid
              ? 'Partial'
              : q.status === 'Approved'
                ? 'Unpaid'
                : 'Proposal';
      return { q, paid, balance, name, state };
    })
    .filter(
      ({ q, name, state }) =>
        (filter === 'All' ||
          (filter === 'Due' ? ['Partial', 'Unpaid'].includes(state) : filter === state)) &&
        [q.name, name, q.number].join(' ').toLowerCase().includes(search.trim().toLowerCase()),
    );
  function focusPayments(value: string) {
    pick(value);
    query('');
    more(5);
    document.getElementById('collections')?.scrollIntoView({ block: 'start' });
  }
  return (
    <div id="insights" className="insights">
      <div className="between">
        <h2>Studio insights</h2>
        <button onClick={() => focusPayments('All')}>Manage payments ↓</button>
      </div>
      <div className="stats">
        <button onClick={() => focusPayments('All')}>
          <span>Payments received ↘</span>
          <strong>{rs(received)}</strong>All time · includes archives
        </button>
        <button onClick={() => focusPayments('Due')}>
          <span>Outstanding ↘</span>
          <strong>{rs(outstanding)}</strong>Approved or partially paid
        </button>
        <div>
          <span>Approved value</span>
          <strong>{rs(approved)}</strong>Active quotations
        </div>
        <div>
          <span>Open pipeline</span>
          <strong>{rs(pipeline)}</strong>Saved and sent proposals
        </div>
      </div>
      {credit > 0 && (
        <button onClick={() => focusPayments('Credit')}>
          Review client credit · {rs(credit)} →
        </button>
      )}
      <div className="insight-charts">
        <section>
          <div className="between">
            <h2>Monthly activity</h2>
            <div className="switch-period">
              {[3, 6, 12].map((n) => (
                <button
                  key={n}
                  aria-pressed={period === n}
                  onClick={() => {
                    setPeriod(n);
                    select(undefined);
                  }}
                >
                  {n}M
                </button>
              ))}
            </div>
          </div>
          <div className="legend">
            <b>
              {selected.label} {selected.key.slice(0, 4)}
            </b>
            <span>
              <i />
              Quoted {rs(selected.quoted)}
            </span>
            <span>
              <i />
              Received {rs(selected.paid)}
            </span>
          </div>
          <div className="activity-bars">
            {months.map((m, i) => (
              <button
                key={m.key}
                aria-label={m.key + ' quoted ' + rs(m.quoted) + ' received ' + rs(m.paid)}
                aria-pressed={selected === m}
                onClick={() => select(i)}
                onFocus={() => select(i)}
                onMouseEnter={() => select(i)}
              >
                <span>
                  {[m.quoted, m.paid].map((v, j) => (
                    <i key={j} style={{ height: v ? Math.max(2, (100 * v) / peak) + '%' : '0' }} />
                  ))}
                </span>
                {period === 12 && i % 2 && m !== selected ? ' ' : m.label}
              </button>
            ))}
          </div>
          <p>
            Tap a month for exact values. Quotes use the latest active version date. Receipts use
            payment dates, including archived projects.
          </p>
        </section>
        <section>
          <h2>Quotation outcomes</h2>
          <div className="outcomes">
            <div
              className="outcome-ring"
              style={{ background: total ? 'conic-gradient(' + ring + ')' : '#e6ecdf' }}
            >
              <div>
                <strong>
                  {total ? Math.round((distribution[2].count / total) * 100) + '%' : '—'}
                </strong>{' '}
                approved
              </div>
            </div>
            <div>
              {distribution.map(({ status, count, value }, i) => (
                <div className="outcome" key={status}>
                  <span>
                    <i style={{ background: colors[i] }} />
                    {status} · {count}
                  </span>
                  <b>{rs(value)}</b>
                </div>
              ))}
            </div>
          </div>
          <p>
            {distribution[2].count} approved out of {total} active quotations. Each project counts
            once across revisions.
          </p>
        </section>
      </div>
      <section className="conversion-card">
        <div>
          <h2>Lead conversion</h2>
          <p>Excludes direct customers and customers with no recorded lead history.</p>
        </div>
        <div>
          <b>
            {converted} of {known} leads converted
          </b>
          <progress aria-label="Lead conversion" value={converted} max={known || 1} />
        </div>
        <strong>{percent === null ? '—' : percent + '%'}</strong>
      </section>
      <section id="collections">
        <div className="between">
          <h2>Payment tracker</h2>
          <input
            type="search"
            aria-label="Find payment project"
            placeholder="Search project, client or number"
            value={search}
            onChange={(e) => {
              query(e.target.value);
              more(5);
            }}
          />
        </div>
        <div className="pay-filters">
          {['All', 'Due', 'Partial', 'Paid', 'Credit', 'Proposal'].map((f) => (
            <button
              key={f}
              aria-pressed={filter === f}
              onClick={() => {
                pick(f);
                more(5);
              }}
            >
              {f}
            </button>
          ))}
        </div>
        {projects.slice(0, limit).map(({ q, paid, balance, name, state }) => (
          <div key={q.id} className="tracker-row">
            <div>
              <b>
                {q.name} {q.archived ? '· Archived' : ''}
              </b>
              <p>
                {name} · {q.number}
              </p>
            </div>
            <div>
              {state}
              <p>{rs(paid)} received</p>
            </div>
            <b>
              {rs(Math.abs(balance))}{' '}
              {state === 'Proposal' ? 'quoted' : balance < 0 ? 'credit' : 'left'}
            </b>
            <button onClick={() => track(q)}>Payments ↗</button>
          </div>
        ))}
        {!projects.length && (
          <p>
            {db.quotes.some((q) => q.versions.length)
              ? 'No matching projects.'
              : 'Save a quotation to start tracking payments.'}
          </p>
        )}
        {projects.length > limit && (
          <button onClick={() => more(limit + 10)}>Show more projects</button>
        )}
      </section>
    </div>
  );
}
