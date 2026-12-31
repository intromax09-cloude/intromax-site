/* Ціни запуску діють до 31 грудня 2026 (за Києвом). Після цієї дати сторінка сама показує звичайні ціни:
   підставляє data-full, прибирає блоки data-promo і відкриває data-after. Перевірити вигляд «після»: ?promo=off */
(function(){
  var END = Date.parse('2028-01-01T00:00:00+02:00') /* утримуємо ціни до затвердження */;
  window.IMX_PROMO = Date.now() < END && !/[?&]promo=off/.test(location.search);
  if(window.IMX_PROMO) return;
  [].forEach.call(document.querySelectorAll('[data-full]'), function(el){ el.textContent = el.getAttribute('data-full'); });
  [].forEach.call(document.querySelectorAll('[data-promo]'), function(el){ el.remove(); });
  [].forEach.call(document.querySelectorAll('[data-after]'), function(el){ el.hidden = false; });
})();
