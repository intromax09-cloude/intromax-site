/* Відгуки замовників із Freelancehunt (знято 29.11.2026 зі сторінки freelancehunt.com/my/reviews).
   Тексти дослівні; за рішенням 25.11.2026 з них прибрано лише імʼя виконавця. Прізвища скорочені.
   Спільний файл для головної (uk/en/ru) і /lab/site/. Нові відгуки з форми сайту сюди не пишуться:
   вони зберігаються в базі й віддаються через GET /api/reviews після схвалення.

   details — подробиці роботи, які відкриваються натисканням на відгук: {uk, en, ru}, у кожній мові
   task (завдання), done (що зроблено), tech (технічні рішення), result. Лише перевірені факти про роботу
   на дату відгуку; назв проєктів, адрес, імен, сум і схем захисту обʼєктів тут немає. */
window.IMX_REVIEWS = [
  {
    name: 'Микола М.',
    source: 'freelancehunt',
    service: { uk: 'Система доступу та адмін-бот', en: 'Access control and admin bot', ru: 'Система доступа и админ-бот' },
    rating: 5,
    date: '2026-11-19',
    text: 'Чудовий і сумлінний виконавець. Знавець своєї справи. Рекомендую.',
    details: {
      uk: {
        task: 'Доповнити систему керування шлагбаумами доступом для мешканців: відкриття за дзвінком, база квартир, телефонів і авто, Telegram-бот для мешканців та адміністратора.',
        done: [
          'Дзвінок став ключем: GSM-модем на сервері приймає виклик і звіряє номер із базою. Авто на кадрах камер шукає легка модель YOLOX-tiny на процесорі, тож відкривається шлагбаум, біля якого воно стоїть.',
          'База SQLite на самому сервері: імпорт з Excel, перевірка номерів квартир і авто, щоденна копія, вивантаження назад в Excel.',
          'Telegram-бот: мешканець реєструється через свій контакт, погоджується з правилами (зберігається їх версія) та додає авто. Адміністратор має команди для історії та статусів доступу.',
          'Журнал проїздів із часом, напрямком, фото й квартирою за дзвінком; дії користувачів записуються з точністю до секунди.',
          'SMS кирилицею для тих, хто не користується Telegram, зокрема довгі повідомлення з кількох частин.'
        ],
        tech: [
          'Читання номерів авто працює в тестовому режимі: номер потрапляє в журнал як підказка й на відкриття не впливає. Після кількох збігів бот пропонує адміністратору привʼязати номер до квартири.',
          'Тексти бота, SMS і параметри винесені у файли налаштувань; нові тексти діють без перезапуску.',
          'Сервіс перенесли на міні-ПК з автоувімкненням після зникнення світла; він сам відновлює звʼязок із камерами й працює далі, якщо реле відʼєднане.'
        ],
        result: 'На момент здачі відкриття за дзвінком уже тиждень працювало на реальних викликах. Передали код, звіт, інструкцію адміністратору та памʼятку мешканцям; замовник прийняв етап.'
      },
      en: {
        task: 'Extend a barrier gate system with resident access: opening by phone call, a database of apartments, phones and cars, and a Telegram bot for residents and the administrator.',
        done: [
          'A phone call works as the key: a GSM modem on the server receives it and checks the number against the database. A lightweight YOLOX-tiny model running on the CPU finds the car in camera frames, so the barrier next to it opens.',
          'SQLite database on the server itself: Excel import, validation of apartment and plate numbers, a daily copy and export back to Excel.',
          'Telegram bot: a resident signs up by sharing their contact, accepts the rules (the version is stored) and adds cars. The administrator has commands for history and access statuses.',
          'A passage log with time, direction, photo and the apartment behind the call; user actions are recorded to the second.',
          'SMS in Cyrillic for people who do not use Telegram, including long multi-part messages.'
        ],
        tech: [
          'Number plate reading runs in test mode: the plate goes into the log as a hint and has no effect on opening. After several matches the bot asks the administrator to link the plate to an apartment.',
          'Bot texts, SMS and parameters live in settings files; new texts apply without a restart.',
          'The service was moved to a mini PC that powers on again after an outage; it reconnects to the cameras on its own and keeps running if the relay is unplugged.'
        ],
        result: 'By handover, opening by phone call had been running on real calls for a week. We delivered the code, a report, an administrator guide and a memo for residents; the client accepted the stage.'
      },
      ru: {
        task: 'Дополнить систему управления шлагбаумами доступом для жильцов: открытие по звонку, база квартир, телефонов и авто, Telegram-бот для жильцов и администратора.',
        done: [
          'Звонок стал ключом: GSM-модем на сервере принимает вызов и сверяет номер с базой. Авто на кадрах камер ищет лёгкая модель YOLOX-tiny на процессоре, поэтому открывается шлагбаум, у которого оно стоит.',
          'База SQLite на самом сервере: импорт из Excel, проверка номеров квартир и авто, ежедневная копия, выгрузка обратно в Excel.',
          'Telegram-бот: жилец регистрируется через свой контакт, соглашается с правилами (сохраняется их версия) и добавляет авто. У администратора есть команды для истории и статусов доступа.',
          'Журнал проездов со временем, направлением, фото и квартирой по звонку; действия пользователей записываются с точностью до секунды.',
          'SMS кириллицей для тех, кто не пользуется Telegram, включая длинные сообщения из нескольких частей.'
        ],
        tech: [
          'Чтение номеров авто работает в тестовом режиме: номер попадает в журнал как подсказка и на открытие не влияет. После нескольких совпадений бот предлагает администратору привязать номер к квартире.',
          'Тексты бота, SMS и параметры вынесены в файлы настроек; новые тексты действуют без перезапуска.',
          'Сервис перенесли на мини-ПК с автовключением после отключения света; он сам восстанавливает связь с камерами и работает дальше, если реле отсоединено.'
        ],
        result: 'К моменту сдачи открытие по звонку уже неделю работало на реальных вызовах. Передали код, отчёт, инструкцию администратору и памятку жильцам; заказчик принял этап.'
      }
    }
  },
  {
    name: 'Данило Д.',
    source: 'freelancehunt',
    service: { uk: 'Аналітика інтернет-магазину', en: 'Online store analytics', ru: 'Аналитика интернет-магазина' },
    rating: 5,
    date: '2026-10-28',
    text: 'Залишилися дуже задоволені співпрацею! Робота виконана швидко та якісно. Окремо хочеться відзначити змістовний і детальний звіт, у якому все чітко та зрозуміло викладено. Дякуємо за професійний підхід! Рекомендуємо до співпраці.',
    details: {
      uk: {
        task: 'Налаштувати аналітику інтернет-магазину на власному коді, щоб покупки з сумами потрапляли в Google Analytics 4 і Meta Pixel без дублів.',
        done: [
          'Перевірили Google Tag Manager, GA4, Meta Pixel і код сайту та знайшли, чому події магазину не доходили до аналітики.',
          'Налаштували в GTM один тег GA4 з даними електронної торгівлі з dataLayer. Тригер охоплює всі стандартні події, тому нові події від розробників підхоплюються без правок контейнера.',
          'У GA4 лишили ключовою подією тільки покупку, збільшили строк зберігання даних про події до 14 місяців і виключили вхід через Google із джерел переходів, щоб він не перебивав рекламу.',
          'Перевірили звʼязки GA4 з Google Ads, Merchant Center і Search Console, дали покрокову інструкцію щодо конверсії покупки в Google Ads.',
          'Підготували UTM-шаблон для реклами Meta з назвами кампаній, груп та оголошень.'
        ],
        tech: [
          'Контейнер GTM опублікували після тестового замовлення: покупка надійшла в GA4 один раз, з номером замовлення, сумою та валютою.',
          'Meta Pixel залишили в коді сайту: захист від повторної покупки там уже був, а перенесення в GTM створило б ризик дублів.',
          'Друге тестове замовлення за посиланням із рекламними мітками зʼявилося у звіті з джерелом Facebook.'
        ],
        result: 'Покупки записуються в GA4 разом із джерелом. Передали звіт, відео з поясненнями на екрані та докладний посібник; замовник прийняв роботу.'
      },
      en: {
        task: 'Set up analytics for a custom-coded online store so that purchases and their totals reach Google Analytics 4 and Meta Pixel without duplicates.',
        done: [
          'Audited Google Tag Manager, GA4, Meta Pixel and the site code and found why store events never reached analytics.',
          'Set up a single GA4 tag in GTM fed with ecommerce data from the dataLayer. Its trigger covers all standard events, so new events from the developers are picked up with no container changes.',
          'Kept purchase as the only key event in GA4, extended event data retention to 14 months and excluded Google sign-in from referral sources so it no longer overrides ad traffic.',
          'Checked the GA4 links with Google Ads, Merchant Center and Search Console and wrote step-by-step instructions for the purchase conversion in Google Ads.',
          'Prepared a UTM template for Meta ads that carries campaign, ad set and ad names.'
        ],
        tech: [
          'The GTM container went live after a test order: the purchase reached GA4 exactly once, with order number, total and currency.',
          'Meta Pixel stayed in the site code: it already blocked repeat purchases, and moving it to GTM would have risked duplicates.',
          'A second test order made through a link with ad tags showed up in the report under the Facebook source.'
        ],
        result: 'Purchases are recorded in GA4 together with their source. We delivered a report, a video with on-screen explanations and a detailed guide; the client accepted the work.'
      },
      ru: {
        task: 'Настроить аналитику интернет-магазина на собственном коде, чтобы покупки с суммами попадали в Google Analytics 4 и Meta Pixel без дублей.',
        done: [
          'Проверили Google Tag Manager, GA4, Meta Pixel и код сайта и нашли, почему события магазина не доходили до аналитики.',
          'Настроили в GTM один тег GA4 с данными электронной торговли из dataLayer. Триггер охватывает все стандартные события, поэтому новые события от разработчиков подхватываются без правок контейнера.',
          'В GA4 оставили ключевым событием только покупку, увеличили срок хранения данных о событиях до 14 месяцев и исключили вход через Google из источников переходов, чтобы он не перебивал рекламу.',
          'Проверили связи GA4 с Google Ads, Merchant Center и Search Console, дали пошаговую инструкцию по конверсии покупки в Google Ads.',
          'Подготовили UTM-шаблон для рекламы Meta с названиями кампаний, групп и объявлений.'
        ],
        tech: [
          'Контейнер GTM опубликовали после тестового заказа: покупка пришла в GA4 один раз, с номером заказа, суммой и валютой.',
          'Meta Pixel оставили в коде сайта: защита от повторной покупки там уже была, а перенос в GTM создал бы риск дублей.',
          'Второй тестовый заказ по ссылке с рекламными метками появился в отчёте с источником Facebook.'
        ],
        result: 'Покупки записываются в GA4 вместе с источником. Передали отчёт, видео с пояснениями на экране и подробное руководство; заказчик принял работу.'
      }
    }
  },
  {
    name: 'Микола М.',
    source: 'freelancehunt',
    service: { uk: 'Python-скрипт для шлагбаума', en: 'Python script for a barrier gate', ru: 'Python-скрипт для шлагбаума' },
    rating: 5,
    date: '2026-10-25',
    text: 'Роботу над проєктом виконано на найвищому професійному рівні. Проявив себе не просто як програміст, а як сильний системний інженер, приємно мати справу, рекомендую.',
    details: {
      uk: {
        task: 'Навчити сервер замовника впізнавати на відео з IP-камер швидку та пожежну машини й давати команду на відкриття шлагбаума.',
        done: [
          'Python-служба на Ubuntu стежить за відеопотоком двох камер і сама помічає авто в зоні вʼїзду.',
          'Нейромережу YOLO11s-cls донавчили розрізняти швидку, пожежну та інші авто, зокрема на кадрах з камер обʼєкта; вона працює через ONNX на процесорі без відеокарти.',
          'Відкриття виконує USB-реле коротким імпульсом, із паузою між спрацюваннями.',
          'Журнал відкриттів із фото; старі кадри система прибирає сама за строком і розміром.'
        ],
        tech: [
          'Заміри показали, що власні події камер запізнюються на секунди. Тому рух шукаємо самі по відеопотоку, а події камер лишили запасним шляхом.',
          'Обробка одного кадру на процесорі: близько 70 мс (медіана за замірами на сервері).',
          'Від хибних спрацювань захищають підтвердження кількома кадрами, відсів нерухомих обʼєктів і донавчання на помилках із реальних камер.',
          'Налаштування у файлі конфігурації, паролі окремо, автозапуск через systemd, перепідключення до камер після обриву, синхронізація часу камер із сервером.'
        ],
        result: 'Здали код та інструкцію, замовник прийняв етап. До монтажу реле система працювала в тестовому режимі з журналом, потім перейшла в робочий.'
      },
      en: {
        task: 'Teach the client’s server to recognise ambulances and fire engines in IP camera video and send the command that opens the barrier.',
        done: [
          'A Python service on Ubuntu watches the video streams of two cameras and detects cars in the entry area on its own.',
          'A YOLO11s-cls neural network was fine-tuned to tell ambulances, fire engines and other cars apart, including on frames from the site cameras; it runs through ONNX on the CPU with no graphics card.',
          'A USB relay opens the barrier with a short pulse, with a pause between triggers.',
          'An opening log with photos; old frames are cleaned up automatically by age and size.'
        ],
        tech: [
          'Measurements showed that the cameras’ own events arrive seconds late. So we detect motion in the video stream ourselves and keep camera events as a fallback.',
          'Processing one frame on the CPU takes about 70 ms (median measured on the server).',
          'False triggers are held back by confirmation across several frames, filtering of still objects and retraining on mistakes from the real cameras.',
          'Settings in a config file, passwords kept separately, autostart through systemd, reconnection to cameras after a drop, camera clocks synced with the server.'
        ],
        result: 'We delivered the code and instructions, and the client accepted the stage. Until the relay was installed the system ran in test mode with a log, then switched to live operation.'
      },
      ru: {
        task: 'Научить сервер заказчика узнавать на видео с IP-камер скорую и пожарную машины и давать команду на открытие шлагбаума.',
        done: [
          'Python-служба на Ubuntu следит за видеопотоком двух камер и сама замечает авто в зоне въезда.',
          'Нейросеть YOLO11s-cls дообучили различать скорую, пожарную и остальные авто, в том числе на кадрах с камер объекта; она работает через ONNX на процессоре без видеокарты.',
          'Открытие выполняет USB-реле коротким импульсом, с паузой между срабатываниями.',
          'Журнал открытий с фото; старые кадры система убирает сама по сроку и размеру.'
        ],
        tech: [
          'Замеры показали, что собственные события камер запаздывают на секунды. Поэтому движение ищем сами по видеопотоку, а события камер оставили запасным путём.',
          'Обработка одного кадра на процессоре: около 70 мс (медиана по замерам на сервере).',
          'От ложных срабатываний защищают подтверждение несколькими кадрами, отсев неподвижных объектов и дообучение на ошибках с реальных камер.',
          'Настройки в файле конфигурации, пароли отдельно, автозапуск через systemd, переподключение к камерам после обрыва, синхронизация времени камер с сервером.'
        ],
        result: 'Сдали код и инструкцию, заказчик принял этап. До монтажа реле система работала в тестовом режиме с журналом, затем перешла в рабочий.'
      }
    }
  },
  {
    name: 'Yuliia M.',
    source: 'freelancehunt',
    service: { uk: 'Доробка сайту на Framer', en: 'Framer website improvements', ru: 'Доработка сайта на Framer' },
    rating: 5,
    date: '2026-10-06',
    text: 'Дуже задоволена роботою! Усе було виконано максимально точно відповідно до моїх побажань і технічного завдання. Якщо щось було незрозуміло — завжди уточнював, а в моментах, де я сама не дуже розбиралась, пропонував кращі й більш професійні рішення, додаткові функції та ідеї, про які я навіть не знала. Працює дуже швидко, якісно, завжди на зв’язку та оперативно дає зворотний зв’язок. Дуже вдячна за роботу і точно буду звертатися з наступними проєктами!',
    details: {
      uk: {
        task: 'Перетворити готовий шаблон Framer на сайт ресторану: власні тексти, меню, бронювання й контакти, зручний перегляд на телефоні, планшеті та компʼютері.',
        done: [
          'Переробили блоки шаблону під заклад: тексти італійською, розділи про вина й шоу-програму, відповіді на часті запитання, контакти.',
          'Меню з трьох розділів (кухня, бар, вина й шампанське) на окремих сторінках; позиції заведені в CMS Framer.',
          'Кнопки меню, винної карти й бронювання на першому екрані. Бронювання у WhatsApp, дзвінок, маршрут у Google Maps та соцмережі відкриваються в один дотик.',
          'Сторінки Privacy Policy і Cookie Policy з реквізитами замовника.',
          'QR-код на столи веде одразу в меню; після змін на сайті друкувати його заново не потрібно.'
        ],
        tech: [
          'Верстку доводили окремо для кожної ширини екрана; на телефоні вкладки меню прокручуються вбік.',
          'Підключили власний домен із переадресацією з www та поставили свою картинку превʼю для посилань у месенджерах.',
          'Налаштували щогодинну перевірку доступності сайту.'
        ],
        result: 'Сайт опубліковано на власному домені, замовниця прийняла роботу.'
      },
      en: {
        task: 'Turn a ready-made Framer template into a restaurant website: its own texts, menu, booking and contacts, comfortable on phone, tablet and desktop.',
        done: [
          'Reworked the template blocks for the venue: texts in Italian, sections about wines and live shows, frequently asked questions, contacts.',
          'A menu in three sections (kitchen, bar, wine and champagne) on separate pages; the items are managed in the Framer CMS.',
          'Menu, wine list and booking buttons on the first screen. WhatsApp booking, phone call, Google Maps directions and social profiles open in one tap.',
          'Privacy Policy and Cookie Policy pages with the client’s company details.',
          'A table QR code that leads straight to the menu; it never needs reprinting after site changes.'
        ],
        tech: [
          'The layout was refined separately for each screen width; on phones the menu tabs scroll sideways.',
          'Connected the client’s own domain with a www redirect and set a custom preview image for links shared in messengers.',
          'Set up an hourly availability check for the site.'
        ],
        result: 'The site was published on its own domain and the client accepted the work.'
      },
      ru: {
        task: 'Превратить готовый шаблон Framer в сайт ресторана: свои тексты, меню, бронирование и контакты, удобный просмотр на телефоне, планшете и компьютере.',
        done: [
          'Переделали блоки шаблона под заведение: тексты на итальянском, разделы о винах и шоу-программе, ответы на частые вопросы, контакты.',
          'Меню из трёх разделов (кухня, бар, вина и шампанское) на отдельных страницах; позиции заведены в CMS Framer.',
          'Кнопки меню, винной карты и бронирования на первом экране. Бронирование в WhatsApp, звонок, маршрут в Google Maps и соцсети открываются в одно касание.',
          'Страницы Privacy Policy и Cookie Policy с реквизитами заказчика.',
          'QR-код на столы ведёт сразу в меню; после изменений на сайте печатать его заново не нужно.'
        ],
        tech: [
          'Вёрстку доводили отдельно для каждой ширины экрана; на телефоне вкладки меню прокручиваются вбок.',
          'Подключили собственный домен с переадресацией с www и поставили свою картинку превью для ссылок в мессенджерах.',
          'Настроили ежечасную проверку доступности сайта.'
        ],
        result: 'Сайт опубликован на собственном домене, заказчица приняла работу.'
      }
    }
  },
  {
    name: 'Микола М.',
    source: 'freelancehunt',
    service: { uk: 'Лендинг з інтеграцією API', en: 'Landing page with API integration', ru: 'Лендинг с интеграцией API' },
    rating: 5,
    date: '2026-09-27',
    text: 'Гарний виконавець, виконав всі додаткові прохання. Рекомендую.',
    details: {
      uk: {
        task: 'Односторінковий вебсервіс: людина завантажує фото рослини й отримує її назву через зовнішній API, а замовник бачить журнал запитів.',
        done: [
          'Бекенд на Python (FastAPI) приймає фото, звертається до Pl@ntNet API й показує назву рослини; за низької впевненості чесно про це попереджає.',
          'Чотири стани на одній сторінці українською та англійською, опитування й форма зворотного звʼязку зі сповіщенням на пошту.',
          'Журнал запитів: кожна подія дописується новим рядком, перегляд під паролем і вивантаження в Excel.',
          'Режим емуляції API для перевірки до запуску; тексти й тарифи у файлах налаштувань, ключі окремо.'
        ],
        tech: [
          'Захист: reCAPTCHA v3 з перевіркою на сервері, перевірка формату за сигнатурою файлу, ліміт 20 МБ та обмеження частоти завантажень.',
          'Країну відвідувача визначає локальна база, сторонні геосервіси не потрібні.',
          'Власний словник назв: коли API не дає української назви, беремо її зі словника, інакше показуємо латинську.',
          'VPS замовника з Nginx, SSL та автозапуском через systemd; щоденна резервна копія фото й налаштувань.',
          '117 автотестів на здачі, документ передачі з інструкціями та архів коду, перевірений на відсутність секретів.'
        ],
        result: 'Сервіс запустили на домені замовника за шість днів, роботу прийнято.'
      },
      en: {
        task: 'A one-page web service: a person uploads a plant photo and gets its name through an external API, while the client sees a log of requests.',
        done: [
          'A Python (FastAPI) backend takes the photo, calls the Pl@ntNet API and shows the plant name; when confidence is low it says so honestly.',
          'Four states on a single page in Ukrainian and English, a short survey and a feedback form with email notification.',
          'Request log: every event is appended as a new line, with password-protected viewing and Excel export.',
          'API emulation mode for testing before launch; texts and plans in settings files, keys kept separately.'
        ],
        tech: [
          'Protection: reCAPTCHA v3 verified on the server, file type check by signature, a 20 MB limit and upload rate limiting.',
          'The visitor’s country comes from a local database, with no third-party geo services.',
          'Own dictionary of names: when the API has no Ukrainian name we take it from the dictionary, otherwise the Latin name is shown.',
          'The client’s VPS with Nginx, SSL and autostart through systemd; a daily backup of photos and settings.',
          '117 automated tests at handover, a handover document with instructions and a source archive checked for secrets.'
        ],
        result: 'The service went live on the client’s domain in six days, and the work was accepted.'
      },
      ru: {
        task: 'Одностраничный веб-сервис: человек загружает фото растения и получает его название через внешний API, а заказчик видит журнал запросов.',
        done: [
          'Бэкенд на Python (FastAPI) принимает фото, обращается к Pl@ntNet API и показывает название растения; при низкой уверенности честно об этом предупреждает.',
          'Четыре состояния на одной странице на украинском и английском, опрос и форма обратной связи с уведомлением на почту.',
          'Журнал запросов: каждое событие дописывается новой строкой, просмотр под паролем и выгрузка в Excel.',
          'Режим эмуляции API для проверки до запуска; тексты и тарифы в файлах настроек, ключи отдельно.'
        ],
        tech: [
          'Защита: reCAPTCHA v3 с проверкой на сервере, проверка формата по сигнатуре файла, лимит 20 МБ и ограничение частоты загрузок.',
          'Страну посетителя определяет локальная база, сторонние геосервисы не нужны.',
          'Свой словарь названий: когда API не даёт украинское название, берём его из словаря, иначе показываем латинское.',
          'VPS заказчика с Nginx, SSL и автозапуском через systemd; ежедневная резервная копия фото и настроек.',
          '117 автотестов на сдаче, документ передачи с инструкциями и архив кода, проверенный на отсутствие секретов.'
        ],
        result: 'Сервис запустили на домене заказчика за шесть дней, работа принята.'
      }
    }
  }
];
