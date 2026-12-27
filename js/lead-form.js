/* ===========================================================================
   ФОРМИ ЗАЯВОК
   ---------------------------------------------------------------------------
   Щоб змінити питання — правте об'єкт FORMS нижче. Типи полів:
     text  — однорядкове поле
     area  — багаторядкове
     opts  — один варіант із кількох (кнопки-таблетки)
     multi — кілька варіантів
   req:true робить поле обов'язковим.
   Заявки йдуть на /api/lead (Cloudflare Pages Function → Telegram).
   =========================================================================== */
(function(){
  var TG_URL = 'https://t.me/Intromax_tech';

  var COMMON = [
    {t:'opts', name:'deadline', label:'Коли потрібно', req:true,
      options:['Якнайшвидше','Цього тижня','Цього місяця','Поки просто цікавлюсь']},
    {t:'text', name:'name', label:'Як до вас звертатись', ph:'Ім\u2019я', req:true},
    {t:'text', name:'contact', label:'Куди відповісти', ph:'@нік, телефон або пошта', req:true,
      hint:'Пишемо туди, звідки вам зручніше відповідати.'},
    {t:'area', name:'extra', label:'Що ще важливо знати', ph:'Необов\u2019язково'}
  ];

  var FORMS = {
    'ig-bot':{
      title:'Бот у Instagram Direct',
      sub:'Вісім коротких запитань — і ми зберемо демо саме під ваш акаунт.',
      icon:'<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.2" cy="6.8" r="1"/>',
      fields:[
        {t:'text', name:'account', label:'Акаунт, для якого потрібен бот', ph:'@нік або посилання', req:true},
        {t:'text', name:'niche', label:'Сфера бізнесу', ph:'Наприклад: бровіст, Київ', req:true},
        {t:'opts', name:'volume', label:'Скільки повідомлень у Direct за день',
          options:['До 5','5–20','20–50','Більше 50']},
        {t:'multi', name:'tasks', label:'Що має робити бот',
          options:['Відповідати на питання','Показувати ціни','Збирати заявки','Записувати на послугу','Відповідати на коментарі','Нагадувати про візит']},
        {t:'area', name:'questions', label:'Три питання, які вам ставлять найчастіше', req:true,
          ph:'1. Скільки коштує…\n2. Чи є вільні дати…\n3. Де ви знаходитесь…'}
      ]
    },
    'tg-bot':{
      title:'Telegram-бот',
      sub:'Розкажіть, що має робити бот — і ми покажемо, як це виглядатиме.',
      icon:'<path d="M21 4.5 3.5 11l5 1.8L19 6.8l-7.8 7.3.4 5 2.6-3.3 4.2 3.1z"/>',
      plum:true,
      fields:[
        {t:'text', name:'niche', label:'Сфера бізнесу', ph:'Наприклад: доставка їжі, Київ', req:true},
        {t:'opts', name:'channel', label:'Що вже є в Telegram',
          options:['Канал','Група','Тільки особистий акаунт','Нічого немає']},
        {t:'multi', name:'purpose', label:'Для чого потрібен бот',
          options:['Відповіді на питання','Каталог і замовлення','Запис на послугу','Розсилка клієнтам із бази','Заявки в робочий чат']},
        {t:'opts', name:'same', label:'Чи є бот в Instagram',
          options:['Є — зробити так само','Немає — роблю вперше']},
        {t:'area', name:'questions', label:'Що клієнти питають найчастіше', req:true,
          ph:'Коротко, своїми словами'}
      ]
    },
    'ai-agent':{
      title:'AI-агент',
      sub:'Щоб агент відповідав вашими словами, нам потрібно знати, звідки він візьме відповіді.',
      icon:'<rect x="4" y="7" width="16" height="12" rx="4"/><path d="M12 3v4M9 13h.01M15 13h.01M9.5 16.5h5"/>',
      fields:[
        {t:'text', name:'niche', label:'Сфера бізнесу', ph:'Наприклад: студія манікюру, Львів', req:true},
        {t:'multi', name:'channels', label:'Де має працювати',
          options:['Instagram Direct','Telegram','На сайті']},
        {t:'multi', name:'source', label:'Звідки агент візьме відповіді',
          options:['З сайту','З прайсу в таблиці','З документа або файлу','Розкажу словами','Ще не знаю']},
        {t:'area', name:'hard', label:'Які питання зараз забирають найбільше часу', req:true,
          ph:'Ті, на які доводиться відповідати розгорнуто щодня'},
        {t:'opts', name:'handover', label:'Передавати складні питання вам',
          options:['Так, обов\u2019язково','Ні, хай відповідає сам','Ще не вирішив']}
      ]
    },
    'site':{
      title:'Сайт-візитка',
      sub:'Шість запитань, щоб зрозуміти обсяг і назвати точну ціну.',
      icon:'<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M3 9h18M7 6.5h.01M10 6.5h.01"/>',
      plum:true,
      fields:[
        {t:'area', name:'what', label:'Що продаєте або які послуги надаєте', req:true,
          ph:'Коротко: що робите, для кого, чим відрізняєтесь'},
        {t:'multi', name:'sections', label:'Які секції потрібні',
          options:['Послуги й ціни','Про мене','Портфоліо','Відгуки','Питання-відповіді','Контакти й карта','Форма заявки']},
        {t:'opts', name:'content', label:'Чи є готові тексти й фото',
          options:['Є все','Є частково','Немає — потрібна допомога']},
        {t:'opts', name:'domain', label:'Домен',
          options:['Є свій','Потрібно купити','Хай буде безкоштовна адреса']},
        {t:'text', name:'example', label:'Сайт, який вам подобається', ph:'Посилання — необов\u2019язково'}
      ]
    },
    'site-pro':{
      title:'Розширений сайт або магазин',
      sub:'Чим точніше опишете обсяг, тим точніша буде ціна — і тим менше сюрпризів потім.',
      icon:'<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M3 9h18M7.5 13h4M7.5 16.5h9M14.5 13h2"/>',
      plum:true,
      fields:[
        {t:'area', name:'what', label:'Що продаєте або які послуги надаєте', req:true,
          ph:'Коротко: що робите, для кого, чим відрізняєтесь'},
        {t:'multi', name:'features', label:'Що має бути на сайті',
          options:['Каталог товарів','Меню з цінами','Запис або бронювання','Кілька форм заявок','Оплата онлайн','Кілька мов','Блог']},
        {t:'opts', name:'volume', label:'Скільки позицій у каталозі',
          options:['До 20','20–100','100–500','Більше 500','Каталогу не буде']},
        {t:'opts', name:'content', label:'Чи є готові тексти й фото',
          options:['Є все','Є частково','Немає — потрібна допомога']},
        {t:'text', name:'example', label:'Сайт, який вам подобається', ph:'Посилання — необов\u2019язково'}
      ]
    },
    'audit':{
      title:'Аудит Instagram і сайту',
      sub:'Дайте посилання, решту подивимось самі: за день покажемо, де губляться заявки.',
      icon:'<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5 20.5 20.5M7.5 10.5h6M10.5 7.5v6"/>',
      fields:[
        {t:'text', name:'niche', label:'Сфера бізнесу й місто', ph:'Наприклад: салон краси, Львів', req:true},
        {t:'text', name:'ig', label:'Ваш Instagram', ph:'@назва або посилання', req:true},
        {t:'text', name:'site', label:'Сайт', ph:'Посилання — необов\u2019язково'},
        {t:'text', name:'rivals', label:'Конкуренти, з якими порівняти', ph:'Необов\u2019язково — підберемо самі'}
      ]
    },
    'automation':{
      title:'Автоматизація процесів',
      sub:'Опишіть ланцюжок, який зараз робиться вручну — з нього й почнемо.',
      icon:'<circle cx="6" cy="6" r="2.5"/><circle cx="18" cy="18" r="2.5"/><circle cx="6" cy="18" r="2.5"/><path d="M8.5 6h5a4 4 0 0 1 4 4v5.5M6 8.5v7"/>',
      fields:[
        {t:'text', name:'niche', label:'Сфера бізнесу', ph:'Наприклад: інтернет-магазин, Київ', req:true},
        {t:'area', name:'systems', label:'Якими сервісами вже користуєтесь', req:true,
          ph:'CRM, Google Таблиці, пошта, календар, каса, Instagram, Telegram…'},
        {t:'area', name:'flow', label:'Що має відбуватись автоматично', req:true,
          ph:'Наприклад: надійшла заявка → потрапила в таблицю → мені сповіщення → клієнту нагадування за добу'},
        {t:'opts', name:'volume', label:'Скільки заявок або замовлень за день',
          options:['До 5','5–20','20–100','Більше 100']},
        {t:'area', name:'manual', label:'Що зараз робите вручну найчастіше',
          ph:'Необов\u2019язково, але дуже допомагає'}
      ]
    },
    'tma':{
      title:'Telegram Mini App',
      sub:'Опишіть, що клієнт має робити всередині застосунку, і ми зберемо демо під ваш Telegram.',
      icon:'<rect x="7" y="2.5" width="10" height="19" rx="2.5"/><path d="M10.5 5h3M9.5 13l5-2.2-2.2 5-0.6-2.2z"/>',
      fields:[
        {t:'text', name:'niche', label:'Сфера бізнесу', ph:'Наприклад: студія йоги, Дніпро', req:true},
        {t:'multi', name:'features', label:'Що має бути в застосунку',
          options:['Запис із календарем','Каталог або меню з кошиком','Оплата в Telegram','Кабінет клієнта й бонуси','Панель власника','Анкети або квізи','Бронювання']},
        {t:'opts', name:'bot', label:'Чи є вже Telegram-бот або канал',
          options:['Є бот','Є канал','Є і те, й інше','Нічого немає']},
        {t:'area', name:'flow', label:'Що клієнт має зробити за один сеанс', req:true,
          ph:'Наприклад: обрати послугу → вільний час → оплатити → отримати нагадування'},
        {t:'text', name:'example', label:'Застосунок, який вам подобається', ph:'Посилання — необов\u2019язково'}
      ]
    },
    'support':{
      title:'Підтримка готового рішення',
      sub:'Підхоплюємо і те, що робили не ми — спочатку подивимось, у якому воно стані.',
      icon:'<path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1"/><circle cx="12" cy="12" r="3"/>',
      fields:[
        {t:'opts', name:'object', label:'Що потрібно підтримувати', req:true,
          options:['Бот','Сайт','Бот і сайт','Автоматизацію']},
        {t:'opts', name:'who', label:'Хто це робив',
          options:['Intromax','Інший виконавець','Робив сам']},
        {t:'area', name:'need', label:'Що потрібно зробити', req:true,
          ph:'Що зламалось, що хочеться змінити або додати'},
        {t:'text', name:'link', label:'Посилання на сайт або акаунт бота', ph:'Необов\u2019язково'}
      ]
    },
    'pack':{
      title:'Пакет послуг',
      sub:'Зберіть комплект — порахуємо його дешевше, ніж ті самі послуги окремо.',
      icon:'<path d="M3.5 7.5 12 3l8.5 4.5v9L12 21l-8.5-4.5z"/><path d="M3.5 7.5 12 12l8.5-4.5M12 12v9"/>',
      fields:[
        {t:'multi', name:'items', label:'Що входить у ваш пакет', req:true,
          options:['Бот у Direct','Telegram-бот','AI-агент','Сайт-візитка','Розширений сайт','Автоматизація процесів','Щомісячна підтримка']},
        {t:'text', name:'niche', label:'Сфера бізнесу', ph:'Наприклад: кондитерська, Київ', req:true},
        {t:'area', name:'task', label:'Розкажіть про завдання', req:true,
          ph:'Що зараз болить найбільше і як має бути'},
        {t:'opts', name:'budget', label:'Орієнтовний бюджет',
          options:['До 9 000 грн','9 000–18 000 грн','18 000–36 000 грн','Більше 36 000 грн','Ще не визначив']}
      ]
    },
    'unsure':{
      title:'Опишіть завдання своїми словами',
      sub:'Не обов\u2019язково знати, як це називається. Прочитаємо, скажемо, що реально потрібно — і чи потрібно взагалі.',
      icon:'<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.6 2.6 0 1 1 3.4 2.5c-.6.2-.9.8-.9 1.4v.4M12 17h.01"/>',
      fields:[
        {t:'area', name:'task', label:'Що зараз забирає час або губиться', req:true,
          ph:'Наприклад: відповідаю на одні й ті самі питання по двадцять разів на день'},
        {t:'text', name:'niche', label:'Сфера бізнесу', ph:'Наприклад: фотограф, Одеса', req:true},
        {t:'opts', name:'tried', label:'Чи пробували вже автоматизувати',
          options:['Ні, вперше','Пробував сам','Робив підрядник']}
      ]
    }
  };

  /* пресети для кнопок пакетів */
  var PRESETS = {
    'pack-base':{form:'pack', title:'Пакет «Базовий»', items:['Сайт-візитка']},
    'pack-comfort':{form:'pack', title:'Пакет «Зручний»', items:['Розширений сайт','Telegram-бот','Автоматизація процесів']},
    'pack-full':{form:'pack', title:'Пакет «Повний»', items:['Розширений сайт','AI-агент','Telegram-бот','Автоматизація процесів']}
  };

  var overlay = document.getElementById('lead-modal');
  var box     = overlay ? overlay.querySelector('.review-modal') : null;
  var pane    = document.getElementById('lead-form-pane');
  var done    = document.getElementById('lead-done-pane');
  if(!overlay || !pane) return;

  var lastFocus = null, currentKey = null, currentTitle = '';

  function esc(s){
    return String(s == null ? '' : s)
      .replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')
      .replace(/"/g,'&quot;').replace(/'/g,'&#39;');
  }

  function fieldHtml(f, idx, preset){
    var id = 'lf-' + f.name;
    var req = f.req ? ' <span class="req">*</span>' : '';
    var err = f.req ? '<span class="err" id="' + id + '-err" hidden></span>' : '';
    var hint = f.hint ? '<span class="hint">' + esc(f.hint) + '</span>' : '';
    if(f.t === 'text'){
      return '<label class="field" for="' + id + '">' + esc(f.label) + req +
        '<input type="text" id="' + id + '" name="' + f.name + '"' + (f.name === 'name' ? ' autocomplete="name"' : '') + ' enterkeyhint="next" maxlength="120" placeholder="' + esc(f.ph || '') + '">' +
        err + hint + '</label>';
    }
    if(f.t === 'area'){
      return '<label class="field" for="' + id + '">' + esc(f.label) + req +
        '<textarea id="' + id + '" name="' + f.name + '" rows="3" maxlength="900" placeholder="' + esc(f.ph || '') + '"></textarea>' +
        err + hint + '</label>';
    }
    var multi = f.t === 'multi';
    var type = multi ? 'checkbox' : 'radio';
    var html = '<div class="field" data-group="' + f.name + '">' + esc(f.label) + req + '<div class="opts">';
    f.options.forEach(function(o, i){
      var oid = id + '-' + i;
      var checked = preset && preset.indexOf(o) !== -1 ? ' checked' : '';
      html += '<input type="' + type + '" id="' + oid + '" name="' + f.name + '" value="' + esc(o) + '"' + checked + '>' +
              '<label for="' + oid + '">' + esc(o) + '</label>';
    });
    return html + '</div>' + err + hint + '</div>';
  }

  function render(key, preset){
    var cfg = FORMS[key];
    if(!cfg) return;
    currentKey = key;
    currentTitle = (preset && preset.title) || cfg.title; /* назва пакета йде і в заявку */
    var all = cfg.fields.concat(COMMON);
    var html =
      '<div class="lead-head">' +
        '<div class="svc-ico"><svg viewBox="0 0 24 24">' + cfg.icon + '</svg></div>' +
        '<div><h3 id="lead-title">' + esc(currentTitle) + '</h3>' +
        '<div class="sub">' + esc(cfg.sub) + '</div></div>' +
      '</div>' +
      '<form id="lead-form" novalidate>' +
        '<p class="hp"><label>Не заповнюйте це поле: <input name="company" tabindex="-1" autocomplete="off"></label></p>';
    all.forEach(function(f, i){
      html += fieldHtml(f, i, preset && preset.items);
    });
    html +=
        '<button type="submit" class="btn btn-primary lead-submit" id="lead-submit">Надіслати заявку →</button>' +
        '<div id="lead-status" role="status" aria-live="polite"></div>' +
        '<p class="lead-when">Відповімо протягом 4 годин</p>' +
        '<p class="lead-legal">Надсилаючи форму, ви погоджуєтесь із <a href="/privacy" target="_blank" rel="noopener">політикою конфіденційності</a>.</p>' +
      '</form>';
    pane.innerHTML = html;
    var pre = window.IMX_LEADPRE && window.IMX_LEADPRE[key];
    window.IMX_LEADPRE = null;
    if(pre) Object.keys(pre).forEach(function(n){ var f = pane.querySelector('[name="' + n + '"]'); if(f && !f.value) f.value = pre[n]; });
    wireForm(all);
  }

  function collect(all){
    var form = document.getElementById('lead-form');
    var out = [];
    all.forEach(function(f){
      var val = '';
      if(f.t === 'multi'){
        val = Array.prototype.slice.call(form.querySelectorAll('input[name="' + f.name + '"]:checked'))
          .map(function(i){ return i.value; }).join(', ');
      } else if(f.t === 'opts'){
        var c = form.querySelector('input[name="' + f.name + '"]:checked');
        val = c ? c.value : '';
      } else {
        var el = form.querySelector('[name="' + f.name + '"]');
        val = el ? el.value.trim() : '';
      }
      if(val) out.push({label:f.label, value:val});
    });
    return out;
  }

  function wireForm(all){
    var form   = document.getElementById('lead-form');
    var btn    = document.getElementById('lead-submit');
    var status = document.getElementById('lead-status');

    function setStatus(text, isErr, withFallback){
      status.classList.toggle('err', !!isErr);
      status.textContent = text || '';
      if(withFallback){
        var b = document.createElement('button');
        b.type = 'button';
        b.className = 'fallback';
        b.textContent = 'Скопіювати заявку і відкрити Telegram';
        b.addEventListener('click', function(){ copyOut(all); });
        status.appendChild(document.createElement('br'));
        status.appendChild(b);
      }
    }

    form.addEventListener('input', function(e){
      var f = byName(e.target.name);
      if(f){ e.target._touched = true; showErr(f, ''); }
      if(status.classList.contains('err')) setStatus('', false);
    });
    form.addEventListener('change', function(e){ var f = byName(e.target.name); if(f) showErr(f, check(f)); });
    /* пішли з поля: підказуємо поруч із ним. Порожнє поле, якого не торкались, не сварить */
    form.addEventListener('focusout', function(e){
      var f = byName(e.target.name);
      if(f && (f.t === 'text' || f.t === 'area') && (e.target._touched || e.target.value.trim())) showErr(f, check(f));
    });

    /* телефон від 9 цифр, пошта, нік чи посилання латиницею: «123» чи «так» відповісти нікуди */
    function reachable(v){
      return v.replace(/\D/g, '').length >= 9 || /\S+@\S+\.\S+/.test(v) || /(?=[\w.]*[a-z])[\w.]{4,}/i.test(v);
    }
    function byName(n){ return all.filter(function(f){ return f.req && f.name === n; })[0]; }
    function firstInput(f){ return form.querySelector('[name="' + f.name + '"]'); }
    /* текст помилки або порожній рядок */
    function check(f){
      if(f.t === 'multi' || f.t === 'opts') return form.querySelector('input[name="' + f.name + '"]:checked') ? '' : 'Оберіть варіант, будь ласка.';
      var v = firstInput(f).value.trim();
      if(v.length < (f.t === 'area' ? 5 : 2)) return 'Заповніть, будь ласка: ' + f.label.toLowerCase() + '.';
      if(f.name === 'contact' && !reachable(v)) return 'Перевірте контакт: потрібен @нік, телефон (+380…) або пошта.';
      return '';
    }
    function showErr(f, msg){
      var el = firstInput(f), box = document.getElementById('lf-' + f.name + '-err');
      el.closest('.field').classList.toggle('invalid', !!msg);
      if(box){ box.textContent = msg; box.hidden = !msg; }
      if(msg){ el.setAttribute('aria-invalid', 'true'); el.setAttribute('aria-describedby', 'lf-' + f.name + '-err'); }
      else { el.removeAttribute('aria-invalid'); el.removeAttribute('aria-describedby'); }
    }

    function validate(){
      var bad = null;
      all.forEach(function(f){
        if(!f.req) return;
        var msg = check(f);
        showErr(f, msg);
        if(msg && !bad) bad = {el:firstInput(f), msg:msg};
      });
      return bad;
    }

    function copyOut(fields){
      var cfg = FORMS[currentKey];
      var lines = ['Заявка з сайту Intromax', currentTitle, ''];
      collect(fields).forEach(function(r){ lines.push(r.label + ': ' + r.value); });
      var msg = lines.join('\n');
      function go(){ window.open(TG_URL, '_blank', 'noopener'); }
      if(navigator.clipboard && navigator.clipboard.writeText){
        navigator.clipboard.writeText(msg).then(go, go);
      } else { go(); }
    }

    form.addEventListener('submit', function(e){
      e.preventDefault();
      if(form.querySelector('[name="company"]').value) return; // пастка для ботів
      var bad = validate();
      if(bad){
        setStatus(bad.msg, true);
        bad.el.focus({preventScroll:true});
        bad.el.closest('.field').scrollIntoView({block:'center', behavior:'smooth'});
        return;
      }
      btn.disabled = true;
      btn.textContent = 'Надсилаю…';
      btn.setAttribute('aria-busy', 'true');
      setStatus('', false);

      fetch('/api/lead', {
        method:'POST',
        headers:{'Content-Type':'application/json'},
        body: JSON.stringify({
          type: currentKey,
          title: currentTitle,
          fields: collect(all),
          page: location.href
        })
      })
      .then(function(res){
        if(!res.ok) throw new Error('HTTP ' + res.status);
        btn.removeAttribute('aria-busy');
        pane.hidden = true;
        done.hidden = false;
        document.getElementById('lead-done-close').focus();
        window.dispatchEvent(new CustomEvent('lead-done', {detail:{source:'form'}}));
      })
      .catch(function(){
        btn.disabled = false;
        btn.removeAttribute('aria-busy');
        btn.textContent = 'Спробувати ще раз';
        setStatus('Не вдалось надіслати — схоже, зв\u2019язок відпав.', true, true);
      });
    });
  }

  function open(key, trigger){
    var preset = PRESETS[key];
    if(key === 'pack-custom' && trigger){
      preset = {form:'pack', items:(trigger.getAttribute('data-items') || '').split('|')};
    }
    if(preset) key = preset.form;
    if(!FORMS[key]) key = 'unsure';
    lastFocus = trigger || document.activeElement;
    pane.hidden = false;
    done.hidden = true;
    render(key, preset);
    overlay.classList.add('open');
    document.documentElement.classList.add('modal-lock');
    pane.tabIndex = -1; pane.focus({preventScroll:true}); /* крутиться сама форма: фокус на ній, щоб працювали клавіші */
    pane.scrollTop = 0;
  }
  function close(){
    overlay.classList.remove('open');
    document.documentElement.classList.remove('modal-lock');
    if(lastFocus && document.contains(lastFocus)) lastFocus.focus();
  }

  document.addEventListener('click', function(e){
    var t = e.target.closest('[data-lead]');
    if(t){ e.preventDefault(); open(t.getAttribute('data-lead'), t); }
  });
  document.addEventListener('click', function(e){
    var a = e.target.closest('[data-ask]');
    if(a && window.IMX_CHAT){ e.preventDefault(); window.IMX_CHAT.focus(); }
  });
  document.getElementById('lead-close').addEventListener('click', close);
  document.getElementById('lead-done-close').addEventListener('click', close);
  overlay.addEventListener('mousedown', function(e){ if(e.target === overlay) close(); });
  document.addEventListener('keydown', function(e){
    if(!overlay.classList.contains('open')) return;
    if(e.key === 'Escape'){ close(); return; }
    if(e.key !== 'Tab') return;
    /* Tab не виходить за вікно */
    var list = [].filter.call(box.querySelectorAll('a[href],button,input,textarea,select'), function(x){ return !x.disabled && x.tabIndex >= 0 && x.getClientRects().length; });
    if(!list.length) return;
    var first = list[0], last = list[list.length - 1], at = document.activeElement;
    if(!box.contains(at) || (e.shiftKey && (at === first || at === pane))){ e.preventDefault(); (e.shiftKey ? last : first).focus(); }
    else if(!e.shiftKey && at === last){ e.preventDefault(); first.focus(); }
  });

  /* пряме посилання на форму зі статей: /?zayavka. Чекаємо, поки заставка відпустить сторінку */
  if(/[?&]zayavka(?:[=&]|$)/.test(location.search)){
    (function wait(){
      if(document.getElementById('intro') || document.documentElement.classList.contains('intro-lock')) return setTimeout(wait, 150);
      open('unsure', null);
    })();
  }
})();
