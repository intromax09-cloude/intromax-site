/* ПЕРШИЙ ЕКРАН ХАБУ: поки чат у кадрі, док сховано (html.h0-view); поки відкрита клавіатура — теж (html.chat-focus),
   а чат стискається до видимої частини екрана, щоб поле вводу не лишилось під клавіатурою. */
(function(){
  var chat = document.getElementById('hero-chat');
  if(!chat) return;
  var root = document.documentElement;
  function closeSheet(){
    var sheet = document.getElementById('dock-sheet'), veil = document.getElementById('dock-veil'), where = document.getElementById('dock-where');
    if(sheet) sheet.classList.remove('open');
    if(veil) veil.classList.remove('open');
    if(where) where.setAttribute('aria-expanded', 'false');
  }
  if('IntersectionObserver' in window) new IntersectionObserver(function(en){
    var seen = en[0].intersectionRatio >= .2;
    root.classList.toggle('h0-view', seen);
    if(seen) closeSheet();
  }, {threshold:[0, .2]}).observe(chat);

  var vv = window.visualViewport;
  function fit(){
    if(!vv || !root.classList.contains('chat-focus') || window.innerWidth > 900) return;
    chat.style.height = '';
    var r = chat.getBoundingClientRect(), bottom = vv.offsetTop + vv.height;
    if(r.bottom <= bottom + 1) return;
    var head = document.querySelector('header').offsetHeight;
    chat.style.height = Math.max(240, Math.min(r.height, vv.height - head - 8)) + 'px';
    window.scrollBy({top:chat.getBoundingClientRect().bottom - bottom + 4, behavior:'instant'});
  }
  chat.addEventListener('focusin', function(e){
    if(e.target.tagName !== 'INPUT') return;
    root.classList.add('chat-focus');
    closeSheet();
    setTimeout(fit, 300);
  });
  chat.addEventListener('focusout', function(e){
    if(e.target.tagName !== 'INPUT') return;
    root.classList.remove('chat-focus');
    chat.style.height = '';
  });
  if(vv) vv.addEventListener('resize', fit);
})();
