/* ===========================================================================
   НАВІГАЦІЯ, ПРОГРЕС, ЛІЧИЛЬНИКИ, FAQ
   =========================================================================== */
(function(){
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* --- мобільне меню --- */
  var burger = document.getElementById('burger');
  var menu   = document.getElementById('mobile-menu');
  if(burger && menu){
    burger.addEventListener('click', function(){
      var open = menu.classList.toggle('open');
      burger.classList.toggle('open', open);
      burger.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
    document.addEventListener('keydown', function(e){
      if(e.key !== 'Escape' || !menu.classList.contains('open')) return;
      menu.classList.remove('open'); burger.classList.remove('open');
      burger.setAttribute('aria-expanded','false'); burger.focus();
    });
    menu.addEventListener('click', function(e){
      if(e.target.closest('a')){
        menu.classList.remove('open');
        burger.classList.remove('open');
        burger.setAttribute('aria-expanded','false');
      }
    });
  }

  /* --- смуга прогресу + тінь у шапки --- */
  var bar = document.getElementById('progress');
  var head = document.querySelector('header');
  var ticking = false;
  function onScroll(){
    if(ticking) return;
    ticking = true;
    requestAnimationFrame(function(){
      var h = document.documentElement;
      var max = h.scrollHeight - h.clientHeight;
      if(bar) bar.style.width = (max > 0 ? (h.scrollTop / max) * 100 : 0) + '%';
      if(head) head.classList.toggle('stuck', h.scrollTop > 12);
      ticking = false;
    });
  }
  window.addEventListener('scroll', onScroll, {passive:true});
  onScroll();

  /* --- FAQ: відкрито одне питання за раз --- */
  var faq = document.querySelector('.faq');
  if(faq){
    faq.addEventListener('toggle', function(e){
      var d = e.target;
      if(d.tagName !== 'DETAILS' || !d.open) return;
      faq.querySelectorAll('details[open]').forEach(function(other){
        if(other !== d) other.open = false;
      });
    }, true);
  }
})();
