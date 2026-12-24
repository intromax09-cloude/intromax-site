/**
 * GET /api/tick — годинник нагадувань. Викликається кожні 5 хвилин крон-воркером Cloudflare
 * (воркер «intromax-tick», cron «*／5 * * * *», увесь його код:
 *   export default { scheduled(){ return fetch('https://intromax.com.ua/api/tick'); } }
 * ).
 * Що робить: один раз на тиждень переконується, що вебхук бота зареєстровано; перебирає
 * нагадування rem:* у KV; ті, до яких лишилась година або менше, надсилає клієнту (якщо він
 * натиснув Start у боті) і нам у робочий чат, після чого видаляє. Також досилає заявки, що не дійшли
 * до Telegram (D1, _lib/leads.js), чистить старі розмови живого чату (D1),
 * досилає картки відгуків, що не дійшли, і перекладає опубліковані відгуки без перекладу. Без ключа: виклик
 * робить лише те, що вже настало (нагадування, картки, переклади з паузами, лічильником спроб і добовими
 * межами), тому зловживати ним нема чим.
 * Відповідь бачить будь-хто, тож чисел заявок і нагадувань про дзвінки в ній немає: лише leads.stuck —
 * є чи немає заявки, що довше за чверть години не дійшла в Telegram. Числа — командою /leads у робочому чаті.
 */
import { webhookSecret, send, escapeHtml, dueAt, minutesLeft, kyivTime, STALE_MS } from '../_lib/rem.js';
import { tg } from '../_lib/rem.js';
import { purge } from '../_lib/chat.js';
import { reviewsTick, translationsTick } from '../_lib/reviews.js';
import { leadsTick, remember } from '../_lib/leads.js';

export async function onRequestGet({ request, env }) {
  if (!env.TG_TOKEN || !env.TG_CHAT_ID || !env.REM) return new Response('Not configured', { status: 500 });
  const now = Date.now();
  const out = { webhook: 'ok' };

  /* заявки: досилаємо ті, що не дійшли до Telegram, і кажемо власнику про застряглі. Першими: далі йдуть
     виклики Telegram, які при недоступному Telegram обривають годинник */
  if (env.DB) { try { out.leads = { stuck: (await leadsTick(env, now)).stuck }; } catch (e) { out.leads = 'failed'; console.error('lead: годинник: ' + e.message); } }

  /* ключ із версією: коли змінюється набір allowed_updates, вебхук реєструється наново */
  if (!(await env.REM.get('tg:webhook:v2'))) {
    const origin = new URL(request.url).origin;
    const r = await tg(env, 'setWebhook', {
      url: origin + '/api/tg',
      secret_token: await webhookSecret(env),
      allowed_updates: ['message', 'callback_query'],
      drop_pending_updates: true
    });
    out.webhook = r && r.ok ? 'set' : 'failed';
    if (r && r.ok) await env.REM.put('tg:webhook:v2', origin, { expirationTtl: 7 * 86400 });
  }

  const list = await env.REM.list({ prefix: 'rem:', limit: 1000 });
  for (const k of list.keys) {
    const raw = await env.REM.get(k.name);
    if (!raw) continue;
    let rem;
    try { rem = JSON.parse(raw); } catch (e) { await env.REM.delete(k.name); continue; }
    if (rem.at + STALE_MS < now) { await env.REM.delete(k.name); continue; }
    if (dueAt(rem) > now) continue;

    const left = minutesLeft(rem, now);
    const when = left >= 55 ? 'за годину' : (left > 0 ? 'за ' + left + ' хв' : 'вже зараз');
    if (rem.chat) {
      await send(env, rem.chat, '🔔 Нагадування: дзвінок з Intromax ' + when + ', о <b>' + kyivTime(rem.at) + '</b> за Києвом.\nЯкщо плани змінились, напишіть нам: @Intromax_tech');
    }
    const note = await send(env, env.TG_CHAT_ID, '🔔 Дзвінок ' + when + ': <b>' + escapeHtml(rem.label) + '</b>' +
      '\nКонтакт: ' + escapeHtml(rem.contact || '—') +
      (rem.niche ? '\nНіша: ' + escapeHtml(rem.niche) : '') +
      (rem.topic ? '\nЩо цікавить: ' + escapeHtml(rem.topic) : '') +
      '\nКлієнт нагадування ' + (rem.chat ? 'отримав у Telegram' : 'не вмикав'));
    /* у повідомленні контакт: прибереться разом із заявкою за строком */
    await remember(env.DB, note && note.result && note.result.message_id, rem.created || now);
    await env.REM.delete(k.name);
  }

  /* живий чат: розмови старші за 30 днів прибираємо */
  if (env.DB) { try { await purge(env.DB, now); out.purged = true; } catch (e) { out.purged = false; } }

  /* відгуки: досилаємо картки, що не дійшли до Telegram, і прибираємо старі лічильники */
  if (env.DB) { try { out.reviews = await reviewsTick(env, now); } catch (e) { out.reviews = 'failed'; } }

  /* відгуки: перекладаємо опубліковані без перекладу. Останнім, бо модель відповідає не одразу */
  if (env.DB) {
    try { out.translations = await translationsTick(env); }
    catch (e) { out.translations = 'failed'; console.error('review: переклад у годиннику: ' + e.message); }
  }

  return new Response(JSON.stringify(out), { status: 200, headers: { 'Content-Type': 'application/json' } });
}
