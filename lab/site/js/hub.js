/* ===========================================================================
   ХАБ: вкладки (role=tablist), переходи за якорями, рейка і док
   Без JS усі панелі лежать підряд. З JS неактивні панелі hidden="until-found":
   текст лишається в DOM, знаходиться Ctrl+F і відкриває свою вкладку (beforematch).
   Якорі (#order, #cases, #faq …) пропускають подорож: миттєво до хабу, вкладка, далі м'яко до секції.
   =========================================================================== */
(function(){
  var root = document.documentElement, hub = document.getElementById('hub');
  if(!hub) return;
  var JOURNEY = root.classList.contains('j-on');
  var bar = document.getElementById('hub-bar'), panelsEl = document.getElementById('hub-panels');
  var tabs = [].slice.call(hub.querySelectorAll('.hub-tabs [role="tab"]')), panels = {}, names = [];
  tabs.forEach(function(t){ var n = t.getAttribute('data-tab'); names.push(n); panels[n] = document.getElementById(t.getAttribute('aria-controls')); });
  var MAP = {services:'services', order:'order', routine:'order', cases:'cases', process:'process', terms:'process', faq:'faq', fit:'faq', reviews:'reviews'};
  var cur = null;

  function hubTop(){ return hub.getBoundingClientRect().top + window.scrollY; }
  function show(n){
    if(!panels[n] || (cur === n && !panels[n].hidden)) return;
    cur = n;
    tabs.forEach(function(t){
      var on = t.getAttribute('data-tab') === n; t.setAttribute('aria-selected', on ? 'true' : 'false'); t.tabIndex = on ? 0 : -1;
      /* на телефоні лента вкладок прокручується: активна — по центру */
      var st = t.parentNode;
      if(on && st.scrollWidth > st.clientWidth + 2) st.scrollTo({left: t.offsetLeft - (st.clientWidth - t.offsetWidth) / 2, behavior: 'smooth'});
    });
    names.forEach(function(k){ var p = panels[k]; if(k === n) p.removeAttribute('hidden'); else p.setAttribute('hidden', 'until-found'); });
    /* блоки з появою (.bloom) у прихованій вкладці не перетинали екран: показуємо одразу */
    [].forEach.call(panels[n].querySelectorAll('.bloom'), function(e){ e.classList.add('reveal'); });
    /* 3D конструктора і сцена рахують розмір при першому показі */
    window.dispatchEvent(new Event('resize'));
    root.dispatchEvent(new CustomEvent('imx-tab', {detail:n}));
  }
  names.forEach(function(n){ if(panels[n]) panels[n].addEventListener('beforematch', function(){ show(n); }); });
  var first = names.filter(function(n){ var t = tabs[names.indexOf(n)]; return !t.hidden; })[0] || names[0];
  /* скрипт вантажиться після заставки: якщо браузер уже сам розкрив приховану вкладку (посилання на текст, якір, Ctrl+F),
     лишаємо відкритою її, а не першу */
  var found = names.filter(function(n){ var p = panels[n]; return p && n !== first && p.parentNode === panelsEl && !p.hasAttribute('hidden'); })[0];
  show(found || first);

  function userTab(n){
    show(n);
    try{ history.replaceState(null, '', '#' + n); }catch(_){}
    var barH = bar ? bar.offsetHeight : 72, top = document.querySelector('header').offsetHeight + barH;
    var y = panelsEl.getBoundingClientRect().top + window.scrollY - top;
    if(window.scrollY > y) window.scrollTo({top:y, behavior:'instant'});
  }
  tabs.forEach(function(t, i){
    t.addEventListener('click', function(){ userTab(t.getAttribute('data-tab')); });
    t.addEventListener('keydown', function(e){
      var vis = tabs.filter(function(x){ return !x.hidden; }), k = vis.indexOf(t), nx = null;
      if(e.key === 'ArrowRight') nx = vis[(k + 1) % vis.length];
      else if(e.key === 'ArrowLeft') nx = vis[(k - 1 + vis.length) % vis.length];
      else if(e.key === 'Home') nx = vis[0];
      else if(e.key === 'End') nx = vis[vis.length - 1];
      if(nx){ e.preventDefault(); nx.focus(); userTab(nx.getAttribute('data-tab')); }
    });
  });

  /* переход к якорю */
  function go(id, o){
    o = o || {};
    if(id === 'top'){ window.scrollTo({top:0, behavior:'instant'}); return; }
    var n = MAP[id] || (/^case-/.test(id) ? 'cases' : null);
    if(n) show(n);
    var el = id === 'hero-chat' || id === 'hub-h0' ? document.getElementById('hub-h0') : (/^case-/.test(id) ? document.getElementById('cases') : document.getElementById(id));
    if(!el) return;
    if(JOURNEY && id !== 'hero-chat' && id !== 'hub-h0'){ var ht = hubTop(); if(window.scrollY < ht - 2) window.scrollTo({top:ht, behavior:'instant'}); }
    el.scrollIntoView({behavior: o.instant ? 'instant' : 'smooth', block:'start'});
  }
  window.IMX_GO = go;
  var KNOWN = /^(top|cta|hero-chat|hub-h0|services|order|routine|cases|process|terms|faq|fit|reviews|case-[a-z]+)$/;
  document.addEventListener('click', function(e){
    var a = e.target.closest && e.target.closest('a[href^="#"]'); if(!a || e.defaultPrevented) return;
    var id = a.getAttribute('href').slice(1); if(!KNOWN.test(id)) return;
    e.preventDefault();
    if(/^case-/.test(id)){ if(location.hash === '#' + id) go(id); else location.hash = id; return; } /* окно кейса открывает его же слушатель hashchange */
    if(a.classList.contains('skip-anim') || a.classList.contains('j-skip') || a.classList.contains('skip-link')){ go(id, {instant:true}); var h0 = document.getElementById('hub-h0'); if(h0) h0.focus({preventScroll:true}); return; }
    go(id);
    if(MAP[id] && history.replaceState) try{ history.replaceState(null, '', '#' + MAP[id]); }catch(_){}
  });
  window.addEventListener('hashchange', function(){ var id = location.hash.slice(1); if(id && id !== 'top' && KNOWN.test(id)){ go(id, {instant:true}); caseFocus(id); } });
  function caseFocus(id){ if(!/^case-/.test(id)) return; setTimeout(function(){ var ov = document.getElementById('case-overlay'), x = document.getElementById('case-x'); if(ov && x && ov.classList.contains('open')) x.focus({preventScroll:true}); }, 80); }
  function ready(cb){ if(!root.classList.contains('intro-lock')) return cb(); setTimeout(function(){ ready(cb); }, 200); }
  var h0 = location.hash.slice(1);
  if(h0 && KNOWN.test(h0) && h0 !== 'top') ready(function(){ requestAnimationFrame(function(){ go(h0, {instant:true}); caseFocus(h0); }); });

  /* ---- рейка (десктоп) і док (телефон): «Початок» + вкладки хабу ---- */
  var rail = document.getElementById('rail'), dock = document.getElementById('dock');
  var sheet = document.getElementById('dock-sheet'), veil = document.getElementById('dock-veil');
  var where = document.getElementById('dock-where'), nameEl = document.getElementById('dock-name');
  var ring = document.getElementById('dock-ring'), numEl = document.getElementById('dock-num');
  if(!rail || !dock) return;
  var SECTIONS = [['top', 'Початок']].concat(tabs.filter(function(t){ return !t.hidden; }).map(function(t){ return [t.getAttribute('data-tab'), t.textContent.trim()]; }));
  function pad(n){ return (n < 10 ? '0' : '') + n; }
  SECTIONS.forEach(function(s, i){
    rail.insertAdjacentHTML('beforeend', '<a href="#' + s[0] + '"><span>' + s[1] + '</span><i></i></a>');
    sheet.insertAdjacentHTML('beforeend', '<a href="#' + s[0] + '"><b>' + pad(i + 1) + '</b>' + s[1] + '<em>ви тут</em></a>');
  });
  var footer = document.querySelector('footer');
  function setSheet(open){
    sheet.classList.toggle('open', open); veil.classList.toggle('open', open);
    where.setAttribute('aria-expanded', open ? 'true' : 'false');
  }
  where.addEventListener('click', function(){ setSheet(!sheet.classList.contains('open')); });
  veil.addEventListener('click', function(){ setSheet(false); });
  sheet.addEventListener('click', function(e){ if(e.target.closest('a')) setSheet(false); });
  document.addEventListener('keydown', function(e){ if(e.key === 'Escape') setSheet(false); });
  var last = -2, ticking = false;
  function update(){
    ticking = false;
    var y = window.scrollY, vh = window.innerHeight;
    var inHub = hub.getBoundingClientRect().top <= vh * 0.5;
    root.classList.toggle('in-hub', inHub);
    var idx = inHub ? Math.max(0, SECTIONS.map(function(s){ return s[0]; }).indexOf(cur)) : 0;
    var max = document.documentElement.scrollHeight - vh;
    ring.style.setProperty('--p', max > 0 ? Math.min(100, y / max * 100).toFixed(1) : 0);
    var nearEnd = footer && footer.getBoundingClientRect().top < vh - 40;
    dock.classList.toggle('show', inHub && !nearEnd);
    if(nearEnd) setSheet(false);
    if(idx === last) return;
    last = idx;
    nameEl.textContent = SECTIONS[idx][1];
    numEl.textContent = pad(idx + 1);
    [rail, sheet].forEach(function(box){
      [].forEach.call(box.children, function(a, i){ a.classList.toggle('on', i === idx); a.classList.toggle('seen', i < idx); });
    });
  }
  window.addEventListener('scroll', function(){ if(!ticking){ ticking = true; requestAnimationFrame(update); } }, {passive:true});
  window.addEventListener('resize', update);
  root.addEventListener('imx-tab', function(){ last = -2; update(); });
  update();
})();
