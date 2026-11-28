import { createSource, listSources } from "@/lib/server/store";
import { TOPIC_MAP, type TopicId } from "@/lib/topics";

export const dynamic = "force-dynamic";

export async function GET() {
  const rows = await listSources();
  return Response.json({ sources: rows });
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as Record<string, string>;
    const name = (body.name ?? "").trim();
    const feedUrl = (body.feedUrl ?? "").trim();
    const siteUrl = (body.siteUrl ?? "").trim();
    const kind = body.kind === "telegram" ? "telegram" : "rss";
    if (!name || !feedUrl) {
      return Response.json(
        { error: kind === "telegram" ? "Название и канал обязательны" : "Название и URL ленты обязательны" },
        { status: 400 },
      );
    }
    if (kind === "rss" && !/^https?:\/\//i.test(feedUrl)) {
      return Response.json({ error: "URL ленты должен начинаться с http(s)://" }, { status: 400 });
    }
    const beat = (TOPIC_MAP[body.beat as TopicId] ? body.beat : "world") as TopicId;
    const key =
      (body.key ?? "").trim() ||
      name
        .toLowerCase()
        .replace(/[^a-zа-я0-9]+/gi, "-")
        .replace(/^-|-$/g, "")
        .slice(0, 24) ||
      `src-${Date.now().toString(36)}`;

    const row = await createSource({
      key: `${key}-${Date.now().toString(36).slice(-4)}`,
      name: name.slice(0, 120),
      org: (body.org ?? "Пресс-служба").slice(0, 160),
      feedUrl: feedUrl.slice(0, 500),
      siteUrl: (siteUrl || feedUrl).slice(0, 500),
      beat,
      lang: body.lang === "en" ? "en" : "ru",
      kind,
      handle: (body.handle ?? "").trim(),
    });
    return Response.json({ source: row }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Не удалось добавить источник";
    return Response.json({ error: message }, { status: 500 });
  }
}