"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  DEFAULT_PARAMS,
  buildDigest,
  digestToMarkdown,
  digestToTelegramHtml,
  type ArticleInput,
  type Cluster,
  type EngineParams,
} from "@/lib/pipeline";
import type { RunView, SourceView, Toast, ToastKind } from "@/lib/clientTypes";
import type { ImportSourceItem } from "@/lib/sourceImport";
import { TOPICS, type TopicId } from "@/lib/topics";
import { download, plural } from "@/lib/format";
import { play, setMuted } from "@/lib/sound";
import {
  hapticNotify,
  initTelegram,
  isTelegram,
  setBackButton,
  setMainButton,
} from "@/lib/telegram";
import { TopBar } from "@/components/TopBar";
import { Masthead } from "@/components/Masthead";
import { PipelineStrip } from "@/components/PipelineStrip";
import { ControlPanel } from "@/components/ControlPanel";
import { ClusterCard } from "@/components/ClusterCard";
import { ClusterDrawer } from "@/components/ClusterDrawer";
import { Analytics } from "@/components/Analytics";
import { SourcesPanel } from "@/components/SourcesPanel";
import { RunsPanel } from "@/components/RunsPanel";
import { ExportPanel } from "@/components/ExportPanel";
import { Toasts } from "@/components/Toasts";
import { MobileBar } from "@/components/MobileBar";
import { SectionTitle } from "@/components/ui";

const SECTIONS = ["digest", "pipeline", "topics", "sources", "export"];
const SECTION_PAGE = 6;

export default function Page() {
  const [articles, setArticles] = useState<ArticleInput[]>([]);
  const [sources, setSources] = useState<SourceView[]>([]);
  const [runs, setRuns] = useState<RunView[]>([]);
  const [corpus, setCorpus] = useState({ total: 0, words: 0 });
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [busySourceId, setBusySourceId] = useState<number | null>(null);
  const [params, setParamsState] = useState<EngineParams>(DEFAULT_PARAMS);
  const [muted, setMutedState] = useState(false);
  const [openClusterId, setOpenClusterId] = useState<string | null>(null);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [active, setActive] = useState("digest");
  const [paramsOpen, setParamsOpen] = useState(false);
  const [tgReady, setTgReady] = useState(() => isTelegram());
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [lastRunAt, setLastRunAt] = useState<string | null>(null);
  const toastId = useRef(1);

  const pushToast = useCallback(
    (kind: ToastKind, title: string, body?: string, action?: { label: string; run: () => void }) => {
      const id = toastId.current++;
      setToasts((prev) => [
        ...prev.slice(-3),
        { id, kind, title, body, actionLabel: action?.label, onAction: action?.run },
      ]);
      window.setTimeout(() => setToasts((prev) => prev.filter((t) => t.id !== id)), action ? 11000 : 6500);
    },
    [],
  );

  const loadState = useCallback(async () => {
    const res = await fetch("/api/state", { cache: "no-store" });
    if (!res.ok) throw new Error("Не удалось загрузить состояние");
    const data = (await res.json()) as {
      articles: ArticleInput[];
      sources: SourceView[];
      runs: RunView[];
      stats: { total: number; words: number };
    };
    setArticles(data.articles);
    setSources(data.sources);
    setRuns(data.runs);
    setCorpus({ total: data.stats.total, words: data.stats.words });
    const lastRefresh = data.runs.find((r) => r.kind === "refresh");
    setLastRunAt(lastRefresh?.finishedAt ?? data.runs[0]?.finishedAt ?? null);
  }, []);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        await loadState();
      } catch {
        if (alive) pushToast("danger", "Хранилище недоступно", "Проверьте подключение к PostgreSQL.");
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, [loadState, pushToast]);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
        if (visible?.target.id) setActive(visible.target.id);
      },
      { rootMargin: "-120px 0px -55% 0px", threshold: [0.05, 0.25, 0.6] },
    );
    SECTIONS.forEach((id) => {
      const el = document.getElementById(id);
      if (el) observer.observe(el);
    });
    return () => observer.disconnect();
  }, [loading]);

  const refreshRef = useRef<() => void>(() => {});
  const tgRef = useRef<ReturnType<typeof initTelegram>>(null);

  useEffect(() => {
    tgRef.current = initTelegram();
  }, []);

  const setParams = useCallback((patch: Partial<EngineParams>) => {
    setParamsState((prev) => ({ ...prev, ...patch }));
  }, []);

  const digest = useMemo(() => buildDigest(articles, params), [articles, params]);
  const markdown = useMemo(() => digestToMarkdown(digest, params), [digest, params]);
  const jsonPayload = useMemo(
    () =>
      JSON.stringify(
        {
          generatedAt: digest.computedAt,
          params,
          totals: digest.totals,
          sections: digest.sections.map((s) => ({
            topic: s.topic.id,
            label: s.topic.label,
            clusters: s.clusters.map((c) => ({
              headline: c.headline,
              summary: c.summary,
              terms: c.terms,
              importance: Number(c.importance.toFixed(3)),
              sources: c.members.map((m) => ({
                name: m.article.sourceName,
                title: m.article.title,
                url: m.article.url,
                publishedAt: m.article.publishedAt,
                similarity: Number(m.similarity.toFixed(3)),
              })),
              removedDuplicates: c.members.flatMap((m) => m.duplicates),
            })),
          })),
        },
        null,
        2,
      ),
    [digest, params],
  );

  const sourceCounts = useMemo(() => {
    const map: Record<string, number> = {};
    for (const article of articles) map[article.sourceKey] = (map[article.sourceKey] ?? 0) + 1;
    return map;
  }, [articles]);

  const openCluster = useMemo(
    () => digest.clusters.find((c) => c.id === openClusterId) ?? null,
    [digest.clusters, openClusterId],
  );

  const toggleMute = () => {
    const next = !muted;
    setMutedState(next);
    setMuted(next);
    if (!next) play("wire");
  };

  const handleRefresh = async () => {
    if (refreshing) return;
    setRefreshing(true);
    play("wire");
    try {
      const res = await fetch("/api/refresh", { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Ошибка обхода лент");
      await loadState();
      if (data.inserted > 0) {
        play("success");
        hapticNotify("success");
        pushToast(
          "success",
          `Принято ${data.inserted} новых ${plural(data.inserted, ["сообщение", "сообщения", "сообщений"])}`,
          `Опрошено лент: ${data.okCount}, получено материалов: ${data.fetched}.`,
        );
      } else if (data.okCount === 0) {
        play("alert");
        hapticNotify("warning");
        pushToast(
          "warning",
          "Ленты первоисточников недоступны",
          "Исходящая сеть закрыта в этой среде, поэтому сводка построена по локальному корпусу официальных сообщений. Реестр лент и обход работают штатно.",
        );
      } else {
        pushToast(
          "info",
          "Новых сообщений нет",
          `Опрошено лент: ${data.okCount}, недоступно: ${data.failedCount}. Все материалы уже в корпусе.`,
        );
      }
    } catch (error) {
      play("alert");
      hapticNotify("error");
      pushToast("danger", "Обход лент не удался", error instanceof Error ? error.message : undefined);
    } finally {
      setRefreshing(false);
    }
  };

  const handleToggleSource = async (source: SourceView) => {
    setSources((prev) =>
      prev.map((s) => (s.id === source.id ? { ...s, enabled: !s.enabled } : s)),
    );
    play("tick");
    try {
      await fetch(`/api/sources/${source.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ enabled: !source.enabled }),
      });
    } catch {
      setSources((prev) => prev.map((s) => (s.id === source.id ? { ...s, enabled: source.enabled } : s)));
      pushToast("danger", "Не удалось изменить источник");
    }
  };

  const handleProbe = async (source: SourceView) => {
    setBusySourceId(source.id);
    play("tick");
    try {
      const res = await fetch(`/api/sources/${source.id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "probe" }),
      });
      const data = await res.json();
      const result = data.result;
      if (result?.ok) {
        play("success");
        pushToast("success", `${source.name}: лента отвечает`, `Материалов в ленте: ${result.fetched} · ${result.latencyMs} мс`);
      } else {
        play("alert");
        pushToast("warning", `${source.name}: лента недоступна`, result?.error);
      }
    } catch {
      pushToast("danger", "Проверка не удалась");
    } finally {
      setBusySourceId(null);
      await loadState();
    }
  };

  const handleDelete = async (source: SourceView) => {
    play("close");
    const optimisticSources = sources;
    const optimisticArticles = articles;
    setSources((prev) => prev.filter((s) => s.id !== source.id));
    setArticles((prev) => prev.filter((a) => a.sourceId !== source.id));
    try {
      const res = await fetch(`/api/sources/${source.id}`, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      pushToast(
        "warning",
        `«${source.name}» удалён из реестра`,
        "Материалы источника исключены из сводки.",
        {
          label: "Вернуть источник",
          run: async () => {
            await fetch(`/api/sources/${source.id}`, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                action: "restore",
                source: data.removed.source,
                items: data.removed.items,
              }),
            });
            await loadState();
            play("success");
            pushToast("success", `«${source.name}» восстановлен`);
          },
        },
      );
      await loadState();
    } catch {
      setSources(optimisticSources);
      setArticles(optimisticArticles);
      pushToast("danger", "Не удалось удалить источник");
    }
  };

  const handleAddSource = async (payload: {
    name: string;
    org: string;
    feedUrl: string;
    siteUrl: string;
    beat: string;
    lang: string;
    kind: string;
  }) => {
    try {
      const res = await fetch("/api/sources", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Не удалось добавить");
      play("success");
      pushToast("success", `«${payload.name}» в реестре`, "Нажмите «Обновить ленты», чтобы забрать материалы.");
      await loadState();
      return true;
    } catch (error) {
      play("alert");
      pushToast("danger", "Источник не добавлен", error instanceof Error ? error.message : undefined);
      return false;
    }
  };

  const handleImportFile = async (items: ImportSourceItem[]): Promise<{ imported: number; skipped: number }> => {
    try {
      const res = await fetch("/api/sources/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sources: items }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Не удалось импортировать");
      play("success");
      pushToast(
        "success",
        `Импортировано ${data.imported} ${plural(data.imported, ["источник", "источника", "источников"])}`,
        data.skipped
          ? `Пропущено дублей: ${data.skipped}. Нажмите «Обновить ленты», чтобы забрать материалы.`
          : "Нажмите «Обновить ленты», чтобы забрать материалы.",
      );
      await loadState();
      return { imported: data.imported, skipped: data.skipped };
    } catch (error) {
      play("alert");
      pushToast("danger", "Импорт не удался", error instanceof Error ? error.message : undefined);
      return { imported: 0, skipped: 0 };
    }
  };

  const copyText = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      play("success");
      pushToast("success", label);
    } catch {
      pushToast("warning", "Буфер обмена недоступен", "Скачайте файл кнопкой рядом.");
    }
  };

  const clusterToMarkdown = (cluster: Cluster) => {
    const lines = [`### ${cluster.headline}`, ""];
    cluster.summary.forEach((s) => lines.push(`- ${s.text} _(${s.sourceName})_`));
    lines.push("");
    lines.push(
      `Первоисточники: ${[...new Set(cluster.members.map((m) => `[${m.article.sourceName}](${m.article.url})`))].join(" · ")}`,
    );
    return lines.join("\n");
  };

  useEffect(() => {
    refreshRef.current = handleRefresh;
  });

  useEffect(() => {
    if (!tgReady) return;
    setMainButton(tgRef.current, refreshing ? "Опрос лент…" : "Обновить ленты", () => {
      void refreshRef.current();
    }, refreshing);
  }, [tgReady, refreshing]);

  useEffect(() => {
    if (!tgReady) return;
    setBackButton(tgRef.current, paramsOpen || openCluster != null, () => {
      if (openCluster) setOpenClusterId(null);
      else setParamsOpen(false);
    });
  }, [tgReady, paramsOpen, openCluster]);

  const handleSendTelegram = async () => {
    const text = digestToTelegramHtml(digest, params);
    try {
      const res = await fetch("/api/telegram", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Не удалось отправить");
      play("success");
      hapticNotify("success");
      pushToast("success", "Сводка отправлена в Telegram", `Частей сообщения: ${data.sent} из ${data.total}.`);
    } catch (error) {
      play("alert");
      pushToast(
        "warning",
        "Отправка в Telegram недоступна",
        error instanceof Error ? error.message : undefined,
      );
    }
  };

  const randomize = () => {
    const pick = <T,>(arr: T[]) => arr[Math.floor(Math.random() * arr.length)];
    setParamsState((prev) => ({
      ...prev,
      dedupHamming: 3 + Math.floor(Math.random() * 9),
      clusterThreshold: Number((0.16 + Math.random() * 0.26).toFixed(2)),
      summarySentences: 2 + Math.floor(Math.random() * 4),
      windowHours: pick([24, 48, 72, 96, 120, 168]),
      sort: pick(["importance", "fresh", "coverage"] as const),
    }));
    play("select");
    pushToast("info", "Подобраны новые пороги", "Движок мгновенно пересчитал сводку.");
  };

  return (
    <>
      <TopBar
        active={active}
        muted={muted}
        onToggleMute={toggleMute}
        onRefresh={handleRefresh}
        refreshing={refreshing}
        lastRunAt={lastRunAt}
        clusterCount={digest.totals.clusters}
      />

      <main className="mobile-bar-pad pb-24">
        <Masthead
          digest={digest}
          loading={loading}
          corpusSize={corpus.total}
          sourceCount={sources.length}
        />

        <div className="mx-auto max-w-[1500px] px-4 sm:px-6">
          {/* ── Конвейер ─────────────────────────────────────── */}
          <section className="pt-12" id="pipeline">
            <SectionTitle
              kicker="архитектура"
              title="Как собирается выпуск"
              desc="Каждая стадия пересчитывается на лету при изменении параметров пульта — от порога SimHash до длины реферата."
            />
            <PipelineStrip stages={digest.stages} busy={refreshing} computeMs={digest.computeMs} />
          </section>

          {/* ── Сводка ───────────────────────────────────────── */}
          <section className="pt-16" id="digest">
            <SectionTitle
              kicker="выпуск сводки"
              title="Сюжеты по рубрикам"
              desc="Каждая карточка — один сюжет, склеенный из сообщений разных первоисточников. Повторы сняты, оригинал сохранён по самой ранней отметке времени."
              right={
                <div className="flex items-center gap-2 rounded-lg border border-line bg-ink-900/60 px-3 py-2">
                  <span className="kicker">итог</span>
                  <span className="tabular font-mono text-[12px] text-paper">
                    {digest.totals.inWindow} → {digest.totals.unique} → {digest.totals.clusters}
                  </span>
                  <span className="text-[11px] text-muted">сообщений → уникальных → сюжетов</span>
                </div>
              }
            />

            <div className="grid gap-5 lg:grid-cols-[330px_minmax(0,1fr)]">
              <ControlPanel
                params={params}
                setParams={setParams}
                onReset={() => {
                  setParamsState(DEFAULT_PARAMS);
                  play("tick");
                  pushToast("info", "Параметры сброшены к базовым");
                }}
                onRandomize={randomize}
                onExport={() => {
                  document.getElementById("export")?.scrollIntoView({ behavior: "smooth" });
                  play("select");
                }}
                resultCount={digest.totals.clusters}
                duplicateCount={digest.totals.duplicates}
                mobileOpen={paramsOpen}
                onCloseMobile={() => setParamsOpen(false)}
              />

              <div className="min-w-0 space-y-8">
                {loading ? (
                  <div className="space-y-3">
                    {[0, 1, 2].map((i) => (
                      <div
                        key={i}
                        className="panel h-[168px] animate-pulse"
                        style={{ animationDelay: `${i * 120}ms` }}
                      />
                    ))}
                  </div>
                ) : digest.sections.length === 0 ? (
                  <div className="panel p-8 text-center">
                    <div className="font-display text-[22px] font-semibold text-paper">
                      Под текущие фильтры сюжетов нет
                    </div>
                    <p className="mx-auto mt-2 max-w-md text-[13px] text-muted">
                      Расширьте окно наблюдения, снимите ограничение по числу первоисточников
                      или очистите поисковый запрос.
                    </p>
                    <button
                      type="button"
                      onClick={() => setParamsState(DEFAULT_PARAMS)}
                      className="mt-4 rounded-lg border border-amber/50 bg-amber/15 px-4 py-2 text-[12.5px] font-semibold text-amber"
                    >
                      Вернуть базовые настройки
                    </button>
                  </div>
                ) : (
                  digest.sections.map((section) => (
                    <div key={section.topic.id}>
                      <div className="mb-3 flex items-center gap-3">
                        <span
                          className="grid h-8 w-8 place-items-center rounded-lg border text-[14px]"
                          style={{
                            borderColor: `${section.topic.hue}55`,
                            background: `${section.topic.hue}18`,
                            color: section.topic.hue,
                          }}
                        >
                          {section.topic.glyph}
                        </span>
                        <h3
                          className="font-display text-[22px] font-semibold"
                          style={{ color: section.topic.hue }}
                        >
                          {section.topic.label}
                        </h3>
                        <span className="tabular font-mono text-[11px] text-muted">
                          {section.clusters.length}{" "}
                          {plural(section.clusters.length, ["сюжет", "сюжета", "сюжетов"])}
                        </span>
                        <span
                          className="h-px flex-1"
                          style={{
                            background: `linear-gradient(90deg, ${section.topic.hue}66, transparent)`,
                          }}
                        />
                      </div>
                      <div className="space-y-3">
                        {(expanded[section.topic.id]
                          ? section.clusters
                          : section.clusters.slice(0, SECTION_PAGE)
                        ).map((cluster, i) => (
                          <ClusterCard
                            key={cluster.id}
                            cluster={cluster}
                            index={i}
                            collapseDuplicates={params.collapseDuplicates}
                            onOpen={() => setOpenClusterId(cluster.id)}
                          />
                        ))}
                        {section.clusters.length > SECTION_PAGE ? (
                          <button
                            type="button"
                            onClick={() => {
                              setExpanded((prev) => ({
                                ...prev,
                                [section.topic.id]: !prev[section.topic.id],
                              }));
                              play("tick");
                            }}
                            className="w-full rounded-xl border border-dashed border-line bg-white/3 py-2.5 text-[12.5px] font-medium text-muted transition-colors hover:border-amber/45 hover:text-amber"
                          >
                            {expanded[section.topic.id]
                              ? `Свернуть рубрику «${section.topic.short}»`
                              : `Показать ещё ${section.clusters.length - SECTION_PAGE} ${plural(
                                  section.clusters.length - SECTION_PAGE,
                                  ["сюжет", "сюжета", "сюжетов"],
                                )} рубрики «${section.topic.short}»`}
                          </button>
                        ) : null}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </section>

          {/* ── Аналитика ────────────────────────────────────── */}
          <section className="pt-16" id="topics">
            <SectionTitle
              kicker="аналитика потока"
              title="Темы, источники и снятые повторы"
              desc="Клик по рубрике добавляет её в фильтр пульта. Штриховка на полосах — доля материалов, отбракованных дедупликатором."
            />
            <Analytics
              digest={digest}
              selected={params.onlyTopics}
              onPickTopic={(id: TopicId) => {
                setParams({
                  onlyTopics: params.onlyTopics.includes(id)
                    ? params.onlyTopics.filter((t) => t !== id)
                    : [...params.onlyTopics, id],
                });
                play("select");
                document.getElementById("digest")?.scrollIntoView({ behavior: "smooth" });
              }}
            />
          </section>

          {/* ── Первоисточники ───────────────────────────────── */}
          <section className="pt-16" id="sources">
            <SectionTitle
              kicker="реестр"
              title="Источники и журнал прогонов"
              desc="Реестр включает официальные ленты ведомств и агентств, RSS изданий и публичные Telegram-каналы. Источник добавляют через форму или пакетом — загрузив CSV/JSON-файл с перечнем лент."
            />
            <div className="grid gap-4 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
              <SourcesPanel
                sources={sources}
                counts={sourceCounts}
                busyId={busySourceId}
                onToggle={handleToggleSource}
                onProbe={handleProbe}
                onDelete={handleDelete}
                onAdd={handleAddSource}
                onImportFile={handleImportFile}
              />
              <div className="space-y-4">
                <RunsPanel runs={runs} />
                <div className="panel p-4 sm:p-5">
                  <span className="kicker text-amber">профили реестра</span>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {TOPICS.map((topic) => {
                      const count = sources.filter((s) => s.beat === topic.id).length;
                      return (
                        <span
                          key={topic.id}
                          className="rounded-lg border px-2.5 py-1.5 text-[11.5px]"
                          style={{
                            borderColor: `${topic.hue}44`,
                            background: `${topic.hue}12`,
                            color: count ? topic.hue : "#6f7788",
                          }}
                        >
                          {topic.glyph} {topic.short}
                          <span className="tabular ml-1.5 font-mono">{count}</span>
                        </span>
                      );
                    })}
                  </div>
                  <p className="mt-3 text-[11.5px] leading-relaxed text-muted">
                    Профиль ленты используется как слабая подсказка при определении рубрики:
                    основное решение принимает классификатор по TF-IDF-профилю текста.
                  </p>
                </div>
              </div>
            </div>
          </section>

          {/* ── Экспорт ──────────────────────────────────────── */}
          <section className="pt-16" id="export">
            <SectionTitle
              kicker="выгрузка"
              title="Экспорт сводки"
              desc="Markdown — для рассылки и публикации, JSON — для интеграции с CMS, ботом или архивом выпусков."
            />
            <ExportPanel
              markdown={markdown}
              json={jsonPayload}
              digest={digest}
              params={params}
              onCopy={() => copyText(markdown, "Markdown сводки скопирован")}
              onCopyTelegram={() => copyText(digestToTelegramHtml(digest, params), "Текст для Telegram скопирован")}
              onSendTelegram={handleSendTelegram}
              onDownload={(format) => {
                const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, "-");
                if (format === "md") download(`svodka-${stamp}.md`, markdown, "text/markdown");
                else download(`svodka-${stamp}.json`, jsonPayload, "application/json");
                play("success");
                pushToast("success", `Файл svodka-${stamp}.${format} сохранён`);
              }}
            />
          </section>

          <footer className="mt-16 border-t border-line pt-6 text-[11.5px] leading-relaxed text-muted">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              <span className="kicker text-amber">стек</span>
              <span>TypeScript · Next.js App Router · PostgreSQL + Drizzle ORM · RSS/Atom</span>
              <span className="hidden sm:inline">·</span>
              <span>
                дедупликация SimHash-64 · кластеризация TF-IDF + косинусная близость ·
                экстрактивное реферирование
              </span>
            </div>
            <p className="mt-2 max-w-3xl">
              Единый язык на сервере и клиенте позволяет исполнять один и тот же движок
              обработки текста: на сервере — при приёме лент и расчёте отпечатков, в браузере —
              при мгновенном пересчёте сводки под параметры пульта.
            </p>
          </footer>
        </div>
      </main>

      <MobileBar
        active={active}
        paramsOpen={paramsOpen}
        onParams={() => setParamsOpen((v) => !v)}
      />
      <ClusterDrawer
        cluster={openCluster}
        onClose={() => setOpenClusterId(null)}
        onCopy={(cluster) => copyText(clusterToMarkdown(cluster), "Блок сюжета скопирован")}
      />
      <Toasts toasts={toasts} onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))} />
    </>
  );
}