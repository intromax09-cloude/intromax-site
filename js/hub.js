/* ===========================================================================
   ХАБ: розділи-сторінки. Меню одне — у шапці (на телефоні за кнопкою «Меню»): посилання з data-tab відкривають свій розділ.
   Під розділом — посилання на наступний. Окремої панелі вкладок, рейки праворуч і списку в доку нема (23.12.2026): вони повторювали шапку.
   Без JS усі розділи лежать підряд. З JS неактивні — hidden="until-found":
   текст лишається в DOM, знаходиться Ctrl+F і відкриває свій розділ (beforematch).
   Якорі (#order, #cases, #faq …) пропускають подорож: миттєво до хабу, розділ, далі до блоку.
   =========================================================================== */
(function(){
  var root = document.documentElement, hub = document.getElementById('hub');
  if(!hub) return;
  var JOURNEY = root.classList.contains('j-on');
  var panelsEl = document.getElementById('hub-panels'), next = document.getElementById('hub-next');
  var links = [].slice.call(document.querySelectorAll('.navlinks [data-tab]')), all = [].slice.call(document.querySelectorAll('header [data-tab]'));
  var panels = {}, names = [];
  links.forEach(function(a){ var n = a.getAttribute('data-tab'); names.push(n); panels[n] = document.getElementById('tp-' + n); });
  var MAP = {services:'services', order:'order', cases:'cases', process:'process', terms:'process', faq:'faq', fit:'faq', reviews:'reviews'};
  var cur = null, inHub = false, inTabs = false;

  function hubTop(){ return hub.getBoundingClientRect().top + window.scrollY; }
  function mark(){
    all.forEach(function(a){ if(inTabs && a.getAttribute('data-tab') === cur) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); });
  }
  function follow(){
    if(!next) return;
    var vis = links.filter(function(a){ return !a.hidden; }), i = vis.map(function(a){ return a.getAttribute('data-tab'); }).indexOf(cur), a = vis[i + 1];
    next.hidden = !a;
    if(a){ next.setAttribute('href', '#' + a.getAttribute('data-tab')); next.querySelector('b').textContent = a.textContent.trim(); }
  }
  function show(n){
    if(!panels[n] || (cur === n && !panels[n].hidden)) return false;
    cur = n;
    names.forEach(function(k){ var p = panels[k]; if(k === n) p.removeAttribute('hidden'); else p.setAttribute('hidden', 'until-found'); });
    mark(); follow();
    /* 3D конструктора і сцена рахують розмір при першому показі */
    window.dispatchEvent(new Event('resize'));
    root.dispatchEvent(new CustomEvent('imx-tab', {detail:n}));
    return true;
  }
  names.forEach(function(n){ if(panels[n]) panels[n].addEventListener('beforematch', function(){ show(n); }); });
  /* скрипт вантажиться після заставки: якщо браузер уже сам розкрив прихований розділ (посилання на текст, якір, Ctrl+F),
     лишаємо відкритим його, а не перший */
  var found = names.filter(function(n){ var p = panels[n]; return p && n !== names[0] && p.parentNode === panelsEl && !p.hasAttribute('hidden'); })[0];
  show(found || names[0]);

  /* перехід до якоря. Інший розділ — одразу до його початку (він проявляється), той самий — плавно */
  function go(id, o){
    o = o || {};
    if(window.IMX_LENIS) window.IMX_LENIS.reset(); /* інерція колеса (js/motion.js) не перебиває перехід */
    if(id === 'top'){ window.scrollTo({top:0, behavior:'instant'}); return; }
    var n = MAP[id] || (/^case-/.test(id) ? 'cases' : null), changed = n ? show(n) : false;
    var el = id === 'hero-chat' || id === 'hub-h0' ? document.getElementById('hub-h0') : (/^case-/.test(id) ? document.getElementById('cases') : document.getElementById(id));
    if(!el) return;
    if(JOURNEY && id !== 'hero-chat' && id !== 'hub-h0'){ var ht = hubTop(); if(window.scrollY < ht - 2) window.scrollTo({top:ht, behavior:'instant'}); }
    el.scrollIntoView({behavior: o.instant || changed ? 'instant' : 'smooth', block:'start'});
  }
  window.IMX_GO = go;
  var KNOWN = /^(top|cta|hero-chat|hub-h0|services|order|cases|process|terms|faq|fit|reviews|partners|blog|case-[a-z]+)$/;
  document.addEventListener('click', function(e){
    var a = e.target.closest && e.target.closest('a[href^="#"]'); if(!a || e.defaultPrevented || a.hasAttribute('data-lead')) return;
    var id = a.getAttribute('href').slice(1); if(!KNOWN.test(id)) return;
    e.preventDefault();
    if(/^case-/.test(id)){ if(location.hash === '#' + id) go(id); else location.hash = id; return; } /* вікно кейсу відкриває його ж слухач hashchange */
    if(a.classList.contains('skip-anim') || a.classList.contains('j-skip') || a.classList.contains('skip-link')){ go(id, {instant:true}); var h0 = document.getElementById('hub-h0'); if(h0) h0.focus({preventScroll:true}); return; }
    go(id);
    if(MAP[id] && history.replaceState) try{ history.replaceState(null, '', '#' + id); }catch(_){}
  });
  window.addEventListener('hashchange', function(e){ if(/#case-[a-z]+$/.test(e.oldURL || '') && !/#case-/.test(location.hash)) return; /* закрили кейс: лишаємось на тому ж місці */ var id = location.hash.slice(1); if(id && id !== 'top' && KNOWN.test(id)){ go(id, {instant:true}); caseFocus(id); } });
  function caseFocus(id){ if(!/^case-/.test(id)) return; setTimeout(function(){ var ov = document.getElementById('case-overlay'), x = document.getElementById('case-modal-in'); if(ov && x && ov.classList.contains('open')) x.focus({preventScroll:true}); }, 80); }
  function ready(cb){ if(!root.classList.contains('intro-lock')) return cb(); setTimeout(function(){ ready(cb); }, 200); }
  var h0 = location.hash.slice(1);
  if(h0 && KNOWN.test(h0) && h0 !== 'top') ready(function(){ requestAnimationFrame(function(){
    go(h0, {instant:true}); caseFocus(h0);
    /* решта скриптів ще згортає списки й додає блоки вище: за мить стаємо на місце ще раз, якщо людина не почала гортати сама */
    var moved = false, stop = function(){ moved = true; };
    ['wheel', 'touchstart', 'keydown', 'pointerdown'].forEach(function(e){ window.addEventListener(e, stop, {once:true, passive:true}); });
    [300, 900].forEach(function(ms){ setTimeout(function(){ if(!moved && !/^case-/.test(h0)) go(h0, {instant:true}); }, ms); });
  }); });

  /* ---- активний пункт меню і кнопка заявки внизу екрана (телефон) ---- */
  var dock = document.getElementById('dock'), footer = document.querySelector('footer'), ticking = false;
  function update(){
    ticking = false;
    var vh = window.innerHeight, h = hub.getBoundingClientRect().top <= vh * 0.5;
    var r = panelsEl.getBoundingClientRect(), t = r.top <= vh * 0.5 && r.bottom > vh * 0.3; /* на чаті жоден розділ ще не відкрито: пункт меню підсвічуємо від розділів */
    if(h !== inHub){ inHub = h; root.classList.toggle('in-hub', h); }
    if(t !== inTabs){ inTabs = t; mark(); }
    if(dock) dock.classList.toggle('show', h && !(footer && footer.getBoundingClientRect().top < vh - 40));
  }
  window.addEventListener('scroll', function(){ if(!ticking){ ticking = true; requestAnimationFrame(update); } }, {passive:true});
  window.addEventListener('resize', update);
  /* відгуки можуть сховати свій пункт, коли публікувати ще нічого */
  if(window.MutationObserver) links.forEach(function(a){ new MutationObserver(follow).observe(a, {attributes:true, attributeFilter:['hidden']}); });
  update();
})();
