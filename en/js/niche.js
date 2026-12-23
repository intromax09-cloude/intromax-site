/* ===========================================================================
   НІШІ ДЛЯ ПРИКЛАДУ В ЧАТІ: дані та вибір відвідувача (запамʼятовується в браузері).
   Кнопки ніш і переписку малює js/chat.js. Приклади умовні, бот про це каже.
   =========================================================================== */
(function(){
  var NICHES = [
    {k:'dent', t:'Dental clinic', where:'a dental clinic’s Direct', time:'23:40',
      q:'Can I book a cleaning on Saturday?',
      a:'Yes, Saturday is free at 10:00 and 14:30. A professional cleaning is 1,200 ₴ and takes about an hour. Shall I book you? Send your name and phone number.'},
    {k:'beauty', t:'Beauty salon', where:'a beauty salon’s Direct', time:'22:15',
      q:'How much is a manicure with gel polish?',
      a:'A gel manicure is ₴650 and takes about an hour and a half. The nearest free slots are tomorrow at 12:00 and 17:30. Shall I book you in?'},
    {k:'food', t:'Restaurant and delivery', where:'a café’s Telegram', time:'20:50',
      q:'Do you deliver to Pechersk? And what desserts do you have?',
      a:'Yes, we deliver to Pechersk in 40–60 minutes, from 150 ₴. Desserts today: cheesecake, tiramisu, honey cake. Shall I send the menu?'},
    {k:'shop', t:'Shop', where:'a clothing shop’s Direct', time:'00:10',
      q:'Is this dress available in size M? And when do you ship?',
      a:'Yes, M is in stock. We ship by Nova Poshta the next day before 15:00. Shall I place the order? Send your city and branch.'},
    {k:'edu', t:'Courses and tutors', where:'an English school’s Telegram', time:'21:30',
      q:'Are there beginner groups on weekday evenings?',
      a:'There is an A1 group on Tuesdays and Thursdays at 19:00, starting next week. 8 lessons cost 2,400 ₴. Shall I book you a free trial lesson?'}
  ];
  var KEY = 'imxNiche', cur = null;
  try{ cur = localStorage.getItem(KEY); }catch(_){}
  function set(k){
    var n = null;
    NICHES.forEach(function(x){ if(x.k === k) n = x; });
    window.IMX_NICHE = n;
    try{ if(n) localStorage.setItem(KEY, k); else localStorage.removeItem(KEY); }catch(_){}
    return n;
  }
  window.IMX_NICHE_PICK = {list:NICHES, set:set};
  if(cur) set(cur);
})();
