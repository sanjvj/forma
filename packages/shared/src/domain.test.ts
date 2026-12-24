import { it, expect } from 'vitest';
import {
  comparison,
  quotationTerms,
  changes,
  identify,
  move,
  discard,
  register,
  initial,
  blank,
  duplicateSpace,
  duplicateItem,
  newLine,
  totals,
  calculate,
  copyScope,
  commit,
  nextNumber,
  standardPayments,
  paymentPlan,
  workspace,
  type Quote,
} from './domain.js';
const db = initial();
it('converts units and rejects a partial size', () => {
  const l = { ...newLine(db), name: 'Test', rate: 50, qty: 2, size: '3048 × 1524' };
  expect(calculate(l, db).amount).toBe(5000);
  expect(calculate({ ...l, measure: 'ft', size: '10x5' }, db).value).toBe(50);
  expect(calculate({ ...l, size: '23x' }, db).valid).toBe(false);
  expect(calculate({ ...l, unit: db.units[4] }, db).amount).toBe(500);
  expect(calculate({ ...l, unit: db.units[2] }, db).amount).toBe(50);
});
it('applies materials then discount then tax', () => {
  const v = blank(db);
  v.spaces = [
    { name: 'Room', items: [{ ...newLine(db), name: 'test', unit: db.units[1], rate: 500000 }] },
  ];
  v.materials[0].price = 20000;
  v.materials[1].price = 5000;
  v.materials[1].direction = 'Cost reduction';
  v.discount = 10;
  v.tax = 18;
  expect(totals(v, db)).toMatchObject({ subtotal: 515000, taxable: 463500, total: 546930 });
  v.mode = '₹';
  v.discount = 51500;
  expect(totals(v, db).total).toBe(546930);
  expect(db.materials[0].price).toBe(0);
  for (const a of [true, false])
    for (const b of [true, false]) {
      const copy = copyScope(v, a, b);
      expect(copy.discount).toBe(a ? 51500 : 0);
      expect(copy.tax).toBe(b ? 18 : 0);
    }
});
it('converts on first save and supports branching and overwrite', () => {
  const d = initial();
  d.people.push({
    id: 'id',
    stage: 'New enquiry',
    customer: false,
    name: 'A',
    location: 'B',
    email: 'test@example.com',
    mobile: '123',
  });
  const v = blank(d);
  v.spaces = [
    { name: 'Room', items: [{ ...newLine(d), name: 'test', unit: d.units[1], rate: 500 }] },
  ];
  const q: Quote = {
    id: 'q',
    name: 'Name',
    person: 'id',
    budget: 200,
    property: '2BHK',
    versions: [],
    base: 0,
    draft: v,
  };
  d.numberStart = 'QA/2026/009';
  d.quotes.push(q);
  expect(q.number).toBeUndefined();
  commit(d, q, false);
  expect(q.number).toBe('QA/2026/009');
  expect(d.people[0].customer).toBe(true);
  for (const tax of [1, 2]) {
    q.draft = { ...structuredClone(v), tax };
    q.base = 1;
    commit(d, q, false);
  }
  q.draft = { ...structuredClone(v), tax: 5 };
  q.base = 1;
  commit(d, q, true);
  expect(q.versions.map((v) => v.tax)).toEqual([5, 1, 2]);
  expect(q.draft).toBeNull();
  expect(q.number).toBe('QA/2026/009');
  q.archived = true;
  expect(nextNumber(d)).toBe('QA/2026/010');
  const copy = {
    ...q,
    id: 'second',
    number: undefined,
    archived: false,
    versions: [],
    draft: copyScope(v, true, true),
  };
  commit(d, copy, false);
  expect(copy.number).toBe('QA/2026/010');
  expect(nextNumber(d, 'NEW-999')).toBe('NEW-999');
  expect(nextNumber(d, 'invalid')).toBeUndefined();
});
it('duplicates independent items and spaces and deducts a percentage once', () => {
  const d = initial(),
    v = blank(d);
  v.spaces = [
    {
      name: 'Kitchen',
      items: [{ ...newLine(d), name: 'Cabinet', unit: d.units[1], rate: 249712.7 }],
    },
  ];
  v.discount = 10;
  expect(totals(v, d).discount).toBe(24971.27);
  duplicateItem(v.spaces[0], 0);
  v.spaces[0].items[1].rate = 100;
  duplicateSpace(v, 0);
  v.spaces[1].items[1].rate = 200;
  expect(v.spaces[1].name).toBe('Kitchen 2');
  expect(totals(v, d).rooms).toEqual([249812.7, 249912.7]);
});
it('preserves saved quotes across reordering, archive and draft discard', () => {
  const d = initial(),
    v = blank(d);
  v.spaces = [
    { name: 'A', items: [{ ...newLine(d), name: 'A', unit: d.units[1], rate: 50 }] },
    { name: 'B', items: [{ ...newLine(d), name: 'B', unit: d.units[1], rate: 10 }] },
  ];
  const q: Quote = {
    id: 'q',
    name: 'Home',
    property: 'House',
    person: 'p',
    budget: 100,
    draft: structuredClone(v),
    versions: [v],
    base: 1,
  };
  d.quotes.push(q);
  move(q.draft!.spaces, 0, 1);
  expect(comparison(q.draft!, d).rooms[0].name).toBe('B');
  expect(comparison(v, d).rooms[0].name).toBe('A');
  q.archived = true;
  expect(register(d)).toHaveLength(0);
  q.archived = false;
  discard(d, q);
  expect(register(d)[0].total).toBe(60);
  expect(q.draft).toBeNull();
  q.versions = [];
  q.draft = v;
  discard(d, q);
  expect(d.quotes).toHaveLength(0);
});
it('matches duplicate components independently of position and reverses additions', () => {
  const d = initial(),
    v = blank(d);
  v.spaces = [
    { name: 'Kitchen', items: [{ ...newLine(d), name: 'Base', unit: d.units[1], rate: 40 }] },
  ];
  duplicateItem(v.spaces[0], 0);
  identify(v);
  const next = structuredClone(v);
  move(next.spaces[0].items, 0, 1);
  expect(changes(v, next, d)).toEqual([]);
  next.spaces[0].items[0].qty = 3;
  duplicateItem(next.spaces[0], 1);
  expect(changes(v, next, d).map((x) => x.kind)).toEqual(['Changed', 'Added']);
  expect(
    changes(next, v, d)
      .map((x) => x.kind)
      .sort(),
  ).toEqual(['Changed', 'Removed']);
});
it('handles legacy rows without keys, material changes, discounts and tax', () => {
  const d = initial(),
    v = blank(d);
  v.spaces = [
    {
      name: 'Study',
      items: [{ ...newLine(d), key: undefined, name: 'Shelf', unit: d.units[1], rate: 200 }],
    },
  ];
  const next = structuredClone(v);
  identify(next);
  next.spaces[0].items[0].rate = 300;
  next.materials[0].price = 25;
  next.discount = 10;
  next.tax = 5;
  expect(changes(v, next, d).map((x) => x.after?.name)).toEqual([
    'Shelf',
    'Plywood',
    'Discount',
    'Tax',
  ]);
});
it('allocates all paise to milestones without negative or nonzero balancing rows', () => {
  const rows = standardPayments();
  for (const total of [0, 0.01, 8635, 45982.79]) {
    const plan = paymentPlan(rows, total);
    expect(plan.valid).toBe(true);
    expect(plan.rows.reduce((sum, m) => sum + Math.round(m.amount * 100), 0)).toBe(
      Math.round(total * 100),
    );
    expect(plan.rows.at(-1)?.amount).toBe(0);
  }
  expect(paymentPlan(rows, 10000).rows.map((m) => m.amount)).toEqual([1000, 5000, 3500, 500, 0]);
});
it('validates studio schedules and supports existing workspaces without settings', () => {
  const d = initial();
  expect(workspace.safeParse(d).success).toBe(true);
  d.payments = standardPayments();
  expect(workspace.safeParse(d).success).toBe(true);
  d.payments[0].percent = 11;
  expect(workspace.safeParse(d).success).toBe(false);
  d.payments[0].percent = 10;
  d.payments[0].due = ' ';
  expect(workspace.safeParse(d).success).toBe(false);
});
it('uses the same studio clauses for previews and exports across versions', () => {
  expect(quotationTerms().length).toBeGreaterThan(0);
  expect(quotationTerms('  First clause\r\n\n Second clause  ')).toEqual([
    'First clause',
    'Second clause',
  ]);
  expect(quotationTerms('  \n')).toEqual([]);
});
