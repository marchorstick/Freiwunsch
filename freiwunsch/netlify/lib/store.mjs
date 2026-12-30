import { getStore } from '@netlify/blobs';
const db = () => getStore({ name: 'freiwunsch', consistency: 'strong' });
export const read = async (k, def) => (await db().get(k, { type: 'json' })) ?? def;
export const write = (k, v) => db().setJSON(k, v);

export async function telegram(method, body) {
  const t = process.env.TELEGRAM_BOT_TOKEN;
  if (!t) throw new Error('TELEGRAM_BOT_TOKEN fehlt in Netlify.');
  const r = await fetch(`https://api.telegram.org/bot${t.trim()}/${method}`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body || {}), signal: AbortSignal.timeout(8000)
  });
  const j = await r.json();
  if (!j.ok) throw new Error(`Telegram: ${j.description}`);
  return j.result;
}
export const send = (chat, text) => telegram('sendMessage', { chat_id: chat, text, parse_mode: 'HTML' });
