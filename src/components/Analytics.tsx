"use client";

import type { DigestResult } from "@/lib/pipeline";
import { TOPIC_MAP, type TopicId } from "@/lib/topics";
import { lagLabel, plural } from "@/lib/format";

export function Analytics({
  digest,
  onPickTopic,
  selected,
}: {
  digest: DigestResult;
  onPickTopic: (id: TopicId) => void;
  selected: TopicId[];
}) {
  const maxTopic = Math.max(1, ...digest.topicBars.map((t) => t.clusters));
  const maxSource = Math.max(1, ...digest.sourceBars.map((s) => s.articles));
  const total = Math.max(1, digest.topicBars.reduce((sum, t) => sum + t.clusters, 0));

  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)_minmax(0,1.1fr)]">
      <div className="panel p-4 sm:p-5">
        <div className="kicker">распределение по рубрикам</div>
        <h3 className="mt-1 font-display text-[19px] font-semibold text-paper">
          Структура выпуска
        </h3>
        <div className="mt-4 flex h-3 overflow-hidden rounded-full border border-line">
          {digest.topicBars
            .filter((t) => t.clusters > 0)
            .map((t) => (
              <span
                key={t.id}
                title={`${t.label}: ${t.clusters}`}
                className="h-full transition-all duration-500"
                style={{ width: `${(t.clusters / total) * 100}%`, background: t.hue }}
              />
            ))}
        </div>
        <ul className="mt-4 space-y-2.5">
          {digest.topicBars.map((t) => (
            <li key={t.id}>
              <button
                type="button"
                onClick={() => onPickTopic(t.id)}
                className="group flex w-full items-center gap-3 text-left"
              >
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-sm"
                  style={{ background: t.hue, boxShadow: `0 0 10px ${t.hue}66` }}
                />
                <span
                  className={`w-[92px] shrink-0 text-[12.5px] transition-colors ${
                    selected.includes(t.id) ? "font-semibold text-paper" : "text-body group-hover:text-paper"
                  }`}
                >
                  {t.label}
                </span>
                <span className="h-[7px] flex-1 overflow-hidden rounded-full bg-white/6">
                  <span
                    className="bar-grow block h-full rounded-full transition-all duration-500"
                    style={{
                      width: `${(t.clusters / maxTopic) * 100}%`,
                      background: `linear-gradient(90deg, ${t.hue}, ${t.hue}66)`,
                    }}
                  />
                </span>
                <span className="tabular w-14 shrink-0 text-right font-mono text-[11px] text-muted">
                  {t.clusters}/{t.articles}
                </span>
              </button>
            </li>
          ))}
        </ul>
        <p className="mt-3 border-t border-line pt-2.5 text-[11px] text-muted">
          сюжетов / сообщений с учётом снятых повторов
        </p>
      </div>

      <div className="panel p-4 sm:p-5">
        <div className="kicker">вклад первоисточников</div>
        <h3 className="mt-1 font-display text-[19px] font-semibold text-paper">
          Кто наполняет поток
        </h3>
        <ul className="mt-4 space-y-2.5">
          {digest.sourceBars.map((s) => (
            <li key={s.key} className="flex items-center gap-3">
              <span className="w-[112px] shrink-0 truncate text-[12px] text-body" title={s.name}>
                {s.name}
              </span>
              <span className="relative h-[16px] flex-1 overflow-hidden rounded-md bg-white/6">
                <span
                  className="bar-grow absolute inset-y-0 left-0 rounded-md"
                  style={{
                    width: `${(s.articles / maxSource) * 100}%`,
                    background: `linear-gradient(90deg, ${s.hue}dd, ${s.hue}55)`,
                  }}
                />
                {s.duplicates > 0 ? (
                  <span
                    className="absolute inset-y-0 rounded-r-md border-l border-ink-950"
                    style={{
                      left: `${((s.articles - s.duplicates) / maxSource) * 100}%`,
                      width: `${(s.duplicates / maxSource) * 100}%`,
                      background:
                        "repeating-linear-gradient(45deg, rgba(255,77,61,0.85) 0 4px, rgba(255,77,61,0.45) 4px 8px)",
                    }}
                    title={`${s.duplicates} повторов снято`}
                  />
                ) : null}
              </span>
              <span className="tabular w-6 shrink-0 text-right font-mono text-[11px] text-muted">
                {s.articles}
              </span>
            </li>
          ))}
        </ul>
        <div className="mt-3 flex items-center gap-3 border-t border-line pt-2.5 text-[11px] text-muted">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-4 rounded-sm bg-amber/70" /> уникальные
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span
              className="h-2.5 w-4 rounded-sm"
              style={{
                background:
                  "repeating-linear-gradient(45deg, rgba(255,77,61,0.85) 0 4px, rgba(255,77,61,0.45) 4px 8px)",
              }}
            />
            снятые повторы
          </span>
        </div>
      </div>

      <div className="panel flex flex-col p-4 sm:p-5">
        <div className="flex items-baseline justify-between">
          <div>
            <div className="kicker text-wire">журнал дедупликации</div>
            <h3 className="mt-1 font-display text-[19px] font-semibold text-paper">
              Что отсеяно и почему
            </h3>
          </div>
          <span className="tabular font-display text-[26px] font-semibold text-wire">
            {digest.duplicates.length}
          </span>
        </div>
        <ul className="mt-3 max-h-[330px] space-y-2 overflow-y-auto pr-1">
          {digest.duplicates.length === 0 ? (
            <li className="rounded-lg border border-line bg-ink-950/50 p-3 text-[12px] text-muted">
              В текущем окне повторов не найдено. Увеличьте порог дедупликации, чтобы
              склеивать более вольные перепечатки.
            </li>
          ) : null}
          {digest.duplicates.map((dupe) => (
            <li
              key={`ledger-${dupe.id}-${dupe.keptUrl}`}
              className="rounded-lg border border-line bg-ink-950/50 p-2.5 transition-colors hover:border-wire/40"
            >
              <div className="flex items-baseline gap-2">
                <span className="rounded border border-wire/40 bg-wire/10 px-1.5 py-0.5 font-mono text-[9.5px] tracking-wider text-wire uppercase">
                  {dupe.reason === "simhash" ? `Δ${dupe.hamming} бит` : dupe.reason}
                </span>
                <span className="truncate text-[12px] font-medium text-paper" title={dupe.title}>
                  {dupe.title}
                </span>
              </div>
              <div className="mt-1 text-[11px] text-muted">
                {dupe.sourceName} · {lagLabel(dupe.lagMinutes)} позже оригинала ·{" "}
                {dupe.reason === "simhash"
                  ? `сходство ${(dupe.similarity * 100).toFixed(0)}%`
                  : "точное совпадение"}
              </div>
            </li>
          ))}
        </ul>
        <p className="mt-3 border-t border-line pt-2.5 text-[11px] leading-relaxed text-muted">
          Первым в потоке считается сообщение с наиболее ранней отметкой времени — оно
          сохраняется как оригинал, остальные {plural(digest.duplicates.length, ["копия", "копии", "копий"])}{" "}
          привязываются к сюжету как повторы.
        </p>
      </div>
    </div>
  );
}

export function TopicLegend({ topic }: { topic: TopicId }) {
  const t = TOPIC_MAP[topic];
  return (
    <span style={{ color: t.hue }}>
      {t.glyph} {t.label}
    </span>
  );
}