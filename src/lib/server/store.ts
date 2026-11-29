import { desc, eq, inArray, sql } from "drizzle-orm";
import { db } from "@/db";
import { articles, runs, sources, subscriptions, type ArticleRow, type SourceRow } from "@/db/schema";
import { SEED_ARTICLES, SEED_SOURCES } from "@/db/seed";
import { canonicalizeUrl, docTokens, simhash64 } from "@/lib/text";
import type { ArticleInput } from "@/lib/pipeline";
import { fetchFeed, fetchTelegramChannel, normalizeHandle } from "./feeds";
import { unmojibake } from "@/lib/sourceImport";

let seedPromise: Promise<void> | null = null;

export async function ensureSeeded(): Promise<void> {
  if (!seedPromise) seedPromise = doSeed();
  return seedPromise;
}

async function doSeed(): Promise<void> {
  await ensureSchema();
  const [{ count }] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(sources);
  if (count > 0) return;

  await db.insert(sources).values(
    SEED_SOURCES.map((s) => ({
      key: s.key,
      name: s.name,
      org: s.org,
      feedUrl: s.feedUrl,
      siteUrl: s.siteUrl,
      beat: s.beat,
      lang: s.lang,
      tier: s.tier,
      kind: s.kind ?? "rss",
      handle: s.handle ?? "",
      enabled: true,
    })),
  );

  const rows = await db.select().from(sources);
  const byKey = new Map(rows.map((r) => [r.key, r.id]));
  const now = Date.now();

  const values = SEED_ARTICLES.map((a) => {
    const source = SEED_SOURCES.find((s) => s.key === a.s)!;
    const url = `${source.siteUrl}/press/${a.slug}`;
    return {
      sourceId: byKey.get(a.s)!,
      guid: url,
      url,
      canonicalUrl: canonicalizeUrl(url),
      title: a.t,
      content: a.c,
      author: a.a ?? source.org,
      lang: a.l ?? source.lang,
      simhash: simhash64(docTokens(a.t, a.c)),
      wordCount: a.c.split(/\s+/).length,
      views: a.v ?? null,
      publishedAt: new Date(now - a.h * 3600_000),
    };
  }).filter((v) => v.sourceId);

  const insertedRows = await db
    .insert(articles)
    .values(values)
    .onConflictDoNothing()
    .returning({ id: articles.id });

  await db.insert(runs).values({
    kind: "seed",
    finishedAt: new Date(),
    sourcesOk: SEED_SOURCES.length,
    sourcesFailed: 0,
    fetched: values.length,
    inserted: insertedRows.length,
    duplicates: 0,
    clusters: 0,
    topics: 0,
    detail: { note: "Первичный корпус загружен из локального хранилища первоисточников" },
  });
}

export async function listSources(): Promise<SourceRow[]> {
  await ensureSeeded();
  const rows = await db.select().from(sources).orderBy(sources.name);
  // Лечение старых строк, импортированных из Excel-мусора («РџРѕ…»):
  // при чтении восстанавливаем кириллицу, чистые значения не меняются.
  return rows.map((r) => ({ ...r, name: unmojibake(r.name), org: unmojibake(r.org) }));
}

export async function listArticleInputs(): Promise<ArticleInput[]> {
  await ensureSeeded();
  const rows = await db
    .select({
      id: articles.id,
      sourceId: articles.sourceId,
      title: articles.title,
      content: articles.content,
      url: articles.url,
      author: articles.author,
      lang: articles.lang,
      simhash: articles.simhash,
      views: articles.views,
      sourceKind: sources.kind,
      publishedAt: articles.publishedAt,
      sourceKey: sources.key,
      sourceName: sources.name,
      sourceOrg: sources.org,
      sourceSite: sources.siteUrl,
      beat: sources.beat,
    })
    .from(articles)
    .innerJoin(sources, eq(articles.sourceId, sources.id))
    .orderBy(desc(articles.publishedAt))
    .limit(1200);

  return rows.map((r) => ({
    id: r.id,
    sourceId: r.sourceId,
    sourceKey: r.sourceKey,
    sourceName: r.sourceName,
    sourceOrg: r.sourceOrg,
    sourceSite: r.sourceSite,
    beat: r.beat,
    lang: r.lang,
    views: r.views,
    sourceKind: r.sourceKind,
    title: r.title,
    content: r.content,
    url: r.url,
    author: r.author,
    publishedAt: new Date(r.publishedAt).toISOString(),
    simhash: r.simhash,
  }));
}

export async function articleStats() {
  await ensureSeeded();
  const [row] = await db
    .select({
      total: sql<number>`count(*)::int`,
      freshest: sql<string>`max(${articles.publishedAt})::text`,
      oldest: sql<string>`min(${articles.publishedAt})::text`,
      words: sql<number>`coalesce(sum(${articles.wordCount}), 0)::int`,
    })
    .from(articles);
  return row;
}

export type SourceResult = {
  key: string;
  name: string;
  ok: boolean;
  fetched: number;
  inserted: number;
  latencyMs: number;
  error?: string;
};

/** Загрузка ленты по типу источника: RSS/Atom или публичный Telegram-канал. */
async function loadSourceItems(source: SourceRow) {
  if (source.kind === "telegram") {
    return fetchTelegramChannel(source.handle || source.feedUrl);
  }
  return fetchFeed(source.feedUrl);
}

/** Живой обход лент первоисточников: сеть может быть недоступна — тогда фиксируем статусы. */
export async function refreshFromSources(): Promise<{
  results: SourceResult[];
  fetched: number;
  inserted: number;
}> {
  await ensureSeeded();
  const active = await db.select().from(sources).where(eq(sources.enabled, true));
  const results: SourceResult[] = [];
  let fetched = 0;
  let inserted = 0;

  await Promise.all(
    active.map(async (source) => {
      const started = Date.now();
      try {
        const items = await loadSourceItems(source);
        let added = 0;
        if (items.length) {
          const values = items.map((item) => ({
            sourceId: source.id,
            guid: item.guid,
            url: item.url,
            canonicalUrl: canonicalizeUrl(item.url),
            title: item.title,
            content: item.content,
            author: item.author || source.org,
            lang: source.lang,
            simhash: simhash64(docTokens(item.title, item.content)),
            wordCount: item.content ? item.content.split(/\s+/).length : 0,
            views: item.views ?? null,
            publishedAt: item.publishedAt,
          }));
          const res = await db
            .insert(articles)
            .values(values)
            .onConflictDoNothing({ target: articles.canonicalUrl })
            .returning({ id: articles.id });
          added = res.length;
        }
        const latency = Date.now() - started;
        fetched += items.length;
        inserted += added;
        results.push({ key: source.key, name: source.name, ok: true, fetched: items.length, inserted: added, latencyMs: latency });
        await db
          .update(sources)
          .set({
            lastFetchedAt: new Date(),
            lastStatus: "ok",
            lastError: null,
            lastLatencyMs: latency,
            itemsIngested: source.itemsIngested + added,
          })
          .where(eq(sources.id, source.id));
      } catch (error) {
        const latency = Date.now() - started;
        const message = error instanceof Error ? error.message : "Неизвестная ошибка";
        results.push({ key: source.key, name: source.name, ok: false, fetched: 0, inserted: 0, latencyMs: latency, error: message });
        await db
          .update(sources)
          .set({
            lastFetchedAt: new Date(),
            lastStatus: "error",
            lastError: message.slice(0, 300),
            lastLatencyMs: latency,
          })
          .where(eq(sources.id, source.id));
      }
    }),
  );

  results.sort((a, b) => Number(b.ok) - Number(a.ok) || a.name.localeCompare(b.name, "ru"));
  return { results, fetched, inserted };
}

export async function probeSource(id: number): Promise<SourceResult> {
  const [source] = await db.select().from(sources).where(eq(sources.id, id));
  if (!source) throw new Error("Источник не найден");
  const started = Date.now();
  try {
    const items = await loadSourceItems(source);
    const latency = Date.now() - started;
    await db
      .update(sources)
      .set({ lastStatus: "ok", lastError: null, lastFetchedAt: new Date(), lastLatencyMs: latency })
      .where(eq(sources.id, id));
    return { key: source.key, name: source.name, ok: true, fetched: items.length, inserted: 0, latencyMs: latency };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Неизвестная ошибка";
    await db
      .update(sources)
      .set({ lastStatus: "error", lastError: message.slice(0, 300), lastFetchedAt: new Date() })
      .where(eq(sources.id, id));
    return { key: source.key, name: source.name, ok: false, fetched: 0, inserted: 0, latencyMs: Date.now() - started, error: message };
  }
}

export async function recordRun(payload: {
  kind: string;
  sourcesOk: number;
  sourcesFailed: number;
  fetched: number;
  inserted: number;
  duplicates: number;
  clusters: number;
  topics: number;
  detail?: unknown;
}) {
  const [row] = await db
    .insert(runs)
    .values({
      kind: payload.kind,
      finishedAt: new Date(),
      sourcesOk: payload.sourcesOk,
      sourcesFailed: payload.sourcesFailed,
      fetched: payload.fetched,
      inserted: payload.inserted,
      duplicates: payload.duplicates,
      clusters: payload.clusters,
      topics: payload.topics,
      detail: (payload.detail ?? {}) as Record<string, unknown>,
    })
    .returning();
  return row;
}

export async function listRuns() {
  await ensureSeeded();
  return db.select().from(runs).orderBy(desc(runs.startedAt)).limit(12);
}

export async function createSource(input: {
  key: string;
  name: string;
  org: string;
  feedUrl: string;
  siteUrl: string;
  beat: string;
  lang: string;
  kind?: string;
  handle?: string;
}) {
  const kind = input.kind === "telegram" ? "telegram" : "rss";
  const handle = kind === "telegram" ? normalizeHandle(input.handle || input.feedUrl) : "";
  const feedUrl =
    kind === "telegram" ? `https://t.me/${handle}` : input.feedUrl;
  const [row] = await db
    .insert(sources)
    .values({
      key: input.key,
      name: input.name,
      org: input.org,
      feedUrl,
      siteUrl: input.siteUrl,
      beat: input.beat,
      lang: input.lang,
      kind,
      handle,
      tier: kind === "telegram" ? "Telegram-канал" : "Первоисточник",
    })
    .returning();
  return row;
}

export async function updateSource(id: number, patch: Partial<SourceRow>) {
  const [row] = await db.update(sources).set(patch).where(eq(sources.id, id)).returning();
  return row;
}

export async function deleteSource(id: number) {
  const [row] = await db.select().from(sources).where(eq(sources.id, id));
  if (!row) return null;
  const items = await db.select().from(articles).where(eq(articles.sourceId, id));
  await db.delete(sources).where(eq(sources.id, id));
  return { source: row, items };
}

export async function restoreSource(payload: {
  source: SourceRow;
  items: ArticleRow[];
}) {
  await db.insert(sources).values({
    id: payload.source.id,
    key: payload.source.key,
    name: payload.source.name,
    org: payload.source.org,
    feedUrl: payload.source.feedUrl,
    siteUrl: payload.source.siteUrl,
    beat: payload.source.beat,
    lang: payload.source.lang,
    tier: payload.source.tier,
    kind: payload.source.kind ?? "rss",
    handle: payload.source.handle ?? "",
    enabled: payload.source.enabled,
    lastStatus: payload.source.lastStatus,
    lastError: payload.source.lastError,
    lastLatencyMs: payload.source.lastLatencyMs,
    itemsIngested: payload.source.itemsIngested,
  }).onConflictDoNothing();
  if (payload.items.length) {
    await db
      .insert(articles)
      .values(
        payload.items.map((item) => ({
          id: item.id,
          sourceId: item.sourceId,
          guid: item.guid,
          url: item.url,
          canonicalUrl: item.canonicalUrl,
          title: item.title,
          content: item.content,
          author: item.author,
          lang: item.lang,
          simhash: item.simhash,
          wordCount: item.wordCount,
          views: item.views ?? null,
          publishedAt: item.publishedAt,
        })),
      )
      .onConflictDoNothing();
  }
  // Возврат строк с явными id сдвигает счётчики последовательностей
  await db.execute(
    sql`select setval(pg_get_serial_sequence('sources','id'), greatest(1, (select coalesce(max(id),1) from sources)))`,
  );
  await db.execute(
    sql`select setval(pg_get_serial_sequence('articles','id'), greatest(1, (select coalesce(max(id),1) from articles)))`,
  );
}
/** ── Подписки Telegram-бота ─────────────────────────────────────── */

export async function ensureSchema(): Promise<void> {
  // Полная схема (зеркало src/db/schema.ts): в docker-потоке drizzle push
  // не выполняется, поэтому таблицы создаём сами — idempotentно, при первом
  // обращении. Порядок важен: sources → articles (FK) → runs → subscriptions.
  await db.execute(sql`
    create table if not exists sources (
      id serial primary key,
      key text not null,
      name text not null,
      org text not null default '',
      kind text not null default 'rss',
      feed_url text not null,
      handle text not null default '',
      site_url text not null,
      beat text not null default 'world',
      lang text not null default 'ru',
      tier text not null default 'primary',
      enabled boolean not null default true,
      last_fetched_at timestamptz,
      last_status text not null default 'idle',
      last_error text,
      last_latency_ms integer not null default 0,
      items_ingested integer not null default 0,
      created_at timestamptz not null default now()
    );
    create unique index if not exists sources_key_uq on sources (key);

    create table if not exists articles (
      id serial primary key,
      source_id integer not null references sources(id) on delete cascade,
      guid text not null default '',
      url text not null,
      canonical_url text not null,
      title text not null,
      content text not null default '',
      author text not null default '',
      lang text not null default 'ru',
      simhash text not null default '',
      word_count integer not null default 0,
      views integer,
      published_at timestamptz not null,
      fetched_at timestamptz not null default now()
    );
    create unique index if not exists articles_canonical_uq on articles (canonical_url);
    create index if not exists articles_published_idx on articles (published_at);
    create index if not exists articles_source_idx on articles (source_id);

    create table if not exists runs (
      id serial primary key,
      kind text not null default 'refresh',
      started_at timestamptz not null default now(),
      finished_at timestamptz,
      sources_ok integer not null default 0,
      sources_failed integer not null default 0,
      fetched integer not null default 0,
      inserted integer not null default 0,
      duplicates integer not null default 0,
      clusters integer not null default 0,
      topics integer not null default 0,
      detail jsonb not null default '{}'
    );

    create table if not exists subscriptions (
      chat_id text primary key,
      chat_title text not null default '',
      interval_minutes integer not null default 240,
      lang text not null default 'ru',
      active boolean not null default true,
      last_sent_at timestamptz,
      created_at timestamptz not null default now()
    )
  `);
}

export async function upsertSubscription(input: {
  chatId: string;
  chatTitle: string;
  intervalMinutes: number;
}) {
  await ensureSchema();
  const [row] = await db
    .insert(subscriptions)
    .values({
      chatId: input.chatId,
      chatTitle: input.chatTitle.slice(0, 200),
      intervalMinutes: Math.max(15, Math.min(1440, input.intervalMinutes)),
      active: true,
    })
    .onConflictDoUpdate({
      target: subscriptions.chatId,
      set: {
        chatTitle: input.chatTitle.slice(0, 200),
        intervalMinutes: Math.max(15, Math.min(1440, input.intervalMinutes)),
        active: true,
      },
    })
    .returning();
  return row;
}

export async function getSubscription(chatId: string) {
  await ensureSchema();
  const [row] = await db.select().from(subscriptions).where(eq(subscriptions.chatId, chatId));
  return row;
}

export async function deactivateSubscription(chatId: string) {
  await ensureSchema();
  const [row] = await db
    .update(subscriptions)
    .set({ active: false })
    .where(eq(subscriptions.chatId, chatId))
    .returning();
  return row;
}

export async function listDueSubscriptions(now = new Date()) {
  await ensureSchema();
  const rows = await db.select().from(subscriptions).where(eq(subscriptions.active, true));
  return rows.filter((row) => {
    if (!row.lastSentAt) return true;
    return now.getTime() - new Date(row.lastSentAt).getTime() >= row.intervalMinutes * 60_000;
  });
}

export async function markSubscriptionSent(chatId: string, at = new Date()) {
  await db
    .update(subscriptions)
    .set({ lastSentAt: at })
    .where(eq(subscriptions.chatId, chatId));
}

/** Массовый импорт источников из файла: новые добавляются, существующие пропущены. */
export async function importSources(items: {
  name: string;
  org: string;
  kind: "rss" | "telegram";
  feedUrl: string;
  handle: string;
  siteUrl: string;
  beat: string;
  lang: string;
  key: string;
}[]) {
  const existing = await db
    .select({ key: sources.key })
    .from(sources)
    .where(inArray(sources.key, items.map((i) => i.key)));
  const existingKeys = new Set(existing.map((r) => r.key));
  const fresh = items.filter((i) => !existingKeys.has(i.key));
  if (fresh.length) {
    await db
      .insert(sources)
      .values(
        fresh.map((i) => ({
          key: i.key,
          name: i.name,
          org: i.org,
          kind: i.kind,
          feedUrl: i.feedUrl,
          handle: i.handle,
          siteUrl: i.siteUrl,
          beat: i.beat,
          lang: i.lang,
          tier: i.kind === "telegram" ? "Telegram-канал" : "Импорт",
          enabled: true,
        })),
      )
      .onConflictDoNothing();
  }
  return { imported: fresh.length, skipped: items.length - fresh.length };
}
