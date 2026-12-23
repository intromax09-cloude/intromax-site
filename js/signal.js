/* «СИГНАЛ»: великі бульбашки повідомлень на фоні розділів (.sg у розмітці, вигляд і місця — стилі #sys).
   Спливають один раз, коли розділ у кадрі, і знову — після зміни вкладки. Нове повідомлення в чаті — велика бульбашка відгукується.
   «Менше руху» — бульбашки стоять на місці, це робить CSS. */
/* ПЛАВНА ПОЯВА: блоки проявляються один раз, коли доїхали до екрана. Клас ставимо звідси: без JS і без IntersectionObserver усе видно одразу */
(function(){
  if(!('IntersectionObserver' in window) || matchMedia('(prefers-reduced-motion: reduce)').matches || /[?&]rm=1/.test(location.search)) return;
  var list = document.querySelectorAll('#hub .section-head,#hub .packs,#hub .cases,#hub .terms-grid,#hub .svc-cat,#hub .faq details,#hub .hub-next,#partners .wrap,#blog .wrap,footer .wrap');
  var io = new IntersectionObserver(function(en){
    var n = 0;
    en.forEach(function(e){
      if(!e.isIntersecting) return;
      e.target.style.setProperty('--sd', Math.min(n++, 5) * .05 + 's');
      e.target.classList.add('in'); io.unobserve(e.target);
    });
  }, {rootMargin:'0px 0px -4% 0px'});
  [].forEach.call(list, function(e){
    if(e.closest('.bloom') && !e.matches('details')) return;
    var r = e.getBoundingClientRect(); if(r.height && r.top < innerHeight && r.bottom > 0) return; /* уже на екрані: не ховаємо те, що людина читає */
    e.classList.add('soft'); io.observe(e);
  });
})();

(function(){
  var layers = [].slice.call(document.querySelectorAll('.sg'));
  if(!layers.length) return;
  if(!('IntersectionObserver' in window)){ layers.forEach(function(l){ l.classList.add('on'); }); return; }
  var io = new IntersectionObserver(function(en){
    en.forEach(function(e){ if(e.isIntersecting){ e.target.classList.add('on'); io.unobserve(e.target); } });
  }, {rootMargin:'0px 0px -18% 0px'});
  layers.forEach(function(l){ io.observe(l); });

  document.documentElement.addEventListener('imx-tab', function(e){
    var panel = document.getElementById('tp-' + e.detail);
    if(!panel) return;
    [].forEach.call(panel.querySelectorAll('.sg'), function(l){ l.classList.remove('on'); io.unobserve(l); io.observe(l); });
  });

  /* ---- АНТИСТРЕС: натиснув на бульбашку — вона пружно пливе у свій куток, сидить там краплею і виростає назад.
     Числа можна крутити на смак: */
  var STAY = 6000,   /* скільки мс сидить краплею */
      FLY = 560,     /* політ у куток, мс */
      GROW = 850,    /* виростає назад, мс */
      DROP = 40;     /* висота краплі, px */
  var hub = document.getElementById('hub'), calm = matchMedia('(prefers-reduced-motion: reduce)').matches || /[?&]rm=1/.test(location.search);
  var SPRING = 'cubic-bezier(.3,1.5,.5,1)', ST = new Map(), hov = null;
  /* усе, що читають або натискають, важливіше за бульбашку */
  var BUSY = 'a,button,input,textarea,select,label,summary,video,[role="button"],[role="dialog"],[tabindex="0"],#hero-chat,.svc,.pack,.sup,.case,.term,.kit-main,.kit-sum,.notfit,.review-card,.proc-panel,.proc-list,.price-block,.faq details,.niche';
  var T = function(m){ return 'translate(' + m.x.toFixed(1) + 'px,' + m.y.toFixed(1) + 'px) scale(' + m.s.toFixed(4) + ')'; };
  function now(b){ var c = getComputedStyle(b), m = new DOMMatrix(c.transform === 'none' ? '' : c.transform); return {x:m.e, y:m.f, s:m.a, o:+c.opacity}; }
  function onText(el, x, y){
    for(var n = el.firstChild; n; n = n.nextSibling){
      if(n.nodeType !== 3 || !n.nodeValue.trim()) continue;
      var r = document.createRange(); r.selectNodeContents(n);
      if([].some.call(r.getClientRects(), function(q){ return x >= q.left - 4 && x <= q.right + 4 && y >= q.top - 2 && y <= q.bottom + 2; })) return true;
    }
    return false;
  }
  function inside(b, x, y){
    var r = b.getBoundingClientRect(), small = ST.has(b) && ST.get(b).away, px = small ? Math.max(8, 22 - r.width / 2) : 0, py = small ? Math.max(8, 22 - r.height / 2) : 0;
    if(!r.width || x < r.left - px || x > r.right + px || y < r.top - py || y > r.bottom + py) return false;
    if(small) return true;
    var c = getComputedStyle(b), k = r.width / b.offsetWidth, left = x < (r.left + r.right) / 2, top = y < (r.top + r.bottom) / 2;
    var R = parseFloat(c['border' + (top ? 'Top' : 'Bottom') + (left ? 'Left' : 'Right') + 'Radius']) * k || 0;
    var dx = R - (left ? x - r.left : r.right - x), dy = R - (top ? y - r.top : r.bottom - y);
    return dx <= 0 || dy <= 0 || dx * dx + dy * dy <= R * R;
  }
  function hit(e){
    var t = e.target; if(!t || !t.closest || t.closest(BUSY) || onText(t, e.clientX, e.clientY)) return null;
    var sec = t.closest('section'), l = sec && sec.querySelector('.sg.on'); if(!l) return null;
    var q = l.querySelectorAll('b'); for(var i = q.length - 1; i >= 0; i--) if(inside(q[i], e.clientX, e.clientY)) return q[i];
    return null;
  }
  function run(b, frames, ms, easing, done){
    var s = ST.get(b), old = s.an; s.an = b.animate(frames, {duration:ms, easing:easing, fill:'forwards'}); if(old) old.cancel();
    var an = s.an; an.onfinish = function(){ if(s.an === an) done(); };
  }
  function fade(b, a, z, done){ run(b, [{transform:T(a), opacity:a.o}, {transform:T(a), opacity:0, offset:.5}, {transform:T(z), opacity:0, offset:.5}, {transform:T(z), opacity:1}], 260, 'linear', done); }
  function reset(b){ var s = ST.get(b); if(!s) return; clearTimeout(s.timer); s.an && s.an.cancel(); ST.delete(b); }
  function hide(b){
    var a = now(b), s = ST.get(b) || {}, w = b.offsetWidth, h = b.offsetHeight, l = b.closest('.sg'), i = b.parentNode, k = Math.max(.12, Math.min(.5, DROP / h));
    var ox = parseFloat(getComputedStyle(b).transformOrigin) > 1 ? 1 : 0, dw = w * k, x0 = i.offsetLeft + (ox ? w - dw : 0), x1 = Math.max(6, Math.min(l.clientWidth - dw - 6, x0));
    var y0 = i.offsetTop + h - h * k, y1 = Math.max(6, Math.min(l.clientHeight - h * k - 6, y0)), z = {x:x1 - x0, y:y1 - y0, s:k, o:1}; /* куток за краєм екрана — крапля лишається біля краю, щоб її було видно */
    clearTimeout(s.timer); s.away = true; ST.set(b, s); b.classList.remove('hov');
    var done = function(){ s.timer = setTimeout(function(){ show(b); }, STAY); };
    if(calm) return fade(b, a, z, done);
    run(b, [{transform:T(a), opacity:a.o, easing:'ease-out'}, {transform:T({x:a.x, y:a.y, s:a.s * .955}), opacity:1, offset:.16, easing:'cubic-bezier(.5,0,.2,1)'},
      {transform:T({x:z.x, y:z.y, s:k * .78}), opacity:1, offset:.74, easing:'ease-out'}, {transform:T({x:z.x, y:z.y, s:k * 1.12}), opacity:1, offset:.88, easing:'ease-in-out'}, {transform:T(z), opacity:1}], FLY, 'linear', done);
  }
  function show(b){
    var s = ST.get(b); if(!s) return; clearTimeout(s.timer); s.away = false;
    var a = now(b), z = {x:0, y:0, s:1, o:1}, done = function(){ reset(b); };
    if(calm) return fade(b, a, z, done);
    run(b, [{transform:T(a), opacity:a.o}, {transform:T(z), opacity:1}], GROW, SPRING, done);
  }
  if(hub && document.body.animate && window.DOMMatrix){
    hub.addEventListener('click', function(e){
      if(e.defaultPrevented || e.button) return; var sel = window.getSelection && getSelection(); if(sel && !sel.isCollapsed) return;
      var b = hit(e); if(!b) return;
      if(ST.has(b) && ST.get(b).away) show(b); else hide(b);
    });
    if(matchMedia('(hover:hover)').matches){
      var last = null, wait = false, point = function(){
        wait = false; var b = last && hit(last); if(b === hov) return;
        if(hov) hov.classList.remove('hov'); hov = b; hub.style.cursor = b ? 'pointer' : ''; if(b && !calm && !ST.has(b)) b.classList.add('hov');
      };
      hub.addEventListener('mousemove', function(e){ last = e; if(!wait){ wait = true; requestAnimationFrame(point); } }, {passive:true});
      hub.addEventListener('mouseleave', function(){ last = null; if(!wait){ wait = true; requestAnimationFrame(point); } });
    }
    /* розділ пішов з екрана або змінили розділ — усе як на початку */
    var away = new IntersectionObserver(function(en){ en.forEach(function(e){ if(!e.isIntersecting) [].forEach.call(e.target.querySelectorAll('b'), reset); }); });
    layers.forEach(function(l){ away.observe(l); });
    document.documentElement.addEventListener('imx-tab', function(){ ST.forEach(function(s, b){ reset(b); }); });
  }

  var body = document.querySelector('#hero-chat .chat-body'), big = document.querySelector('#hub-h0 .sg .a b');
  if(!body || !big || !big.animate || !window.MutationObserver || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  new MutationObserver(function(list){
    var msg = list.some(function(m){ return [].some.call(m.addedNodes, function(n){ return n.classList && n.classList.contains('bubble'); }); });
    if(msg && !ST.has(big) && big.parentNode.parentNode.classList.contains('on')) big.animate([{scale:1}, {scale:1.06}, {scale:1}], {duration:420, easing:'cubic-bezier(.3,1.5,.5,1)'});
  }).observe(body, {childList:true});
})();
