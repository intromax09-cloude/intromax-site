/* ===========================================================================
   ЖИВИЙ ЧАТ У ПЕРШОМУ ЕКРАНІ. Базовий бот без AI: кнопки плюс ключові слова.
   Він сам по собі вітрина того, що вміє наш бот за $70–140:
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
  var PH = 'Type a question…';

  phone.querySelector('.chat-head .name').textContent = 'Intromax';
  body.innerHTML = '';
  body.setAttribute('role', 'log');
  body.setAttribute('aria-live', 'polite');
  body.setAttribute('aria-label', 'Chat with the Intromax bot');

  /* «Меню» в шапці чату: видно завжди, відкриває ті самі 9 пунктів */
  var menuBtn = document.createElement('button');
  menuBtn.type = 'button'; menuBtn.className = 'chat-menu'; menuBtn.textContent = 'Menu';
  phone.querySelector('.chat-head').appendChild(menuBtn);

  var form = document.createElement('form');
  form.className = 'chat-input';
  form.setAttribute('autocomplete', 'off');
  form.innerHTML = '<input class="field" type="text" name="msg" maxlength="600" enterkeyhint="send" aria-label="Type in your own words">' +
    '<button class="chat-send" type="submit" aria-label="Send"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h13M13 6l6 6-6 6"/></svg></button>';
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
  var BACK = {t:'↩️ Menu', go:'menu'};
  var MENU = [
    {t:'🎯 Find my solution in 3 questions', go:'quiz', wide:true},
    {t:'👆 Try the bot as a customer', go:'demo', wide:true},
    {t:'🧩 Services', go:'services'},
    {t:'💰 Pricing', go:'price'},
    {t:'📂 Cases', go:'cases'},
    {t:'❓ Questions', go:'faq'},
    {t:'📞 Book a call', go:'call'},
    {t:'✍️ Request', go:'lead'},
    {t:'🙋 Call a human', go:'human', wide:true}
  ];

  /* ніші: ті самі, що в розділі «Ніші» на сторінці, плюс пʼять із перемикача першого екрана */
  var NICHES = [
    ['dent', 'Dental clinic'], ['beauty', 'Beauty and cosmetology'], ['food', 'Bakeries and delivery'], ['shop', 'Shops and showrooms'],
    ['fit', 'Fitness and trainers'], ['edu', 'Tutors and courses'], ['photo', 'Photo and video'], ['auto', 'Service and auto repair'], ['rent', 'Rentals and tourism'], ['other', 'Other']
  ];
  function nicheName(k){ var n = ''; NICHES.forEach(function(x){ if(x[0] === k) n = x[1]; }); return n; }
  function nicheBtns(go){ return NICHES.map(function(x){ return {t:x[1], go:go, k:x[0]}; }); }
  /* типовий набір для ніші: з чого зазвичай починають */
  var NICHE_SET = {
    dent:['ig-bot', 'automation'], beauty:['ig-bot', 'automation'], food:['tg-bot', 'site-pro'], shop:['ig-bot', 'site-pro'],
    fit:['ig-bot', 'tma'], edu:['tg-bot', 'site'], photo:['ig-bot', 'site'], auto:['tg-bot', 'automation'], rent:['site-pro', 'tg-bot']
  };

  /* дзвінок: будь-який день тижня, три вікна за Києвом або свій час (9:00–21:00), сім днів наперед. Змінюється тут */
  var CALL = {slots:['12:00', '15:00', '18:00'], days:7, from:9, to:21, len:'15 minutes'};
  var MORE_FAQ = {t:'❓ Other questions', go:'faq'};
  var LEAD = {t:'✍️ Leave a request', go:'lead'};

  var SCRIPT = {
    services: function(){ return [['Seven services. Which one should I tell you about?'], [
      {t:'💬 Direct or Telegram bot', go:'bots', wide:true},
      {t:'🌐 Website', go:'site'}, {t:'🧠 AI agent', go:'ai'},
      {t:'⚙️ Automation', go:'auto'}, {t:'📱 Mini App', go:'tma'},
      {t:'🧮 Price a bundle', go:'calc'}, BACK
    ]]; },
    bots: function(){ return [[
      'The bot answers customers by script: prices, hours, booking. It sends you the lead with contact details in one message. The customer wants a human? They press “call a human” and the bot goes quiet.',
      'Direct bot: ' + svc('ig-bot') + ', launch in 2–3 days.\nTelegram bot: ' + svc('tg-bot') + '.\nThe buttons in this chat are a basic bot too: everything they can do can be built for you.'
    ], [
      {t:'👆 Try as a customer', go:'demo'},
      {t:'✍️ Order a bot', go:'lead', topic:'Bot for Direct / Telegram'},
      {t:'🧠 What if they send voice notes?', go:'ai', wide:true},
      BACK
    ]]; },
    site: function(){ return [[
      'One-page website: up to 5 sections, a request form straight to your Telegram, your own domain. ' + svc('site') + ', launch within a week.',
      'Extended website or online shop: a catalogue with a cart and payment, booking, separate forms for services and basic SEO. ' + svc('site-pro') + ', launch in 1–2 weeks.'
    ], [
      {t:'✍️ Order a website', go:'lead', topic:'Website'},
      {t:'🔗 Website together with a bot', go:'pack'},
      {t:'📂 Websites we built', go:'cases', wide:true},
      BACK
    ]]; },
    pack: function(){ return [[
      '“Basic” package: a one-page website with an admin panel, requests sent to your Telegram, and time-slot booking with the confirmation sent to the client in Telegram. ' + pack('base') + ', launch within a week.',
      '“Comfort” package: an extended website with online booking, a Telegram booking bot with confirmation, a request panel, an admin panel and simple automation. ' + pack('comfort') + ', launch in 1–2 weeks.',
      '“Full” package: everything in “Comfort”, a website or store, an AI agent, automation and the first month of support (monitoring and a reply within a day). ' + pack('full') + ' + $40/month for the agent, launch in 2–3 weeks.'
    ], [
      {t:'✍️ Order a package', go:'lead', topic:'Service package'},
      {t:'🧮 Build my own set', go:'calc'},
      BACK
    ]]; },
    ai: function(){ return [[
      'The AI agent understands natural language: “how mch is it”, “anything for Saturday”, voice notes with typos. It answers from your price list. What it does not know, it hands over to you.',
      svc('ai-agent') + ' + $40/mo, launch in 1–2 weeks.\nTry it right here: the buttons in this chat are a basic bot, and questions in your own words are answered by the AI agent. For most small businesses the basic one is enough.'
    ], [
      {t:'✍️ Order an AI agent', go:'lead', topic:'AI agent', wide:true},
      {t:'🎯 What fits me?', go:'quiz', wide:true},
      BACK
    ]]; },
    auto: function(){ return [[
      'We connect the services you already use. A lead from the website or bot lands in Google Sheets, a CRM or a lead board with statuses by itself, you get a Telegram notification, and the customer gets a reminder a day before the appointment.',
      svc('automation') + ' per scenario.'
    ], [
      {t:'✍️ Order automation', go:'lead', topic:'Automation', wide:true},
      {t:'👆 See the owner notification', go:'demo', wide:true},
      BACK
    ]]; },
    tma: function(){ return [[
      'A Telegram Mini App is an app inside Telegram with nothing to install: booking with a calendar, a catalogue with a cart and payment, a customer account with bonuses, an owner panel with leads and finances.',
      svc('tma') + ' + from $20/mo, launch in 2–3 weeks.'
    ], [
      {t:'✍️ Order a Mini App', go:'lead', topic:'Telegram Mini App', wide:true},
      BACK
    ]]; },
    price: function(){ return [[
      (window.IMX_PROMO ? 'Launch prices, valid until 31 December:' : 'Prices:') +
      '\nDirect bot: ' + svc('ig-bot') +
      '\nTelegram bot: ' + svc('tg-bot') +
      '\nAI agent: ' + svc('ai-agent') +
      '\nTelegram Mini App: ' + svc('tma') +
      '\nOne-page website: ' + svc('site') +
      '\nExtended website / shop: ' + svc('site-pro') +
      '\nAutomation: ' + svc('automation') + ' per scenario' +
      '\nInstagram and website audit: ' + svc('audit') + ', ready in 1 day' +
      '\n“Basic” package: ' + pack('base') +
      '\n“Comfort” package: ' + pack('comfort') +
      '\n“Full” package: ' + pack('full'),
      'Payment after the result. Select the services you need and I will price the bundle with the discount.'
    ], [
      {t:'💼 Bundle for my niche', go:'nset', wide:true},
      {t:'🧮 Price a bundle', go:'calc'},
      {t:'🎯 Pick in 3 questions', go:'quiz'},
      LEAD, BACK
    ]]; },
    cases: function(){ return [[
      'Client work, our own products, internal tools and a sample project.',
      'Malina Nails. For a nail artist in Chernihiv: a client picks a slot and sends a request herself, and the artist answers with a button and changes prices on her own.',
      'MoneyTrack. For people and small businesses: income, expense and project tracking right in Telegram, with budgets and paid plans. Our own product.',
      'Lavka. Our sample project for an online shop with several sellers: the catalogue, orders and the buyer-to-maker chat run on a real database.',
      'OLX deal monitor. For electronics resale: the system watches listings, works out the possible deal and sends to Telegram what is worth a human check.',
      'PhytoAnalyzer AI. A client order: a service where a person uploaded a plant photo and got its name, while the owner saw a log of every request and could export it.',
      'DOM Risto Lounge Bar. An Italian restaurant website on a reworked ready-made template: a guest opens the menu on a phone and books a table on WhatsApp in one tap.'
    ], [
      {t:'💅 Malina Nails', href:'https://malina.intromax.com.ua'},
      {t:'💰 MoneyTrack', href:'https://t.me/MoneyTrackAppBot'},
      {t:'🧺 Lavka', href:'https://lavka-green.vercel.app'},
      {t:'🍷 domlounge.it', href:'https://domlounge.it'},
      {t:'📂 Cases on the page', go:'scroll', to:'cases'},
      BACK
    ]]; },
    reviews: function(){ return [['Client reviews are collected in the “Reviews” section: some were left on Freelancehunt, new ones come in through the form on this site.'], [
      {t:'⭐ Reviews on this page', go:'scroll', to:'reviews', wide:true},
      {t:'📝 Leave a review', go:'review', wide:true},
      LEAD, BACK
    ]]; },
    faq: function(){ return [['What we get asked most:'], [
      {t:'🔑 Instagram password', go:'f_pass'}, {t:'🚫 Getting blocked', go:'f_ban'},
      {t:'🤷 If the bot does not get it', go:'f_miss'}, {t:'👀 Demo before paying', go:'f_demo'},
      {t:'💳 Payment', go:'f_pay'}, {t:'⏱ Timing', go:'f_time'},
      {t:'🛠 Support', go:'f_support'}, BACK
    ]]; },
    f_pass: function(){ return [['No, no password needed. The connection is official: you log into your own account and press “allow”. We never see the password, and you can revoke access any time with one button.'], [MORE_FAQ, LEAD, BACK]]; },
    f_ban: function(){ return [['Accounts get blocked for mass messaging strangers. The bot only replies to people who messaged you first and runs through the official Meta connection. That is an allowed use.'], [MORE_FAQ, LEAD, BACK]]; },
    f_miss: function(){ return [['It does not make answers up. Questions outside the flow go to you, and after the “call a human” button the bot goes quiet in that chat. You can test it right here: type something unusual or press “🙋 Call a human”.'], [{t:'🙋 Call a human', go:'human'}, MORE_FAQ, BACK]]; },
    f_demo: function(){ return [['Yes. After your request we build a demo for your task: a bot with your services and prices, a page mockup or an automation diagram. You get a link and try it yourself. It is free and non-binding.'], [{t:'👆 Try the bot as a customer', go:'demo', wide:true}, LEAD, BACK]]; },
    f_pay: function(){ return [['Payment after the result: you pay once you have seen a working result. You can pay by bank card or in cryptocurrency. We give the exact price within a day of your request and fix it before work starts.'], [MORE_FAQ, LEAD, BACK]]; },
    f_time: function(){ return [['Basic bot — 2–3 days. Landing page — up to a week. AI agent or extended website — 1–2 weeks. Telegram Mini App — 2–3 weeks. Automation flow — from one day if we already have access.'], [MORE_FAQ, LEAD, BACK]]; },
    f_support: function(){ return [['Support is optional: the bot and the website work without it. It covers edits to flows and texts, watching platform updates and a reply from us within a day. For the first month after the project is delivered, edits are free without a subscription. It costs $10–50 a month.'], [MORE_FAQ, LEAD, BACK]]; }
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
    if(!asText) html = html.replace(/(\d) (?=\d{3}(?!\d))/g, '$1\u00a0').replace(/(\d) (?=(?:грн|₴))/g, '$1\u00a0').replace(/\. від (?=\d)/g, '. From ').replace(/\. from (?=\$)/g, '. From ');
    if(asText) b.textContent = html; else b.innerHTML = html;
    body.appendChild(b);
    down(b);
    return b;
  }
  function showTyping(){
    var t = bubble('in typing', '<i></i><i></i><i></i>');
    t.setAttribute('aria-hidden', 'true');
    statusEl.textContent = 'typing…';
    statusEl.classList.add('typing');
    return t;
  }
  var statusBase = '● online';
  function status(text){ statusBase = text || '● online'; statusEl.textContent = statusBase; }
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
    kb.setAttribute('aria-label', 'Reply options');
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

  var TOPICS = {bots:'Bot for Direct / Telegram', site:'Website', ai:'AI agent', auto:'Automation', tma:'Telegram Mini App'};
  function go(key, b){
    if(key.slice(0, 4) !== 'demo') st.inDemo = false;
    if(st.path[st.path.length - 1] !== key){ st.path.push(key); if(st.path.length > 10) st.path.shift(); }
    if(key === 'menu'){ st.step = null; setPh(); return bot(['What do you need?'], MENU); }
    if(TOPICS[key]) remember('topic', key);
    if(SCRIPT[key]){ var r = SCRIPT[key](); return bot(r[0], r[1]); }
    if(key === 'call') return callStart();
    if(key === 'call-day') return callTime(b.i);
    if(key === 'call-other') return callOther();
    if(key === 'call-slot'){ st.call = st.callDay + ', ' + b.v; st.callTime = b.v; st.brief = 'call'; st.topic = st.topic || 'Call'; return nextStep(); }
    if(key === 'nset') return nicheSet(b && b.k);
    if(key === 'niche-show') return nicheShow(window.IMX_NICHE_PICK.set(b.k));
    if(key === 'niche-reset'){ window.IMX_NICHE_PICK.set(null); return nicheAsk(); }
    if(key === 'niche'){ setNiche(b.k); return nextStep(); }
    if(key === 'niche-ok') return nextStep();
    if(key === 'niche-change'){ st.niche = ''; return askNiche(true); }
    if(key === 'niche-change-set'){ st.niche = ''; return nicheSet(); }
    if(key === 'task-skip'){ st.task = 'not decided yet'; return nextStep(); }
    if(key === 'budget'){ st.budget = b.v; return nextStep(); }
    if(key === 'share') return share();
    if(key === 'quiz') return quiz(0);
    if(key === 'q') { st.quiz[b.f] = b.v; return quiz(b.n); }
    if(key === 'calc') return calcStart(b && b.keys);
    if(key === 'calc-done') return calcDone();
    if(key === 'kit') return toKit(b.keys);
    if(key === 'demo') return demoPick();
    if(key === 'demo-other') return bot(['Pick a business:'], DEMO_ORDER.map(function(k){ return {t:DEMO[k].n, go:'demo-go', k:k}; }).concat([BACK]));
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
    if(key === 'pass'){ st.task = st.pending; st.topic = st.topic || 'Chat message'; st.brief = 'light'; return nextStep(); }
    if(key === 'contact'){ st.contact = ''; return nextStep(); }
    if(key === 'resend' || key === 'send') return send();
    if(key === 'review'){
      if(window.IMX_REVIEW_FORM) window.IMX_REVIEW_FORM();
      return bot(['I opened the review form.'], [BACK]);
    }
    if(key === 'scroll'){
      scrollToId(b.to);
      return bot(['Opened it on the page. Come back if you have questions.'], [BACK]);
    }
  }

  /* ---------- підбір рішення: три питання ---------- */
  var QUIZ = [
    {f:'ch', t:'Question 1 of 3. Where do customers message you most?', a:[
      ['📸 Instagram', 'ig'], ['✈️ Telegram', 'tg'], ['📞 They call or use the site', 'call'], ['🌱 Few online customers yet', 'none']]},
    {f:'pain', t:'Question 2 of 3. What takes the most time?', a:[
      ['🔁 The same questions', 'faq'], ['📅 Booking and reminders', 'book'], ['🛒 Orders and payment', 'order'], ['📉 Requests get lost', 'lost']]},
    {f:'web', t:'Question 3 of 3. Do you already have a website?', a:[['✅ Yes', 'yes'], ['❌ No', 'no']]}
  ];
  var WHY = {
    'ig-bot':'A Direct bot will answer questions and collect requests while you are busy.',
    'tg-bot':'Telegram bot: menu, price list, booking and requests in your work chat.',
    'site':'Landing page with a form: customers find you in search and leave a request without calling.',
    'site-pro':'Extended website or store: a catalogue with cart and payment, orders without back-and-forth messaging.',
    'tma':'Telegram Mini App: booking with a calendar or a catalogue with payment right inside Telegram.',
    'automation':'Automation: every request lands in a CRM or spreadsheet with a status, and the customer gets a reminder a day ahead.'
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
    var texts = ['Here is what fits you:\n' + lines];
    var r = quote(set);
    if(r) texts.push(fmt('Total: from {lo}, launch in {term}.', sums(r)) + priceNote(r));
    texts.push('This is a first look. We will confirm the exact scope and price after a short brief, together with a free demo.');
    return bot(texts, [
      {t:'✍️ Order this bundle', go:'lead', topic:'Picked: ' + names(set).join(', '), wide:true},
      {t:'🧮 Open in the builder', go:'kit', keys:set},
      {t:'🔁 Start over', go:'quiz'},
      BACK
    ]);
  }

  /* ---------- калькулятор набору: формула та сама, що в конструкторі ---------- */
  function kit(){ return window.IMX_KIT || null; }
  function quote(keys){ var K = kit(); return K && keys.length ? K.quote(keys) : null; }
  /* назви на випадок, коли конструктор ще не завантажився (вітання повторного візиту йде раніше) */
  var SVC = {'ig-bot':'Direct bot', 'tg-bot':'Telegram bot', 'ai-agent':'AI agent', site:'One-page website', 'site-pro':'Extended website / shop', automation:'Process automation', tma:'Telegram Mini App'};
  function names(keys){
    var K = kit(), all = K ? K.items() : [];
    return keys.map(function(k){ var n = SVC[k] || k; all.forEach(function(it){ if(it.k === k) n = it.n; }); return n; });
  }
  function priceNote(r){
    if(r.pack) return r.how === 'part' ? fmt(' Cheaper as the “{pack}” package: it has these services and more.', r)
      : r.how === 'plus' ? fmt(' This is the “{pack}” package plus the other services at a discount.', r)
      : fmt(window.IMX_PROMO ? ' This is the “{pack}” package price until 31 December.' : ' This is the “{pack}” package price.', r);
    if(window.IMX_PROMO) return fmt(' Regular price from {wasLo}; the launch price is valid until 31 December.', sums(r));
    return r.pct ? fmt(' Separately it would be from {wasLo}, you save up to {pct}%.', sums(r)) : '';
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
        if(sum) sum.textContent = r ? fmt('Calculate: from {lo}', sums(r)) : 'Calculate';
      }, k:it.k};
    });
    var r0 = quote(chosen());
    btns.push({t: r0 ? fmt('✅ Calculate: from {lo}', sums(r0)) : '✅ Calculate', go:'calc-done', wide:true, sum:true});
    btns.push(BACK);
    return bot(['Select the services you need and I will price the bundle with the discount.'], btns);
  }
  function chosen(){ return Object.keys(st.calc).filter(function(k){ return st.calc[k]; }); }
  function calcDone(){
    var set = chosen(), r = quote(set);
    if(!r) return bot(['Select at least one service.'], null).then(function(){ return calcStart(); });
    remember('keys', set);
    return bot([fmt('Set: {list}.\nTotal: from {lo}, launch in {term}.', {list:names(set).join(', '), lo:window.IMX_MONEY(r.lo), hi:window.IMX_MONEY(r.hi), term:r.term}) + priceNote(r)], [
      {t:'✍️ Order this bundle', go:'lead', topic:'Bundle: ' + names(set).join(', '), wide:true},
      {t:'🧮 Open in the builder', go:'kit', keys:set},
      {t:'✏️ Change the bundle', go:'calc', keys:set},
      BACK
    ]);
  }
  /* типовий набір для ніші гостя: з чого зазвичай починають такі бізнеси */
  function nicheSet(k){
    if(k) setNiche(k);
    if(!st.niche || !NICHE_SET[st.niche]){
      return bot([st.niche === 'other' ? 'For an unusual niche it is better to pick a solution in three questions.' : 'What is your business?'],
        st.niche === 'other' ? [{t:'🎯 Pick in 3 questions', go:'quiz', wide:true}, BACK]
        : nicheBtns('nset').concat([BACK]));
    }
    var set = NICHE_SET[st.niche], r = quote(set);
    remember('keys', set);
    var texts = ['The “' + nicheName(st.niche) + '” usually starts with this:\n' + set.map(function(x){ return '• ' + WHY[x]; }).join('\n')];
    if(r) texts.push(fmt('Total: from {lo}, launch in {term}.', sums(r)) + priceNote(r));
    return bot(texts, [
      {t:'✍️ Order this bundle', go:'lead', topic:'Niche bundle: ' + names(set).join(', '), wide:true},
      {t:'🧮 Open in the builder', go:'kit', keys:set},
      {t:'🔁 Another niche', go:'niche-change-set'},
      BACK
    ]);
  }

  /* ---------- дзвінок: будь-який день за Києвом, три вікна або свій час ---------- */
  function callDays(){
    var out = [], now = kyiv(), add = now.h >= 17 ? 1 : 0;
    while(out.length < CALL.days){
      var d = kyiv(add);
      out.push({label:(add === 0 ? 'Today' : add === 1 ? 'Tomorrow' : WD[d.wd]) + ', ' + d.dm, add:add, iso:d.iso});
      add++;
    }
    return out;
  }
  function callStart(){
    st.callDays = callDays();
    return bot(['Let us set up a call: ' + CALL.len + ' in Telegram or by phone, we go through your task and give a price.', 'Which day works for you?'],
      st.callDays.map(function(d, i){ return {t:'📅 ' + d.label, go:'call-day', i:i}; }).concat([BACK]));
  }
  function callTime(i){
    var d = st.callDays[i], now = kyiv();
    st.callDay = d.label; st.callIso = d.iso; st.callIdx = i;
    var free = CALL.slots.filter(function(t){ return d.add > 0 || +t.slice(0, 2) > now.h + 1; });
    if(!free.length) return bot(['No slots left today. Pick another day.'],
      st.callDays.filter(function(x){ return x.add > 0; }).map(function(x){ return {t:'📅 ' + x.label, go:'call-day', i:st.callDays.indexOf(x)}; }).concat([BACK]));
    return bot(['Kyiv time:'], free.map(function(t){ return {t:'🕐 ' + t, go:'call-slot', v:t}; }).concat([{t:'✏️ Another time', go:'call-other'}, BACK]));
  }
  /* свій час: гість пише «14:30» або «о 20», приймаємо з 9:00 до 21:00 */
  function callOther(){
    st.step = 'call-time';
    setPh('For example, 14:30');
    return bot([fmt('Type a convenient time (Kyiv), for example “14:30” or “at 20”. We call between {from}:00 and {to}:00.', CALL)], [BACK]);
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
    if(!t) return bot(['Could not read the time. Type it like 14:30.'], [BACK]);
    if(h < CALL.from || h > CALL.to || (h === CALL.to && mi > 0)) return bot([fmt('We usually do not call at {t}. Type a time between {from}:00 and {to}:00.', {t:t.replace(/^0/, ''), from:CALL.from, to:CALL.to})], [BACK]);
    if(d.add === 0 && h <= now.h) return bot(['That time has already passed today. Type a later one or pick another day.'], [{t:'📅 Another day', go:'call'}, BACK]);
    st.step = null; setPh();
    st.call = d.label + ', ' + t; st.callDay = d.label; st.callIso = d.iso; st.callTime = t; st.brief = 'call'; st.topic = st.topic || 'Call';
    return nextStep();
  }

  /* поділитись ботом */
  function share(){
    var url = location.origin + location.pathname + '?bot=demo';
    var done = function(){ return bot(['Link copied: ' + url], [BACK]); };
    if(navigator.share) return navigator.share({title:'Intromax', url:url}).then(function(){ return bot(['Thanks for sharing!'], [BACK]); }, done);
    try{ navigator.clipboard.writeText(url).then(done, done); }catch(_){ done(); }
    return q;
  }

  function toKit(keys){
    var K = kit();
    if(K) K.set(keys);
    scrollToId('order');
    return bot(['The bundle is in the builder below: add or remove services and the price updates.'], [BACK]);
  }

  /* ---------- «побудьте клієнтом»: умовний бізнес, запис чи замовлення, сповіщення власнику ---------- */
  var DEMO = {
    dent:{n:'Dental clinic', who:'a dental clinic', kind:'book', hi:'Hi! I am the dental clinic bot. What should I book you for?',
      items:[['Consultation', '300 ₴'], ['Professional cleaning', '1 200 ₴'], ['Cavity treatment', 'from 1,500 ₴'], ['Whitening', '4 500 ₴']]},
    beauty:{n:'Beauty salon', who:'a beauty salon', kind:'book', hi:'Hi! I am the beauty salon bot. Pick a service:',
      items:[['Manicure with gel polish', '650 ₴'], ['Haircut', '500 ₴'], ['Hair colouring', 'from 1,400 ₴'], ['Brow shaping', '350 ₴']]},
    edu:{n:'Courses and tutors', who:'an English school', kind:'book', hi:'Hi! I am the English school bot. What are you interested in?',
      items:[['Trial lesson', 'free'], ['A1 group, 8 lessons', '2 400 ₴'], ['One-to-one lesson', '450 ₴']]},
    food:{n:'Restaurant and delivery', who:'a coffee shop', kind:'order', hi:'Hi! I am the coffee shop bot. What would you like? You can add several items.',
      items:[['Cappuccino', '75 ₴', 75], ['Cheesecake', '120 ₴', 120], ['Croissant', '65 ₴', 65], ['Tiramisu', '130 ₴', 130]],
      opts:['🛵 Delivery, 40–60 min', '🏃 Pick up myself']},
    shop:{n:'Shop', who:'a clothing store', kind:'order', hi:'Hi! I am the clothing store bot. What should I add to the cart?',
      items:[['Linen dress', '1 450 ₴', 1450], ['Shirt', '990 ₴', 990], ['Jeans', '1 300 ₴', 1300], ['Silk scarf', '450 ₴', 450]],
      opts:['📦 Nova Poshta delivery', '🏬 Pick up in store']}
  };
  var DEMO_ORDER = ['dent', 'beauty', 'food', 'shop', 'edu'];
  var WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  function demoPick(){
    var n = window.IMX_NICHE;
    if(n && DEMO[n.k]) return demoStart(n.k);
    return bot(['Pick a business and I will show how its bot works. You will be the customer.'],
      DEMO_ORDER.map(function(k){ return {t:DEMO[k].n, go:'demo-go', k:k}; }).concat([BACK]));
  }
  function demoStart(k){
    var D = DEMO[k];
    st.demo = {k:k, cart:{}};
    st.inDemo = true;
    remember('demo', k);
    say('Demo: a sample bot for ' + D.who + '. Nothing is sent anywhere, prices are made up. You are the customer now 👇', 'demo-tag');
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
        done.textContent = fmt('Check out · {sum}', {sum:money(c.sum)});
        done.disabled = false;
      }};
    });
    btns.push({t:cartSum().cnt ? fmt('🧾 Check out · {sum}', {sum:money(cartSum().sum)}) : '🧾 Check out', wide:true, sum:true, toggle:function(el){
      if(!cartSum().cnt) return;
      dropKb();
      bubble('out', clean(el.textContent), true);
      var D2 = DEMO[st.demo.k];
      bot([fmt('{n} item(s) in the cart, {sum}. How will you get it?', {n:cartSum().cnt, sum:money(cartSum().sum)})],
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
    var ask = book ? 'What shall I book you in for?' : 'What shall I add to the cart?';
    if(!hit.length && /цін|цен|кошту|стоит|стоїть|скільки|сколько|прайс|price|₴|грн/i.test(text)) hit = D.items.map(function(it, i){ return i; });
    if(hit.length) return bot([hit.map(function(i){ return D.items[i][0] + ': ' + D.items[i][1]; }).join('\n') + '\n' + ask], btns);
    return bot(['I am a sample bot of ' + D.who + ' and know only the services on the buttons. Your bot will know your services, prices and free slots.'], btns);
  }
  function days(){
    var out = [], now = kyiv(), add = now.h < 17 ? 0 : 1;
    while(out.length < 3){
      var d = kyiv(add);
      if(d.wd !== 0) out.push({label: add === 0 ? 'Today' : (add === 1 ? 'Tomorrow' : WD[d.wd]) + ', ' + d.dm, add:add, wd:d.wd});
      add++;
    }
    return out;
  }
  function demoDay(i){
    st.demo.svc = DEMO[st.demo.k].items[i];
    st.demo.days = days();
    return bot([fmt('{svc}, {price}. Which day?', {svc:st.demo.svc[0], price:st.demo.svc[1]})],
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
    return bot(['Free slots:'], free.map(function(t){ return {t:'🕐 ' + t, go:'demo-time', v:t}; }));
  }
  function demoName(t){
    st.demo.time = t;
    st.step = 'demo-name';
    setPh('Your name');
    return bot(['Who should I book it for? Type your name.'], [{t:'⏭ Skip the name', go:'demo-noname', wide:true}]);
  }
  function demoOpt(v){
    st.demo.opt = v;
    st.step = 'demo-name';
    setPh('Your name');
    return bot(['What name should I put on it?'], [{t:'⏭ Skip the name', go:'demo-noname', wide:true}]);
  }
  function demoDone(name){
    st.step = null;
    st.inDemo = false;
    setPh();
    var D = DEMO[st.demo.k], who = name ? esc(name) : 'Guest', note;
    if(D.kind === 'book'){
      var o = {name:esc(name), svc:st.demo.svc[0], day:st.demo.day.toLowerCase(), time:st.demo.time};
      say(fmt(name ? 'Done, {name}! {svc}, {day} at {time}. I will remind you a day and two hours before the visit.'
        : 'Done! {svc}, {day} at {time}. I will remind you a day and two hours before the visit.', o));
      note = fmt('🆕 New booking\n{svc}\n{day}, {time}\nCustomer: {who}', {svc:st.demo.svc[0], day:st.demo.day, time:st.demo.time, who:who});
    } else {
      var c = cartSum(), list = D.items.filter(function(it, i){ return st.demo.cart[i]; })
        .map(function(it){ return it[0] + ' ×' + st.demo.cart[D.items.indexOf(it)]; }).join(', ');
      var o2 = {name:esc(name), sum:money(c.sum), opt:st.demo.opt.toLowerCase()};
      say(fmt(name ? 'Thank you, {name}! Your order for {sum} is in ({opt}). We will confirm as soon as it is ready.'
        : 'Thank you! Your order for {sum} is in ({opt}). We will confirm as soon as it is ready.', o2));
      note = fmt('🆕 New order · {sum}\n{list}\n{opt}\nCustomer: {who}', {sum:money(c.sum), list:list, opt:st.demo.opt, who:who});
    }
    say('<b>This is what the owner sees in Telegram that very second</b>' + note, 'note');
    return bot(['This is a made-up example. Your bot will know your services, prices and free slots the same way, and requests will land in your Telegram.'], [
      {t:'✍️ I want a bot like this', go:'lead', topic:'Bot like in the demo: ' + D.n, niche:st.demo.k, wide:true},
      {t:'🔁 Another business', go:'demo-other'},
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
    st.topic = 'Question for a human';
    st.brief = 'light';
    st.step = 'live';
    if(!live.sid) live.sid = sidNew();
    live.on = true; live.closed = false;
    setPh('Your question');
    var n = night(), t = kyiv();
    return bot(['Calling a human 🙋 The bot stays quiet from here. Type your question right here: Maxim gets it in Telegram and replies in this chat.' +
      (n ? fmt('\nIt is {hm} in Kyiv now, so the reply will most likely come in the morning. Add a contact so we can reach you for sure.', t) : ''),
      'Prefer a messenger? Write there, it reaches us too.'],
      [{t:'✈️ Write in Telegram', href:TGME}, {t:'📲 Write in Direct', href:DIRECT}, BACK]);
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
          bubble('in', 'Could not pass it on: the server connection dropped. Write to us in Telegram or Direct and we will reply there.');
          keyboard([{t:'✈️ Write in Telegram', href:TGME}, {t:'📲 Write in Direct', href:DIRECT}, BACK]);
          return;
        }
        if(r.after > live.after) live.after = r.after;
        live.ack = !!r.ack; live.closed = false;
        liveSave();
        if(r.delivered === false){
          bubble('in sys', 'The message is saved but has not reached Telegram yet. Write to us in Telegram, that is faster.');
          keyboard([{t:'✈️ Write in Telegram', href:TGME}, BACK]);
        } else if(!live.waiting && !live.ack){
          live.waiting = true;
          status('calling a human…');
          bubble('in sys', 'Passed to Maxim ✅ The message is already in his Telegram. Keep writing if you like, the reply will appear here.');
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
          if(r.ack && !live.ack){ live.ack = true; live.waiting = false; status('Maxim is online'); bubble('in sys', 'Maxim is here 👋'); }
          (r.msgs || []).forEach(function(m){
            if(m.id <= live.after) return;
            live.after = m.id; live.last = Date.now();
            bubble('in human', '<span class="who">Maxim</span>' + esc(m.text).replace(/\n/g, '<br>'));
            if(document.hidden) unread();
          });
          if(r.closed && !live.closed){
            live.closed = true; live.on = false; live.waiting = false; status();
            bubble('in sys', 'Maxim has ended the conversation. If anything else comes up, write here and we will get it.');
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
      return bot(['Your business is ' + nicheName(n).toLowerCase() + '?'], [{t:'✅ Yes', go:'niche', k:n}, {t:'✏️ Another', go:'niche-change'}, BACK]);
    }
    return bot([st.call ? 'Booked: ' + st.call + '. Two more steps. What is your business?' : 'A few buttons and one message so we can prepare. What is your business?'],
      nicheBtns('niche').concat([BACK]));
  }
  function askTask(){
    st.step = 'task';
    setPh(st.topic ? 'What exactly do you need?' : 'For example: a bot that books manicures');
    return bot([st.topic ? 'What exactly needs to be done? One message.' : 'What needs to be done? One message, as it is.'],
      [{t:'⏭ Not sure yet, advise me', go:'task-skip', wide:true}, BACK]);
  }
  function askBudget(){
    st.step = null; setPh();
    return bot(['What budget do you have in mind? It does not fix the price, it just helps us suggest what fits.'], [
      {t:'up to $100', go:'budget', v:'up to $100'}, {t:'$100–300', go:'budget', v:'$100–300'},
      {t:'$300 and more', go:'budget', v:'$300+'}, {t:'🤷 Not sure yet', go:'budget', v:'undecided'}, BACK
    ]);
  }
  function askContact(){
    st.step = 'contact';
    setPh('+380… or @handle');
    return bot(['Where should we reply? Send a phone number or a Telegram @handle.' +
      '<span class="fine">By sending your contact you agree to the <a href="/en/privacy" target="_blank" rel="noopener">privacy policy</a>.</span>'], [BACK]);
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
    if(st.niche) f.push({label:'Niche', value:nicheName(st.niche) || st.niche});
    f.push({label:'Interested in', value:st.topic || 'not chosen'});
    if(st.task) f.push({label:'Task', value:st.task});
    if(st.budget) f.push({label:'Budget', value:st.budget});
    if(st.call) f.push({label:'Call', value:st.call + ' (Kyiv)'});
    f.push({label:'Contact', value:st.contact});
    return f;
  }
  function summary(){
    st.step = 'confirm';
    setPh();
    var lines = leadFields().map(function(x){ return x.label + ': ' + esc(x.value); }).join('\n');
    return bot(['Check your request:\n' + lines], [
      {t:'✅ Send', go:'send', wide:true},
      {t:'✏️ Change contact', go:'contact'},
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
          title:'Request from the website chat',
          fields: leadFields().concat([
            {label:'Chat path', value: st.path.join(' → ') || '—'},
            {label:'Source', value:'chat bot on the first screen'}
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
          bubble('in', (wasCall ? 'Call booked ✅ ' + wasCall + ' Kyiv time. We will message you before the call to confirm.'
            : 'Request sent ✅ We will reply within a day with a price, a timeline and a demo for your niche.') +
            (night() ? fmt('\nIt is {hm} in Kyiv now, so we will write in the morning. The bot, as you can see, works at night too.', kyiv()) : ''));
          if(wasCall && r.code && r.bot){
            /* нагадування клієнту: він сам вмикає його кнопкою Start у нашому Telegram-боті */
            bubble('in', 'Want a reminder an hour before the call? Press the button, then Start in Telegram. Your bot will remind your customers about bookings the same way.');
            keyboard([{t:'🔔 Remind me in Telegram', href:'https://t.me/' + r.bot + '?start=r_' + r.code, wide:true}, {t:'📤 Share the bot', go:'share'}, BACK]);
          } else keyboard([{t:'📤 Share the bot', go:'share'}, BACK]);
        } else {
          bubble('in', 'The request was not sent: the connection to the server dropped. Send it again or write to us in Direct.');
          keyboard([{t:'🔁 Send again', go:'resend'}, {t:'✈️ Write in Telegram', href:TGME}, {t:'📲 Write in Direct', href:DIRECT}, BACK]);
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
      else bot(['I cannot see a phone number or handle here. Send a number like +380… or a Telegram @handle.'], [BACK]);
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
      st.pending = st.pending || 'Left a contact in the chat';
      bot(['Looks like your contact. Pass it on so we can message you?'], [{t:'✍️ Yes, pass it on', go:'pass'}, BACK]);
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
      st.task = text; st.topic = TOPICS[intent] || 'Chat message'; st.brief = 'full';
      if(c3) st.contact = c3;
      bot(['Got it, I will pass this on. A couple more buttons so we can reply to the point.'], null).then(nextStep);
      return;
    }
    if(intent === 'greet'){ bot(['Hi 👋 How can I help? Pick a button or type in your own words: “how much is a bot”, “I need a website for a coffee shop”.'], MENU); return; }
    if(intent === 'thanks'){ bot(['You are welcome! If there is anything else, I am here.'], MENU); return; }
    if(intent){ go(intent); return; }
    bot(['Not sure about this one. I am a basic bot: I understand buttons and keywords, while an AI agent handles natural language fully.',
         'Pass your message to a human? Add a contact and we will reply personally.'],
        [{t:'✍️ Yes, pass it on', go:'pass'}, {t:'🧠 What the AI agent can do', go:'ai'}, BACK]);
  }

  /* ---------- AI-агент: власний текст гостя (поза кроками заявки) іде на /api/ai, кнопки лишаються базовим ботом.
     Відповідь підписана «AI-агент», під нею кнопка наступного кроку. Без відповіді (немає ключа, ліміт, збій)
     чат до кінця візиту відповідає по-старому, ключовими словами ---------- */
  var ai = {off:false, sid:'', hist:[]};
  var AI_BTN = {
    lead:{t:'✍️ Leave a request', go:'lead'},
    call:{t:'📞 Book a call', go:'call'},
    human:{t:'🙋 Call a human', go:'human'},
    calc:{t:'🧮 Price a bundle', go:'calc'},
    quiz:{t:'🎯 Find my solution in 3 questions', go:'quiz', wide:true},
    demo:{t:'👆 Try the bot as a customer', go:'demo', wide:true},
    cases:{t:'📂 Cases', go:'cases'},
    price:{t:'💰 Pricing', go:'price'},
    services:{t:'🧩 Services', go:'services'}
  };
  function aiButtons(r){
    if(r.action === 'none' && r.status !== 'unknown') return MENU;
    var out = [];
    if(TOPICS[r.action]) out.push({t:'👉 More details', go:r.action}, {t:'✍️ Order', go:'lead', topic:TOPICS[r.action]});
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
        bubble('in ai', '<span class="who">AI agent</span>' + esc(r.answer));
        var btns = aiButtons(r);
        if(/відгук|отзыв|review/i.test(text)) btns = [{t:'⭐ Reviews on this page', go:'scroll', to:'reviews', wide:true}, {t:'📝 Leave a review', go:'review', wide:true}].concat(btns);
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
    return bot(['What do you need?'], MENU);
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
    btns.push({t:'Other', go:'nset', k:'other', half:true});
    instant(btns).classList.add('kb-niches');
  }
  function nicheAsk(){
    now('See an example for your niche', 'greet');
    nicheGrid();
  }
  function greet(){
    var one = 'Hi! I am the Intromax bot. A bot in your Direct or Telegram will answer just like this: in a second, even at 3 a.m.';
    var two = 'See an example for your niche';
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
      function(){ bubble('in demo-tag' + cls, 'This is a sample, but your bot will answer the same way: in a second, even at night.', true); },
      function(){
        var btns = [{t:'Try the bot as a customer', go:'demo', wide:true}, {t:'Prices', go:'price', half:true}, {t:'Request', go:'lead', half:true}];
        if(quick) btns.push({t:'Other', go:'niche-reset', wide:true});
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
    if(seen && seen.textContent === 'What do you need?') seen.remove();
    var head = now('What do you need?');
    instant(MENU);
    body.scrollTop = head.offsetTop - 8;
  });

  function start(){
    if(started) return;
    started = true;
    body.innerHTML = '';
    var n = window.IMX_NICHE, back = store.get('imxLead');
    if(ROUTE){
      say('Hi 👋 I am the Intromax bot. The buttons here are a basic bot, and questions in your own words are answered by the AI agent. Yours can answer the same way.');
      route();
      return;
    }
    if(back){
      now('Welcome back 👋 We already have your request. Feel free to look around or ask a question.');
      instant(MENU);
    } else if(mem.topic || (mem.keys && mem.keys.length)){
      var what = mem.keys && mem.keys.length ? names(mem.keys).join(' + ') : TOPICS[mem.topic];
      now('Welcome back 👋 Last time you looked at: ' + what + '. Shall we continue?');
      instant([
        mem.keys && mem.keys.length ? {t:'🧮 Price this bundle', go:'calc', keys:mem.keys, wide:true} : {t:'▶️ Continue', go:mem.topic, wide:true},
        {t:'✍️ Leave a request', go:'lead'}, BACK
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
