/* КАЛЬКУЛЯТОР РУТИНИ */
(function(){
  /* ---- калькулятор рутини ---- */
  var ids = ['people', 'hours', 'rate', 'share'];
  var el = {};
  ids.forEach(function(k){ el[k] = document.getElementById('rc-' + k); });
  if(!el.people) return;
  /* валюта за мовою (як i18n/currency.js): українська — гривня, en/ і ru/ — долари */
  var lang = document.documentElement.lang || 'uk';
  var uah = /^uk/.test(lang);
  var loc = uah ? 'uk-UA' : (/^ru/.test(lang) ? 'ru-RU' : 'en-US');
  if(!uah){
    /* ставка години в доларах: $2–60, за замовчуванням $5 (≈ ₴200) */
    el.rate.min = 2; el.rate.max = 60; el.rate.step = 1; el.rate.value = 5;
  }
  var money = function(n){ return (uah ? '₴' : '$') + Math.round(n).toLocaleString(loc); };
  var calc = function(){
    var v = {};
    ids.forEach(function(k){
      var inp = el[k];
      v[k] = +inp.value;
      inp.style.setProperty('--fill', ((inp.value - inp.min) / (inp.max - inp.min) * 100) + '%');
    });
    var hrs = v.people * v.hours * 48;
    var year = hrs * v.rate;
    var save = year * v.share / 100;
    var saveHrs = hrs * v.share / 100;
    document.getElementById('rc-people-v').textContent = v.people;
    document.getElementById('rc-hours-v').textContent = v.hours;
    document.getElementById('rc-rate-v').textContent = money(v.rate);
    document.getElementById('rc-share-v').textContent = v.share + '%';
    document.getElementById('rc-year').textContent = money(save);
    document.getElementById('rc-now').textContent = money(year);
    document.getElementById('rc-after').textContent = money(year - save);
    document.getElementById('rc-bar').style.width = v.share + '%';
    document.getElementById('rc-hrs').textContent = Math.round(saveHrs).toLocaleString(loc);
    document.getElementById('rc-days').textContent = Math.round(saveHrs / 8).toLocaleString(loc);
    return {v:v, hrs:hrs, year:year, save:save};
  };
  ids.forEach(function(k){ el[k].addEventListener('input', calc); });
  calc();
  /* кнопка передає цифри в заявку: Максим бачить, з чим людина прийшла */
  document.getElementById('rc-go').addEventListener('click', function(){
    var c = calc();
    window.IMX_LEADPRE = {automation:{
      manual: 'За калькулятором на сайті: ' + c.v.people + ' люд., ' + c.v.hours + ' год на тиждень кожен, ' +
              money(c.v.rate) + ' за годину. Рутина коштує близько ' + money(c.year) + ' на рік, автоматизувати можна ' + c.v.share + '%.'
    }};
  });
})();
