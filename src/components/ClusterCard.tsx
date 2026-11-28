"use client";

import { useState } from "react";
import type { Cluster } from "@/lib/pipeline";
import { TOPIC_MAP } from "@/lib/topics";
import { formatViews, lagLabel, plural, timeAgo } from "@/lib/format";
import { play } from "@/lib/sound";

function SourceTile({ name, hue }: { name: string; hue: string }) {
  const initials = name
    .replace(/[«»"]/g, "")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("");
  return (
    <span
      title={name}
      className="grid h-6 w-6 place-items-center rounded-md border font-mono text-[9.5px] font-bold"
      style={{ borderColor: `${hue}66`, background: `${hue}1f`, color: hue }}
    >
      {initials || "??"}
    </span>
  );
}

export function ClusterCard({
  cluster,
  index,
  collapseDuplicates,
  onOpen,
}: {
  cluster: Cluster;
  index: number;
  collapseDuplicates: boolean;
  onOpen: () => void;
}) {
  const [showDupes, setShowDupes] = useState(!collapseDuplicates);
  const topic = TOPIC_MAP[cluster.topic];
  const dupes = cluster.members.flatMap((m) => m.duplicates);
  const uniqueSources = [...new Map(cluster.members.map((m) => [m.article.sourceKey, m.article])).values()];
  const weight = Math.min(100, Math.round(cluster.importance * 7.5));

  return (
    <article
      id={`cluster-${cluster.id}`}
      className="panel rise group relative scroll-mt-32 overflow-hidden transition-all duration-300 hover:border-line-strong"
      style={{ animationDelay: `${Math.min(index, 8) * 55}ms` }}
    >
      <span
        className="absolute inset-y-0 left-0 w-[3px] transition-all duration-300 group-hover:w-[5px]"
        style={{ background: `linear-gradient(180deg, ${topic.hue}, ${topic.hue}22)` }}
      />

      <div className="p-4 pl-5 sm:p-5 sm:pl-6">
        <div className="mb-2.5 flex flex-wrap items-center gap-2">
          <span
            className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-[10px] tracking-[0.14em] uppercase"
            style={{ borderColor: `${topic.hue}55`, background: `${topic.hue}18`, color: topic.hue }}
          >
            <span aria-hidden>{topic.glyph}</span>
            {topic.short}
          </span>
          <span className="tabular font-mono text-[10.5px] text-muted">
            {timeAgo(cluster.lastAt)}
          </span>
          {cluster.views > 0 ? (
            <span className="tabular font-mono text-[10.5px] text-muted" title="Суммарные просмотры постов Telegram">
              👁 {formatViews(cluster.views)}
            </span>
          ) : null}
          {cluster.hasTelegram ? (
            <span className="rounded border border-cyan/50 px-1.5 py-0.5 font-mono text-[9px] tracking-wider text-cyan uppercase">
              TG
            </span>
          ) : null}
          {cluster.langs.map((lang) => (
            <span
              key={lang}
              className="rounded border border-line px-1.5 py-0.5 font-mono text-[9.5px] tracking-wider text-muted uppercase"
            >
              {lang}
            </span>
          ))}
          <span className="ml-auto flex items-center gap-2" title={`Вес сюжета: ${cluster.importance.toFixed(2)}`}>
            <span className="kicker text-[9px]">вес</span>
            <span className="h-1.5 w-16 overflow-hidden rounded-full bg-white/8">
              <span
                className="bar-grow block h-full rounded-full"
                style={{ width: `${weight}%`, background: topic.hue }}
              />
            </span>
          </span>
        </div>

        <h3 className="font-display text-[21px] leading-[1.2] font-semibold text-paper transition-colors group-hover:text-white sm:text-[24px]">
          <a href={cluster.headlineUrl} target="_blank" rel="noopener noreferrer">
            {cluster.headline}
          </a>
        </h3>

        <ul className="mt-3 space-y-2">
          {cluster.summary.map((sentence, i) => (
            <li key={i} className="flex gap-2.5 text-[13.5px] leading-relaxed text-body">
              <span
                className="mt-[9px] h-[5px] w-[5px] shrink-0 rounded-full"
                style={{ background: topic.hue }}
              />
              <span>
                {sentence.text}{" "}
                <a
                  href={sentence.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="whitespace-nowrap font-mono text-[10.5px] text-muted transition-colors hover:text-amber"
                >
                  [{sentence.sourceName}]
                </a>
              </span>
            </li>
          ))}
        </ul>

        <div className="mt-3.5 flex flex-wrap gap-1.5">
          {cluster.terms.map((term) => (
            <span
              key={term}
              className="rounded-md border border-line bg-white/4 px-2 py-0.5 text-[11px] text-muted"
            >
              {term}
            </span>
          ))}
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-line pt-3">
          <div className="flex items-center gap-1.5">
            {uniqueSources.slice(0, 5).map((article) => (
              <SourceTile key={article.sourceKey} name={article.sourceName} hue={topic.hue} />
            ))}
            <span className="ml-1 text-[11.5px] text-muted">
              {cluster.sourceCount}{" "}
              {plural(cluster.sourceCount, ["первоисточник", "первоисточника", "первоисточников"])}
              {" · "}
              {cluster.articleCount} {plural(cluster.articleCount, ["сообщение", "сообщения", "сообщений"])}
            </span>
          </div>

          <div className="ml-auto flex items-center gap-2">
            {dupes.length > 0 ? (
              <button
                type="button"
                onClick={() => {
                  setShowDupes((v) => !v);
                  play("tick");
                }}
                className="flex items-center gap-1.5 rounded-md border border-wire/40 bg-wire/10 px-2.5 py-1 text-[11px] font-medium text-wire transition-colors hover:bg-wire/20"
              >
                <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="1.8">
                  <rect x="9" y="9" width="11" height="11" rx="2" />
                  <path d="M5 15V5a2 2 0 0 1 2-2h8" strokeLinecap="round" />
                </svg>
                {dupes.length} {plural(dupes.length, ["дубль", "дубля", "дублей"])} снято
                <svg
                  viewBox="0 0 24 24"
                  className={`h-3 w-3 transition-transform ${showDupes ? "rotate-180" : ""}`}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                >
                  <path d="m6 9 6 6 6-6" strokeLinecap="round" />
                </svg>
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => {
                onOpen();
                play("open");
              }}
              className="rounded-md border border-line bg-white/5 px-2.5 py-1 text-[11px] font-medium text-body transition-colors hover:border-amber/50 hover:text-amber"
            >
              Разобрать сюжет →
            </button>
          </div>
        </div>

        {dupes.length > 0 && showDupes ? (
          <ul className="mt-3 space-y-1.5 rounded-lg border border-wire/25 bg-wire/6 p-2.5">
            <li className="kicker text-wire">снятые повторы</li>
            {dupes.map((dupe) => (
              <li key={`${dupe.id}-${dupe.url}`} className="flex flex-wrap items-baseline gap-x-2 text-[12px]">
                <span className="font-mono text-[10px] text-wire/80">
                  {dupe.reason === "simhash"
                    ? `Δ${dupe.hamming} бит · sim ${(dupe.similarity * 100).toFixed(0)}%`
                    : dupe.reason === "url"
                      ? "тот же URL"
                      : "тот же заголовок"}
                </span>
                <a
                  href={dupe.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-body transition-colors hover:text-paper"
                >
                  {dupe.title}
                </a>
                <span className="text-muted">
                  — {dupe.sourceName}, {lagLabel(dupe.lagMinutes)}
                </span>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </article>
  );
}