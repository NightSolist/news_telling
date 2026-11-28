"use client";

import type { StageStat } from "@/lib/pipeline";

const HUES = ["#22d3ee", "#a855f7", "#ff4d3d", "#f5a524", "#a3e635"];

export function PipelineStrip({
  stages,
  busy,
  computeMs,
}: {
  stages: StageStat[];
  busy: boolean;
  computeMs: number;
}) {
  const max = Math.max(1, ...stages.map((s) => s.value));

  return (
    <div className="panel relative overflow-hidden p-4 sm:p-5">
      {busy ? (
        <div className="sweep pointer-events-none absolute inset-x-0 top-0 h-[2px] overflow-hidden" />
      ) : null}
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <span className="kicker">конвейер обработки</span>
          <h3 className="font-display text-[20px] font-semibold text-paper">
            Пять стадий: от ленты ведомства до строки сводки
          </h3>
        </div>
        <span className="tabular font-mono text-[11px] text-muted">
          полный пересчёт за <span className="text-emerald">{computeMs.toFixed(1)} мс</span>
        </span>
      </div>

      <ol className="grid gap-2.5 lg:grid-cols-5">
        {stages.map((stage, i) => (
          <li
            key={stage.id}
            className="rise relative rounded-xl border border-line bg-ink-950/60 p-3.5"
            style={{ animationDelay: `${i * 70}ms` }}
          >
            <div className="flex items-center justify-between">
              <span
                className="tabular font-mono text-[11px] font-bold"
                style={{ color: HUES[i] }}
              >
                0{i + 1}
              </span>
              <span className="tabular font-display text-[22px] leading-none font-semibold text-paper">
                {stage.value}
              </span>
            </div>
            <div className="mt-2 text-[12.5px] leading-tight font-semibold text-paper">
              {stage.label}
            </div>
            <div className="mt-1 text-[11px] leading-snug text-muted">{stage.hint}</div>
            <div className="mt-2.5 h-[3px] overflow-hidden rounded-full bg-white/8">
              <div
                key={`${stage.id}-${stage.value}`}
                className="bar-grow h-full rounded-full"
                style={{
                  width: `${Math.max(6, (stage.value / max) * 100)}%`,
                  background: `linear-gradient(90deg, ${HUES[i]}, ${HUES[i]}55)`,
                }}
              />
            </div>
            <div className="mt-1.5 font-mono text-[10px] tracking-wide text-muted uppercase">
              {stage.unit}
            </div>
            {i < stages.length - 1 ? (
              <span className="absolute -right-[7px] top-1/2 hidden h-3 w-3 -translate-y-1/2 rotate-45 border-t border-r border-line-strong bg-ink-950 lg:block" />
            ) : null}
          </li>
        ))}
      </ol>
    </div>
  );
}