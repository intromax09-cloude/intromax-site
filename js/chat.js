/* ===========================================================================
   ЖИВИЙ ЧАТ У ПЕРШОМУ ЕКРАНІ. Базовий бот без AI: кнопки плюс ключові слова.
   Він сам по собі вітрина того, що вміє наш бот за 3 100–6 300 грн:
   — розуміє вільний текст за ключовими словами (UA / RU / EN, з помилками);
   — підбирає рішення за три питання і рахує ціну формулою конструктора;
   — дає «побути клієнтом»: запис або замовлення в умовному бізнесі
     і повідомлення, яке в цю мить отримав би власник;
   — рахує набір послуг просто в чаті й передає його в конструктор;
   — відповідає на часті питання, показує кейси, кличе людину: далі гість листується
     з нами наживо просто тут, а ми відповідаємо з Telegram (/api/chat);
   — збирає заявку з перевіркою контакту й підтвердженням, знає київський час.
   Ціни читає з карток «Послуг», тож вони завжди збігаються з прайсом і акцією.
   Заявка йде на /api/lead — ту саму функцію, що й у форм.
   =========================================================================== */
(function(){
  var phone = document.getElementById('hero-chat');
  if(!phone) return;
  var body = phone.querySelector('.chat-body');
  var bar = phone.querySelector('.chat-input');
  var statusEl = phone.querySelector('.chat-head .status');
  var DIRECT = 'https://ig.me/m/intromax.tech';
  var CALM = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var PH = 'Напишіть питання…';

  phone.querySelector('.chat-head .name').textContent = 'Intromax';
  body.innerHTML = '';
  body.setAttribute('role', 'log');
  body.setAttribute('aria-live', 'polite');
  body.setAttribute('aria-label', 'Чат із ботом Intromax');

  /* «Меню» в шапці чату: видно завжди, відкриває ті самі 9 пунктів */
  var menuBtn = document.createElement('button');
  menuBtn.type = 'button'; menuBtn.className = 'chat-menu'; menuBtn.textContent = 'Меню';
  phone.querySelector('.chat-head').appendChild(menuBtn);

  var form = document.createElement('form');
  form.className = 'chat-input';
  form.setAttribute('autocomplete', 'off');
  form.innerHTML = '<input class="field" type="text" name="msg" maxlength="600" enterkeyhint="send" aria-label="Напишіть своїми словами">' +
    '<button class="chat-send" type="submit" aria-label="Надіслати"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h13M13 6l6 6-6 6"/></svg></button>';
  bar.parentNode.replaceChild(form, bar);
  var input = form.querySelector('input');
  input.placeholder = PH;

  function esc(s){ return String(s).replace(/[&<>"]/g, function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]; }); }
  function fmt(s, o){ return s.replace(/\{(\w+)\}/g, function(m, k){ return o[k] != null ? o[k] : m; }); }
  /* суми набору у валюті сторінки */
  function sums(r){ if(!r) return r; var o = {}; for(var k in r) o[k] = r[k]; ['lo','hi','wasLo','wasHi'].forEach(function(k){ if(o[k] != null) o[k] = window.IMX_MONEY(o[k]); }); return o; }
  function pad(n){ n = +n; return (n < 10 ? '0' : '') + n; }

  /* ціни беремо з карток на сторінці: після 31 грудня там уже звичайні */
  function pr(sel){ var b = document.querySelector(sel); return b ? b.lastChild.textContent.trim() : ''; }
  function svc(key){ return pr('[data-svc="' + key + '"] .svc-cost .pr'); }
  function pack(k){ return pr('.packs .pack-' + k + ' .pr'); }

  /* київський час: уночі бот чесно каже, що людина відповість зранку */
  function kyiv(add){
    var d = new Date(Date.now() + (add || 0) * 864e5), p = {};
    try{
      new Intl.DateTimeFormat('en-GB', {timeZone:'Europe/Kyiv', year:'numeric', month:'2-digit', day:'2-digit',
        weekday:'short', hour:'2-digit', minute:'2-digit', hourCycle:'h23'})
        .formatToParts(d).forEach(function(x){ p[x.type] = x.value; });
    }catch(_){ p = {hour:d.getHours(), minute:pad(d.getMinutes()), day:pad(d.getDate()), month:pad(d.getMonth() + 1), weekday:['Sun','Mon','Tue','Wed','Thu','Fri','Sat'][d.getDay()]}; }
    return {h:+p.hour, hm:pad(p.hour) + ':' + p.minute, dm:p.day + '.' + p.month,
      iso:(p.year || new Date().getFullYear()) + '-' + p.month + '-' + p.day,
      wd:['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].indexOf(p.weekday)};
  }
  function night(){ var h = kyiv().h; return h >= 21 || h < 8; }

  var store = {
    get:function(k){ try{ return localStorage.getItem(k); }catch(_){ return null; } },
    set:function(k, v){ try{ localStorage.setItem(k, v); }catch(_){} }
  };

  /* ---------- меню й гілки ---------- */
  var BACK = {t:'↩️ Меню', go:'menu'};
  var MENU = [
    {t:'🎯 Підібрати рішення за 3 питання', go:'quiz', wide:true},
    {t:'👆 Спробувати бота як клієнт', go:'demo', wide:true},
    {t:'🧩 Послуги', go:'services'},
    {t:'💰 Ціни', go:'price'},
    {t:'📂 Кейси', go:'cases'},
    {t:'❓ Питання', go:'faq'},
    {t:'📞 Записатись на дзвінок', go:'call'},
    {t:'✍️ Заявка', go:'lead'},
    {t:'🙋 Покликати людину', go:'human', wide:true}
  ];

  /* ніші: ті самі, що в розділі «Ніші» на сторінці, плюс пʼять із перемикача першого екрана */
  var NICHES = [
    ['dent', 'Стоматологія'], ['beauty', 'Бʼюті та косметологія'], ['food', 'Кондитерські й доставка'], ['shop', 'Магазини й шоуруми'],
    ['fit', 'Фітнес і тренери'], ['edu', 'Репетитори й курси'], ['photo', 'Фото й відео'], ['auto', 'Сервіс і СТО'], ['rent', 'Оренда й туризм'], ['other', 'Інше']
  ];
  function nicheName(k){ var n = ''; NICHES.forEach(function(x){ if(x[0] === k) n = x[1]; }); return n; }
  function nicheBtns(go){ return NICHES.map(function(x){ return {t:x[1], go:go, k:x[0]}; }); }
  /* типовий набір для ніші: з чого зазвичай починають */
  var NICHE_SET = {
    dent:['ig-bot', 'automation'], beauty:['ig-bot', 'automation'], food:['tg-bot', 'site-pro'], shop:['ig-bot', 'site-pro'],
    fit:['ig-bot', 'tma'], edu:['tg-bot', 'site'], photo:['ig-bot', 'site'], auto:['tg-bot', 'automation'], rent:['site-pro', 'tg-bot']
  };

  /* дзвінок: будь-який день тижня, три вікна за Києвом або свій час (9:00–21:00), сім днів наперед. Змінюється тут */
  var CALL = {slots:['12:00', '15:00', '18:00'], days:7, from:9, to:21, len:'15 хвилин'};
  var MORE_FAQ = {t:'❓ Інші питання', go:'faq'};
  var LEAD = {t:'✍️ Залишити заявку', go:'lead'};

  var SCRIPT = {
    services: function(){ return [['Сім послуг. Про яку розповісти?'], [
      {t:'💬 Бот у Direct чи Telegram', go:'bots', wide:true},
      {t:'🌐 Сайт', go:'site'}, {t:'🧠 AI-агент', go:'ai'},
      {t:'⚙️ Автоматизація', go:'auto'}, {t:'📱 Mini App', go:'tma'},
      {t:'🧮 Порахувати набір', go:'calc'}, BACK
    ]]; },
    bots: function(){ return [[
      'Бот відповідає клієнтам за сценарієм: ціни, графік, запис. Заявку з контактом надсилає вам одним повідомленням. Клієнт хоче поговорити з людиною? Тисне «покликати людину», і бот замовкає.',
      'Бот у Direct: ' + svc('ig-bot') + ', запуск за 2–3 дні.\nTelegram-бот: ' + svc('tg-bot') + '.\nКнопки цього чату — теж базовий бот: усе, що вони вміють, можна зібрати і для вас.'
    ], [
      {t:'👆 Спробувати як клієнт', go:'demo'},
      {t:'✍️ Замовити бота', go:'lead', topic:'Бот для Direct / Telegram'},
      {t:'🧠 А якщо пишуть голосовими?', go:'ai', wide:true},
      BACK
    ]]; },
    site: function(){ return [[
      'Сайт-візитка: до 5 секцій, форма заявки одразу вам у Telegram, свій домен. ' + svc('site') + ', запуск до тижня.',
      'Розширений сайт або магазин: каталог із кошиком і оплатою, запис, окремі форми під послуги й базове SEO. ' + svc('site-pro') + ', запуск 1–2 тижні.'
    ], [
      {t:'✍️ Замовити сайт', go:'lead', topic:'Сайт'},
      {t:'🔗 Сайт разом із ботом', go:'pack'},
      {t:'📂 Сайти, які ми зробили', go:'cases', wide:true},
      BACK
    ]]; },
    pack: function(){ return [[
      'Пакет «Базовий»: сайт-візитка з адмін-панеллю, заявки вам у Telegram і запис на час із підтвердженням клієнту в Telegram. ' + pack('base') + ', запуск до тижня.',
      'Пакет «Зручний»: розширений сайт з онлайн-записом, Telegram-бот запису з підтвердженням, панель заявок, адмін-панель і проста автоматизація. ' + pack('comfort') + ', запуск 1–2 тижні.',
      'Пакет «Повний»: усе зі «Зручного», сайт або магазин, AI-агент, автоматизація і перший місяць підтримки (нагляд і відповідь за добу). ' + pack('full') + ' + 1 800 грн/міс за агента, запуск 2–3 тижні.'
    ], [
      {t:'✍️ Замовити пакет', go:'lead', topic:'Пакет послуг'},
      {t:'🧮 Зібрати свій набір', go:'calc'},
      BACK
    ]]; },
    ai: function(){ return [[
      'AI-агент розуміє живу мову: «скіко кошту», «а є щось на суботу», голосові з помилками. Відповідає за вашим прайсом. Чого не знає, передає вам.',
      svc('ai-agent') + ' + 1 800 грн/міс, запуск 1–2 тижні.\nСпробуйте просто тут: кнопки в цьому чаті — базовий бот, а на питання своїми словами відповідає AI-агент. Для більшості малих бізнесів вистачає базового.'
    ], [
      {t:'✍️ Замовити AI-агента', go:'lead', topic:'AI-агент', wide:true},
      {t:'🎯 Що підійде саме мені?', go:'quiz', wide:true},
      BACK
    ]]; },
    auto: function(){ return [[
      'Поєднуємо сервіси, якими ви вже користуєтесь. Заявка з сайту чи бота сама потрапляє в Google Таблицю, CRM або дошку заявок зі статусами, ви отримуєте сповіщення в Telegram, а клієнт за добу до запису отримує нагадування.',
      svc('automation') + ' за один сценарій.'
    ], [
      {t:'✍️ Замовити автоматизацію', go:'lead', topic:'Автоматизація', wide:true},
      {t:'👆 Побачити сповіщення власнику', go:'demo', wide:true},
      BACK
    ]]; },
    tma: function(){ return [[
      'Telegram Mini App — застосунок усередині Telegram без встановлення: запис із календарем, каталог із кошиком і оплатою, кабінет клієнта з бонусами, панель власника із заявками й фінансами.',
      svc('tma') + ' + від 900 грн/міс, запуск 2–3 тижні.'
    ], [
      {t:'✍️ Замовити Mini App', go:'lead', topic:'Telegram Mini App', wide:true},
      BACK
    ]]; },
    price: function(){ return [[
      (window.IMX_PROMO ? 'Ціни запуску, діють до 31 грудня:' : 'Ціни:') +
      '\nБот у Direct: ' + svc('ig-bot') +
      '\nTelegram-бот: ' + svc('tg-bot') +
      '\nAI-агент: ' + svc('ai-agent') +
      '\nTelegram Mini App: ' + svc('tma') +
      '\nСайт-візитка: ' + svc('site') +
      '\nРозширений сайт / магазин: ' + svc('site-pro') +
      '\nАвтоматизація: ' + svc('automation') + ' за сценарій' +
      '\nАудит Instagram і сайту: ' + svc('audit') + ', готово за 1 день' +
      '\nПакет «Базовий»: ' + pack('base') +
      '\nПакет «Зручний»: ' + pack('comfort') +
      '\nПакет «Повний»: ' + pack('full'),
      'Оплата після результату. Позначте потрібні послуги, і я порахую ціну набору зі знижкою.'
    ], [
      {t:'💼 Набір для моєї ніші', go:'nset', wide:true},
      {t:'🧮 Порахувати набір', go:'calc'},
      {t:'🎯 Підібрати за 3 питання', go:'quiz'},
      LEAD, BACK
    ]]; },
    cases: function(){ return [[
      'Замовлення клієнтів, наші продукти, внутрішні інструменти та проєкт-приклад.',
      'Malina Nails. Для майстрині манікюру з Чернігова: клієнтка сама обирає віконце й надсилає заявку, а майстриня відповідає кнопкою та сама змінює ціни.',
      'MoneyTrack. Для людей і малого бізнесу: облік доходів, витрат і проєктів прямо в Telegram, з бюджетами та платними тарифами. Наш власний продукт.',
      'Lavka. Наш проєкт-приклад для магазину з кількома продавцями: каталог, замовлення й чат покупця з майстром працюють на справжній базі даних.',
      'Монітор вигідних оголошень OLX. Для перепродажу техніки: система стежить за оголошеннями, рахує можливу угоду й надсилає в Telegram те, що варто перевірити людині.',
      'PhytoAnalyzer AI. Замовлення клієнта: сервіс, де людина завантажувала фото рослини й отримувала її назву, а власник бачив журнал усіх запитів і міг його вивантажити.',
      'DOM Risto Lounge Bar. Сайт італійського ресторану на доопрацьованому готовому шаблоні: гість відкриває меню з телефона та бронює столик у WhatsApp в один дотик.'
    ], [
      {t:'💅 Malina Nails', href:'https://malina.intromax.com.ua'},
      {t:'💰 MoneyTrack', href:'https://t.me/MoneyTrackAppBot'},
      {t:'🧺 Lavka', href:'https://lavka-green.vercel.app'},
      {t:'🍷 domlounge.it', href:'https://domlounge.it'},
      {t:'📂 Кейси на сторінці', go:'scroll', to:'cases'},
      BACK
    ]]; },
    reviews: function(){ return [['Відгуки замовників зібрані в розділі «Відгуки»: частину залишено на Freelancehunt, нові надходять із форми на сайті.'], [
      {t:'⭐ Відгуки на сторінці', go:'scroll', to:'reviews', wide:true},
      {t:'📝 Залишити відгук', go:'review', wide:true},
      LEAD, BACK
    ]]; },
    faq: function(){ return [['Що нас найчастіше питають:'], [
      {t:'🔑 Пароль від Instagram', go:'f_pass'}, {t:'🚫 Блокування', go:'f_ban'},
      {t:'🤷 Бот не зрозуміє', go:'f_miss'}, {t:'👀 Демо до оплати', go:'f_demo'},
      {t:'💳 Оплата', go:'f_pay'}, {t:'⏱ Строки', go:'f_time'},
      {t:'🛠 Підтримка', go:'f_support'}, BACK
    ]]; },
    f_pass: function(){ return [['Ні, пароль не потрібен. Підключення офіційне: ви входите у свій акаунт і натискаєте «дозволити». Пароль ми не бачимо, а відключити доступ можна будь-коли однією кнопкою.'], [MORE_FAQ, LEAD, BACK]]; },
    f_ban: function(){ return [['Блокують за масові розсилки незнайомим людям. Бот відповідає тільки тим, хто написав вам сам, і працює через офіційне підключення Meta. Це дозволений сценарій.'], [MORE_FAQ, LEAD, BACK]]; },
    f_miss: function(){ return [['Він не вигадує відповідь. Питання поза сценарієм бот передає вам, а після кнопки «покликати людину» замовкає в цьому діалозі. Можете перевірити просто тут: напишіть щось незвичне або натисніть «🙋 Покликати людину».'], [{t:'🙋 Покликати людину', go:'human'}, MORE_FAQ, BACK]]; },
    f_demo: function(){ return [['Так. Після заявки збираємо демо під ваше завдання: бот із вашими послугами й цінами, макет сторінки або схему автоматизації. Ви отримуєте посилання і пробуєте самі. Це безкоштовно і ні до чого не зобовʼязує.'], [{t:'👆 Спробувати бота як клієнт', go:'demo', wide:true}, LEAD, BACK]]; },
    f_pay: function(){ return [['Оплата після результату: платите, коли побачили робочий результат. Оплатити можна на банківську картку або криптовалютою. Точну ціну називаємо протягом доби після заявки і фіксуємо до початку роботи.'], [MORE_FAQ, LEAD, BACK]]; },
    f_time: function(){ return [['Базовий бот — 2–3 дні. Сайт-візитка — до тижня. AI-агент або розширений сайт — 1–2 тижні. Telegram Mini App — 2–3 тижні. Сценарій автоматизації — від одного дня, якщо доступи вже є.'], [MORE_FAQ, LEAD, BACK]]; },
    f_support: function(){ return [['Підтримка не обовʼязкова: бот і сайт працюють без неї. Вона включає правки в сценаріях і текстах, нагляд за оновленнями платформ і відповідь від нас протягом доби. У перший місяць після здачі проєкту правки безкоштовні й без абонплати. Коштує 450–2 200 грн на місяць.'], [MORE_FAQ, LEAD, BACK]]; }
  };

  /* ---------- стан ---------- */
  var st = {step:null, topic:'', task:'', budget:'', niche:'', call:'', contact:'', pending:'', sending:false, quiz:{}, calc:{}, demo:null, brief:'full', path:[]};
  /* памʼять між візитами: що дивився, який набір рахував, яка ніша */
  var mem = {};
  try{ mem = JSON.parse(store.get('imxMem') || '{}') || {}; }catch(_){ mem = {}; }
  function remember(k, v){ mem[k] = v; mem.t = Date.now(); store.set('imxMem', JSON.stringify(mem)); }
  function setNiche(k){ if(k && k !== 'other'){ st.niche = k; remember('niche', k); } else if(k === 'other') st.niche = 'other'; }
  if(mem.niche) st.niche = mem.niche;
  var q = Promise.resolve();

  /* репліка, довша за стрічку, показується з початку */
  function tall(el){ return !!el && el.classList.contains('bubble') && el.offsetHeight > body.clientHeight - 20; }
  function down(el){ body.scrollTop = tall(el) ? el.offsetTop - 8 : body.scrollHeight; }
  function bubble(side, html, asText){
    var b = document.createElement('div');
    b.className = 'bubble live ' + side;
    /* ціна не рветься між рядками, а після крапки починається з великої */
    if(!asText) html = html.replace(/(\d) (?=\d{3}(?!\d))/g, '$1\u00a0').replace(/(\d) (?=(?:грн|₴))/g, '$1\u00a0').replace(/\. від (?=\d)/g, '. Від ').replace(/\. from (?=\$)/g, '. From ');
    if(asText) b.textContent = html; else b.innerHTML = html;
    body.appendChild(b);
    down(b);
    return b;
  }
  function showTyping(){
    var t = bubble('in typing', '<i></i><i></i><i></i>');
    t.setAttribute('aria-hidden', 'true');
    statusEl.textContent = 'друкує…';
    statusEl.classList.add('typing');
    return t;
  }
  var statusBase = '● онлайн';
  function status(text){ statusBase = text || '● онлайн'; statusEl.textContent = statusBase; }
  function hideTyping(t){
    t.remove();
    statusEl.textContent = statusBase;
    statusEl.classList.remove('typing');
  }
  function wait(ms){ return new Promise(function(res){ setTimeout(res, CALM ? 120 : ms); }); }

  function dropKb(){ [].forEach.call(body.querySelectorAll('.kb'), function(k){ k.remove(); }); }
  function keyboard(btns){
    dropKb();
    var kb = document.createElement('div');
    kb.className = 'kb';
    kb.setAttribute('role', 'group');
    kb.setAttribute('aria-label', 'Варіанти відповіді');
    btns.forEach(function(b, i){
      var el;
      if(b.href){
        el = document.createElement('a');
        el.href = b.href; el.target = '_blank'; el.rel = 'noopener';
      } else {
        el = document.createElement('button');
        el.type = 'button';
        if(b.toggle){
          el.setAttribute('aria-pressed', b.on ? 'true' : 'false');
          el.addEventListener('click', function(){ b.toggle(el); });
        } else el.addEventListener('click', function(){ pick(b); });
      }
      el.textContent = label(b.t);
      if(b.wide || (!b.half && i === btns.length - 1 && btns.length % 2)) el.classList.add('wide');
      if(b.on) el.classList.add('on');
      if(b.k && b.toggle) el.setAttribute('data-k', b.k);
      if(b.sum) el.setAttribute('data-sum', '');
      kb.appendChild(el);
    });
    var last = body.lastElementChild;
    body.appendChild(kb);
    if(!tall(last)) down();
  }

  /* бот «друкує» кожну репліку, черга не дає реплікам переплутатись */
  var gen = 0; /* покоління діалогу: після перезапуску старі репліки з черги не доходять */
  function say(text, cls){
    var g = gen;
    q = q.then(function(){
      if(g !== gen) return;
      var t = showTyping();
      return wait(Math.min(1400, 450 + text.length * 6)).then(function(){ hideTyping(t); if(g === gen) bubble('in' + (cls ? ' ' + cls : ''), text); });
    });
    return q;
  }
  function bot(texts, btns){
    var g = gen;
    texts.forEach(function(text){ say(text); });
    if(btns) q = q.then(function(){ if(g === gen) keyboard(btns); });
    return q;
  }

  function setPh(text){ input.placeholder = text || PH; }

  /* у репліці гостя кнопка без емодзі на початку */
  function clean(t){ return t.replace(/^[^0-9A-Za-zЀ-ӿ«$]+\s/, ''); }
  /* підпис кнопки — без емодзі (23.12.2026); «＋» біля страв у кошику лишається */
  function label(t){ return t.charAt(0) === '＋' ? t : clean(t); }
  function pick(b){
    dropKb();
    bubble('out', clean(b.t), true);
    go(b.go, b);
  }

  function scrollToId(id){
    if(window.IMX_GO) return window.IMX_GO(id);
    var o = document.getElementById(id);
    if(o) o.scrollIntoView({behavior: CALM ? 'auto' : 'smooth', block:'start'});
  }

  var TOPICS = {bots:'Бот для Direct / Telegram', site:'Сайт', ai:'AI-агент', auto:'Автоматизація', tma:'Telegram Mini App'};
  function go(key, b){
    if(key.slice(0, 4) !== 'demo') st.inDemo = false;
    if(st.path[st.path.length - 1] !== key){ st.path.push(key); if(st.path.length > 10) st.path.shift(); }
    if(key === 'menu'){ st.step = null; setPh(); return bot(['Що вам потрібно?'], MENU); }
    if(TOPICS[key]) remember('topic', key);
    if(SCRIPT[key]){ var r = SCRIPT[key](); return bot(r[0], r[1]); }
    if(key === 'call') return callStart();
    if(key === 'call-day') return callTime(b.i);
    if(key === 'call-other') return callOther();
    if(key === 'call-slot'){ st.call = st.callDay + ', ' + b.v; st.callTime = b.v; st.brief = 'call'; st.topic = st.topic || 'Дзвінок'; return nextStep(); }
    if(key === 'nset') return nicheSet(b && b.k);
    if(key === 'niche-show') return nicheShow(window.IMX_NICHE_PICK.set(b.k));
    if(key === 'niche-reset'){ window.IMX_NICHE_PICK.set(null); return nicheAsk(); }
    if(key === 'niche'){ setNiche(b.k); return nextStep(); }
    if(key === 'niche-ok') return nextStep();
    if(key === 'niche-change'){ st.niche = ''; return askNiche(true); }
    if(key === 'niche-change-set'){ st.niche = ''; return nicheSet(); }
    if(key === 'task-skip'){ st.task = 'ще не визначився'; return nextStep(); }
    if(key === 'budget'){ st.budget = b.v; return nextStep(); }
    if(key === 'share') return share();
    if(key === 'quiz') return quiz(0);
    if(key === 'q') { st.quiz[b.f] = b.v; return quiz(b.n); }
    if(key === 'calc') return calcStart(b && b.keys);
    if(key === 'calc-done') return calcDone();
    if(key === 'kit') return toKit(b.keys);
    if(key === 'demo') return demoPick();
    if(key === 'demo-other') return bot(['Оберіть бізнес:'], DEMO_ORDER.map(function(k){ return {t:DEMO[k].n, go:'demo-go', k:k}; }).concat([BACK]));
    if(key === 'demo-go') return demoStart(b.k);
    if(key === 'demo-svc') return demoDay(b.i);
    if(key === 'demo-day') return demoTime(b.i);
    if(key === 'demo-time') return demoName(b.v);
    if(key === 'demo-opt') return demoOpt(b.v);
    if(key === 'demo-noname') return demoDone('');
    if(key === 'human') return human();
    if(key === 'lead'){
      st.topic = (b && b.topic) || st.topic || '';
      if(b && b.niche) setNiche(b.niche);
      st.brief = 'full';
      return nextStep();
    }
    if(key === 'pass'){ st.task = st.pending; st.topic = st.topic || 'Повідомлення в чаті'; st.brief = 'light'; return nextStep(); }
    if(key === 'contact'){ st.contact = ''; return nextStep(); }
    if(key === 'resend' || key === 'send') return send();
    if(key === 'review'){
      if(window.IMX_REVIEW_FORM) window.IMX_REVIEW_FORM();
      return bot(['Відкрив форму відгуку.'], [BACK]);
    }
    if(key === 'scroll'){
      scrollToId(b.to);
      return bot(['Відкрив на сторінці. Повертайтесь, якщо залишаться питання.'], [BACK]);
    }
  }

  /* ---------- підбір рішення: три питання ---------- */
  var QUIZ = [
    {f:'ch', t:'Питання 1 з 3. Де вам найчастіше пишуть клієнти?', a:[
      ['📸 Instagram', 'ig'], ['✈️ Telegram', 'tg'], ['📞 Дзвонять або на сайт', 'call'], ['🌱 Клієнтів онлайн поки мало', 'none']]},
    {f:'pain', t:'Питання 2 з 3. Що забирає найбільше часу?', a:[
      ['🔁 Одні й ті самі питання', 'faq'], ['📅 Запис і нагадування', 'book'], ['🛒 Замовлення й оплата', 'order'], ['📉 Заявки губляться', 'lost']]},
    {f:'web', t:'Питання 3 з 3. Сайт у вас уже є?', a:[['✅ Так, є', 'yes'], ['❌ Немає', 'no']]}
  ];
  var WHY = {
    'ig-bot':'Бот у Direct відповідатиме на питання й збиратиме заявки, поки ви зайняті.',
    'tg-bot':'Telegram-бот: меню, прайс, запис і заявки у ваш робочий чат.',
    'site':'Сайт-візитка з формою: клієнт знаходить вас у пошуку й лишає заявку без дзвінка.',
    'site-pro':'Розширений сайт або магазин: каталог із кошиком і оплатою, замовлення без листування.',
    'tma':'Telegram Mini App: запис із календарем або каталог з оплатою просто в Telegram.',
    'automation':'Автоматизація: кожна заявка потрапляє в CRM чи таблицю зі статусом, клієнт отримує нагадування за добу.'
  };
  function quiz(n){
    if(n === 0) st.quiz = {};
    if(n < QUIZ.length){
      var Q = QUIZ[n];
      return bot([Q.t], Q.a.map(function(x){ return {t:x[0], go:'q', f:Q.f, v:x[1], n:n + 1, wide:Q.a.length === 4}; }).concat(n ? [] : [BACK]));
    }
    var a = st.quiz, set = [];
    function add(k){ if(set.indexOf(k) < 0) set.push(k); }
    if(a.ch === 'ig') add('ig-bot');
    if(a.ch === 'tg') add('tg-bot');
    if(a.pain === 'faq' && !set.length) add(a.ch === 'none' ? 'ig-bot' : 'site');
    if(a.pain === 'book') add(a.ch === 'tg' ? 'tma' : 'automation');
    if(a.pain === 'order') add(a.ch === 'tg' ? 'tma' : 'site-pro');
    if(a.pain === 'lost') add('automation');
    if(a.web === 'no' && set.indexOf('site-pro') < 0 && set.indexOf('tma') < 0) add('site');
    if(!set.length) add('ig-bot');
    remember('keys', set);
    var lines = set.map(function(k){ return '• ' + WHY[k]; }).join('\n');
    var texts = ['Ось що вам підійде:\n' + lines];
    var r = quote(set);
    if(r) texts.push(fmt('Разом: від {lo}, запуск {term}.', sums(r)) + priceNote(r));
    texts.push('Це перший погляд. Точний склад і ціну назвемо після короткого брифу, разом із безкоштовним демо.');
    return bot(texts, [
      {t:'✍️ Замовити цей набір', go:'lead', topic:'Підбір: ' + names(set).join(', '), wide:true},
      {t:'🧮 Відкрити в конструкторі', go:'kit', keys:set},
      {t:'🔁 Пройти ще раз', go:'quiz'},
      BACK
    ]);
  }

  /* ---------- калькулятор набору: формула та сама, що в конструкторі ---------- */
  function kit(){ return window.IMX_KIT || null; }
  function quote(keys){ var K = kit(); return K && keys.length ? K.quote(keys) : null; }
  /* назви на випадок, коли конструктор ще не завантажився (вітання повторного візиту йде раніше) */
  var SVC = {'ig-bot':'Бот у Direct', 'tg-bot':'Telegram-бот', 'ai-agent':'AI-агент', site:'Сайт-візитка', 'site-pro':'Розширений сайт / магазин', automation:'Автоматизація процесів', tma:'Telegram Mini App'};
  function names(keys){
    var K = kit(), all = K ? K.items() : [];
    return keys.map(function(k){ var n = SVC[k] || k; all.forEach(function(it){ if(it.k === k) n = it.n; }); return n; });
  }
  function priceNote(r){
    if(r.pack) return r.how === 'part' ? fmt(' Дешевше пакетом «{pack}»: у ньому є ці послуги й інші.', r)
      : r.how === 'plus' ? fmt(' Це пакет «{pack}» і решта послуг зі знижкою.', r)
      : fmt(window.IMX_PROMO ? ' Це ціна пакета «{pack}» до 31 грудня.' : ' Це ціна пакета «{pack}».', r);
    if(window.IMX_PROMO) return fmt(' Звичайна ціна від {wasLo}, ціна запуску діє до 31 грудня.', sums(r));
    return r.pct ? fmt(' Окремо вийшло б від {wasLo}, економія до {pct}%.', sums(r)) : '';
  }
  function calcStart(pre){
    var K = kit();
    if(!K) return go('scroll', {to:'order'});
    st.calc = {};
    (pre || []).forEach(function(k){ st.calc[k] = true; });
    var btns = K.items().map(function(it){
      return {t:it.n, on:!!st.calc[it.k], toggle:function(el){
        st.calc[it.k] = !st.calc[it.k];
        /* візитка і розширений сайт — один сайт, як і в конструкторі */
        var other = it.k === 'site' ? 'site-pro' : (it.k === 'site-pro' ? 'site' : '');
        if(st.calc[it.k] && other && st.calc[other]){
          st.calc[other] = false;
          [].forEach.call(el.parentNode.children, function(x){ if(x.getAttribute('data-k') === other){ x.classList.remove('on'); x.setAttribute('aria-pressed', 'false'); } });
        }
        el.classList.toggle('on', st.calc[it.k]);
        el.setAttribute('aria-pressed', st.calc[it.k] ? 'true' : 'false');
        var sum = el.parentNode.querySelector('[data-sum]'), r = quote(chosen());
        if(sum) sum.textContent = r ? fmt('Порахувати: від {lo}', sums(r)) : 'Порахувати';
      }, k:it.k};
    });
    var r0 = quote(chosen());
    btns.push({t: r0 ? fmt('✅ Порахувати: від {lo}', sums(r0)) : '✅ Порахувати', go:'calc-done', wide:true, sum:true});
    btns.push(BACK);
    return bot(['Позначте потрібні послуги, і я порахую ціну набору з урахуванням знижки.'], btns);
  }
  function chosen(){ return Object.keys(st.calc).filter(function(k){ return st.calc[k]; }); }
  function calcDone(){
    var set = chosen(), r = quote(set);
    if(!r) return bot(['Позначте хоча б одну послугу.'], null).then(function(){ return calcStart(); });
    remember('keys', set);
    return bot([fmt('Набір: {list}.\nРазом: від {lo}, запуск {term}.', {list:names(set).join(', '), lo:window.IMX_MONEY(r.lo), hi:window.IMX_MONEY(r.hi), term:r.term}) + priceNote(r)], [
      {t:'✍️ Замовити цей набір', go:'lead', topic:'Набір: ' + names(set).join(', '), wide:true},
      {t:'🧮 Відкрити в конструкторі', go:'kit', keys:set},
      {t:'✏️ Змінити набір', go:'calc', keys:set},
      BACK
    ]);
  }
  /* типовий набір для ніші гостя: з чого зазвичай починають такі бізнеси */
  function nicheSet(k){
    if(k) setNiche(k);
    if(!st.niche || !NICHE_SET[st.niche]){
      return bot([st.niche === 'other' ? 'Для нетипової ніші краще підібрати рішення за три питання.' : 'Який у вас бізнес?'],
        st.niche === 'other' ? [{t:'🎯 Підібрати за 3 питання', go:'quiz', wide:true}, BACK]
        : nicheBtns('nset').concat([BACK]));
    }
    var set = NICHE_SET[st.niche], r = quote(set);
    remember('keys', set);
    var texts = ['Для ніші «' + nicheName(st.niche) + '» зазвичай починають із цього:\n' + set.map(function(x){ return '• ' + WHY[x]; }).join('\n')];
    if(r) texts.push(fmt('Разом: від {lo}, запуск {term}.', sums(r)) + priceNote(r));
    return bot(texts, [
      {t:'✍️ Замовити цей набір', go:'lead', topic:'Набір для ніші: ' + names(set).join(', '), wide:true},
      {t:'🧮 Відкрити в конструкторі', go:'kit', keys:set},
      {t:'🔁 Інша ніша', go:'niche-change-set'},
      BACK
    ]);
  }

  /* ---------- дзвінок: будь-який день за Києвом, три вікна або свій час ---------- */
  function callDays(){
    var out = [], now = kyiv(), add = now.h >= 17 ? 1 : 0;
    while(out.length < CALL.days){
      var d = kyiv(add);
      out.push({label:(add === 0 ? 'Сьогодні' : add === 1 ? 'Завтра' : WD[d.wd]) + ', ' + d.dm, add:add, iso:d.iso});
      add++;
    }
    return out;
  }
  function callStart(){
    st.callDays = callDays();
    return bot(['Домовимось про дзвінок: ' + CALL.len + ' у Telegram або телефоном, розберемо ваше завдання і скажемо ціну.', 'Який день зручний?'],
      st.callDays.map(function(d, i){ return {t:'📅 ' + d.label, go:'call-day', i:i}; }).concat([BACK]));
  }
  function callTime(i){
    var d = st.callDays[i], now = kyiv();
    st.callDay = d.label; st.callIso = d.iso; st.callIdx = i;
    var free = CALL.slots.filter(function(t){ return d.add > 0 || +t.slice(0, 2) > now.h + 1; });
    if(!free.length) return bot(['Сьогодні вікон уже немає. Оберіть інший день.'],
      st.callDays.filter(function(x){ return x.add > 0; }).map(function(x){ return {t:'📅 ' + x.label, go:'call-day', i:st.callDays.indexOf(x)}; }).concat([BACK]));
    return bot(['Час за Києвом:'], free.map(function(t){ return {t:'🕐 ' + t, go:'call-slot', v:t}; }).concat([{t:'✏️ Інший час', go:'call-other'}, BACK]));
  }
  /* свій час: гість пише «14:30» або «о 20», приймаємо з 9:00 до 21:00 */
  function callOther(){
    st.step = 'call-time';
    setPh('Наприклад, 14:30');
    return bot([fmt('Напишіть зручний час за Києвом, наприклад «14:30» або «о 20». Дзвонимо з {from}:00 до {to}:00.', CALL)], [BACK]);
  }
  function parseTime(v){
    var m = v.match(/(\d{1,2})\s*[:.\-]\s*(\d{2})/) || v.match(/(?:^|\D)(\d{1,2})(?!\d)/);
    if(!m) return '';
    var h = +m[1], mi = m[2] ? +m[2] : 0;
    if(/вечор|вечер|\bpm\b/i.test(v) && h < 12) h += 12;
    if(h > 23 || mi > 59) return '';
    return pad(h) + ':' + pad(mi);
  }
  function callCustom(text){
    var t = parseTime(text), d = st.callDays[st.callIdx] || st.callDays[0], now = kyiv(), h = +t.slice(0, 2), mi = +t.slice(3);
    if(!t) return bot(['Не розібрав час. Напишіть у форматі 14:30.'], [BACK]);
    if(h < CALL.from || h > CALL.to || (h === CALL.to && mi > 0)) return bot([fmt('О {t} ми зазвичай не дзвонимо. Напишіть час із {from}:00 до {to}:00.', {t:t.replace(/^0/, ''), from:CALL.from, to:CALL.to})], [BACK]);
    if(d.add === 0 && h <= now.h) return bot(['Цей час сьогодні вже минув. Напишіть пізніший або оберіть інший день.'], [{t:'📅 Інший день', go:'call'}, BACK]);
    st.step = null; setPh();
    st.call = d.label + ', ' + t; st.callDay = d.label; st.callIso = d.iso; st.callTime = t; st.brief = 'call'; st.topic = st.topic || 'Дзвінок';
    return nextStep();
  }

  /* поділитись ботом */
  function share(){
    var url = location.origin + location.pathname + '?bot=demo';
    var done = function(){ return bot(['Посилання скопійовано: ' + url], [BACK]); };
    if(navigator.share) return navigator.share({title:'Intromax', url:url}).then(function(){ return bot(['Дякуємо, що ділитесь!'], [BACK]); }, done);
    try{ navigator.clipboard.writeText(url).then(done, done); }catch(_){ done(); }
    return q;
  }

  function toKit(keys){
    var K = kit();
    if(K) K.set(keys);
    scrollToId('order');
    return bot(['Набір уже в конструкторі нижче: можна додати чи прибрати послуги, ціна перерахується.'], [BACK]);
  }

  /* ---------- «побудьте клієнтом»: умовний бізнес, запис чи замовлення, сповіщення власнику ---------- */
  var DEMO = {
    dent:{n:'Стоматологія', who:'стоматології', kind:'book', hi:'Вітаю! Я бот стоматології. На що вас записати?',
      items:[['Консультація', '300 ₴'], ['Професійна чистка', '1 200 ₴'], ['Лікування карієсу', 'від 1 500 ₴'], ['Відбілювання', '4 500 ₴']]},
    beauty:{n:'Салон краси', who:'салону краси', kind:'book', hi:'Вітаю! Я бот салону краси. Оберіть послугу:',
      items:[['Манікюр із покриттям', '650 ₴'], ['Стрижка', '500 ₴'], ['Фарбування', 'від 1 400 ₴'], ['Корекція брів', '350 ₴']]},
    edu:{n:'Курси й репетитори', who:'школи англійської', kind:'book', hi:'Вітаю! Я бот школи англійської. Що вас цікавить?',
      items:[['Пробний урок', 'безкоштовно'], ['Група A1, 8 занять', '2 400 ₴'], ['Індивідуальний урок', '450 ₴']]},
    food:{n:'Ресторан і доставка', who:'кавʼярні', kind:'order', hi:'Вітаю! Я бот кавʼярні. Що замовите? Можна кілька позицій.',
      items:[['Капучино', '75 ₴', 75], ['Чізкейк', '120 ₴', 120], ['Круасан', '65 ₴', 65], ['Тірамісу', '130 ₴', 130]],
      opts:['🛵 Доставка, 40–60 хв', '🏃 Заберу сам']},
    shop:{n:'Магазин', who:'магазину одягу', kind:'order', hi:'Вітаю! Я бот магазину одягу. Що додати в кошик?',
      items:[['Лляна сукня', '1 450 ₴', 1450], ['Сорочка', '990 ₴', 990], ['Джинси', '1 300 ₴', 1300], ['Шовкова хустка', '450 ₴', 450]],
      opts:['📦 Нова пошта', '🏬 Заберу в магазині']}
  };
  var DEMO_ORDER = ['dent', 'beauty', 'food', 'shop', 'edu'];
  var WD = ['нд', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'];

  function demoPick(){
    var n = window.IMX_NICHE;
    if(n && DEMO[n.k]) return demoStart(n.k);
    return bot(['Оберіть бізнес, і я покажу, як працює його бот. Клієнтом будете ви.'],
      DEMO_ORDER.map(function(k){ return {t:DEMO[k].n, go:'demo-go', k:k}; }).concat([BACK]));
  }
  function demoStart(k){
    var D = DEMO[k];
    st.demo = {k:k, cart:{}};
    st.inDemo = true;
    remember('demo', k);
    say('Демо: умовний бот ' + D.who + '. Нічого нікуди не надсилається, ціни умовні. Тепер ви клієнт 👇', 'demo-tag');
    if(D.kind === 'book'){
      return bot([D.hi], D.items.map(function(it, i){ return {t:it[0] + ' · ' + it[1], go:'demo-svc', i:i, wide:true}; }));
    }
    return bot([D.hi], cartBtns());
  }
  function cartSum(){
    var D = DEMO[st.demo.k], sum = 0, cnt = 0;
    D.items.forEach(function(it, i){ var c = st.demo.cart[i] || 0; sum += c * it[2]; cnt += c; });
    return {sum:sum, cnt:cnt};
  }
  function money(x){ return String(x).replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + ' ₴'; }
  function cartBtns(){
    var D = DEMO[st.demo.k];
    var btns = D.items.map(function(it, i){
      var had = st.demo.cart[i];
      return {t:'＋ ' + it[0] + ' · ' + it[1] + (had ? '  ×' + had : ''), on:!!had, wide:true, toggle:function(el){
        st.demo.cart[i] = (st.demo.cart[i] || 0) + 1;
        el.classList.add('on'); el.setAttribute('aria-pressed', 'true');
        el.textContent = '＋ ' + it[0] + ' · ' + it[1] + '  ×' + st.demo.cart[i];
        var c = cartSum(), done = el.parentNode.querySelector('[data-sum]');
        done.textContent = fmt('Оформити · {sum}', {sum:money(c.sum)});
        done.disabled = false;
      }};
    });
    btns.push({t:cartSum().cnt ? fmt('🧾 Оформити · {sum}', {sum:money(cartSum().sum)}) : '🧾 Оформити', wide:true, sum:true, toggle:function(el){
      if(!cartSum().cnt) return;
      dropKb();
      bubble('out', clean(el.textContent), true);
      var D2 = DEMO[st.demo.k];
      bot([fmt('У кошику {n} поз. на {sum}. Як отримаєте?', {n:cartSum().cnt, sum:money(cartSum().sum)})],
        D2.opts.map(function(o){ return {t:o, go:'demo-opt', v:clean(o), wide:true}; }));
    }});
    btns.push(BACK);
    return btns;
  }
  /* свій текст у демо: відповідає умовний бот своїми послугами й цінами, а не прайсом Intromax */
  function stem(t){ return t.toLowerCase().replace(/[іїы]/g, '\u0438').replace(/[єэё]/g, '\u0435').replace(/[ʼ’']/g, ''); }
  function demoText(text){
    var D = DEMO[st.demo.k], t = stem(text), best = 0, hit = [];
    D.items.forEach(function(it, i){
      var n = stem(it[0]).split(/[^a-zа-яґ0-9]+/).filter(function(w){ return w.length > 3 && t.indexOf(w.slice(0, Math.max(4, w.length - 2))) >= 0; }).length;
      if(n > best){ best = n; hit = [i]; } else if(n && n === best) hit.push(i);
    });
    var book = D.kind === 'book';
    if(hit.length === 1 && book) return demoDay(hit[0]);
    var btns = book ? D.items.map(function(it, i){ return {t:it[0] + ' · ' + it[1], go:'demo-svc', i:i, wide:true}; }).concat([BACK]) : cartBtns();
    var ask = book ? 'На що вас записати?' : 'Що додати в кошик?';
    if(!hit.length && /цін|цен|кошту|стоит|стоїть|скільки|сколько|прайс|price|₴|грн/i.test(text)) hit = D.items.map(function(it, i){ return i; });
    if(hit.length) return bot([hit.map(function(i){ return D.items[i][0] + ': ' + D.items[i][1]; }).join('\n') + '\n' + ask], btns);
    return bot(['Я умовний бот ' + D.who + ' і знаю лише послуги з кнопок. Ваш бот знатиме ваші послуги, ціни й вільні години.'], btns);
  }
  function days(){
    var out = [], now = kyiv(), add = now.h < 17 ? 0 : 1;
    while(out.length < 3){
      var d = kyiv(add);
      if(d.wd !== 0) out.push({label: add === 0 ? 'Сьогодні' : (add === 1 ? 'Завтра' : WD[d.wd]) + ', ' + d.dm, add:add, wd:d.wd});
      add++;
    }
    return out;
  }
  function demoDay(i){
    st.demo.svc = DEMO[st.demo.k].items[i];
    st.demo.days = days();
    return bot([fmt('{svc}, {price}. На який день?', {svc:st.demo.svc[0], price:st.demo.svc[1]})],
      st.demo.days.map(function(d, j){ return {t:'📅 ' + d.label, go:'demo-day', i:j, wide:j === 2}; }));
  }
  function demoTime(j){
    var d = st.demo.days[j], all = ['10:00', '11:30', '13:00', '15:30', '17:00', '18:30'], now = kyiv();
    st.demo.day = d.label;
    /* кілька вікон «зайняті», щоб розклад виглядав живим; сьогодні — лише ті, що ще попереду */
    var free = all.filter(function(t, i){
      if(d.add === 0 && +t.slice(0, 2) <= now.h + 1) return false;
      return (i + d.wd) % 3 !== 0;
    }).slice(0, 4);
    if(!free.length) free = ['18:30'];
    return bot(['Вільні вікна:'], free.map(function(t){ return {t:'🕐 ' + t, go:'demo-time', v:t}; }));
  }
  function demoName(t){
    st.demo.time = t;
    st.step = 'demo-name';
    setPh('Ваше імʼя');
    return bot(['Як вас записати? Напишіть імʼя.'], [{t:'⏭ Без імені', go:'demo-noname', wide:true}]);
  }
  function demoOpt(v){
    st.demo.opt = v;
    st.step = 'demo-name';
    setPh('Ваше імʼя');
    return bot(['На яке імʼя оформити?'], [{t:'⏭ Без імені', go:'demo-noname', wide:true}]);
  }
  function demoDone(name){
    st.step = null;
    st.inDemo = false;
    setPh();
    var D = DEMO[st.demo.k], who = name ? esc(name) : 'Гість', note;
    if(D.kind === 'book'){
      var o = {name:esc(name), svc:st.demo.svc[0], day:st.demo.day.toLowerCase(), time:st.demo.time};
      say(fmt(name ? 'Готово, {name}! {svc}, {day} о {time}. Нагадаю за добу й за дві години до візиту.'
        : 'Готово! {svc}, {day} о {time}. Нагадаю за добу й за дві години до візиту.', o));
      note = fmt('🆕 Новий запис\n{svc}\n{day}, {time}\nКлієнт: {who}', {svc:st.demo.svc[0], day:st.demo.day, time:st.demo.time, who:who});
    } else {
      var c = cartSum(), list = D.items.filter(function(it, i){ return st.demo.cart[i]; })
        .map(function(it){ return it[0] + ' ×' + st.demo.cart[D.items.indexOf(it)]; }).join(', ');
      var o2 = {name:esc(name), sum:money(c.sum), opt:st.demo.opt.toLowerCase()};
      say(fmt(name ? 'Дякуємо, {name}! Замовлення на {sum} прийнято ({opt}). Надішлемо підтвердження, щойно все буде готово.'
        : 'Дякуємо! Замовлення на {sum} прийнято ({opt}). Надішлемо підтвердження, щойно все буде готово.', o2));
      note = fmt('🆕 Нове замовлення · {sum}\n{list}\n{opt}\nКлієнт: {who}', {sum:money(c.sum), list:list, opt:st.demo.opt, who:who});
    }
    say('<b>Так це в ту ж секунду бачить власник у Telegram</b>' + note, 'note');
    return bot(['Це умовний приклад. Ваш бот так само знатиме ваші послуги, ціни й вільні години, а заявки надходитимуть вам у Telegram.'], [
      {t:'✍️ Хочу такого бота', go:'lead', topic:'Бот, як у демо: ' + D.n, niche:st.demo.k, wide:true},
      {t:'🔁 Інший бізнес', go:'demo-other'},
      BACK
    ]);
  }

  /* ---------- людина: живий чат. Повідомлення йдуть на /api/chat і далі нам у Telegram,
     відповіді з Telegram сайт забирає опитуванням кожні кілька секунд (устрій — functions/_lib/chat.js).
     Код розмови (sid) живе в localStorage, тож після оновлення сторінки листування триває ---------- */
  var TGME = 'https://t.me/Intromax_tech';
  var MENUW = /^\s*(меню|menu|назад|back|старт|start|головна|главная|на початок|в начало|спочатку|сначала)\s*[.!]?\s*$/i;
  var live = {on:false, sid:'', after:0, ack:false, closed:false, timer:null, last:0, waiting:false};
  function sidNew(){ var x = ''; while(x.length < 16) x += Math.random().toString(36).slice(2); return x.slice(0, 16); }
  function liveLoad(){
    var raw = store.get('imxLive'), o = null;
    try{ o = JSON.parse(raw || 'null'); }catch(_){ o = null; }
    if(!o || !o.sid || Date.now() - (o.t || 0) > 2 * 3600e3) return;
    live.sid = o.sid; live.after = o.after || 0; live.ack = !!o.ack; live.on = true; live.last = o.t;
  }
  function liveSave(){ store.set('imxLive', JSON.stringify({sid:live.sid, after:live.after, ack:live.ack, t:Date.now()})); }
  function human(){
    st.topic = 'Питання до людини';
    st.brief = 'light';
    st.step = 'live';
    if(!live.sid) live.sid = sidNew();
    live.on = true; live.closed = false;
    setPh('Ваше питання');
    var n = night(), t = kyiv();
    return bot(['Кличу людину 🙋 Далі бот мовчить. Напишіть питання просто сюди: Максим отримає його в Telegram і відповість у цьому чаті.' +
      (n ? fmt('\nЗараз у Києві {hm}, тож відповідь, найімовірніше, буде зранку. Додайте контакт, щоб ми точно вас знайшли.', t) : ''),
      'Зручніше в месенджері? Пишіть туди, це теж до нас.'],
      [{t:'✈️ Написати в Telegram', href:TGME}, {t:'📲 Написати в Direct', href:DIRECT}, BACK]);
  }
  function liveSend(text){
    var g = gen;
    live.last = Date.now();
    q = q.then(function(){
      var ty = showTyping();
      return fetch('/api/chat', {method:'POST', headers:{'Content-Type':'application/json'},
        body:JSON.stringify({sid:live.sid, text:text, page:location.pathname, niche:st.niche ? nicheName(st.niche) : ''})})
      .then(function(r){ return r.ok ? r.json() : null; }, function(){ return null; })
      .then(function(r){
        hideTyping(ty);
        if(g !== gen) return;
        if(!r || !r.ok){
          bubble('in', 'Не вдалось передати: зник звʼязок із сервером. Напишіть нам у Telegram або Direct, відповімо там.');
          keyboard([{t:'✈️ Написати в Telegram', href:TGME}, {t:'📲 Написати в Direct', href:DIRECT}, BACK]);
          return;
        }
        if(r.after > live.after) live.after = r.after;
        live.ack = !!r.ack; live.closed = false;
        liveSave();
        if(r.delivered === false){
          bubble('in sys', 'Повідомлення збережено, але до Telegram поки не дійшло. Напишіть нам у Telegram, так швидше.');
          keyboard([{t:'✈️ Написати в Telegram', href:TGME}, BACK]);
        } else if(!live.waiting && !live.ack){
          live.waiting = true;
          status('кличемо людину…');
          bubble('in sys', 'Передав Максиму ✅ Повідомлення вже в нього в Telegram. Можна писати далі, відповідь зʼявиться тут.');
        }
        livePoll(true);
      });
    });
    return q;
  }
  var title0 = document.title, unreadN = 0;
  function unread(){ unreadN++; document.title = '💬 ' + unreadN + ' · ' + title0; }
  document.addEventListener('visibilitychange', function(){
    if(document.hidden) return;
    unreadN = 0; document.title = title0;
    if(live.on) livePoll(true);
  });
  function livePoll(now){
    clearTimeout(live.timer);
    if(!live.on || !live.sid) return;
    if(Date.now() - live.last > 30 * 60e3) return; /* пів години тиші: зупиняємось, нове повідомлення запустить знову */
    live.timer = setTimeout(function(){
      fetch('/api/chat?sid=' + live.sid + '&after=' + live.after, {cache:'no-store'})
      .then(function(r){ return r.ok ? r.json() : null; }, function(){ return null; })
      .then(function(r){
        if(r){
          if(r.ack && !live.ack){ live.ack = true; live.waiting = false; status('Максим на звʼязку'); bubble('in sys', 'Максим на звʼязку 👋'); }
          (r.msgs || []).forEach(function(m){
            if(m.id <= live.after) return;
            live.after = m.id; live.last = Date.now();
            bubble('in human', '<span class="who">Максим</span>' + esc(m.text).replace(/\n/g, '<br>'));
            if(document.hidden) unread();
          });
          if(r.closed && !live.closed){
            live.closed = true; live.on = false; live.waiting = false; status();
            bubble('in sys', 'Максим завершив розмову. Якщо щось ще, пишіть сюди, ми отримаємо.');
            keyboard([BACK]);
          }
          liveSave();
        }
        livePoll();
      });
    }, now ? 0 : (document.hidden ? 20000 : 4000));
  }
  liveLoad();
  if(live.on) livePoll(true);

  /* ---------- заявка: короткий бриф. Повний — ніша, завдання, бюджет, контакт;
     для дзвінка — ніша й контакт; для переданого повідомлення — лише контакт ---------- */
  function nextStep(){
    var full = st.brief === 'full', call = st.brief === 'call';
    if((full || call) && !st.niche) return askNiche();
    if(full && !st.task) return askTask();
    if(full && !st.budget) return askBudget();
    if(!st.contact) return askContact();
    return summary();
  }
  function askNiche(force){
    st.step = null; setPh();
    var n = !force && !st.niche && window.IMX_NICHE ? window.IMX_NICHE.k : '';
    if(n && NICHE_SET[n]){
      return bot(['Ваш бізнес — ' + nicheName(n).toLowerCase() + '?'], [{t:'✅ Так', go:'niche', k:n}, {t:'✏️ Інший', go:'niche-change'}, BACK]);
    }
    return bot([st.call ? 'Записав: ' + st.call + '. Ще два кроки. Який у вас бізнес?' : 'Кілька кнопок і одне повідомлення, щоб ми підготувались до розмови. Який у вас бізнес?'],
      nicheBtns('niche').concat([BACK]));
  }
  function askTask(){
    st.step = 'task';
    setPh(st.topic ? 'Що саме потрібно?' : 'Наприклад: бот, щоб записував на манікюр');
    return bot([st.topic ? 'Що саме потрібно зробити? Одним повідомленням.' : 'Що потрібно зробити? Одним повідомленням, як є.'],
      [{t:'⏭ Поки не знаю, порадьте', go:'task-skip', wide:true}, BACK]);
  }
  function askBudget(){
    st.step = null; setPh();
    return bot(['Який бюджет закладаєте? Це не фіксує ціну, лише допомагає запропонувати доречне.'], [
      {t:'до 4 500 грн', go:'budget', v:'до 4 500 грн'}, {t:'4 500–13 500 грн', go:'budget', v:'4 500–13 500 грн'},
      {t:'13 500 грн і більше', go:'budget', v:'13 500+ грн'}, {t:'🤷 Ще не знаю', go:'budget', v:'не визначено'}, BACK
    ]);
  }
  function askContact(){
    st.step = 'contact';
    setPh('+380… або @нік');
    return bot(['Куди відповісти? Напишіть телефон або @нік у Telegram.' +
      '<span class="fine">Надсилаючи контакт, ви погоджуєтесь із <a href="/privacy" target="_blank" rel="noopener">політикою конфіденційності</a>.</span>'], [BACK]);
  }
  function validContact(v){
    return (v.replace(/\D/g, '').length >= 9 && v.replace(/[\d\s()+\-.]/g, '').length <= 3) || /@[A-Za-z0-9_]{4,}/.test(v) || /\S+@\S+\.\S+/.test(v);
  }
  /* контакт усередині довшого повідомлення: «потрібен бот, мій номер 067 123 45 67» */
  function findContact(v){
    var m = v.match(/(\+?\d[\d\s()\-]{8,}\d)/) || v.match(/@[A-Za-z0-9_]{4,}/) || v.match(/\S+@\S+\.\S+/);
    if(!m) return '';
    if(m[0].charAt(0) !== '@' && m[0].replace(/\D/g, '').length < 9) return '';
    return m[0].trim();
  }
  function leadFields(){
    var f = [];
    if(st.niche) f.push({label:'Ніша', value:nicheName(st.niche) || st.niche});
    f.push({label:'Що цікавить', value:st.topic || 'не обрано'});
    if(st.task) f.push({label:'Завдання', value:st.task});
    if(st.budget) f.push({label:'Бюджет', value:st.budget});
    if(st.call) f.push({label:'Дзвінок', value:st.call + ' (Київ)'});
    f.push({label:'Контакт', value:st.contact});
    return f;
  }
  function summary(){
    st.step = 'confirm';
    setPh();
    var lines = leadFields().map(function(x){ return x.label + ': ' + esc(x.value); }).join('\n');
    return bot(['Перевірте заявку:\n' + lines], [
      {t:'✅ Надіслати', go:'send', wide:true},
      {t:'✏️ Змінити контакт', go:'contact'},
      BACK
    ]);
  }

  function send(){
    if(st.sending) return q;
    st.sending = true;
    st.step = null;
    setPh();
    q = q.then(function(){
      var t = showTyping();
      return fetch('/api/lead', {
        method:'POST',
        headers:{'Content-Type':'application/json'},
        body: JSON.stringify({
          type:'chat',
          title:'Заявка з чату на сайті',
          fields: leadFields().concat([
            {label:'Шлях у чаті', value: st.path.join(' → ') || '—'},
            {label:'Звідки', value:'чат-бот у першому екрані'}
          ]),
          call: st.call ? {date: st.callIso, time: st.callTime} : undefined,
          page: location.href
        })
      })
      .then(function(res){
        if(!res.ok) return null;
        return res.json ? res.json().then(null, function(){ return {ok:true}; }) : {ok:true};
      }, function(){ return null; })
      .then(function(r){
        hideTyping(t);
        st.sending = false;
        if(r){
          window.dispatchEvent(new CustomEvent('lead-done', {detail:{source:'chat'}}));
          var wasCall = st.call;
          st.topic = st.task = st.budget = st.call = st.contact = st.pending = '';
          st.brief = 'full';
          store.set('imxLead', '1');
          bubble('in', (wasCall ? 'Дзвінок записано ✅ ' + wasCall + ' за Києвом. Перед розмовою напишемо, щоб підтвердити.'
            : 'Заявку надіслано ✅ Відповімо протягом доби з ціною, строком і демо під вашу нішу.') +
            (night() ? fmt('\nЗараз у Києві {hm}, тож напишемо зранку. А бот, як бачите, працює й уночі.', kyiv()) : ''));
          if(wasCall && r.code && r.bot){
            /* нагадування клієнту: він сам вмикає його кнопкою Start у нашому Telegram-боті */
            bubble('in', 'Нагадати вам за годину до дзвінка? Натисніть кнопку, а в Telegram — Start. Так само ваш бот нагадуватиме клієнтам про запис.');
            keyboard([{t:'🔔 Нагадати в Telegram', href:'https://t.me/' + r.bot + '?start=r_' + r.code, wide:true}, {t:'📤 Поділитись ботом', go:'share'}, BACK]);
          } else keyboard([{t:'📤 Поділитись ботом', go:'share'}, BACK]);
        } else {
          bubble('in', 'Заявка не надіслалась: зник зв’язок із сервером. Надішліть ще раз або напишіть нам у Direct.');
          keyboard([{t:'🔁 Надіслати ще раз', go:'resend'}, {t:'✈️ Написати в Telegram', href:TGME}, {t:'📲 Написати в Direct', href:DIRECT}, BACK]);
        }
      });
    });
    return q;
  }

  /* ---------- вільний текст: ключові слова українською, російською й англійською, з типовими помилками.
     Порядок важливий: спершу конкретні питання, потім послуги, ціни — наостанок ---------- */
  var INTENTS = [
    ['human', /людин|оператор|менеджер|человек|живий|живой|human|operator|manager|real person/i],
    ['call', /дзвін|дзвон|звон|созвон|зідзвон|консультац|зустріч|встреч|\bcall\b|meeting|поговорити|поговорить/i],
    ['f_pass', /парол|password/i],
    ['f_ban', /блок|бан(ят|ять|и|ы)?(\s|$|\?)|\bban|block|заблок/i],
    ['demo', /демо|demo|спробу|попробо|потестит|протестув|як (це )?працює|как (это )?работает|how (does )?it work|show me/i],
    ['reviews', /відгук|отзыв|review/i],
    ['cases', /кейс|портфол|ваші роботи|ваши работы|приклади робіт|примеры работ|portfolio|\bcase/i],
    ['f_time', /строк|термін|срок|як швидко|как быстро|скільки (днів|часу|триває|чекати)|сколько (дней|времени|ждать)|коли буде готов|когда будет готов|how long|deadline/i],
    ['f_pay', /оплат|передоплат|предоплат|аванс|розстрочк|рассрочк|prepay|payment|\bpay\b/i],
    ['f_support', /підтримк|поддержк|супровід|сопровожд|support|maintenance/i],
    ['f_miss', /не зрозуміє|не поймет|не поймёт|не понимает|не розуміє|doesn.?t understand/i],
    ['quiz', /що (мені )?(обрати|вибрати|краще|підійде)|что (мне )?(выбрать|лучше|подойдет)|не знаю|порадь|посоветуй|підбер|подбер|recommend|what should i/i],
    ['ai', /голосов|voice|(^|[^a-zа-яіїєґ])(ai|аі|ші|ии|gpt|чат ?гпт)([^a-zа-яіїєґ]|$)|штучн|искусствен|нейро|artificial|розумн/i],
    ['tma', /mini ?app|міні.?(ап|застос)|мини.?(ап|прил)|застосун|приложени|web ?app/i],
    ['auto', /автоматиз|automat|crm|срм|таблиц|spreadsheet|sheets|n8n|нагадуван|напоминан|reminder|інтеграц|интеграц|integrat/i],
    ['site', /магазин|кошик|корзин|каталог|shop|store|cart|сайт|лендін|лендин|візитк|визитк|website|\bsite|landing|домен|domain/i],
    ['bots', /бот|bot|direct|дірект|директ|інст|инст|insta|телеграм|телеграмм|telegram|(^|\s)(тг|tg)(\s|$)|вайбер|viber|whats ?app|ватсап/i],
    ['price', /ціна|ціни|цін[уиі]|цен[аыу]|вартіст|стоимост|скільки|скіко|скок|сколько|почім|почем|прайс|price|cost|how much|бюджет|budget|грн|\$/i],
    ['calc', /порахува|посчита|калькул|calculat|набір|набор|bundle|комплект/i],
    ['thanks', /дяку|спасиб|thank|thx|дякс/i],
    ['greet', /^(привіт|вітаю|добр(ий|ого|ый)|здравств|здоров|хай|hello|hi|hey|салют|прив)/i]
  ];
  /* слова з одруківками: «ціна» ↔ «цiна», «автоматизаця», «телегам». Відстань Левенштейна до словника,
     1 заміна для коротких слів, 2 для довгих; перша літера має збігатися */
  /* словник записано як регулярні вирази, щоб збирач перекладів його не чіпав: це ключові слова, а не тексти */
  var FUZZY = [
    ['bots', /телеграм телеграмм інстаграм инстаграм директ візитка/.source],
    ['site', /сайт візитка визитка магазин лендінг лендинг каталог/.source],
    ['ai', /агент голосові голосовые штучний нейронка/.source],
    ['auto', /автоматизація автоматизация нагадування напоминание інтеграція интеграция/.source],
    ['tma', /застосунок приложение мініап/.source],
    ['price', /ціна ціни вартість стоимость скільки сколько прайс коштує стоит бюджет/.source],
    ['calc', /порахувати посчитать калькулятор комплект набір набор/.source],
    ['quiz', /підібрати підберіть підбери подобрать подберите подбери порадьте посоветуйте/.source],
    ['demo', /демо спробувати попробовать приклад пример/.source],
    ['reviews', /відгуки отзывы/.source],
    ['cases', /кейси кейсы портфоліо портфолио/.source],
    ['f_time', /строки терміни сроки швидко быстро/.source],
    ['f_pay', /оплата передоплата предоплата/.source],
    ['f_support', /підтримка поддержка/.source],
    ['f_pass', /пароль/.source],
    ['f_ban', /блокування блокировка забанять забанят/.source],
    ['human', /людина человек оператор менеджер/.source],
    ['call', /дзвінок звонок созвон консультація консультация зустріч встреча/.source]
  ];
  function lev(a, b){
    var m = a.length, n = b.length, prev = [], cur = [], i, j;
    for(j = 0; j <= n; j++) prev[j] = j;
    for(i = 1; i <= m; i++){
      cur = [i];
      for(j = 1; j <= n; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = cur;
    }
    return prev[n];
  }
  function fuzzy(t){
    var words = t.replace(/ё/g, '\u0435').split(/[^a-zа-яіїєґ']+/i).filter(function(w){ return w.length >= 4; });
    for(var w = 0; w < words.length; w++){
      var word = words[w], max = word.length >= 7 ? 2 : 1;
      for(var i = 0; i < FUZZY.length; i++){
        var dict = FUZZY[i][1].split(' ');
        for(var d = 0; d < dict.length; d++){
          if(dict[d][0] === word[0] && Math.abs(dict[d].length - word.length) <= max && lev(word, dict[d]) <= max) return FUZZY[i][0];
        }
      }
    }
    return '';
  }
  function understand(text){
    var t = text.toLowerCase();
    for(var i = 0; i < INTENTS.length; i++) if(INTENTS[i][1].test(t)) return INTENTS[i][0];
    return fuzzy(t);
  }

  form.addEventListener('submit', function(e){
    e.preventDefault();
    var text = input.value.trim();
    if(!text) return;
    input.value = '';
    start();
    if(playing) stopQueue();
    dropKb();
    bubble('out', text, true);
    /* «меню» або «назад» словом повертає в меню з будь-якого кроку */
    if(MENUW.test(text)){ st.step = null; setPh(); go('menu'); return; }
    /* після «покликати людину» бот мовчить: усе йде Максиму. Так само, коли Максим уже на звʼязку */
    if(st.step === 'live' || (live.on && live.ack && !live.closed && !st.step)){ st.step = 'live'; liveSend(text); return; }
    if(st.step === 'call-time'){ callCustom(text); return; }
    if(st.step === 'task'){
      st.task = text;
      var c = findContact(text);
      if(c) st.contact = c;
      nextStep();
      return;
    }
    if(st.step === 'contact'){
      var cc = validContact(text) ? text : findContact(text);
      if(cc){ st.contact = cc; nextStep(); }
      else bot(['Не бачу тут телефону чи ніка. Напишіть номер у форматі +380… або @нік у Telegram.'], [BACK]);
      return;
    }
    if(st.step === 'demo-name'){ demoDone(text.slice(0, 40)); return; }
    if(st.inDemo){
      if(!findContact(text) && !/(^|[^а-яіїєґ])бот|сайт|[іи]нтромакс|intromax|автоматиз|заявк|людин|человек/i.test(text)){ demoText(text); return; }
      st.inDemo = false;
    }
    st.step = null;
    setPh();
    /* контакт без пояснень: одразу пропонуємо передати */
    if(validContact(text) && text.length < 60){
      st.contact = findContact(text) || text;
      st.pending = st.pending || 'Залишив контакт у чаті';
      bot(['Схоже, це ваш контакт. Передати його нам, щоб ми написали вам?'], [{t:'✍️ Так, передати', go:'pass'}, BACK]);
      return;
    }
    st.pending = text;
    /* контакт усередині повідомлення — одразу заявка, без AI */
    if(findContact(text)) return basic(text);
    if(ai.off) return basic(text);
    aiAsk(text);
  });

  /* базовий бот: ключові слова. Працює, коли AI-агент вимкнений, уперся в ліміт або не відповів */
  function basic(text){
    var intent = understand(text), c3 = findContact(text);
    var LEADW = /замов|заказ|заявк|order|хочу|want|потрібен|потрібна|потрібно|нужен|нужна|нужно|need|почнемо|начнем|давайте/i;
    if(c3 || (LEADW.test(text) && (!intent || TOPICS[intent]))){
      st.task = text; st.topic = TOPICS[intent] || 'Повідомлення в чаті'; st.brief = 'full';
      if(c3) st.contact = c3;
      bot(['Зрозумів, передам це нам. Ще пара кнопок, щоб відповісти по суті.'], null).then(nextStep);
      return;
    }
    if(intent === 'greet'){ bot(['Привіт 👋 Чим допомогти? Можна обрати кнопку або написати своїми словами: «скільки коштує бот», «потрібен сайт для кавʼярні».'], MENU); return; }
    if(intent === 'thanks'){ bot(['Будь ласка! Якщо щось ще, я тут.'], MENU); return; }
    if(intent){ go(intent); return; }
    bot(['Тут я не впевнений. Я базовий бот: розумію кнопки й ключові слова, а живу мову повністю розбирає AI-агент.',
         'Передати ваше повідомлення людині? Додасте контакт, і ми відповімо особисто.'],
        [{t:'✍️ Так, передати', go:'pass'}, {t:'🧠 Що вміє AI-агент', go:'ai'}, BACK]);
  }

  /* ---------- AI-агент: власний текст гостя (поза кроками заявки) іде на /api/ai, кнопки лишаються базовим ботом.
     Відповідь підписана «AI-агент», під нею кнопка наступного кроку. Без відповіді (немає ключа, ліміт, збій)
     чат до кінця візиту відповідає по-старому, ключовими словами ---------- */
  var ai = {off:false, sid:'', hist:[]};
  var AI_BTN = {
    lead:{t:'✍️ Залишити заявку', go:'lead'},
    call:{t:'📞 Записатись на дзвінок', go:'call'},
    human:{t:'🙋 Покликати людину', go:'human'},
    calc:{t:'🧮 Порахувати набір', go:'calc'},
    quiz:{t:'🎯 Підібрати рішення за 3 питання', go:'quiz', wide:true},
    demo:{t:'👆 Спробувати бота як клієнт', go:'demo', wide:true},
    cases:{t:'📂 Кейси', go:'cases'},
    price:{t:'💰 Ціни', go:'price'},
    services:{t:'🧩 Послуги', go:'services'}
  };
  function aiButtons(r){
    if(r.action === 'none' && r.status !== 'unknown') return MENU;
    var out = [];
    if(TOPICS[r.action]) out.push({t:'👉 Детальніше', go:r.action}, {t:'✍️ Замовити', go:'lead', topic:TOPICS[r.action]});
    else if(AI_BTN[r.action]) out.push(AI_BTN[r.action]);
    if(r.status === 'unknown' && r.action !== 'human') out.push(AI_BTN.human);
    out.push(BACK);
    return out;
  }
  function aiAsk(text){
    var g = gen;
    if(!ai.sid) ai.sid = sidNew();
    q = q.then(function(){
      var ty = showTyping(), ctl = window.AbortController ? new AbortController() : null;
      var timer = setTimeout(function(){ if(ctl) ctl.abort(); }, 20000);
      return fetch('/api/ai', {method:'POST', headers:{'Content-Type':'application/json'}, signal:ctl ? ctl.signal : undefined,
        body:JSON.stringify({sid:ai.sid, text:text, hist:ai.hist, lang:document.documentElement.lang || 'uk',
          page:location.pathname, niche:st.niche ? nicheName(st.niche) : ''})})
      .then(function(r){ return r.ok ? r.json() : null; }, function(){ return null; })
      .then(function(r){
        clearTimeout(timer);
        hideTyping(ty);
        if(g !== gen) return;
        if(!r || !r.ok || !r.answer){ ai.off = true; return basic(text); }
        ai.hist.push({r:'u', t:text}, {r:'a', t:r.answer});
        if(ai.hist.length > 8) ai.hist = ai.hist.slice(-8);
        if(r.action === 'lead' && text.length > 20) st.task = text;
        if(TOPICS[r.action]) remember('topic', r.action);
        bubble('in ai', '<span class="who">AI-агент</span>' + esc(r.answer));
        var btns = aiButtons(r);
        if(/відгук|отзыв|review/i.test(text)) btns = [{t:'⭐ Відгуки на сторінці', go:'scroll', to:'reviews', wide:true}, {t:'📝 Залишити відгук', go:'review', wide:true}].concat(btns);
        keyboard(btns);
      });
    });
    return q;
  }

  /* вітання починається, коли телефон з'явився після заставки і його видно на екрані
     (на телефоні вікно чату нижче першого екрана) */
  var started = false;
  /* посилання з DM чи візитки: ?bot=quiz | calc | price | call | cases | faq | lead | demo | demo-dent … | niche-beauty … */
  var ROUTE = (location.search.match(/[?&]bot=([\w-]+)/) || [])[1] || '';
  function route(){
    var m;
    if((m = ROUTE.match(/^demo-(\w+)$/)) && DEMO[m[1]]) return demoStart(m[1]);
    if((m = ROUTE.match(/^niche-(\w+)$/)) && NICHE_SET[m[1]]) return nicheSet(m[1]);
    if(/^(quiz|calc|price|call|cases|faq|lead|demo|services)$/.test(ROUTE)) return go(ROUTE);
    return bot(['Що вам потрібно?'], MENU);
  }
  /* готові репліки без «друкує…»: перший екран чату має бути заповнений ще до приходу гостя */
  function now(text, cls){
    var b = bubble('in now' + (cls ? ' ' + cls : ''), text, true);
    return b;
  }
  function instant(btns){
    keyboard(btns);
    var kb = body.querySelector('.kb');
    kb.classList.add('now');
    return kb;
  }
  var SHORT = window.matchMedia && matchMedia('(max-width:700px) and (max-height:600px), (orientation:landscape) and (max-height:500px) and (min-width:640px)').matches;
  function nicheGrid(){
    var P = window.IMX_NICHE_PICK;
    var btns = (P ? P.list : []).map(function(x){ return {t:x.t, go:'niche-show', k:x.k, half:true}; });
    btns.push({t:'Інше', go:'nset', k:'other', half:true});
    instant(btns).classList.add('kb-niches');
  }
  function nicheAsk(){
    now('Покажемо на прикладі вашої ніші', 'greet');
    nicheGrid();
  }
  function greet(){
    var one = 'Привіт! Я бот Intromax. Так само відповідатиме бот у вашому Direct чи Telegram: за секунду, навіть о третій ночі.';
    var two = 'Покажемо на прикладі вашої ніші';
    if(SHORT) now(one + '\n' + two, 'greet');
    else { now(one, 'greet'); now(two, 'greet'); }
  }

  /* нічна переписка обраної ніші. quick — збережена ніша: усе одразу, без появ по черзі */
  var playing = false;
  function nicheShow(n, quick){
    if(!n) return nicheAsk();
    var all = body.querySelectorAll('.bubble.out'), guest = all[all.length - 1];
    if(!guest) guest = bubble('out now', n.t, true);
    var fast = quick || CALM, g = gen;
    var cls = fast ? ' now' : ' play';
    function top(){ body.scrollTop = guest.offsetTop - 8; }
    var steps = [
      function(){
        var m = document.createElement('div');
        m.className = 'chat-meta' + (fast ? ' now' : '');
        m.textContent = n.where + ' · ' + n.time;
        body.appendChild(m);
      },
      function(){ bubble('out' + cls, n.q, true); },
      function(){ bubble('in' + cls, n.a, true); },
      function(){ bubble('in demo-tag' + cls, 'Приклад умовний, але так само ваш бот відповість за секунду, навіть уночі.', true); },
      function(){
        var btns = [{t:'Спробувати бота як клієнт', go:'demo', wide:true}, {t:'Ціни', go:'price', half:true}, {t:'Заявка', go:'lead', half:true}];
        if(quick) btns.push({t:'Інший', go:'niche-reset', wide:true});
        keyboard(btns);
        if(fast) body.querySelector('.kb').classList.add('now');
        playing = false;
      }
    ];
    if(fast){
      steps.forEach(function(f){ f(); });
      top();
      var ask = guest.nextElementSibling && guest.nextElementSibling.nextElementSibling;
      if(quick && ask) body.scrollTop = Math.max(body.scrollTop, Math.min(body.scrollHeight - body.clientHeight, ask.offsetTop - 8));
      return q;
    }
    playing = true;
    top();
    steps.forEach(function(f){
      q = q.then(function(){
        if(g !== gen) return;
        return new Promise(function(res){ setTimeout(function(){ if(g === gen){ f(); top(); } res(); }, 300); });
      });
    });
    return q;
  }
  /* обірвати те, що ще «друкується»: репліки з попередньої черги не доходять */
  function stopQueue(){
    gen++; q = Promise.resolve(); playing = false;
    [].forEach.call(body.querySelectorAll('.bubble.typing'), function(t){ t.remove(); });
    statusEl.textContent = statusBase;
    statusEl.classList.remove('typing');
  }
  menuBtn.addEventListener('click', function(){
    if(st.sending) return;
    start();
    stopQueue();
    dropKb();
    st.step = null; st.inDemo = false; setPh();
    var seen = body.lastElementChild;
    if(seen && seen.textContent === 'Що вам потрібно?') seen.remove();
    var head = now('Що вам потрібно?');
    instant(MENU);
    body.scrollTop = head.offsetTop - 8;
  });

  function start(){
    if(started) return;
    started = true;
    body.innerHTML = '';
    var n = window.IMX_NICHE, back = store.get('imxLead');
    if(ROUTE){
      say('Привіт 👋 Я бот Intromax. Кнопки тут — базовий бот, а на питання своїми словами відповідає AI-агент. Так само може відповідати ваш.');
      route();
      return;
    }
    if(back){
      now('З поверненням 👋 Ваша заявка вже в нас. Можете роздивитись інше або поставити питання.');
      instant(MENU);
    } else if(mem.topic || (mem.keys && mem.keys.length)){
      var what = mem.keys && mem.keys.length ? names(mem.keys).join(' + ') : TOPICS[mem.topic];
      now('З поверненням 👋 Минулого разу ви дивились: ' + what + '. Продовжимо?');
      instant([
        mem.keys && mem.keys.length ? {t:'🧮 Порахувати цей набір', go:'calc', keys:mem.keys, wide:true} : {t:'▶️ Продовжити', go:mem.topic, wide:true},
        {t:'✍️ Залишити заявку', go:'lead'}, BACK
      ]);
    } else if(n){
      greet();
      nicheShow(n, true);
      return;
    } else {
      greet();
      nicheGrid();
    }
    body.scrollTop = 0;
  }
  /* зміна ніші в першому екрані: якщо гість ще нічого не писав, діалог починається наново */
  window.IMX_CHAT = { focus:function(){
    if(window.IMX_GO) window.IMX_GO('hero-chat', {instant: CALM}); else phone.scrollIntoView({behavior: CALM ? 'auto' : 'smooth', block:'center'});
    setTimeout(function(){ start(); try{ input.focus({preventScroll:true}); }catch(e){} }, CALM ? 0 : 450);
  }, restart:function(){
    if(!started || st.step || st.sending) return;
    stopQueue(); started = false; start();
  } };
  function arm(){
    if(ROUTE){
      /* прийшли за посиланням на бота: підводимо чат до екрана, щойно заставка відпустила сторінку */
      var jump = function(){
        if(document.documentElement.classList.contains('intro-lock')) return setTimeout(jump, 200);
        if(window.IMX_GO) window.IMX_GO('hero-chat', {instant: CALM}); else phone.scrollIntoView({behavior: CALM ? 'auto' : 'smooth', block:'center'});
        setTimeout(start, CALM ? 0 : 500);
      };
      return jump();
    }
  }
  /* без посилання на бота чат заповнюємо одразу; з ?bot= — коли телефон зʼявився після заставки */
  if(!ROUTE) start();
  else if(phone.classList.contains('reveal')) arm();
  else new MutationObserver(function(m, obs){
    if(phone.classList.contains('reveal')){ obs.disconnect(); arm(); }
  }).observe(phone, {attributes:true, attributeFilter:['class']});
})();
