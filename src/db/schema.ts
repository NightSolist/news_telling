import {
  pgTable,
  serial,
  text,
  integer,
  boolean,
  timestamp,
  jsonb,
  uniqueIndex,
  index,
} from "drizzle-orm/pg-core";

/** Первоисточник: официальная лента (RSS/Atom) организации-производителя новости. */
export const sources = pgTable(
  "sources",
  {
    id: serial("id").primaryKey(),
    key: text("key").notNull(),
    name: text("name").notNull(),
    org: text("org").notNull().default(""),
    kind: text("kind").notNull().default("rss"),
    feedUrl: text("feed_url").notNull(),
    handle: text("handle").notNull().default(""),
    siteUrl: text("site_url").notNull(),
    beat: text("beat").notNull().default("world"),
    lang: text("lang").notNull().default("ru"),
    tier: text("tier").notNull().default("primary"),
    enabled: boolean("enabled").notNull().default(true),
    lastFetchedAt: timestamp("last_fetched_at", { withTimezone: true }),
    lastStatus: text("last_status").notNull().default("idle"),
    lastError: text("last_error"),
    lastLatencyMs: integer("last_latency_ms").notNull().default(0),
    itemsIngested: integer("items_ingested").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("sources_key_uq").on(t.key)],
);

/** Материал, полученный напрямую из ленты первоисточника. */
export const articles = pgTable(
  "articles",
  {
    id: serial("id").primaryKey(),
    sourceId: integer("source_id")
      .notNull()
      .references(() => sources.id, { onDelete: "cascade" }),
    guid: text("guid").notNull().default(""),
    url: text("url").notNull(),
    canonicalUrl: text("canonical_url").notNull(),
    title: text("title").notNull(),
    content: text("content").notNull().default(""),
    author: text("author").notNull().default(""),
    lang: text("lang").notNull().default("ru"),
    simhash: text("simhash").notNull().default(""),
    wordCount: integer("word_count").notNull().default(0),
    views: integer("views"),
    publishedAt: timestamp("published_at", { withTimezone: true }).notNull(),
    fetchedAt: timestamp("fetched_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("articles_canonical_uq").on(t.canonicalUrl),
    index("articles_published_idx").on(t.publishedAt),
    index("articles_source_idx").on(t.sourceId),
  ],
);

/** Журнал прогонов конвейера: сбор → нормализация → дедупликация → кластеризация → сводка. */
export const runs = pgTable("runs", {
  id: serial("id").primaryKey(),
  kind: text("kind").notNull().default("refresh"),
  startedAt: timestamp("started_at", { withTimezone: true }).notNull().defaultNow(),
  finishedAt: timestamp("finished_at", { withTimezone: true }),
  sourcesOk: integer("sources_ok").notNull().default(0),
  sourcesFailed: integer("sources_failed").notNull().default(0),
  fetched: integer("fetched").notNull().default(0),
  inserted: integer("inserted").notNull().default(0),
  duplicates: integer("duplicates").notNull().default(0),
  clusters: integer("clusters").notNull().default(0),
  topics: integer("topics").notNull().default(0),
  detail: jsonb("detail").notNull().default({}),
});

/** Подписки Telegram-бота на регулярную сводку. */
export const subscriptions = pgTable("subscriptions", {
  chatId: text("chat_id").primaryKey(),
  chatTitle: text("chat_title").notNull().default(""),
  intervalMinutes: integer("interval_minutes").notNull().default(240),
  lang: text("lang").notNull().default("ru"),
  active: boolean("active").notNull().default(true),
  lastSentAt: timestamp("last_sent_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export type SourceRow = typeof sources.$inferSelect;
export type ArticleRow = typeof articles.$inferSelect;
export type RunRow = typeof runs.$inferSelect;