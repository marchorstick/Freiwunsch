// Jedes Jahr wichtig. Liegt bewusst nur auf dem Server, nicht im öffentlich abrufbaren Ordner «public».
// from/to: [Monat, Tag]
const FIXED = [
  { id: 'weihnachten', title: 'Weihnachten', from: [12, 24], to: [12, 26] },
  { id: 'lena', title: 'Geburtstag Lena', from: [4, 26] },
  { id: 'marc', title: 'Mein Geburtstag', from: [8, 14] },
  { id: 'theo', title: 'Geburtstag Theo', from: [9, 6] },
  { id: 'edda', title: 'Geburtstag Edda', from: [10, 22] }
];
import { iso, parts } from '../../public/logic.js';

// Jeweils das nächste Vorkommen ab heute
export function fixedEvents(today) {
  const [y] = parts(today);
  return FIXED.map(f => {
    const to = f.to || f.from, yr = iso(y, ...to) >= today ? y : y + 1;
    return { key: `fix|${f.id}`, cal: -1, title: f.title, start: iso(yr, ...f.from), end: iso(yr, ...to), time: '', fixed: true };
  });
}
