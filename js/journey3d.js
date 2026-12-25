/* ===========================================================================
   3D-ІНТРО «Дзвінок на стійці» (23.12.2026): клієнт пише вночі (S1), бот відповідає з ціною (S2), вранці заявка вже у власника (S3).
   Шари: фон (ніч, світанок, ранок) — CSS у .j-bg; дзвінок — WebGL на ПК, два прозорі постери на телефоні;
   повідомлення й листок «Нова заявка» — справжні об'ємні плашки на CSS 3D (.j-b): текст завжди чіткий, похитування йде на відеокарті
   і не навантажує процесор, переклад береться з розмітки.
   Режими (клас на <html>, ставить скрипт у <head>): j-on — подорож з WebGL, j-on j-ph j-lite — телефон: та сама подорож без three.js,
   j-rm і j-svg — один нерухомий кадр-постер, j-m — ні полотна, ні подорожі.
   Зйомка постерів: ?cap=1, window.__imx.capture('n'|'d', пікселів на одиницю). Налагодження: ?dbg=1 -> window.__imx.
   =========================================================================== */

/* ---------- КОЛЬОРИ СЦЕНИ (палітра «Система»: графіт, срібло, один синій; міняти тільки тут; у CSS .j-* ті самі значення — запасні) ---------- */
const COL = {
  nightWall: '#0c0d10', nightWallLow: '#131418', nightFloor: '#1f2126', nightFloorDeep: '#131418', window: '190,200,220', // низ стійки = фон #hub
  duskWall: '#1d2535', duskWallLow: '#5a6a87', // синя година між ніччю й ранком: око встигає звикнути
  dayWall: '#d3dae6', dayWallLow: '#c3ccda', dayFloor: '#cbd3df', dayFloorDeep: '#b4bdcc', // ранок навмисно не білий
  text: '#f5f5f7', text2: '#a6a9b3', ink: '#131418', ink2: '#33363e',
  blue: '#2563f5', ring: '#4c86ff',
  dome: 0xdfe3ea, domeDay: 0xf1f3f7, base: 0x2b2e36, baseDay: 0x474b55, chrome: 0xe8ebf2, chromeDay: 0xf4f6fa,
  button: 0x2563f5
};

const Q = new URLSearchParams(location.search);
const CL = document.documentElement.classList;
const MOBILE = matchMedia('(max-width:900px)').matches;
const PH = CL.contains('j-ph'), LITE = CL.contains('j-lite'); // телефон у портреті: дзвінок постером, без three.js
const CAP = Q.get('cap') === '1'; // зйомка постерів
const COMPACT = PH && (innerWidth < 380 || innerHeight < 700); // вузький або низький телефон: листок без другорядного рядка, кегль більший
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches || Q.get('rm') === '1';
const HOVER = matchMedia('(hover:hover)').matches && !MOBILE && !RM;
const DPR = CAP ? 1 : Math.min(devicePixelRatio || 1, 1.5);
const dbg = { MOBILE, PH, LITE, RM, level: 0, frames: 0, mode: 'none', poster: 'none' };
if (CAP || Q.get('dbg') === '1') window.__imx = dbg;
const V3D = '202612241300', DIR3D = '/img/intro/'; // постери дзвінка: n — ніч, d — ранок

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const lerp = (a, b, t) => a + (b - a) * t;
const sm3 = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
const trap = (j, a, b, c, d) => j <= a ? 0 : j < b ? sm3(a, b, j) : j <= c ? 1 : j < d ? 1 - sm3(c, d, j) : 0;

/* ---------- стадії: прокрутка j (екранів, 0…4) -> t (0…3: S0…S3) ---------- */
const SCREENS = 4;
const TK = [[0, 0], [.1, 0], [.86, 1], [1.14, 1], [1.88, 2], [SCREENS, 2]];
/* S2 -> S3 (ранок) — не від прокрутки, а анімація за часом після порога: де б не зупинились, видно або ніч, або ранок.
   Світає повільно й через синю годину, без стрибка з чорного в біле */
const DAWN_ON = 2.28, DAWN_OFF = 2.2, DAWN_OUT = 1.5, DAWN_MS = 2500;
const tOf = j => { if (j <= 0) return 0; for (let i = 1; i < TK.length; i++) if (j <= TK[i][0]) { const a = TK[i - 1], b = TK[i]; return a[1] + (b[1] - a[1]) * (j - a[0]) / (b[0] - a[0]); } return 3; };
const duskOf = t => sm3(2, 2.5, t), dayOf = t => sm3(2.34, 2.92, t);

/* ---------- кадрування: межі предметів кожної стадії (одиниці сцени від центра стійки: ліво, право, верх, низ) ---------- */
/* листок «Нова заявка»: ширина, центр */
const CARD = !PH ? { w: 1.95, x: 1.52, y: 1.42 } : { w: COMPACT ? 2.62 : 2.4, x: .8, y: COMPACT ? 2.8 : 2.95 };
/* повідомлення: w — ширина, k — стадія, на якій плашка стоїть у натуральну величину */
const MSG = { q1: { w: PH ? 3 : 2.8, k: 1 }, q2: { w: PH ? 3.2 : 2.62, k: 2 }, card: { w: CARD.w, k: 3 } };
const B = {
  ph: [[-1.72, 1.72, 2.05, -.9], [-1.72, 1.72, 3.4, -.9], [-1.72, 1.72, 4.85, -.9], COMPACT ? [-2.52, 2.4, 4.36, -.9] : [-2.52, 2.05, 4.66, -.9]],
  pc: [[-1.72, 1.72, 2.05, -.9], [-2.1, 1.72, 3.4, -.9], [-1.75, 1.75, 4.5, -.9], [-2.66, 2.56, 3, -.9]]
}[PH ? 'ph' : 'pc'];
const EL = [.17, .2, .14, .15]; // висота камери
const BELL = [-1.72, 1.72, 2.05, -.9]; // прямокутник постера навколо дзвінка: постер стає точно на місце живої сцени
const bellX = t => (PH ? -.85 : -1) * sm3(2.12, 2.72, t);

const $ = id => document.getElementById(id);
const stage = $('j-stage');
const JM = ['j-on', 'j-rm', 'j-svg', 'j-m'].find(c => CL.contains(c)) || 'j-m';

/* кольори — змінні для CSS фону й шапки */
[['night', COL.nightWall], ['night-low', COL.nightWallLow], ['floor', COL.nightFloor], ['deep', COL.nightFloorDeep], ['win', COL.window], ['dusk', COL.duskWall], ['dusk-low', COL.duskWallLow], ['day', COL.dayWall], ['day-low', COL.dayWallLow], ['day-floor', COL.dayFloor], ['day-deep', COL.dayFloorDeep], ['text', COL.text], ['text2', COL.text2], ['ink', COL.ink], ['ink2', COL.ink2], ['blue', COL.blue], ['ring', COL.ring]]
  .forEach(c => document.documentElement.style.setProperty('--j-' + c[0], c[1]));

/* ---------- розміри: куди на екрані поставити предмети, щоб вони не лягали під текст ---------- */
const probe = document.createElement('div'); probe.style.cssText = 'position:fixed;left:0;top:0;width:0;height:100svh;visibility:hidden;pointer-events:none';
document.body.appendChild(probe);
const LAY = { W: 0, H: 0, vis: 0, box: [] };
const offs = el => { let x = 0, y = 0, e = el; while (e && e !== stage) { x += e.offsetLeft; y += e.offsetTop; e = e.offsetParent; } return { x, y, w: el.offsetWidth, h: el.offsetHeight }; };
let visW = 0, visMin = 0;
function measure() {
  if (!stage) return;
  LAY.W = stage.clientWidth || innerWidth; LAY.H = stage.offsetHeight || innerHeight; LAY.vis = Math.min(probe.offsetHeight || innerHeight, LAY.H);
  if (JM !== 'j-on') LAY.vis = LAY.H;
  else if (PH) { /* панелі вбудованого браузера ховаються й вертаються: дзвінок стоїть за найменшою видимою висотою і не стрибає */
    if (LAY.W !== visW) { visW = LAY.W; visMin = LAY.vis; } else if (!/^(INPUT|TEXTAREA)$/.test((document.activeElement || {}).tagName)) visMin = Math.min(visMin, LAY.vis);
    LAY.vis = visMin;
  }
  const sk = $('j-skip'); LAY.skip = sk && sk.offsetParent ? offs(sk) : null;
  const hd = document.querySelector('header'); LAY.head = hd ? hd.offsetHeight : 73;
  const els = [[document.querySelector('#top .hero-text')], [document.querySelector('#j-t1 > div')], [document.querySelector('#j-t2 > div')], [$('j-card-in')]];
  LAY.box = els.map((e, k) => {
    const o = e[0] && e[0].offsetParent !== null ? offs(e[0]) : null;
    if (PH) {
      const top = (o ? o.y + o.h : LAY.vis * .34) + 8, bot = LAY.vis - (LAY.vis < 700 ? 46 : 66);
      return { x0: 8, x1: LAY.W - 8, y0: Math.min(top, bot - 120), y1: bot, cap: LAY.W * .3 };
    }
    let right = o ? o.x + o.w : LAY.W * .44;
    if (o && e[0]) right = o.x + Math.max(...[].map.call(e[0].querySelectorAll('h1,p,.hero-actions a'), n => { const r = document.createRange(); r.selectNodeContents(n); return r.getBoundingClientRect().width; }), 200);
    const x0 = Math.min(right + 32, LAY.W * .56);
    return { x0, x1: LAY.W - 24, y0: LAY.head + (k ? 30 : 11), y1: LAY.H - 40, cap: LAY.H * (k ? .19 : .185) };
  });
}
/* кадр стадії k: s — пікселів на одиницю, ox/oy — де на екрані центр стійки */
function frameOf(k) {
  const b = LAY.box[k], m = B[k], w = m[1] - m[0], h = m[2] - m[3];
  const s = Math.min((b.x1 - b.x0) / w, (b.y1 - b.y0) / h, b.cap);
  const ox = (b.x0 + b.x1) / 2 - (m[0] + m[1]) / 2 * s;
  const oy = PH ? b.y1 + m[3] * s : (b.y0 + b.y1) / 2 + (m[2] + m[3]) / 2 * s;
  return { s, ox, oy };
}
function frameAt(t) {
  const k = clamp(Math.floor(t), 0, 2), f = sm3(k === 2 ? .08 : 0, k === 2 ? .68 : 1, t - k), a = frameOf(k), b = frameOf(k + 1); // кадр S3 стає на місце раніше, ніж з'являються листок і кнопка
  return { s: lerp(a.s, b.s, f), ox: lerp(a.ox, b.ox, f), oy: lerp(a.oy, b.oy, f) };
}

/* ---------- HTML поверх сцени: стійка, світанок, кнопка-дзвінок, підказка, «Приклад», об'ємні плашки ---------- */
const UI = { btn: $('j-bell'), tip: $('j-tip'), ex: $('j-ex'), dusk: $('j-dusk'), day: $('j-day'), ring: $('j-ring'), cache: '', q1: $('j-b1'), q2: $('j-b2'), card: $('j-b3'), rod: $('j-rod'), waves: $('j-waves') };
/* товщина плашки: стос однакових заокруглених шарів углиб; при повороті видно торець */
['q1', 'q2', 'card'].forEach(k => { const b = UI[k] && UI[k].firstElementChild; if (!b) return; const n = PH ? 7 : 11, f = b.firstElementChild; for (let i = n; i > 0; i--) { const s = document.createElement('i'); s.className = 'j-e'; s.style.setProperty('--i', (i / n).toFixed(3)); b.insertBefore(s, f); } });
/* розмір плашки — за її стадією (один раз на розмір вікна), далі лише transform: текст не переверстується під час прокрутки */
function sizeMsgs() { for (const k in MSG) if (UI[k]) { MSG[k].s = frameOf(MSG[k].k).s; UI[k].style.width = (MSG[k].w * MSG[k].s).toFixed(1) + 'px'; } }
function msg(k, x, y, z, o, f) {
  const e = UI[k]; if (!e) return; const s = e.style, m = MSG[k], on = o > .004;
  if (e._on !== on) { e._on = on; s.visibility = on ? 'visible' : 'hidden'; e.classList.toggle('on', on); }
  if (!on) return;
  s.opacity = o.toFixed(3);
  s.transform = 'translate3d(' + (f.ox + x * f.s).toFixed(1) + 'px,' + (f.oy - y * f.s).toFixed(1) + 'px,0) translate(-50%,-50%) scale(' + (z * f.s / (m.s || f.s)).toFixed(4) + ')';
}
function messages(t, f) {
  /* клієнт: вилітає від дзвінка, на S2 піднімається; відповідь бота — під ним */
  const in1 = sm3(.34, .92, t), up = sm3(1.14, 1.76, t), out = 1 - sm3(2, 2.26, t), e1 = 1 - Math.pow(1 - in1, 3); // повідомлення зникають ще вночі
  msg('q1', lerp(lerp(.3, PH ? -.05 : -.15, e1), PH ? -.1 : -.4, up), lerp(lerp(2.25, 2.75, e1), PH ? 4.14 : 4, up), lerp(lerp(.3, 1, e1), PH ? 1 : .77, up), sm3(.34, .62, t) * out, f);
  const in2 = sm3(1.42, 1.94, t), e2 = 1 - Math.pow(1 - in2, 3);
  msg('q2', PH ? 0 : lerp(.1, .2, e2), PH ? lerp(2.3, 2.76, e2) : lerp(2.3, 2.65, e2), lerp(.4, 1, e2), sm3(1.42, 1.7, t) * out, f);
  /* ранковий листок «Нова заявка» */
  const c = sm3(2.58, 2.96, t), ec = 1 - (1 - c) * (1 - c);
  msg('card', CARD.x + (1 - ec) * .4, CARD.y - (1 - ec) * .2, 1, c, f);
  if (UI.rod && PH) { const s = UI.rod.style; s.visibility = c > .004 ? 'visible' : 'hidden'; s.opacity = c.toFixed(3); s.height = (CARD.y * f.s).toFixed(0) + 'px'; s.transform = 'translate3d(' + (f.ox + (CARD.x + .15 + (1 - ec) * .4) * f.s).toFixed(1) + 'px,' + (f.oy - CARD.y * f.s).toFixed(1) + 'px,0)'; }
}
/* ---------- хвилі від дзвінка: пливуть самі за часом, прокрутка керує лише видимістю ----------
   з'являються до S1, на S2 тихіші (не сперечаються з повідомленнями), гаснуть ДО світанку; уранці їх нема, назад — лише коли знову ніч */
const WAVE = { n: 5, ms: 5200, r0: 1.6, r1: 5.6, o: .8 };
const waveVis = t => sm3(.3, .8, t) * lerp(1, .5, sm3(1.15, 1.75, t)) * (1 - sm3(1.98, 2.24, J.js)) * (1 - sm3(2, 2.12, t));
/* телефон і ПК до запуску WebGL: рух — CSS-анімація на відеокарті, звідси лише загальна видимість */
function domWaves(o) {
  const e = UI.waves; if (!e) return; const v = o > .01 ? o.toFixed(3) : '0'; if (e._v === v) return; e._v = v;
  e.style.opacity = v; e.style.visibility = v === '0' ? 'hidden' : 'visible'; e.classList.toggle('on', v !== '0');
}
/* «Приклад» — біля повідомлень і листка: [x, y, вирівнювання праворуч] в одиницях сцени */
const EX = PH ? [[1.3, 1.86], [1.6, 1.74], [CARD.x + CARD.w / 2, .98]] : [[1.2, 1.99], [1.5, 1.74], [2.42, 2.98]];
function place(t, f) {
  const bx = bellX(t), day = dayOf(t), key = [t.toFixed(3), f.s.toFixed(1), f.ox.toFixed(0), f.oy.toFixed(0), LAY.W].join();
  if (key === UI.cache) return; UI.cache = key;
  stage.style.setProperty('--j-fy', (f.oy - 1.02 * f.s).toFixed(1) + 'px');
  if (UI.dusk) UI.dusk.style.opacity = duskOf(t).toFixed(3);
  if (UI.day) UI.day.style.opacity = day.toFixed(3);
  messages(t, f);
  if (UI.waves) UI.waves.style.transform = 'translate(' + (f.ox + bx * f.s).toFixed(1) + 'px,' + f.oy.toFixed(1) + 'px) scale(' + (f.s / 100).toFixed(4) + ')';
  if (UI.btn) { const w = Math.max(44, 3.16 * f.s), h = Math.max(44, 1.95 * f.s), s = UI.btn.style; s.width = w.toFixed(0) + 'px'; s.height = h.toFixed(0) + 'px'; s.transform = 'translate(' + (f.ox + bx * f.s - w / 2).toFixed(1) + 'px,' + (f.oy - h + .12 * f.s).toFixed(1) + 'px)'; }
  if (UI.ring) { const s = UI.ring.style; s.width = (3.6 * f.s).toFixed(0) + 'px'; s.height = (1.1 * f.s).toFixed(0) + 'px'; s.left = (f.ox + bx * f.s - 1.8 * f.s).toFixed(1) + 'px'; s.top = (f.oy - .5 * f.s).toFixed(1) + 'px'; }
  if (UI.tip) {
    const o = 1 - sm3(0, .12, t); UI.tip.style.opacity = o.toFixed(3); UI.tip.style.visibility = o < .01 ? 'hidden' : 'visible';
    const tw = UI.tip.offsetWidth || 130, sk = LAY.skip;
    let x = f.ox + bx * f.s, y = Math.min(f.oy + (PH ? .36 : .42) * f.s, LAY.vis - (PH ? 40 : 34));
    if (PH && sk && y + 20 > sk.y - 8) x = Math.max(8 + tw / 2, Math.min(x, sk.x - 8 - tw / 2)); // телефон: лише вбік, бо вище — кнопки першого екрана
    else if (sk && x + tw / 2 > sk.x - 8 && y + 20 > sk.y - 8) { x = Math.max(8 + tw / 2, x - .34 * f.s - 8 - tw / 2); y = f.oy - 1.86 * f.s - 10; } // низький екран: підказка ліворуч від кнопки дзвінка, а не під «Пропустити»
    UI.tip.style.transform = 'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px) translateX(-50%)';
  }
  if (UI.ex) {
    const n = t < 1.5 ? 0 : t < 2.4 ? 1 : 2, o = n === 0 ? trap(t, .7, .95, 1.15, 1.4) : n === 1 ? trap(t, 1.6, 1.9, 2.02, 2.2) : sm3(2.78, 2.96, t);
    const p = EX[n], el = UI.ex.style; el.opacity = o.toFixed(3); el.visibility = o < .01 ? 'hidden' : 'visible';
    const w = UI.ex.offsetWidth || 70;
    el.transform = 'translate(' + clamp(f.ox + p[0] * f.s - w, 8, LAY.W - w - 8).toFixed(1) + 'px,' + (f.oy - p[1] * f.s - 9).toFixed(1) + 'px)';
    UI.ex.classList.toggle('day', day > .5);
  }
}

/* ---------- тексти стадій і тема шапки ---------- */
const JT = JM === 'j-on' ? { hero: $('top'), t1: $('j-t1'), t2: $('j-t2'), card: $('j-card'), hint: $('j-hint'), skip: $('j-skip'), cache: new Map() } : null;
function jSet(el, o, y, keepVis) {
  const k = ((o * 500) | 0) + ':' + (y | 0); if (JT.cache.get(el) === k) return; JT.cache.set(el, k);
  el.style.opacity = o < .002 ? 0 : o.toFixed(3); if (!keepVis) el.style.visibility = o < .01 ? 'hidden' : 'visible';
  el.style.transform = y ? 'translateY(' + y.toFixed(1) + 'px)' : '';
}
function jText(j, t, under) {
  const o0 = 1 - sm3(.12, .38, j), o1 = trap(j, .56, .8, 1.16, 1.36), o2 = sm3(1.56, 1.8, j) * (1 - sm3(2.02, 2.24, t)), o3 = sm3(2.56, 2.88, t) * (1 - sm3(3.62, 3.9, j));
  jSet(JT.hero, o0, -24 * (1 - o0)); jSet(JT.t1, o1, j < 1 ? 24 * (1 - o1) : -24 * (1 - o1)); jSet(JT.t2, o2, j < 2 ? 24 * (1 - o2) : -24 * (1 - o2));
  jSet(JT.card, o3, j < 3.2 ? 0 : -24 * (1 - o3), true); JT.card.classList.toggle('live', o3 > .5); // без в'їзду знизу: кнопка не наїжджає на листок
  jSet(JT.hint, o0, 0);
  if (JT.skip) { const os = 1 - sm3(3.3, 3.62, j); jSet(JT.skip, os, 0); JT.skip.tabIndex = os < .5 ? -1 : 0; }
  CL.toggle('j-day', dayOf(t) > .4 && !under); // ранок: шапка й «Пропустити» темним по світлому, перехід кольору — у CSS
  CL.toggle('j-under', under); // аркуш під шапкою: за його заокругленими кутами темно, а не ранок
}

let R = null; // відмальовка (після завантаження three.js або постерів)
/* ---------- постери: прозорі WebP дзвінка вночі й уранці ---------- */
const POST = { el: $('j-post'), imgs: [] };
function posters(both, onScroll) {
  if (!POST.el || POST.imgs.length) return;
  const src = k => DIR3D + 'bell-' + 'nd'[k] + '.webp?v=' + V3D;
  for (let k = 0; k < (both ? 2 : 1); k++) {
    const im = new Image(); im.alt = ''; im.decoding = 'async';
    im.onload = () => { im.classList.add('ok'); dirtyLay = true; if (!k) dbg.poster = 'shown'; };
    POST.el.appendChild(im); POST.imgs.push(im);
  }
  if (both) {
    const rest = () => { const d = POST.imgs[1]; if (d && !d.src) d.src = src(1); };
    if (scrollY > 4) setTimeout(rest, 0); else addEventListener('scroll', rest, { once: true, passive: true }); // ранковий дзвінок — коли почали гортати
    if (!onScroll) POST.imgs[0].addEventListener('load', () => (window.requestIdleCallback ? requestIdleCallback(rest, { timeout: 2500 }) : setTimeout(rest, 600)), { once: true });
  }
  POST.imgs[0].src = src(0);
}
function paintPosters(t, press) {
  const f = frameAt(t), day = dayOf(t), has = POST.imgs[1] && POST.imgs[1].classList.contains('ok');
  const x = (f.ox + (bellX(t) + BELL[0]) * f.s).toFixed(1), y = (f.oy - BELL[2] * f.s + press).toFixed(1), w = ((BELL[1] - BELL[0]) * f.s).toFixed(1);
  POST.imgs.forEach((im, k) => { const s = im.style; s.width = w + 'px'; s.transform = 'translate3d(' + x + 'px,' + y + 'px,0)'; s.opacity = k ? day.toFixed(3) : has && day > .996 ? 0 : 1; });
  return f;
}
function posterRender() {
  let last = -1, lastP = 0;
  return {
    frame(now, dt, t, covered) {
      const press = pressAt(now);
      domWaves(covered ? 0 : waveVis(t));
      if (covered || (Math.abs(t - last) < 1e-4 && !press && !lastP && !dirtyLay)) return;
      last = t; lastP = press; dirtyLay = false;
      place(t, paintPosters(t, press * 7)); dbg.frames++;
    }
  };
}
function liteBoot() {
  posters(true); dbg.mode = 'lite';
  R = posterRender();
}
/* один нерухомий кадр (reduced motion на ПК, без WebGL, saveData) */
function stillBoot(mode) {
  dbg.mode = mode;
  if (navigator.connection && navigator.connection.saveData) return;
  posters(false);
  const paint = () => { if (!POST.imgs[0]) return; measure(); sizeMsgs(); const f = paintPosters(0, 0); if (mode !== 'svg' || !MOBILE) place(0, f); };
  POST.imgs[0].addEventListener('load', paint);
  addEventListener('resize', paint);
  if (document.fonts) document.fonts.ready.then(paint);
  paint();
}
/* збій three.js / WebGL на ПК — та сама подорож постерами */
function fallback() {
  const c = $('cloud'); if (c) c.style.display = 'none';
  CL.remove('j-live');
  POST.imgs.forEach(i => i.remove()); POST.imgs.length = 0; liteBoot();
}

/* ---------- натиск на дзвінок: кнопка вниз і пружиною назад (0…1 з перельотом) ---------- */
let clickAt = -1e9;
function pressAt(now) {
  const d = now - clickAt; if (d > 900) return 0;
  return d < 90 ? d / 90 : Math.exp(-(d - 90) / 150) * Math.cos((d - 90) / 70);
}
function ring() {
  clickAt = performance.now();
  if (LITE && UI.ring) { UI.ring.classList.remove('go'); void UI.ring.offsetWidth; UI.ring.classList.add('go'); }
  dbg.rings = (dbg.rings || 0) + 1;
  if (scrollY < LAY.vis * .25) setTimeout(() => scrollTo({ top: stage.offsetHeight, behavior: 'smooth' }), 260);
}

/* ---------- WebGL-сцена ---------- */
async function glBoot(canvas) {
  if (!CAP) { posters(true, true); R = posterRender(); } // поки вантажиться three.js — постери
  const T = await window.IMX3D.load();
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance', preserveDrawingBuffer: CAP });
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.08;
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(26, 1, .1, 200);
  /* між важкими кроками чекаємо паузи прокрутки (300 мс без руху, не довше 15 с): поки гортають, видно постери */
  let scrolled = 0; const onSc = () => { scrolled = performance.now(); }; addEventListener('scroll', onSc, { passive: true });
  const pause = () => new Promise(r => { const t0 = performance.now(), wait = () => { const n = performance.now(); if (n - scrolled > 300 || n - t0 > 15000) r(); else setTimeout(wait, 80); }; setTimeout(wait, 30); });
  const mark = n => performance.mark('imx-' + n);
  mark('start');
  let level = 0;
  const pr = () => CAP ? 1 : Math.min(level > 1 ? 1 : level > 0 ? 1.2 : DPR, Math.max(1, Math.sqrt(2.2e6 / (LAY.W * LAY.H))));
  function setSize() { renderer.setPixelRatio(pr()); renderer.setSize(LAY.W, LAY.H, false); }

  /* ----- студія відбиттів: м'які довгі смуги світла, стіни не чорні ----- */
  const soft = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), d = g.createImageData(128, 128);
    for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) { const i = (y * 128 + x) * 4, a = sm3(0, .42, .5 - Math.abs(x / 127 - .5)) * sm3(0, .3, .5 - Math.abs(y / 127 - .5)); d.data[i] = d.data[i + 1] = d.data[i + 2] = a * 255; d.data[i + 3] = 255; }
    g.putImageData(d, 0, 0); return new T.CanvasTexture(c);
  })();
  async function envMap(room, panels) {
    const s = new T.Scene(), g = new T.SphereGeometry(30, 32, 24), p = g.attributes.position, col = new Float32Array(p.count * 3), c = room.map(h => new T.Color(h)), tmp = new T.Color();
    for (let i = 0; i < p.count; i++) { const y = p.getY(i) / 30; if (y < 0) tmp.copy(c[1]).lerp(c[0], Math.min(1, -y * 2.4)); else tmp.copy(c[1]).lerp(c[2], y); col.set([tmp.r, tmp.g, tmp.b], i * 3); }
    g.setAttribute('color', new T.BufferAttribute(col, 3));
    s.add(new T.Mesh(g, new T.MeshBasicMaterial({ vertexColors: true, side: T.BackSide, toneMapped: false })));
    panels.forEach(q => { const m = new T.Mesh(new T.PlaneGeometry(q[2], q[3]), new T.MeshBasicMaterial({ color: new T.Color(q[0]).multiplyScalar(q[1]), map: soft, blending: T.AdditiveBlending, transparent: true, depthWrite: false, side: T.DoubleSide, toneMapped: false })); m.position.set(q[4], q[5], q[6]); m.lookAt(0, 0, 0); s.add(m); });
    /* програми кімнати компілюються наперед (паралельно, якщо відеокарта вміє), щоб знімок відбиттів не стояв */
    renderer.compile(s, cam); renderer.getContext().flush();
    await pause();
    const pm = new T.PMREMGenerator(renderer), tex = pm.fromScene(s, 0).texture; pm.dispose(); g.dispose(); return tex;
  }
  /* ніч: графітова кімната, холодні білі смуги й одна синя */
  await pause(); mark('env-night');
  const envN = await envMap(['#050608', '#1d1f25', '#565a66'], [
    ['#f6f8ff', 5, 5, 30, -13, 7, 11], ['#4c86ff', 5, 3.6, 26, 16, 4, 6], ['#ffffff', 3.2, 26, 13, -2, 17, 7],
    ['#e6ebf5', 2.2, 2.2, 20, 7, 4, 18], ['#aeb4c2', 1.1, 34, 3.4, 0, 1, 20], ['#2563f5', 2.2, 16, 2.6, 3, -3, 17], ['#cfd5e3', 2.4, 3, 22, -18, 3, -5]]);
  /* ранок: світла нейтральна кімната й один м'який теплий блік сонця. Рахується вже після появи дзвінка */
  let envD = null;
  const dayEnv = () => envMap(['#101115', '#5d6270', '#f4f6fa'], [
    ['#ffffff', 3.6, 5, 30, -13, 7, 11], ['#ffbe78', 2.4, 13, 15, 10, 8, 12], ['#ffffff', 2, 28, 14, -2, 17, 7],
    ['#ffffff', 1.3, 3, 20, 7, 4, 18], ['#4c86ff', 1.2, 2.4, 20, 18, 3, 2]]);

  mark('geo');
  /* ----- дзвінок: тіло обертання за гладкими профілями ----- */
  const std = o => new T.MeshStandardMaterial(o);
  const curve = (pts, n) => new T.SplineCurve(pts.map(p => new T.Vector2(p[0], p[1]))).getPoints(n).map(v => { v.x = Math.max(0, v.x); return v; });
  const lathe = (pts, seg) => new T.LatheGeometry(pts, seg || 96);
  const V = (x, y) => new T.Vector2(x, y);
  const domePts = []; for (let i = 0; i <= 44; i++) { const a = i / 44 * Math.PI / 2; domePts.push(V(i === 44 ? 0 : 1.3 * Math.pow(Math.cos(a), .86), .42 + .98 * Math.sin(a))); }
  const GEO = {
    base: [V(0, 0), V(1.46, 0)].concat(curve([[1.46, 0], [1.55, .025], [1.585, .09], [1.55, .16], [1.42, .2]], 20), curve([[1.42, .2], [.9, .232], [.4, .245], [0, .247]], 10)),
    dome: curve([[1.25, .355], [1.33, .345], [1.385, .375], [1.375, .42], [1.3, .425]], 16).concat(domePts),
    stem: curve([[.001, 1.37], [.2, 1.375], [.23, 1.41], [.19, 1.45], [.11, 1.475], [.085, 1.52], [.082, 1.6], [.09, 1.64]], 40),
    button: curve([[.001, 1.62], [.16, 1.615], [.235, 1.632], [.262, 1.672], [.245, 1.722], [.19, 1.766], [.1, 1.794], [.001, 1.802]], 40)
  };
  for (const k in GEO) GEO[k] = lathe(GEO[k]);
  const fadeMirror = m => { // відбиття в стійці: тане донизу
    m.transparent = true;
    m.onBeforeCompile = sh => {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vWY;').replace('#include <project_vertex>', '#include <project_vertex>\nvWY=(modelMatrix*vec4(transformed,1.0)).y;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vWY;').replace('#include <dithering_fragment>', '#include <dithering_fragment>\ngl_FragColor.a*=.3*smoothstep(-.68,0.0,vWY);');
    };
    m.customProgramCacheKey = () => 'mirror';
    return m;
  };
  function bell(day, mirror) {
    const env = day ? envD : envN;
    const M = {
      base: { color: day ? COL.baseDay : COL.base, metalness: .9, roughness: .26 }, dome: { color: day ? COL.domeDay : COL.dome, metalness: 1, roughness: .085 },
      stem: { color: day ? COL.chromeDay : COL.chrome, metalness: 1, roughness: .14 }, button: { color: COL.button, metalness: .35, roughness: .22, emissive: 0x0b2a80, emissiveIntensity: .45, toneMapped: false }
    };
    const g = new T.Group(), head = new T.Group(), mats = [], parts = {};
    for (const k in GEO) {
      const m = std(Object.assign({ envMap: env, envMapIntensity: day && k === 'dome' ? .95 : 1, side: T.DoubleSide }, M[k]));
      if (mirror) fadeMirror(m);
      if (day) { m.transparent = true; m.polygonOffset = true; m.polygonOffsetFactor = -1; m.polygonOffsetUnits = -2; m.depthFunc = T.LessEqualDepth; }
      const o = new T.Mesh(GEO[k], m); o.renderOrder = day ? 2 : 1; mats.push(m); parts[k] = o;
      (k === 'base' ? g : head).add(o);
    }
    g.add(head); if (mirror) { g.scale.y = -1; g.position.y = -.004; }
    g.visible = !day; scene.add(g);
    return { g, head, mats, button: parts.button, mirror, day };
  }
  const bells = [bell(false, false), bell(false, true)];
  let dayAt = 0; // коли ранкові матеріали готові; до того дзвінок лишається нічним, потім проявляється за 400 мс

  /* ----- тінь під дзвінком і кільця на стійці ----- */
  const tex = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy()); t.userData = { c, draw }; return t; };
  const shadow = new T.Mesh(new T.PlaneGeometry(3.42, 3.42), new T.MeshBasicMaterial({ map: tex(128, 128, (g) => { const r = g.createRadialGradient(64, 64, 40, 64, 64, 64); r.addColorStop(0, 'rgba(0,0,0,.55)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); }), transparent: true, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2; shadow.position.y = -.006; shadow.renderOrder = 0; scene.add(shadow);
  const ringG = new T.TorusGeometry(1, .0075, 8, 160);
  const rings = [0, 1, 2, 3, 4, 5, 6].map(() => { const m = new T.Mesh(ringG, new T.MeshBasicMaterial({ color: COL.ring, transparent: true, opacity: 0, depthWrite: false, toneMapped: false })); m.rotation.x = Math.PI / 2; m.position.y = .02; m.renderOrder = 3; m.visible = false; scene.add(m); return m; });
  const setRing = (m, x, r, o) => { m.visible = o > .004; m.material.opacity = o; m.position.x = x; m.scale.set(r, r, Math.min(2.6, r)); };

  /* ----- один кадр: усе — чиста функція t (стадія) + натиск і курсор ----- */
  const mouse = { tx: 0, ty: 0, x: 0, y: 0 };
  let it = 0, wv = 0, dirty = true;
  /* cw, ch — вирізати лише такий шматок кадру (зйомка постерів у тій самій перспективі, що й на екрані) */
  function apply(t, f, W, H, now, cw, ch) {
    const day = dayOf(t) * (dayAt ? now ? clamp((now - dayAt) / 400, 0, 1) : 1 : 0), bx = bellX(t), press = now ? pressAt(now) : 0, since = now ? now - clickAt : 1e9;
    const auto = .085 * trap(t, .06, .26, .46, .72) + .045 * trap(t, .46, .72, 2, 2.4); // кнопка сама йде вниз на S1
    const wob = since < 900 ? Math.exp(-since / 230) * Math.sin(since / 38) * .028 : 0;
    bells.forEach(b => {
      const isDay = b.day;
      b.g.visible = isDay ? day > .004 : day < .996;
      b.g.position.x = bx; b.head.rotation.z = wob; b.head.position.x = wob * 1.2;
      b.button.position.y = -Math.max(auto, .11 * press);
      if (isDay) b.mats.forEach(m => { m.opacity = day; });
    });
    shadow.position.x = bx;
    const wo = waveVis(t) * WAVE.o;
    for (let i = 0; i < WAVE.n; i++) { const u = (wv / WAVE.ms + i / WAVE.n) % 1; setRing(rings[i], bx, lerp(WAVE.r0, WAVE.r1, u), wo * sm3(0, .16, u) * (1 - sm3(.4, 1, u))); }
    for (let i = 0; i < 2; i++) { const u = clamp((since - 80 - i * 160) / 900, 0, 1); setRing(rings[5 + i], bx, lerp(1.6, 4, 1 - (1 - u) * (1 - u)), u > 0 && u < 1 ? .85 * (1 - u) : 0); }
    /* камера: центр стійки стає точно в (ox, oy) екрана */
    const k = clamp(Math.floor(t), 0, 2), el = lerp(EL[k], EL[k + 1], sm3(0, 1, t - k)) + mouse.y * .035;
    const az = mouse.x * .11 + (CAP ? 0 : .045 * Math.sin(it / 1700));
    const tan = Math.tan(cam.fov * Math.PI / 360), d = H / (2 * f.s * tan), ty = 1.2;
    cam.aspect = W / H;
    cam.position.set(d * Math.sin(az) * Math.cos(el), ty + d * Math.sin(el), d * Math.cos(az) * Math.cos(el)); cam.lookAt(0, ty, 0);
    cam.setViewOffset(W, H, W / 2 - f.ox, H / 2 - (f.oy - ty * f.s * Math.cos(el)), cw || W, ch || H);
  }

  await pause(); mark('size');
  measure(); setSize();
  /* прогрів: шейдери й перший малюнок наперед, інакше поява смикає прокрутку. Кожна група — окремою порцією */
  apply(0, frameAt(0), LAY.W, LAY.H, 0);
  const rt = new T.WebGLRenderTarget(8, 8);
  async function warm(objs, label) {
    mark('compile-' + label);
    /* compile, а не compileAsync: той інколи марно чекав 1,65 с на звіт відеокарти (заміряно 23.12) */
    for (const o of objs) renderer.compile(o, cam, scene);
    renderer.getContext().flush();
    for (const o of objs) {
      if (label === 'day') await pause(); else await new Promise(r => setTimeout(r, 12));
      const was = scene.children.map(c => c.visible); scene.children.forEach(c => { c.visible = c === o; });
      renderer.setRenderTarget(rt); renderer.render(scene, cam); renderer.setRenderTarget(null);
      scene.children.forEach((c, i) => { c.visible = was[i]; });
    }
    mark('warm-' + label);
  }
  await warm([bells[0].g, bells[1].g, shadow, rings[0]], 'night');
  async function morning() {
    await pause(); mark('env-day'); envD = await dayEnv(); await pause();
    const add = [bell(true, false), bell(true, true)];
    await warm(add.map(b => b.g), 'day');
    bells.push(...add); dayAt = performance.now(); dirty = true; dbg.day = true; rt.dispose(); removeEventListener('scroll', onSc);
  }
  if (CAP) await morning();
  mark('ready');

  if (CAP) {
    dbg.capture = (k, ppu) => {
      const m = BELL, t = k === 'd' ? 3 : 0, W = Math.round((m[1] - m[0]) * ppu), H = Math.round((m[2] - m[3]) * ppu);
      const H0 = ppu / (k === 'd' ? .13 : .185); // висота екрана ПК у цьому масштабі (див. cap у measure): перспектива як у живої сцени
      renderer.setPixelRatio(1); renderer.setSize(W, H, false);
      apply(t, { s: ppu, ox: (-m[0] - bellX(t)) * ppu, oy: m[2] * ppu }, H0 * 1.6, H0, 0, W, H);
      renderer.render(scene, cam);
      return canvas.toDataURL('image/png');
    };
    dbg.mode = 'cap'; return;
  }

  if (HOVER) {
    addEventListener('pointermove', e => { if (e.pointerType && e.pointerType !== 'mouse') return; mouse.tx = clamp((e.clientX - LAY.W / 2) / (LAY.W / 2), -1, 1); mouse.ty = clamp((LAY.H / 2 - e.clientY) / (LAY.H / 2), -1, 1); lastAct = performance.now(); }, { passive: true });
    document.documentElement.addEventListener('pointerleave', () => { mouse.tx = mouse.ty = 0; });
  }
  let lastJ = -9, lastAct = performance.now(), born = lastAct, drawn = 0, acc = 0, cnt = 0, slow = 0;
  relayoutGL = () => { setSize(); dirty = true; };
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); R = null; fallback(); });
  canvas.style.opacity = 1; dbg.mode = 'webgl'; dbg.renderer = renderer;
  dbg.stats = () => ({ calls: renderer.info.render.calls, tris: renderer.info.render.triangles, pr: renderer.getPixelRatio() });
  let first = true;
  R = {
    frame(now, dt, t, covered, jumped) {
      if (covered || CL.contains('modal-lock')) { dirty = true; return; }
      if (dirtyLay) { dirtyLay = false; dirty = true; }
      let moving = Math.abs(t - lastJ) > 1e-4; lastJ = t;
      if (moving && now - born > 900) lastAct = now;
      const k = 1 - Math.exp(-dt / 400), ox = mouse.x, oy = mouse.y;
      mouse.x += (mouse.tx - mouse.x) * k; mouse.y += (mouse.ty - mouse.y) * k;
      if (Math.abs(mouse.x - ox) > 2e-4 || Math.abs(mouse.y - oy) > 2e-4) moving = true;
      if (now - clickAt < 1400) { moving = true; lastAct = now; }
      const sway = level < 2 && now - lastAct < 6000; // легке похитування: стихає через 6 с без дій
      if (sway) it += dt;
      const waves = waveVis(t) > .01; // хвилі пливуть і без дій, поки їх видно
      if (waves) wv += dt;
      if (dayAt && now - dayAt < 500) dirty = true;
      const idle = !moving && !dirty && (sway || waves) && now - drawn > (level > 1 ? 46 : 30); // ~30 кадрів/с
      if (!(moving || dirty || idle)) return;
      dirty = false; drawn = now;
      const f = frameAt(t);
      apply(t, f, LAY.W, LAY.H, now); place(t, f);
      renderer.render(scene, cam); dbg.frames++;
      if (first) { first = false; requestAnimationFrame(() => { CL.add('j-live'); dbg.poster = 'replaced'; mark('live'); setTimeout(() => morning().catch(e => console.warn('morning failed', e)), 60); }); }
      /* повільний пристрій: менша щільність пікселів */
      if (moving && !jumped && now - born > 3000 && dt < 50) { acc += dt; if (++cnt === 30) { slow = acc / 30 > 36 ? slow + 1 : 0; acc = cnt = 0; if (slow >= 3 && level < 2) { level++; slow = 0; dbg.level = level; setSize(); dirty = true; } } }
    }
  };
  dbg.renderNow = () => { const t = J.t, f = frameAt(t); apply(t, f, LAY.W, LAY.H, 0); renderer.render(scene, cam); };
}

/* ---------- спільний цикл: згладжена координата подорожі js, тексти від неї ж ---------- */
const J = { js: 0, t: 0, u: 0, up: false };
let lastT = 0, perfSy = 0, dirtyLay = true, relayoutGL = null;
function loop(now) {
  requestAnimationFrame(loop);
  if (document.hidden) { lastT = 0; return; }
  const dt = lastT ? Math.min(now - lastT, 50) : 16.7; lastT = now;
  const sy = scrollY, H = stageH, hubTop = SCREENS * H, tgt = clamp(sy / H, 0, SCREENS);
  const jumped = Math.abs(sy - perfSy) > 400; perfSy = sy;
  const covered = sy >= hubTop - 1; // хаб закрив вікно
  /* телефон (рідна прокрутка) і ПК з Lenis уже плавні: власне наздоганяння після розвороту ще везло б сцену в старий бік */
  if (PH || window.IMX_LENIS || covered || Math.abs(tgt - J.js) > 1.2) J.js = tgt; // 1.2 — стрибок якорем: без «прольоту» крізь стадії
  else J.js += clamp((tgt - J.js) * (1 - Math.exp(-dt / 160)), -.08, .08);
  if (Math.abs(tgt - J.js) < 2e-4) J.js = tgt;
  if (J.js > DAWN_ON) J.up = true; else if (J.js < DAWN_OFF) J.up = false;
  if (covered) J.u = J.up ? 1 : 0; else J.u = clamp(J.u + (J.up ? dt * (1 + 2.5 * sm3(2.5, 3.1, J.js)) : -dt * 1.8) / DAWN_MS, 0, 1); // хто гортає швидко, теж побачить ранок
  /* назад ранок згортається разом із прокруткою (від DAWN_OFF до DAWN_OUT), а стадія лишається неперервною: інакше вона стрибала з 2 одразу в 1 і камера смикалась */
  J.u = Math.min(J.u, clamp((J.js - DAWN_OUT) / (DAWN_OFF - DAWN_OUT), 0, 1));
  J.t = tOf(J.js) + J.u; dbg.t = +J.t.toFixed(3);
  jText(J.js, J.t, sy > hubTop - (LAY.head || 73) - 34);
  if (UI.btn) { const off = covered || J.js > 3.5; if (UI.btn.hidden !== off) UI.btn.hidden = off; }
  if (R) R.frame(now, dt, J.t, covered, jumped);
}
let stageH = 1, rzP = false;
function relayout() {
  measure(); sizeMsgs(); stageH = stage.offsetHeight || innerHeight; UI.cache = ''; dirtyLay = true;
  if (relayoutGL) relayoutGL();
}
/* змінилась лише висота вікна (клавіатура чату, панель браузера): подорож міряється у lvh, тому тримаємо хаб на місці */
const hubEl = $('hub'), KEEP = { w: innerWidth, top: 0, y: 0 };
const hubTop = () => hubEl ? hubEl.getBoundingClientRect().top + scrollY : 0;
function keepHub() {
  if (!hubEl) return;
  const was = KEEP.top - KEEP.y, same = innerWidth === KEEP.w, inHub = KEEP.top > 0 && KEEP.y >= KEEP.top - 1, d = hubEl.getBoundingClientRect().top - was;
  if (same && inHub && Math.abs(d) > 2) scrollBy({ top: d, behavior: 'instant' });
  KEEP.w = innerWidth; KEEP.top = hubTop(); KEEP.y = scrollY;
}
const onResize = () => { if (rzP) return; rzP = true; requestAnimationFrame(() => { rzP = false; relayout(); }); };

async function boot() {
  const canvas = $('cloud');
  if (JM === 'j-m') { if (canvas) canvas.remove(); if (POST.el) POST.el.remove(); dbg.mode = 'none-phone'; return; }
  if (JM === 'j-svg' || JM === 'j-rm') { if (canvas) canvas.remove(); stillBoot(JM === 'j-rm' ? 'rm-static' : 'svg'); return; }
  relayout();
  KEEP.top = hubTop(); KEEP.y = scrollY;
  addEventListener('resize', () => { keepHub(); onResize(); });
  addEventListener('scroll', () => { if (innerWidth === KEEP.w) KEEP.y = scrollY; }, { passive: true });
  if (window.ResizeObserver) { const ro = new ResizeObserver(onResize); [stage, document.querySelector('#top .hero-text'), document.querySelector('#j-t1 > div'), document.querySelector('#j-t2 > div'), $('j-card-in')].forEach(e => e && ro.observe(e)); }
  if (UI.btn) UI.btn.addEventListener('click', ring);
  if (LITE && !CAP) { if (canvas) canvas.remove(); liteBoot(); return; }
  await glBoot(canvas);
}

if (JT) {
  stageH = stage.offsetHeight || innerHeight;
  requestAnimationFrame(loop);
  JT.card.addEventListener('focusin', () => { if (scrollY < stageH * 2.8) scrollTo({ top: stageH * 3.05, behavior: 'instant' }); });
}
/* поріг MOBILE (≤900) перетнуто: режим рахується один раз, тому один перезапуск сторінки (із захистом від циклу) */
const reMode = () => { try { if (Date.now() - (+sessionStorage.getItem('imxRl') || 0) < 5000) return; sessionStorage.setItem('imxRl', Date.now()); } catch (e) {} location.reload(); };
matchMedia('(max-width:900px)').addEventListener('change', reMode);
/* телефон повернули: портрет — подорож, альбом — без неї. Саме поворот екрана: клавіатура чату теж робить вікно «альбомним» */
if (MOBILE && screen.orientation) screen.orientation.addEventListener('change', reMode);
requestAnimationFrame(() => requestAnimationFrame(() => {
  boot().catch(e => { console.error('cloud boot failed', e); fallback(); });
}));
