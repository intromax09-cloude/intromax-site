/* ПРОЦЕС: п'ять кроків — перемикач (клік, стрілки). Текст кроку, вікно проєкту праворуч і приклад змінюються разом. Без JS усі кроки лежать підряд. */
(function(){
  var sc = document.querySelector('.proc-scroll');
  if(!sc) return;
  var ol = sc.querySelector('.proc-list');
  var lis = [].slice.call(sc.querySelectorAll('.proc-list li'));
  var texts = [].slice.call(sc.querySelectorAll('.proc-text'));
  var views = [].slice.call(sc.querySelectorAll('.pp-view'));
  var badges = [].slice.call(sc.querySelectorAll('.pp-badge span'));
  var notes = [].slice.call(sc.querySelectorAll('.pp-note span'));
  var panel = sc.querySelector('.proc-panel');
  var btns = [].slice.call(sc.querySelectorAll('.pp-switch button'));
  btns.forEach(function(b){
    b.addEventListener('click', function(){
      panel.setAttribute('data-pv', b.getAttribute('data-pv'));
      btns.forEach(function(x){ x.classList.toggle('on', x === b); });
    });
  });
  function paint(i){
    [texts, views, badges, notes].forEach(function(arr){ arr.forEach(function(t, k){ t.classList.toggle('on', k === i); }); });
    lis.forEach(function(li, k){
      li.classList.toggle('on', k === i);
      li.setAttribute('aria-selected', k === i ? 'true' : 'false');
      li.tabIndex = k === i ? 0 : -1;
      li.style.setProperty('--f', k <= i ? 1 : 0);
    });
  }
  ol.removeAttribute('aria-hidden'); ol.setAttribute('role', 'tablist'); ol.setAttribute('aria-labelledby', 'proc-h');
  lis.forEach(function(li, k){
    li.setAttribute('role', 'tab');
    li.addEventListener('click', function(){ paint(k); });
    li.addEventListener('keydown', function(e){
      var n = e.key === 'ArrowRight' ? (k + 1) % lis.length : e.key === 'ArrowLeft' ? (k - 1 + lis.length) % lis.length : e.key === 'Home' ? 0 : e.key === 'End' ? lis.length - 1 : -1;
      if(n < 0) return;
      e.preventDefault(); paint(n); lis[n].focus();
    });
  });
  sc.classList.add('live');
  paint(0);
})();
