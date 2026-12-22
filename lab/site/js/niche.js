/* ===========================================================================
   ПЕРЕМИКАЧ НІШІ В ПЕРШОМУ ЕКРАНІ. Приклад у чаті підлаштовується під бізнес
   відвідувача; вибір запамʼятовується в браузері. Приклади умовні, бот про це каже.
   =========================================================================== */
(function(){
  var box = document.getElementById('niche-pick');
  if(!box) return;
  var row = box.querySelector('.row');
  var NICHES = [
    {k:'dent', t:'Стоматологія', where:'Direct стоматології', time:'23:40',
      q:'Чи можна записатись на чистку в суботу?',
      a:'Так, у суботу вільно о 10:00 і 14:30. Професійна чистка 1 200 ₴, триває близько години. Записати вас? Напишіть імʼя й телефон.'},
    {k:'beauty', t:'Салон краси', where:'Direct салону краси', time:'22:15',
      q:'Скільки коштує манікюр з покриттям?',
      a:'Манікюр із покриттям 650 ₴, близько пів другої години. Найближчі вільні вікна: завтра 12:00 і 17:30. Записати?'},
    {k:'food', t:'Ресторан і доставка', where:'Telegram кавʼярні', time:'20:50',
      q:'Доставляєте на Печерськ? І що є з десертів?',
      a:'Так, на Печерськ доставляємо за 40–60 хвилин, від 150 ₴. Десерти сьогодні: чізкейк, тірамісу, медовик. Надіслати меню?'},
    {k:'shop', t:'Магазин', where:'Direct магазину одягу', time:'00:10',
      q:'Є ця сукня в розмірі M? І коли відправка?',
      a:'Так, M є в наявності. Відправляємо Новою поштою наступного дня до 15:00. Оформити замовлення? Напишіть місто й відділення.'},
    {k:'edu', t:'Курси й репетитори', where:'Telegram школи англійської', time:'21:30',
      q:'Є групи для початківців у будні ввечері?',
      a:'Є група A1 у вівторок і четвер о 19:00, старт наступного тижня. 8 занять коштують 2 400 ₴. Записати на безкоштовний пробний урок?'}
  ];
  var KEY = 'imxNiche', cur = null;
  try{ cur = localStorage.getItem(KEY); }catch(_){}
  function apply(k, user){
    var n = null;
    NICHES.forEach(function(x){ if(x.k === k) n = x; });
    window.IMX_NICHE = n;
    [].forEach.call(row.children, function(b){ b.setAttribute('aria-pressed', b.getAttribute('data-k') === k ? 'true' : 'false'); });
    try{ if(n) localStorage.setItem(KEY, k); else localStorage.removeItem(KEY); }catch(_){}
    if(user && window.IMX_CHAT) window.IMX_CHAT.restart();
  }
  NICHES.forEach(function(n){
    var b = document.createElement('button');
    b.type = 'button'; b.textContent = n.t; b.setAttribute('data-k', n.k); b.setAttribute('aria-pressed', 'false');
    b.addEventListener('click', function(){ apply(b.getAttribute('aria-pressed') === 'true' ? null : n.k, true); });
    row.appendChild(b);
  });
  if(cur) apply(cur, false);
})();
