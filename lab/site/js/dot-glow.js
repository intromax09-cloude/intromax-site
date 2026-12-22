/* ТОЧКИ ПІД КУРСОРОМ. Полотно малює і саму сітку (замість .grain::before, клас dg-on), і підсвітку,
   тож точки збігаються за будь-якого масштабу екрана. Крок 30px, центри у (15+30i, 15+30j), маска як у .grain::before.
   Точки біля миші розгораються й гаснуть шлейфом. Колір — протилежний фону: на синьому фоні бурштин,
   у розділах з бурштиновим відтінком (.tint-amber) — бузковий. Лише миша; телефон і reduced-motion — вимкнено. */
(function(){
  var cv = document.getElementById('dot-glow');
  if (!cv || !cv.getContext) return;
  var mq = window.matchMedia('(hover:hover) and (pointer:fine) and (prefers-reduced-motion:no-preference)');
  if (!mq.matches) return;
  var ctx = cv.getContext('2d');
  var STEP = 30, OFF = 15, R = 170, DPR = 1;
  var AMBER = [242,169,60], PLUM = [176,160,255];
  var col = AMBER.slice(), target = AMBER;
  var mx = -9999, my = -9999, sx = -9999, sy = -9999, on = false, raf = 0;
  var energy = new Map();
  var base = document.createElement('canvas'), bctx = base.getContext('2d');
  function drawBase(){
    var w = innerWidth, h = innerHeight;
    base.width = cv.width; base.height = cv.height;
    bctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    bctx.fillStyle = 'rgba(238,233,219,.16)';
    bctx.beginPath();
    for (var x = OFF; x < w + STEP; x += STEP) for (var y = OFF; y < h + STEP; y += STEP){ bctx.moveTo(x + 1.15, y); bctx.arc(x, y, 1.15, 0, 6.2832); }
    bctx.fill();
    /* маска як у .grain::before: ellipse 85% 75% at 50% 42%, #000 20% → transparent 78% */
    bctx.globalCompositeOperation = 'destination-in';
    bctx.translate(w * 0.5, h * 0.42); bctx.scale(w * 0.85, h * 0.75);
    var g = bctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    g.addColorStop(0.2, '#000'); g.addColorStop(0.78, 'rgba(0,0,0,0)');
    bctx.fillStyle = g; bctx.fillRect(-2, -2, 4, 4);
    bctx.globalCompositeOperation = 'source-over';
  }
  function size(){
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    cv.width = Math.round(innerWidth * DPR); cv.height = Math.round(innerHeight * DPR);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    drawBase();
    if (!raf) raf = requestAnimationFrame(frame);
  }
  size(); addEventListener('resize', size);
  document.documentElement.classList.add('dg-on');
  function pickColor(){
    var el = document.elementFromPoint(mx, my);
    var sec = el && el.closest ? el.closest('section') : null;
    target = sec && sec.classList.contains('tint-amber') ? PLUM : AMBER;
  }
  var lastPick = 0;
  addEventListener('mousemove', function(e){
    mx = e.clientX; my = e.clientY;
    if (!on){ sx = mx; sy = my; on = true; }
    var t = performance.now();
    if (t - lastPick > 120){ lastPick = t; pickColor(); }
    if (!raf) raf = requestAnimationFrame(frame);
  }, {passive:true});
  addEventListener('scroll', function(){ if (on){ pickColor(); if (!raf) raf = requestAnimationFrame(frame); } }, {passive:true});
  document.addEventListener('mouseleave', function(){ on = false; if (!raf) raf = requestAnimationFrame(frame); });
  function frame(){
    raf = 0;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, cv.width, cv.height);
    ctx.drawImage(base, 0, 0);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    for (var k = 0; k < 3; k++) col[k] += (target[k] - col[k]) * 0.08;
    var c = Math.round(col[0]) + ',' + Math.round(col[1]) + ',' + Math.round(col[2]);
    var fresh = 0;
    if (on){
      sx += (mx - sx) * 0.22; sy += (my - sy) * 0.22;
      var i0 = Math.floor((sx - R - OFF) / STEP), i1 = Math.ceil((sx + R - OFF) / STEP);
      var j0 = Math.floor((sy - R - OFF) / STEP), j1 = Math.ceil((sy + R - OFF) / STEP);
      for (var i = i0; i <= i1; i++) for (var j = j0; j <= j1; j++){
        var dx = OFF + i * STEP - sx, dy = OFF + j * STEP - sy;
        var d = Math.sqrt(dx * dx + dy * dy);
        if (d > R) continue;
        var f = 1 - d / R; f = f * f * (3 - 2 * f);
        var key = i + ':' + j;
        if ((energy.get(key) || 0) < f) energy.set(key, f);
        fresh++;
      }
    }
    var alive = false;
    energy.forEach(function(e, key){
      var p = key.indexOf(':'), x = OFF + (+key.slice(0, p)) * STEP, y = OFF + (+key.slice(p + 1)) * STEP;
      if (e > 0.35){
        ctx.fillStyle = 'rgba(' + c + ',' + (e * 0.16).toFixed(3) + ')';
        ctx.beginPath(); ctx.arc(x, y, 2 + e * 5, 0, 6.2832); ctx.fill();
      }
      ctx.fillStyle = 'rgba(' + c + ',' + Math.min(1, e * 1.1).toFixed(3) + ')';
      ctx.beginPath(); ctx.arc(x, y, 1 + e * 1.6, 0, 6.2832); ctx.fill();
      e *= 0.93;
      if (e < 0.02) energy.delete(key); else { energy.set(key, e); alive = true; }
    });
    var moving = on && (Math.abs(mx - sx) > 0.3 || Math.abs(my - sy) > 0.3);
    var tinting = Math.abs(col[0] - target[0]) + Math.abs(col[1] - target[1]) + Math.abs(col[2] - target[2]) > 1;
    var steady = on && !moving && !tinting && energy.size <= fresh;
    if (!steady && (alive || moving || (on && tinting))) raf = requestAnimationFrame(frame);
  }
})();
