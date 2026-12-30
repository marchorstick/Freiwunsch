// Fensterlogik LTFD/STFD. Wird von der App UND vom Telegram-Versand benutzt.
// Alle Daten sind Text im Format JJJJ-MM-TT (lokaler Kalendertag in Zürich).
// ltfdTime ist ein Erfahrungswert, nicht offiziell: erst dann springt die Anzeige auf «offen».
export const RULES = { openDay: 9, ltfdMonths: 6, ltfdTime: '09:00', stfdLastDay: 22, periodDay: 11, bidLastDay: 8 }; // Bidding schliesst am 9. um 00:00, letzter Tag ist der 8.

const p2 = n => String(n).padStart(2, '0');
export const iso = (y, m, d) => { // m darf über 1..12 hinauslaufen
  const t = new Date(Date.UTC(y, m - 1, d));
  return `${t.getUTCFullYear()}-${p2(t.getUTCMonth() + 1)}-${p2(t.getUTCDate())}`;
};
export const parts = s => s.split('-').map(Number);
export const addDays = (s, n) => { const [y, m, d] = parts(s); return iso(y, m, d + n); };
export const diffDays = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);

const MON = ['Januar','Februar','März','April','Mai','Juni','Juli','August','September','Oktober','November','Dezember'];
const WD = ['So','Mo','Di','Mi','Do','Fr','Sa'];
export const monthName = s => { const [y, m] = parts(s); return `${MON[m - 1]} ${y}`; };
export const short = s => { const [, m, d] = parts(s); return `${d}.${m}.`; };
export const long = s => { const [y, m, d] = parts(s); return `${WD[new Date(Date.UTC(y, m - 1, d)).getUTCDay()]} ${d}.${m}.${y}`; };
export const range = (a, b) => a === b ? long(a) : `${long(a)} bis ${long(b)}`;

export function zurichNow(now = new Date()) {
  const f = Object.fromEntries(new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Zurich', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
  }).formatToParts(now).map(x => [x.type, x.value]));
  return { date: `${f.year}-${f.month}-${f.day}`, time: `${f.hour}:${f.minute}` };
}

// Was öffnet am 9. des Monats, in dem `date` liegt?
export function windowsOf(date) {
  const [y, m] = parts(date), R = RULES;
  return {
    open: iso(y, m, R.openDay),
    stfdLast: iso(y, m, R.stfdLastDay),
    bidLast: iso(y, m, R.bidLastDay),
    bid: { from: iso(y, m + 1, 1), to: iso(y, m + 2, 0) },
    ltfd: { from: iso(y, m + R.ltfdMonths, 1), to: iso(y, m + R.ltfdMonths + 1, 0) },
    stfd: { from: iso(y, m + 2, R.periodDay), to: iso(y, m + 3, R.periodDay - 1) }
  };
}

// Fenster für einen einzelnen freien Tag
export function forDay(day) {
  const [y, m, d] = parts(day), R = RULES;
  const pm = d >= R.periodDay ? m : m - 1;
  return {
    ltfdOpen: iso(y, m - R.ltfdMonths, R.openDay),
    stfdOpen: iso(y, pm - 2, R.openDay),
    stfdLast: iso(y, pm - 2, R.stfdLastDay),
    bidLast: iso(y, m - 1, R.bidLastDay)
  };
}

// Mehrtägige Events können über mehrere Fenster laufen
export function forEvent(ev) {
  const l = new Map(), s = new Map(), b = new Map();
  for (let d = ev.start, i = 0; d <= ev.end && i < 366; d = addDays(d, 1), i++) {
    const w = forDay(d);
    if (l.has(w.ltfdOpen)) l.get(w.ltfdOpen).to = d; else l.set(w.ltfdOpen, { open: w.ltfdOpen, from: d, to: d });
    if (s.has(w.stfdOpen)) s.get(w.stfdOpen).to = d; else s.set(w.stfdOpen, { open: w.stfdOpen, last: w.stfdLast, from: d, to: d });
    if (b.has(w.bidLast)) b.get(w.bidLast).to = d; else b.set(w.bidLast, { last: w.bidLast, from: d, to: d });
  }
  return { ltfd: [...l.values()], stfd: [...s.values()], bid: [...b.values()] };
}

export const ltfdState = (w, now) => now.date > w.open || (now.date === w.open && now.time >= RULES.ltfdTime) ? 'open' : 'wait';
export const stfdState = (w, now) => now.date < w.open ? 'wait' : now.date <= w.last ? 'open' : 'over';
export const overlapping = (events, r) => events.filter(e => e.start <= r.to && e.end >= r.from).sort((a, b) => a.start < b.start ? -1 : 1);

// Nächste Telegram-Nachricht ab jetzt. Mit cut = '24:00': nächste Frist für die Anzeige in der App.
export function nextNotice(now, cut = '10:00') {
  let [y, m] = parts(now.date);
  for (let i = 0; i < 2; i++) {
    const w = windowsOf(iso(y, m + i, 1));
    if (now.date < w.bidLast || (now.date === w.bidLast && now.time < cut)) return { kind: 'bid', date: w.bidLast, time: '10:00', w };
    if (now.date < w.open || (now.date === w.open && now.time < '09:00')) return { kind: 'open', date: w.open, time: '08:45', w };
    if (now.date < w.stfdLast || (now.date === w.stfdLast && now.time < cut)) return { kind: 'close', date: w.stfdLast, time: '10:00', w };
  }
}

const esc = s => String(s).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
export function message(kind, w, pool) {
  const list = r => overlapping(pool, r).map(e => `• <b>${esc(e.title)}</b>, ${range(e.start, e.end)}`).join('\n');
  const L = list(w.ltfd), S = list(w.stfd), per = `${long(w.stfd.from)} bis ${long(w.stfd.to)}`;
  if (kind === 'bid') {
    const B = list(w.bid);
    return `⏳ <b>Letzter Tag Bidding</b>\nHeute um Mitternacht schliesst das Bidding für ${monthName(w.bid.from)}.\n\n` +
      (B ? `Denk an:\n${B}` : 'Keine wichtigen Termine in diesem Monat.');
  }
  if (kind === 'close')
    return `⏳ <b>Letzter Tag STFD</b>\nHeute um Mitternacht schliesst das Fenster für ${per}.\n\n` +
      (S ? `Jetzt noch eingeben:\n${S}` : 'Keine wichtigen Termine in diesem Zeitraum.');
  return `🌴 <b>Freiwünsche: Fenster öffnet</b>\n\n<b>LTFD</b> neu für ${monthName(w.ltfd.from)}\n` +
    (L ? `Eingabe möglich für:\n${L}` : 'Keine wichtigen Termine in diesem Monat.') +
    `\n\n<b>STFD</b> bis und mit ${long(w.stfdLast)}, für ${per}\n` +
    (S ? `Eingabe möglich für:\n${S}` : 'Keine wichtigen Termine in diesem Zeitraum.');
}

// Auftragstext für den Knopf «Eingabe starten»: alles, was heute eingegeben werden kann
export function openRequests(pool, now) {
  const [y, m] = parts(now.date), bidLast = windowsOf(iso(y, m + (now.date > windowsOf(now.date).bidLast ? 1 : 0), 1)).bidLast;
  const out = [];
  for (const e of pool) {
    if (e.end < now.date || e.missing) continue;
    const f = forEvent(e), ways = [], add = (name, xs) => { if (xs.length) ways.push({ name, days: xs.map(x => ({ from: x.from, to: x.to })) }); };
    // Der Tag zählt, nicht die Uhrzeit: 09:00 ist nur ein Erfahrungswert
    if (f.stfd.some(x => now.date <= x.last)) add('LTFD', f.ltfd.filter(x => now.date >= x.open));
    add('STFD', f.stfd.filter(x => now.date >= x.open && now.date <= x.last));
    // Bidding ist Priorität 3: erst wenn STFD für den Termin vorbei ist
    if (f.stfd.every(x => now.date > x.last)) add('Bidding', f.bid.filter(x => x.last === bidLast));
    if (ways.length) out.push({ e, ways });
  }
  return out;
}
export function requestText(items, now) {
  const lines = items.map(({ e, ways }, i) => `${i + 1}. ${e.title}: ${range(e.start, e.end)}\n` +
    ways.map(w => `   - ${w.name}: ${w.days.map(d => range(d.from, d.to)).join('; ')}`).join('\n')).join('\n');
  return `Auftrag: Trage meine Freiwünsche auf https://my.swiss.com ein. Ich logge mich selbst im Browser am Mac ein.

Priorität pro Termin:
1. LTFD
2. STFD, nur wenn für LTFD kein Kontingent mehr da ist
3. Bidding, nur wenn LTFD und STFD nicht möglich sind

Stand ${long(now.date)}, heute möglich:
${lines}

So gehst du vor:
- Schau zuerst nach, was schon eingetragen oder bewilligt ist, und überspringe es.
- Trage nur die Tage ein, nicht den Grund oder Namen.
- Zeig mir vor dem Absenden eine Liste (Tag, Art) und warte auf mein OK.
- Ist etwas unklar oder nicht möglich, frag mich.
- Sag mir am Schluss, was eingetragen wurde und was nicht.`;
}
