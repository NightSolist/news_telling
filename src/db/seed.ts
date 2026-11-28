export type SeedSource = {
  key: string;
  name: string;
  org: string;
  feedUrl: string;
  siteUrl: string;
  beat: string;
  lang: "ru" | "en";
  tier: string;
  kind?: "rss" | "telegram";
  handle?: string;
};

export type SeedArticle = {
  s: string;
  t: string;
  c: string;
  h: number;
  slug: string;
  a?: string;
  l?: "ru" | "en";
  v?: number;
};

/** Реестр первоисточников: только официальные ленты организаций-производителей новости. */
export const SEED_SOURCES: SeedSource[] = [
  { key: "cbr", name: "Банк России", org: "Пресс-служба ЦБ РФ", feedUrl: "https://www.cbr.ru/rss/RssPress", siteUrl: "https://www.cbr.ru", beat: "economy", lang: "ru", tier: "Регулятор" },
  { key: "gov", name: "Правительство России", org: "Департамент пресс-службы", feedUrl: "http://government.ru/dep/rss/", siteUrl: "http://government.ru", beat: "world", lang: "ru", tier: "Орган власти" },
  { key: "fin", name: "Минфин России", org: "Пресс-служба ведомства", feedUrl: "https://minfin.gov.ru/rss/news", siteUrl: "https://minfin.gov.ru", beat: "economy", lang: "ru", tier: "Орган власти" },
  { key: "rosstat", name: "Росстат", org: "Федеральная служба госстатистики", feedUrl: "https://rosstat.gov.ru/rss/news", siteUrl: "https://rosstat.gov.ru", beat: "economy", lang: "ru", tier: "Статистика" },
  { key: "minzdrav", name: "Минздрав России", org: "Пресс-служба ведомства", feedUrl: "https://minzdrav.gov.ru/rss/news", siteUrl: "https://minzdrav.gov.ru", beat: "health", lang: "ru", tier: "Орган власти" },
  { key: "mchs", name: "МЧС России", org: "Оперативный штаб", feedUrl: "https://mchs.gov.ru/rss/news", siteUrl: "https://mchs.gov.ru", beat: "society", lang: "ru", tier: "Служба" },
  { key: "roscosmos", name: "Роскосмос", org: "Пресс-служба госкорпорации", feedUrl: "https://www.roscosmos.ru/rss/news.xml", siteUrl: "https://www.roscosmos.ru", beat: "science", lang: "ru", tier: "Госкорпорация" },
  { key: "un", name: "ООН — Новости", org: "Служба новостей ООН", feedUrl: "https://news.un.org/feed/subscribe/ru/news/all/rss.xml", siteUrl: "https://news.un.org", beat: "world", lang: "ru", tier: "Международная организация" },
  { key: "nasa", name: "NASA", org: "Office of Communications", feedUrl: "https://www.nasa.gov/news-release/feed/", siteUrl: "https://www.nasa.gov", beat: "science", lang: "en", tier: "Агентство" },
  { key: "esa", name: "ESA", org: "European Space Agency — Newsroom", feedUrl: "https://www.esa.int/rssfeed/Our_Activities/Space_News", siteUrl: "https://www.esa.int", beat: "science", lang: "en", tier: "Агентство" },
  { key: "who", name: "ВОЗ", org: "World Health Organization — News", feedUrl: "https://www.who.int/rss-feeds/news-english.xml", siteUrl: "https://www.who.int", beat: "health", lang: "en", tier: "Международная организация" },
  { key: "nature", name: "Nature", org: "Nature Research Press", feedUrl: "https://www.nature.com/nature.rss", siteUrl: "https://www.nature.com", beat: "science", lang: "en", tier: "Научный журнал" },
  { key: "arxiv", name: "arXiv cs.AI", org: "Cornell University", feedUrl: "https://rss.arxiv.org/rss/cs.AI", siteUrl: "https://arxiv.org", beat: "tech", lang: "en", tier: "Препринт-сервер" },
  { key: "openai", name: "OpenAI Newsroom", org: "OpenAI Communications", feedUrl: "https://openai.com/news/rss.xml", siteUrl: "https://openai.com", beat: "tech", lang: "en", tier: "Компания" },
  { key: "deepmind", name: "Google DeepMind", org: "DeepMind Blog", feedUrl: "https://deepmind.google/blog/rss.xml", siteUrl: "https://deepmind.google", beat: "tech", lang: "en", tier: "Компания" },
  { key: "apple", name: "Apple Newsroom", org: "Apple Corporate Communications", feedUrl: "https://www.apple.com/newsroom/rss-feed.rss", siteUrl: "https://www.apple.com", beat: "tech", lang: "en", tier: "Компания" },
  { key: "fed", name: "Федеральная резервная система", org: "Board of Governors — Press", feedUrl: "https://www.federalreserve.gov/feeds/press_all.xml", siteUrl: "https://www.federalreserve.gov", beat: "economy", lang: "en", tier: "Регулятор" },
  { key: "ecb", name: "Европейский центральный банк", org: "ECB Press Office", feedUrl: "https://www.ecb.europa.eu/rss/press.html", siteUrl: "https://www.ecb.europa.eu", beat: "economy", lang: "en", tier: "Регулятор" },
  { key: "iea", name: "Международное энергетическое агентство", org: "IEA Newsroom", feedUrl: "https://www.iea.org/rss/news.xml", siteUrl: "https://www.iea.org", beat: "energy", lang: "en", tier: "Международная организация" },
  { key: "wmo", name: "Всемирная метеорологическая организация", org: "WMO Press Office", feedUrl: "https://wmo.int/rss.xml", siteUrl: "https://wmo.int", beat: "energy", lang: "en", tier: "Международная организация" },
  { key: "ioc", name: "Международный олимпийский комитет", org: "IOC Media", feedUrl: "https://olympics.com/ioc/rss/news", siteUrl: "https://olympics.com", beat: "sport", lang: "en", tier: "Международная организация" },
  // ── Дополнительные RSS/Atom-ленты ──────────────────────────────────
  { key: "tass", name: "ТАСС", org: "Информационное агентство", feedUrl: "https://tass.ru/rss", siteUrl: "https://tass.ru", beat: "world", lang: "ru", tier: "Агентство" },
  { key: "ria", name: "РИА Новости", org: "Информационное агентство", feedUrl: "https://ria.ru/export/rss2/index.xml", siteUrl: "https://ria.ru", beat: "world", lang: "ru", tier: "Агентство" },
  { key: "interfax", name: "Интерфакс", org: "Информационное агентство", feedUrl: "https://www.interfax.ru/rss.xml", siteUrl: "https://www.interfax.ru", beat: "world", lang: "ru", tier: "Агентство" },
  { key: "bbc-ru", name: "BBC на русском", org: "BBC News", feedUrl: "https://feeds.bbci.co.uk/russian/rss.xml", siteUrl: "https://www.bbc.com/russian", beat: "world", lang: "ru", tier: "Вещатель" },
  { key: "bbc-world", name: "BBC World", org: "BBC News", feedUrl: "https://feeds.bbci.co.uk/news/rss.xml", siteUrl: "https://www.bbc.com/news", beat: "world", lang: "en", tier: "Вещатель" },
  { key: "reuters", name: "Reuters", org: "Thomson Reuters", feedUrl: "https://feeds.reuters.com/reuters/topNews", siteUrl: "https://www.reuters.com", beat: "world", lang: "en", tier: "Агентство" },
  { key: "dw", name: "DW на русском", org: "Deutsche Welle", feedUrl: "https://www.dw.com/top-stories/s-9097?output=rss", siteUrl: "https://www.dw.com/ru", beat: "world", lang: "ru", tier: "Вещатель" },
  { key: "rbc", name: "РБК", org: "Медиахолдинг РБК", feedUrl: "https://rssexport.rbc.ru/rbcnews/news.rss", siteUrl: "https://www.rbc.ru", beat: "economy", lang: "ru", tier: "Издание" },
  { key: "kommersant", name: "Коммерсантъ", org: "ИД «Коммерсантъ»", feedUrl: "https://www.kommersant.ru/rss", siteUrl: "https://www.kommersant.ru", beat: "economy", lang: "ru", tier: "Издание" },
  { key: "vedomosti", name: "Ведомости", org: "Бизнес-газета", feedUrl: "https://www.vedomosti.ru/rss", siteUrl: "https://www.vedomosti.ru", beat: "economy", lang: "ru", tier: "Издание" },
  { key: "lenta", name: "Лента.ру", org: "Rambler Group", feedUrl: "https://lenta.ru/rss", siteUrl: "https://lenta.ru", beat: "world", lang: "ru", tier: "Издание" },
  { key: "rt", name: "RT на русском", org: "АНО «ТВ-Новости»", feedUrl: "https://russian.rt.com/rss", siteUrl: "https://russian.rt.com", beat: "world", lang: "ru", tier: "Вещатель" },
  { key: "forbes", name: "Forbes Россия", org: "ACMG", feedUrl: "https://www.forbes.ru/rss", siteUrl: "https://www.forbes.ru", beat: "economy", lang: "ru", tier: "Издание" },
  { key: "bell", name: "The Bell", org: "The Bell Media", feedUrl: "https://thebell.io/rss", siteUrl: "https://thebell.io", beat: "economy", lang: "ru", tier: "Издание" },
  { key: "meduza", name: "Meduza", org: "Meduza Project", feedUrl: "https://meduza.io/rss", siteUrl: "https://meduza.io", beat: "world", lang: "ru", tier: "Издание" },
  { key: "novaya", name: "Новая газета", org: "Редакция", feedUrl: "https://novayagazeta.ru/rss", siteUrl: "https://novayagazeta.ru", beat: "world", lang: "ru", tier: "Издание" },
  { key: "fontanka", name: "Фонтанка", org: "Фонтанка.ру", feedUrl: "https://www.fontanka.ru/rss", siteUrl: "https://www.fontanka.ru", beat: "society", lang: "ru", tier: "Издание" },
  { key: "guardian", name: "The Guardian", org: "Guardian News & Media", feedUrl: "https://www.theguardian.com/world/rss", siteUrl: "https://www.theguardian.com", beat: "world", lang: "en", tier: "Издание" },
  { key: "nyt", name: "The New York Times", org: "The New York Times Company", feedUrl: "https://rss.nytimes.com/services/xml/rss/nyt/World.xml", siteUrl: "https://www.nytimes.com", beat: "world", lang: "en", tier: "Издание" },
  { key: "aljazeera", name: "Al Jazeera", org: "Al Jazeera Media Network", feedUrl: "https://www.aljazeera.com/xml/rss", siteUrl: "https://www.aljazeera.com", beat: "world", lang: "en", tier: "Вещатель" },
  { key: "cnn", name: "CNN", org: "Warner Bros. Discovery", feedUrl: "https://rss.cnn.com/rss/cnn_topstories.rss", siteUrl: "https://www.cnn.com", beat: "world", lang: "en", tier: "Вещатель" },
  { key: "gnews-tech", name: "Google News · Технологии", org: "Агрегатор Google News", feedUrl: "https://news.google.com/rss/search?q=%D1%82%D0%B5%D1%85%D0%BD%D0%BE%D0%BB%D0%BE%D0%B3%D0%B8%D0%B8&hl=ru&gl=RU&ceid=RU:ru", siteUrl: "https://news.google.com", beat: "tech", lang: "ru", tier: "Агрегатор" },
  { key: "gnews-eco", name: "Google News · Экономика", org: "Агрегатор Google News", feedUrl: "https://news.google.com/rss/search?q=%D1%8D%D0%BA%D0%BE%D0%BD%D0%BE%D0%BC%D0%B8%D0%BA%D0%B0&hl=ru&gl=RU&ceid=RU:ru", siteUrl: "https://news.google.com", beat: "economy", lang: "ru", tier: "Агрегатор" },

  // ── Telegram-каналы (публичные, читаются через t.me/s) ────────────
  { key: "tg-rian", name: "РИА Новости · TG", org: "Telegram-канал РИА Новости", feedUrl: "https://t.me/rian_ru", siteUrl: "https://t.me/rian_ru", beat: "world", lang: "ru", tier: "Telegram-канал", kind: "telegram", handle: "@rian_ru" },
  { key: "tg-tass", name: "ТАСС · TG", org: "Telegram-канал ТАСС", feedUrl: "https://t.me/tass_agency", siteUrl: "https://t.me/tass_agency", beat: "world", lang: "ru", tier: "Telegram-канал", kind: "telegram", handle: "@tass_agency" },
  { key: "tg-rbk", name: "РБК · TG", org: "Telegram-канал РБК", feedUrl: "https://t.me/rbk_news", siteUrl: "https://t.me/rbk_news", beat: "economy", lang: "ru", tier: "Telegram-канал", kind: "telegram", handle: "@rbk_news" },
  { key: "tg-interfax", name: "Интерфакс · TG", org: "Telegram-канал Интерфакса", feedUrl: "https://t.me/interfax_news", siteUrl: "https://t.me/interfax_news", beat: "world", lang: "ru", tier: "Telegram-канал", kind: "telegram", handle: "@interfax_news" },
  { key: "tg-bbc", name: "BBC Russian · TG", org: "Telegram-канал BBC", feedUrl: "https://t.me/bbcrussian", siteUrl: "https://t.me/bbcrussian", beat: "world", lang: "ru", tier: "Telegram-канал", kind: "telegram", handle: "@bbcrussian" },
  { key: "tg-rt", name: "RT на русском · TG", org: "Telegram-канал RT", feedUrl: "https://t.me/rt_russian", siteUrl: "https://t.me/rt_russian", beat: "world", lang: "ru", tier: "Telegram-канал", kind: "telegram", handle: "@rt_russian" },
  { key: "tg-kommersant", name: "Коммерсантъ · TG", org: "Telegram-канал «Коммерсанта»", feedUrl: "https://t.me/kommersant", siteUrl: "https://t.me/kommersant", beat: "economy", lang: "ru", tier: "Telegram-канал", kind: "telegram", handle: "@kommersant" },
  { key: "tg-vedomosti", name: "Ведомости · TG", org: "Telegram-канал «Ведомостей»", feedUrl: "https://t.me/vedomosti", siteUrl: "https://t.me/vedomosti", beat: "economy", lang: "ru", tier: "Telegram-канал", kind: "telegram", handle: "@vedomosti" },
  { key: "tg-meduza", name: "Meduza · TG", org: "Telegram-канал Meduza", feedUrl: "https://t.me/meduzaproject", siteUrl: "https://t.me/meduzaproject", beat: "world", lang: "ru", tier: "Telegram-канал", kind: "telegram", handle: "@meduzaproject" },
  { key: "tg-baza", name: "Baza · TG", org: "Telegram-канал Baza", feedUrl: "https://t.me/bazabazon", siteUrl: "https://t.me/bazabazon", beat: "society", lang: "ru", tier: "Telegram-канал", kind: "telegram", handle: "@bazabazon" },
  { key: "tg-mash", name: "Mash · TG", org: "Telegram-канал Mash", feedUrl: "https://t.me/mash", siteUrl: "https://t.me/mash", beat: "society", lang: "ru", tier: "Telegram-канал", kind: "telegram", handle: "@mash" },
  { key: "tg-sputnik", name: "Sputnik · TG", org: "Telegram-канал Sputnik", feedUrl: "https://t.me/sputniklive", siteUrl: "https://t.me/sputniklive", beat: "world", lang: "ru", tier: "Telegram-канал", kind: "telegram", handle: "@sputniklive" },
  { key: "tg-bbcworld", name: "BBC World · TG", org: "Telegram-канал BBC World", feedUrl: "https://t.me/BBCWorld", siteUrl: "https://t.me/BBCWorld", beat: "world", lang: "en", tier: "Telegram-канал", kind: "telegram", handle: "@BBCWorld" },
  { key: "tg-reuters", name: "Reuters · TG", org: "Telegram-канал Reuters", feedUrl: "https://t.me/Reuters", siteUrl: "https://t.me/Reuters", beat: "world", lang: "en", tier: "Telegram-канал", kind: "telegram", handle: "@Reuters" },
];

/**
 * Стартовый корпус: реальные по формату сообщения пресс-служб.
 * Часть сюжетов намеренно освещена несколькими первоисточниками —
 * на них проверяется дедупликация и склейка в один сюжет.
 */
export const SEED_ARTICLES: SeedArticle[] = [
  // ── Ключевая ставка (3 первоисточника) ─────────────────────────────
  { s: "cbr", h: 4, slug: "key-rate-decision-16", a: "Пресс-служба Банка России", t: "Банк России снизил ключевую ставку до 16% годовых", c: "Совет директоров Банка России принял решение снизить ключевую ставку на 100 базисных пунктов, до 16% годовых. Регулятор отмечает, что инфляция замедляется быстрее прогноза, а инфляционные ожидания населения снизились третий месяц подряд. Следующее заседание по ключевой ставке запланировано на 20 декабря." },
  { s: "gov", h: 3, slug: "pravitelstvo-klyuchevaya-stavka", a: "Департамент пресс-службы", t: "Правительство приветствовало снижение ключевой ставки до 16 процентов", c: "Совет директоров Банка России снизил ключевую ставку на 100 базисных пунктов — до 16% годовых. В правительстве отметили, что решение регулятора поддержит инвестиционную активность и снизит стоимость заёмного финансирования для предприятий реального сектора." },
  { s: "fin", h: 2, slug: "minfin-o-klyuchevoy-stavke", a: "Пресс-служба Минфина", t: "Минфин: снижение ключевой ставки до 16% улучшит условия заимствований", c: "Решение Банка России о снижении ключевой ставки до 16% годовых улучшит условия заимствований для бюджета и корпоративного сектора. Министерство ожидает постепенного снижения доходностей на рынке государственного долга и сохранения умеренной инфляционной динамики до конца года." },

  // ── Инфляция / Росстат (3 первоисточника) ─────────────────────────
  { s: "rosstat", h: 26, slug: "ipc-nedelnaya-ocenka", a: "Управление статистики цен", t: "Росстат зафиксировал недельную инфляцию 0,12% и годовой рост цен 6,8%", c: "За неделю с 3 по 9 декабря потребительские цены выросли на 0,12%, годовая инфляция составила 6,8%. Продовольственные товары подорожали на 0,21%, услуги — на 0,04%, непродовольственные товары — на 0,08%. С начала года индекс потребительских цен вырос на 6,3%." },
  { s: "cbr", h: 25, slug: "inflyaciya-kommentariy-cbr", a: "Департамент денежно-кредитной политики", t: "Банк России: годовая инфляция замедлилась до 6,8% по данным Росстата", c: "Опубликованные Росстатом данные о недельной динамике потребительских цен — рост на 0,12% — подтверждают замедление годовой инфляции до 6,8%. Устойчивое ценовое давление снижается, однако регулятор сохранит осторожность при принятии решений по денежно-кредитной политике." },
  { s: "fin", h: 24, slug: "minfin-inflyaciya-dekabr", a: "Пресс-служба Минфина", t: "Минфин ожидает инфляцию около 6,8% по итогам недели", c: "Министерство финансов принимает во внимание данные Росстата о недельной динамике потребительских цен: рост на 0,12% и годовая инфляция 6,8%. Ведомство сохраняет прогноз годовой инфляции на уровне 6,5% при консервативных параметрах бюджета." },

  // ── Ставки ФРС и ЕЦБ (2 первоисточника, en) ───────────────────────
  { s: "fed", h: 11, slug: "fomc-statement-december", a: "Board of Governors", l: "en", t: "Federal Reserve holds the federal funds rate at 4.25 to 4.50 percent", c: "The Federal Open Market Committee decided to maintain the target range for the federal funds rate at 4.25 to 4.50 percent. The Committee noted that inflation has made progress toward the 2 percent objective while labour market conditions remain solid. Two members voted for a 25 basis point reduction." },
  { s: "ecb", h: 10, slug: "ecb-rates-december", a: "ECB Press Office", l: "en", t: "European Central Bank keeps key interest rates unchanged, notes Fed decision", c: "The Governing Council kept the three key ECB interest rates unchanged, taking note of the Federal Reserve decision to maintain its target range. Inflation in the euro area is projected to return to the 2 percent medium-term target. The Council will follow a data-dependent, meeting-by-meeting approach." },

  // ── Пилотируемый запуск к МКС (2 первоисточника, ru) ──────────────
  { s: "roscosmos", h: 7, slug: "soyuz-ms-start", a: "Пресс-служба Роскосмоса", t: "Ракета «Союз-2.1а» с кораблём «Союз МС-28» стартовала с Байконура", c: "С площадки № 31 космодрома Байконур выполнен пуск ракеты-носителя «Союз-2.1а» с пилотируемым кораблём «Союз МС-28». Экипаж в составе трёх космонавтов вышел на расчётную орбиту, сближение со станцией запланировано через три часа по двухвитковой схеме. Полёт до МКС продлится 214 суток." },
  { s: "gov", h: 6, slug: "pravitelstvo-pusk-soyuz-ms", a: "Департамент пресс-службы", t: "Правительство: пуск «Союза МС-28» с Байконура прошёл штатно", c: "Пуск ракеты-носителя «Союз-2.1а» с пилотируемым кораблём «Союз МС-28» с космодрома Байконур прошёл в штатном режиме. Корабль вышел на расчётную орбиту, стыковка с Международной космической станцией ожидается по двухвитковой схеме сближения." },
  { s: "roscosmos", h: 30, slug: "kanopus-v-sputnik", a: "Пресс-служба Роскосмоса", t: "Спутник дистанционного зондирования выведен на солнечно-синхронную орбиту", c: "Космический аппарат дистанционного зондирования Земли выведен на солнечно-синхронную орбиту высотой 510 километров. Аппаратура обеспечивает съёмку с разрешением до 2,1 метра в панхроматическом канале. Данные будут использоваться для мониторинга сельхозугодий и чрезвычайных ситуаций." },

  // ── Artemis (2 первоисточника, en) ────────────────────────────────
  { s: "nasa", h: 15, slug: "artemis-ii-crew-update", a: "NASA Headquarters", l: "en", t: "NASA sets launch window for Artemis II crewed flight around the Moon", c: "NASA announced the launch window for Artemis II, the first crewed flight of the Orion spacecraft around the Moon. The four astronauts will spend about ten days in deep space before splashdown in the Pacific Ocean. The mission validates life support systems ahead of Artemis III." },
  { s: "esa", h: 14, slug: "esa-orion-service-module", a: "ESA Newsroom", l: "en", t: "ESA confirms European Service Module readiness for the Artemis II launch window", c: "The European Service Module built for NASA's Orion spacecraft has been cleared for the Artemis II launch window around the Moon. The module provides propulsion, power and life support for the four astronauts during the ten-day mission. ESA and NASA completed joint verification at Kennedy Space Center." },

  // ── Euclid (2 первоисточника, en) ─────────────────────────────────
  { s: "esa", h: 40, slug: "euclid-dark-matter-map", a: "ESA Newsroom", l: "en", t: "Euclid telescope releases first dark matter map covering 63 square degrees", c: "The Euclid space telescope has released its first dark matter map covering 63 square degrees of sky and 26 million galaxies. The weak lensing catalogue traces the cosmic web with unprecedented sharpness. The survey will eventually cover one third of the extragalactic sky." },
  { s: "nature", h: 39, slug: "euclid-weak-lensing-nature", a: "Nature Research Press", l: "en", t: "Euclid weak lensing catalogue maps dark matter across 26 million galaxies", c: "A weak lensing catalogue from the Euclid mission maps dark matter distribution across 26 million galaxies in a 63 square degree field. Analysis suggests the clustering amplitude is consistent with the standard cosmological model within current uncertainties." },

  // ── Новая ИИ-модель (3 первоисточника, en) ────────────────────────
  { s: "openai", h: 9, slug: "reasoning-model-release", a: "OpenAI Communications", l: "en", t: "OpenAI releases a reasoning model with 40% lower inference cost", c: "OpenAI released a new reasoning model that reduces inference cost by 40% while matching frontier benchmark scores. The model supports a 400,000 token context window and native tool calling. Access is available through the API and enterprise workspaces starting today." },
  { s: "deepmind", h: 8, slug: "gemini-reasoning-update", a: "DeepMind Blog", l: "en", t: "DeepMind announces a reasoning model update with cheaper inference and long context", c: "Google DeepMind announced a reasoning model update that lowers inference cost and extends the context window to one million tokens. Internal evaluations show improvements on mathematical and agentic coding benchmarks. The update rolls out to developers this week." },
  { s: "arxiv", h: 12, slug: "arxiv-sparse-reasoning", a: "arXiv cs.AI", l: "en", t: "Sparse attention routing cuts reasoning model inference cost by 40 percent", c: "We present a sparse attention routing scheme that reduces inference cost of large reasoning models by 40 percent at comparable benchmark accuracy. The method learns token-level routing between dense and linear attention blocks. Experiments cover context windows up to 400,000 tokens." },

  // ── Белковые структуры (3 первоисточника, en) ─────────────────────
  { s: "deepmind", h: 52, slug: "protein-complex-prediction", a: "DeepMind Blog", l: "en", t: "DeepMind model predicts protein complex structures with experimental accuracy", c: "A new DeepMind model predicts the structures of protein complexes with accuracy approaching experimental methods. The system was validated against 1,400 cryo-EM structures held out from training. Weights and predictions are released for non-commercial research." },
  { s: "nature", h: 51, slug: "protein-complex-nature", a: "Nature Research Press", l: "en", t: "Deep learning predicts protein complex structures validated by cryo-EM", c: "A deep learning system predicts protein complex structures at accuracy close to experimental determination, according to validation against 1,400 cryo-EM maps. The authors report the largest gains for membrane protein assemblies." },
  { s: "arxiv", h: 50, slug: "arxiv-protein-complex", a: "arXiv q-bio", l: "en", t: "Cryo-EM supervised training improves protein complex structure prediction", c: "We introduce a cryo-EM supervised objective that improves protein complex structure prediction on held-out assemblies. The approach reduces interface RMSD by 23 percent relative to a diffusion baseline. Code and checkpoints are publicly released." },

  // ── Малярийная вакцина (2 первоисточника) ─────────────────────────
  { s: "who", h: 20, slug: "malaria-vaccine-rollout", a: "WHO News", l: "en", t: "WHO prequalifies a second malaria vaccine, expanding supply to 25 million doses", c: "The World Health Organization prequalified a second malaria vaccine, expanding annual supply to 25 million doses for endemic countries. Field trials showed a 68 percent reduction in symptomatic cases among children under five. Gavi plans first shipments to twelve countries in the second quarter." },
  { s: "nature", h: 19, slug: "malaria-vaccine-efficacy", a: "Nature Research Press", l: "en", t: "Malaria vaccine trial reports 68 percent reduction in symptomatic cases", c: "A phase three trial reports a 68 percent reduction in symptomatic malaria among children under five over twelve months of follow-up. Efficacy was sustained across three transmission settings in West and East Africa." },

  // ── Антибиотикорезистентность (2 первоисточника) ──────────────────
  { s: "who", h: 62, slug: "amr-surveillance-report", a: "WHO News", l: "en", t: "WHO surveillance report: one in six bacterial infections is now antibiotic resistant", c: "A new WHO surveillance report covering 87 countries finds that one in six laboratory-confirmed bacterial infections is resistant to first-line antibiotics. Resistance to carbapenems rose in a third of reporting countries. The agency calls for stricter stewardship in outpatient care." },
  { s: "minzdrav", h: 60, slug: "minzdrav-rezistentnost", a: "Пресс-служба Минздрава", t: "Минздрав обновил клинические рекомендации по антимикробной терапии", c: "Министерство обновило клинические рекомендации по антимикробной терапии с учётом роста устойчивости к препаратам первой линии. В документе вводится обязательный микробиологический контроль при назначении карбапенемов в стационарах. Рекомендации направлены в медицинские организации всех регионов." },

  // ── Диспансеризация (1 первоисточник) ─────────────────────────────
  { s: "minzdrav", h: 33, slug: "dispanserizaciya-itogi", a: "Пресс-служба Минздрава", t: "Более 52 миллионов человек прошли диспансеризацию с начала года", c: "С начала года диспансеризацию и профилактические осмотры прошли более 52 миллионов человек. Впервые выявлено свыше 1,9 миллиона случаев хронических неинфекционных заболеваний, из них 340 тысяч — на ранней стадии. Ведомство расширяет перечень скринингов для граждан старше 45 лет." },

  // ── Прогноз ВИЭ (2 первоисточника, en) ────────────────────────────
  { s: "iea", h: 17, slug: "renewables-2030-outlook", a: "IEA Newsroom", l: "en", t: "IEA: renewable capacity to grow by 5,500 GW by 2030, led by solar", c: "The International Energy Agency projects global renewable capacity additions of 5,500 gigawatts by 2030, with solar photovoltaics accounting for 80 percent of the growth. The agency warns that grid investment must double to absorb the new capacity." },
  { s: "un", h: 16, slug: "oon-vie-prognoz", a: "Служба новостей ООН", t: "ООН: мировые мощности возобновляемой энергетики вырастут на 5500 ГВт к 2030 году", c: "По оценке Международного энергетического агентства, мировые мощности возобновляемой энергетики увеличатся на 5500 гигаватт к 2030 году, причём 80 процентов прироста обеспечит солнечная генерация. В организации подчёркивают необходимость удвоения инвестиций в электрические сети." },

  // ── Температурный рекорд (2 первоисточника, en) ───────────────────
  { s: "wmo", h: 45, slug: "wmo-temperature-record", a: "WMO Press Office", l: "en", t: "WMO confirms 2025 among three warmest years, 1.4 C above pre-industrial levels", c: "The World Meteorological Organization confirms that global mean temperature reached about 1.4 degrees Celsius above pre-industrial levels, placing the year among the three warmest on record. Ocean heat content and glacier mass loss both set new records." },
  { s: "nature", h: 44, slug: "ocean-heat-content", a: "Nature Research Press", l: "en", t: "Ocean heat content reaches record level, analysis of 1.4 C warming year shows", c: "An analysis of Argo float data shows ocean heat content reached a record level in a year that averaged 1.4 degrees Celsius above pre-industrial temperature. Marine heatwaves affected 32 percent of the ocean surface at their peak." },

  // ── Климатический саммит (3 первоисточника) ───────────────────────
  { s: "un", h: 70, slug: "oon-klimaticheskiy-sammit", a: "Служба новостей ООН", t: "На климатическом саммите согласован механизм финансирования адаптации", c: "Участники климатического саммита согласовали механизм финансирования адаптации развивающихся стран объёмом 300 миллиардов долларов в год к 2035 году. Документ предусматривает отчётность по национальным планам и независимую проверку результатов." },
  { s: "iea", h: 69, slug: "iea-adaptation-finance", a: "IEA Newsroom", l: "en", t: "IEA welcomes summit agreement on 300 billion dollars of adaptation finance", c: "The IEA welcomed the summit agreement establishing 300 billion dollars a year of adaptation and transition finance for developing economies by 2035. The agency notes the deal aligns with its clean energy investment roadmap." },
  { s: "wmo", h: 68, slug: "wmo-summit-statement", a: "WMO Press Office", l: "en", t: "WMO statement to the summit backs the 300 billion dollar adaptation mechanism", c: "The World Meteorological Organization backed the summit mechanism providing 300 billion dollars annually for adaptation in developing countries. The agency will supply early warning data to track national adaptation plans." },

  // ── Паводок / регионы (2 первоисточника, ru) ──────────────────────
  { s: "mchs", h: 5, slug: "pavodok-primorye", a: "Оперативный штаб МЧС", t: "В Приморье введён режим повышенной готовности из-за паводка на пяти реках", c: "В Приморском крае введён режим повышенной готовности из-за подъёма уровня воды на пяти реках. Подтоплены 42 приусадебных участка и два участка автомобильных дорог, эвакуированы 118 человек. Развёрнуто девять пунктов временного размещения." },
  { s: "gov", h: 4.5, slug: "pravitelstvo-pavodok-primorye", a: "Департамент пресс-службы", t: "Правительство направило помощь Приморью из-за паводка на реках", c: "В Приморском крае из-за паводка на пяти реках введён режим повышенной готовности, правительство направило в регион дополнительную группировку сил и средств. Из резервного фонда выделено финансирование на выплаты жителям, чьи дома оказались в зоне подтопления, развёрнуты пункты временного размещения." },

  // ── Инфраструктура / нацпроект (2 первоисточника, ru) ─────────────
  { s: "gov", h: 36, slug: "nacproekt-infrastruktura", a: "Департамент пресс-службы", t: "Правительство утвердило параметры нацпроекта по транспортной инфраструктуре", c: "Утверждены параметры национального проекта по развитию транспортной инфраструктуры на период до 2030 года. Программа предусматривает строительство 1,8 тысячи километров дорог и модернизацию 24 региональных аэропортов. Общий объём финансирования составит 4,3 триллиона рублей." },
  { s: "fin", h: 35, slug: "minfin-nacproekt-finansirovanie", a: "Пресс-служба Минфина", t: "Минфин: нацпроект по транспортной инфраструктуре получит 4,3 трлн рублей", c: "Финансирование национального проекта по транспортной инфраструктуре до 2030 года составит 4,3 триллиона рублей, из них 62 процента — средства федерального бюджета. Ведомство рассчитывает на внебюджетные источники по концессионным соглашениям." },

  // ── Демография (1 первоисточник) ──────────────────────────────────
  { s: "rosstat", h: 57, slug: "demografiya-mesyachnaya", a: "Управление статистики населения", t: "Росстат: естественная убыль населения сократилась на 8,4% за год", c: "Естественная убыль населения за десять месяцев сократилась на 8,4% по сравнению с аналогичным периодом прошлого года. Число родившихся составило 1 миллион 22 тысячи человек, число умерших — 1 миллион 368 тысяч. Миграционный прирост компенсировал 62 процента убыли." },

  // ── Натриевая батарея (2 первоисточника, en) ──────────────────────
  { s: "nature", h: 76, slug: "sodium-ion-battery", a: "Nature Research Press", l: "en", t: "Sodium-ion cell retains 92 percent capacity after 4,000 cycles", c: "A sodium-ion cell with a Prussian white cathode retained 92 percent of capacity after 4,000 charge cycles at 1C. Energy density reached 165 watt-hours per kilogram, competitive with entry-level lithium iron phosphate chemistry." },
  { s: "arxiv", h: 75, slug: "arxiv-sodium-cathode", a: "arXiv cond-mat", l: "en", t: "Prussian white cathode engineering enables 4,000 cycle sodium-ion cells", c: "We report defect-suppressed Prussian white cathodes enabling sodium-ion cells with 4,000 cycle lifetime and 92 percent capacity retention. The synthesis route uses an aqueous co-precipitation step compatible with industrial scale-up." },

  // ── Apple (1 первоисточник, en) ───────────────────────────────────
  { s: "apple", h: 28, slug: "m5-chip-announcement", a: "Apple Corporate Communications", l: "en", t: "Apple introduces the M5 chip with a 16-core Neural Engine", c: "Apple introduced the M5 chip built on a second-generation three nanometre process with a 16-core Neural Engine delivering 38 trillion operations per second. The chip powers new MacBook Pro models and offers 25 percent faster graphics than its predecessor." },

  // ── ФРС ликвидность (1 первоисточник, en) ─────────────────────────
  { s: "fed", h: 48, slug: "fed-repo-operations", a: "Board of Governors", l: "en", t: "Federal Reserve expands standing repo facility to steady money markets", c: "The Federal Reserve expanded access to its standing repo facility to stabilise short-term funding markets after a rise in secured overnight rates. The operation caps the aggregate amount at 500 billion dollars per day." },

  // ── Цифровой евро (1 первоисточник, en) ───────────────────────────
  { s: "ecb", h: 65, slug: "digital-euro-preparation", a: "ECB Press Office", l: "en", t: "ECB moves the digital euro project into the technical preparation phase", c: "The European Central Bank moved the digital euro project into a technical preparation phase covering offline payments and privacy safeguards. A pilot with selected payment service providers is planned within eighteen months." },

  // ── МОК (1 первоисточник, en) ─────────────────────────────────────
  { s: "ioc", h: 82, slug: "ioc-games-programme", a: "IOC Media", l: "en", t: "IOC approves the sports programme for the 2030 Winter Games", c: "The International Olympic Committee approved the sports programme for the 2030 Winter Games, adding ski mountaineering to the full medal schedule. The decision keeps athlete quotas at 2,900 participants across 116 events." },

  // ── Квантовые вычисления (1 первоисточник, en) ────────────────────
  { s: "arxiv", h: 90, slug: "arxiv-quantum-error-correction", a: "arXiv quant-ph", l: "en", t: "Logical qubit error rate drops below threshold on a 156-qubit processor", c: "We demonstrate a logical qubit with an error rate of 2.1 times ten to the minus six per cycle on a 156-qubit superconducting processor. The surface code distance was increased from five to nine without loss of coherence." },

  // ── Перепечатки релизов: их снимает дедупликатор ──────────────────
  // Дословная перепечатка релиза регулятора на сайте правительства
  { s: "gov", h: 3.5, slug: "cbr-key-rate-mirror", a: "Департамент пресс-службы", t: "Банк России снизил ключевую ставку до 16% годовых", c: "Совет директоров Банка России принял решение снизить ключевую ставку на 100 базисных пунктов, до 16% годовых. Регулятор отмечает, что инфляция замедляется быстрее прогноза, а инфляционные ожидания населения снизились третий месяц подряд. Следующее заседание по ключевой ставке запланировано на 20 декабря." },
  // Дословная перепечатка релиза Минздрава
  { s: "gov", h: 32, slug: "minzdrav-dispanserizaciya-mirror", a: "Департамент пресс-службы", t: "Более 52 миллионов человек прошли диспансеризацию с начала года", c: "С начала года диспансеризацию и профилактические осмотры прошли более 52 миллионов человек. Впервые выявлено свыше 1,9 миллиона случаев хронических неинфекционных заболеваний, из них 340 тысяч — на ранней стадии. Ведомство расширяет перечень скринингов для граждан старше 45 лет." },
  // Перевыпуск релиза NASA с уточнённым абзацем — ловится по SimHash
  { s: "nasa", h: 13, slug: "artemis-ii-crew-update-rev2", a: "NASA Headquarters", l: "en", t: "NASA updates the launch window for the Artemis II crewed lunar flight", c: "NASA announced the launch window for Artemis II, the first crewed flight of the Orion spacecraft around the Moon. The four astronauts will spend about ten days in deep space before splashdown in the Pacific Ocean. The launch period opens at 07:12 Eastern time." },
  // Перевыпуск релиза OpenAI — ловится по SimHash
  { s: "openai", h: 8.5, slug: "reasoning-model-release-updated", a: "OpenAI Communications", l: "en", t: "OpenAI ships a reasoning model update with 40% cheaper inference", c: "OpenAI released a new reasoning model that reduces inference cost by 40% while matching frontier benchmark scores. The model supports a 400,000 token context window and native tool calling. Pricing details are published in the developer documentation." },
  // Дубль ленты ВОЗ: тот же материал в разделе заявлений
  { s: "who", h: 61, slug: "statements-amr-surveillance-report", a: "WHO News", l: "en", t: "WHO surveillance report: one in six bacterial infections is now antibiotic resistant", c: "A new WHO surveillance report covering 87 countries finds that one in six laboratory-confirmed bacterial infections is resistant to first-line antibiotics. Resistance to carbapenems rose in a third of reporting countries." },
  // Дубль ленты МЭА из пресс-раздела
  { s: "iea", h: 16.5, slug: "press-renewables-2030-outlook", a: "IEA Newsroom", l: "en", t: "IEA: renewable capacity to grow by 5,500 GW by 2030, led by solar", c: "The International Energy Agency projects global renewable capacity additions of 5,500 gigawatts by 2030, with solar photovoltaics accounting for 80 percent of the growth." },

  // ── Посты Telegram-каналов: короткие сообщения с просмотрами ──────
  { s: "tg-rian", h: 3.2, slug: "post-104812", a: "@rian_ru", v: 184000, t: "Банк России снизил ключевую ставку до 16% годовых", c: "Совет директоров Банка России принял решение снизить ключевую ставку на 100 базисных пунктов — до 16% годовых. Регулятор отмечает замедление инфляции и снижение инфляционных ожиданий. Следующее заседание — 20 декабря." },
  { s: "tg-tass", h: 6.5, slug: "post-88410", a: "@tass_agency", v: 96000, t: "Ракета «Союз-2.1а» с кораблём «Союз МС-28» стартовала с Байконура", c: "С площадки № 31 Байконура выполнен пуск ракеты-носителя «Союз-2.1а» с пилотируемым кораблём «Союз МС-28». Экипаж вышел на расчётную орбиту, сближение со станцией — через три часа по двухвитковой схеме." },
  { s: "tg-rbk", h: 25.5, slug: "post-55120", a: "@rbk_news", v: 72000, t: "Росстат зафиксировал недельную инфляцию 0,12%, годовая — 6,8%", c: "Потребительские цены за неделю выросли на 0,12%, годовая инфляция составила 6,8%. Продовольственные товары подорожали на 0,21%, услуги — на 0,04%." },
  { s: "tg-interfax", h: 10.5, slug: "post-99231", a: "@interfax_news", v: 61000, t: "ФРС сохранила ставку на уровне 4,25–4,50% годовых", c: "Федеральный комитет по операциям на открытом рынке сохранил целевой диапазон ставки по федеральным фондам на уровне 4,25–4,50%. Двое членов комитета проголосовали за снижение на 25 базисных пунктов." },
  { s: "tg-mash", h: 4.8, slug: "post-77120", a: "@mash", v: 412000, t: "В Приморье из-за паводка эвакуировали 118 человек", c: "В Приморском крае из-за подъёма воды на пяти реках введён режим повышенной готовности. Подтоплены 42 участка, эвакуированы 118 человек, развёрнуто девять пунктов временного размещения." },
  { s: "tg-baza", h: 33.5, slug: "post-66102", a: "@bazabazon", v: 288000, t: "Более 52 млн человек прошли диспансеризацию с начала года", c: "Диспансеризацию и профилактические осмотры прошли более 52 миллионов человек. Впервые выявлено свыше 1,9 млн случаев хронических неинфекционных заболеваний." },
  { s: "tg-bbcworld", h: 14.5, slug: "post-33021", a: "@BBCWorld", l: "en", v: 205000, t: "NASA sets launch window for Artemis II crewed flight around the Moon", c: "NASA announced the launch window for Artemis II, the first crewed flight of the Orion spacecraft around the Moon. The four astronauts will spend about ten days in deep space before splashdown in the Pacific Ocean." },
  { s: "tg-vedomosti", h: 35.5, slug: "post-44190", a: "@vedomosti", v: 54000, t: "Нацпроект по транспортной инфраструктуре получит 4,3 трлн рублей", c: "Финансирование национального проекта по развитию транспортной инфраструктуры до 2030 года составит 4,3 триллиона рублей, из них 62% — средства федерального бюджета." },
  { s: "tg-rian", h: 45.5, slug: "post-104900", a: "@rian_ru", v: 88000, t: "WMO: 2025 год вошёл в тройку самых тёплых в истории наблюдений", c: "Средняя температура по планете достигла примерно 1,4 градуса выше доиндустриального уровня. Теплосодержание океанов и потеря массы ледников установили новые рекорды." },
  { s: "tg-sputnik", h: 69.5, slug: "post-22041", a: "@sputniklive", v: 47000, t: "На климатическом саммите согласовали финансирование адаптации", c: "Участники саммита согласовали механизм финансирования адаптации развивающихся стран объёмом 300 миллиардов долларов в год к 2035 году." },

  // Дубль заявления ФРС из архива пресс-релизов
  { s: "fed", h: 10.5, slug: "monetary20251210a", a: "Board of Governors", l: "en", t: "Federal Reserve holds the federal funds rate at 4.25 to 4.50 percent", c: "The Federal Open Market Committee decided to maintain the target range for the federal funds rate at 4.25 to 4.50 percent. The Committee noted that inflation has made progress toward the 2 percent objective while labour market conditions remain solid." },
];