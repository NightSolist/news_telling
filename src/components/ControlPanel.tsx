"use client";

import type { EngineParams, SortMode } from "@/lib/pipeline";
import { TOPICS, type TopicId } from "@/lib/topics";
import { play } from "@/lib/sound";
import { Chip, Segmented, Slider, Toggle } from "./ui";

const PRESETS: { id: string; label: string; hint: string; patch: Partial<EngineParams> }[] = [
  {
    id: "morning",
    label: "Утренний выпуск",
    hint: "12 часов, короткий реферат, сортировка по весу",
    patch: { windowHours: 12, summarySentences: 2, sort: "importance", minSources: 1, clusterThreshold: 0.26 },
  },
  {
    id: "week",
    label: "Итоги недели",
    hint: "168 часов, развёрнутый реферат, сортировка по охвату",
    patch: { windowHours: 168, summarySentences: 4, sort: "coverage", minSources: 1, clusterThreshold: 0.24 },
  },
  {
    id: "verified",
    label: "Подтверждённое",
    hint: "только сюжеты минимум из двух первоисточников",
    patch: { windowHours: 96, minSources: 2, summarySentences: 3, sort: "coverage", dedupHamming: 10 },
  },
];

export function ControlPanel({
  params,
  setParams,
  onReset,
  onRandomize,
  onExport,
  resultCount,
  duplicateCount,
  mobileOpen,
  onCloseMobile,
}: {
  params: EngineParams;
  setParams: (patch: Partial<EngineParams>) => void;
  onReset: () => void;
  onRandomize: () => void;
  onExport: () => void;
  resultCount: number;
  duplicateCount: number;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}) {
  const toggleTopic = (id: TopicId) => {
    const next = params.onlyTopics.includes(id)
      ? params.onlyTopics.filter((t) => t !== id)
      : [...params.onlyTopics, id];
    setParams({ onlyTopics: next });
    play("select");
  };

  return (
    <>
      {mobileOpen ? (
        <button
          type="button"
          aria-label="Закрыть параметры"
          onClick={onCloseMobile}
          className="fixed inset-0 z-[64] bg-ink-950/70 backdrop-blur-sm lg:hidden"
        />
      ) : null}
      <aside
        className={`fixed inset-x-0 bottom-0 z-[65] max-h-[88vh] overflow-y-auto rounded-t-2xl transition-transform duration-300 lg:static lg:z-auto lg:max-h-none lg:overflow-visible lg:rounded-none lg:transition-none ${
          mobileOpen ? "translate-y-0" : "translate-y-full lg:translate-y-0"
        }`}
      >
        <div className="panel overflow-hidden rounded-t-2xl lg:rounded-[14px]">
          <div className="mx-auto mt-2 h-1 w-10 rounded-full bg-white/20 lg:hidden" />
        <div className="flex items-center justify-between border-b border-line bg-gradient-to-r from-amber/12 to-transparent px-4 py-3">
          <div>
            <span className="kicker text-amber">пульт оператора</span>
            <h3 className="font-display text-[17px] font-semibold text-paper">
              Параметры сводки
            </h3>
          </div>
          <div className="flex items-center gap-2">
            <span className="tabular rounded-md border border-line bg-ink-950/70 px-2 py-1 font-mono text-[11px] text-muted">
              {resultCount} сюжет.
            </span>
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Закрыть параметры"
              className="grid h-8 w-8 place-items-center rounded-lg border border-line text-muted lg:hidden"
            >
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8">
                <path d="m6 6 12 12M18 6 6 18" strokeLinecap="round" />
              </svg>
            </button>
          </div>
        </div>

        <div className="max-h-[calc(88vh-120px)] space-y-4 overflow-y-auto px-4 py-4 lg:max-h-[calc(100vh-230px)]">
          <div>
            <span className="kicker">сохранённые срезы</span>
            <div className="mt-1.5 grid gap-1.5">
              {PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  title={preset.hint}
                  onClick={() => {
                    setParams(preset.patch);
                    play("select");
                  }}
                  className="group flex items-center gap-2 rounded-lg border border-line bg-ink-950/50 px-3 py-2 text-left transition-colors hover:border-amber/50 hover:bg-amber/8"
                >
                  <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-amber/70 transition-all group-hover:shadow-[0_0_8px_#f5a524]" />
                  <span className="min-w-0">
                    <span className="block text-[12.5px] font-medium text-paper">{preset.label}</span>
                    <span className="block truncate text-[10.5px] text-muted">{preset.hint}</span>
                  </span>
                </button>
              ))}
            </div>
          </div>

          <label className="block">
            <span className="kicker">поиск по потоку</span>
            <div className="mt-1.5 flex items-center gap-2 rounded-lg border border-line bg-ink-950/70 px-2.5 focus-within:border-amber/60">
              <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0 text-muted" fill="none" stroke="currentColor" strokeWidth="1.8">
                <circle cx="11" cy="11" r="7" />
                <path d="m20 20-3.2-3.2" strokeLinecap="round" />
              </svg>
              <input
                value={params.query}
                onChange={(e) => setParams({ query: e.target.value })}
                placeholder="ставка, вакцина, Байконур…"
                className="w-full bg-transparent py-2 text-[13px] text-paper placeholder:text-muted/70 focus:outline-none"
              />
              {params.query ? (
                <button
                  type="button"
                  onClick={() => setParams({ query: "" })}
                  className="text-muted transition-colors hover:text-wire"
                  aria-label="Очистить поиск"
                >
                  <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8">
                    <path d="m6 6 12 12M18 6 6 18" strokeLinecap="round" />
                  </svg>
                </button>
              ) : null}
            </div>
          </label>

          <Slider
            label="окно наблюдения"
            value={params.windowHours}
            min={6}
            max={168}
            step={6}
            unit=" ч"
            accent="#22d3ee"
            hint="Как далеко в прошлое смотрим при сборе потока."
            onChange={(v) => setParams({ windowHours: v })}
          />

          <Slider
            label="порог дедупликации (SimHash)"
            value={params.dedupHamming}
            min={0}
            max={14}
            accent="#ff4d3d"
            unit=" бит"
            hint="Расстояние Хэмминга между отпечатками. Плюс правило: текст со сходством ≥ 0,72 считается перепечаткой."
            onChange={(v) => setParams({ dedupHamming: v })}
          />

          <Slider
            label="порог склейки сюжетов"
            value={params.clusterThreshold}
            min={0.1}
            max={0.6}
            step={0.01}
            accent="#f5a524"
            format={(v) => v.toFixed(2)}
            hint="Косинусная близость TF-IDF для объединения в сюжет."
            onChange={(v) => setParams({ clusterThreshold: v })}
          />

          <Slider
            label="предложений в реферате"
            value={params.summarySentences}
            min={1}
            max={6}
            accent="#a855f7"
            hint="Длина экстрактивной выжимки по каждому сюжету."
            onChange={(v) => setParams({ summarySentences: v })}
          />

          <Slider
            label="минимум первоисточников"
            value={params.minSources}
            min={1}
            max={4}
            accent="#a3e635"
            hint="Скрывает сюжеты, подтверждённые малым числом лент."
            onChange={(v) => setParams({ minSources: v })}
          />

          <Segmented
            label="язык материалов"
            value={params.lang}
            onChange={(v) => setParams({ lang: v })}
            options={[
              { value: "all", label: "Все", hue: "#f5a524" },
              { value: "ru", label: "RU", hue: "#3b82f6" },
              { value: "en", label: "EN", hue: "#22d3ee" },
            ]}
          />

          <Segmented<SortMode>
            label="сортировка выдачи"
            value={params.sort}
            onChange={(v) => setParams({ sort: v })}
            options={[
              { value: "importance", label: "Вес", hue: "#f5a524" },
              { value: "fresh", label: "Свежесть", hue: "#10b981" },
              { value: "coverage", label: "Охват", hue: "#22d3ee" },
              { value: "az", label: "А–Я", hue: "#a855f7" },
            ]}
          />

          <div>
            <span className="kicker">рубрики в сводке</span>
            <div className="mt-2 flex flex-wrap gap-1.5">
              <Chip
                active={params.onlyTopics.length === 0}
                hue="#f4efe4"
                onClick={() => {
                  setParams({ onlyTopics: [] });
                  play("tick");
                }}
              >
                все рубрики
              </Chip>
              {TOPICS.map((topic) => (
                <Chip
                  key={topic.id}
                  hue={topic.hue}
                  active={params.onlyTopics.includes(topic.id)}
                  onClick={() => toggleTopic(topic.id)}
                >
                  <span aria-hidden>{topic.glyph}</span>
                  {topic.short}
                </Chip>
              ))}
            </div>
          </div>

          <Toggle
            label="Сворачивать снятые дубли"
            hint={`Сейчас скрыто повторов: ${duplicateCount}`}
            checked={params.collapseDuplicates}
            onChange={(v) => setParams({ collapseDuplicates: v })}
          />

          <div className="grid grid-cols-3 gap-2 pt-1">
            <button
              type="button"
              onClick={onReset}
              className="rounded-lg border border-line bg-white/5 px-2 py-2 text-[11.5px] font-medium text-body transition-colors hover:border-line-strong hover:text-paper"
            >
              Сброс
            </button>
            <button
              type="button"
              onClick={onRandomize}
              className="rounded-lg border border-violet/40 bg-violet/12 px-2 py-2 text-[11.5px] font-medium text-violet transition-colors hover:bg-violet/22"
            >
              Подбор
            </button>
            <button
              type="button"
              onClick={onExport}
              className="rounded-lg border border-emerald/40 bg-emerald/12 px-2 py-2 text-[11.5px] font-medium text-emerald transition-colors hover:bg-emerald/22"
            >
              Экспорт
            </button>
          </div>

          <p className="border-t border-line pt-3 text-[11px] leading-relaxed text-muted">
            Все параметры применяются мгновенно: движок пересчитывает дедупликацию,
            кластеризацию и рефераты прямо в браузере, без обращения к серверу.
          </p>
        </div>
        </div>
      </aside>
    </>
  );
}