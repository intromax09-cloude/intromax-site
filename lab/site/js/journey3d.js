/* ===========================================================================
   3D-ІНТРО «Дзвінок на стійці» (23.12.2026): клієнт пише вночі (S1), бот відповідає з ціною (S2), вранці заявка вже у власника (S3).
   Сцена збирається з коду: без GLB. Фон (ніч, стійка, ранок) — CSS у .j-bg, на полотні лише предмети (прозоре полотно),
   тому постери легкі й ті самі для всіх режимів.
   Режими (клас на <html>, ставить скрипт у <head>): j-on — подорож (WebGL), j-on j-ph j-lite — ті самі кадри постерами,
   j-rm і j-svg — один нерухомий кадр-постер (без three.js), j-m — ні полотна, ні подорожі.
   Зйомка постерів: ?cap=1, window.__imx.capture('ph'|'pc', стадія).
   =========================================================================== */

/* ---------- КОЛЬОРИ СЦЕНИ (палітра «Система»: графіт, срібло, один синій; міняти тільки тут; у CSS .j-* ті самі значення — запасні) ---------- */
const COL = {
  nightWall: '#0c0d10', nightWallLow: '#131418', nightFloor: '#1f2126', nightFloorDeep: '#131418', window: '190,200,220', // низ стійки = фон #hub
  dayWall: '#e8ebf1', dayWallLow: '#dde1ea', dayFloor: '#dfe3ec', dayFloorDeep: '#cfd5e0',
  text: '#f5f5f7', text2: '#a6a9b3', ink: '#131418', ink2: '#3a3d45',
  blue: '#2563f5', ring: '#4c86ff', client: '#2c2f36', white: '#ffffff',
  dome: 0xdfe3ea, domeDay: 0xf1f3f7, base: 0x2b2e36, baseDay: 0x474b55, chrome: 0xe8ebf2, chromeDay: 0xf4f6fa,
  button: 0x2563f5, rimClient: 0x8d939f, rimBot: 0x4c86ff
};

const Q = new URLSearchParams(location.search);
const CL = document.documentElement.classList;
const MOBILE = matchMedia('(max-width:900px)').matches;
const PH = CL.contains('j-ph'), LITE = CL.contains('j-lite'); // телефон у портреті; слабкий телефон — постери замість WebGL
const CAP = Q.get('cap') === '1'; // зйомка постерів
const COMPACT = PH && (innerWidth < 380 || innerHeight < 700); // вузький або низький телефон: листок без другорядного рядка, кегль більший
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches || Q.get('rm') === '1';
const HOVER = matchMedia('(hover:hover)').matches && !MOBILE && !RM;
const DPR = CAP ? 1 : Math.min(devicePixelRatio || 1, 1.5);
const dbg = window.__imx = { MOBILE, PH, LITE, RM, level: 0, frames: 0, mode: 'none', poster: 'none' };
const V3D = '202612232300'; // версія постерів у 3d/

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const lerp = (a, b, t) => a + (b - a) * t;
const sm3 = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
const trap = (j, a, b, c, d) => j <= a ? 0 : j < b ? sm3(a, b, j) : j <= c ? 1 : j < d ? 1 - sm3(c, d, j) : 0;

/* ---------- стадії: прокрутка j (екранів, 0…4) -> t (0…3: S0…S3) ---------- */
const SCREENS = 4;
const TK = [[0, 0], [.1, 0], [.86, 1], [1.14, 1], [1.88, 2], [SCREENS, 2]];
/* S2 -> S3 (ранок) — не від прокрутки, а коротка анімація за часом після порога: де б не зупинились, видно або ніч, або ранок */
const DAWN_ON = 2.28, DAWN_OFF = 2.2, DAWN_MS = 800;
const tOf = j => { if (j <= 0) return 0; for (let i = 1; i < TK.length; i++) if (j <= TK[i][0]) { const a = TK[i - 1], b = TK[i]; return a[1] + (b[1] - a[1]) * (j - a[0]) / (b[0] - a[0]); } return 3; };
const dayOf = t => sm3(2.3, 2.62, t);

/* ---------- кадрування: межі предметів кожної стадії (одиниці сцени від центра стійки: ліво, право, верх, низ) ----------
   Це ж — прямокутники постерів, тому постер стає точно на місце живої сцени на будь-якому екрані */
/* листок «Нова заявка»: ширина, висота, центр */
const CARD = !PH ? { w: 2.1, h: 2.6, x: 1.34, y: 1.45 } : COMPACT ? { w: 2.8, h: 2.49, x: .95, y: 2.845 } : { w: 2.5, h: 2.95, x: .75, y: 2.975 };
const B = {
  ph: [[-1.72, 1.72, 2.05, -.9], [-1.72, 1.72, 3.4, -.9], [-1.72, 1.72, 4.85, -.9], COMPACT ? [-2.52, 2.4, 4.36, -.9] : [-2.52, 2.05, 4.66, -.9]],
  pc: [[-1.72, 1.72, 2.05, -.9], [-2.1, 1.72, 3.4, -.9], [-1.75, 1.75, 4.5, -.9], [-2.66, 2.56, 3, -.9]]
}[PH ? 'ph' : 'pc'];
const EL = [.17, .2, .14, .15]; // висота камери
const bellX = t => (PH ? -.85 : -1) * sm3(2.3, 2.8, t);

const $ = id => document.getElementById(id);
const stage = $('j-stage');
const JM = ['j-on', 'j-rm', 'j-svg', 'j-m'].find(c => CL.contains(c)) || 'j-m';

/* кольори — змінні для CSS фону й шапки */
[['night', COL.nightWall], ['night-low', COL.nightWallLow], ['floor', COL.nightFloor], ['deep', COL.nightFloorDeep], ['win', COL.window], ['day', COL.dayWall], ['day-low', COL.dayWallLow], ['day-floor', COL.dayFloor], ['day-deep', COL.dayFloorDeep], ['text', COL.text], ['text2', COL.text2], ['ink', COL.ink], ['ink2', COL.ink2], ['blue', COL.blue], ['ring', COL.ring]]
  .forEach(c => document.documentElement.style.setProperty('--j-' + c[0], c[1]));

/* ---------- розміри: куди на екрані поставити предмети, щоб вони не лягали під текст ---------- */
const probe = document.createElement('div'); probe.style.cssText = 'position:fixed;left:0;top:0;width:0;height:100svh;visibility:hidden;pointer-events:none';
document.body.appendChild(probe);
const LAY = { W: 0, H: 0, vis: 0, box: [] };
const offs = el => { let x = 0, y = 0, e = el; while (e && e !== stage) { x += e.offsetLeft; y += e.offsetTop; e = e.offsetParent; } return { x, y, w: el.offsetWidth, h: el.offsetHeight }; };
function measure() {
  if (!stage) return;
  LAY.W = stage.clientWidth || innerWidth; LAY.H = stage.offsetHeight || innerHeight; LAY.vis = Math.min(probe.offsetHeight || innerHeight, LAY.H);
  if (JM !== 'j-on') LAY.vis = LAY.H;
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
  const k = clamp(Math.floor(t), 0, 2), f = sm3(0, k === 2 ? .5 : 1, t - k), a = frameOf(k), b = frameOf(k + 1); // кадр S3 стає на місце раніше, ніж з'являються листок і кнопка
  return { s: lerp(a.s, b.s, f), ox: lerp(a.ox, b.ox, f), oy: lerp(a.oy, b.oy, f) };
}

/* ---------- HTML поверх сцени: стійка, ранок, кнопка-дзвінок, підказка, «Приклад» ---------- */
const UI = { btn: $('j-bell'), tip: $('j-tip'), ex: $('j-ex'), day: $('j-day'), ring: $('j-ring'), cache: '' };
/* «Приклад» — біля повідомлень і листка: [x, y, вирівнювання праворуч] в одиницях сцени */
const EX = PH ? [[1.3, 1.86], [1.6, 1.74], [CARD.x + CARD.w / 2, CARD.y - CARD.h / 2 - .24]] : [[1.2, 1.99], [1.5, 1.74], [2.42, 2.98]];
/* shown — номер постера на екрані (у режимі постерів); «Приклад» видно лише разом із предметом */
function place(t, f, shown) {
  const bx = bellX(t), day = dayOf(t), key = [t.toFixed(3), f.s.toFixed(1), f.ox.toFixed(0), f.oy.toFixed(0), LAY.W, shown].join();
  if (key === UI.cache) return; UI.cache = key;
  stage.style.setProperty('--j-fy', (f.oy - 1.02 * f.s).toFixed(1) + 'px');
  if (UI.day) UI.day.style.opacity = day.toFixed(3);
  if (UI.btn) { const w = Math.max(44, 3.16 * f.s), h = Math.max(44, 1.95 * f.s), s = UI.btn.style; s.width = w.toFixed(0) + 'px'; s.height = h.toFixed(0) + 'px'; s.transform = 'translate(' + (f.ox + bx * f.s - w / 2).toFixed(1) + 'px,' + (f.oy - h + .12 * f.s).toFixed(1) + 'px)'; }
  if (UI.ring) { const s = UI.ring.style; s.width = (3.6 * f.s).toFixed(0) + 'px'; s.height = (1.1 * f.s).toFixed(0) + 'px'; s.left = (f.ox + bx * f.s - 1.8 * f.s).toFixed(1) + 'px'; s.top = (f.oy - .5 * f.s).toFixed(1) + 'px'; }
  if (UI.tip) {
    const o = 1 - sm3(0, .12, t); UI.tip.style.opacity = o.toFixed(3); UI.tip.style.visibility = o < .01 ? 'hidden' : 'visible';
    const tw = UI.tip.offsetWidth || 130, sk = LAY.skip;
    let x = f.ox + bx * f.s, y = Math.min(f.oy + (PH ? .36 : .42) * f.s, LAY.vis - (PH ? 40 : 34));
    if (sk && x + tw / 2 > sk.x - 8 && y + 20 > sk.y - 8) { x = Math.max(8 + tw / 2, x - .34 * f.s - 8 - tw / 2); y = f.oy - 1.86 * f.s - 10; } // низький екран: підказка ліворуч від кнопки дзвінка, а не під «Пропустити»
    UI.tip.style.transform = 'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px) translateX(-50%)';
  }
  if (UI.ex) {
    let n = t < 1.5 ? 0 : t < 2.4 ? 1 : 2, o = n === 0 ? trap(t, .7, .95, 1.15, 1.4) : n === 1 ? trap(t, 1.6, 1.9, 2.04, 2.2) : sm3(2.75, 2.95, t);
    if (shown !== undefined) { n = Math.max(0, shown - 1); o = shown ? 1 : 0; }
    const p = EX[n], el = UI.ex.style; el.opacity = o.toFixed(3); el.visibility = o < .01 ? 'hidden' : 'visible';
    const w = UI.ex.offsetWidth || 70;
    el.transform = 'translate(' + clamp(f.ox + p[0] * f.s - w, 8, LAY.W - w - 8).toFixed(1) + 'px,' + (f.oy - p[1] * f.s - 9).toFixed(1) + 'px)';
    UI.ex.classList.toggle('day', day > .35);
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
  const o0 = 1 - sm3(.12, .38, j), o1 = trap(j, .56, .8, 1.16, 1.36), o2 = sm3(1.56, 1.8, j) * (1 - sm3(2.24, 2.42, t)), o3 = sm3(2.5, 2.75, t) * (1 - sm3(3.62, 3.9, j));
  jSet(JT.hero, o0, -24 * (1 - o0)); jSet(JT.t1, o1, j < 1 ? 24 * (1 - o1) : -24 * (1 - o1)); jSet(JT.t2, o2, j < 2 ? 24 * (1 - o2) : -24 * (1 - o2));
  jSet(JT.card, o3, j < 3.2 ? 0 : -24 * (1 - o3), true); JT.card.classList.toggle('live', o3 > .5); // без в'їзду знизу: кнопка не наїжджає на листок
  jSet(JT.hint, o0, 0);
  if (JT.skip) { const os = 1 - sm3(3.3, 3.62, j); jSet(JT.skip, os, 0); JT.skip.tabIndex = os < .5 ? -1 : 0; }
  CL.toggle('j-day', dayOf(t) > .35 && !under); // світлий ранок: шапка й «Пропустити» темним по світлому
  CL.toggle('j-under', under); // аркуш під шапкою: за його заокругленими кутами темно, а не ранок
}

let R = null; // відмальовка (після завантаження three.js або постерів)
/* ---------- постери: прозорі WebP тієї ж сцени; межі кадру = B, тому стають на місце живої сцени ---------- */
const POST = { el: $('j-post'), imgs: [] };
function putPoster(k, f, o, dy) {
  const im = POST.imgs[k], m = B[k]; if (!im) return;
  const s = im.style; s.opacity = o; /* невидимі теж стоять на місці */
  s.width = ((m[1] - m[0]) * f.s).toFixed(1) + 'px';
  /* дзвінок на двох сусідніх постерах має збігатися: зсуваємо постер стадії k за його положенням дзвінка */
  const x = f.ox + m[0] * f.s + (f.bx - bellX(k)) * f.s, y = f.oy - m[2] * f.s;
  s.transform = 'translate3d(' + x.toFixed(1) + 'px,' + (y + (dy || 0)).toFixed(1) + 'px,0)';
}
function posters(n, onScroll) {
  if (!POST.el || POST.imgs.length) return;
  const kind = PH ? 'ph' : 'pc', src = k => '3d/p-' + kind + '-' + k + (COMPACT && k === 3 ? 'c' : '') + '.webp?v=' + V3D;
  for (let k = 0; k < n; k++) {
    const im = new Image(); im.alt = ''; im.decoding = 'async';
    im.onload = () => { im.classList.add('ok'); dirtyLay = true; if (!k) dbg.poster = 'shown'; };
    POST.el.appendChild(im); POST.imgs.push(im);
  }
  const rest = () => POST.imgs.forEach((im, k) => { if (k && !im.src) im.src = src(k); });
  if (n > 1) {
    if (onScroll) { if (scrollY > 4) setTimeout(rest, 0); else addEventListener('scroll', rest, { once: true, passive: true }); } // решта кадрів — лише якщо гортають, поки 3D ще вантажиться
    else POST.imgs[0].addEventListener('load', () => (window.requestIdleCallback ? requestIdleCallback(rest, { timeout: 1200 }) : setTimeout(rest, 200)), { once: true });
  }
  POST.imgs[0].src = src(0);
}
/* кадр найближчої стадії (зміна — коротке перетікання в CSS): два повідомлення ніколи не двояться під час прокрутки */
function paintPosters(t, press) {
  const f = frameAt(t); f.bx = bellX(t);
  let on = t > 2.28 ? 3 : t >= 2 ? 2 : Math.round(t);
  if (!(POST.imgs[on] && POST.imgs[on].classList.contains('ok'))) on = 0;
  POST.imgs.forEach((im, k) => putPoster(k, f, k === on ? 1 : 0, press));
  f.shown = on;
  return f;
}
function posterRender() {
  let last = -1, lastP = 0;
  return {
    frame(now, dt, t, covered) {
      const press = pressAt(now);
      if (covered || (Math.abs(t - last) < 1e-4 && !press && !lastP && !dirtyLay)) return;
      last = t; lastP = press; dirtyLay = false;
      const f = paintPosters(t, press * 7); place(t, f, f.shown); dbg.frames++;
    }
  };
}
function liteBoot() {
  posters(4); dbg.mode = 'lite';
  R = posterRender();
}
/* один нерухомий кадр (reduced motion на ПК, без WebGL, saveData) */
function stillBoot(mode) {
  dbg.mode = mode;
  if (navigator.connection && navigator.connection.saveData) return;
  posters(1);
  const paint = () => { if (!POST.imgs[0]) return; measure(); const f = paintPosters(0, 0); if (mode !== 'svg' || !MOBILE) place(0, f, 0); };
  POST.imgs[0].addEventListener('load', paint);
  addEventListener('resize', paint);
  if (document.fonts) document.fonts.ready.then(paint);
  paint();
}
/* збій three.js / WebGL: телефон — на постери (та сама подорож), ПК — нерухомий постер */
function fallback() {
  const c = $('cloud'); if (c) c.style.display = 'none';
  CL.remove('j-live');
  if (PH) { CL.add('j-lite'); POST.imgs.forEach(i => i.remove()); POST.imgs.length = 0; liteBoot(); return; }
  R = null; CL.remove('j-on', 'j-rm', 'j-day'); CL.add('j-svg');
  if (JT) [JT.hero, JT.skip].forEach(el => { if (el) { el.style.opacity = ''; el.style.visibility = ''; el.style.transform = ''; } });
  stage.style.cssText = '';
  stillBoot('svg');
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
  if (!CAP) { posters(4, true); R = posterRender(); } // поки вантажиться three.js — ті самі постери, що й у слабкому режимі
  const T = await window.IMX3D.load();
  /* шрифт потрібен для написів на повідомленнях і листку */
  const fonts = () => Promise.all(['800', '700', '600'].map(w => document.fonts.load(w + ' 80px Manrope', 'ЗАїє₴0')));
  if (document.fonts) await Promise.race([fonts().catch(() => {}), new Promise(r => setTimeout(r, 4000))]);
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
    try { await renderer.compileAsync(s, cam); } catch (e) {}
    await pause();
    const pm = new T.PMREMGenerator(renderer), tex = pm.fromScene(s, 0).texture; pm.dispose(); g.dispose(); return tex;
  }
  /* ніч: графітова кімната, холодні білі смуги й одна синя */
  await pause(); mark('env-night');
  const envN = await envMap(['#050608', '#1d1f25', '#565a66'], [
    ['#f6f8ff', 5, 5, 30, -13, 7, 11], ['#4c86ff', 5, 3.6, 26, 16, 4, 6], ['#ffffff', 3.2, 26, 13, -2, 17, 7],
    ['#e6ebf5', 2.2, 2.2, 20, 7, 4, 18], ['#aeb4c2', 1.1, 34, 3.4, 0, 1, 20], ['#2563f5', 2.2, 16, 2.6, 3, -3, 17], ['#cfd5e3', 2.4, 3, 22, -18, 3, -5]]);
  await pause();
  mark('env-day');
  /* ранок: світла нейтральна кімната й один м'який теплий блік сонця */
  const envD = await envMap(['#101115', '#5d6270', '#f4f6fa'], [
    ['#ffffff', 3.6, 5, 30, -13, 7, 11], ['#ffbe78', 2.4, 13, 15, 10, 8, 12], ['#ffffff', 2, 28, 14, -2, 17, 7],
    ['#ffffff', 1.3, 3, 20, 7, 4, 18], ['#4c86ff', 1.2, 2.4, 20, 18, 3, 2]]);
  await pause();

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
    scene.add(g);
    return { g, head, mats, button: parts.button, mirror };
  }
  const bells = [bell(false, false), bell(true, false), bell(false, true), bell(true, true)];

  /* ----- тінь під дзвінком і кільця на стійці ----- */
  const tex = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy()); t.userData = { c, draw }; return t; };
  const shadow = new T.Mesh(new T.PlaneGeometry(3.42, 3.42), new T.MeshBasicMaterial({ map: tex(128, 128, (g) => { const r = g.createRadialGradient(64, 64, 40, 64, 64, 64); r.addColorStop(0, 'rgba(0,0,0,.55)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); }), transparent: true, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2; shadow.position.y = -.006; shadow.renderOrder = 0; scene.add(shadow);
  const ringG = new T.TorusGeometry(1, .0075, 8, 160);
  const rings = [0, 1, 2, 3, 4, 5, 6].map(() => { const m = new T.Mesh(ringG, new T.MeshBasicMaterial({ color: COL.ring, transparent: true, opacity: 0, depthWrite: false, toneMapped: false })); m.rotation.x = Math.PI / 2; m.position.y = .02; m.renderOrder = 3; m.visible = false; scene.add(m); return m; });
  const setRing = (m, x, r, o) => { m.visible = o > .004; m.material.opacity = o; m.position.x = x; m.scale.set(r, r, Math.min(2.6, r)); };

  await pause(); mark('plates');
  /* ----- повідомлення й листок: плашки з металевим торцем, напис — полотно ----- */
  const rr = (w, h, r) => { const s = new T.Shape(), x = -w / 2, y = -h / 2, P = Math.PI; s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.absarc(x + w - r, y + r, r, -P / 2, 0); s.lineTo(x + w, y + h - r); s.absarc(x + w - r, y + h - r, r, 0, P / 2); s.lineTo(x + r, y + h); s.absarc(x + r, y + h - r, r, P / 2, P); s.lineTo(x, y + r); s.absarc(x + r, y + r, r, P, 1.5 * P); return s; };
  const texts = [];
  function plate(w, h, r, d, map, rim) {
    const g = new T.Group(), k = .034;
    const b = new T.Mesh(new T.ExtrudeGeometry(rr(w - .05, h - .05, r - .02), { depth: d, bevelEnabled: true, bevelSize: .025, bevelThickness: .025, bevelSegments: 4, curveSegments: 20 }), rim); b.position.z = -d / 2; g.add(b);
    const f = new T.ShapeGeometry(rr(w - k * 2, h - k * 2, Math.max(.01, r - k)), 20), p = f.attributes.position, u = f.attributes.uv;
    for (let i = 0; i < p.count; i++) u.setXY(i, p.getX(i) / (w - k * 2) + .5, p.getY(i) / (h - k * 2) + .5);
    const m = new T.Mesh(f, new T.MeshBasicMaterial({ map, toneMapped: false })); m.position.z = d / 2 + .028; g.add(m);
    g.userData.m = [b.material, m.material]; g.visible = false; texts.push(map); scene.add(g); return g;
  }
  const fade = (g, o) => { g.visible = o > .004; g.userData.m.forEach(m => { const tr = o < .995; if (m.transparent !== tr) { m.transparent = tr; m.needsUpdate = true; } m.opacity = o; }); };
  const wrap = (g, txt, max) => { const o = []; let l = ''; for (const w of txt.split(' ')) { const n = l ? l + ' ' + w : w; if (g.measureText(n).width > max && l) { o.push(l); l = w; } else l = n; } o.push(l); return o; };
  function bubble(txt, bot) {
    const W0 = 1000, fs = PH ? (bot ? 78 : 80) : 76, wd = PH ? (bot ? 3.2 : 3) : 2.5, side = PH ? 120 : 140;
    const c = document.createElement('canvas').getContext('2d'); c.font = `700 ${fs}px Manrope,sans-serif`;
    const n = wrap(c, txt, W0 - side).length, h0 = Math.round(n * fs * 1.24 + (PH ? 100 : 165));
    const map = tex(W0, h0, (g, a, b) => {
      g.fillStyle = bot ? COL.blue : COL.client; g.fillRect(0, 0, a, b);
      g.fillStyle = bot ? COL.white : COL.text; g.font = `700 ${fs}px Manrope,sans-serif`;
      wrap(g, txt, a - side).forEach((l, i) => g.fillText(l, side / 2, (PH ? 48 + fs * .93 : 112) + i * fs * 1.24));
      if (!PH) { g.font = '600 56px Manrope,sans-serif'; g.globalAlpha = bot ? .94 : .78; g.textAlign = 'right'; g.fillText('22:15', a - 58, b - 40); g.globalAlpha = 1; g.textAlign = 'left'; }
    });
    const g = plate(wd, wd * h0 / W0, .24, .1, map, std({ color: bot ? COL.rimBot : COL.rimClient, metalness: 1, roughness: .28, envMap: envN })); g.userData.w = wd; g.userData.h = wd * h0 / W0; return g;
  }
  const q1 = bubble('Скільки коштує манікюр з покриттям?', false);
  await pause();
  const q2 = bubble('650\u00a0₴, близько півтори години. Завтра вільно о\u00a012:00. Записати?', true);
  await pause();
  const paper = tex(1000, !PH ? 1240 : COMPACT ? 890 : 1180, (g, w, h) => {
    g.fillStyle = COL.white; g.fillRect(0, 0, w, h); g.fillStyle = COL.ink;
    const P = !PH ? { t: [82, 146], n: [196, 364], line: 436, l: [92, 576, 118], f: [76, 1030, 1128] } : COMPACT ? { t: [104, 140], n: [210, 368], line: 438, l: [112, 578, 130] } : { t: [96, 150], n: [200, 372], line: 440, l: [104, 580, 128], f: [92, 990, 1102] };
    g.font = `700 ${P.t[0]}px Manrope,sans-serif`; g.fillText('Нова заявка', 78, P.t[1]);
    g.font = `800 ${P.n[0]}px Manrope,sans-serif`; g.fillText('Олена', 70, P.n[1]);
    g.fillStyle = COL.blue; g.fillRect(78, P.line, 844, 9); g.fillStyle = COL.ink;
    g.font = `700 ${P.l[0]}px Manrope,sans-serif`; ['Манікюр', 'з покриттям', 'завтра о 12:00'].forEach((l, i) => g.fillText(l, 78, P.l[1] + i * P.l[2]));
    if (P.f) { g.font = `600 ${P.f[0]}px Manrope,sans-serif`; g.globalAlpha = .82; g.fillText('Прийшла о 22:15,', 78, P.f[1]); g.fillText('поки ви спали', 78, P.f[2]); g.globalAlpha = 1; }
  });
  const card = plate(CARD.w, CARD.h, .08, .02, paper, std({ color: 0xffffff, roughness: .9, envMap: envD })); card.userData.w = CARD.w; card.userData.h = CARD.h;
  const stick = new T.Mesh(new T.CylinderGeometry(.04, .04, 1.3, 20), std({ color: COL.chromeDay, metalness: 1, roughness: .2, envMap: envD, transparent: true })); stick.visible = false; scene.add(stick);
  const redraw = () => texts.forEach(t => { const c = t.userData.c; t.userData.draw(c.getContext('2d'), c.width, c.height); t.needsUpdate = true; });
  if (document.fonts) document.fonts.addEventListener('loadingdone', () => { redraw(); dirty = true; });

  /* ----- один кадр: усе — чиста функція t (стадія) + натиск і курсор ----- */
  const mouse = { tx: 0, ty: 0, x: 0, y: 0 };
  let it = 0, dirty = true;
  function apply(t, f, W, H, now) {
    const day = dayOf(t), bx = bellX(t), press = now ? pressAt(now) : 0, since = now ? now - clickAt : 1e9;
    const auto = .085 * trap(t, .06, .26, .46, .72) + .045 * trap(t, .46, .72, 2, 2.4); // кнопка сама йде вниз на S1
    const wob = since < 900 ? Math.exp(-since / 230) * Math.sin(since / 38) * .028 : 0;
    bells.forEach((b, i) => {
      const isDay = i % 2 === 1;
      b.g.visible = isDay ? day > .004 : day < .996;
      b.g.position.x = bx; b.head.rotation.z = wob; b.head.position.x = wob * 1.2;
      b.button.position.y = -Math.max(auto, .11 * press);
      if (isDay) b.mats.forEach(m => { m.opacity = day; });
    });
    shadow.position.x = bx;
    for (let i = 0; i < 5; i++) {
      const a = .24 + .06 * i, r = lerp(1.6, 2 + i * .6, sm3(a, a + .62, t));
      setRing(rings[i], bx, r, (.8 - .15 * i) * sm3(a, a + .2, t) * (1 - sm3(1.15, 1.75, t)));
    }
    for (let i = 0; i < 2; i++) { const u = clamp((since - 80 - i * 160) / 900, 0, 1); setRing(rings[5 + i], bx, lerp(1.6, 4, 1 - (1 - u) * (1 - u)), u > 0 && u < 1 ? .85 * (1 - u) : 0); }
    /* клієнт: вилітає від дзвінка, на S2 піднімається */
    const in1 = sm3(.34, .92, t), up = sm3(1.14, 1.76, t), out = 1 - sm3(2.02, 2.3, t); // пузирі зникають ще вночі
    const e1 = 1 - (1 - in1) * (1 - in1) * (1 - in1);
    q1.position.set(lerp(lerp(.3, PH ? -.05 : -.15, e1), PH ? -.1 : -.4, up), lerp(lerp(2.25, 2.75, e1), PH ? 4.14 : 4, up), lerp(.1, -.3, up));
    q1.rotation.set(-.04, lerp(.12, .1, up), lerp(.02, .012, up)); q1.scale.setScalar(lerp(lerp(.3, PH ? 1 : 1.12, e1), PH ? 1 : .86, up));
    fade(q1, sm3(.34, .62, t) * out);
    const in2 = sm3(1.42, 1.94, t), e2 = 1 - (1 - in2) * (1 - in2) * (1 - in2);
    q2.position.set(PH ? 0 : lerp(.1, .2, e2), PH ? lerp(2.3, 2.76, e2) : lerp(2.3, 2.65, e2), .45); q2.rotation.set(-.03, PH ? -.05 : -.09, PH ? -.004 : -.008); q2.scale.setScalar(lerp(.4, PH ? 1 : 1.05, e2));
    fade(q2, sm3(1.42, 1.7, t) * out);
    /* ранковий листок «Нова заявка» */
    const c = sm3(2.55, 2.95, t), ec = 1 - (1 - c) * (1 - c);
    card.position.set(CARD.x + (1 - ec) * .5, CARD.y - (1 - ec) * .25, -1.3); card.rotation.set(-.1, -.14, .035 + (1 - ec) * .05);
    fade(card, c);
    const sh = CARD.y - CARD.h / 2 + .15;
    stick.visible = PH && c > .004; stick.material.opacity = c; stick.scale.y = sh / 1.3; stick.position.set(CARD.x + .15, sh / 2, -1.36);
    /* камера: центр стійки стає точно в (ox, oy) екрана */
    const k = clamp(Math.floor(t), 0, 2), el = lerp(EL[k], EL[k + 1], sm3(0, 1, t - k)) + mouse.y * .035;
    const az = mouse.x * .11 + (CAP ? 0 : .045 * Math.sin(it / 1700));
    const tan = Math.tan(cam.fov * Math.PI / 360), d = H / (2 * f.s * tan), ty = 1.2;
    cam.aspect = W / H;
    cam.position.set(d * Math.sin(az) * Math.cos(el), ty + d * Math.sin(el), d * Math.cos(az) * Math.cos(el)); cam.lookAt(0, ty, 0);
    cam.setViewOffset(W, H, W / 2 - f.ox, H / 2 - (f.oy - ty * f.s * Math.cos(el)), W, H);
  }

  await pause(); mark('size');
  measure(); setSize();
  /* прогрів: шейдери всіх предметів і текстури — одразу, інакше перша поява смикає прокрутку */
  apply(2.4, frameAt(2.4), LAY.W, LAY.H, 0);
  const hid = []; scene.traverse(n => { if (!n.visible) { hid.push(n); n.visible = true; } });
  [q1, q2, card].forEach(g => g.userData.m.forEach(m => { m.transparent = true; }));
  await pause(); mark('compile');
  try { await renderer.compileAsync(scene, cam); } catch (e) { renderer.compile(scene, cam); }
  for (const t of texts) { await pause(); mark('tex'); renderer.initTexture(t); }
    /* перший малюнок кожної частини окремо: відеокарта вантажить геометрію й програми невеликими порціями */
  const rt = new T.WebGLRenderTarget(8, 8), parts = scene.children.filter(o => !o.isLight);
  for (let i = 0; i < parts.length; i += 2) {
    await pause(); mark('warm' + i);
    parts.forEach((o, n) => { o.visible = n === i || n === i + 1; });
    renderer.setRenderTarget(rt); renderer.render(scene, cam); renderer.setRenderTarget(null);
  }
  parts.forEach(o => { o.visible = true; }); rt.dispose();
  hid.forEach(n => { n.visible = false; });
  removeEventListener('scroll', onSc); mark('ready');

  if (CAP) {
    dbg.capture = (k, ppu) => {
      const m = B[k], W = Math.round((m[1] - m[0]) * ppu), H = Math.round((m[2] - m[3]) * ppu);
      renderer.setPixelRatio(1); renderer.setSize(W, H, false);
      apply(k, { s: ppu, ox: -m[0] * ppu, oy: m[2] * ppu }, W, H, 0);
      renderer.render(scene, cam);
      return canvas.toDataURL('image/png');
    };
    dbg.mode = 'cap'; return;
  }

  if (HOVER) {
    addEventListener('pointermove', e => { if (e.pointerType && e.pointerType !== 'mouse') return; mouse.tx = clamp((e.clientX - LAY.W / 2) / (LAY.W / 2), -1, 1); mouse.ty = clamp((LAY.H / 2 - e.clientY) / (LAY.H / 2), -1, 1); lastAct = performance.now(); }, { passive: true });
    document.documentElement.addEventListener('pointerleave', () => { mouse.tx = mouse.ty = 0; });
  }
  let lastJ = -9, lastAct = performance.now(), born = lastAct, skip = 0, acc = 0, cnt = 0, slow = 0;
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
      const idle = !moving && !dirty && sway && ++skip % 2 === 0;
      if (!(moving || dirty || idle)) return;
      dirty = false;
      const f = frameAt(t);
      apply(t, f, LAY.W, LAY.H, now); place(t, f);
      renderer.render(scene, cam); dbg.frames++;
      if (first) { first = false; requestAnimationFrame(() => { CL.add('j-live'); dbg.poster = 'replaced'; }); }
      /* повільний пристрій: менша щільність пікселів */
      if (moving && !jumped && now - born > 3000 && dt < 50) { acc += dt; if (++cnt === 30) { slow = acc / 30 > 36 ? slow + 1 : 0; acc = cnt = 0; if (slow >= 3 && level < 2) { level++; slow = 0; dbg.level = level; setSize(); dirty = true; } } }
    }
  };
  /* перевірка перетинів (для тестів): чи входить плашка в дзвінок або в іншу плашку на стадії t */
  dbg.probe = t => {
    apply(t, frameAt(t), LAY.W, LAY.H, 0); scene.updateMatrixWorld(true);
    const radius = y => y < 0 || y > 1.8 ? 0 : y < .25 ? 1.585 : y < .42 ? 1.385 : y < 1.4 ? 1.3 * Math.pow(Math.cos(Math.asin((y - .42) / .98)), .86) : .26;
    let depth = 0; const boxes = [], v = new T.Vector3(), bx = bellX(t);
    [q1, q2, card].forEach(g => {
      const w = g.userData.w, h = g.userData.h;
      if (!g.visible) { boxes.push(null); return; }
      const box = new T.Box3();
      for (let i = 0; i <= 30; i++) for (let j = 0; j <= 30; j++) for (const z of [-.08, .08]) { v.set((i / 30 - .5) * w, (j / 30 - .5) * h, z).applyMatrix4(g.matrixWorld); box.expandByPoint(v); depth = Math.max(depth, radius(v.y) - Math.hypot(v.x - bx, v.z)); }
      boxes.push(box);
    });
    let pairs = 0;
    for (let a = 0; a < 3; a++) for (let b = a + 1; b < 3; b++) if (boxes[a] && boxes[b] && boxes[a].intersectsBox(boxes[b])) pairs++;
    return { depth, pairs };
  };
  /* прямокутники предметів і контур дзвінка на екрані (для перевірки, що текст на них не лягає); px за одиницю — для кеглю */
  dbg.screen = () => {
    const v = new T.Vector3(), W = LAY.W, H = LAY.H;
    scene.updateMatrixWorld(true); cam.updateMatrixWorld(true);
    const pr = () => { v.project(cam); return [(v.x + 1) / 2 * W, (1 - v.y) / 2 * H]; };
    const plateRect = g => {
      if (!g.visible || g.userData.m[1].opacity < .1) return null;
      const xs = [], ys = [], w = g.userData.w / 2, h = g.userData.h / 2;
      [[-w, -h], [w, -h], [w, h], [-w, h]].forEach(c => { v.set(c[0], c[1], .08).applyMatrix4(g.matrixWorld); const p = pr(); xs.push(p[0]); ys.push(p[1]); });
      const pxw = (Math.max(...xs) - Math.min(...xs)) / g.userData.w;
      return { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys), pxPerCanvas: pxw * g.userData.w / 1000 };
    };
    const pts = [];
    bells[0].g.parent && [bells[0], bells[1]].forEach((b, i) => { if (i && b.g.visible === false) return; b.g.traverse(o => { if (!o.isMesh) return; const a = o.geometry.attributes.position; for (let k = 0; k < a.count; k += 7) { v.fromBufferAttribute(a, k).applyMatrix4(o.matrixWorld); pts.push(pr()); } }); });
    return { q1: plateRect(q1), q2: plateRect(q2), card: plateRect(card), bell: pts };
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
  if (covered || Math.abs(tgt - J.js) > 1.2) J.js = tgt; // стрибок якорем: без «прольоту» крізь стадії
  else J.js += clamp((tgt - J.js) * (1 - Math.exp(-dt / 160)), -.08, .08);
  if (Math.abs(tgt - J.js) < 2e-4) J.js = tgt;
  if (J.js > DAWN_ON) J.up = true; else if (J.js < DAWN_OFF) J.up = false;
  if (jumped || covered) J.u = J.up ? 1 : 0; else J.u = clamp(J.u + (J.up ? dt : -dt * 1.6) / DAWN_MS, 0, 1);
  J.t = J.u > 0 ? 2 + J.u : tOf(J.js); dbg.t = +J.t.toFixed(3);
  jText(J.js, J.t, sy > hubTop - (LAY.head || 73) - 34);
  if (UI.btn) { const off = covered || J.js > 3.5; if (UI.btn.hidden !== off) UI.btn.hidden = off; }
  if (R) R.frame(now, dt, J.t, covered, jumped);
}
let stageH = 1, rzP = false;
function relayout() {
  measure(); stageH = stage.offsetHeight || innerHeight; UI.cache = ''; dirtyLay = true;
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
  if (LITE) { if (canvas) canvas.remove(); liteBoot(); return; }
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
