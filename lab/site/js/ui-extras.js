/* ЗАЯВКА: дрібні скрипти шару оформлення: рядок, що біжить; зони читання для хмари; док ховається, коли в кадрі заявка */
(function(){
  var rm = matchMedia('(prefers-reduced-motion: reduce)').matches, ph = matchMedia('(max-width:700px)').matches;
  [].forEach.call(document.querySelectorAll('.section-head h2,.section-head .lead,.faq,.proc-left,#cta .cta,.vow,.try-bot'), function(e){ e.setAttribute('data-read', ''); });
  var tr = document.getElementById('mq-track');
  if(tr && !rm){
    var speed = ph ? 40 : 60;
    var fit = function(){ tr.style.setProperty('--mq-dur', Math.max(10, tr.scrollWidth / 2 / speed).toFixed(1) + 's'); };
    fit(); if(document.fonts && document.fonts.ready) document.fonts.ready.then(fit);
    if('IntersectionObserver' in window) new IntersectionObserver(function(en){ tr.classList.toggle('paused', !en[0].isIntersecting); }).observe(tr.parentNode);
  }
  var cta = document.getElementById('cta');
  if(cta && 'IntersectionObserver' in window) new IntersectionObserver(function(en){ document.documentElement.classList.toggle('cta-view', en[0].isIntersecting); }, {threshold:.25}).observe(cta);
})();
