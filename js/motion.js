/* ===========================================================================
   РУХ (23.12.2026): плавна прокрутка й поява заголовків.
   1. Прокрутка — Lenis (js/vendor/lenis.min.js), лише комп'ютер із мишею. Рухає справжню прокрутку сторінки,
      тому position:sticky (шапка, інтро, етапи процесу) працює як раніше. На телефоні прокрутка рідна.
   2. Заголовки розділів: літери підводяться з нахилу, від середини до країв (один раз).
   3. .vow: рядок «читається» — літери світлішають слідом за прокруткою.
   4. Заголовок #cta: літери падають згори слідом за прокруткою.
   Після ефекту в заголовок повертається початкова розмітка: пошук, копіювання й читання з екрана не змінюються.
   Вимкнено: «зменшити рух» у системі, ?rm=1, ?motion=0.
   =========================================================================== */
(function(){
  var root = document.documentElement;
  if(matchMedia('(prefers-reduced-motion: reduce)').matches || /[?&](rm=1|motion=0)/.test(location.search)) return;
  var PHONE = matchMedia('(max-width:900px)').matches;

  /* ---------- 1. плавна прокрутка ---------- */
  function smooth(){
    /* сторінку ще закриває заставка: чекаємо, інакше колесо гортало б під нею */
    if(root.classList.contains('intro-lock')) return setTimeout(smooth, 200);
    var contain = new WeakMap();
    var lenis = window.IMX_LENIS = new window.Lenis({
      lerp: .075, autoRaf: true,
      /* вікна поверх сторінки й чат гортаються самі, рідною прокруткою */
      prevent: function(n){
        if(root.classList.contains('modal-lock')) return true;
        if(!contain.has(n)) contain.set(n, getComputedStyle(n).overscrollBehaviorY === 'contain');
        return contain.get(n) && n.scrollHeight > n.clientHeight + 1;
      }
    });
    /* натиск, клавіша чи «назад» зупиняють інерцію: далі сторінку веде якір, меню або браузер */
    function halt(){ lenis.reset(); }
    ['pointerdown', 'keydown'].forEach(function(e){ addEventListener(e, halt, {capture:true, passive:true}); });
    ['popstate', 'hashchange'].forEach(function(e){ addEventListener(e, halt, true); });
  }
  if(!PHONE && matchMedia('(hover:hover) and (pointer:fine)').matches){
    var lib = document.createElement('script');
    lib.src = '/js/vendor/lenis.min.js?v=1.3.32';
    lib.onload = smooth; /* не дійшов — лишається звичайна прокрутка */
    document.body.appendChild(lib);
  }

  /* ---------- літери ---------- */
  if(!('IntersectionObserver' in window) || !Element.prototype.animate) return;
  function split(el){
    var html = el.innerHTML, box = document.createElement('span'), chars = [];
    box.setAttribute('aria-hidden', 'true');
    while(el.firstChild) box.appendChild(el.firstChild);
    (function walk(node){
      [].slice.call(node.childNodes).forEach(function(n){
        if(n.nodeType === 1) return walk(n);
        if(n.nodeType !== 3) return;
        var f = document.createDocumentFragment();
        /* ділимо лише за звичайним пробілом: нерозривний лишається всередині слова */
        n.textContent.split(/([ \n\t]+)/).forEach(function(w){
          if(!w) return;
          if(/^[ \n\t]+$/.test(w)){ f.appendChild(document.createTextNode(' ')); return; }
          var word = document.createElement('span');
          word.className = 'm-w';
          Array.from(w).forEach(function(c){
            var s = document.createElement('span');
            s.className = 'm-c'; s.textContent = c;
            word.appendChild(s); chars.push(s);
          });
          f.appendChild(word);
        });
        node.replaceChild(f, n);
      });
    })(box);
    var sr = document.createElement('span');
    sr.className = 'm-sr';
    sr.textContent = box.textContent.replace(/\s+/g, ' ').trim();
    el.appendChild(sr); el.appendChild(box);
    return {chars: chars, restore: function(){ el.innerHTML = html; }};
  }
  function below(el){ var r = el.getBoundingClientRect(); return !r.height || r.top > innerHeight * .9; }

  /* ---------- 2. заголовки розділів ---------- */
  function rise(el){
    var p = split(el), mid = (p.chars.length - 1) / 2, dur = PHONE ? 520 : 900;
    var step = Math.min(26, (PHONE ? 220 : 420) / Math.max(1, mid));
    el.classList.remove('m-wait');
    p.chars.forEach(function(c, i){
      c.animate([
        {opacity: 0, transform: 'perspective(600px) translateY(.35em) rotateX(-80deg)'},
        {opacity: 1, transform: 'perspective(600px) translateY(0) rotateX(0deg)'}
      ], {duration: dur, delay: Math.abs(i - mid) * step, easing: 'cubic-bezier(.22,1,.36,1)', fill: 'backwards'});
    });
    setTimeout(p.restore, dur + mid * step + 80);
  }
  var io = new IntersectionObserver(function(list){
    list.forEach(function(e){ if(e.isIntersecting){ io.unobserve(e.target); rise(e.target); } });
  }, {rootMargin: '0px 0px -8% 0px', threshold: 0});
  document.querySelectorAll('.section-head h2, .partner-box h2').forEach(function(h){
    if(!below(h)) return;
    h.classList.add('m-wait'); io.observe(h);
  });

  /* ---------- 3–4. слідом за прокруткою ---------- */
  var live = [], tick = false;
  function scrub(el, from, to, width, paint){
    if(!el || !below(el)) return;
    var p = split(el), n = p.chars.length, tab = el.closest('.hub-panel');
    var item = {step: function(){
      if(tab && tab.hasAttribute('hidden')) return false; /* розділ ще закрито */
      var y = el.getBoundingClientRect().top / innerHeight, k = Math.max(0, Math.min(1, (from - y) / (from - to)));
      if(k >= 1){ p.restore(); return true; }
      p.chars.forEach(function(c, i){ paint(c.style, Math.max(0, Math.min(1, (k * (n + width) - i) / width))); });
      return false;
    }};
    live.push(item); item.step();
  }
  function run(){ tick = false; live = live.filter(function(i){ return !i.step(); }); }
  function ask(){ if(!tick && live.length){ tick = true; requestAnimationFrame(run); } }
  scrub(document.querySelector('.vow'), .92, .5, 8, function(s, k){ s.opacity = .16 + .84 * k; });
  scrub(document.querySelector('#cta h2'), .95, .42, 6, function(s, k){
    s.opacity = Math.min(1, k * 1.6);
    s.transform = 'translateY(' + (-1.15 * Math.pow(1 - k, 3)).toFixed(3) + 'em)';
  });
  addEventListener('scroll', ask, {passive: true});
  addEventListener('resize', ask);
  root.addEventListener('imx-tab', ask);
})();
