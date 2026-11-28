import { importSources } from "@/lib/server/store";
import { TOPIC_MAP, type TopicId } from "@/lib/topics";
import { normalizeHandle } from "@/lib/server/feeds";
import type { ImportSourceItem } from "@/lib/sourceImport";

export const dynamic = "force-dynamic";

const MAX_ITEMS = 100;

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as {
      sources?: ImportSourceItem[];
    };
    const raw = Array.isArray(body.sources) ? body.sources : [];
    if (!raw.length) {
      return Response.json({ error: "Список источников пуст" }, { status: 400 });
    }
    if (raw.length > MAX_ITEMS) {
      return Response.json(
        { error: `Максимум ${MAX_ITEMS} источников за один импорт` },
        { status: 400 },
      );
    }

    const items: Parameters<typeof importSources>[0] = [];
    const errors: { index: number; error: string }[] = [];
    const seenKeys = new Set<string>();

    for (let i = 0; i < raw.length; i++) {
      const r = raw[i];
      const name = (r?.name ?? "").trim();
      const feedUrl = (r?.feedUrl ?? "").trim();
      if (!name || !feedUrl) {
        errors.push({ index: i, error: "нет названия или URL" });
        continue;
      }
      const kind = r?.kind === "telegram" ? "telegram" : "rss";
      let finalFeed = feedUrl;
      let handle = "";
      if (kind === "telegram") {
        handle = "@" + normalizeHandle(feedUrl);
        finalFeed = `https://t.me/${handle.replace(/^@/, "")}`;
      } else if (!/^https?:\/\//i.test(feedUrl)) {
        errors.push({ index: i, error: "URL ленты должен начинаться с http(s)://" });
        continue;
      }
      const beat: TopicId = TOPIC_MAP[r?.beat as TopicId] ? (r.beat as TopicId) : "world";
      const lang: "ru" | "en" = r?.lang === "en" ? "en" : "ru";

      const slug =
        name
          .toLowerCase()
          .replace(/ё/g, "е")
          .replace(/[^a-zа-я0-9]+/gi, "-")
          .replace(/^-+|-+$/g, "")
          .slice(0, 24) || "source";
      let key = `${slug}-${Date.now().toString(36)}-${i}`;
      // Уникальный ключ в рамках запроса
      while (seenKeys.has(key)) key = `${key}x`;
      seenKeys.add(key);

      items.push({
        name: name.slice(0, 120),
        org: (r?.org ?? "Пресс-служба").slice(0, 160),
        kind,
        feedUrl: finalFeed.slice(0, 500),
        handle,
        siteUrl: (r?.siteUrl ?? finalFeed).slice(0, 500),
        beat,
        lang,
        key,
      });
    }

    if (!items.length) {
      return Response.json({ error: "Не удалось разобрать ни один источник" }, { status: 400 });
    }

    const result = await importSources(items);
    return Response.json({ ...result, errors });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Ошибка импорта";
    return Response.json({ error: message }, { status: 500 });
  }
}