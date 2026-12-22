/* ПІДПИС «СПРОБУЙТЕ БОТА»: клік ставить курсор у поле чату; перше торкання чату знімає пульсацію кільця */
(function(){
  var col = document.querySelector('.hub-h0 .phone-col'), btn = document.querySelector('.hub-h0 .try-bot');
  if (!col || !btn) return;
  btn.addEventListener('click', function(){
    var f = col.querySelector('.phone input.field');
    col.classList.remove('hint');
    if (f) { f.focus({preventScroll:true}); f.scrollIntoView({block:'nearest', behavior:'smooth'}); }
  });
  var phone = col.querySelector('.phone');
  ['pointerdown','focusin'].forEach(function(ev){ phone.addEventListener(ev, function(){ col.classList.remove('hint'); }, {once:true}); });
})();
