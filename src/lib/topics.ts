import { stem } from "./text";

export type TopicId =
  | "economy"
  | "tech"
  | "science"
  | "health"
  | "energy"
  | "world"
  | "society"
  | "sport";

export type Topic = {
  id: TopicId;
  label: string;
  short: string;
  hue: string;
  soft: string;
  glyph: string;
  keywords: string;
};

export const TOPICS: Topic[] = [
  {
    id: "economy",
    label: "Экономика и финансы",
    short: "Экономика",
    hue: "#F5A524",
    soft: "rgba(245,165,36,0.14)",
    glyph: "₽",
    keywords:
      "ставк инфляц инфляцион цб банк рубл валют курс бюджет ввп экономик финансов регулятор кредит ипотек облигац акци индекс бирж цен налог эмисс монетарн резерв фрс ецб ликвидн депозит тариф платежн " +
      "rate rates inflation bank banking federal reserve ecb central currency budget gdp market markets bond bonds yield liquidity repo monetary fiscal price prices tariff financial funds percent basis",
  },
  {
    id: "tech",
    label: "Технологии и ИИ",
    short: "Технологии",
    hue: "#22D3EE",
    soft: "rgba(34,211,238,0.14)",
    glyph: "⌘",
    keywords:
      "ии нейросет модел чип процессор полупроводник алгоритм разработчик софт приложен облак датацентр квантов компью gpu api релиз верс обновлен стартап робот автономн 학습 языков llm машин интеллект " +
      "model models reasoning inference chip processor semiconductor algorithm software developer cloud datacenter quantum computer gpu api release version startup robot autonomous training llm benchmark token context neural machine intelligence compute",
  },
  {
    id: "science",
    label: "Наука и космос",
    short: "Наука",
    hue: "#A855F7",
    soft: "rgba(168,85,247,0.14)",
    glyph: "✦",
    keywords:
      "космос ракет запуск спутник орбит мисс астроном телескоп галактик лун марс исследован учен эксперимент физик квант лаборатор научн открыт зонд станц мкс экипаж космонавт астронавт публикац журнал " +
      "space telescope galaxy galaxies moon mars mission orbit launch spacecraft satellite dark matter lensing quantum physics experiment laboratory crew astronaut cosmic observatory planet research journal discovery",
  },
  {
    id: "health",
    label: "Здоровье и медицина",
    short: "Здоровье",
    hue: "#10B981",
    soft: "rgba(16,185,129,0.14)",
    glyph: "✚",
    keywords:
      "здоров медицин вакцина пациент больниц врач заболеван лечен препарат клиническ эпидем вспышк воз профилактик диспансеризац минздрав терап диагностик иммун антибиотик онкологи " +
      "health vaccine vaccination malaria patient disease clinical trial antibiotic resistance infection infections outbreak treatment hospital who doses children symptomatic endemic care medicine medical surveillance bacterial therapy immunization",
  },
  {
    id: "energy",
    label: "Энергетика и климат",
    short: "Энергетика",
    hue: "#A3E635",
    soft: "rgba(163,230,53,0.14)",
    glyph: "⚡",
    keywords:
      "энерг электроэнерг аэс вэс солнечн ветр мощн выброс углерод климат потеплен парников эмисс нефт газ топлив сет генераци мега киловатт устойчив зелен аккумулятор " +
      "energy renewable renewables solar wind capacity grid climate warming emissions carbon temperature ocean heat gigawatt adaptation fuel power weather meteorological electricity battery storage transition glacier",
  },
  {
    id: "world",
    label: "Мир и политика",
    short: "Мир",
    hue: "#EF4444",
    soft: "rgba(239,68,68,0.14)",
    glyph: "◉",
    keywords:
      "оон совет резолюц саммит переговор дипломат стран международн соглашен конференц организац генсек гуманитарн мир послан делегац заявлен политик правительств закон законопроект заседа " +
      "summit united nations resolution negotiation diplomatic international agreement conference humanitarian delegation statement government law council treaty bilateral multilateral global security",
  },
  {
    id: "society",
    label: "Общество и регионы",
    short: "Общество",
    hue: "#EC4899",
    soft: "rgba(236,72,153,0.14)",
    glyph: "⌂",
    keywords:
      "регион город жител населен образован школ университет студент демограф рождаем транспорт дорог жиль социальн поддержк семь погод паводок мчс спасател чрезвычайн происшеств волонтер " +
      "region city population education school university student demographic transport road housing social family flood emergency rescue evacuation shelter residents infrastructure district community",
  },
  {
    id: "sport",
    label: "Спорт",
    short: "Спорт",
    hue: "#3B82F6",
    soft: "rgba(59,130,246,0.14)",
    glyph: "◎",
    keywords:
      "спорт олимпийск игра турнир чемпионат матч сборн команд атлет федерац рекорд медаль квалификац лиг сезон тренер соревнован кубок " +
      "olympic olympics games sports sport tournament championship match team athlete federation medal qualification league season coach competition cup quota winter ski",
  },
];

export const TOPIC_MAP: Record<TopicId, Topic> = Object.fromEntries(
  TOPICS.map((t) => [t.id, t]),
) as Record<TopicId, Topic>;

/** Профиль темы: стеммированные ключевые слова с весом. */
export const TOPIC_PROFILES: Record<TopicId, Map<string, number>> = Object.fromEntries(
  TOPICS.map((t) => {
    const profile = new Map<string, number>();
    for (const raw of t.keywords.split(/\s+/)) {
      if (!raw) continue;
      const key = stem(raw);
      profile.set(key, (profile.get(key) ?? 0) + 1);
    }
    return [t.id, profile];
  }),
) as Record<TopicId, Map<string, number>>;

export function scoreTopics(vec: Map<string, number>): { id: TopicId; score: number }[] {
  const scored = TOPICS.map((topic) => {
    const profile = TOPIC_PROFILES[topic.id];
    let score = 0;
    for (const [term, weight] of vec) {
      const hit = profile.get(term);
      if (hit) score += weight * hit;
      else {
        for (const key of profile.keys()) {
          if (key.length >= 5 && (term.startsWith(key) || key.startsWith(term))) {
            score += weight * 0.55;
            break;
          }
        }
      }
    }
    return { id: topic.id, score };
  });
  return scored.sort((a, b) => b.score - a.score);
}