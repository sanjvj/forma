import { it, expect } from 'vitest';
import {
  initial,
  blank,
  newLine,
  totals,
  calculate,
  copyScope,
  commit,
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
  commit(d, q, false);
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
});
