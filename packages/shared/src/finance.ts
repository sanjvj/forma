import {
  type DB,
  type Quote,
  register,
  round,
  paymentPlan,
  standardPayments,
  totals,
  statuses,
} from './domain.js';

export const paymentDay = (now = Date.now()) =>
  new Date(now + 330 * 60000).toISOString().slice(0, 10);
export function account(q: Quote, db: DB) {
  const v = q.versions.at(-1);
  const total = v ? totals(v, db).total : 0;
  const entries = q.ledger?.entries ?? [];
  const paid =
    entries.reduce((sum, r) => sum + (r.voided ? 0 : Math.round(r.amount * 100)), 0) / 100;
  const balance = round(total - paid);
  let left = paid;
  const stages = paymentPlan(q.ledger?.plan ?? db.payments ?? standardPayments(), total)
    .rows.filter((m) => m.amount > 0)
    .map((m) => {
      const applied = Math.min(left, m.amount);
      left = round(left - applied);
      return { ...m, applied, dueAmount: round(m.amount - applied) };
    });
  return { total, paid, balance, entries, stages };
}

// Preserve history even when a pre-ledger browser submits a stale document shape.
export function validLedger(old: Quote['ledger'], q: Quote, db: DB) {
  const next = q.ledger;
  if (!next) return !old;
  if (!q.versions.length || new Set(next.entries.map((e) => e.id)).size !== next.entries.length)
    return false;
  if (
    old &&
    (JSON.stringify(old.plan) !== JSON.stringify(next.plan) ||
      old.entries.some((r, i) => {
        const n = next.entries[i];
        return (
          !n ||
          r.id !== n.id ||
          r.note !== n.note ||
          r.method !== n.method ||
          r.date !== n.date ||
          r.amount !== n.amount ||
          (r.voided && !n.voided)
        );
      }))
  )
    return false;
  const added = next.entries.slice(old?.entries.length ?? 0);
  return (
    !added.length || (added.every((e) => e.date <= paymentDay()) && account(q, db).balance >= 0)
  );
}

export function insights(db: DB, count: number, now = paymentDay()) {
  const [year, month] = now.split('-').map(Number);
  const months = Array.from({ length: count }, (_, i) => {
    const d = new Date(Date.UTC(year, month - count + i, 1));
    return {
      key: d.toISOString().slice(0, 7),
      label: d.toLocaleDateString('en-IN', { month: 'short', timeZone: 'UTC' }),
      paid: 0,
      quoted: 0,
    };
  });
  const periods = new Map(months.map((m) => [m.key, m]));
  const active = register(db);
  const distribution = statuses.map((status) => {
    const list = active.filter(({ q }) => (q.status ?? 'Saved') === status);
    return { status, count: list.length, value: round(list.reduce((a, b) => a + b.total, 0)) };
  });
  let outstanding = 0,
    credit = 0,
    received = 0;
  for (const q of db.quotes) {
    if (!q.versions.length) continue;
    const { balance, paid, entries } = account(q, db);
    received += paid;
    if (q.status === 'Approved' || paid > 0) outstanding += Math.max(0, balance);
    credit += Math.max(0, -balance);
    for (const r of entries) {
      const bucket = periods.get(r.date.slice(0, 7));
      if (bucket && !r.voided) bucket.paid = round(bucket.paid + r.amount);
    }
  }
  for (const { date, total } of active) {
    const bucket = periods.get(date.slice(0, 7));
    if (bucket) bucket.quoted = round(bucket.quoted + total);
  }
  return {
    months,
    distribution,
    received: round(received),
    credit: round(credit),
    outstanding: round(outstanding),
    pipeline: round(distribution[0].value + distribution[1].value),
    approved: distribution[2].value,
    total: active.length,
  };
}

export function conversion(db: DB) {
  const leads = db.people.filter((p) => !p.customer || p.fromLead);
  const converted = leads.filter((p) => p.customer).length;
  return {
    converted,
    known: leads.length,
    percent: leads.length ? Math.round((100 * converted) / leads.length) : null,
  };
}
