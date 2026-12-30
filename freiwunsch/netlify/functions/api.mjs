import { createHash, timingSafeEqual } from 'node:crypto';
import { read, write, telegram, send } from '../lib/store.mjs';
import { load, cleanUrl } from '../lib/calendar.mjs';
import { zurichNow, nextNotice, message } from '../../public/logic.js';

const json = (o, status = 200) => Response.json(o, { status, headers: { 'cache-control': 'no-store' } });
const h = s => createHash('sha256').update(String(s)).digest();

export default async req => {
  const code = (process.env.APP_CODE || '').trim();
  if (code.length < 8) return json({ error: 'APP_CODE fehlt in Netlify oder ist kürzer als 8 Zeichen.' }, 500);
  if (!timingSafeEqual(h(decodeURIComponent(req.headers.get('x-app-code') || '')), h(code))) return json({ error: 'Der Code stimmt nicht.' }, 401);
  const route = `${req.method} ${new URL(req.url).pathname.replace(/^\/api\//, '')}`;
  try {
    const set = await read('settings', { cals: [], chat: null });
    const body = req.method === 'POST' ? await req.json().catch(() => ({})) : null;
    switch (route) {
      case 'GET data': {
        const r = await load(set.cals, await read('pool', []));
        return json({ ...r, settings: { ...set, token: !!process.env.TELEGRAM_BOT_TOKEN }, last: await read('last', null) });
      }
      case 'POST pool': {
        if (!Array.isArray(body.pool) || body.pool.length > 500) return json({ error: 'Ungültige Daten.' }, 400);
        const day = /^\d{4}-\d\d-\d\d$/;
        const pool = body.pool.filter(p => p && typeof p.key === 'string' && !p.key.startsWith('fix|') && day.test(p.start) && day.test(p.end))
          .map(p => ({ key: p.key, cal: Number(p.cal), title: String(p.title).slice(0, 200), start: p.start, end: p.end, time: String(p.time || '').slice(0, 5) }));
        await write('pool', pool);
        return json({ ok: true });
      }
      case 'POST calendars': {
        const cals = [0, 1].map(i => ({ name: String(body.cals?.[i]?.name || '').slice(0, 40), url: cleanUrl(body.cals?.[i]?.url) }));
        await write('settings', { ...set, cals });
        return json({ ok: true });
      }
      case 'POST telegram-connect': {
        const ups = await telegram('getUpdates', {});
        const c = ups.map(u => u.message?.chat).filter(c => c?.type === 'private').pop();
        if (!c) return json({ error: 'Noch keine Nachricht gefunden. Schreib deinem Bot kurz «Hallo» und tippe nochmals.' }, 404);
        const chat = { id: c.id, name: [c.first_name, c.last_name].filter(Boolean).join(' ') };
        await write('settings', { ...set, chat });
        return json({ chat });
      }
      case 'POST telegram-test': {
        if (!set.chat) return json({ error: 'Zuerst Telegram verbinden.' }, 400);
        const n = nextNotice(zurichNow()), { pool } = await load(set.cals, await read('pool', []));
        await send(set.chat.id, `🍺 <b>Test</b>: So sieht die nächste Nachricht aus.\n\n${message(n.kind, n.w, pool)}`);
        return json({ ok: true });
      }
    }
    return json({ error: 'Nicht gefunden.' }, 404);
  } catch (e) {
    console.error(e.message);
    return json({ error: e.message || 'Unbekannter Fehler.' }, 500);
  }
};
export const config = { path: '/api/*' };
