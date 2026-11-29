import { TOPICS, type TopicId } from "@/lib/topics";

/**
 * Изоморфный парсер файла первоисточников.
 * Форматы: CSV (с заголовком или без), JSON (массив или {sources:[]}),
 * TXT/список (одна лента или один канал на строку).
 */

export type ImportSourceItem = {
  name: string;
  org: string;
  kind: "rss" | "telegram";
  feedUrl: string;
  siteUrl: string;
  beat: TopicId;
  lang: "ru" | "en";
};

export type ParsedImportRow = {
  line: number;
  raw: string;
  status: "ok" | "error";
  error?: string;
  item?: ImportSourceItem;
};

const TOPIC_IDS = new Set<string>(TOPICS.map((t) => t.id));

const BEAT_ALIASES: Record<string, TopicId> = {
  economy: "economy",
  "экономика": "economy",
  tech: "tech",
  technology: "tech",
  "технологии": "tech",
  science: "science",
  "наука": "science",
  health: "health",
  "здоровье": "health",
  energy: "energy",
  "энергетика": "energy",
  world: "world",
  "мир": "world",
  society: "society",
  "общество": "society",
  sport: "sport",
  "спорт": "sport",
};

export function slugify(name: string): string {
  const base = name
    .toLowerCase()
    .replace(/ё/g, "е")
    .replace(/[^a-zа-я0-9]+/gi, "-")
    .replace(/^-+|-+$/g, "");
  return base || "source";
}

function shortHash(text: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(36);
}

export function sourceKey(name: string, feedUrl: string): string {
  return `${slugify(name)}-${shortHash(feedUrl.toLowerCase())}`;
}

function detectKind(kindRaw: string, feedUrl: string): "rss" | "telegram" {
  const k = kindRaw.toLowerCase();
  if (k.includes("tg") || k.includes("telegram") || k.includes("телеграм")) return "telegram";
  const url = feedUrl.toLowerCase();
  if (url.startsWith("@") || url.includes("t.me/")) return "telegram";
  return "rss";
}

function normalizeHandle(url: string): string {
  const clean = url
    .trim()
    .replace(/^https?:\/\/(www\.)?t\.me\//i, "")
    .replace(/^@/, "")
    .split(/[/?#]/)[0]
    .trim();
  return clean;
}

function detectLang(raw: string): "ru" | "en" {
  const l = raw.toLowerCase();
  if (l.startsWith("en") || l.startsWith("англ")) return "en";
  return "ru";
}

function detectBeat(raw: string): TopicId {
  const key = raw.toLowerCase().trim();
  return BEAT_ALIASES[key] ?? (TOPIC_IDS.has(key) ? (key as TopicId) : "world");
}

/** Обратное «лечение» кракозябры: UTF-8-байты, прочитанные Excel как
 *  windows-1251 («РџРѕР» вместо «По…»). Если строка — валидный UTF-8
 *  после обратной cp1251-таблицы и содержит кириллицу — это был мусор,
 *  возвращаем оригинал; иначе исходный текст не трогаем. */
const CP1251_BYTE_BY_CHAR = new Map<string, number>();
try {
  const decoder = new TextDecoder("windows-1251");
  for (let b = 0; b < 256; b++) {
    CP1251_BYTE_BY_CHAR.set(decoder.decode(new Uint8Array([b])), b);
  }
} catch {
  // Браузер без windows-1251 — просто не чиним (см. ниже, все пути безопасны).
}

export function unmojibake(text: string): string {
  if (!/[Ѐ-ӿ]/.test(text) || CP1251_BYTE_BY_CHAR.size === 0) return text;
  const bytes: number[] = [];
  for (const ch of text) {
    const b = CP1251_BYTE_BY_CHAR.get(ch);
    if (b === undefined) return text;
    bytes.push(b);
  }
  try {
    const decoded = new TextDecoder("utf-8", { fatal: true }).decode(new Uint8Array(bytes));
    // Валидный UTF-8 из «cp1251-байтов» + кириллица = уверен признак мусора.
    return /[Ѐ-ӿ]/.test(decoded) ? decoded : text;
  } catch {
    return text;
  }
}

function validateAndBuild(
  line: number,
  raw: string,
  fields: Record<string, string>,
): ParsedImportRow {
  const name = unmojibake((fields.name ?? "").trim());
  const feedUrl = unmojibake((fields.feedUrl ?? "").trim());
  const kind = detectKind(fields.kind ?? "", feedUrl);
  const siteUrl = unmojibake((fields.siteUrl ?? "").trim()) || feedUrl;
  const org = unmojibake((fields.org ?? "").trim()) || "Пресс-служба";
  const beat = detectBeat(fields.beat ?? "");
  const lang = detectLang(fields.lang ?? "");

  if (!name) {
    return { line, raw, status: "error", error: "не указано название" };
  }
  if (!feedUrl) {
    return { line, raw, status: "error", error: "не указан URL ленты или канала" };
  }
  if (kind === "telegram") {
    const handle = normalizeHandle(feedUrl);
    if (!/^[a-zA-Z0-9_]{4,32}$/.test(handle)) {
      return { line, raw, status: "error", error: "некорректный канал Telegram" };
    }
  } else if (!/^https?:\/\//i.test(feedUrl)) {
    return { line, raw, status: "error", error: "URL ленты должен начинаться с http(s)://" };
  }

  return {
    line,
    raw,
    status: "ok",
    item: {
      name: name.slice(0, 120),
      org: org.slice(0, 160),
      kind,
      feedUrl,
      siteUrl: siteUrl.slice(0, 500),
      beat,
      lang,
    },
  };
}

/** CSV/TSV-строка с учётом кавычек и экранирования. */
function splitDelimited(line: string): string[] {
  const out: string[] = [];
  let cur = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"') {
        if (line[i + 1] === '"') {
          cur += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        cur += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === "," || ch === "\t") {
      out.push(cur);
      cur = "";
    } else {
      cur += ch;
    }
  }
  out.push(cur);
  return out.map((s) => s.trim());
}

/** CSV без заголовка: name, [kind], feed_url, [site_url], [beat], [lang], [org] */
function positionalFields(values: string[]): Record<string, string> {
  const out: Record<string, string> = {};
  values.forEach((v, i) => {
    if (i > 6 || !v) return;
    if (/^https?:\/\//i.test(v) || v.startsWith("@") || v.includes("t.me/")) {
      // первая URL-подобная колонка — лента
      if (!out.feedUrl) out.feedUrl = v;
      else if (!out.siteUrl) out.siteUrl = v;
      return;
    }
    if (i === 0) {
      if (!out.name) out.name = v;
      return;
    }
    const pool = [out.kind, out.beat, out.lang, out.org];
    const empty = pool.findIndex((x) => !x);
    if (empty === -1) return;
    if (empty === 0) out.kind = v;
    else if (empty === 1) out.beat = v;
    else if (empty === 2) out.lang = v;
    else out.org = v;
  });
  return out;
}

function isHeaderRow(values: string[]): boolean {
  const joined = values.join(" ").toLowerCase();
  return joined.includes("name") || joined.includes("назван") || joined.includes("feed");
}

function mapHeader(header: string[], values: string[]): Record<string, string> {
  const fields: Record<string, string> = {};
  header.forEach((h, i) => {
    const key = h.toLowerCase().replace(/[_\s-]+/g, "");
    const value = values[i] ?? "";
    if (key.includes("name") || key.includes("назван") || key.includes("title")) {
      fields.name = value;
    } else if (key.includes("kind") || key.includes("тип") || key.includes("формат")) {
      fields.kind = value;
    } else if (key.includes("site") || key.includes("сайт")) {
      fields.siteUrl = value;
    } else if (
      key.includes("feed") ||
      key.includes("лента") ||
      key.includes("канал") ||
      key === "url"
    ) {
      fields.feedUrl = value;
    } else if (key.includes("beat") || key.includes("профиль") || key.includes("тема")) {
      fields.beat = value;
    } else if (key.includes("lang") || key.includes("язык")) {
      fields.lang = value;
    } else if (key.includes("org") || key.includes("подраздел") || key.includes("орган")) {
      fields.org = value;
    }
  });
  return fields;
}

function parseDelimited(text: string): ParsedImportRow[] {
  const rows: ParsedImportRow[] = [];
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith("#"));
  let header: string[] | null = null;
  let lineNo = 0;
  for (const line of lines) {
    lineNo++;
    const values = splitDelimited(line);
    if (!header) {
      if (isHeaderRow(values)) {
        header = values;
        continue;
      }
      header = [];
    }
    const fields = header.length
      ? mapHeader(header, values)
      : positionalFields(values);
    const raw = line;
    if (!Object.values(fields).some((v) => v)) continue;
    rows.push(validateAndBuild(lineNo, raw, fields));
  }
  return rows;
}

function parseJsonList(text: string): ParsedImportRow[] {
  const data = JSON.parse(text) as unknown;
  const list = Array.isArray(data)
    ? data
    : (data as { sources?: unknown[] })?.sources;
  if (!Array.isArray(list)) {
    throw new Error("Ожидается массив источников или объект { sources: [...] }");
  }
  const rows: ParsedImportRow[] = [];
  list.forEach((entry, i) => {
    if (typeof entry === "string") {
      const line = i + 1;
      const handle = entry.trim();
      const isTg = handle.startsWith("@") || handle.includes("t.me/");
      let name = isTg ? `Telegram ${normalizeHandle(handle)}` : handle;
      if (!isTg) {
        try {
          name = new URL(handle).hostname.replace(/^www\./, "");
        } catch {
          /* имя остаётся строкой как есть */
        }
      }
      rows.push(
        validateAndBuild(line, entry, {
          name,
          feedUrl: handle,
          kind: isTg ? "telegram" : "rss",
        }),
      );
      return;
    }
    if (typeof entry !== "object" || entry === null) {
      rows.push({ line: i + 1, raw: JSON.stringify(entry), status: "error", error: "необъектный элемент" });
      return;
    }
    const obj = entry as Record<string, unknown>;
    const str = (v: unknown) => (typeof v === "string" ? v : typeof v === "number" ? String(v) : "");
    const fields: Record<string, string> = {
      name: str(obj.name) || str(obj["название"]) || str(obj.title),
      kind: str(obj.kind) || str(obj.type),
      feedUrl:
        str(obj.feedUrl) ||
        str(obj.feed_url) ||
        str(obj.url) ||
        str(obj.handle) ||
        str(obj["лента"]),
      siteUrl: str(obj.siteUrl) || str(obj.site_url) || str(obj.site),
      beat: str(obj.beat) || str(obj.topic),
      lang: str(obj.lang) || str(obj.language),
      org: str(obj.org) || str(obj.orgName),
    };
    rows.push(validateAndBuild(i + 1, JSON.stringify(entry), fields));
  });
  return rows;
}

function parseLineList(text: string): ParsedImportRow[] {
  const rows: ParsedImportRow[] = [];
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith("#"));
  lines.forEach((line, i) => {
    const handle = line.startsWith("@") || line.includes("t.me/");
    const name = handle
      ? `Telegram ${normalizeHandle(line)}`
      : (() => {
          try {
            return new URL(line).hostname.replace(/^www\./, "");
          } catch {
            return line.slice(0, 60);
          }
        })();
    rows.push(
      validateAndBuild(i + 1, line, {
        name,
        feedUrl: line,
        kind: handle ? "telegram" : "rss",
      }),
    );
  });
  return rows;
}

export function parseSourcesFile(fileName: string, text: string): ParsedImportRow[] {
  const trimmed = text.trim();
  if (!trimmed) return [];
  const ext = fileName.split(".").pop()?.toLowerCase() ?? "";
  if (ext === "json") {
    return parseJsonList(trimmed);
  }
  const meaningful = trimmed
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith("#"));
  const first = meaningful[0] ?? "";
  const looksLikeUrl = /^https?:\/\//i.test(first) || first.startsWith("@") || first.includes("t.me/");
  const hasDelimiters = first.includes(",") || first.includes("\t");
  if (ext === "csv" || ext === "tsv" || (hasDelimiters && !looksLikeUrl)) {
    return parseDelimited(trimmed);
  }
  if (looksLikeUrl) {
    return parseLineList(trimmed);
  }
  return hasDelimiters ? parseDelimited(trimmed) : parseLineList(trimmed);
}

// ﻿ — UTF-8 BOM: без него Excel (Windows) открывает файл как cp1251
// и кириллица превращается в «РџРѕ…». Парсер BOM отрезает (trim()).
export const CSV_TEMPLATE = `﻿name,kind,feed_url,site_url,beat,lang,org
ТАСС,rss,https://tass.ru/rss,https://tass.ru,world,ru,Информационное агентство
РИА Новости TG,telegram,@rian_ru,,,world,ru,
Мой источник,rss,https://example.org/rss/news,https://example.org,economy,ru,Пресс-служба
`;

export function importSummary(rows: ParsedImportRow[]): {
  total: number;
  valid: number;
  invalid: number;
  items: ImportSourceItem[];
} {
  const items = rows.filter((r) => r.status === "ok" && r.item).map((r) => r.item as ImportSourceItem);
  return {
    total: rows.length,
    valid: items.length,
    invalid: rows.length - items.length,
    items,
  };
}