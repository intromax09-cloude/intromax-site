/* «СИГНАЛ»: великі бульбашки повідомлень на фоні розділів (.sg у розмітці, вигляд і місця — стилі #sys).
   Спливають один раз, коли розділ у кадрі, і знову — після зміни вкладки. Нове повідомлення в чаті — велика бульбашка відгукується.
   «Менше руху» — бульбашки стоять на місці, це робить CSS. */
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

  var body = document.querySelector('#hero-chat .chat-body'), big = document.querySelector('#hub-h0 .sg .a b');
  if(!body || !big || !big.animate || !window.MutationObserver || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  new MutationObserver(function(list){
    var msg = list.some(function(m){ return [].some.call(m.addedNodes, function(n){ return n.classList && n.classList.contains('bubble'); }); });
    if(msg && big.parentNode.parentNode.classList.contains('on')) big.animate([{scale:1}, {scale:1.06}, {scale:1}], {duration:420, easing:'cubic-bezier(.3,1.5,.5,1)'});
  }).observe(body, {childList:true});
})();
