import {
  canonicalizeUrl,
  cosine,
  docTokens,
  hamming64,
  idf,
  jaccard,
  normalizeTitle,
  splitSentences,
  surfaceTerms,
  tfidfVector,
  type Vector,
} from "./text";
import { scoreTopics, TOPIC_MAP, TOPICS, type Topic, type TopicId } from "./topics";
import { escapeHtmlAttr, truncateTelegramHtml } from "@/lib/server/telegramHtml";

export type ArticleInput = {
  id: number;
  sourceId: number;
  sourceKey: string;
  sourceName: string;
  sourceOrg: string;
  sourceSite: string;
  beat: string;
  lang: string;
  sourceKind: string;
  views: number | null;
  title: string;
  content: string;
  url: string;
  author: string;
  publishedAt: string;
  simhash: string;
};

export type SortMode = "importance" | "fresh" | "coverage" | "az";

export type EngineParams = {
  windowHours: number;
  lang: "all" | "ru" | "en";
  query: string;
  dedupHamming: number;
  clusterThreshold: number;
  summarySentences: number;
  minSources: number;
  onlyTopics: TopicId[];
  sort: SortMode;
  collapseDuplicates: boolean;
};

export const DEFAULT_PARAMS: EngineParams = {
  windowHours: 96,
  lang: "all",
  query: "",
  dedupHamming: 10,
  clusterThreshold: 0.26,
  summarySentences: 3,
  minSources: 1,
  onlyTopics: [],
  sort: "importance",
  collapseDuplicates: true,
};

export type DuplicateRef = {
  id: number;
  title: string;
  url: string;
  sourceName: string;
  sourceKey: string;
  publishedAt: string;
  hamming: number;
  similarity: number;
  lagMinutes: number;
  keptUrl: string;
  reason: "url" | "title" | "simhash";
};

export type ClusterMember = {
  article: ArticleInput;
  similarity: number;
  duplicates: DuplicateRef[];
};

export type SummarySentence = {
  text: string;
  sourceName: string;
  sourceKey: string;
  url: string;
};

export type Cluster = {
  id: string;
  topic: TopicId;
  topicConfidence: number;
  headline: string;
  headlineUrl: string;
  headlineSource: string;
  summary: SummarySentence[];
  terms: string[];
  members: ClusterMember[];
  sourceCount: number;
  articleCount: number;
  duplicateCount: number;
  firstAt: string;
  lastAt: string;
  importance: number;
  langs: string[];
  views: number;
  hasTelegram: boolean;
};

export type StageStat = {
  id: string;
  label: string;
  hint: string;
  value: number;
  unit: string;
};

export type DigestResult = {
  clusters: Cluster[];
  sections: { topic: Topic; clusters: Cluster[] }[];
  stages: StageStat[];
  topicBars: { id: TopicId; label: string; hue: string; clusters: number; articles: number }[];
  sourceBars: { key: string; name: string; articles: number; duplicates: number; hue: string }[];
  duplicates: DuplicateRef[];
  totals: {
    scanned: number;
    inWindow: number;
    unique: number;
    duplicates: number;
    clusters: number;
    topics: number;
    sources: number;
    savedPercent: number;
    freshestAt: string | null;
    oldestAt: string | null;
  };
  computedAt: string;
  computeMs: number;
};

type Prepared = {
  article: ArticleInput;
  tokens: string[];
  tokenSet: Set<string>;
  vec: Vector;
  /** Самые весомые термы документа — опорные слова для склейки сюжета. */
  keyTerms: Set<string>;
  ts: number;
  duplicates: DuplicateRef[];
};

const KEY_TERM_COUNT = 6;

function topTerms(vec: Vector, limit: number): Set<string> {
  return new Set(
    [...vec.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, limit)
      .map(([term]) => term),
  );
}

function topicHue(id: TopicId) {
  return TOPIC_MAP[id].hue;
}

/** Полный цикл: окно → точные дубли → нечёткие дубли → TF-IDF → кластеры → темы → рефераты. */
export function buildDigest(articles: ArticleInput[], params: EngineParams): DigestResult {
  const started =
    typeof performance !== "undefined" ? performance.now() : Date.now();
  const now = Date.now();
  const windowMs = params.windowHours * 3600_000;
  const q = params.query.trim().toLowerCase();

  // 1. Окно времени, язык, поисковый запрос
  const inWindow = articles
    .filter((a) => {
      const ts = Date.parse(a.publishedAt);
      if (!Number.isFinite(ts)) return false;
      if (now - ts > windowMs) return false;
      if (params.lang !== "all" && a.lang !== params.lang) return false;
      if (q) {
        const hay = (a.title + " " + a.content + " " + a.sourceName).toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    })
    .sort((a, b) => Date.parse(a.publishedAt) - Date.parse(b.publishedAt));

  // 2. Точные дубликаты: канонический URL и нормализованный заголовок
  const seenUrl = new Map<string, ArticleInput>();
  const seenTitle = new Map<string, ArticleInput>();
  const exactSurvivors: ArticleInput[] = [];
  const duplicates: DuplicateRef[] = [];
  const dupesByKeeper = new Map<number, DuplicateRef[]>();

  const registerDupe = (keeper: ArticleInput, drop: ArticleInput, reason: DuplicateRef["reason"], hamming: number, similarity: number) => {
    const ref: DuplicateRef = {
      id: drop.id,
      title: drop.title,
      url: drop.url,
      sourceName: drop.sourceName,
      sourceKey: drop.sourceKey,
      publishedAt: drop.publishedAt,
      hamming,
      similarity,
      lagMinutes: Math.max(
        0,
        Math.round((Date.parse(drop.publishedAt) - Date.parse(keeper.publishedAt)) / 60000),
      ),
      keptUrl: keeper.url,
      reason,
    };
    duplicates.push(ref);
    const list = dupesByKeeper.get(keeper.id) ?? [];
    list.push(ref);
    dupesByKeeper.set(keeper.id, list);
  };

  for (const article of inWindow) {
    const curl = canonicalizeUrl(article.url);
    const ntitle = normalizeTitle(article.title);
    const urlHit = seenUrl.get(curl);
    if (urlHit) {
      registerDupe(urlHit, article, "url", 0, 1);
      continue;
    }
    const titleHit = seenTitle.get(ntitle);
    if (titleHit && ntitle.length > 12) {
      registerDupe(titleHit, article, "title", 0, 1);
      continue;
    }
    seenUrl.set(curl, article);
    if (ntitle.length > 12) seenTitle.set(ntitle, article);
    exactSurvivors.push(article);
  }

  // 3. TF-IDF по выжившим + нечёткая дедупликация по SimHash
  const tokenized = exactSurvivors.map((a) => docTokens(a.title, a.content));
  const idfMap = idf(tokenized);

  const prepared: Prepared[] = [];
  for (let i = 0; i < exactSurvivors.length; i++) {
    const article = exactSurvivors[i];
    const tokens = tokenized[i];
    const vec = tfidfVector(tokens, idfMap);
    const tokenSet = new Set(tokens);

    let merged = false;
    for (let j = prepared.length - 1; j >= 0 && j >= prepared.length - 60; j--) {
      const candidate = prepared[j];
      const dist = hamming64(article.simhash, candidate.article.simhash);
      const sim = cosine(vec, candidate.vec);
      const byHash = dist <= params.dedupHamming && sim >= 0.55;
      // Перепечатка с переписанным заголовком: отпечаток «плывёт», но текст тот же
      const byText = sim >= 0.72;
      if (!byHash && !byText) continue;
      registerDupe(candidate.article, article, "simhash", dist, sim);
      merged = true;
      break;
    }
    if (merged) continue;
    prepared.push({
      article,
      tokens,
      tokenSet,
      vec,
      keyTerms: topTerms(vec, KEY_TERM_COUNT),
      ts: Date.parse(article.publishedAt),
      duplicates: [],
    });
  }

  for (const item of prepared) {
    item.duplicates = dupesByKeeper.get(item.article.id) ?? [];
  }

  // 4. Кластеризация сюжетов (leader clustering по убыванию свежести)
  const byFresh = [...prepared].sort((a, b) => b.ts - a.ts);
  type Draft = {
    centroid: Vector;
    members: Prepared[];
    sims: number[];
    keyTerms: Set<string>;
  };
  const drafts: Draft[] = [];

  for (const item of byFresh) {
    let bestIndex = -1;
    let bestSim = 0;
    for (let i = 0; i < drafts.length; i++) {
      const sim = cosine(item.vec, drafts[i].centroid);
      if (sim < 0.08) continue;
      const lexical = jaccard(item.tokenSet, new Set(drafts[i].members[0].tokens));
      // Совпадение опорных термов: один и тот же сюжет почти всегда
      // называет те же редкие сущности, даже разными словами.
      let shared = 0;
      for (const term of item.keyTerms) if (drafts[i].keyTerms.has(term)) shared++;
      const keyBonus = 0.17 * Math.min(1, Math.max(0, shared - 1) / (KEY_TERM_COUNT - 2));
      const score = sim * 0.9 + lexical * 0.1 + keyBonus;
      if (score > bestSim) {
        bestSim = score;
        bestIndex = i;
      }
    }
    if (bestIndex >= 0 && bestSim >= params.clusterThreshold) {
      const draft = drafts[bestIndex];
      draft.members.push(item);
      draft.sims.push(bestSim);
      for (const term of item.keyTerms) draft.keyTerms.add(term);
      // пересчёт центроида
      const merged = new Map<string, number>();
      for (const member of draft.members) {
        for (const [term, w] of member.vec) merged.set(term, (merged.get(term) ?? 0) + w);
      }
      let norm = 0;
      for (const w of merged.values()) norm += w * w;
      norm = Math.sqrt(norm) || 1;
      const centroid: Vector = new Map();
      for (const [term, w] of merged) centroid.set(term, w / norm);
      draft.centroid = centroid;
    } else {
      drafts.push({
        centroid: new Map(item.vec),
        members: [item],
        sims: [1],
        keyTerms: new Set(item.keyTerms),
      });
    }
  }

  // 5. Тема, ключевые слова, реферат
  const clusters: Cluster[] = drafts.map((draft, index) => {
    const members = draft.members.sort((a, b) => a.ts - b.ts);
    const centroid = draft.centroid;
    const ranked = scoreTopics(centroid);
    const beatVotes = new Map<string, number>();
    for (const member of members) {
      const beat = member.article.beat as TopicId;
      if (TOPIC_MAP[beat]) beatVotes.set(beat, (beatVotes.get(beat) ?? 0) + 0.09);
    }
    const adjusted = ranked
      .map((r) => ({ ...r, score: r.score + (beatVotes.get(r.id) ?? 0) }))
      .sort((a, b) => b.score - a.score);
    const top = adjusted[0];
    const totalScore = adjusted.reduce((sum, r) => sum + r.score, 0) || 1;
    const topic = (top && top.score > 0.02 ? top.id : "world") as TopicId;
    const confidence = Math.min(0.99, Math.max(0.28, top ? top.score / totalScore : 0.3));

    const primary = members[members.length - 1];
    // Заголовок сюжета берём у самого раннего сообщения — это и есть первоисточник
    const headlineArticle = members[0];

    const combinedText = members.map((m) => `${m.article.title}. ${m.article.content}`).join(" ");
    let terms = surfaceTerms(combinedText, centroid, 7);
    if (terms.length < 3) {
      terms = [...terms, ...surfaceTerms(headlineArticle.article.title, centroid, 5)].filter(
        (term, i, arr) => arr.indexOf(term) === i,
      );
    }

    // Реферирование: экстрактивный отбор предложений
    const candidates: { text: string; score: number; member: Prepared; pos: number }[] = [];
    members.forEach((member, mIdx) => {
      const sentences = splitSentences(member.article.content);
      const titleTokens = new Set(docTokens(member.article.title, ""));
      sentences.forEach((sentence, sIdx) => {
        const sTokens = docTokens(sentence, "");
        if (sTokens.length < 4) return;
        const sVec = tfidfVector(sTokens, idfMap);
        let score = cosine(sVec, centroid) * 2.2;
        const sSet = new Set(sTokens);
        score += jaccard(sSet, titleTokens) * 0.55;
        score += sIdx === 0 ? 0.28 : sIdx === 1 ? 0.12 : 0;
        score += mIdx === members.length - 1 ? 0.1 : 0;
        const digits = (sentence.match(/\d/g) ?? []).length;
        score += Math.min(0.22, digits * 0.025);
        if (sentence.length > 240) score -= 0.12;
        candidates.push({ text: sentence, score, member, pos: sIdx });
      });
    });

    const chosen: typeof candidates = [];
    const chosenSets: Set<string>[] = [];
    for (const candidate of candidates.sort((a, b) => b.score - a.score)) {
      if (chosen.length >= params.summarySentences) break;
      const cSet = new Set(docTokens(candidate.text, ""));
      if (chosenSets.some((s) => jaccard(s, cSet) > 0.55)) continue;
      chosen.push(candidate);
      chosenSets.push(cSet);
    }
    chosen.sort((a, b) => (a.member.ts - b.member.ts) || a.pos - b.pos);

    const summary: SummarySentence[] = chosen.map((c) => ({
      text: c.text,
      sourceName: c.member.article.sourceName,
      sourceKey: c.member.article.sourceKey,
      url: c.member.article.url,
    }));

    // Ленты иногда отдают материал без тела — тогда реферат строится из заголовка
    if (!summary.length) {
      const donor =
        [...members].sort((a, b) => b.article.content.length - a.article.content.length)[0] ??
        primary;
      const raw = donor.article.content.trim() || donor.article.title;
      summary.push({
        text: raw.length > 300 ? `${raw.slice(0, 297).trimEnd()}…` : raw,
        sourceName: donor.article.sourceName,
        sourceKey: donor.article.sourceKey,
        url: donor.article.url,
      });
    }

    const uniqueSources = new Set(members.map((m) => m.article.sourceKey));
    const duplicateCount = members.reduce((sum, m) => sum + m.duplicates.length, 0);
    const lastTs = Math.max(...members.map((m) => m.ts));
    const firstTs = Math.min(...members.map((m) => m.ts));
    const ageHours = Math.max(0, (now - lastTs) / 3600_000);
    const recency = Math.exp(-ageHours / 30);
    const importance =
      uniqueSources.size * 1.6 + members.length * 0.7 + duplicateCount * 0.45 + recency * 3.2;

    return {
      id: `c${index}-${primary.article.id}`,
      topic,
      topicConfidence: confidence,
      headline: headlineArticle.article.title,
      headlineUrl: headlineArticle.article.url,
      headlineSource: headlineArticle.article.sourceName,
      summary,
      terms,
      members: members.map((m) => ({
        article: m.article,
        similarity: cosine(m.vec, centroid),
        duplicates: m.duplicates,
      })),
      sourceCount: uniqueSources.size,
      articleCount: members.length + duplicateCount,
      duplicateCount,
      firstAt: new Date(firstTs).toISOString(),
      lastAt: new Date(lastTs).toISOString(),
      importance,
      langs: [...new Set(members.map((m) => m.article.lang))],
      views: members.reduce((sum, m) => sum + (m.article.views ?? 0), 0),
      hasTelegram: members.some((m) => m.article.sourceKind === "telegram"),
    } satisfies Cluster;
  });

  // 6. Фильтры и сортировка выдачи
  let visible = clusters.filter((c) => c.sourceCount >= params.minSources);
  if (params.onlyTopics.length) visible = visible.filter((c) => params.onlyTopics.includes(c.topic));

  const sorters: Record<SortMode, (a: Cluster, b: Cluster) => number> = {
    importance: (a, b) => b.importance - a.importance,
    fresh: (a, b) => Date.parse(b.lastAt) - Date.parse(a.lastAt),
    coverage: (a, b) => b.sourceCount - a.sourceCount || b.articleCount - a.articleCount,
    az: (a, b) => a.headline.localeCompare(b.headline, "ru"),
  };
  visible = [...visible].sort(sorters[params.sort]);

  const order: TopicId[] = TOPICS.map((t) => t.id);
  const sections = order
    .map((id) => ({ topic: TOPIC_MAP[id], clusters: visible.filter((c) => c.topic === id) }))
    .filter((s) => s.clusters.length > 0);

  const topicBars = TOPICS.map((t) => {
    const list = visible.filter((c) => c.topic === t.id);
    return {
      id: t.id,
      label: t.short,
      hue: t.hue,
      clusters: list.length,
      articles: list.reduce((sum, c) => sum + c.articleCount, 0),
    };
  });

  const sourceAgg = new Map<string, { name: string; articles: number; duplicates: number; beat: string }>();
  for (const article of inWindow) {
    const entry = sourceAgg.get(article.sourceKey) ?? {
      name: article.sourceName,
      articles: 0,
      duplicates: 0,
      beat: article.beat,
    };
    entry.articles += 1;
    sourceAgg.set(article.sourceKey, entry);
  }
  for (const dupe of duplicates) {
    const entry = sourceAgg.get(dupe.sourceKey);
    if (entry) entry.duplicates += 1;
  }
  const sourceBars = [...sourceAgg.entries()]
    .map(([key, v]) => ({
      key,
      name: v.name,
      articles: v.articles,
      duplicates: v.duplicates,
      hue: topicHue((TOPIC_MAP[v.beat as TopicId] ? v.beat : "world") as TopicId),
    }))
    .sort((a, b) => b.articles - a.articles)
    .slice(0, 12);

  const uniqueCount = prepared.length;
  const totalDuplicates = duplicates.length;
  const finished = typeof performance !== "undefined" ? performance.now() : Date.now();

  const stages: StageStat[] = [
    {
      id: "collect",
      label: "Сбор из первоисточников",
      hint: "RSS/Atom-ленты официальных пресс-служб",
      value: inWindow.length,
      unit: "сообщений",
    },
    {
      id: "normalize",
      label: "Нормализация",
      hint: "HTML → текст, токенизация, стемминг, SimHash",
      value: inWindow.length,
      unit: "документов",
    },
    {
      id: "dedupe",
      label: "Дедупликация",
      hint: `URL + заголовок + SimHash (порог ≤ ${params.dedupHamming} бит)`,
      value: totalDuplicates,
      unit: "дублей снято",
    },
    {
      id: "cluster",
      label: "Кластеризация сюжетов",
      hint: `TF-IDF + косинус ≥ ${params.clusterThreshold.toFixed(2)}`,
      value: clusters.length,
      unit: "сюжетов",
    },
    {
      id: "digest",
      label: "Сводка по темам",
      hint: `Экстрактивный реферат, ${params.summarySentences} предл.`,
      value: sections.length,
      unit: "рубрик",
    },
  ];

  return {
    clusters: visible,
    sections,
    stages,
    topicBars,
    sourceBars,
    duplicates,
    totals: {
      scanned: articles.length,
      inWindow: inWindow.length,
      unique: uniqueCount,
      duplicates: totalDuplicates,
      clusters: visible.length,
      topics: sections.length,
      sources: new Set(inWindow.map((a) => a.sourceKey)).size,
      savedPercent: inWindow.length ? Math.round((totalDuplicates / inWindow.length) * 100) : 0,
      freshestAt: inWindow.length ? inWindow[inWindow.length - 1].publishedAt : null,
      oldestAt: inWindow.length ? inWindow[0].publishedAt : null,
    },
    computedAt: new Date().toISOString(),
    computeMs: Math.max(0.1, finished - started),
  };
}

export function digestToMarkdown(digest: DigestResult, params: EngineParams): string {
  const date = new Date(digest.computedAt);
  const lines: string[] = [];
  lines.push(`# Сводка новостей из первоисточников`);
  lines.push("");
  lines.push(
    `**Сформировано:** ${date.toLocaleString("ru-RU")}  \n**Окно:** последние ${params.windowHours} ч  \n**Сообщений обработано:** ${digest.totals.inWindow} · **уникальных:** ${digest.totals.unique} · **дублей снято:** ${digest.totals.duplicates} (${digest.totals.savedPercent}%)  \n**Сюжетов:** ${digest.totals.clusters} в ${digest.totals.topics} рубриках · **первоисточников:** ${digest.totals.sources}`,
  );
  lines.push("");
  for (const section of digest.sections) {
    lines.push(`## ${section.topic.label}`);
    lines.push("");
    for (const cluster of section.clusters) {
      lines.push(`### ${cluster.headline}`);
      lines.push("");
      for (const sentence of cluster.summary) lines.push(`- ${sentence.text} _(${sentence.sourceName})_`);
      lines.push("");
      lines.push(
        `Первоисточники: ${[...new Set(cluster.members.map((m) => `[${m.article.sourceName}](${m.article.url})`))].join(" · ")}`,
      );
      if (cluster.duplicateCount > 0) {
        lines.push(`Снято дублей: ${cluster.duplicateCount}`);
      }
      lines.push(`Ключевые слова: ${cluster.terms.join(", ")}`);
      lines.push("");
    }
  }
  return lines.join("\n");
}
function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

/** Сводка в формате Telegram (parse_mode=HTML), с лимитом длины. */
export function digestToTelegramHtml(digest: DigestResult, params: EngineParams): string {
  const date = new Date(digest.computedAt);
  const lines: string[] = [];
  lines.push(`<b>📰 Сводка из первоисточников</b>`);
  lines.push(
    `${date.toLocaleString("ru-RU")} · окно ${params.windowHours} ч · ${digest.totals.inWindow} сообщений → ${digest.totals.unique} уникальных → ${digest.totals.clusters} сюжетов (снято дублей: ${digest.totals.duplicates})`,
  );
  lines.push("");
  for (const section of digest.sections) {
    lines.push(`<b>${escapeHtml(section.topic.label)}</b>`);
    for (const cluster of section.clusters) {
      lines.push(`• <a href="${escapeHtmlAttr(cluster.headlineUrl)}">${escapeHtml(cluster.headline)}</a>`);
      for (const sentence of cluster.summary.slice(0, 2)) {
        lines.push(`  ${escapeHtml(sentence.text)} <i>(${escapeHtml(sentence.sourceName)})</i>`);
      }
      const sources = [...new Set(cluster.members.map((m) => m.article.sourceName))].join(", ");
      lines.push(`  Источники: ${escapeHtml(sources)}`);
    }
    lines.push("");
  }
  const out = lines.join("\n");
  // Усечение без разрыва HTML-тегов (слепой slice рвал <a> и ронял Telegram).
  return truncateTelegramHtml(out, 12000);
}
