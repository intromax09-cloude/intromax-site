/**
 * GET /api/reviews — опубліковані відгуки з форми сайту (устрій — functions/_lib/reviews.js).
 * Тільки публічні поля; замість контакту — лише нік Instagram чи Telegram. Помилка бази → порожній список:
 * сайт показує відгуки з reviews-data.js і без неї.
 */
import { publicHandle, publicLink } from '../_lib/reviews.js';

function json(reviews, cache) {
  return new Response(JSON.stringify({ reviews }), {
    status: 200,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': cache }
  });
}

export async function onRequestGet({ env }) {
  if (!env.DB) return json([], 'no-store');
  let rows;
  try {
    /* SELECT *: доки нових колонок (link, comment) у базі ще нема, список однаково віддається. Назовні — лише поля нижче */
    const r = await env.DB.prepare("SELECT * FROM review WHERE status='pub' ORDER BY date DESC, id DESC LIMIT 100").all();
    rows = (r && r.results) || [];
  } catch (e) {
    /* таблиці ще немає, доки не прийшов перший відгук: це не помилка */
    if (!/no such table/i.test(e.message)) console.error('reviews: база не відповіла: ' + e.message);
    return json([], 'no-store');
  }
  return json(rows.map((x) => ({
    name: x.name, handle: publicHandle(x.contact), service: x.service, timeline: x.timeline,
    rating: x.rating, date: x.date, text: x.text, link: publicLink(x.link), comment: x.comment || ''
  })), 'public, max-age=30');
}
