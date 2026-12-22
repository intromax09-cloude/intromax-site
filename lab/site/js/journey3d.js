/* ===========================================================================
   3D-ИНТРО (сценарий A, 15.12.2026): одна хромированная лента из ribbon.glb идёт через 5 стадий и ведёт к предметам.
   Режимы (класс на <html>, ставит скрипт в <head>): j-on — сцена из GLB; j-rm — один статичный кадр ленты (без GLB, формула ленты ниже);
   j-svg и j-m — ни холста, ни GLB. Позы, камера, свет — из blender/stages.json (оси three.js).
   =========================================================================== */
const Q = new URLSearchParams(location.search);
const CL = document.documentElement.classList;
const MOBILE = matchMedia('(max-width:900px)').matches;
const PH = CL.contains('j-ph'), LITE = CL.contains('j-lite'); // телефон у портреті; слабкий телефон — постери замість WebGL
const CAP = Q.get('cap') === '1'; // зйомка постерів: без дрейфу, без деградації
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches || Q.get('rm') === '1';
const HOVER = matchMedia('(hover:hover)').matches && !MOBILE && !RM;
const DPR = CAP ? +(Q.get('dpr') || 2) : Math.min(devicePixelRatio || 1, 1.5);
const dbg = window.__imx = { MOBILE, PH, LITE, RM, level: 0, frames: 0, setSize: 0, setPR: 0, glb: 'none', poster: 'none' };
const V3D = '20261222'; // версія файлів 3d/ (GLB і постери кешуються на тиждень)

const TAU = Math.PI * 2;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const lerp = (a, b, t) => a + (b - a) * t;
const sm3 = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
const sm5 = x => { x = clamp(x, 0, 1); return x * x * x * (x * (x * 6 - 15) + 10); };

/* ---------- стадии: прокрутка j (экранов, 0…5) -> t (0…4: S0…S4). Плато нет: поза дрейфует по j ---------- */
const TICK_U = [.12, .28, .44, .6, .76, .9];
const TK = [[0, 0], [.15, 0], [.85, 1], [1.15, 1], [1.75, 2], [2.55, 2], [3.15, 3], [3.5, 3], [4, 4]];
const tOf = j => { if (j <= 0) return 0; for (let i = 1; i < TK.length; i++) if (j <= TK[i][0]) { const a = TK[i - 1], b = TK[i]; return a[1] + (b[1] - a[1]) * (j - a[0]) / (b[0] - a[0]); } return 4; };
const trap = (j, a, b, c, d) => j <= a ? 0 : j < b ? sm3(a, b, j) : j <= c ? 1 : j < d ? 1 - sm3(c, d, j) : 0;

/* ---------- сцена из stages.json ---------- */
const ST = {
  camZ: 9, fov: 22.007, frameW: 5.6, // вертикальный угол на 1440×900; при окне уже 1,6:1 ширина кадра держится 5,6, угол растёт
  ribbon: {
    A: { p: [1.2056, -0.0311, 0], q: [0.0908, 0.24654, 0.77812, 0.57053], s: 1 },
    B: { p: [1.4194, -0.0194, 0], q: [0.07963, 0.3597, 0.50225, 0.78232], s: 0.88 }
  },
  room: ['#232840', '#343b5e', '#414a74'], // низ, горизонт, верх
  panels: [['#ffffff', 4, 9, 2, 0, 9, 3], ['#f2a93c', 5, 2.4, 8, -9, 1, 3], ['#7f8bb5', 2.2, 1.6, 7, 9, 0, 2], ['#8f97b8', 1.5, 22, 14, 0, 0, 11.5],
    ['#eee9db', 3, 16, .3, 0, 2.5, 10], ['#eee9db', 3, 16, .3, 0, -2, 10], ['#eee9db', 3, 12, .3, 0, -6.5, 8], ['#8f97b8', 1, 3.5, 13, -10, 0, 7],
    ['#aab0c4', 1.1, 3.5, 13, 10, 2, 6], ['#565e80', 1.3, 16, 4, 0, -10, 3], ['#6a739c', .8, 9, 9, -9, -5, -5], ['#6a739c', .8, 9, 9, 9, -5, -5],
    ['#8f97b8', .7, 12, 5, 0, 9, -6], ['#565e80', .9, 14, 5, 0, -9, -6], ['#8f97b8', .9, 4, 12, 10, 2, -3], ['#aab0c4', 1, 9, 4, 7, 8, -2],
    ['#7f8bb5', .8, 4, 12, -10, -3, -3], ['#eee9db', 2.2, .8, 10, 11, -1, 2], ['#8f97b8', 1.2, 14, 7, 2, -7, -9], ['#eee9db', 2, 12, .5, 0, -8, -5],
    ['#7f8bb5', 1, 6, 14, -9, 0, -8], ['#f2a93c', 2.6, .7, 7, -7, -3, 8], ['#f2a93c', 1.8, 6, .5, 5, -7, 6]],
  exposure: .95
};
/* телефон (портрет): кадр тримається шириною 3,6 (а не 5,6), предмет стадії — по центру внизу, текст — зверху.
   Зсув і масштаб усієї сцени на стадіях S0…S4; між стадіями — плавно (sm5). */
const PHK = { x: [-1.2056, -1.5, 0, -1.2522, -1.4194], y: [-1.45, -1.15, -1.25, -1.2, -1.0], s: [1, .98, .7, 1.04, 1.12] };
const FW = PH ? 3.6 : ST.frameW;

/* лента по формуле (R = 1): та же, что в ribbon.glb на ключе loop. Заглушка до загрузки GLB и единственная лента в режиме j-rm */
const HW = .36, HT = .03, HC = .02;
function ribFrame(u) { // [центр, ширина w, нормаль n]
  const cu = Math.cos(u), su = Math.sin(u), th = 1.5 * u, ct = Math.cos(th), st = Math.sin(th);
  return [[cu, su, 0], [ct * cu, ct * su, st], [st * cu, st * su, -ct]];
}
function heroGeo(T) { // 360 сечений x 12 вершин; замыкание с переворотом профиля (k + 6)
  const S = 360, M = 12, pos = new Float32Array(S * M * 3), nor = new Float32Array(S * M * 3), prof = [], idx = new Uint16Array(S * M * 6);
  for (let k = 0; k < M; k++) { const c = k / 3 | 0, fi = (c * 90 + (k % 3) * 45) * Math.PI / 180, cs = Math.cos(fi), sn = Math.sin(fi); prof.push([(c === 0 || c === 3 ? 1 : -1) * (HW - HC) + HC * cs, (c < 2 ? 1 : -1) * (HT - HC) + HC * sn, cs, sn]); }
  for (let i = 0; i < S; i++) {
    const f = ribFrame(i / S * TAU), c = f[0], w = f[1], n = f[2];
    for (let k = 0; k < M; k++) { const q = prof[k], o = (i * M + k) * 3; for (let d = 0; d < 3; d++) { pos[o + d] = c[d] + q[0] * w[d] + q[1] * n[d]; nor[o + d] = q[2] * w[d] + q[3] * n[d]; } }
    const ni = (i + 1) % S, sh = ni ? 0 : M / 2;
    for (let k = 0; k < M; k++) {
      const k1 = (k + 1) % M, A = i * M + k, B = i * M + k1, Cc = ni * M + (k + sh) % M, D = ni * M + (k1 + sh) % M, o = (i * M + k) * 6;
      idx[o] = A; idx[o + 1] = B; idx[o + 2] = Cc; idx[o + 3] = B; idx[o + 4] = D; idx[o + 5] = Cc;
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('normal', new T.BufferAttribute(nor, 3)); g.setIndex(new T.BufferAttribute(idx, 1));
  g.boundingSphere = new T.Sphere(new T.Vector3(), 2);
  return g;
}
/* студия отражений: комната-градиент и светящиеся панели из stages.json (env) */
function heroEnv(T, renderer) {
  const s = new T.Scene(), g = new T.SphereGeometry(30, 32, 16), p = g.attributes.position, col = new Float32Array(p.count * 3), c = ST.room.map(h => new T.Color(h)), tmp = new T.Color();
  for (let i = 0; i < p.count; i++) { const y = p.getY(i) / 30; if (y < 0) tmp.copy(c[1]).lerp(c[0], -y); else tmp.copy(c[1]).lerp(c[2], y); col[i * 3] = tmp.r; col[i * 3 + 1] = tmp.g; col[i * 3 + 2] = tmp.b; }
  g.setAttribute('color', new T.BufferAttribute(col, 3));
  s.add(new T.Mesh(g, new T.MeshBasicMaterial({ vertexColors: true, side: T.BackSide, toneMapped: false })));
  ST.panels.forEach(q => { const m = new T.Mesh(new T.PlaneGeometry(q[2], q[3]), new T.MeshBasicMaterial({ color: new T.Color(q[0]).multiplyScalar(q[1]), side: T.DoubleSide, toneMapped: false })); m.position.set(q[4], q[5], q[6]); m.lookAt(0, 0, 0); s.add(m); });
  const pm = new T.PMREMGenerator(renderer), tex = pm.fromScene(s, .02).texture; pm.dispose(); g.dispose(); return tex;
}

/* ---------- запасной SVG (нет WebGL / saveData / ?mode=svg): две пересекающиеся обводки ленты, без анимации ---------- */
function heroSvg() {
  const host = document.getElementById('svg-fallback'); if (!host || host.firstChild) return;
  host.innerHTML = '<defs><linearGradient id="hg" gradientUnits="userSpaceOnUse" x1="-300" y1="-120" x2="300" y2="120"><stop offset="0" stop-color="#4b4e66"/><stop offset=".5" stop-color="#eee9db"/><stop offset="1" stop-color="#8a6a2c"/></linearGradient></defs><g fill="none" stroke="url(#hg)" opacity=".55" transform="rotate(-20)"><ellipse rx="276" ry="150" stroke-width="36"/><ellipse rx="262" ry="96" stroke-width="28" transform="rotate(-24)"/></g>';
}

/* ---------- старт ---------- */
const $ = id => document.getElementById(id);
const JM = ['j-on', 'j-rm', 'j-svg', 'j-m'].find(c => document.documentElement.classList.contains(c)) || 'j-m';
const LAY = { vw: document.documentElement.clientWidth, H: innerHeight };
const probe = document.createElement('div'); probe.style.cssText = 'position:fixed;left:0;top:0;width:0;height:100lvh;visibility:hidden;pointer-events:none';
document.body.appendChild(probe);
const measureLay = () => { LAY.vw = document.documentElement.clientWidth; LAY.H = probe.offsetHeight || innerHeight; };
measureLay();
const JT = JM === 'j-on' ? {
  hero: $('top'), t1: $('j-t1'), t2: $('j-t2'), t3: $('j-t3'), card: $('j-card'), hint: $('j-hint'), scrim: $('j-scrim'), skip: $('j-skip'),
  g: [0, 1, 2, 3, 4].map(k => document.querySelector('.j-bg .g' + k)), li: Array.from(document.querySelectorAll('#j-t3 p')),
  cache: new Map()
} : null;
/* текст и свечения стадий: чистая функция от сглаженного js (объект и заголовок не расходятся при рывке) */
function jSet(el, o, y, keepVis) {
  const k = ((o * 500) | 0) + ':' + (y | 0); if (JT.cache.get(el) === k) return; JT.cache.set(el, k);
  el.style.opacity = o < .002 ? 0 : o.toFixed(3); if (!keepVis) el.style.visibility = o < .01 ? 'hidden' : 'visible';
  el.style.transform = y ? 'translateY(' + y.toFixed(1) + 'px)' : '';
}
function jText(j) {
  const o0 = j <= .15 ? 1 : 1 - sm3(.15, .4, j), o1 = trap(j, .6, .85, 1.15, 1.35), o2 = trap(j, 1.5, 1.75, 2.55, 2.75), o3 = trap(j, 2.9, 3.15, 3.5, 3.7), oc = trap(j, 3.75, 4, 4.4, 4.7);
  const yy = (o, j0, j1) => j < j0 ? 24 * (1 - o) : j > j1 ? -24 * (1 - o) : 0;
  jSet(JT.hero, o0, yy(o0, .15, .15)); jSet(JT.t1, o1, yy(o1, .85, 1.15)); jSet(JT.t2, o2, yy(o2, 1.75, 2.55)); jSet(JT.t3, o3, yy(o3, 3.15, 3.5));
  JT.li.forEach((li, i) => { const su = 3 + .5 * TICK_U[i * 2] / 1.03, v = sm3(su - .04, su + .06, j); li.style.opacity = v.toFixed(3); });
  jSet(JT.card, oc, j > 4.4 ? -60 * (1 - oc) : 24 * (1 - oc), true); JT.card.classList.toggle('live', oc > .5);
  jSet(JT.hint, Math.max(o0, oc), 0);
  if (JT.skip) { const os = 1 - sm3(4.2, 4.6, j); jSet(JT.skip, os, 0); JT.skip.tabIndex = os < .5 ? -1 : 0; }
  const sc = Math.max(o0, oc * .9); jSet(JT.scrim, sc, 0);
  const g = [trap(j, -1, 0, .55, 1.0), trap(j, .5, 1.0, 1.4, 1.8), trap(j, 1.4, 1.9, 2.6, 3.0), trap(j, 2.7, 3.2, 3.6, 3.9), trap(j, 3.6, 4.0, 5, 6)];
  g.forEach((v, k) => { const e = JT.g[k]; if (e) jSet(e, v, 0); });
}

let R = null; // отрисовка (після завантаження three.js або постерів)
/* ---------- постери: кадри тієї ж сцени (знято з canvas, ?cap=1), WebP з прозорістю.
   j-on — постер S0 видно, доки не з'явився перший кадр WebGL; j-lite — п'ять постерів S0…S4 замість WebGL ---------- */
const POST = { el: $('j-post'), imgs: [] };
function posters(all) {
  if (!POST.el || POST.imgs.length) return;
  const kind = PH ? 'ph' : 'pc', n = all ? 5 : 1;
  const src = k => '3d/p-' + kind + '-' + k + '.webp?v=' + V3D;
  for (let k = 0; k < n; k++) {
    const im = new Image(); im.alt = ''; im.decoding = 'async'; im.dataset.k = k;
    im.onload = () => { im.classList.add('ok'); if (!k) dbg.poster = 'shown'; else dbg.poster = 'all:' + POST.imgs.filter(i => i.complete).length; };
    POST.el.appendChild(im); POST.imgs.push(im);
  }
  // S0 — одразу; S1…S4 — коли S0 уже на екрані і браузер вільний
  const rest = () => POST.imgs.forEach((im, k) => { if (k) im.src = src(k); });
  POST.imgs[0].addEventListener('load', () => { if (n > 1) (window.requestIdleCallback ? requestIdleCallback(rest, { timeout: 1200 }) : setTimeout(rest, 200)); }, { once: true });
  POST.imgs[0].src = src(0);
}
function liteBoot() {
  posters(true); dbg.mode = 'lite'; CL.add('j-live-lite');
  const wk = t => POST.imgs.map((im, k) => sm5(1 - Math.abs(t - k))); // вага стадії k
  let last = -1;
  R = {
    frame(now, dt, real, js, sy, covered) {
      if (covered || Math.abs(js - last) < 1e-4) return; last = js;
      const t = tOf(js), w = wk(t);
      POST.imgs.forEach((im, k) => { const o = w[k]; im.style.opacity = o < .003 ? 0 : o.toFixed(3); im.style.transform = o < .003 ? '' : 'translate3d(-50%,calc(-50% + ' + ((k - t) * 26).toFixed(1) + 'px),0) scale(' + (1 + .03 * (1 - o)).toFixed(4) + ')'; });
      dbg.frames++;
    }
  };
}
/* збій three.js / WebGL / GLB: телефон — на постери (та сама подорож), ПК — статичний SVG, як раніше */
function fallback() {
  const c = $('cloud');
  if (PH) { if (c) c.style.display = 'none'; CL.add('j-lite'); POST.imgs.forEach(i => i.remove()); POST.imgs.length = 0; liteBoot(); return; }
  heroSvg(); CL.remove('j-on', 'j-rm', 'j-live'); CL.add('j-svg');
}
async function boot() {
  const canvas = $('cloud');
  if (JM === 'j-m') { if (canvas) canvas.remove(); if (POST.el) POST.el.remove(); dbg.mode = 'none-phone'; return; }
  if (JM === 'j-svg') { heroSvg(); dbg.mode = 'svg'; return; }
  if (LITE) { if (canvas) canvas.remove(); liteBoot(); return; }
  if (!RM && !CAP) posters(false); // поки вантажиться three.js — постер S0
  const THREE = await window.IMX3D.load();
  dbg.importMs = Math.round(performance.now() - t0);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: DPR < 2, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(DPR); renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = ST.exposure;
  let vw = LAY.vw, H = LAY.H;
  const cam = new THREE.PerspectiveCamera(ST.fov, vw / H, .1, 60), scene = new THREE.Scene(), root = new THREE.Group(); scene.add(root);
  const env = heroEnv(THREE, renderer);
  function camFit() { const vH = Math.max(2 * ST.camZ * Math.tan(ST.fov * Math.PI / 360), FW / (vw / H)); cam.fov = 2 * Math.atan(vH / 2 / ST.camZ) * 180 / Math.PI; cam.aspect = vw / H; cam.position.set(0, 0, ST.camZ); cam.updateProjectionMatrix(); }
  function setSize() { renderer.setSize(vw, H, false); dbg.setSize++; camFit(); }
  setSize();

  /* лента: сначала по формуле (ключ loop), после загрузки GLB — из ribbon.glb; позы и свет те же, подмена незаметна */
  const chrome = new THREE.MeshPhysicalMaterial({ color: 0xaab0c4, metalness: 1, roughness: .14, clearcoat: .5, clearcoatRoughness: .08, envMapIntensity: .9, side: THREE.DoubleSide });
  chrome.envMap = env;
  const ribG = new THREE.Group(); root.add(ribG); // поза ленты (stages.json)
  let rib = new THREE.Mesh(heroGeo(THREE), chrome); rib.frustumCulled = false; ribG.add(rib);
  const pA = new THREE.Vector3(...ST.ribbon.A.p), pB = new THREE.Vector3(...ST.ribbon.B.p), qA = new THREE.Quaternion(...ST.ribbon.A.q), qB = new THREE.Quaternion(...ST.ribbon.B.q), qT = new THREE.Quaternion();
  try { await renderer.compileAsync(scene, cam); } catch (e) { renderer.compile(scene, cam); }
  renderer.render(scene, cam); dbg.warm = true;

  /* ---------- курсор (только мышь) ---------- */
  const mouse = { tx: 0, ty: 0, x: 0, y: 0, inside: false, px: 0, py: 0, last: 0 };
  dbg.mouse = mouse;
  if (HOVER) {
    addEventListener('pointermove', e => {
      if (e.pointerType && e.pointerType !== 'mouse') return;
      mouse.tx = clamp((e.clientX - vw / 2) / (vw / 2), -1, 1); mouse.ty = clamp((H / 2 - e.clientY) / (H / 2), -1, 1); mouse.inside = true; mouse.last = performance.now();
    }, { passive: true });
    document.documentElement.addEventListener('pointerleave', () => { mouse.inside = false; });
    addEventListener('blur', () => { mouse.inside = false; });
  }

  /* ---------- состояние ---------- */
  let dirty = true, level = 0, acc = 0, cnt = 0, slowN = 0, fastN = 0, blackout = 0, lastJ = -9, born = performance.now(), it = 0, skip = 0, lastAct = performance.now();
  const state = dbg.state = { t: 0, js: 0, sy: 0 };
  const DEG = Math.PI / 180;

  /* форма ленты: ключи loop (основа) → stem → path → frame → loop; в GLB влияния [loop, stem, path, frame], loop = основа без смещения */
  function shapeW(t) {
    if (t <= 1) return [sm5(t), 0, 0];
    if (t <= 2) { const e = sm5(t - 1); return [1 - e, e, 0]; }
    if (t <= 3) { const e = sm5(t - 2); return [0, 1 - e, e]; }
    return [0, 0, 1 - sm5(t - 3)];
  }
  function applyScene(js, t, rest) {
    // поза ленты: S0…S3 — A, к S4 плавно в B
    const e = rest ? 0 : sm5(t - 3);
    ribG.position.lerpVectors(pA, pB, e); qT.copy(qA).slerp(qB, e); ribG.quaternion.copy(qT); ribG.scale.setScalar(lerp(1, ST.ribbon.B.s, e));
    if (rib.morphTargetInfluences) { const w = rest ? [0, 0, 0] : shapeW(t); rib.morphTargetInfluences[0] = 0; rib.morphTargetInfluences[1] = w[0]; rib.morphTargetInfluences[2] = w[1]; rib.morphTargetInfluences[3] = w[2]; }
    // дрейф и курсор: наклон всей сцены
    if (PH) { // телефон: предмет стадії — по центру внизу кадру
      const k = clamp(Math.floor(t), 0, 3), f = sm5(t - k), K = PHK;
      root.position.set(lerp(K.x[k], K.x[k + 1], f) * lerp(K.s[k], K.s[k + 1], f), lerp(K.y[k], K.y[k + 1], f), 0); root.scale.setScalar(lerp(K.s[k], K.s[k + 1], f));
    }
    const drift = rest || level >= 4 || CAP ? 0 : 1, cx = rest ? 0 : mouse.px, cy = rest ? 0 : mouse.py;
    root.rotation.set(-.09 * cy + drift * .012 * Math.sin(TAU * it / 11000), .12 * cx + drift * (.05 * Math.sin(1.9 * js) + .02 * Math.sin(TAU * it / 14000)), 0);
    const br = rest || level >= 4 ? 0 : 1; // лёгкое «дыхание» камеры: ~1,4% высоты кадра
    cam.position.set(br * .05 * Math.sin(TAU * it / 9000), br * .035 * Math.sin(TAU * it / 7000 + 1), ST.camZ); cam.lookAt(0, 0, 0);
    if (props.ready) applyProps(js, t, rest);
    state.t = +t.toFixed(4); state.js = +js.toFixed(4);
  }
  /* ---------- предметы (phone / bubbles / capsule / window из GLB): появляются и уходят масштабом ---------- */
  const OBJ = { // stages.json: objects (pos, rot° Euler XYZ, scale)
    S1: { p: [1.4972, .3889, 0], r: [3, -17, -8], s: .92 }, A: { p: [-1.7811, -.63, 0], r: [2, 22, 9], s: .82 },
    B: { p: [1.7811, -.5367, 0], r: [2, -22, -9], s: .82 }, W: { p: [1.2522, .1867, 0], r: [4, -18, 0], s: 1 }
  };
  const props = { ready: false, slots: {}, pops: {}, bub: {}, seal: null, cap: null, glow: null, path: null };
  const mats = [chrome];
  const VX = new THREE.Vector3(1, 0, 0), qC = new THREE.Quaternion();
  const pop = (g, w) => { g.visible = w > .003; g.scale.setScalar(Math.max(w, .001)); };
  function slot(k) { // слот: сдвиг и поворот из stages.json, внутри — группа масштаба появления
    const o = OBJ[k], sl = new THREE.Group(), pg = new THREE.Group();
    sl.position.set(...o.p); sl.rotation.set(o.r[0] * DEG, o.r[1] * DEG, o.r[2] * DEG); sl.userData.y = o.p[1]; sl.add(pg); pg.visible = false;
    root.add(sl); props.slots[k] = sl; props.pops[k] = pg; return pg;
  }
  function applyProps(js, t, rest) {
    const sway = level < 4 && !rest ? 1 : 0, S = props.slots, P = props.pops;
    const w1 = rest ? 0 : sm3(0, 1, trap(t, .4, .95, 1.05, 1.5)), w2 = rest ? 0 : sm3(0, 1, trap(t, 1.45, 1.95, 2.05, 2.55)), w3 = rest ? 0 : sm3(0, 1, trap(t, 2.4, 2.95, 3.05, 3.5));
    const bob = (k, ph) => { if (S[k]) S[k].position.y = S[k].userData.y + sway * .025 * Math.sin(TAU * it / 5200 + ph); };
    if (P.S1) { pop(P.S1, w1 * OBJ.S1.s); bob('S1', 0); }
    if (P.A) { pop(P.A, w2 * OBJ.A.s); bob('A', 2); }
    if (P.B) { pop(P.B, w2 * OBJ.B.s); bob('B', 4); }
    if (P.W) { pop(P.W, w3 * OBJ.W.s); bob('W', 1); }
    // сообщения всплывают по очереди внутри телефона (на S1 три, на S2: слева два тёмных, справа янтарное)
    const bw = (w, i) => sm3(.3 + .15 * i, .55 + .15 * i, w);
    if (props.bub.S1) props.bub.S1.forEach((b, i) => pop(b, bw(w1, i)));
    if (props.bub.A) props.bub.A.forEach((b, i) => pop(b, bw(w2, i + 1)));
    if (props.bub.B) props.bub.B.forEach(b => pop(b, bw(w2, 2)));
    if (props.seal) pop(props.seal, w3 > 0 ? sm3(3.3, 3.6, js) : 0);
    // капсула едет по ленте от первого телефона ко второму, пока идёт текст стадии 2
    if (props.cap && props.path) {
      const u = sm3(1.78, 2.5, js), p = props.path, c = props.cap, k = lerp(.1, .85, u) * p.len;
      let i = 0; while (i < p.cum.length - 2 && p.cum[i + 1] < k) i++;
      const f = clamp((k - p.cum[i]) / Math.max(p.cum[i + 1] - p.cum[i], 1e-6), 0, 1), a = p.pts[i], b = p.pts[i + 1];
      c.position.set(lerp(a[0], b[0], f), lerp(a[1], b[1], f), lerp(a[2], b[2], f));
      c.quaternion.copy(qC.setFromUnitVectors(VX, p.tan[i])); c.rotateX(js * 3);
      pop(c, sm3(0, .5, w2)); props.glow.material.opacity = .55 * w2;
    }
  }
  function setLevel(l) {
    const old = level; level = dbg.level = l;
    if ((l >= 1) !== (old >= 1) || (l >= 3) !== (old >= 3)) { const pr = l >= 3 ? 1 : l >= 1 ? Math.min(DPR, 1.25) : DPR; renderer.setPixelRatio(pr); renderer.setSize(vw, H, false); dbg.setPR++; }
    mats.forEach(m => { if (m.isMeshPhysicalMaterial) m.clearcoat = l >= 2 ? 0 : (m.userData.cc == null ? .5 : m.userData.cc); });
    if (l >= 5) { mouse.px = mouse.py = 0; }
    dirty = true;
  }
  dbg.setLevel = setLevel;
  function relayout() { measureLay(); vw = LAY.vw; H = LAY.H; setSize(); dirty = true; if (RM) rmFrame(); }
  let rzP = false;
  addEventListener('resize', () => { if (rzP) return; rzP = true; requestAnimationFrame(() => { rzP = false; relayout(); }); });

  /* ---------- prefers-reduced-motion / ?rm=1: один статичный кадр ленты (по формуле, без GLB) ---------- */
  function rmFrame() { applyScene(0, 0, true); renderer.render(scene, cam); }
  if (RM) { dbg.mode = 'rm-static'; canvas.style.opacity = 1; dbg.renderer = renderer; dbg.canvas = canvas; dbg.renderNow = rmFrame; rmFrame(); return; }

  /* ---------- GLB: после первой отрисовки и простоя; пока не пришли (или не пришли вовсе) — лента по формуле ---------- */
  async function loadGLB() {
    try {
      /* GLB стиснуті meshopt + квантування (22.12: 903 → 253 КБ); декодер — 20 КБ з того ж CDN, що й three.js */
      const [{ GLTFLoader }, { MeshoptDecoder }] = await Promise.all([
        import('https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/loaders/GLTFLoader.js'),
        import('https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/libs/meshopt_decoder.module.js')]);
      const ld = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), get = n => ld.loadAsync('3d/' + n + '.glb?v=' + V3D);
      const g = await get('ribbon');
      const m = g.scene.getObjectByName('ribbon') || g.scene.children[0];
      /* квантування ховає масштаб і зсув у вузлі стрічки: переносимо їх разом із мешем у ribG */
      m.updateMatrix(); const mM = m.matrix.clone();
      m.material = chrome; m.frustumCulled = false; ribG.remove(rib); rib.geometry.dispose(); rib = m; ribG.add(rib); ribG.visible = true;
      dbg.glb = 'ribbon'; dirty = true;
      /* осевая линия ленты на ключе path (кольца 0…360 по 12 вершин): по ней едет капсула */
      const pos = m.geometry.attributes.position, d = m.geometry.morphAttributes.position[2], RN = 361, pts = [], tan = [], cum = [0];
      const cen = [], zl = new THREE.Vector3(0, 0, 1).applyQuaternion(qA.clone().invert()); // +z мира в осях ленты (поза S0…S3)
      for (let r = 0; r < RN; r++) { let x = 0, y = 0, z = 0; for (let k = 0; k < 12; k++) { const i = r * 12 + k; x += pos.getX(i) + d.getX(i); y += pos.getY(i) + d.getY(i); z += pos.getZ(i) + d.getZ(i); } cen.push(new THREE.Vector3(x / 12, y / 12, z / 12).applyMatrix4(mM)); }
      if (cen[0].clone().applyQuaternion(qA).x > cen[RN - 1].clone().applyQuaternion(qA).x) cen.reverse(); // слева направо
      for (let r = 0; r < RN; r++) {
        const a = cen[Math.max(r - 3, 0)], b = cen[Math.min(r + 3, RN - 1)]; tan.push(b.clone().sub(a).normalize());
        // капсулу поднимаем над лентой к зрителю: +z мира без составляющей вдоль ленты
        const up = zl.clone().addScaledVector(tan[r], -zl.dot(tan[r])).normalize();
        pts.push([cen[r].x + up.x * .13, cen[r].y + up.y * .13, cen[r].z + up.z * .13]);
        if (r) cum.push(cum[r - 1] + Math.hypot(pts[r][0] - pts[r - 1][0], pts[r][1] - pts[r - 1][1], pts[r][2] - pts[r - 1][2]));
      }
      props.path = { pts, tan, cum, len: cum[RN - 1] };
      const [ph, bu, ca, wi] = await Promise.all([get('phone'), get('bubbles'), get('capsule'), get('window')]);
      const envAll = o => o.traverse(n => { if (n.isMesh) { const ms = Array.isArray(n.material) ? n.material : [n.material]; ms.forEach(q => { q.envMap = env; q.envMapIntensity = q.name === 'chrome' ? .9 : 1; if (q.isMeshPhysicalMaterial) { q.userData.cc = q.clearcoat; mats.push(q); } }); } });
      [ph.scene, bu.scene, ca.scene, wi.scene].forEach(envAll);
      const bubble = n => bu.scene.getObjectByName(n).clone(true);
      const phoneIn = (k, names) => { const pg = slot(k), p = k === 'S1' ? ph.scene : ph.scene.clone(true); pg.add(p); props.bub[k] = names.map(n => { const b = bubble(n), g2 = new THREE.Group(); b.updateMatrixWorld(true); const c = new THREE.Box3().setFromObject(b).getCenter(new THREE.Vector3()); g2.add(b); g2.position.copy(c); b.position.sub(c); g2.visible = false; p.add(g2); return g2; }); }; // центр появи — центр рамки (після квантування вузол зміщений)
      phoneIn('S1', ['bubble_1', 'bubble_2_amber', 'bubble_3']); phoneIn('A', ['bubble_1', 'bubble_3']); phoneIn('B', ['bubble_2_amber']);
      const wg = slot('W'); wg.add(wi.scene); const seal = wi.scene.getObjectByName('seal'), sP = seal.parent;
      wi.scene.updateMatrixWorld(true); const sp = sP.worldToLocal(new THREE.Box3().setFromObject(seal).getCenter(new THREE.Vector3()));
      const sg = new THREE.Group(); sg.position.copy(sp); seal.position.sub(sp); sP.add(sg); sg.add(seal); props.seal = sg;
      ca.scene.visible = false; ribG.add(ca.scene); props.cap = ca.scene;
      const cv = document.createElement('canvas'); cv.width = cv.height = 64; const cx = cv.getContext('2d'), gr = cx.createRadialGradient(32, 32, 0, 32, 32, 32);
      gr.addColorStop(0, 'rgba(255,200,110,.9)'); gr.addColorStop(.4, 'rgba(242,169,60,.28)'); gr.addColorStop(1, 'rgba(242,169,60,0)'); cx.fillStyle = gr; cx.fillRect(0, 0, 64, 64);
      const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(cv), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0 })); glow.scale.setScalar(1.3); ca.scene.add(glow); props.glow = glow;
      /* шейдеры всех предметов собираем сразу (невидимые не компилируются), иначе первое появление даёт подвисание */
      const hid = []; scene.traverse(n => { if (!n.visible) { hid.push(n); n.visible = true; } });
      try { await renderer.compileAsync(scene, cam); } catch (e) { renderer.compile(scene, cam); }
      const rt = new THREE.WebGLRenderTarget(8, 8); renderer.setRenderTarget(rt); renderer.render(scene, cam); renderer.setRenderTarget(null); rt.dispose(); // загрузка геометрии в видеопамять вне экрана
      hid.forEach(n => { n.visible = false; });
      props.ready = true; dbg.glb = 'all'; dirty = true;
    } catch (e) {
      /* без предметов путешествие бессмысленно (формульная петля под текстами S1–S3): уходим в статичный режим, как при падении three.js */
      dbg.glb = 'failed'; console.warn('intro glb failed', e);
      R = null; fallback(); scrollTo({ top: 0, behavior: 'instant' });
    }
  }

  /* ---------- кадр ---------- */
  canvas.style.opacity = 1; dbg.mode = 'webgl'; dbg.renderer = renderer; dbg.canvas = canvas; born = performance.now();
  const noDeg = Q.get('fixed') === '1' || CAP;
  /* перший кадр WebGL на екрані — постер S0 тане (той самий кадр, підміна непомітна) */
  requestAnimationFrame(() => { CL.add('j-live'); dbg.poster = dbg.poster === 'shown' ? 'replaced' : 'skipped'; });
  /* зйомка постера: кадр стадії (js, t) без руху, PNG з прозорістю */
  if (CAP) dbg.capture = (js, t) => { applyScene(js, t, false); renderer.render(scene, cam); return canvas.toDataURL('image/png'); };
  R = {
    frame(now, dt, real, js, sy, covered, jumped) {
      if (jumped) { blackout = now + 1500; acc = 0; cnt = 0; }
      if (real && real < 250 && now - born > 3000 && now > blackout && !noDeg && !covered) {
        acc += real; cnt++;
        if (cnt === 30) {
          const avg = acc / 30; dbg.avgFrameMs = +avg.toFixed(1); acc = 0; cnt = 0;
          if (avg > 40 && level < 5) { fastN = 0; if (++slowN >= 3) { setLevel(level + 1); slowN = 0; } }
          else if (avg < 20) { slowN = 0; if (++fastN >= 2 && level > 0) { setLevel(level - 1); fastN = 0; } }
          else { slowN = 0; fastN = 0; }
        }
      }
      // под листом хаба и под окнами рендер стоит
      if (covered || document.documentElement.classList.contains('modal-lock')) { dbg.offFrames = (dbg.offFrames || 0) + 1; dirty = true; return; }
      let moving = Math.abs(js - lastJ) > 1e-4; lastJ = js;
      /* покачування — лише 6 с після останньої прокрутки або руху миші (правила v1, п. 14: автодвиження > 5 с зупиняється) */
      if (moving && (now - born) > 900) lastAct = now;
      if (mouse.last > lastAct) lastAct = mouse.last;
      const sway = level < 4 && !CAP && now - lastAct < 6000;
      if (sway) it += dt;
      if (HOVER) {
        const inside = mouse.inside && level < 5, k4 = 1 - Math.exp(-dt / 450), tx = inside ? mouse.tx : 0, ty = inside ? mouse.ty : 0, ox = mouse.px, oy = mouse.py;
        mouse.px += (tx - mouse.px) * k4; mouse.py += (ty - mouse.py) * k4;
        if (Math.abs(mouse.px - ox) > 1e-4 || Math.abs(mouse.py - oy) > 1e-4) moving = true;
      }
      if ((now - born) < 900) moving = true;
      // в покое сцена только покачивается: рисуем через кадр
      const idleSway = !moving && !dirty && sway && ++skip % 2 === 0;
      if (!(moving || dirty || idleSway)) return;
      dirty = false;
      applyScene(js, tOf(js), false);
      state.sy = Math.round(sy);
      renderer.render(scene, cam); dbg.frames++;
    }
  };
  dbg.renderNow = () => { applyScene(J.js, tOf(J.js), false); renderer.render(scene, cam); };
  requestAnimationFrame(() => (window.requestIdleCallback ? requestIdleCallback(loadGLB, { timeout: 1500 }) : setTimeout(loadGLB, 300)));
}

/* ---------- общий цикл: сглаженная координата путешествия js (τ 160 мс, шаг ≤ 0,08 за кадр), тексты и свечения от неё же ---------- */
const J = { js: 0 };
let lastT = 0, perfSy = 0;
function loop(now) {
  requestAnimationFrame(loop);
  if (document.hidden) { lastT = 0; return; }
  const dt = lastT ? Math.min(now - lastT, 50) : 16.7, real = lastT ? now - lastT : 0; lastT = now;
  const sy = scrollY, H = LAY.H, hubTop = 5 * H, tgt = clamp(sy / H, 0, 5);
  const jumped = Math.abs(sy - perfSy) > 400; perfSy = sy;
  const covered = sy >= hubTop - 1; // хаб закрыл вьюпорт
  let d = (tgt - J.js) * (1 - Math.exp(-dt / 160));
  if (covered || Math.abs(tgt - J.js) > 1.2) J.js = tgt; // скачок якорем / под листом: без «пролёта через формы»
  else J.js += clamp(d, -.08, .08);
  if (JT) jText(J.js);
  if (R) R.frame(now, dt, real, J.js, sy, covered, jumped);
}

// LCP — текст: three.js грузится после первой отрисовки, снятия заставки и простоя (через общий IMX3D.load), GLB — после первого кадра сцены
const t0 = performance.now();
if (JT && PH && JT.hint) JT.hint.textContent = 'Гортайте далі';
if (JT) { requestAnimationFrame(loop); JT.card.addEventListener('focusin', () => { if (scrollY < LAY.H * 3.9) scrollTo({ top: LAY.H * 4.05, behavior: 'instant' }); }); }
/* порог MOBILE (≤900) пересечён в любую сторону: режим считается один раз, поэтому один перезапуск страницы (с защитой от цикла) */
const reMode = () => { try { if (Date.now() - (+sessionStorage.getItem('imxRl') || 0) < 5000) return; sessionStorage.setItem('imxRl', Date.now()); } catch (e) {} location.reload(); };
matchMedia('(max-width:900px)').addEventListener('change', reMode);
/* телефон повернули: портрет — подорож, альбом — без неї. Саме поворот екрана, не media orientation: клавіатура чату теж робить вікно «альбомним» */
if (MOBILE && screen.orientation) screen.orientation.addEventListener('change', reMode);
requestAnimationFrame(() => requestAnimationFrame(() => {
  boot().catch(e => { console.error('cloud boot failed', e); fallback(); });
}));
