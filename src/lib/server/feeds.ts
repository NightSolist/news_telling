import Parser from "rss-parser";
import * as cheerio from "cheerio";
import { docTokens, simhash64, stripHtml } from "@/lib/text";

export type ParsedItem = {
  guid: string;
  url: string;
  title: string;
  content: string;
  author: string;
  publishedAt: Date;
  views?: number;
};

const parser: Parser = new Parser({
  timeout: 9000,
  headers: {
    "User-Agent": "SvodkaWireDesk/1.0 (+news digest aggregator)",
    Accept: "application/rss+xml, application/atom+xml, application/xml;q=0.9, */*;q=0.8",
  },
});

const BROWSER_UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36";

/** Тянем ленту первоисточника напрямую и разбираем RSS/Atom. */
export async function fetchFeed(feedUrl: string): Promise<ParsedItem[]> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 9000);
  try {
    const response = await fetch(feedUrl, {
      signal: controller.signal,
      redirect: "follow",
      cache: "no-store",
      headers: {
        "User-Agent": "SvodkaWireDesk/1.0 (+news digest aggregator)",
        Accept: "application/rss+xml, application/atom+xml, application/xml;q=0.9, */*;q=0.8",
      },
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const xml = await response.text();
    // Некоторые ленты содержат невалидный XML — чиним перед парсингом
    const cleaned = xml
      .replace(/&(?!(?:amp|lt|gt|quot|apos|#\d+|#x[0-9a-fA-F]+);)/g, "&amp;")
      .replace(/<([a-zA-Z0-9_:-]+)(\s[^<>]*?)?\/>/g, (m, tag, attrs) => {
        const a = (attrs ?? "").trim();
        return a ? `<${tag} ${a}></${tag}>` : `<${tag}></${tag}>`;
      });
    let feed;
    try {
      feed = await parser.parseString(cleaned);
    } catch {
      // Последний шанс: вырезать всё до первого <rss/<feed и после последнего </rss>/</feed>
      const start = cleaned.search(/<(rss|feed)[\s>]/i);
      const end = Math.max(cleaned.lastIndexOf("</rss>"), cleaned.lastIndexOf("</feed>"));
      if (start < 0 || end < 0) throw new Error("Не удалось разобрать ленту");
      feed = await parser.parseString(cleaned.slice(start, end + 8));
    }
    const items: ParsedItem[] = [];
    for (const item of feed.items.slice(0, 30)) {
      const url = (item.link ?? item.guid ?? "").toString().trim();
      const title = stripHtml(item.title ?? "").slice(0, 400);
      if (!url || !title) continue;
      const rawContent =
        (item["content:encoded"] as string | undefined) ??
        item.content ??
        item.contentSnippet ??
        item.summary ??
        "";
      const content = stripHtml(rawContent).slice(0, 1600);
      const dateStr = item.isoDate ?? item.pubDate ?? "";
      const parsed = dateStr ? new Date(dateStr) : new Date();
      items.push({
        guid: (item.guid ?? url).toString().slice(0, 500),
        url: url.slice(0, 900),
        title,
        content,
        author: stripHtml((item.creator ?? item.author ?? "") as string).slice(0, 160),
        publishedAt: Number.isNaN(parsed.getTime()) ? new Date() : parsed,
      });
    }
    return items;
  } finally {
    clearTimeout(timer);
  }
}

export function normalizeHandle(input: string): string {
  const clean = input
    .trim()
    .replace(/^https?:\/\/(www\.)?t\.me\//i, "")
    .replace(/^@/, "")
    .split(/[/?#]/)[0]
    .trim();
  return clean;
}

function parseViews(raw: string): number | undefined {
  const clean = raw.replace(/\s+/g, "").replace(",", ".");
  const match = clean.match(/^([\d.]+)([KMМ])?$/i);
  if (!match) return undefined;
  const value = Number(match[1]);
  if (!Number.isFinite(value)) return undefined;
  const suffix = (match[2] ?? "").toUpperCase();
  if (suffix === "K" || suffix === "К") return Math.round(value * 1000);
  if (suffix === "M" || suffix === "М") return Math.round(value * 1_000_000);
  return Math.round(value);
}

/**
 * Публичный Telegram-канал читается без авторизации через страницу t.me/s/<канал>:
 * последние посты, время, просмотры и ссылки на сообщения.
 */
export async function fetchTelegramChannel(handle: string): Promise<ParsedItem[]> {
  const channel = normalizeHandle(handle);
  if (!channel) throw new Error("Не указан канал Telegram");
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);
  try {
    const response = await fetch(`https://t.me/s/${channel}`, {
      signal: controller.signal,
      redirect: "follow",
      cache: "no-store",
      headers: {
        "User-Agent": BROWSER_UA,
        Accept: "text/html,application/xhtml+xml;q=0.9,*/*;q=0.8",
        "Accept-Language": "ru-RU,ru;q=0.9,en;q=0.7",
      },
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const html = await response.text();
    const $ = cheerio.load(html);
    const items: ParsedItem[] = [];

    $(".tgme_widget_message").each((_, el) => {
      const $el = $(el);
      const textHtml = $el.find(".tgme_widget_message_text").html() ?? "";
      const text = stripHtml(textHtml.replace(/<br\s*\/?>/gi, "\n")).trim();
      if (!text) return;
      const time = $el.find("time[datetime]").attr("datetime") ?? "";
      const parsed = time ? new Date(time) : new Date();
      const link = $el.find(".tgme_widget_message_date").attr("href") ?? `https://t.me/${channel}`;
      const viewsRaw = $el.find(".tgme_widget_message_views").text().trim();
      const lines = text.split(/\n+/).map((l) => l.trim()).filter(Boolean);
      const title = (lines[0] ?? text).slice(0, 160);
      const content = text.slice(0, 1600);
      items.push({
        guid: link,
        url: link.slice(0, 900),
        title,
        content,
        author: `@${channel}`,
        publishedAt: Number.isNaN(parsed.getTime()) ? new Date() : parsed,
        views: viewsRaw ? parseViews(viewsRaw) : undefined,
      });
    });

    if (!items.length) {
      throw new Error("Канал недоступен для публичного чтения (приватный или без постов)");
    }
    return items.slice(0, 25);
  } finally {
    clearTimeout(timer);
  }
}

export function fingerprint(title: string, content: string): string {
  return simhash64(docTokens(title, content));
}