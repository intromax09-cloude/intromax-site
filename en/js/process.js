/* ПРОЦЕС: п'ять етапів листаються прокруткою. Екран з етапом закріплено, поки гортаєте: лінії вгорі заповнюються,
   текст, вікно проєкту і приклад змінюються разом. Натиск на етап прокручує до нього. Екран не вміщає етап цілком — той самий
   перемикач без закріплення. Без JS усі етапи лежать підряд. */
(function(){
  var sc = document.querySelector('.proc-scroll');
  if(!sc) return;
  var st = sc.querySelector('.proc-sticky'), ol = sc.querySelector('.proc-list');
  function all(s){ return [].slice.call(sc.querySelectorAll(s)); }
  var lis = all('.proc-list li'), texts = all('.proc-text'), views = all('.pp-view'), badges = all('.pp-badge span'), notes = all('.pp-note span');
  var panel = sc.querySelector('.proc-panel'), btns = all('.pp-switch button'), head = document.querySelector('header');
  var N = texts.length, cur = -1, pinned = false, ticking = false;
  btns.forEach(function(b){
    b.addEventListener('click', function(){
      panel.setAttribute('data-pv', b.getAttribute('data-pv'));
      btns.forEach(function(x){ x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
    });
    b.setAttribute('aria-pressed', b.classList.contains('on') ? 'true' : 'false');
  });
  function paint(i, p){
    lis.forEach(function(li, k){ li.style.setProperty('--f', p === undefined ? (k <= i ? 1 : 0) : Math.max(0, Math.min(1, p * N - k)).toFixed(3)); });
    if(i === cur) return;
    cur = i;
    [texts, views, badges, notes].forEach(function(arr){ arr.forEach(function(t, k){ t.classList.toggle('on', k === i); }); });
    texts.forEach(function(t, k){ t.setAttribute('aria-hidden', k === i ? 'false' : 'true'); });
    lis.forEach(function(li, k){
      li.classList.toggle('on', k === i);
      li.setAttribute('aria-selected', k === i ? 'true' : 'false');
      li.tabIndex = k === i ? 0 : -1;
    });
  }
  function run(){ return sc.offsetHeight - st.offsetHeight; }
  function update(){
    ticking = false;
    var r = sc.getBoundingClientRect(), root = document.documentElement;
    /* поки етап закріплено на невисокому екрані, кнопка заявки внизу не закриває вікно проєкту */
    root.classList.toggle('proc-pin', pinned && !!sc.offsetParent && sc.classList.contains('tight') && r.top < innerHeight * .4 && r.bottom > innerHeight * .9);
    if(!pinned || !sc.offsetParent) return;
    var p = Math.max(0, Math.min(.999, (head.offsetHeight - r.top) / Math.max(1, run())));
    paint(Math.floor(p * N), p);
  }
  function to(i){
    if(!pinned) return paint(i);
    window.scrollTo({top: sc.getBoundingClientRect().top + window.scrollY - head.offsetHeight + run() * (i + .5) / N, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'});
  }
  /* чи вміщається етап в екран під шапкою; не вміщається — спершу щільніший вигляд, потім без закріплення */
  function fit(){
    if(!sc.offsetParent) return;
    sc.classList.remove('flat', 'tight', 'tiny');
    var room = function(){ return st.scrollHeight <= st.clientHeight + 1; };
    if(!room()) sc.classList.add('tight');
    if(!room()) sc.classList.add('tiny');
    if(!room()){ sc.classList.remove('tiny'); sc.classList.add('flat'); }
    var was = pinned; pinned = !sc.classList.contains('flat');
    if(pinned) update(); else paint(was || cur < 0 ? 0 : cur);
  }
  ol.removeAttribute('aria-hidden'); ol.setAttribute('role', 'tablist'); ol.setAttribute('aria-labelledby', 'proc-h');
  lis.forEach(function(li, k){
    li.setAttribute('role', 'tab');
    li.addEventListener('click', function(){ to(k); });
    li.addEventListener('keydown', function(e){
      var n = e.key === 'ArrowRight' ? (k + 1) % N : e.key === 'ArrowLeft' ? (k - 1 + N) % N : e.key === 'Home' ? 0 : e.key === 'End' ? N - 1 : e.key === 'Enter' || e.key === ' ' ? k : -1;
      if(n < 0) return;
      e.preventDefault(); lis[n].focus({preventScroll:true}); to(n);
    });
  });
  sc.classList.add('live');
  paint(0); fit();
  var w = 0, t = 0;
  addEventListener('scroll', function(){ if(!ticking){ ticking = true; requestAnimationFrame(update); } }, {passive:true});
  addEventListener('resize', function(){ if(innerWidth === w && !sc.classList.contains('flat')) return update(); w = innerWidth; clearTimeout(t); t = setTimeout(fit, 60); });
  document.documentElement.addEventListener('imx-tab', function(e){ if(e.detail === 'process') fit(); else update(); });
  if(document.fonts && document.fonts.ready) document.fonts.ready.then(fit);
})();
