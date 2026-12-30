import ICAL from 'ical.js';
import { fixedEvents } from './fixed.mjs';
import { zurichNow, addDays, iso, parts } from '../../public/logic.js';

const conv = t => {
  const p = n => String(n).padStart(2, '0');
  if (t.isDate) return { date: iso(t.year, t.month, t.day), time: '' };
  if (t.zone === ICAL.Timezone.localTimezone) return { date: iso(t.year, t.month, t.day), time: `${p(t.hour)}:${p(t.minute)}` };
  return zurichNow(new Date(t.toUnixTime() * 1000));
};

export function parseIcs(text, cal, from, to) {
  const root = new ICAL.Component(ICAL.parse(text));
  for (const z of root.getAllSubcomponents('vtimezone')) ICAL.TimezoneService.register(z);
  const all = root.getAllSubcomponents('vevent').map(c => new ICAL.Event(c));
  const masters = all.filter(e => !e.isRecurrenceException());
  const out = [], seen = new Set();
  const push = (e, s, en, rid) => {
    if (e.component.getFirstPropertyValue('status') === 'CANCELLED') return;
    const a = conv(s), b = en ? conv(en) : a;
    let end = b.date;
    // Ganztägige Termine und Termine bis Mitternacht enden am Vortag
    if (end > a.date && (s.isDate || b.time === '00:00')) end = addDays(end, -1);
    if (end < a.date) end = a.date;
    if (end < from || a.date > to) return;
    const key = `${cal}|${e.uid}|${rid}`;
    if (seen.has(key)) return;
    seen.add(key);
    out.push({ key, cal, title: (e.summary || 'Ohne Titel').trim(), start: a.date, end, time: a.time });
  };
  for (const e of masters) {
    try {
      if (!e.isRecurring()) { push(e, e.startDate, e.endDate, ''); continue; }
      for (const x of all) if (x.isRecurrenceException() && x.uid === e.uid) e.relateException(x);
      const it = e.iterator();
      for (let n = 0, t; n < 20000 && (t = it.next()); n++) {
        const c = conv(t).date;
        if (c > to) break;
        if (c < addDays(from, -60)) continue;
        const d = e.getOccurrenceDetails(t);
        push(d.item, d.startDate, d.endDate, c);
      }
    } catch (err) { console.warn('Termin übersprungen', err.message); }
  }
  return out;
}

export function cleanUrl(u) {
  u = String(u || '').trim().replace(/^webcals?:\/\//i, 'https://');
  if (!u) return '';
  let x; try { x = new URL(u); } catch { throw new Error('Der Link ist ungültig.'); }
  if (x.protocol !== 'https:' || !/(^|\.)icloud\.com$/i.test(x.hostname)) throw new Error('Bitte einen iCloud-Link verwenden (webcal://…icloud.com/…).');
  return x.href;
}

// Lädt beide Kalender und gleicht den Pool mit verschobenen Terminen ab
export async function load(cals, pool) {
  const today = zurichNow().date, [y, m, d] = parts(today), to = iso(y, m + 18, d);
  const errors = [], ok = new Set();
  const events = (await Promise.all(cals.map(async (c, i) => {
    if (!c?.url) return [];
    try {
      const r = await fetch(c.url, { signal: AbortSignal.timeout(8000) });
      if (!r.ok) throw new Error(`Antwort ${r.status}`);
      const ev = parseIcs(await r.text(), i, today, to);
      ok.add(i);
      return ev;
    } catch (e) { console.warn('Kalender', i, e.message); errors.push(i); return []; }
  }))).flat().sort((a, b) => a.start + a.time < b.start + b.time ? -1 : 1);
  const map = new Map(events.map(e => [e.key, e]));
  const merged = pool.map(p => map.get(p.key) || { ...p, missing: ok.has(p.cal) })
    .concat(fixedEvents(today))
    .filter(p => p.end >= today).sort((a, b) => a.start < b.start ? -1 : 1);
  return { events, errors, pool: merged };
}
