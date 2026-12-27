/* ===========================================================================
   КОНСТРУКТОР КОМПЛЕКТУ
   Гортаєте послуги (3D-моделі в одному canvas), додаєте потрібні —
   ціна, строк і знижка рахуються на місці. Three.js підвантажується лише
   тоді, коли секція поруч з екраном; без WebGL лишається іконка.
   =========================================================================== */
(function(){
  var root = document.getElementById('kit');
  if(!root) return;

  /* ціни — ті самі, що в секціях «Послуги» та «Ціни» */
  var ITEMS = [
    {k:'ig-bot', n:'Direct bot', lo:70, hi:140, flo:100, fhi:200, term:'2–3 days', extra:'+ from $10/mo',
      d:'Answers frequent questions, shows prices and saves the contact while your hands are busy.',
      ico:'<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.2" cy="6.8" r="1"/>'},
    {k:'tg-bot', n:'Telegram bot', lo:70, hi:130, flo:100, fhi:180, term:'2–3 days', extra:'or from +$40 on top of a Direct bot', fextra:'or from +$50 on top of a Direct bot',
      d:'Menu, price list, booking and broadcasts to your customer base with no risk of a ban. Leads arrive in your work chat.',
      ico:'<path d="M21 4.5 3.5 11l5 1.8L19 6.8l-7.8 7.3.4 5 2.6-3.3 4.2 3.1z"/>'},
    {k:'ai-agent', n:'AI agent', lo:180, hi:280, flo:250, fhi:400, term:'1–2 weeks', extra:'+ $40/mo',
      d:'Understands natural language and voice notes with typos. Answers from your price list, and hands over what it does not know to you.',
      ico:'<rect x="4" y="7" width="16" height="12" rx="4"/><path d="M12 3v4M9 13h.01M15 13h.01M9.5 16.5h5"/>'},
    {k:'site', n:'One-page website', lo:70, hi:140, flo:100, fhi:200, term:'up to a week', extra:'+ from $10/mo',
      d:'Services, prices, answers to questions and a request form that arrives in your Telegram.',
      ico:'<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M3 9h18M7 6.5h.01M10 6.5h.01"/>'},
    {k:'site-pro', n:'Extended website / shop', lo:140, hi:250, flo:200, fhi:350, term:'1–2 weeks', extra:'+ from $20/mo',
      d:'A catalogue or shop with a cart and payment, separate forms for each service, booking with confirmation and basic SEO.',
      ico:'<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M3 9h18M7.5 13h4M7.5 16.5h9M14.5 13h2"/>'},
    {k:'automation', n:'Process automation', lo:70, hi:200, flo:100, fhi:300, term:'from 1 day', extra:'per scenario',
      d:'The lead lands in a CRM, spreadsheet or status board by itself, you get a notification, the customer gets a reminder a day ahead.',
      ico:'<circle cx="6" cy="6" r="2.5"/><circle cx="18" cy="18" r="2.5"/><circle cx="6" cy="18" r="2.5"/><path d="M8.5 6h5a4 4 0 0 1 4 4v5.5M6 8.5v7"/>'},
    {k:'tma', n:'Telegram Mini App', lo:180, hi:280, flo:250, fhi:400, term:'2–3 weeks', extra:'+ from $20/mo',
      d:'An app inside Telegram: booking, a catalogue with a cart and payment, a customer account with bonuses, an owner panel.',
      ico:'<rect x="7" y="2.5" width="10" height="19" rx="2.5"/><path d="M10.5 5h3M9.5 13l5-2.2-2.2 5-0.6-2.2z"/>'},
    {k:'support', n:'Support of an existing solution', direct:true, price:'$10–50 / mo', term:'monthly, optional',
      d:'Edits to scripts and texts, keeping an eye on platform updates and a reply from us within 4 hours.',
      ico:'<circle cx="12" cy="12" r="3.2"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1"/>'}
  ];
  /* lo/hi — ціни запуску, flo/fhi — звичайні. Після завершення акції конструктор рахує за звичайними */
  var PROMO = !!window.IMX_PROMO;
  if(!PROMO) ITEMS.forEach(function(it){
    if(it.flo){ it.lo = it.flo; it.hi = it.fhi; }
    if(it.fextra) it.extra = it.fextra;
  });
  /* пакети з розділу «Послуги» (23.12.2026): набір збігся з пакетом або входить у нього — ціна пакета, а не сума послуг */
  var PACKS = [
    {k:'pack-comfort', n:'Comfort', set:['site-pro','tg-bot','automation'], lo:130, flo:185, term:'1–2 weeks'},
    {k:'pack-full', n:'Full', set:['site-pro','ai-agent','tg-bot','automation'], lo:241, flo:331, term:'2–3 weeks'},
    {k:'pack-base', n:'Basic', set:['site'], lo:67, flo:100, term:'up to a week'}
  ];
  var N = ITEMS.length, cur = 0, picked = {};

  var $ = function(id){ return document.getElementById(id); };
  var tabs = $('kit-tabs'), stage = $('kit-stage'), dots = $('kit-dots'), fallback = $('kit-fallback');
  var elTitle = $('kit-title'), elDesc = $('kit-desc'), elPrice = $('kit-price'), elTerm = $('kit-term');
  var btnAdd = $('kit-add'), btnPrev = $('kit-prev'), btnNext = $('kit-next'), btnGo = $('kit-go');
  var elList = $('kit-list'), elTotal = $('kit-total'), elWas = $('kit-was'), elSave = $('kit-save');

  ITEMS.forEach(function(it, i){
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'chip'; b.textContent = it.n;
    b.addEventListener('click', function(){ go(i); });
    tabs.appendChild(b);
    dots.appendChild(document.createElement('i'));
  });

  function round10(x){ return Math.round(x / 10) * 10; }
  /* ціна у валюті сторінки: таблиця в доларах, українська версія — гривня (див. «ЦІНИ ЗА МОВОЮ») */
  function showPrice(x){ return window.IMX_MONEY(x); }
  function keys(){ return ITEMS.filter(function(it){ return picked[it.k]; }); }

  /* знижка росте з кількістю послуг: 2 — до 15%, далі +5% за кожну наступну (3 — 20%, 4 — 25%, 5 — 30%). */
  function calc(){
    var r = sumUp(keys());
    if(!r) return r;
    var ks = keys().map(function(it){ return it.k; }), best = null;
    PACKS.forEach(function(p){
      var price = PROMO ? p.lo : p.flo;
      var rest = keys().filter(function(it){ return p.set.indexOf(it.k) < 0; }), inside = p.set.every(function(k){ return ks.indexOf(k) >= 0; });
      if(!rest.length && inside && r.n > 1) best = {p:p, lo:price, was:p.flo, how:'same'};
      if(best && best.how === 'same') return;
      if(!rest.length && price < r.lo && (!best || price < best.lo)) best = {p:p, lo:price, was:p.flo, how:'part'};
      if(rest.length && inside && r.n > 2){
        var off = PROMO ? .9 : 1 - r.pct / 100, add = 0, was = 0;
        rest.forEach(function(it){ add += it.lo; was += it.flo || it.lo; });
        var lo = price + round10(add * off);
        if(lo < r.lo && (!best || lo < best.lo)) best = {p:p, lo:lo, was:p.flo + was, how:'plus'};
      }
    });
    if(!best) return r;
    if(r.n === 1){ r.hint = best; return r; } /* одна послуга лишається за своєю ціною з прайсу, поруч — підказка про пакет */
    r.lo = best.lo; r.wasLo = best.was; r.pack = best.p.n; r.packKey = best.p.k; r.how = best.how;
    if(best.how === 'same') r.term = best.p.term;
    return r;
  }
  function sumUp(sel){
    var n = sel.length;
    if(!n) return null;
    var lo = 0, hi = 0, flo = 0, fhi = 0;
    sel.forEach(function(it){ lo += it.lo; hi += it.hi; flo += it.flo || it.lo; fhi += it.fhi || it.hi; });
    var r = {n:n, lo:lo, hi:hi, wasLo:PROMO ? flo : lo, wasHi:PROMO ? fhi : hi, pct:0, term:sel[0].term};
    if(n === 1) return r;
    var has = function(k){ return !!picked[k]; };
    var heavy = has('ai-agent') || has('site-pro') || has('tma');
    r.term = heavy ? '2–3 weeks' : (n === 2 ? '4–6 days' : '1–2 weeks');
    if(n === 2 && has('ig-bot') && has('tg-bot')){
      /* Telegram як доповнення до бота в Direct — окрема ціна, без відсотка */
      r.term = '3–5 days';
      if(PROMO){ r.lo = 110; r.hi = 200; r.note = 'Telegram on top of a Direct bot: from +$40'; }
      else { r.lo = 150; r.hi = 280; r.note = 'Telegram bot on top of a Direct bot: from +$50'; }
      return r;
    }
    if(PROMO){
      /* до 31 грудня: ціни запуску на кожну послугу і ще 10% за дві й більше */
      r.pct = 10;
      r.lo = round10(lo * 0.9); r.hi = round10(hi * 0.9);
      return r;
    }
    r.pct = Math.min(30, 15 + (n - 2) * 5);
    r.lo = round10(lo * (1 - r.pct / 100));
    r.hi = round10(hi * (1 - r.pct / 100));
    return r;
  }

  function packText(r){
    if(r.hint) return 'the “' + r.hint.p.n + '” package with this service: from ' + showPrice(r.hint.lo);
    if(!r.pack) return '';
    if(r.how === 'part') return 'cheaper as the “' + r.pack + '” package: it has these services and more';
    if(r.how === 'plus') return 'the “' + r.pack + '” package plus the other services at a discount';
    return PROMO ? 'price of the “' + r.pack + '” package until 31 December' : 'price of the “' + r.pack + '»';
  }

  function renderSum(){
    var sel = keys(), r = calc();
    elList.innerHTML = '';
    sel.forEach(function(it){
      var li = document.createElement('li');
      li.innerHTML = it.n + '<span>from ' + showPrice(it.lo) + '</span>';
      var x = document.createElement('button');
      x.type = 'button'; x.setAttribute('aria-label', 'Remove: ' + it.n); x.innerHTML = '&times;';
      x.addEventListener('click', function(){ toggle(it.k); });
      li.appendChild(x);
      elList.appendChild(li);
    });
    if(!r){
      elTotal.textContent = showPrice(0);
      elWas.textContent = 'Add the first service and the price will appear here.';
      elSave.hidden = true;
      btnGo.disabled = true; btnGo.removeAttribute('data-lead'); btnGo.removeAttribute('data-items');
      return;
    }
    elTotal.textContent = 'from ' + showPrice(r.lo);
    if(PROMO){
      elWas.innerHTML = 'regular price <s>from ' + showPrice(r.wasLo) + '</s> · launch in ' + r.term;
      elSave.textContent = r.note || packText(r) || (r.pct ? 'launch price and another −' + r.pct + '% for the set' : 'launch price until 31 December');
      elSave.hidden = false;
    } else if(r.pack || r.hint){
      elWas.textContent = 'launch in ' + r.term;
      elSave.textContent = packText(r); elSave.hidden = false;
    } else if(r.pct){
      elWas.innerHTML = 'separately it would be <s>from ' + showPrice(r.wasLo) + '</s> · launch in ' + r.term;
      elSave.textContent = 'save up to ' + r.pct + '%'; elSave.hidden = false;
    } else {
      elWas.textContent = (r.note ? r.note + ' · ' : '') + 'launch in ' + r.term;
      elSave.hidden = true;
    }
    btnGo.disabled = false;
    if(r.n === 1 || r.how === 'same'){
      btnGo.setAttribute('data-lead', r.how === 'same' ? r.packKey : sel[0].k); btnGo.removeAttribute('data-items');
    } else {
      btnGo.setAttribute('data-lead', 'pack-custom');
      btnGo.setAttribute('data-items', sel.map(function(it){ return it.n; }).join('|'));
    }
  }

  function renderInfo(){
    var it = ITEMS[cur];
    elTitle.textContent = it.n;
    elDesc.textContent = it.d;
    if(it.direct) elPrice.textContent = it.price;
    else if(PROMO) elPrice.innerHTML = '<s>from ' + showPrice(it.flo) + '</s>from ' + showPrice(it.lo);
    else elPrice.textContent = 'from ' + showPrice(it.lo);
    elTerm.textContent = (it.extra ? it.extra + ' · ' : '') + (it.direct ? it.term : 'launch in ' + it.term);
    fallback.innerHTML = '<svg viewBox="0 0 24 24">' + it.ico + '</svg>';
    if(it.direct){
      btnAdd.textContent = 'Request support';
      btnAdd.classList.remove('on'); btnAdd.setAttribute('data-lead', 'support');
    } else {
      btnAdd.removeAttribute('data-lead');
      btnAdd.classList.toggle('on', !!picked[it.k]);
      btnAdd.textContent = picked[it.k] ? '✓ In the set — remove' : 'Add to the set';
    }
    [].forEach.call(tabs.children, function(b, i){
      b.classList.toggle('on', i === cur);
      b.classList.toggle('picked', !!picked[ITEMS[i].k]);
    });
    [].forEach.call(dots.children, function(d, i){ d.classList.toggle('on', i === cur); });
    btnPrev.disabled = cur === 0; btnNext.disabled = cur === N - 1;
  }

  function go(i){
    cur = Math.max(0, Math.min(N - 1, i));
    renderInfo();
    var b = tabs.children[cur];
    tabs.scrollTo({left: b.offsetLeft - (tabs.clientWidth - b.offsetWidth) / 2, behavior:'smooth'});
  }

  function toggle(k){
    picked[k] = !picked[k];
    if(picked[k]){ fx.jump = 1; fx.spin = 10; }
    /* візитка і розширений сайт — один сайт, тож лишається останній обраний */
    if(picked[k] && k === 'site') picked['site-pro'] = false;
    if(picked[k] && k === 'site-pro') picked['site'] = false;
    renderInfo(); renderSum();
  }

  /* чат-бот у першому екрані рахує набір тією самою формулою і може передати його сюди */
  window.IMX_KIT = {
    items: function(){ return ITEMS.filter(function(it){ return !it.direct; }).map(function(it){ return {k:it.k, n:it.n}; }); },
    quote: function(list){
      var keep = picked; picked = {};
      list.forEach(function(k){ picked[k] = true; });
      var r = calc(); picked = keep; return r;
    },
    set: function(list){
      picked = {};
      list.forEach(function(k){ picked[k] = true; });
      var first = 0;
      ITEMS.some(function(it, i){ if(picked[it.k]){ first = i; return true; } });
      go(first); renderSum();
    }
  };

  btnAdd.addEventListener('click', function(){ if(!ITEMS[cur].direct) toggle(ITEMS[cur].k); });
  btnPrev.addEventListener('click', function(e){ e.stopPropagation(); go(cur - 1); });
  btnNext.addEventListener('click', function(e){ e.stopPropagation(); go(cur + 1); });
  stage.addEventListener('keydown', function(e){
    if(e.key === 'ArrowLeft') go(cur - 1);
    if(e.key === 'ArrowRight') go(cur + 1);
  });

  /* свайп: тягнете модель — ряд їде за пальцем, відпустили — доводка до сусідньої */
  var drag = 0, startX = null, fx = {spin:0, jump:0};
  stage.addEventListener('pointerdown', function(e){
    if(e.target.closest('.kit-arrow')) return;
    startX = e.clientX; stage.classList.add('drag');
    try{ stage.setPointerCapture(e.pointerId); }catch(_){}
  });
  stage.addEventListener('pointermove', function(e){
    if(startX === null) return;
    drag = (e.clientX - startX) / stage.clientWidth;
  });
  function endDrag(){
    if(startX === null) return;
    if(drag < -0.12) go(cur + 1); else if(drag > 0.12) go(cur - 1);
    else if(Math.abs(drag) < 0.02) fx.spin = 14; /* торкнулись моделі — вона розкручується */
    drag = 0; startX = null; stage.classList.remove('drag');
  }
  stage.addEventListener('pointerup', endDrag);
  stage.addEventListener('pointercancel', endDrag);

  renderInfo(); renderSum();

  /* ---------------- 3D ---------------- */
  var reduced = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var started = false;
  var no3d = window.matchMedia && (matchMedia('(max-width:900px)').matches || matchMedia('(pointer:coarse)').matches);

  function start(){
    if(started || no3d) return; started = true;
    window.IMX3D.load()
      .then(function(T){ init3d(T); })
      .catch(function(){ /* лишається іконка */ });
  }
  if('IntersectionObserver' in window){
    var io = new IntersectionObserver(function(en){
      if(en[0].isIntersecting){ io.disconnect(); start(); }
    }, {rootMargin:(window.IMX3D.phone() ? '300px' : '600px') + ' 0px'});
    io.observe(stage);
  } else { start(); }

  function init3d(T){
    var canvas = $('kit-canvas');
    var renderer;
    try{ renderer = new T.WebGLRenderer({canvas:canvas, antialias:true, alpha:true}); }
    catch(_){ return; }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, window.IMX3D.phone() ? 1.5 : 1.75));

    var scene = new T.Scene();
    window.IMX3D.stage(T, renderer, scene);
    var cam = new T.PerspectiveCamera(32, 1, 0.1, 60);
    cam.position.set(0, 0.15, 7.4);
    scene.add(new T.HemisphereLight(0xfff4e0, 0x1b1d29, 0.3));
    var key = new T.DirectionalLight(0xffffff, 1.3); key.position.set(3, 4, 6); scene.add(key);
    var rimA = new T.DirectionalLight(0xf2a93c, 1.0); rimA.position.set(-5, 1, -2); scene.add(rimA);
    var rimP = new T.DirectionalLight(0xa89aec, 1.0); rimP.position.set(5, -2, -2); scene.add(rimP);

    var M3 = window.IMX3D.models(T), BUILD = M3.BUILD;

    var S = 3.5, row = new T.Group(), models = [];
    scene.add(row);
    ITEMS.forEach(function(it, i){
      var m = BUILD[it.k](), holder = new T.Group();
      holder.add(m); holder.position.x = i * S; holder.rotation.x = 0.12;
      holder.add(M3.shadow(3.4));
      var gl = M3.halo(i % 2 ? M3.C.plum : M3.C.amber, 5.2, 0.22); gl.position.z = -1.6; holder.add(gl);
      holder.userData.m = m;
      row.add(holder); models.push(holder);
    });
    row.position.x = -cur * S;

    /* прогрів: шейдери й геометрія всіх моделей готуються заздалегідь, а не в момент першого свайпу */
    function warm(){
      var list = [];
      scene.traverse(function(o){ if(o.isMesh){ list.push(o); o.frustumCulled = false; } });
      models.forEach(function(h){ h.visible = true; });
      renderer.render(scene, cam);
      list.forEach(function(o){ o.frustumCulled = true; });
    }
    (renderer.compileAsync ? renderer.compileAsync(scene, cam) : Promise.resolve(renderer.compile(scene, cam))).then(warm, warm);

    function resize(){
      var w = stage.clientWidth, h = stage.clientHeight;
      if(!w || !h) return;
      renderer.setSize(w, h, false);
      cam.aspect = w / h;
      /* на вузькому екрані відсуваємо камеру, щоб модель лишалась великою, але не різалась */
      cam.position.z = cam.aspect < 1.25 ? 6.9 : 7.4;
      cam.updateProjectionMatrix();
    }
    resize();
    window.addEventListener('resize', resize);

    var visible = true;
    if('IntersectionObserver' in window){
      new IntersectionObserver(function(en){ visible = en[0].isIntersecting; }).observe(stage);
    }
    var clock = new T.Clock(), t = 0;
    function frame(){
      requestAnimationFrame(frame);
      if(!visible || document.hidden) return;
      var dt = Math.min(clock.getDelta(), 0.05); t += dt;
      var target = -cur * S + drag * S * 1.1;
      row.position.x += (target - row.position.x) * Math.min(1, dt * (startX !== null ? 30 : 9)); /* під пальцем ряд їде без запізнення */
      models.forEach(function(h, i){
        var m = h.userData.m, on = i === cur, sc = on ? 1 : 0.56;
        h.scale.x += (sc - h.scale.x) * Math.min(1, dt * 8); h.scale.y = h.scale.z = h.scale.x;
        /* модель завжди починає з лицьової сторони: неактивні стоять до камери обличчям, активна хитається навколо неї,
           а після тапу крутиться й повертається до обличчя */
        var ud = m.userData, TAU = Math.PI * 2;
        if(ud.base === undefined){ ud.base = 0; ud.ta = 0; }
        if(on){
          ud.ta += dt; ud.base += dt * fx.spin;
          if(fx.spin < 0.4) ud.base += (Math.round(ud.base / TAU) * TAU - ud.base) * Math.min(1, dt * 3);
          m.rotation.y = ud.base + (reduced ? 0 : Math.sin(ud.ta * 0.8) * 0.6);
        } else {
          ud.ta = 0; ud.base += (Math.round(ud.base / TAU) * TAU - ud.base) * Math.min(1, dt * 4);
          m.rotation.y = ud.base;
        }
        h.position.y = (reduced ? 0 : Math.sin(t * 1.1 + i * 1.7) * 0.07) + (on ? Math.sin(fx.jump * Math.PI) * 0.45 : 0);
        h.visible = Math.abs(h.position.x + row.position.x) < S * 1.6;
        if(m.userData.tick) m.userData.tick(t);
      });
      fx.spin *= Math.pow(0.03, dt); fx.jump = Math.max(0, fx.jump - dt * 2.2);
      renderer.render(scene, cam);
    }
    frame();
    stage.classList.add('ready');
  }
})();
