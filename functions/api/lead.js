/**
 * POST /api/lead  — заявки з форм послуг на сайті.
 * Тіло: {type, title, fields:[{label,value}], page, call?:{date:'YYYY-MM-DD', time:'HH:MM'}}
 * Заявка спершу зберігається в D1 (привʼязка DB, _lib/leads.js), потім іде в Telegram. Не дійшла —
 * людина все одно бачить «заявку прийняли», а /api/tick досилає. Без бази (або коли вона не
 * відповідає) працює як раніше: лише Telegram, і помилка, якщо він не прийняв.
 * Потрібні змінні оточення:
 *   TG_TOKEN   — токен бота від @BotFather   (тип Secret)
 *   TG_CHAT_ID — ваш chat id                 (тип Secret)
 *   LEAD_LIMIT_IP — необовʼязково: заявок з однієї IP-адреси на годину (за замовчуванням 10)
 * Якщо до проєкту привʼязано KV-простір REM і в заявці є дзвінок (call), ставить нагадування
 * і повертає {ok, code, bot}: сайт показує кнопку t.me/<bot>?start=r_<code>, щоб клієнт
 * увімкнув нагадування собі. Нам нагадування приходить у будь-якому разі (див. /api/tick).
 */
import { kyivToUtc, botName, newCode } from '../_lib/rem.js';
import { clip, save, deliver, message, sendTelegram, overLimit } from '../_lib/leads.js';

const MAX_BODY = 12000;
const MAX_AHEAD = 60 * 86400 * 1000;

const reply = (text, status) => new Response(text, { status });

export async function onRequestPost({ request, env }) {
  if (!env.DB && (!env.TG_TOKEN || !env.TG_CHAT_ID)) return reply('Not configured', 500);

  let data;
  try {
    const raw = await request.text();
    if (raw.length > MAX_BODY) return reply('Too large', 413);
    data = JSON.parse(raw);
  } catch (e) {
    return reply('Bad request', 400);
  }
  if (!data || typeof data !== 'object') return reply('Bad request', 400);

  // пастка для ботів: живі люди це поле не бачать
  if (data.company) return reply('OK', 200);

  const fields = (Array.isArray(data.fields) ? data.fields.slice(0, 25) : [])
    .filter((f) => f && typeof f === 'object')
    .map((f) => ({ label: clip(f.label, 80), value: clip(f.value, 900) }));
  if (!fields.length) return reply('Empty', 400);

  if (await overLimit(request, env, Date.now())) return reply('Too many requests', 429);

  const lead = { type: clip(data.type, 80), title: clip(data.title || data.type || 'Заявка', 80), page: clip(data.page, 120), fields };

  const now = Date.now();
  let at = 0;
  const call = data.call;
  if (env.REM && call && /^\d{4}-\d{2}-\d{2}$/.test(call.date || '') && /^\d{2}:\d{2}$/.test(call.time || '')) {
    const t = kyivToUtc(call.date, call.time);
    if (t > now && t < now + MAX_AHEAD) at = t;
  }
  let code = at ? newCode() : '';

  /* 1. у базу */
  let saved = null;
  if (env.DB) {
    try { saved = await save(env.DB, Object.assign({ code }, lead), now); }
    catch (e) { console.error('lead: не збереглась у базі: ' + e.message); }
  }
  /* без бази — тільки Telegram: не прийняв, то й людині помилка, інакше заявка зникне */
  if (!saved) {
    const r = await sendTelegram(env, { text: message(lead), parse_mode: 'HTML' });
    if (!r.ok) return reply('Telegram error', 502);
  }

  /* 2. нагадування про дзвінок; повторна відправка бере вже поставлене */
  if (saved && saved.duplicate) code = saved.row.code;
  else if (at) {
    const pick = (label) => { const f = fields.find((x) => x.label === label); return f ? clip(f.value, 200) : ''; };
    const rem = {
      at,
      label: pick('Дзвінок') || (call.date + ' ' + call.time),
      contact: pick('Контакт'),
      niche: pick('Ніша'),
      topic: pick('Що цікавить'),
      chat: 0,
      created: now
    };
    try { await env.REM.put('rem:' + code, JSON.stringify(rem), { expirationTtl: Math.round((at - now) / 1000) + 3 * 3600 }); }
    catch (e) {
      code = '';
      console.error('lead: нагадування не поставлено: ' + e.message);
      /* щоб повторна відправка не віддала код, якого нема в KV */
      if (saved) { try { await env.DB.prepare("UPDATE lead SET code='' WHERE id=?").bind(saved.row.id).run(); } catch (x) { /* не критично */ } }
    }
  }

  /* 3. у Telegram. Заявка вже в базі, тож будь-який збій далі людині не показуємо */
  if (saved) {
    try { await deliver(env, env.DB, saved.row, Date.now()); }
    catch (e) { console.error('lead: не надіслано, досилає /api/tick: ' + e.message); }
  }

  const out = { ok: true };
  if (code) {
    out.code = code;
    try { out.bot = await botName(env); } catch (e) { out.bot = ''; }
  }
  return new Response(JSON.stringify(out), {
    status: 200,
    headers: { 'Content-Type': 'application/json' }
  });
}
