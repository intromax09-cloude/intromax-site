/* КЕЙСИ: фільтр і вікно з повним розбором. Вміст вікна береться з .case-more картки,
   тому переклади на /en/ і /ru/ працюють без окремого коду. Посилання #case-<id> відкриває кейс одразу. */
(function(){
  var ov = document.getElementById('case-overlay');
  var box = document.getElementById('case-modal-in');
  var x = document.getElementById('case-x');
  var grid = document.querySelector('.cases');
  if(!ov || !box || !grid) return;
  var last = null, pushed = false;

  function open(card, mark){
    var more = card.querySelector('.case-more');
    if(!more) return;
    last = document.activeElement;
    box.innerHTML = more.innerHTML;
    var t = box.querySelector('.cm-title');
    if(t) t.id = 'case-modal-title';
    ov.classList.add('open');
    box.scrollTop = 0;
    document.documentElement.classList.add('modal-lock');
    box.tabIndex = -1; box.focus({preventScroll:true}); /* крутиться вміст: фокус на ньому, щоб працювали клавіші */
    /* «Назад» закриває вікно, а не сторінку */
    if(mark !== false && history.pushState){ history.pushState(null, '', '#' + card.id); pushed = true; }
  }
  function close(nav){
    if(!ov.classList.contains('open')) return;
    ov.classList.remove('open');
    box.innerHTML = '';
    document.documentElement.classList.remove('modal-lock');
    if(nav !== true && location.hash.indexOf('#case-') === 0){
      if(pushed) history.back(); else if(history.replaceState) history.replaceState(null, '', '#cases');
    }
    pushed = false;
    if(last && document.contains(last)) last.focus({preventScroll:true});
  }

  grid.addEventListener('click', function(e){
    var card = e.target.closest('.case');
    if(!card || e.target.closest('a')) return;
    open(card);
  });
  x.addEventListener('click', function(){ close(); });
  window.addEventListener('popstate', function(){ if(location.hash.indexOf('#case-') !== 0) close(true); });
  ov.addEventListener('mousedown', function(e){ if(e.target === ov) close(); });
  document.addEventListener('keydown', function(e){
    if(!ov.classList.contains('open')) return;
    if(e.key === 'Escape'){ close(); return; }
    if(e.key !== 'Tab') return;
    /* Tab не виходить за вікно: хрестик → вміст → хрестик */
    var list = [x].concat([].filter.call(box.querySelectorAll('a[href],button'), function(b){ return b.getClientRects().length; }));
    var i = list.indexOf(document.activeElement), n = i < 0 ? 0 : (i + (e.shiftKey ? -1 : 1) + list.length) % list.length;
    e.preventDefault(); list[n].focus();
  });
  box.addEventListener('click', function(e){
    var th = e.target.closest('.cm-thumbs button');
    if(th){
      var main = box.querySelector('.cm-main');
      if(main) main.src = th.getAttribute('data-src');
      [].forEach.call(box.querySelectorAll('.cm-thumbs button'), function(b){ b.classList.toggle('on', b === th); });
      return;
    }
    if(e.target.closest('[data-lead]')) close();
  });

  var filter = document.querySelector('.case-filter');
  if(filter) filter.addEventListener('click', function(e){
    var b = e.target.closest('button[data-f]');
    if(!b) return;
    var f = b.getAttribute('data-f');
    [].forEach.call(filter.querySelectorAll('button'), function(z){ z.setAttribute('aria-pressed', z === b ? 'true' : 'false'); });
    [].forEach.call(grid.children, function(c){ c.classList.toggle('is-off', f !== 'all' && c.getAttribute('data-kind') !== f); });
  });

  function fromHash(){
    if(!/^#case-[a-z]+$/.test(location.hash)) return;
    var c = document.getElementById(location.hash.slice(1));
    if(c && c.classList.contains('case')) open(c, false);
  }
  window.addEventListener('hashchange', fromHash);
  fromHash();
})();
