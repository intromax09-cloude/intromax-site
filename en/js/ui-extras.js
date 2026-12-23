/* ЗАЯВКА: дрібні скрипти шару оформлення: рядок, що біжить; зони читання для хмари; док ховається, коли в кадрі заявка */
(function(){
  var rm = matchMedia('(prefers-reduced-motion: reduce)').matches, ph = matchMedia('(max-width:700px)').matches;
  [].forEach.call(document.querySelectorAll('.section-head h2,.section-head .lead,.faq,.proc-left,#cta .cta,.vow,.h0-title'), function(e){ e.setAttribute('data-read', ''); });
  /* рядок, що біжить: один прохід і стоп, «AI-агент» з другої копії стає по центру. ?rm=1 і «менше руху» — нерухомий список */
  var tr = document.getElementById('mq-track');
  if(tr){
    var box = tr.parentNode;
    if(rm || /[?&]rm=1/.test(location.search)) box.classList.add('static');
    else {
      var fit = function(){
        var el = [].filter.call(tr.querySelectorAll('span'), function(s){ return s.textContent === 'AI agent'; })[1];
        if(!el || !box.clientWidth) return;
        var r = el.getBoundingClientRect(), end = r.left - tr.getBoundingClientRect().left + r.width / 2 - box.clientWidth / 2;
        var speed = window.matchMedia('(max-width:700px)').matches ? 40 : 60;
        tr.style.setProperty('--mq-end', (-end).toFixed(1) + 'px');
        /* після фінішу тривалість не чіпаємо: інакше анімація стартує знову */
        if(!tr.classList.contains('done')) tr.style.setProperty('--mq-dur', Math.max(4, end / speed).toFixed(1) + 's');
      };
      fit();
      if(document.fonts && document.fonts.ready) document.fonts.ready.then(fit);
      window.addEventListener('resize', fit);
      tr.addEventListener('animationend', function(e){ if(e.animationName === 'mq') tr.classList.add('done'); });
      if('IntersectionObserver' in window) new IntersectionObserver(function(en){ tr.classList.toggle('go', en[0].isIntersecting); }).observe(box);
      else tr.classList.add('go');
    }
  }
  var cta = document.getElementById('cta');
  if(cta && 'IntersectionObserver' in window) new IntersectionObserver(function(en){ document.documentElement.classList.toggle('cta-view', en[0].isIntersecting); }, {threshold:.25}).observe(cta);
})();
