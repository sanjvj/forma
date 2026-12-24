import {
  type Scope,
  type Quote,
  type DB,
  totals,
  paymentPlan,
  standardPayments,
  exampleTerms,
  calculate,
  rs,
} from '../../../packages/shared/src/domain.js';
interface Doc {
  addFileToVFS(file: string, data: string): void;
  addFont(file: string, name: string, style: string): void;
  setFont(name: string, style: string): void;
  setFontSize(size: number): void;
  setTextColor(color: string): void;
  setFillColor(color: string): void;
  rect(x: number, y: number, w: number, h: number, style: 'F'): void;
  text(text: string, x: number, y: number, options: { align: 'center' | 'right' | 'left' }): void;
  splitTextToSize(text: string, width: number): string[];
  addPage(): void;
  setPage(n: number): void;
  getNumberOfPages(): number;
  save(name: string): void;
}
declare const jspdf: {
  jsPDF: new (options: { unit: 'pt'; format: 'a4'; putOnlyUsedFonts: boolean }) => Doc;
};
async function loadFont(doc: Doc, weight: number) {
  const name = 'work-' + weight + '.ttf';
  const r = await fetch('/' + name);
  if (!r.ok) throw Error('Could not load quotation fonts. Check your connection and retry.');
  const bytes = new Uint8Array(await r.arrayBuffer());
  let data = '';
  for (let i = 0; i < bytes.length; i += 8192)
    data += String.fromCharCode(...bytes.subarray(i, i + 8192));
  doc.addFileToVFS(name, btoa(data));
  doc.addFont(name, 'Work Sans', weight === 400 ? 'normal' : 'bold');
}
const ink = '#1a1f2b',
  muted = '#7b8494',
  navy = '#1f3a68',
  pale = '#e9eff8',
  rule = '#b9c8df';
export async function download(db: DB, q: Quote, v: Scope, n: number) {
  const d = new jspdf.jsPDF({ unit: 'pt', format: 'a4', putOnlyUsedFonts: true });
  await loadFont(d, 400);
  await loadFont(d, 700);
  const client = db.people.find((x) => x.id === q.person)!;
  const t = totals(v, db);
  let y = 0;
  function font(size: number, bold = false) {
    d.setFont('Work Sans', bold ? 'bold' : 'normal');
    d.setFontSize(size);
  }
  function text(
    s: string,
    x: number,
    top: number,
    size = 9,
    bold = false,
    color = ink,
    align: 'left' | 'right' | 'center' = 'left',
  ) {
    font(size, bold);
    d.setTextColor(color);
    d.text(s, x, top, { align });
  }
  function wrap(s: string, width: number, size = 9, bold = false) {
    font(size, bold);
    return d.splitTextToSize(s, width);
  }
  function box(x: number, top: number, width: number, height: number, color: string) {
    d.setFillColor(color);
    d.rect(x, top, width, height, 'F');
  }
  function page(title: string, subtitle: string) {
    d.addPage();
    text(title, 51, 65, 14, true);
    text(subtitle, 51, 76, 7, false, muted);
    y = 104;
  }
  function space(height: number, repeat?: () => void) {
    if (y + height <= 783) return;
    d.addPage();
    y = 51;
    repeat?.();
  }
  // A section break is deliberate even when the preceding page is nearly empty.
  text('Q U O T A T I O N', 51, 57, 7, true, navy);
  if (q.number) text(q.number + '   /   V' + n, 544, 57, 8, true, navy, 'right');
  y = 95;
  for (const s of wrap(q.name, 493, 24, true)) {
    text(s, 51, y, 24, true);
    y += 28;
  }
  y -= 13;
  for (const s of wrap('Interior Modular Works · ' + client.location, 493)) {
    text(s, 51, y, 9, false, muted);
    y += 12;
  }
  box(51, y + 8, 85, 1, navy);
  y += 48;
  space(65);
  text('C L I E N T D E T A I L S', 51, y, 7, true, navy);
  y += 19;
  function pair(label: string, value: string, cover = false) {
    const x = cover ? 180 : 195;
    const left = wrap(label, x - 68, 9, true),
      right = wrap(value, 538 - x, 9, cover);
    const height = (cover ? 30.5 : 26) + 12 * (Math.max(left.length, right.length) - 1);
    space(height);
    left.forEach((s, i) => text(s, 57, y + 16 + i * 12, 9, true, muted));
    right.forEach((s, i) => text(s, x, y + 16 + i * 12, 9, cover));
    y += height;
    box(51, y, 493, 0.65, rule);
  }
  const date = new Date(v.date + 'T00:00:00');
  pair('Client Name', client.name, true);
  pair('Project Name', q.name, true);
  pair('Location', client.location, true);
  pair(
    'Quotation Date',
    Number.isNaN(+date)
      ? v.date
      : date.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }),
    true,
  );
  page('Scope & Pricing', 'Itemised breakdown of components, dimensions and pricing');
  function columns(payment = false) {
    text(payment ? 'MILESTONE' : 'COMPONENT / SERVICE', 57, y + 10, 7, true, muted);
    text(payment ? '%' : 'DIMENSIONS', payment ? 225 : 389, y + 10, 7, true, muted, 'center');
    text(
      payment ? 'DUE' : 'QTY',
      payment ? 250 : 448,
      y + 10,
      7,
      true,
      muted,
      payment ? 'left' : 'center',
    );
    text(payment ? 'AMOUNT' : 'PRICE', 538, y + 10, 7, true, muted, 'right');
    y += 17;
    box(51, y, 493, 0.65, rule);
  }
  v.spaces.forEach((room, index) => {
    const title = wrap(room.name, 478, 10, true);
    const h = 24 + 12 * (title.length - 1);
    space(h + 62);
    box(51, y, 493, h, pale);
    box(51, y, 2, h, navy);
    title.forEach((s, i) => text(s, 59, y + 15 + i * 12, 10, true, navy));
    y += h;
    columns();
    room.items.forEach((item, i) => {
      const label = wrap(
        [item.name, item.description || item.type].filter(Boolean).join(' – '),
        288,
      );
      const size = wrap(
        item.size
          ? item.size.replace(/\s*[xX×]\s*/, ' × ') +
              (item.measure === 'mm' ? '' : ' ' + item.measure)
          : '—',
        73,
      );
      const qty = wrap(String(item.qty), 40);
      const price = wrap(rs(calculate(item, db).amount), 65);
      const height =
        22.5 + (Math.max(label.length, size.length, qty.length, price.length) - 1) * 11;
      space(height + (i === room.items.length - 1 ? 22 : 0), () => columns());
      label.forEach((s, k) => text(s, 57, y + 14 + k * 11));
      size.forEach((s, k) => text(s, 389, y + 14 + k * 11, 9, false, muted, 'center'));
      qty.forEach((s, k) => text(s, 448, y + 14 + k * 11, 9, false, muted, 'center'));
      price.forEach((s, k) => text(s, 538, y + 14 + k * 11, 9, false, ink, 'right'));
      y += height;
      box(51, y, 493, 0.65, rule);
    });
    box(51, y, 493, 22, pale);
    text('SECTION TOTAL', 57, y + 14, 8, true, navy);
    text(rs(t.rooms[index]), 538, y + 14, 8, true, navy, 'right');
    y += 40;
  });
  page('Total Pricing Overview', 'Consolidated project value');
  y = 147;
  function price(label: string, amount: number) {
    text(label, 180, y);
    text(rs(amount), 415, y, 9, false, ink, 'right');
    y += 10;
    box(174, y, 247, 0.65, rule);
    y += 15;
  }
  price('Total Amount', t.base);
  if (t.materials) price('Material adjustments', t.materials);
  if (t.discount) price('Discount' + (v.mode === '%' ? ' (' + v.discount + '%)' : ''), -t.discount);
  price('GST (' + v.tax + '%)', t.tax);
  text('G R A N D  T O T A L', 298, y + 20, 8, true, muted, 'center');
  box(149, y + 36, 298, 65, '#91abe7');
  box(150, y + 37, 296, 63, '#f3f6fb');
  text(rs(t.total), 298, y + 77, 24, true, ink, 'center');
  text(
    'Inclusive of all sections detailed in the Scope & Pricing pages.',
    298,
    y + 118,
    7,
    false,
    muted,
    'center',
  );
  page('Payment schedule', 'Amounts include GST.');
  columns(true);
  for (const row of paymentPlan(db.payments ?? standardPayments(), t.total).rows) {
    const a = wrap(row.name, 137),
      b = wrap(row.due, 196),
      c = wrap(rs(row.amount), 82);
    const height = 26 + (Math.max(a.length, b.length, c.length) - 1) * 12;
    space(height, () => columns(true));
    a.forEach((s, i) => text(s, 57, y + 16 + i * 12, 9, true, navy));
    text(row.percent + '%', 225, y + 16, 9, false, ink, 'center');
    b.forEach((s, i) => text(s, 250, y + 16 + i * 12));
    c.forEach((s, i) => text(s, 538, y + 16 + i * 12, 9, false, ink, 'right'));
    y += height;
    box(51, y, 493, 0.65, rule);
  }
  page('Material Specifications', 'Material and hardware specifications (Signature)');
  for (const m of v.materials) pair(m.name, m.details);
  if (!v.materials.length) text('No materials specified.', 51, y + 16, 9, false, muted);
  page('Terms & Conditions', 'Commercial, execution and warranty conditions');
  y = 114;
  const clauses = db.terms?.split('\n') ?? exampleTerms;
  clauses
    .map((s) => s.trim())
    .filter(Boolean)
    .forEach((clause, i) => {
      const lines = wrap(clause, 475);
      space(Math.min(660, lines.length * 13 + 8));
      text(String(i + 1) + '.', 51, y, 9);
      for (const s of lines) {
        space(1);
        text(s, 68, y);
        y += 13;
      }
      y += 7;
    });
  space(78);
  text('Signature', 213, y + 41, 8, false, muted);
  text('Date: ____________________', 51, y + 61, 8);
  const pages = d.getNumberOfPages();
  const short = wrap(q.name, 420, 7)[0];
  for (let i = 1; i <= pages; i++) {
    d.setPage(i);
    box(51, 798, 493, 0.65, rule);
    text(short, 51, 810, 7, false, muted);
    text('Page ' + i + '/' + pages, 544, 810, 7, false, muted, 'right');
  }
  d.save(q.name + '-V' + n + '.pdf');
}
