import {
  type Scope,
  type Quote,
  type DB,
  totals,
  calculate,
  rs,
} from '../../../packages/shared/src/domain.js';
interface Doc {
  addFileToVFS: (name: string, s: string) => void;
  addFont: (a: string, b: string, c: string) => void;
  setFont: (s: string) => void;
  setFontSize: (n: number) => void;
  text: (s: string, x: number, y: number, opts?: { align: 'right' }) => void;
  splitTextToSize: (t: string, w: number) => string[];
  save: (s: string) => void;
  addPage: () => void;
}
declare const jspdf: { jsPDF: new () => Doc };
export async function download(db: DB, q: Quote, v: Scope, n: number) {
  const doc = new jspdf.jsPDF(),
    client = db.people.find((p) => p.id === q.person)!;
  const font = await fetch('/font.txt');
  if (!font.ok) throw Error('Unable to load PDF font');
  doc.addFileToVFS('Forma.ttf', await font.text());
  doc.addFont('Forma.ttf', 'Forma', 'normal');
  doc.setFont('Forma');
  let y = 20;
  function line(s: string, right = '', size = 10) {
    doc.setFontSize(size);
    doc.splitTextToSize(s, right ? 123 : 174).forEach((l, k) => {
      if (y > 275) {
        doc.addPage();
        y = 20;
      }
      doc.text(l, 17, y);
      if (k === 0 && right) doc.text(right, 193, y, { align: 'right' });
      y += size * 0.55 + 2;
    });
  }
  line('Forma   /   Quotation', 'V' + n + '   ' + v.date);
  line(q.name, '', 19);
  line(client.name + '   ·   ' + client.location + '   ·   ' + q.property);
  y += 6;
  for (const space of v.spaces) {
    line(space.name, '', 14);
    for (const l of space.items) {
      const c = calculate(l, db);
      line([l.name, l.type, l.description].filter(Boolean).join(' · '), rs(c.amount));
      line(
        (l.size ? l.size + ' ' + l.measure + '   ·   ' : '') +
          Number(c.value.toFixed(4)) +
          ' ' +
          l.unit.name +
          ' × ' +
          (l.unit.basis === 'fixed' ? 1 : l.qty) +
          ' @ ' +
          rs(l.rate),
        '',
        9,
      );
    }
    y += 4;
  }
  line('Materials and specifications', '', 13);
  v.materials.forEach((m) =>
    line(m.name + ' · ' + m.details, rs(m.direction === 'Upgrade' ? m.price : -m.price)),
  );
  const t = totals(v, db);
  y += 5;
  line('Base price', rs(t.base));
  line('Material adjustments', rs(t.materials));
  line('Subtotal', rs(t.subtotal));
  line('Discount', rs(t.discount));
  line('After discount', rs(t.taxable));
  line('Tax ' + v.tax + '%', rs(t.tax));
  line('Total', rs(t.total), 15);
  doc.save(q.name + '-V' + n + '.pdf');
}
