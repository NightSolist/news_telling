"use client";

import type { DigestResult } from "@/lib/pipeline";
import { TOPIC_MAP } from "@/lib/topics";
import { dateTime, mastheadDate, plural, timeAgo } from "@/lib/format";
import { Stat } from "./ui";

export function Masthead({
  digest,
  loading,
  corpusSize,
  sourceCount,
}: {
  digest: DigestResult;
  loading: boolean;
  corpusSize: number;
  sourceCount: number;
}) {
  const ticker = digest.clusters.slice(0, 14);
  const t = digest.totals;

  return (
    <section className="relative pt-[92px]">
      <div className="mx-auto max-w-[1500px] px-4 sm:px-6">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-line pb-2">
          <span className="kicker text-amber">выпуск № {new Date().getDate()}.{new Date().getMonth() + 1}</span>
          <span className="kicker">{mastheadDate()}</span>
          <span className="kicker hidden sm:inline">
            окно наблюдения · {t.inWindow} {plural(t.inWindow, ["сообщение", "сообщения", "сообщений"])}
          </span>
          <span className="kicker ml-auto text-emerald">
            {loading ? "синхронизация…" : `пересчёт ${digest.computeMs.toFixed(1)} мс`}
          </span>
        </div>

        <div className="grid gap-6 py-6 sm:gap-8 sm:py-8 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] lg:py-11">
          <div className="rise">
            <h1 className="font-display text-[34px] leading-[1.02] font-semibold tracking-[-0.02em] text-paper sm:text-[62px] lg:text-[72px]">
              Одна новость —<br />
              <span className="bg-gradient-to-r from-amber via-wire to-violet bg-clip-text text-transparent">
                один сюжет
              </span>
              .
            </h1>
            <p className="mt-5 max-w-xl text-[15px] leading-relaxed text-body">
              Система читает ленты официальных пресс-служб, RSS изданий и публичные
              Telegram-каналы, снимает точные и нечёткие повторы по SimHash, склеивает
              сообщения разных источников в единый сюжет и раскладывает сводку по рубрикам.
            </p>
            <div className="mt-6 flex flex-wrap gap-2.5">
              <a
                href="#digest"
                className="rounded-lg border border-amber/50 bg-amber/15 px-4 py-2 text-[13px] font-semibold text-amber transition-all hover:bg-amber/25"
              >
                Читать сводку
              </a>
              <a
                href="#pipeline"
                className="rounded-lg border border-line bg-white/5 px-4 py-2 text-[13px] font-medium text-body transition-all hover:border-line-strong hover:text-paper"
              >
                Как работает конвейер
              </a>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 self-start sm:grid-cols-2">
            <Stat
              label="сообщений в окне"
              value={t.inWindow}
              sub={`корпус: ${corpusSize}`}
              accent="#f4efe4"
            />
            <Stat
              label="снято дублей"
              value={t.duplicates}
              sub={`${t.savedPercent}% потока отсеяно`}
              accent="#ff4d3d"
            />
            <Stat
              label="сюжетов"
              value={t.clusters}
              sub={`${t.topics} ${plural(t.topics, ["рубрика", "рубрики", "рубрик"])}`}
              accent="#f5a524"
            />
            <Stat
              label="первоисточников"
              value={t.sources}
              sub={`в реестре: ${sourceCount}`}
              accent="#22d3ee"
            />
            <div className="panel-flat col-span-2 px-3.5 py-3">
              <div className="kicker">самое свежее в потоке</div>
              <div className="mt-1 text-[13px] text-paper">
                {t.freshestAt ? timeAgo(t.freshestAt) : "—"}
              </div>
              <div className="text-[11px] text-muted">{dateTime(t.freshestAt)}</div>
            </div>
          </div>
        </div>
      </div>

      <div className="relative overflow-hidden border-y border-line bg-ink-900/70 py-2.5">
        <div className="pointer-events-none absolute inset-y-0 left-0 z-10 w-24 bg-gradient-to-r from-ink-950 to-transparent" />
        <div className="pointer-events-none absolute inset-y-0 right-0 z-10 w-24 bg-gradient-to-l from-ink-950 to-transparent" />
        {ticker.length ? (
          <div className="ticker-track">
            {[0, 1].map((copy) => (
              <div key={copy} className="flex shrink-0 items-center">
                {ticker.map((cluster) => (
                  <a
                    key={`${copy}-${cluster.id}`}
                    href={`#cluster-${cluster.id}`}
                    className="flex items-center gap-2.5 whitespace-nowrap px-5 text-[12.5px] text-body transition-colors hover:text-paper"
                  >
                    <span
                      className="h-1.5 w-1.5 shrink-0 rounded-full"
                      style={{ background: TOPIC_MAP[cluster.topic].hue }}
                    />
                    <span
                      className="font-mono text-[10px] tracking-widest uppercase"
                      style={{ color: TOPIC_MAP[cluster.topic].hue }}
                    >
                      {TOPIC_MAP[cluster.topic].short}
                    </span>
                    <span className="font-medium">{cluster.headline}</span>
                    <span className="text-muted">· {timeAgo(cluster.lastAt)}</span>
                  </a>
                ))}
              </div>
            ))}
          </div>
        ) : (
          <div className="px-6 text-[12.5px] text-muted">
            {loading
              ? "Приём потока первоисточников…"
              : "В выбранном окне сообщений нет — расширьте окно наблюдения на пульте оператора."}
          </div>
        )}
      </div>
    </section>
  );
}