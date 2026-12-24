import { z } from 'zod';
export const stages = [
  'New enquiry',
  'Contacted',
  'Site visit scheduled',
  'Requirements collected',
  'Quotation shared',
  'Negotiation',
  'Converted',
  'Lost',
] as const;
const str = z.string().max(500),
  amount = z.number().min(0).max(1e10),
  names = str.min(1);
export const contact = z.object({
  name: names,
  mobile: names,
  location: names,
  email: z.email(),
  stage: z.enum(stages),
  id: z.uuid(),
  customer: z.boolean(),
  fromLead: z.boolean().optional(),
});
const product = z.object({ name: str, type: str, description: str, rate: amount });
const material = z.object({
  key: z.uuid().optional(),
  name: str,
  details: str,
  direction: z.enum(['Upgrade', 'Cost reduction']),
  price: amount,
});
const unit = z.object({ name: names, basis: z.enum(['area', 'width', 'count', 'fixed']) });
const line = product.extend({
  key: z.uuid().optional(),
  size: str,
  measure: names,
  qty: amount,
  unit,
});
const milestone = z.object({ name: str, due: str, percent: amount.nullable() });
export function standardPayments() {
  return [
    { name: 'Onboarding', percent: 10, due: 'On approval' },
    { name: 'Design signoff', percent: 50, due: 'Finalization of designs' },
    { name: 'Upon material delivery', percent: 35, due: 'On material dispatch' },
    { name: 'Final handover', percent: 5, due: 'Handing over your dream home' },
    { name: 'Non modular', percent: 0, due: '100% needs to be done' },
  ];
}
const scope = z.object({
  spaces: z.array(z.object({ name: str, items: z.array(line) })),
  materials: z.array(material),
  discount: amount,
  mode: z.enum(['%', '₹']),
  tax: amount.max(100),
  date: str,
});
export const statuses = ['Saved', 'Sent', 'Approved', 'Rejected', 'Expired'] as const;
export const numberFormat = z
  .string()
  .max(64)
  .regex(/^[\p{L}\p{N} ._\/-]*[0-9]$/u);
export const methods = ['UPI', 'Bank transfer', 'Cash', 'Cheque', 'Card', 'Other'] as const;
export const receipt = z.object({
  id: z.uuid(),
  date: z.iso.date(),
  amount: amount.positive().refine((n) => round(n) === n),
  method: z.enum(methods),
  note: str,
  voided: z.literal(true).optional(),
});
export const ledger = z.object({
  plan: z.array(milestone).refine((rows) => paymentPlan(rows, 0).valid),
  entries: z.array(receipt).min(1),
});
const quote = z.object({
  ledger: ledger.optional(),
  number: numberFormat.optional(),
  internalNotes: z.string().max(5000).optional(),
  id: z.uuid(),
  name: names,
  archived: z.boolean().optional(),
  status: z.enum(statuses).optional(),
  property: names,
  budget: amount,
  person: z.uuid(),
  versions: z.array(scope),
  draft: scope.nullable(),
  base: z.int().min(0),
});
export const exampleTerms = [
  'The exact price of your project will depend on measurements, scope of work and change in designs / material / finishes.',
  'To move forward with development of measurement-based designs, you will have to pay 10% of this estimate as a non-refundable advance.',
  'The initial estimates may not include civil, plumbing, gas-piping or electrical work. The exact value of the quote will depend on the site conditions.',
  "The studio will not be responsible for any delays from the Builder's side. Delay of payment from the client's side will reflect on the handover of the project.",
  'Accessories are also essential to complete the installation process. Complete material packages of accessories can be dispatched only after 100% of payment for the same. There will be no deviation.',
  'On occasion of project cancellation, 10% of booking advance paid by the client for doing the design, 2D detailed drawings & 3D views will not be refunded, irrespective of the phase of design.',
  'The final coat of paint (if done by builder or by our team) should be done only after completion of entire works to avoid any reworks.',
  'All your woodwork is covered under the studio’s 10-year warranty. This safeguards you against any defect in manufacturing or in installation workmanship.',
  "All accessories, hardware and applications are covered as per the respective Manufacturer's Warranty Policy. You can refer to the studio’s work contract for a detailed description of our warranty policy.",
];
export function quotationTerms(value?: string) {
  return value === undefined
    ? exampleTerms
    : value
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean);
}
export const workspace = z.object({
  terms: z.string().max(12000).optional(),
  payments: z
    .array(milestone)
    .refine((rows) => paymentPlan(rows, 0).valid)
    .optional(),
  numberStart: numberFormat.optional(),
  people: z.array(contact),
  quotes: z.array(quote),
  products: z.array(product),
  types: z.array(names),
  units: z.array(unit),
  measures: z.array(z.object({ name: names, perFoot: z.number().positive() })),
  materials: z.array(material),
});
export const snapshot = z.object({ revision: z.int().nonnegative(), workspace });
export type DB = z.infer<typeof workspace>;
export type Person = z.infer<typeof contact>;
export type Quote = z.infer<typeof quote>;
export type Scope = z.infer<typeof scope>;
export type Line = z.infer<typeof line>;
export type Material = z.infer<typeof material>;
export function initial(): DB {
  return {
    people: [],
    quotes: [],
    products: [
      { name: 'Base cabinet', type: 'Cabinet', description: 'Modular base unit', rate: 2200 },
      { name: 'Wall shelf', type: 'Open cabinet', description: 'Open shelving', rate: 1450 },
      { name: 'Wardrobe', description: 'Hinged shutters', type: 'Cabinet', rate: 1850 },
    ],
    types: ['Cabinet', 'Open cabinet'],
    units: [
      { name: 'sq.ft', basis: 'area' },
      { name: 'pcs', basis: 'count' },
      { name: 'lump sum', basis: 'fixed' },
      { name: 'number', basis: 'count' },
      { name: 'rft', basis: 'width' },
    ],
    measures: [
      { name: 'mm', perFoot: 304.8 },
      { name: 'ft', perFoot: 1 },
    ],
    materials: [
      ['Plywood', 'Green Ply Ecotec (MR & BWP) / Century Sainik (MR & BWP)'],
      ['Laminates', 'Merino / Century / Greenlam / Mikasa / Dorby'],
      ['Cabinet Panel Thickness', '18 mm'],
      ['Cabinet Back Panel Thickness', '8 mm'],
      ['Shutter Thickness', '18 mm'],
      ['Laminate Selection', 'As per design'],
      [
        'Edge Band',
        '0.8 mm for carcass; 1.5 mm & 2.0 mm for shutters – Rehau / E3 / Mearaki / Equivalent',
      ],
      ['Hinges', 'Hettich – Onsys / Veosys'],
      ['Drawer Slide', 'Ebco – Eco Glide Concealed Slide'],
      ['Handles', 'Up to 300 mm from Material Library'],
    ].map(([name, details]) => ({
      name,
      details,
      direction: 'Upgrade',

      price: 0,
    })),
  };
}
export const today = () => {
  const n = new Date();
  return new Date(+n - 60000 * n.getTimezoneOffset()).toISOString().slice(0, 10);
};
export function blank(db: DB): Scope {
  return {
    spaces: [],
    materials: structuredClone(db.materials),
    discount: 0,
    mode: '%',
    tax: 0,
    date: today(),
  };
}
export function newLine(db: DB): Line {
  return {
    key: crypto.randomUUID(),
    name: '',
    type: '',
    description: '',
    qty: 1,
    rate: 0,
    size: '',
    measure: 'mm',
    unit: { ...db.units[0] },
  };
}
export const round = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
export function calculate(l: Line, db: DB) {
  const match = /^\s*(\d+(?:\.\d+)?)\s*[xX×*]\s*(\d+(?:\.\d+)?)\s*$/.exec(l.size);
  const f = db.measures.find((m) => m.name === l.measure)?.perFoot ?? 0;
  const h = match && f ? Number(match[1]) / f : 0,
    w = match && f ? Number(match[2]) / f : 0;
  const b = l.unit.basis,
    value = b === 'area' ? h * w : b === 'width' ? w : 1;
  const money = round(value * (b === 'fixed' ? 1 : l.qty) * l.rate);
  const valid = value > 0 && Number.isFinite(money) && money < 1e12 && l.qty > 0 && !!l.name.trim();
  return { valid, value, amount: valid ? money : 0 };
}
export function paymentPlan(payments: z.infer<typeof milestone>[], total: number) {
  let units = 0,
    allocated = 0,
    valid = true;
  const paise = Math.round(total * 100);
  const rows = payments.map((row) => {
    const percent = row.percent ?? 0;
    if (
      !row.name.trim() ||
      !row.due.trim() ||
      row.percent === null ||
      percent > 100 ||
      percent < 0 ||
      round(percent) !== percent
    )
      valid = false;
    units += Math.round(percent * 100);
    // Round cumulative paise so the final payment reconciles without a balancing charge.
    const through = Math.round((paise * units) / 10000);
    const amount = (through - allocated) / 100;
    allocated = through;
    return { ...row, amount };
  });
  return { rows, percent: units / 100, valid: valid && units === 10000 };
}
export function totals(v: Scope, db: DB) {
  const rooms = v.spaces.map((s) =>
    round(s.items.reduce((a, l) => a + calculate(l, db).amount, 0)),
  );
  const base = round(rooms.reduce((a, b) => a + b, 0));
  const materials = round(
    v.materials.reduce((a, m) => a + (m.direction === 'Upgrade' ? 1 : -1) * m.price, 0),
  );
  const subtotal = round(base + materials),
    discount = round(v.mode === '%' ? (subtotal * v.discount) / 100 : v.discount),
    taxable = round(subtotal - discount),
    tax = round((taxable * v.tax) / 100);
  const valid =
    !!v.spaces.length &&
    v.spaces.every(
      (s) => s.name.trim() && s.items.length && s.items.every((l) => calculate(l, db).valid),
    ) &&
    taxable >= 0 &&
    subtotal >= 0 &&
    (v.mode !== '%' || v.discount <= 100);
  return {
    rooms,
    base,
    materials,
    subtotal,
    discount,
    taxable,
    tax,
    total: round(taxable + tax),
    valid,
  };
}
export function convert(p: Person) {
  if (!p.customer) p.fromLead = true;
  p.customer = true;
  p.stage = 'Converted';
}
export function numberStart(db: DB) {
  return db.numberStart ?? 'FRM-' + today().slice(0, 4) + '-001';
}
// The final run of digits is the counter. Archived numbers remain reserved.
export function nextNumber(db: DB, start = numberStart(db)) {
  const digits = start.match(/[0-9]+$/)?.[0];
  if (!digits || !numberFormat.safeParse(start).success) return undefined;
  const prefix = start.slice(0, -digits.length);
  let next = BigInt(digits);
  for (const { number } of db.quotes) {
    if (!number) continue;
    const suffix = number.match(/[0-9]+$/)?.[0];
    if (!suffix || number.slice(0, -suffix.length).toLowerCase() !== prefix.toLowerCase()) continue;
    const used = BigInt(suffix);
    if (used >= next) next = used + 1n;
  }
  const result = prefix + String(next).padStart(digits.length, '0');
  return result.length <= 64 ? result : undefined;
}
export function assignNumber(db: DB, q: Quote) {
  if (q.number) return;
  const number = nextNumber(db);
  if (!number) throw Error('Choose a shorter quotation number in Studio settings.');
  db.numberStart = numberStart(db);
  q.number = number;
}
export function commit(db: DB, q: Quote, same: boolean) {
  const v = q.draft,
    p = db.people.find((p) => p.id === q.person);
  if (!v || !p || !totals(v, db).valid || (same && !q.versions[q.base - 1]))
    throw Error('Complete all spaces and check prices first.');
  if (!q.versions.length) assignNumber(db, q);
  v.date = today();
  if (same) q.versions[q.base - 1] = v;
  else q.versions.push(v);
  if (!p.customer) convert(p);
  q.draft = null;
  q.base = 0;
}
export function copyScope(v: Scope, discount: boolean, tax: boolean) {
  const c = structuredClone(v);
  if (!discount) c.discount = 0;
  if (!tax) c.tax = 0;
  c.date = today();
  return c;
}
export const rs = (n: number) => '₹' + n.toLocaleString('en-IN', { maximumFractionDigits: 2 });
export const balance = (budget: number, t: number) =>
  budget
    ? (budget < t ? 'Exceeded by ' : 'Remaining ') + rs(Math.abs(budget - t))
    : 'No budget set';
export function register(db: DB, include = (q: Quote) => !q.archived) {
  return db.quotes.filter(include).flatMap((q) => {
    const v = q.versions.at(-1);
    return v ? [{ q, date: v.date, total: totals(v, db).total }] : [];
  });
}

export function duplicateSpace(v: Scope, index: number) {
  const copy = structuredClone(v.spaces[index]);
  copy.items.forEach((l) => (l.key = crypto.randomUUID()));
  const base = copy.name.trim() || 'Space';
  let count = 2;
  while (v.spaces.some((s) => s.name === base + ' ' + count)) count++;
  copy.name = base + ' ' + count;
  v.spaces.splice(index + 1, 0, copy);
}
export function duplicateItem(space: Scope['spaces'][number], index: number) {
  space.items.splice(index + 1, 0, {
    ...structuredClone(space.items[index]),
    key: crypto.randomUUID(),
  });
}

export function move<T>(rows: T[], index: number, step: number) {
  const next = index + step;
  if (index >= 0 && index < rows.length && next >= 0 && next < rows.length)
    rows.splice(next, 0, ...rows.splice(index, 1));
}
export function discard(db: DB, q: Quote) {
  if (!q.draft) return;
  q.draft = null;
  q.base = 0;
  if (!q.versions.length) db.quotes = db.quotes.filter((x) => x.id !== q.id);
}
export function comparison(v: Scope, db: DB) {
  const t = totals(v, db);
  return {
    total: t.total,
    rooms: v.spaces.map((s, i) => ({
      name: s.name,
      total: t.rooms[i],
      lines: s.items.map((l) =>
        [
          l.name,
          l.type,
          l.description,
          l.size && l.size + ' ' + l.measure,
          l.qty + ' × ' + rs(l.rate) + ' / ' + l.unit.name,
          rs(calculate(l, db).amount),
        ]
          .filter(Boolean)
          .join(' · '),
      ),
    })),
    details: [
      ...v.materials.map((m) => [m.name, m.details, m.direction, rs(m.price)].join(' · ')),
      'Discount ' + v.discount + v.mode + ' · ' + rs(t.discount),
      'Tax ' + v.tax + '% · ' + rs(t.tax),
    ],
  };
}

export function identify(v: Scope) {
  for (const l of [...v.spaces.flatMap((s) => s.items), ...v.materials])
    l.key ??= crypto.randomUUID();
}
type Entry = { key?: string; group: string; name: string; detail: string; amount: number };
function entries(v: Scope, db: DB): Entry[] {
  const t = totals(v, db);
  return [
    ...v.spaces.flatMap((s) =>
      s.items.map((l) => ({
        key: l.key,
        group: s.name,
        name: l.name,
        detail: [
          l.type,
          l.description,
          l.size && l.size + ' ' + l.measure,
          'Qty ' + l.qty,
          rs(l.rate) + ' / ' + l.unit.name,
        ]
          .filter(Boolean)
          .join(' · '),
        amount: calculate(l, db).amount,
      })),
    ),
    ...v.materials.map((m) => ({
      key: m.key,
      group: 'Materials',
      name: m.name,
      detail: m.details + ' · ' + m.direction,
      amount: m.price * (m.direction === 'Upgrade' ? 1 : -1),
    })),
    {
      key: 'discount',
      group: 'Adjustments',
      name: 'Discount',
      detail: String(v.discount) + v.mode,
      amount: -t.discount,
    },
    { key: 'tax', group: 'Adjustments', name: 'Tax', detail: v.tax + '%', amount: t.tax },
  ];
}
export function changes(left: Scope, right: Scope, db: DB) {
  const before = entries(left, db),
    after = entries(right, db);
  const result: { kind: 'Added' | 'Removed' | 'Changed'; before?: Entry; after?: Entry }[] = [];
  const same = (a: Entry, b: Entry) =>
    a.name === b.name && a.group === b.group && a.detail === b.detail && a.amount === b.amount;
  for (const x of before) {
    const matches = after.filter((y) =>
      x.key && y.key ? x.key === y.key : x.group === y.group && x.name === y.name,
    );
    const y = matches.find((y) => same(x, y)) || matches[0];
    if (!y) {
      result.push({ kind: 'Removed', before: x });
      continue;
    }
    after.splice(after.indexOf(y), 1);
    if (!same(x, y)) result.push({ kind: 'Changed', before: x, after: y });
  }
  for (const y of after) result.push({ kind: 'Added', after: y });
  return result;
}
