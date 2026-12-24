/**
 * Заявки з сайту: спершу в D1 (привʼязка DB), потім у Telegram. Збій Telegram заявку не губить:
 * /api/tick досилає її, а якщо вона не дійшла довше за ALERT_MS, пише про це в робочий чат.
 * Таблиця створюється звідси (CREATE TABLE IF NOT EXISTS), як у відгуків, — ручна міграція не потрібна:
 *   lead — status 'new' (ще не в Telegram) | 'sent'; attempts — спроби надіслати; next_try — раніше не пробувати;
 *          dup — відбиток заявки, щоб повторне натискання не створило другий запис; test — заявка з «ТЕСТ»
 *          (у лічильники за сьогодні, 7 і 30 днів не входить); alerted — про затримку вже повідомили; code — код нагадування про дзвінок.
 * Зберігаємо лише те, що й так іде в Telegram: поля форми, тип, назву й адресу сторінки.
 */
import { escapeHtml, sha256, kyivToUtc } from './rem.js';

export const SEND_TIMEOUT_MS = 8000;
export const DUP_MS = 10 * 60 * 1000;        // така сама заявка за 10 хв — повторна відправка, а не нова
export const ALERT_MS = 15 * 60 * 1000;      // довше не в Telegram — час сказати власнику
export const PER_TICK = 5;
/* пауза після невдалої спроби n (1, 2, …): перші дві — наступний виклик годинника, далі рідше, потім щогодини */
const WAIT_MIN = [5, 5, 10, 20, 40, 60];
/* на час самої відправки заявку не чіпає ніхто інший */
const LEASE_MS = 60 * 1000;

const TG_LIMIT = 4096;
const TZ = 'Europe/Kyiv';

const TABLES = [
  "CREATE TABLE IF NOT EXISTS lead (id INTEGER PRIMARY KEY AUTOINCREMENT, ts INTEGER NOT NULL, dup TEXT NOT NULL, type TEXT NOT NULL DEFAULT '', title TEXT NOT NULL DEFAULT '', fields TEXT NOT NULL, page TEXT NOT NULL DEFAULT '', test INTEGER NOT NULL DEFAULT 0, status TEXT NOT NULL DEFAULT 'new', attempts INTEGER NOT NULL DEFAULT 0, next_try INTEGER NOT NULL DEFAULT 0, sent_ts INTEGER NOT NULL DEFAULT 0, mid INTEGER, err TEXT NOT NULL DEFAULT '', alerted INTEGER NOT NULL DEFAULT 0, code TEXT NOT NULL DEFAULT '')",
  'CREATE INDEX IF NOT EXISTS lead_status ON lead (status, next_try)',
  'CREATE INDEX IF NOT EXISTS lead_ts ON lead (ts)',
  'CREATE INDEX IF NOT EXISTS lead_dup ON lead (dup, ts)',
  /* лічильник заявок з однієї адреси за годину: k = «година:хеш IP» (саму адресу не зберігаємо) */
  'CREATE TABLE IF NOT EXISTS lead_use (k TEXT PRIMARY KEY, n INTEGER NOT NULL DEFAULT 0, ts INTEGER NOT NULL)',
  /* інші повідомлення в чаті з контактом людини (попередження, нагадування): щоб прибрати їх за строком */
  'CREATE TABLE IF NOT EXISTS lead_msg (mid INTEGER PRIMARY KEY, ts INTEGER NOT NULL)'
];

const LIMIT_IP = 10;                          // заявок з однієї IP-адреси на годину; змінна LEAD_LIMIT_IP перекриває
const KEEP_USE_MS = 24 * 3600 * 1000;
export const KEEP_MONTHS = 12;                // строк зберігання заявки, як у політиці конфіденційності
const GIVE_UP_MS = 30 * 24 * 3600 * 1000;     // скільки після строку ще пробуємо переписати повідомлення в чаті

/* та сама мить n календарних місяців тому; якщо такого числа там немає (29 лютого) — північ 1 березня:
   усе за лютий уже старше строку, а березневе ще ні */
export function monthsAgo(ms, n) {
  const d = new Date(ms);
  const day = d.getUTCDate();
  d.setUTCMonth(d.getUTCMonth() - n);
  if (d.getUTCDate() !== day) d.setUTCHours(0, 0, 0, 0);
  return d.getTime();
}

export async function ensure(db) {
  for (const sql of TABLES) await db.prepare(sql).run();
}

/* захист від засипання робочого чату. Немає бази чи вона не відповідає — пропускаємо: загубити заявку гірше */
export async function overLimit(request, env, now) {
  const ip = request.headers.get('CF-Connecting-IP');
  if (!env.DB || !ip) return false;
  try {
    await ensure(env.DB);
    const k = Math.floor(now / 3600000) + ':' + (await sha256('intromax-lead:' + (env.TG_TOKEN || '') + ':' + ip)).slice(0, 32);
    const row = await env.DB.prepare('INSERT INTO lead_use (k, n, ts) VALUES (?, 1, ?) ON CONFLICT(k) DO UPDATE SET n = n + 1 RETURNING n').bind(k, now).first();
    return row.n > (Number(env.LEAD_LIMIT_IP) || LIMIT_IP);
  } catch (e) {
    console.error('lead: ліміт не перевірено: ' + e.message);
    return false;
  }
}

export function clip(s, n) {
  s = String(s == null ? '' : s).trim();
  if (s.length <= n) return s;
  /* не лишаємо половину емодзі наприкінці: Telegram таке відхиляє */
  return s.slice(0, n).replace(/[\uD800-\uDBFF]$/, '') + '…';
}

/* поле «Шлях у чаті» росте з кожним кліком, тож у відбиток не входить: повторна відправка лишається тією самою */
const VOLATILE = /^(Шлях у чаті|Chat path)$/;
/* «ТЕСТ» великими на початку значення поля: наша перевірка, не клієнт */
const TEST = /^(ТЕСТ|TEST)(?![A-Za-zА-Яа-яЁёІіЇїЄєҐґ])/;

export async function fingerprint(lead) {
  return sha256(JSON.stringify([lead.type, lead.title, lead.fields.filter((f) => !VOLATILE.test(f.label)).map((f) => [f.label, f.value])]));
}

export function isTest(fields) {
  return fields.some((f) => TEST.test(f.value));
}

/* Один запит: у базі запити йдуть по черзі, тож два одночасні натискання не зроблять два записи.
   Повертає {row, duplicate} */
export async function save(db, lead, now) {
  await ensure(db);
  const dup = await fingerprint(lead);
  const res = await db.prepare(
    'INSERT INTO lead (ts, dup, type, title, fields, page, test, code) SELECT ?, ?, ?, ?, ?, ?, ?, ? ' +
    'WHERE NOT EXISTS (SELECT 1 FROM lead WHERE dup=? AND ts>?)'
  ).bind(now, dup, lead.type, lead.title, JSON.stringify(lead.fields), lead.page, isTest(lead.fields) ? 1 : 0, lead.code || '', dup, now - DUP_MS).run();
  if (res.meta.changes) {
    const row = await db.prepare('SELECT * FROM lead WHERE id=?').bind(res.meta.last_row_id).first();
    return { row, duplicate: false };
  }
  const row = await db.prepare('SELECT * FROM lead WHERE dup=? ORDER BY id DESC LIMIT 1').bind(dup).first();
  return { row, duplicate: true };
}

/* довжина, яку рахує Telegram: без тегів, а &lt; та інші — один символ */
function visible(html) {
  return html.replace(/<[^>]+>/g, '').replace(/&(?:amp|lt|gt);/g, '.').length;
}

function when(ms) {
  const p = {};
  new Intl.DateTimeFormat('en-GB', { timeZone: TZ, day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
    .formatToParts(new Date(ms)).forEach((x) => { p[x.type] = x.value; });
  return p.day + '.' + p.month + ' о ' + p.hour + ':' + p.minute;
}

/* Текст повідомлення. Telegram приймає не більше 4096 символів, тому довгі поля підрізаємо (повний текст — у базі).
   lead: {id, type, title, fields, page}; late — час приймання, якщо повідомлення йде із запізненням */
export function message(lead, late) {
  const head = ['<b>🟠 Нова заявка з сайту</b>', '<b>' + escapeHtml(clip(lead.title || lead.type || 'Заявка', 80)) + '</b>', ''];
  const foot = ['', '<i>' + escapeHtml(clip(lead.page || '', 120)) + (lead.id ? ' · заявка №' + lead.id : '') + '</i>'];
  if (late) foot.push('<i>Прийнята ' + when(late) + ', доставлена із запізненням.</i>');
  let out = '';
  for (const cut of [900, 500, 250, 120]) {
    const body = lead.fields.map((f) => '<b>' + escapeHtml(clip(f.label, 80)) + ':</b> ' + escapeHtml(clip(f.value, cut)));
    out = head.concat(body, foot).join('\n');
    if (visible(out) <= TG_LIMIT) return out;
  }
  /* 25 найдовших полів не вміщаються і так: ріжемо без тегів, щоб не лишити незакритий */
  const plain = lead.fields.map((f) => clip(f.label, 40) + ': ' + clip(f.value, 100)).join('\n');
  return head.concat([escapeHtml(clip(plain, 3500)) + '\n(повний текст — у базі)'], foot).join('\n');
}

/* sendMessage із тайм-аутом. {ok:true, mid} або {ok:false, err, retryAfter} */
export async function sendTelegram(env, body) {
  if (!env.TG_TOKEN || !env.TG_CHAT_ID) return { ok: false, err: 'не задано TG_TOKEN або TG_CHAT_ID' };
  try {
    const res = await fetch('https://api.telegram.org/bot' + env.TG_TOKEN + '/sendMessage', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(Object.assign({ chat_id: env.TG_CHAT_ID, disable_web_page_preview: true }, body)),
      signal: AbortSignal.timeout(SEND_TIMEOUT_MS)
    });
    let data = null;
    try { data = await res.json(); } catch (e) { /* відповідь без JSON */ }
    if (res.ok && !(data && data.ok === false)) return { ok: true, mid: (data && data.result && data.result.message_id) || null };
    return { ok: false, err: 'HTTP ' + res.status + (data && data.description ? ' ' + data.description : ''), retryAfter: (data && data.parameters && data.parameters.retry_after) || 0 };
  } catch (e) {
    return { ok: false, err: String((e && e.name) || 'помилка') + ': ' + String((e && e.message) || '').replace(/bot\d+:[\w-]+/g, 'bot…') };
  }
}

/* Надіслати збережену заявку. Спершу займаємо її, щоб /api/tick і сам запит не надіслали двічі.
   Повертає 'sent' | 'failed' | 'busy' */
export async function deliver(env, db, row, now) {
  const claim = await db.prepare("UPDATE lead SET attempts=attempts+1, next_try=? WHERE id=? AND status='new' AND next_try<=?")
    .bind(now + LEASE_MS, row.id, now).run();
  if (!claim.meta.changes) return 'busy';
  const attempts = row.attempts + 1;
  const late = now - row.ts > 2 * 60 * 1000 ? row.ts : 0;
  let fields = [];
  try { fields = JSON.parse(row.fields); } catch (e) { /* зіпсований рядок: надішлемо хоч заголовок */ }
  const r = await sendTelegram(env, { text: message({ id: row.id, type: row.type, title: row.title, page: row.page, fields }, late), parse_mode: 'HTML' });
  if (r.ok) {
    await db.prepare("UPDATE lead SET status='sent', sent_ts=?, mid=?, err='' WHERE id=?").bind(Date.now(), r.mid, row.id).run();
    return 'sent';
  }
  const wait = Math.max(WAIT_MIN[Math.min(attempts, WAIT_MIN.length) - 1] * 60000, (r.retryAfter || 0) * 1000);
  /* на кілька секунд раніше, щоб черговий виклик годинника не проскочив повз */
  await db.prepare('UPDATE lead SET next_try=?, err=? WHERE id=?').bind(now + wait - 5000, clip(r.err, 200), row.id).run();
  return 'failed';
}

/* запамʼятати повідомлення з контактом; ts — час заявки, від нього рахується строк */
export async function remember(db, mid, ts) {
  if (!db || !mid) return;
  try {
    await ensure(db);
    await db.prepare('INSERT OR IGNORE INTO lead_msg (mid, ts) VALUES (?, ?)').bind(mid, ts).run();
  } catch (e) { console.error('lead: повідомлення ' + mid + ' не записано: ' + e.message); }
}

/* Видалити своє повідомлення бот може лише 48 годин, а переписати — будь-коли, тож замінюємо текст.
   true — прибирати більше нема чого (переписано або повідомлення вже немає); false — спробуємо пізніше */
const GONE = /message to edit not found|message can't be edited|message is not modified|MESSAGE_ID_INVALID/i;

async function redact(env, mid, text) {
  if (!env.TG_TOKEN || !env.TG_CHAT_ID) return false;
  try {
    const res = await fetch('https://api.telegram.org/bot' + env.TG_TOKEN + '/editMessageText', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: env.TG_CHAT_ID, message_id: mid, text }),
      signal: AbortSignal.timeout(SEND_TIMEOUT_MS)
    });
    if (res.ok) return true;
    let data = null;
    try { data = await res.json(); } catch (e) { /* відповідь без JSON */ }
    const why = (data && data.description) || 'HTTP ' + res.status;
    if (GONE.test(why)) return true;
    console.error('lead: повідомлення ' + mid + ' не переписано: ' + why);
    return false;
  } catch (e) {
    return false;
  }
}

/* строк зберігання: спершу чат, потім база. Повертає, скільки заявок прибрано */
async function forget(env, db, now) {
  const cut = monthsAgo(now, KEEP_MONTHS);
  const term = 'минув строк зберігання, ' + KEEP_MONTHS + ' місяців.';
  /* не вдається переписати й через місяць після строку — з бази прибираємо все одно */
  const done = async (mid, ts, text) => !mid || (await redact(env, mid, text)) || ts < cut - GIVE_UP_MS;

  const msgs = await db.prepare('SELECT mid, ts FROM lead_msg WHERE ts<? ORDER BY ts LIMIT ?').bind(cut, PER_TICK).all();
  for (const m of msgs.results) {
    if (!(await done(m.mid, m.ts, 'Повідомлення за заявкою видалене: ' + term))) break;
    await db.prepare('DELETE FROM lead_msg WHERE mid=?').bind(m.mid).run();
  }

  const old = await db.prepare('SELECT id, ts, mid FROM lead WHERE ts<? ORDER BY id LIMIT ?').bind(cut, PER_TICK).all();
  let n = 0;
  for (const row of old.results) {
    /* Telegram не відповідає — не чекаємо на нього ще кілька разів */
    if (!(await done(row.mid, row.ts, 'Заявка №' + row.id + ' видалена: ' + term))) break;
    await db.prepare('DELETE FROM lead WHERE id=?').bind(row.id).run();
    n++;
  }
  return n;
}

/* годинник: прибирає заявки, старші за KEEP_MONTHS місяців, досилає недоставлені
   й один раз повідомляє, якщо заявка застрягла */
export async function leadsTick(env, now) {
  const db = env.DB;
  await ensure(db);
  await db.prepare('DELETE FROM lead_use WHERE ts<?').bind(now - KEEP_USE_MS).run();
  /* збій прибирання не має зупиняти досилку */
  try {
    const gone = await forget(env, db, now);
    if (gone) console.log('lead: прибрано заявок, старших за ' + KEEP_MONTHS + ' місяців: ' + gone);
  } catch (e) { console.error('lead: старі заявки не прибрано: ' + e.message); }
  const out = { sent: 0, failed: 0, pending: 0, alerted: 0 };
  const due = await db.prepare("SELECT * FROM lead WHERE status='new' AND next_try<=? ORDER BY id LIMIT ?").bind(now, PER_TICK).all();
  for (const row of due.results) {
    const r = await deliver(env, db, row, now);
    if (r === 'sent') out.sent++;
    else if (r === 'failed') out.failed++;
  }
  const count = await db.prepare("SELECT COUNT(*) AS n FROM lead WHERE status='new'").first();
  out.pending = count.n;
  /* для відкритої відповіді /api/tick: чисел там немає, лише чи є зависші */
  out.stuck = !!(await db.prepare("SELECT 1 AS x FROM lead WHERE status='new' AND ts<=? LIMIT 1").bind(now - ALERT_MS).first());
  const stuck = await db.prepare("SELECT * FROM lead WHERE status='new' AND alerted=0 AND ts<=? ORDER BY id LIMIT 10").bind(now - ALERT_MS).all();
  if (stuck.results.length) {
    const lines = ['⚠️ Заявка з сайту не дійшла в Telegram і чекає в базі' + (out.pending > 1 ? ' (усього таких: ' + out.pending + ')' : '') + ':'];
    for (const row of stuck.results) {
      let contact = '';
      try {
        const f = JSON.parse(row.fields).find((x) => /контакт|куди відповісти|contact|where to reply|reply/i.test(x.label));
        if (f) contact = clip(f.value, 100);
      } catch (e) { /* без контакту */ }
      lines.push('№' + row.id + ' від ' + when(row.ts) + (contact ? ' · ' + contact : '') + ' · причина: ' + clip(row.err || 'невідома', 120));
    }
    lines.push('Досилаємо самі щогодини. Список: /leads');
    /* спершу позначаємо: два одночасні виклики годинника не надішлють два попередження */
    const mine = [];
    for (const row of stuck.results) {
      const c = await db.prepare('UPDATE lead SET alerted=1 WHERE id=? AND alerted=0').bind(row.id).run();
      if (c.meta.changes) mine.push(row.id);
    }
    if (!mine.length) return out;
    /* без parse_mode: саме тут повідомлення не повинно впасти через розмітку */
    const r = await sendTelegram(env, { text: lines.join('\n') });
    if (r.ok) { out.alerted = mine.length; await remember(db, r.mid, stuck.results[0].ts); }
    else for (const id of mine) await db.prepare('UPDATE lead SET alerted=0 WHERE id=?').bind(id).run();
  }
  return out;
}

/* північ за Києвом того ж дня, що й ms (і в дні переведення годинника) */
function kyivMidnight(ms) {
  const p = {};
  new Intl.DateTimeFormat('en-US', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date(ms)).forEach((x) => { p[x.type] = x.value; });
  return kyivToUtc(p.year + '-' + p.month + '-' + p.day, '00:00');
}

/* відповідає на /leads; true — команда наша. Викликає /api/tg лише для робочого чату */
export async function leadsCommand(env, db, text) {
  if (!/^\/leads(@\w+)?$/i.test(text)) return false;
  let out;
  try { out = await leadsReport(db, Date.now()); }
  catch (e) { console.error('lead: /leads: ' + e.message); out = 'Не вдалося прочитати заявки з бази.'; }
  await sendTelegram(env, { text: out, parse_mode: 'HTML' });
  return true;
}

/* команда /leads у робочому чаті: скільки заявок за сьогодні, 7 і 30 днів (тестові не рахуються)
   і скільки всього в базі, з них тестових */
export async function leadsReport(db, now) {
  await ensure(db);
  const count = async (since) => (await db.prepare("SELECT COUNT(*) AS n, COALESCE(SUM(status='new'), 0) AS p FROM lead WHERE test=0 AND ts>=?").bind(since).first());
  const today = await count(kyivMidnight(now));
  const week = await count(now - 7 * 86400000);
  const month = await count(now - 30 * 86400000);
  const all = await db.prepare('SELECT COUNT(*) AS n, COALESCE(SUM(test), 0) AS t, MIN(ts) AS first FROM lead').first();
  const last = await db.prepare('SELECT id, ts, title, type, status, test FROM lead ORDER BY id DESC LIMIT 7').all();
  const line = (name, r) => name + ': <b>' + r.n + '</b>' + (r.p ? ' (ще не доставлено: ' + r.p + ')' : '');
  const out = ['📊 <b>Заявки з сайту</b>', line('Сьогодні', today), line('За 7 днів', week), line('За 30 днів', month),
    'Усього в базі: ' + all.n + ' (з них тестових: ' + all.t + ')' + (all.first ? ', з ' + when(all.first) : '')];
  if (last.results.length) {
    out.push('', 'Останні:');
    for (const r of last.results) {
      out.push((r.status === 'sent' ? '✅' : '⏳') + ' №' + r.id + ' · ' + when(r.ts) + ' · ' + escapeHtml(clip(r.title || r.type, 50)) + (r.test ? ' · тест' : ''));
    }
  }
  return out.join('\n');
}
