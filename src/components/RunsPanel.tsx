"use client";

import type { RunView } from "@/lib/clientTypes";
import { clockTime, plural, timeAgo } from "@/lib/format";

const KIND: Record<string, { label: string; hue: string }> = {
  seed: { label: "инициализация корпуса", hue: "#a855f7" },
  refresh: { label: "обход лент", hue: "#22d3ee" },
};

export function RunsPanel({ runs }: { runs: RunView[] }) {
  return (
    <div className="panel overflow-hidden">
      <div className="border-b border-line bg-gradient-to-r from-violet/10 to-transparent px-4 py-3 sm:px-5">
        <span className="kicker text-violet">журнал прогонов</span>
        <h3 className="font-display text-[18px] font-semibold text-paper">
          История обходов первоисточников
        </h3>
      </div>
      <ul className="max-h-[320px] divide-y divide-[color:var(--color-line)] overflow-y-auto">
        {runs.length === 0 ? (
          <li className="px-4 py-4 text-[12.5px] text-muted sm:px-5">Прогонов пока не было.</li>
        ) : null}
        {runs.map((run) => {
          const kind = KIND[run.kind] ?? { label: run.kind, hue: "#8a92a6" };
          return (
            <li key={run.id} className="px-4 py-3 sm:px-5">
              <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
                <span
                  className="rounded border px-1.5 py-0.5 font-mono text-[9.5px] tracking-wider uppercase"
                  style={{ borderColor: `${kind.hue}55`, color: kind.hue }}
                >
                  {kind.label}
                </span>
                <span className="tabular font-mono text-[11px] text-paper">
                  {clockTime(run.finishedAt ?? run.startedAt)}
                </span>
                <span className="text-[11px] text-muted">{timeAgo(run.startedAt)}</span>
                {run.sourcesFailed > 0 ? (
                  <span className="text-[11px] text-wire">
                    {run.sourcesFailed} {plural(run.sourcesFailed, ["лента", "ленты", "лент"])} недоступны
                  </span>
                ) : null}
              </div>
              <div className="mt-1 flex flex-wrap gap-x-4 gap-y-0.5 text-[11.5px] text-muted">
                <span>
                  получено <span className="tabular text-body">{run.fetched}</span>
                </span>
                <span>
                  новых <span className="tabular text-emerald">{run.inserted}</span>
                </span>
                <span>
                  источников <span className="tabular text-body">{run.sourcesOk}</span>
                </span>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}