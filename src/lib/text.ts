/**
 * Изоморфное языковое ядро: нормализация, токенизация, стемминг,
 * SimHash, TF-IDF, косинусная близость, разбиение на предложения.
 * Работает и в Node (сбор ленты), и в браузере (живая перекластеризация).
 */

const RU_STOP = `и в во не что он на я с со как а то все она так его но да ты к у же вы за бы по только ее мне было вот от меня еще нет о из ему теперь когда даже ну вдруг ли если уже или ни быть был него до вас нибудь опять уж вам сказал ведь там потом себя ничего ей может они тут где есть надо ней для мы тебя их чем была сам чтоб без будто чего раз тоже себе под будет ж тогда кто этот того потому этого какой совсем ним здесь этом один почти мой тем чтобы нее кажется сейчас были куда зачем всех никогда можно при наконец два об другой хоть после над больше тот через эти нас про всего них какая много разве три эту моя впрочем хорошо свою этой перед иногда лучше чуть том нельзя такой им более всегда конечно всю между это а также the of and to in a for on with at by from is are was were be been it its this that as an we you they he she his her their our will would can could about into over under after before more most other some such no nor not only own same than too very s t just don now`.split(
  /\s+/,
);

const STOP = new Set(RU_STOP);

const RU_ENDINGS = [
  "иями", "ями", "ами", "иях", "ях", "ах", "ого", "его", "ому", "ему", "ыми", "ими",
  "ией", "ей", "ой", "ай", "яй", "ие", "ые", "ая", "яя", "ое", "ее", "ий", "ый",
  "ов", "ев", "ам", "ям", "ом", "ем", "ых", "их", "ую", "юю", "ить", "еть", "ать",
  "уть", "ять", "ыть", "ла", "ло", "ли", "ет", "ут", "ют", "ит", "ат", "ят", "ся",
  "сь", "ть", "ы", "и", "а", "я", "о", "е", "у", "ю", "й", "ь",
].sort((a, b) => b.length - a.length);

const VOWELS = "аеиоуыэюя";

/** Лёгкий стеммер: русский (отсечение окончаний) + английские словоформы. */
export function stem(word: string): string {
  let w = word.replace(/ё/g, "е");
  if (w.length <= 3) return w;
  if (/^[a-z]+$/.test(w)) {
    if (w.length > 5 && w.endsWith("ing")) w = w.slice(0, -3);
    else if (w.length > 5 && w.endsWith("ies")) w = w.slice(0, -3) + "y";
    else if (w.length > 4 && w.endsWith("ed")) w = w.slice(0, -2);
    else if (w.length > 4 && w.endsWith("es")) w = w.slice(0, -2);
    else if (w.length > 3 && w.endsWith("s") && !w.endsWith("ss")) w = w.slice(0, -1);
    return w;
  }
  for (const end of RU_ENDINGS) {
    if (w.length - end.length >= 4 && w.endsWith(end)) {
      const base = w.slice(0, w.length - end.length);
      // не режем основу без гласных
      if ([...base].some((c) => VOWELS.includes(c))) return base;
    }
  }
  return w;
}

export function stripHtml(input: string): string {
  return input
    .replace(/\p{Extended_Pictographic}/gu, "")
    .replace(/\p{Emoji_Presentation}/gu, "")
    .replace(/\uFE0F/g, "")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&laquo;/g, "«")
    .replace(/&raquo;/g, "»")
    .replace(/&mdash;/g, "—")
    .replace(/&ndash;/g, "–")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&#(\d+);/g, (_m, d) => String.fromCharCode(Number(d)))
    .replace(/\s+/g, " ")
    .trim();
}

export function tokenize(text: string): string[] {
  const clean = text.toLowerCase().replace(/ё/g, "е");
  const raw = clean.match(/[a-zа-я0-9]+/gi) ?? [];
  const out: string[] = [];
  for (const token of raw) {
    if (token.length < 3) continue;
    if (STOP.has(token)) continue;
    if (/^\d+$/.test(token) && token.length < 4) continue;
    out.push(stem(token));
  }
  return out;
}

/** Токены заголовка весят больше — они плотнее по смыслу. */
export function docTokens(title: string, content: string): string[] {
  const t = tokenize(title);
  return [...t, ...t, ...tokenize(content)];
}

export function termFreq(tokens: string[]): Map<string, number> {
  const tf = new Map<string, number>();
  for (const t of tokens) tf.set(t, (tf.get(t) ?? 0) + 1);
  return tf;
}

export type Vector = Map<string, number>;

export function idf(docs: string[][]): Map<string, number> {
  const df = new Map<string, number>();
  for (const doc of docs) {
    for (const term of new Set(doc)) df.set(term, (df.get(term) ?? 0) + 1);
  }
  const n = Math.max(1, docs.length);
  const out = new Map<string, number>();
  for (const [term, count] of df) out.set(term, Math.log((n + 1) / (count + 0.5)) + 1);
  return out;
}

export function tfidfVector(tokens: string[], idfMap: Map<string, number>): Vector {
  const tf = termFreq(tokens);
  const vec: Vector = new Map();
  let norm = 0;
  for (const [term, count] of tf) {
    const w = (1 + Math.log(count)) * (idfMap.get(term) ?? 1);
    vec.set(term, w);
    norm += w * w;
  }
  norm = Math.sqrt(norm) || 1;
  for (const [term, w] of vec) vec.set(term, w / norm);
  return vec;
}

export function cosine(a: Vector, b: Vector): number {
  const [small, large] = a.size < b.size ? [a, b] : [b, a];
  let sum = 0;
  for (const [term, w] of small) {
    const other = large.get(term);
    if (other) sum += w * other;
  }
  return sum;
}

export function jaccard(a: Set<string>, b: Set<string>): number {
  if (!a.size || !b.size) return 0;
  let inter = 0;
  const [small, large] = a.size < b.size ? [a, b] : [b, a];
  for (const item of small) if (large.has(item)) inter++;
  return inter / (a.size + b.size - inter);
}

function fnv(str: string, seed: number): number {
  let h = seed >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

const POPCOUNT = Array.from({ length: 256 }, (_, i) => {
  let n = i;
  let c = 0;
  while (n) {
    c += n & 1;
    n >>= 1;
  }
  return c;
});

function popcount32(x: number): number {
  return (
    POPCOUNT[x & 0xff] +
    POPCOUNT[(x >>> 8) & 0xff] +
    POPCOUNT[(x >>> 16) & 0xff] +
    POPCOUNT[(x >>> 24) & 0xff]
  );
}

/** 64-битный SimHash по биграммам токенов, кодируется 16 hex-символами. */
export function simhash64(tokens: string[]): string {
  const bits = new Array<number>(64).fill(0);
  const grams: string[] = [];
  for (let i = 0; i < tokens.length; i++) {
    grams.push(tokens[i]);
    if (i + 1 < tokens.length) grams.push(tokens[i] + "_" + tokens[i + 1]);
  }
  for (const gram of grams) {
    const h1 = fnv(gram, 0x811c9dc5);
    const h2 = fnv(gram, 0x1b873593);
    for (let i = 0; i < 32; i++) bits[i] += (h1 >>> i) & 1 ? 1 : -1;
    for (let i = 0; i < 32; i++) bits[32 + i] += (h2 >>> i) & 1 ? 1 : -1;
  }
  let hi = 0;
  let lo = 0;
  for (let i = 0; i < 32; i++) if (bits[i] > 0) hi = (hi | (1 << i)) >>> 0;
  for (let i = 0; i < 32; i++) if (bits[32 + i] > 0) lo = (lo | (1 << i)) >>> 0;
  return hi.toString(16).padStart(8, "0") + lo.toString(16).padStart(8, "0");
}

export function hamming64(a: string, b: string): number {
  if (a.length !== 16 || b.length !== 16) return 64;
  const aHi = parseInt(a.slice(0, 8), 16);
  const aLo = parseInt(a.slice(8), 16);
  const bHi = parseInt(b.slice(0, 8), 16);
  const bLo = parseInt(b.slice(8), 16);
  return popcount32((aHi ^ bHi) >>> 0) + popcount32((aLo ^ bLo) >>> 0);
}

const ABBREV = /(?:т\.д|т\.п|др|напр|руб|млрд|млн|тыс|г|им|обл|ул|№)\.$/i;

/** Разбиение на предложения с защитой от сокращений и инициалов. */
export function splitSentences(text: string): string[] {
  const clean = stripHtml(text).replace(/\s+/g, " ").trim();
  if (!clean) return [];
  const parts = clean.split(/(?<=[.!?…])\s+(?=["«(]?[A-ZА-Я0-9])/u);
  const out: string[] = [];
  for (const part of parts) {
    const s = part.trim();
    if (!s) continue;
    if (out.length && ABBREV.test(out[out.length - 1])) {
      out[out.length - 1] += " " + s;
      continue;
    }
    out.push(s);
  }
  return out.filter((s) => s.length > 25);
}

export function normalizeTitle(title: string): string {
  return stripHtml(title)
    .toLowerCase()
    .replace(/ё/g, "е")
    .replace(/[^a-zа-я0-9]+/gi, " ")
    .trim();
}

export function canonicalizeUrl(url: string): string {
  try {
    const u = new URL(url);
    const host = u.hostname.replace(/^www\./, "").toLowerCase();
    const path = u.pathname.replace(/\/+$/, "").toLowerCase();
    return `${host}${path}`;
  } catch {
    return url.trim().toLowerCase();
  }
}

/** Ключевые слова для отображения: наиболее весомые оригинальные словоформы. */
export function surfaceTerms(text: string, vec: Vector, limit: number): string[] {
  const words = (stripHtml(text).match(/[A-Za-zА-Яа-яЁё][A-Za-zА-Яа-яЁё-]{2,}/g) ?? []).filter(
    (w) => !STOP.has(w.toLowerCase()),
  );
  const best = new Map<string, { word: string; score: number }>();
  for (const word of words) {
    const key = stem(word.toLowerCase());
    const score = vec.get(key) ?? 0;
    if (score <= 0) continue;
    const prev = best.get(key);
    const isCapitalized = /^[A-ZА-ЯЁ]/.test(word) || /^[A-Z]{2,}$/.test(word);
    const weight = score * (isCapitalized ? 1.35 : 1) * (word.length > 5 ? 1.1 : 1);
    if (!prev || prev.score < weight) best.set(key, { word, score: weight });
  }
  return [...best.values()]
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((x) => x.word);
}