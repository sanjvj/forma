import { it, expect } from 'vitest';
import {
  initial,
  newLine,
  blank,
  standardPayments,
  receipt,
  workspace,
  type Quote,
} from './domain.js';
import { account, insights, validLedger, paymentDay, conversion } from './finance.js';

function setup() {
  const db = initial();
  const v = {
    ...blank(db),
    date: '2026-01-01',
    spaces: [
      {
        name: 'Office',
        items: [{ ...newLine(db), name: 'Table', size: '304.8x304.8', rate: 100 }],
      },
    ],
  };
  const q: Quote = {
    id: crypto.randomUUID(),
    name: 'Studio',
    property: 'Flat',
    person: crypto.randomUUID(),
    budget: 200,
    base: 0,
    draft: null,
    versions: [v],
    status: 'Approved',
  };
  db.quotes.push(q);
  const r = receipt.parse({
    id: crypto.randomUUID(),
    amount: 25.01,
    date: '2025-12-20',
    note: 'Advance',
    method: 'UPI',
  });
  return { db, q, v, r };
}
it('supports previous workspaces and does not count proposals as receivables', () => {
  const { db, q } = setup();
  expect(workspace.parse(db).quotes[0].ledger).toBeUndefined();
  expect(insights(db, 6).outstanding).toBe(100);
  q.status = 'Sent';
  expect(insights(db, 6)).toMatchObject({ outstanding: 0, pipeline: 100, received: 0 });
});
it('applies partial payments in order and preserves the original percentages', () => {
  const { q, db, r } = setup();
  q.ledger = { plan: standardPayments(), entries: [r] };
  db.payments = [{ name: 'One', due: 'Now', percent: 100 }];
  const a = account(q, db);
  expect(a.stages.map((x) => x.applied)).toEqual([10, 15.01, 0, 0]);
  expect(a.balance).toBe(74.99);
  expect(validLedger(undefined, q, db)).toBe(true);
});
it('groups by receipt date across years, counts a revision once and keeps archived cash', () => {
  const { q, db, v, r } = setup();
  q.ledger = { plan: standardPayments(), entries: [r] };
  q.versions.push({ ...v, discount: 90, mode: '₹' });
  const a = insights(db, 3, '2026-01-15');
  expect(a.months.map((m) => [m.quoted, m.paid])).toEqual([
    [0, 0],
    [0, 25.01],
    [10, 0],
  ]);
  expect(a).toMatchObject({ total: 1, approved: 10, outstanding: 0, credit: 15.01 });
  q.archived = true;
  expect(insights(db, 6)).toMatchObject({ received: 25.01, approved: 0, total: 0, credit: 15.01 });
});
it('rejects accidental loss or edits and allows a one-way void', () => {
  const { q, db, r } = setup();
  const old = { plan: standardPayments(), entries: [r] };
  expect(validLedger(old, q, db)).toBe(false);
  q.ledger = { ...old, entries: [{ ...r, amount: 15 }] };
  expect(validLedger(old, q, db)).toBe(false);
  q.ledger = { ...old, entries: [{ ...r, voided: true }] };
  expect(validLedger(old, q, db)).toBe(true);
  expect(validLedger(q.ledger, { ...q, ledger: old }, db)).toBe(false);
  expect(insights(db, 3).received).toBe(0);
});
it('rejects duplicate, future and excessive receipts and invalid precision', () => {
  const { q, db, r } = setup();
  for (const entries of [[r, r], [{ ...r, date: '2999-01-01' }], [{ ...r, amount: 100.01 }]]) {
    q.ledger = { plan: standardPayments(), entries };
    expect(validLedger(undefined, q, db)).toBe(false);
  }
  for (const amount of [0, -5, 0.001])
    expect(receipt.safeParse({ ...r, amount }).success).toBe(false);
  expect(paymentDay(Date.parse('2026-01-01T18:30:00Z'))).toBe('2026-01-02');
});
it('excludes direct customers and customers of unknown origin from conversion', () => {
  const db = initial();
  const person = {
    name: 'Demo',
    id: crypto.randomUUID(),
    email: 'demo@example.com',
    location: 'Delhi',
    mobile: '9999900011',
    stage: 'Converted' as const,
    customer: true,
  };
  db.people = [
    person,
    { ...person, fromLead: false },
    { ...person, fromLead: true },
    { ...person, customer: false, stage: 'New enquiry' },
  ];
  expect(conversion(db)).toEqual({ known: 2, converted: 1, percent: 50 });
});
it('reconciles split payments down to the last paise', () => {
  const { q, db, r } = setup();
  q.ledger = {
    plan: standardPayments(),
    entries: [r, { ...r, id: crypto.randomUUID(), amount: 74.99 }],
  };
  expect(account(q, db).balance).toBe(0);
  expect(account(q, db).stages.every((m) => m.dueAmount === 0)).toBe(true);
  expect(validLedger(undefined, q, db)).toBe(true);
});
