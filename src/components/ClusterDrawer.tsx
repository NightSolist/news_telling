"use client";

import { useEffect } from "react";
import type { Cluster } from "@/lib/pipeline";
import { TOPIC_MAP } from "@/lib/topics";
import { dateTime, formatViews, lagLabel, plural, timeAgo } from "@/lib/format";
import { play } from "@/lib/sound";

export function ClusterDrawer({
  cluster,
  onClose,
  onCopy,
}: {
  cluster: Cluster | null;
  onClose: () => void;
  onCopy: (cluster: Cluster) => void;
}) {
  useEffect(() => {
    if (!cluster) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [cluster, onClose]);

  if (!cluster) return null;
  const topic = TOPIC_MAP[cluster.topic];
  const dupes = cluster.members.flatMap((m) => m.duplicates);

  return (
    <div className="fixed inset-0 z-[60] flex justify-end">
      <button
        type="button"
        aria-label="Закрыть разбор сюжета"
        onClick={() => {
          onClose();
          play("close");
        }}
        className="absolute inset-0 bg-ink-950/80 backdrop-blur-sm"
      />
      <div className="drawer-in relative flex h-full w-full max-w-[560px] flex-col border-l border-line-strong bg-gradient-to-b from-ink-850 to-ink-950 shadow-[-30px_0_80px_-40px_rgba(0,0,0,1)]">
        <div
          className="flex items-start gap-3 border-b border-line px-5 py-4"
          style={{ background: `linear-gradient(90deg, ${topic.hue}18, transparent)` }}
        >
          <span
            className="mt-1 grid h-9 w-9 shrink-0 place-items-center rounded-lg border text-[15px]"
            style={{ borderColor: `${topic.hue}66`, background: `${topic.hue}1a`, color: topic.hue }}
          >
            {topic.glyph}
          </span>
          <div className="min-w-0">
            <div className="kicker" style={{ color: topic.hue }}>
              {topic.label} · уверенность {(cluster.topicConfidence * 100).toFixed(0)}%
            </div>
            <h3 className="mt-1 font-display text-[20px] leading-tight font-semibold text-paper">
              {cluster.headline}
            </h3>
          </div>
          <button
            type="button"
            onClick={() => {
              onClose();
              play("close");
            }}
            className="ml-auto grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-line text-muted transition-colors hover:border-wire/50 hover:text-wire"
          >
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8">
              <path d="m6 6 12 12M18 6 6 18" strokeLinecap="round" />
            </svg>
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5">
          <div className="grid grid-cols-3 gap-2">
            {[
              { k: "сообщений", v: cluster.articleCount, c: "#f4efe4" },
              { k: "источников", v: cluster.sourceCount, c: "#22d3ee" },
              { k: "дублей снято", v: cluster.duplicateCount, c: "#ff4d3d" },
            ].map((item) => (
              <div key={item.k} className="panel-flat px-3 py-2.5">
                <div className="tabular font-display text-[22px] leading-none font-semibold" style={{ color: item.c }}>
                  {item.v}
                </div>
                <div className="kicker mt-1">{item.k}</div>
              </div>
            ))}
          </div>

          <section>
            <div className="kicker mb-2">реферат сводки</div>
            <div className="space-y-2 rounded-xl border border-line bg-ink-950/60 p-3.5">
              {cluster.summary.map((sentence, i) => (
                <p key={i} className="text-[13.5px] leading-relaxed text-body">
                  {sentence.text}{" "}
                  <a
                    href={sentence.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-mono text-[10.5px] text-muted hover:text-amber"
                  >
                    [{sentence.sourceName}]
                  </a>
                </p>
              ))}
            </div>
          </section>

          <section>
            <div className="kicker mb-2">хронология публикаций</div>
            <ol className="relative space-y-3 border-l border-line pl-4">
              {cluster.members.map((member) => (
                <li key={member.article.id} className="relative">
                  <span
                    className="absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-ink-950"
                    style={{ background: topic.hue }}
                  />
                  <div className="flex flex-wrap items-baseline gap-x-2">
                    <span className="font-mono text-[10.5px]" style={{ color: topic.hue }}>
                      {dateTime(member.article.publishedAt)}
                    </span>
                    <span className="text-[11px] text-muted">
                      близость {(member.similarity * 100).toFixed(0)}%
                    </span>
                  </div>
                  <a
                    href={member.article.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-0.5 block text-[13px] leading-snug font-medium text-paper transition-colors hover:text-amber"
                  >
                    {member.article.title}
                  </a>
                  <div className="text-[11.5px] text-muted">
                    {member.article.sourceName} · {member.article.author || member.article.sourceOrg}
                    {member.article.sourceKind === "telegram" ? " · Telegram" : ""}
                    {member.article.views ? ` · 👁 ${formatViews(member.article.views)}` : ""}
                  </div>
                  <p className="mt-1 line-clamp-3 text-[12px] leading-relaxed text-body/80">
                    {member.article.content}
                  </p>
                </li>
              ))}
            </ol>
          </section>

          {dupes.length ? (
            <section>
              <div className="kicker mb-2 text-wire">снятые повторы</div>
              <ul className="space-y-2">
                {dupes.map((dupe) => (
                  <li
                    key={`${dupe.id}-d`}
                    className="rounded-lg border border-wire/25 bg-wire/6 px-3 py-2"
                  >
                    <a
                      href={dupe.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[12.5px] font-medium text-body hover:text-paper"
                    >
                      {dupe.title}
                    </a>
                    <div className="mt-0.5 font-mono text-[10.5px] text-wire/80">
                      {dupe.sourceName} · {lagLabel(dupe.lagMinutes)} ·{" "}
                      {dupe.reason === "simhash"
                        ? `SimHash Δ${dupe.hamming} бит, sim ${(dupe.similarity * 100).toFixed(0)}%`
                        : dupe.reason === "url"
                          ? "совпадение URL"
                          : "совпадение заголовка"}
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          <section>
            <div className="kicker mb-2">ключевые слова сюжета</div>
            <div className="flex flex-wrap gap-1.5">
              {cluster.terms.map((term) => (
                <span
                  key={term}
                  className="rounded-md border px-2 py-0.5 text-[11.5px]"
                  style={{ borderColor: `${topic.hue}44`, background: `${topic.hue}12`, color: topic.hue }}
                >
                  {term}
                </span>
              ))}
            </div>
          </section>

          <div className="text-[11.5px] text-muted">
            Сюжет обновлён {timeAgo(cluster.lastAt)} · первое сообщение{" "}
            {timeAgo(cluster.firstAt)} · {cluster.members.length}{" "}
            {plural(cluster.members.length, ["уникальная", "уникальных", "уникальных"])} публикация
            {cluster.views > 0 ? ` · просмотров в Telegram: ${formatViews(cluster.views)}` : ""}
          </div>
        </div>

        <div className="flex gap-2 border-t border-line bg-ink-950/80 px-5 py-3.5">
          <a
            href={cluster.headlineUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex-1 rounded-lg border border-amber/50 bg-amber/15 px-3 py-2 text-center text-[12.5px] font-semibold text-amber transition-colors hover:bg-amber/25"
          >
            Открыть первоисточник ↗
          </a>
          <button
            type="button"
            onClick={() => onCopy(cluster)}
            className="rounded-lg border border-line bg-white/5 px-3 py-2 text-[12.5px] font-medium text-body transition-colors hover:text-paper"
          >
            Скопировать блок
          </button>
        </div>
      </div>
    </div>
  );
}