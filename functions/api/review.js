/**
 * POST /api/review — відгуки з модалки «Залишити відгук».
 * Форма шле звичайний form-urlencoded (той самий формат, що й раніше на Netlify).
 * Перевіряє поля, зберігає в D1 і надсилає картку в Telegram із кнопками публікації
 * (устрій — functions/_lib/reviews.js). Змінні оточення: TG_TOKEN, TG_CHAT_ID (Secret), привʼязка DB.
 */
import { validate, accept } from '../_lib/reviews.js';

const MAX_BODY = 16000;

function reply(status, text) {
  return new Response(text, { status });
}

export async function onRequestPost({ request, env }) {
  if (!env.TG_TOKEN || !env.TG_CHAT_ID) {
    return reply(500, 'Not configured');
  }

  let get;
  const ct = request.headers.get('content-type') || '';
  try {
    const raw = await request.text();
    if (raw.length > MAX_BODY) return reply(413, 'Too large');
    if (ct.includes('application/json')) {
      const data = JSON.parse(raw);
      get = (k) => data[k];
    } else if (ct.includes('multipart/form-data')) {
      const form = await new Response(raw, { headers: { 'content-type': ct } }).formData();
      get = (k) => form.get(k);
    } else {
      const form = new URLSearchParams(raw);
      get = (k) => form.get(k);
    }
    /* honeypot з форми */
    if (get('bot-field')) return reply(200, 'OK');
  } catch (e) {
    return reply(400, 'Bad request');
  }

  const { review, error } = validate(get);
  if (error) return reply(400, 'Bad field: ' + error);

  const status = await accept(env, request, review);
  if (status === 429) return reply(429, 'Too many');
  if (status !== 200) return reply(status, 'Telegram error');

  return new Response(JSON.stringify({ ok: true }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' }
  });
}
