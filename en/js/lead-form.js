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
    {t:'opts', name:'deadline', label:'When you need it', req:true,
      options:['As soon as possible','This week','This month','Just looking for now']},
    {t:'text', name:'name', label:'What to call you', ph:'Name', req:true},
    {t:'text', name:'contact', label:'Where to reply', ph:'@handle, phone or email', req:true,
      hint:'We write wherever it is easier for you to reply.'},
    {t:'area', name:'extra', label:'Anything else we should know', ph:'Optional'}
  ];

  var FORMS = {
    'ig-bot':{
      title:'Instagram Direct bot',
      sub:'Eight short questions and we build a demo for your account.',
      icon:'<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.2" cy="6.8" r="1"/>',
      fields:[
        {t:'text', name:'account', label:'The account that needs a bot', ph:'@handle or link', req:true},
        {t:'text', name:'niche', label:'Type of business', ph:'For example: brow artist, Kyiv', req:true},
        {t:'opts', name:'volume', label:'How many Direct messages a day',
          options:['Up to 5','5–20','20–50','More than 50']},
        {t:'multi', name:'tasks', label:'What the bot should do',
          options:['Answer questions','Show prices','Collect leads','Book appointments','Reply to comments','Send visit reminders']},
        {t:'area', name:'questions', label:'The three questions you get asked most', req:true,
          ph:'1. How much is…\n2. Any free dates…\n3. Where are you…'}
      ]
    },
    'tg-bot':{
      title:'Telegram bot',
      sub:'Tell us what the bot should do and we will show you how it looks.',
      icon:'<path d="M21 4.5 3.5 11l5 1.8L19 6.8l-7.8 7.3.4 5 2.6-3.3 4.2 3.1z"/>',
      plum:true,
      fields:[
        {t:'text', name:'niche', label:'Type of business', ph:'For example: food delivery, Kyiv', req:true},
        {t:'opts', name:'channel', label:'What you already have in Telegram',
          options:['Channel','Group','Personal account only','Nothing yet']},
        {t:'multi', name:'purpose', label:'What the bot is for',
          options:['Answering questions','Catalogue and orders','Booking a service','Broadcasts to the customer base','Leads into a work chat']},
        {t:'opts', name:'same', label:'Do you have an Instagram bot',
          options:['Yes, make it the same','No, this is my first']},
        {t:'area', name:'questions', label:'What customers ask most often', req:true,
          ph:'Briefly, in your own words'}
      ]
    },
    'ai-agent':{
      title:'AI agent',
      sub:'For the agent to answer in your words, we need to know where it will take the answers from.',
      icon:'<rect x="4" y="7" width="16" height="12" rx="4"/><path d="M12 3v4M9 13h.01M15 13h.01M9.5 16.5h5"/>',
      fields:[
        {t:'text', name:'niche', label:'Type of business', ph:'For example: nail studio, Lviv', req:true},
        {t:'multi', name:'channels', label:'Where it should work',
          options:['Instagram Direct','Telegram','On the website']},
        {t:'multi', name:'source', label:'Where the agent gets its answers',
          options:['From the website','From a price list in a spreadsheet','From a document or file','I will explain in words','Not sure yet']},
        {t:'area', name:'hard', label:'Which questions take the most time now', req:true,
          ph:'The ones you have to answer at length every day'},
        {t:'opts', name:'handover', label:'Hand complex questions over to you',
          options:['Yes, definitely','No, let it answer by itself','Not decided yet']}
      ]
    },
    'site':{
      title:'One-page website',
      sub:'Six questions to understand the scope and name the exact price.',
      icon:'<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M3 9h18M7 6.5h.01M10 6.5h.01"/>',
      plum:true,
      fields:[
        {t:'area', name:'what', label:'What you sell or which services you provide', req:true,
          ph:'Briefly: what you do, for whom, what makes you different'},
        {t:'multi', name:'sections', label:'Which sections you need',
          options:['Services and prices','About me','Portfolio','Reviews','FAQ','Contacts and map','Request form']},
        {t:'opts', name:'content', label:'Do you have texts and photos ready',
          options:['Everything is ready','Partly','No, I need help']},
        {t:'opts', name:'domain', label:'Domain',
          options:['I have my own','Need to buy one','A free address is fine']},
        {t:'text', name:'example', label:'A website you like', ph:'Link, optional'}
      ]
    },
    'site-pro':{
      title:'Extended website or online shop',
      sub:'The more precisely you describe the scope, the more precise the price, and the fewer surprises later.',
      icon:'<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M3 9h18M7.5 13h4M7.5 16.5h9M14.5 13h2"/>',
      plum:true,
      fields:[
        {t:'area', name:'what', label:'What you sell or which services you provide', req:true,
          ph:'Briefly: what you do, for whom, what makes you different'},
        {t:'multi', name:'features', label:'What the website should have',
          options:['Product catalogue','Menu with prices','Booking or reservation','Several request forms','Online payment','Several languages','Blog']},
        {t:'opts', name:'volume', label:'How many items in the catalogue',
          options:['Up to 20','20–100','100–500','More than 500','No catalogue']},
        {t:'opts', name:'content', label:'Do you have texts and photos ready',
          options:['Everything is ready','Partly','No, I need help']},
        {t:'text', name:'example', label:'A website you like', ph:'Link, optional'}
      ]
    },
    'audit':{
      title:'Instagram and website audit',
      sub:'Give us the links and we will check the rest ourselves: within a day we will show where leads get lost.',
      icon:'<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5 20.5 20.5M7.5 10.5h6M10.5 7.5v6"/>',
      fields:[
        {t:'text', name:'niche', label:'Business type and city', ph:'For example: beauty salon, Lviv', req:true},
        {t:'text', name:'ig', label:'Your Instagram', ph:'@name or link', req:true},
        {t:'text', name:'site', label:'Website', ph:'Link, optional'},
        {t:'text', name:'rivals', label:'Competitors to compare with', ph:'Optional — we will pick them ourselves'}
      ]
    },
    'automation':{
      title:'Process automation',
      sub:'Describe the chain that is done by hand now; that is where we start.',
      icon:'<circle cx="6" cy="6" r="2.5"/><circle cx="18" cy="18" r="2.5"/><circle cx="6" cy="18" r="2.5"/><path d="M8.5 6h5a4 4 0 0 1 4 4v5.5M6 8.5v7"/>',
      fields:[
        {t:'text', name:'niche', label:'Type of business', ph:'For example: online shop, Kyiv', req:true},
        {t:'area', name:'systems', label:'Which services you already use', req:true,
          ph:'CRM, Google Sheets, email, calendar, POS, Instagram, Telegram…'},
        {t:'area', name:'flow', label:'What should happen automatically', req:true,
          ph:'For example: a lead comes in → goes to a spreadsheet → I get a notification → the customer gets a reminder a day ahead'},
        {t:'opts', name:'volume', label:'How many leads or orders a day',
          options:['Up to 5','5–20','20–100','More than 100']},
        {t:'area', name:'manual', label:'What you do by hand most often now',
          ph:'Optional, but it helps a lot'}
      ]
    },
    'tma':{
      title:'Telegram Mini App',
      sub:'Describe what the customer should do inside the app and we will build a demo for your Telegram.',
      icon:'<rect x="7" y="2.5" width="10" height="19" rx="2.5"/><path d="M10.5 5h3M9.5 13l5-2.2-2.2 5-0.6-2.2z"/>',
      fields:[
        {t:'text', name:'niche', label:'Type of business', ph:'For example: yoga studio, Dnipro', req:true},
        {t:'multi', name:'features', label:'What the app should have',
          options:['Booking with a calendar','Catalogue or menu with a cart','Payment in Telegram','Customer account and bonuses','Owner panel','Forms or quizzes','Booking']},
        {t:'opts', name:'bot', label:'Do you already have a Telegram bot or channel',
          options:['A bot','A channel','Both','Nothing yet']},
        {t:'area', name:'flow', label:'What the customer should do in one session', req:true,
          ph:'For example: pick a service → a free slot → pay → get a reminder'},
        {t:'text', name:'example', label:'An app you like', ph:'Link, optional'}
      ]
    },
    'support':{
      title:'Support of an existing solution',
      sub:'We also take over what others built; first we look at what state it is in.',
      icon:'<path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1"/><circle cx="12" cy="12" r="3"/>',
      fields:[
        {t:'opts', name:'object', label:'What needs support', req:true,
          options:['Bot','Website','Bot and website','Automation']},
        {t:'opts', name:'who', label:'Who built it',
          options:['Intromax','Another contractor','I built it myself']},
        {t:'area', name:'need', label:'What needs to be done', req:true,
          ph:'What broke, what you want to change or add'},
        {t:'text', name:'link', label:'Link to the website or bot account', ph:'Optional'}
      ]
    },
    'pack':{
      title:'Service package',
      sub:'Build a set and we will price it lower than the same services separately.',
      icon:'<path d="M3.5 7.5 12 3l8.5 4.5v9L12 21l-8.5-4.5z"/><path d="M3.5 7.5 12 12l8.5-4.5M12 12v9"/>',
      fields:[
        {t:'multi', name:'items', label:'What goes into your package', req:true,
          options:['Direct bot','Telegram bot','AI agent','One-page website','Extended website','Process automation','Monthly support']},
        {t:'text', name:'niche', label:'Type of business', ph:'For example: bakery, Kyiv', req:true},
        {t:'area', name:'task', label:'Tell us about the task', req:true,
          ph:'What hurts most right now and how it should be'},
        {t:'opts', name:'budget', label:'Approximate budget',
          options:['Up to $200','$200–400','$400–800','More than $800','Not decided yet']}
      ]
    },
    'unsure':{
      title:'Describe the task in your own words',
      sub:'You do not need to know what it is called. We will read it and tell you what you really need, and whether you need it at all.',
      icon:'<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.6 2.6 0 1 1 3.4 2.5c-.6.2-.9.8-.9 1.4v.4M12 17h.01"/>',
      fields:[
        {t:'area', name:'task', label:'What takes your time or gets lost now', req:true,
          ph:'For example: I answer the same questions twenty times a day'},
        {t:'text', name:'niche', label:'Type of business', ph:'For example: photographer, Odesa', req:true},
        {t:'opts', name:'tried', label:'Have you tried automating before',
          options:['No, first time','Tried it myself','A contractor did it']}
      ]
    }
  };

  /* пресети для кнопок пакетів */
  var PRESETS = {
    'pack-base':{form:'pack', title:'“Basic” package', items:['One-page website']},
    'pack-comfort':{form:'pack', title:'“Comfort” package', items:['Extended website','Telegram bot','Process automation']},
    'pack-full':{form:'pack', title:'“Full” package', items:['Extended website','AI agent','Telegram bot','Process automation']}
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
        '<p class="hp"><label>Leave this field empty: <input name="company" tabindex="-1" autocomplete="off"></label></p>';
    all.forEach(function(f, i){
      html += fieldHtml(f, i, preset && preset.items);
    });
    html +=
        '<button type="submit" class="btn btn-primary lead-submit" id="lead-submit">Send the request →</button>' +
        '<div id="lead-status" role="status" aria-live="polite"></div>' +
        '<p class="lead-when">We reply within 4 hours</p>' +
        '<p class="lead-legal">By sending the form you agree to the <a href="/en/privacy" target="_blank" rel="noopener">privacy policy</a>.</p>' +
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
        b.textContent = 'Copy the request and open Telegram';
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
      if(f.t === 'multi' || f.t === 'opts') return form.querySelector('input[name="' + f.name + '"]:checked') ? '' : 'Please choose an option.';
      var v = firstInput(f).value.trim();
      if(v.length < (f.t === 'area' ? 5 : 2)) return 'Please fill in: ' + f.label.toLowerCase() + '.';
      if(f.name === 'contact' && !reachable(v)) return 'Check the contact: we need an @handle, a phone number (+380…) or an email.';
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
      var lines = ['Request from the Intromax website', currentTitle, ''];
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
      btn.textContent = 'Sending…';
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
        btn.textContent = 'Try again';
        setStatus('Could not send: it looks like the connection dropped.', true, true);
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
