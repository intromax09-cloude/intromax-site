/* Стрічки на телефоні: крапки під кожною показують, скільки карток і де ви зараз */
(function(){
  /* згортки в хабі: «що входить» у картці послуги, «Щомісячна підтримка» */
  [].forEach.call(document.querySelectorAll('.svc > ul'), function(ul){
    var d = document.createElement('details'); d.className = 'svc-more';
    d.innerHTML = '<summary>Детальніше</summary>';
    ul.parentNode.insertBefore(d, ul); d.appendChild(ul);
    /* варіанти ціни й домен — туди ж */
    var v = d.parentNode.querySelector('.svc-vars'); if(v) d.appendChild(v);
  });
  [].forEach.call(document.querySelectorAll('.support'), function(s){
    var h = s.querySelector('h3'); if(!h) return;
    var d = document.createElement('details'); d.className = 'support-more';
    var sm = document.createElement('summary'); sm.appendChild(h); d.appendChild(sm);
    while(s.firstChild) d.appendChild(s.firstChild);
    s.appendChild(d);
  });
  var SEL = '.packs,.cases,.terms-grid,.support-grid';
  [].forEach.call(document.querySelectorAll(SEL), function(row){
    var n = row.children.length;
    if(n < 2) return;
    var dots = document.createElement('div');
    dots.className = 'm-dots'; dots.setAttribute('aria-hidden', 'true');
    for(var k = 0; k < n; k++) dots.appendChild(document.createElement('i'));
    row.parentNode.insertBefore(dots, row.nextSibling);
    var cur = -1, tick = false;
    function upd(){
      tick = false;
      var max = row.scrollWidth - row.clientWidth;
      var idx = max > 4 ? Math.round(row.scrollLeft / max * (n - 1)) : 0;
      if(idx === cur) return;
      cur = idx;
      [].forEach.call(dots.children, function(d, j){ d.classList.toggle('on', j === idx); });
    }
    row.addEventListener('scroll', function(){ if(!tick){ tick = true; requestAnimationFrame(upd); } }, {passive:true});
    upd();
  });
})();
