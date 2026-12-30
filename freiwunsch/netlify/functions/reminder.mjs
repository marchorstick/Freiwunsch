import { read, write, send } from '../lib/store.mjs';
import { load } from '../lib/calendar.mjs';
import { zurichNow, windowsOf, message } from '../../public/logic.js';

// Läuft am 8., 9. und 22. alle 15 Minuten. Gesendet wird nur einmal;
// klappt es nicht, probiert der nächste Lauf es wieder.
export async function run(date = new Date()) {
  const now = zurichNow(date), w = windowsOf(now.date);
  const kind = now.date === w.open && now.time >= '08:44' ? 'open'
    : now.date === w.stfdLast && now.time >= '09:59' ? 'close'
    : now.date === w.bidLast && now.time >= '09:59' ? 'bid' : null;
  if (!kind) return 'nichts fällig';
  const last = await read('last', null);
  if (last?.date === now.date) return 'schon gesendet';
  const set = await read('settings', { cals: [], chat: null });
  if (!set.chat) return 'Telegram nicht verbunden';
  const { pool } = await load(set.cals, await read('pool', []));
  await send(set.chat.id, message(kind, w, pool));
  await write('last', { date: now.date, time: now.time, kind });
  return 'gesendet';
}
export default async () => { console.log(await run()); };
export const config = { schedule: '*/15 6-10 8,9,22 * *' };
