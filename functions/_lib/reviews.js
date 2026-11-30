/**
 * Відгуки з форми сайту. POST /api/review зберігає відгук у D1 (привʼязка DB) зі статусом 'new'
 * і надсилає картку в робочий чат із кнопками «Опублікувати» / «Відхилити» (обробляє /api/tg).
 * Опубліковані віддає GET /api/reviews. «Відхилити» й «Сховати» видаляють рядок.
 * Таблиці створюються звідси (CREATE TABLE IF NOT EXISTS), нові колонки дописуються там само (ADDED),
 * ручна міграція не потрібна:
 *   review     — відгуки: status 'new' | 'pub'; dup — відбиток імені, тексту, оцінки, послуги, а також посилання
 *                й коментаря, якщо вони є (повтор не створює дубль); link і comment — необовʼязкові поля форми;
 *                mid — картка в Telegram (NULL, доки не дійшла: тоді її досилає /api/tick);
 *   review_use — добові лічильники від спаму: k = 'ip:<хеш>' | 'all' | 'capped'; живуть 3 доби.
 * Без бази або коли вона не відповідає, відгук однаково йде в Telegram текстом, без кнопок.
 */
import { tg, escapeHtml, sha256 } from './rem.js';

/* ліміти прийнятих відгуків на добу (за Києвом); змінні проєкту Pages RV_LIMIT_IP і RV_LIMIT_DAY перекривають */
const LIMITS = { ip: 5, day: 30 };
const KEEP_USE_MS = 3 * 86400 * 1000;
const SEND_TIMEOUT_MS = 8000;
const RETRY_MS = 700;

/* timeline: поля у формі вже немає; значення зі старої копії сторінки приймаємо, але ніде не показуємо */
/* link — скільки символів приймаємо з форми; href — межа готової адреси (кирилиця в ній кодується в %XX і довшає) */
export const MAX = { name: 60, contact: 60, service: 80, timeline: 40, textMin: 10, text: 600, link: 300, href: 2000, comment: 600 };

const TABLES = [
  "CREATE TABLE IF NOT EXISTS review (id INTEGER PRIMARY KEY AUTOINCREMENT, rid TEXT NOT NULL UNIQUE, dup TEXT NOT NULL UNIQUE, ts INTEGER NOT NULL, date TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'new', rating INTEGER NOT NULL, name TEXT NOT NULL, contact TEXT NOT NULL DEFAULT '', service TEXT NOT NULL DEFAULT '', timeline TEXT NOT NULL DEFAULT '', text TEXT NOT NULL, mid INTEGER, link TEXT NOT NULL DEFAULT '', comment TEXT NOT NULL DEFAULT '')",
  'CREATE TABLE IF NOT EXISTS review_use (day TEXT NOT NULL, k TEXT NOT NULL, n INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (day, k))'
];

/* колонки, додані пізніше: таблиці, створеній раніше, дописуємо їх тут. Старі рядки отримують порожнє значення */
const ADDED = { link: "TEXT NOT NULL DEFAULT ''", comment: "TEXT NOT NULL DEFAULT ''" };

export async function ensure(db) {
  for (const sql of TABLES) await db.prepare(sql).run();
  const info = await db.prepare('PRAGMA table_info(review)').all();
  const have = new Set(((info && info.results) || []).map((c) => c.name));
  for (const [name, type] of Object.entries(ADDED)) {
    if (have.has(name)) continue;
    try { await db.prepare('ALTER TABLE review ADD COLUMN ' + name + ' ' + type).run(); }
    /* два запити одночасно: колонку щойно додав сусідній */
    catch (e) { if (!/duplicate column/i.test(e.message)) throw e; }
  }
}

function kyivDay(ms) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Kyiv', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(ms));
}

/* ---------- перевірка полів ---------- */

/* керівні символи й перемикачі напрямку тексту (ними можна перевернути рядок на сторінці) */
const JUNK_LINE = /[\p{Cc}\p{Zl}\p{Zp}\p{Bidi_Control}]+/gu;
const JUNK_TEXT = /(?:(?!\n)[\p{Cc}\p{Bidi_Control}])+/gu;

function str(v) { return typeof v === 'string' || typeof v === 'number' ? String(v) : ''; }
function line(v) { return str(v).replace(JUNK_LINE, ' ').replace(/\s+/g, ' ').trim(); }
function multiline(v) {
  return str(v).replace(/\r\n?|[\p{Zl}\p{Zp}]/gu, '\n').replace(JUNK_TEXT, ' ').replace(/\n{3,}/g, '\n\n').trim();
}

/* посилання на проєкт: пропускає лише http і https, адресу без схеми доповнює https. Повертає готову адресу або ''.
   Те саме правило на сторінці — safeLink у скрипті «ВІДГУКИ» */
export function publicLink(value) {
  let s = typeof value === 'string' ? value.trim() : '';
  if (!s || s.length > MAX.href || /[\s<>"`\\\p{Cc}\p{Bidi_Control}]/u.test(s)) return '';
  if (!/^[a-z][a-z0-9+.-]*:/i.test(s)) s = 'https://' + s;
  if (!/^https?:\/\//i.test(s)) return '';
  let u;
  try { u = new URL(s); } catch (e) { return ''; }
  if (u.protocol !== 'http:' && u.protocol !== 'https:') return '';
  if (u.username || u.password) return '';
  if (!/^[^.]+(\.[^.]+)+$/.test(u.hostname)) return '';
  return u.href.length <= MAX.href ? u.href : '';
}

/* get(назва поля) → {review} або {error}. Браузеру не віримо: межі ті самі, що у формі, але перевіряються тут */
export function validate(get) {
  const rating = str(get('rating')).trim();
  if (!/^[1-5]$/.test(rating)) return { error: 'rating' };
  const name = line(get('name'));
  if (!name || name.length > MAX.name) return { error: 'name' };
  const text = multiline(get('text'));
  if (text.length < MAX.textMin || text.length > MAX.text) return { error: 'text' };
  /* значення галочки залежить від мови сторінки (так / yes / да), тому важлива лише наявність */
  const consent = line(get('consent')).toLowerCase();
  if (!consent || ['false', '0', 'off', 'no', 'ні', 'нет'].includes(consent)) return { error: 'consent' };
  const contact = line(get('contact'));
  if (contact.length > MAX.contact) return { error: 'contact' };
  const chosen = line(get('service'));
  const other = line(get('service_other'));
  if (chosen.length > MAX.service || other.length > MAX.service) return { error: 'service' };
  const timeline = line(get('timeline'));
  if (timeline.length > MAX.timeline) return { error: 'timeline' };
  const typed = str(get('link')).trim();
  const link = typed.length <= MAX.link ? publicLink(typed) : '';
  if (typed && !link) return { error: 'link' };
  const comment = multiline(get('comment'));
  if (comment.length > MAX.comment) return { error: 'comment' };
  return { review: { rating: Number(rating), name, contact, service: other || chosen, timeline, text, link, comment } };
}

/* вписане без «@» і з таким закінченням — адреса сайту, а не нік (@nails.ua із «@» лишається ніком) */
const DOMAIN = /\.(?:com|net|org|info|biz|ua|ru|by|pl|de|eu|uk|us|io|co|me|app|dev|pro|site|online|shop|store|website|space|top|xyz|club|life|art|studio|salon|beauty|kyiv|lviv)$/i;

/* на сайт виходить тільки нік Instagram чи Telegram: телефон, пошта або сайт, вписані в це поле, лишаються в картці */
export function publicHandle(contact) {
  const s = String(contact || '').trim();
  const link = s.match(/^(?:https?:\/\/)?(?:www\.)?(?:instagram\.com|t\.me|telegram\.me)\/@?([A-Za-z0-9._]{3,32})\/?(?:\?\S*)?$/i);
  const bare = s.match(/^(@?)([A-Za-z0-9._]{3,32})$/);
  if (!link && bare && !bare[1] && (DOMAIN.test(bare[2]) || /^www\./i.test(bare[2]))) return '';
  const nick = link || (bare && [bare[0], bare[2]]);
  return nick && /[A-Za-z]/.test(nick[1]) ? '@' + nick[1] : '';
}

/* ---------- картка ---------- */

export function cardText(rv, note) {
  const handle = publicHandle(rv.contact);
  const lines = [
    '<b>⭐ Новий відгук з сайту</b>', '',
    '<b>Оцінка:</b> ' + escapeHtml(rv.rating) + ' з 5',
    '<b>Ім’я:</b> ' + escapeHtml(rv.name)
  ];
  if (rv.contact) {
    lines.push('<b>Контакт:</b> ' + escapeHtml(rv.contact));
    lines.push(handle ? '<b>З контакту на сайт вийде:</b> ' + escapeHtml(handle) : '<b>З контакту на сайт не вийде нічого</b> <i>(це не нік Instagram чи Telegram)</i>');
  }
  if (rv.service) lines.push('<b>Що робили:</b> ' + escapeHtml(rv.service));
  if (rv.link) lines.push('<b>Посилання на проєкт:</b> ' + escapeHtml(rv.link));
  lines.push('<b>Згода на публікацію:</b> так', '', '<b>Відгук:</b>', escapeHtml(rv.text));
  if (rv.comment) lines.push('', '<b>Коментар:</b>', escapeHtml(rv.comment));
  if (rv.link || rv.comment) lines.push('', '<i>Посилання й коментар після публікації видно в подробицях відгуку.</i>');
  if (note) lines.push('', note);
  return lines.join('\n');
}

export function keyboard(rid, status) {
  if (status === 'pub') return { inline_keyboard: [[{ text: '🙈 Сховати', callback_data: 'rv:hide:' + rid }]] };
  return { inline_keyboard: [[
    { text: '✅ Опублікувати', callback_data: 'rv:pub:' + rid },
    { text: '🗑 Відхилити', callback_data: 'rv:no:' + rid }
  ]] };
}

const NOTE = {
  new: '⏳ <i>Чекає на ваше рішення. На сайті його ще немає.</i>',
  pub: '✅ <b>Опубліковано на сайті.</b>',
  no: '🗑 <b>Відхилено й видалено з бази.</b> <i>Текст лишився тільки в цьому повідомленні.</i>',
  hide: '🙈 <b>Прибрано з сайту й видалено з бази.</b> <i>Текст лишився тільки в цьому повідомленні.</i>',
  nodb: '⚠️ <b>Кнопки недоступні: база відгуків не відповіла.</b> <i>Відгук є тільки в цьому повідомленні, на сайт сам він не потрапить.</i>'
};

/* ---------- Telegram: тайм-аут і один повтор ---------- */

async function sendMessage(env, body) {
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      const res = await fetch('https://api.telegram.org/bot' + env.TG_TOKEN + '/sendMessage', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(Object.assign({ chat_id: env.TG_CHAT_ID, parse_mode: 'HTML', disable_web_page_preview: true }, body)),
        signal: AbortSignal.timeout(SEND_TIMEOUT_MS)
      });
      if (res.ok) {
        const data = await res.json().catch(() => null);
        return { ok: true, mid: (data && data.result && data.result.message_id) || 0 };
      }
      console.error('review: telegram ' + res.status + ', спроба ' + attempt);
      if (res.status < 500 && res.status !== 429) break;
    } catch (e) {
      console.error('review: telegram недоступний (' + (e && e.name) + '), спроба ' + attempt);
    }
    if (attempt === 1) await new Promise((r) => setTimeout(r, RETRY_MS));
  }
  return { ok: false, mid: 0 };
}

async function sendCard(env, db, row) {
  const sent = await sendMessage(env, { text: cardText(row, NOTE.new), reply_markup: keyboard(row.rid, 'new') });
  if (sent.ok) {
    /* картка вже в чаті: збій запису mid не робить відправку невдалою */
    try { await db.prepare('UPDATE review SET mid=? WHERE rid=?').bind(sent.mid, row.rid).run(); }
    catch (e) { console.error('review ' + row.rid + ': не записано mid: ' + e.message); }
  }
  return sent.ok;
}

/* ---------- приймання ---------- */

function limit(env, k) {
  const v = Number(env['RV_LIMIT_' + k.toUpperCase()]);
  return v > 0 ? v : LIMITS[k];
}

async function bump(db, day, k) {
  const r = await db.prepare('INSERT INTO review_use (day, k, n) VALUES (?, ?, 1) ON CONFLICT(day, k) DO UPDATE SET n = n + 1 RETURNING n')
    .bind(day, k).first();
  return r ? r.n : 0;
}

async function purgeUse(db, now) {
  await db.prepare('DELETE FROM review_use WHERE day <= ?').bind(kyivDay(now - KEEP_USE_MS)).run();
}

/* адреса не зберігається: лише хеш, посолений секретом бота, щоб його не можна було підібрати перебором */
async function ipHash(env, request) {
  const ip = request.headers.get('CF-Connecting-IP') || 'local';
  return (await sha256('imx-review:' + env.TG_TOKEN + ':' + ip)).slice(0, 16);
}

function newRid() {
  return [...crypto.getRandomValues(new Uint8Array(6))].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/* зберігає в базі: {row} — треба надіслати картку, {done} — такий уже прийнятий, {limited} — ліміт */
async function store(env, request, rv, now) {
  const db = env.DB;
  await ensure(db);
  /* без посилання й коментаря відбиток той самий, що й до їх появи */
  const extra = rv.link || rv.comment ? [rv.link, rv.comment] : [];
  const dup = (await sha256([rv.name, rv.text, rv.rating, rv.service, ...extra].join('\n'))).slice(0, 32);
  const find = () => db.prepare('SELECT * FROM review WHERE dup=?').bind(dup).first();

  const known = await find();
  if (known) return known.mid === null ? { row: known } : { done: true };

  const day = kyivDay(now);
  await purgeUse(db, now);
  if (await bump(db, day, 'ip:' + await ipHash(env, request)) > limit(env, 'ip')) return { limited: 'ip' };
  if (await bump(db, day, 'all') > limit(env, 'day')) {
    return { limited: 'day', alert: await bump(db, day, 'capped') === 1 };
  }

  await db.prepare('INSERT OR IGNORE INTO review (rid, dup, ts, date, status, rating, name, contact, service, timeline, text, link, comment) VALUES (?, ?, ?, ?, \'new\', ?, ?, ?, ?, ?, ?, ?, ?)')
    .bind(newRid(), dup, now, day, rv.rating, rv.name, rv.contact, rv.service, rv.timeline, rv.text, rv.link, rv.comment).run();
  const row = await find();
  if (!row) throw new Error('рядок не записався');
  return { row };
}

/* повертає HTTP-статус: 200 — відгук у нас, 429 — ліміт, 502 — картка не дійшла (повтор не створить дубль) */
export async function accept(env, request, rv) {
  if (env.DB) {
    let saved = null;
    try { saved = await store(env, request, rv, Date.now()); }
    catch (e) { console.error('review: база не відповіла: ' + e.message); }
    if (saved) {
      if (saved.done) return 200;
      if (saved.limited) {
        if (saved.alert) {
          await sendMessage(env, { text: '⚠️ Форма відгуків уперлася в добовий ліміт (' + limit(env, 'day') + '). До кінця доби нові відгуки не приймаються. Якщо це не спам, підніміть змінну RV_LIMIT_DAY у проєкті Pages.' });
        }
        return 429;
      }
      return await sendCard(env, env.DB, saved.row) ? 200 : 502;
    }
  }
  const sent = await sendMessage(env, { text: cardText(rv, NOTE.nodb) });
  return sent.ok ? 200 : 502;
}

/* годинник (/api/tick): досилає картки, що не дійшли, і прибирає старі лічильники */
export async function reviewsTick(env, now) {
  const db = env.DB;
  const exists = await db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='review'").first();
  if (!exists) return 0;
  await purgeUse(db, now);
  const r = await db.prepare("SELECT * FROM review WHERE status='new' AND mid IS NULL AND ts < ? ORDER BY id LIMIT 5").bind(now - 60000).all();
  let sent = 0;
  for (const row of (r && r.results) || []) if (await sendCard(env, db, row)) sent++;
  return sent;
}

/* ---------- кнопки під карткою (callback_data rv:pub|no|hide:<rid>) ---------- */

async function safeTg(env, method, body) {
  try { return await tg(env, method, body); }
  catch (e) { console.error('review: telegram ' + method + ' не вдався (' + (e && e.name) + ')'); return null; }
}

export async function reviewCallback(env, cq) {
  const answer = (text) => safeTg(env, 'answerCallbackQuery', { callback_query_id: cq.id, text });
  const msg = cq.message;
  if (!env.TG_CHAT_ID || !msg || !msg.chat || String(msg.chat.id) !== String(env.TG_CHAT_ID)) {
    await answer('Ця кнопка працює тільки в робочому чаті');
    return;
  }
  const m = String(cq.data || '').match(/^rv:(pub|no|hide):([a-f0-9]{12})$/);
  if (!m) { await answer('Невідома кнопка'); return; }
  if (!env.DB) { await answer('База відгуків не підключена. Нічого не змінено.'); return; }

  const [, action, rid] = m;
  const db = env.DB, where = { chat_id: env.TG_CHAT_ID, message_id: msg.message_id };
  const find = () => db.prepare('SELECT * FROM review WHERE rid=?').bind(rid).first();
  const show = (row, note, markup) => safeTg(env, 'editMessageText', Object.assign({
    text: cardText(row, note), parse_mode: 'HTML', disable_web_page_preview: true, reply_markup: markup
  }, where));

  let row, changed = false;
  try {
    await ensure(db);
    row = await find();
    if (row) {
      const sql = action === 'pub' ? "UPDATE review SET status='pub' WHERE rid=? AND status='new'"
        : action === 'no' ? "DELETE FROM review WHERE rid=? AND status='new'"
        : 'DELETE FROM review WHERE rid=?';
      const r = await db.prepare(sql).bind(rid).run();
      changed = !!(r && r.meta && r.meta.changes);
      /* нічого не змінилось: дивимось, у якому стані рядок зараз (подвійне натискання, стара картка) */
      if (!changed) row = await find();
    }
  } catch (e) {
    console.error('review ' + rid + ': кнопка ' + action + ', база не відповіла: ' + e.message);
    await answer('База не відповіла. Натисніть ще раз за хвилину.');
    return;
  }

  if (!row) {
    await answer('Цей відгук уже видалено');
    await safeTg(env, 'editMessageReplyMarkup', Object.assign({ reply_markup: { inline_keyboard: [] } }, where));
    return;
  }
  if (action === 'pub') {
    await answer(changed ? 'Опубліковано. На сайті зʼявиться протягом хвилини.' : 'Уже опубліковано');
    await show(row, NOTE.pub, keyboard(rid, 'pub'));
  } else if (changed) {
    await answer(action === 'no' ? 'Відхилено й видалено' : 'Прибрано з сайту. Зникне протягом хвилини.');
    await show(row, NOTE[action], { inline_keyboard: [] });
  } else {
    await answer('Відгук уже опубліковано. Щоб прибрати його, натисніть «Сховати».');
    await show(row, NOTE.pub, keyboard(rid, 'pub'));
  }
}
