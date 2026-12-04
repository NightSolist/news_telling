"use client";

import { useRef, useState } from "react";
import type { SourceView } from "@/lib/clientTypes";
import { TOPICS, TOPIC_MAP, type TopicId } from "@/lib/topics";
import { download, timeAgo } from "@/lib/format";
import { play } from "@/lib/sound";
import {
  CSV_TEMPLATE,
  importSummary,
  parseSourcesFile,
  type ImportSourceItem,
  type ParsedImportRow,
} from "@/lib/sourceImport";

const STATUS: Record<string, { label: string; hue: string }> = {
  ok: { label: "лента отвечает", hue: "#10b981" },
  error: { label: "недоступна", hue: "#ff4d3d" },
  idle: { label: "не опрошена", hue: "#8a92a6" },
};

export function SourcesPanel({
  sources,
  counts,
  busyId,
  onToggle,
  onProbe,
  onDelete,
  onAdd,
  onImportFile,
}: {
  sources: SourceView[];
  counts: Record<string, number>;
  busyId: number | null;
  onToggle: (source: SourceView) => void;
  onProbe: (source: SourceView) => void;
  onDelete: (source: SourceView) => void;
  onAdd: (payload: { name: string; org: string; feedUrl: string; siteUrl: string; beat: string; lang: string; kind: string }) => Promise<boolean>;
  onImportFile: (items: ImportSourceItem[]) => Promise<{ imported: number; skipped: number }>;
}) {
  const [importRows, setImportRows] = useState<ParsedImportRow[] | null>(null);
  const [importName, setImportName] = useState("");
  const [importing, setImporting] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const readAndParse = (file: File) => {
    if (file.size > 1024 * 1024) {
      setImportRows([{ line: 0, raw: "", status: "error", error: "Файл больше 1 МБ" }]);
      setImportName(file.name);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const bytes = new Uint8Array(reader.result as ArrayBuffer);
        let text = new TextDecoder("utf-8").decode(bytes);
        // Excel на русской Windows сохраняет «CSV» в windows-1251:
        // если UTF-8-разбор дал кучу � — пробуем windows-1251.
        const bad = (text.match(/�/g) ?? []).length;
        if (bad > 0 && bad * 500 > text.length) {
          try {
            const alt = new TextDecoder("windows-1251").decode(bytes);
            if (!alt.includes("�")) text = alt;
          } catch {
            // windows-1251 не поддержан браузером — оставляем UTF-8.
          }
        }
        const rows = parseSourcesFile(file.name, text);
        setImportRows(rows);
        setImportName(file.name);
        play(rows.some((r) => r.status === "ok") ? "success" : "alert");

      } catch (error) {
        setImportRows([
          {
            line: 0,
            raw: "",
            status: "error",
            error: error instanceof Error ? error.message : "Не удалось разобрать файл",
          },
        ]);
        setImportName(file.name);
        play("alert");
      }
    };
    reader.onerror = () => {
      setImportRows([{ line: 0, raw: "", status: "error", error: "Не удалось прочитать файл" }]);
      setImportName(file.name);
    };
    reader.readAsArrayBuffer(file);
  };

  const doImport = async () => {
    if (!importRows) return;
    const { items } = importSummary(importRows);
    if (!items.length) return;
    setImporting(true);
    await onImportFile(items);
    setImporting(false);
    setImportRows(null);
    setImportName("");
    if (fileRef.current) fileRef.current.value = "";
  };

  const [form, setForm] = useState({
    name: "",
    org: "",
    feedUrl: "",
    siteUrl: "",
    beat: "world",
    lang: "ru",
    kind: "rss",
  });
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const ok = await onAdd({
      name: form.name.trim(),
      org: form.org.trim() || "Пресс-служба",
      feedUrl: form.feedUrl.trim(),
      siteUrl: form.siteUrl.trim(),
      beat: form.beat,
      lang: form.lang,
      kind: form.kind,
    });
    setSaving(false);
    if (ok) {
      setForm({ name: "", org: "", feedUrl: "", siteUrl: "", beat: "world", lang: "ru", kind: "rss" });
      setOpen(false);
    }
  };

  const active = sources.filter((s) => s.enabled).length;

  return (
    <div className="panel overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line bg-gradient-to-r from-cyan/10 to-transparent px-4 py-3.5 sm:px-5">
        <div>
          <span className="kicker text-cyan">реестр источников</span>
          <h3 className="font-display text-[19px] font-semibold text-paper">
            {sources.length} источников · {active} активных
          </h3>
          <p className="mt-0.5 text-[11.5px] text-muted">
            RSS/Atom-ленты и публичные Telegram-каналы (читаются через t.me/s без авторизации).
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setOpen((v) => !v);
            play("tick");
          }}
          className="rounded-lg border border-cyan/45 bg-cyan/12 px-3 py-1.5 text-[12px] font-semibold text-cyan transition-colors hover:bg-cyan/22"
        >
          {open ? "Свернуть форму" : "+ Добавить первоисточник"}
        </button>
      </div>

      {open ? (
        <form onSubmit={submit} className="grid gap-3 border-b border-line bg-ink-950/60 px-4 py-4 sm:grid-cols-2 sm:px-5">
          <label className="block">
            <span className="kicker">название организации</span>
            <input
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="Росгидромет"
              className="mt-1.5 w-full rounded-lg border border-line bg-ink-900/80 px-3 py-2 text-[13px] text-paper placeholder:text-muted/60 focus:border-amber/60 focus:outline-none"
            />
          </label>
          <label className="block">
            <span className="kicker">подразделение</span>
            <input
              value={form.org}
              onChange={(e) => setForm({ ...form, org: e.target.value })}
              placeholder="Пресс-служба"
              className="mt-1.5 w-full rounded-lg border border-line bg-ink-900/80 px-3 py-2 text-[13px] text-paper placeholder:text-muted/60 focus:border-amber/60 focus:outline-none"
            />
          </label>
          <label className="block">
            <span className="kicker">тип источника</span>
            <select
              value={form.kind}
              onChange={(e) => setForm({ ...form, kind: e.target.value })}
              className="mt-1.5 w-full rounded-lg border border-line bg-ink-900/80 px-3 py-2 text-[12.5px] text-paper focus:border-amber/60 focus:outline-none"
            >
              <option value="rss" className="bg-ink-900">RSS / Atom-лента</option>
              <option value="telegram" className="bg-ink-900">Telegram-канал</option>
            </select>
          </label>
          <label className="block">
            <span className="kicker">{form.kind === "telegram" ? "канал (@username или t.me/…)" : "URL RSS/Atom-ленты"}</span>
            <input
              required
              type={form.kind === "telegram" ? "text" : "url"}
              value={form.feedUrl}
              onChange={(e) => setForm({ ...form, feedUrl: e.target.value })}
              placeholder={form.kind === "telegram" ? "@rian_ru" : "https://example.org/rss/news.xml"}
              className="mt-1.5 w-full rounded-lg border border-line bg-ink-900/80 px-3 py-2 font-mono text-[12.5px] text-paper placeholder:text-muted/60 focus:border-amber/60 focus:outline-none"
            />
          </label>
          <label className="block">
            <span className="kicker">сайт</span>
            <input
              type="url"
              value={form.siteUrl}
              onChange={(e) => setForm({ ...form, siteUrl: e.target.value })}
              placeholder="https://example.org"
              className="mt-1.5 w-full rounded-lg border border-line bg-ink-900/80 px-3 py-2 font-mono text-[12.5px] text-paper placeholder:text-muted/60 focus:border-amber/60 focus:outline-none"
            />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="kicker">профиль</span>
              <select
                value={form.beat}
                onChange={(e) => setForm({ ...form, beat: e.target.value })}
                className="mt-1.5 w-full rounded-lg border border-line bg-ink-900/80 px-3 py-2 text-[12.5px] text-paper focus:border-amber/60 focus:outline-none"
              >
                {TOPICS.map((t) => (
                  <option key={t.id} value={t.id} className="bg-ink-900">
                    {t.short}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="kicker">язык</span>
              <select
                value={form.lang}
                onChange={(e) => setForm({ ...form, lang: e.target.value })}
                className="mt-1.5 w-full rounded-lg border border-line bg-ink-900/80 px-3 py-2 text-[12.5px] text-paper focus:border-amber/60 focus:outline-none"
              >
                <option value="ru" className="bg-ink-900">RU</option>
                <option value="en" className="bg-ink-900">EN</option>
              </select>
            </label>
          </div>
          <div className="flex gap-2 sm:col-span-2">
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg border border-emerald/50 bg-emerald/15 px-4 py-2 text-[12.5px] font-semibold text-emerald transition-colors hover:bg-emerald/25 disabled:opacity-60"
            >
              {saving ? "Сохраняем…" : "Добавить в реестр"}
            </button>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded-lg border border-line px-4 py-2 text-[12.5px] text-muted transition-colors hover:text-paper"
            >
              Отмена
            </button>
          </div>
        </form>
      ) : null}

      {/* ── Загрузка файла первоисточников ─────────────────────── */}
      <div className="border-b border-line bg-ink-950/40 px-4 py-3.5 sm:px-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="kicker">пакетный импорт</span>
            <div className="text-[12.5px] font-medium text-body">
              Загрузить файл источников (CSV, JSON или список ссылок)
            </div>
          </div>
          <button
            type="button"
            onClick={() => download("sources-template.csv", CSV_TEMPLATE, "text/csv")}
            className="rounded-lg border border-line px-3 py-1.5 text-[11.5px] font-medium text-muted transition-colors hover:border-line-strong hover:text-paper"
          >
            Скачать шаблон CSV
          </button>
        </div>

        {importRows ? (
          <div className="mt-3 rounded-xl border border-line bg-ink-950/60">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-line px-3.5 py-2.5">
              <span className="font-mono text-[11.5px] text-paper">{importName}</span>
              {(() => {
                const sum = importSummary(importRows);
                return (
                  <>
                    <span className="text-[11px] text-emerald">{sum.valid} валидных</span>
                    {sum.invalid > 0 ? (
                      <span className="text-[11px] text-wire">{sum.invalid} с ошибками</span>
                    ) : null}
                  </>
                );
              })()}
              <div className="ml-auto flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setImportRows(null);
                    setImportName("");
                    if (fileRef.current) fileRef.current.value = "";
                  }}
                  className="rounded-md border border-line px-2.5 py-1 text-[11.5px] text-muted hover:text-paper"
                >
                  Отмена
                </button>
                <button
                  type="button"
                  disabled={importing || !importRows.some((r) => r.status === "ok")}
                  onClick={() => void doImport()}
                  className="rounded-md border border-emerald/50 bg-emerald/15 px-3 py-1 text-[11.5px] font-semibold text-emerald transition-colors hover:bg-emerald/25 disabled:opacity-50"
                >
                  {importing ? "Импортируем…" : "Импортировать"}
                </button>
              </div>
            </div>
            <ul className="max-h-[190px] divide-y divide-[color:var(--color-line)] overflow-y-auto">
              {importRows.slice(0, 60).map((row) => (
                <li
                  key={row.line}
                  className="flex items-center gap-2.5 px-3.5 py-1.5 text-[11.5px]"
                >
                  <span
                    className={`grid h-4 w-4 shrink-0 place-items-center rounded-full text-[9px] font-bold ${
                      row.status === "ok"
                        ? "bg-emerald/20 text-emerald"
                        : "bg-wire/20 text-wire"
                    }`}
                  >
                    {row.status === "ok" ? "✓" : "!"}
                  </span>
                  {row.status === "ok" && row.item ? (
                    <span className="min-w-0 flex-1">
                      <span className="text-paper">{row.item.name}</span>
                      <span className="mx-1.5 text-muted">
                        · {row.item.kind === "telegram" ? "TG" : "RSS"} · {row.item.beat}
                      </span>
                      <span className="font-mono text-[10.5px] text-muted">
                        {row.item.feedUrl}
                      </span>
                    </span>
                  ) : (
                    <span className="min-w-0 flex-1">
                      <span className="text-wire">{row.error ?? "Ошибка"}</span>
                      {row.raw ? (
                        <span className="ml-2 font-mono text-[10px] text-muted/70">
                          {row.raw.slice(0, 60)}
                        </span>
                      ) : null}
                    </span>
                  )}
                </li>
              ))}
              {importRows.length > 60 ? (
                <li className="px-3.5 py-1.5 text-[11px] text-muted">
                  …и ещё {importRows.length - 60}
                </li>
              ) : null}
            </ul>
          </div>
        ) : (
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragOver(false);
              const file = e.dataTransfer.files?.[0];
              if (file) readAndParse(file);
            }}
            onClick={() => fileRef.current?.click()}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") fileRef.current?.click();
            }}
            className={`mt-3 flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed px-4 py-5 text-center transition-colors ${
              dragOver
                ? "border-amber bg-amber/10"
                : "border-line bg-ink-950/40 hover:border-amber/50 hover:bg-amber/5"
            }`}
          >
            <svg viewBox="0 0 24 24" className="h-6 w-6 text-amber" fill="none" stroke="currentColor" strokeWidth="1.7">
              <path d="M12 16V4m0 0 4 4m-4-4-4 4" strokeLinecap="round" strokeLinejoin="round" />
              <path d="M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3" strokeLinecap="round" />
            </svg>
            <div className="text-[12.5px] font-medium text-paper">
              Перетащите файл сюда или нажмите для выбора
            </div>
            <div className="text-[11px] text-muted">
              CSV с колонками name, kind, feed_url, site_url, beat, lang, org · или по одному URL на строку
            </div>
          </div>
        )}
        <input
          ref={fileRef}
          type="file"
          accept=".csv,.tsv,.json,.txt,.text,text/csv,application/json,text/plain"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) readAndParse(file);
          }}
        />
      </div>

      <div className="max-h-[560px] overflow-y-auto">
        <div className="divide-y divide-[color:var(--color-line)] md:hidden">
          {sources.map((source) => {
            const topic = TOPIC_MAP[(source.beat as TopicId) in TOPIC_MAP ? (source.beat as TopicId) : "world"];
            const status = STATUS[source.lastStatus] ?? STATUS.idle;
            const busy = busyId === source.id;
            return (
              <div key={source.id} className="px-4 py-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className={`text-[13px] leading-tight font-semibold ${source.enabled ? "text-paper" : "text-muted line-through"}`}>
                      {source.name}
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                      <span
                        className="rounded border px-1.5 py-0.5 font-mono text-[9px] uppercase"
                        style={{
                          borderColor: source.kind === "telegram" ? "#22d3ee88" : "#f5a52466",
                          color: source.kind === "telegram" ? "#22d3ee" : "#f5a524",
                        }}
                      >
                        {source.kind === "telegram" ? "TG" : "RSS"}
                      </span>
                      <span className="rounded border px-1.5 py-0.5 font-mono text-[9px] uppercase" style={{ borderColor: `${topic.hue}55`, color: topic.hue }}>
                        {topic.short}
                      </span>
                      <span className="text-[10.5px] text-muted">{source.lang.toUpperCase()} · в корпусе: {counts[source.key] ?? 0}</span>
                    </div>
                    <div className="mt-1 flex items-center gap-1.5 text-[11px]" style={{ color: status.hue }}>
                      <span className={`h-1.5 w-1.5 rounded-full ${busy ? "pulse-dot" : ""}`} style={{ background: status.hue }} />
                      {busy ? "опрос…" : status.label}
                      {source.lastFetchedAt ? <span className="text-muted">· {timeAgo(source.lastFetchedAt)}</span> : null}
                    </div>
                  </div>
                  <div className="flex shrink-0 gap-1.5">
                    <button
                      type="button"
                      onClick={() => onToggle(source)}
                      aria-label={source.enabled ? "Отключить" : "Включить"}
                      className="grid h-9 w-9 place-items-center rounded-lg border border-line"
                      style={{
                        borderColor: source.enabled ? topic.hue : "rgba(255,255,255,0.18)",
                        background: source.enabled ? `${topic.hue}25` : "rgba(255,255,255,0.05)",
                      }}
                    >
                      <span className="h-2.5 w-2.5 rounded-full" style={{ background: source.enabled ? topic.hue : "#7e879b" }} />
                    </button>
                    <button
                      type="button"
                      onClick={() => onProbe(source)}
                      disabled={busy}
                      aria-label="Проверить ленту"
                      className="grid h-9 w-9 place-items-center rounded-lg border border-line text-muted"
                    >
                      <svg viewBox="0 0 24 24" className={`h-4 w-4 ${busy ? "spin-slow" : ""}`} fill="none" stroke="currentColor" strokeWidth="1.9">
                        <path d="M20 11a8 8 0 1 0-2.3 6.3" strokeLinecap="round" />
                        <path d="M20 4v6h-6" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDelete(source)}
                      aria-label="Удалить"
                      className="grid h-9 w-9 place-items-center rounded-lg border border-line text-muted"
                    >
                      <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8">
                        <path d="M4 7h16M9 7V5h6v2M6 7l1 13h10l1-13" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
        <table className="hidden w-full border-collapse text-left md:table">
          <thead className="sticky top-0 z-10 bg-ink-900/95 backdrop-blur">
            <tr className="kicker">
              <th className="px-4 py-2.5 font-normal sm:px-5">источник</th>
              <th className="hidden px-3 py-2.5 font-normal md:table-cell">лента</th>
              <th className="px-3 py-2.5 font-normal">статус</th>
              <th className="px-3 py-2.5 text-right font-normal">в корпусе</th>
              <th className="px-4 py-2.5 text-right font-normal sm:px-5">действия</th>
            </tr>
          </thead>
          <tbody>
            {sources.map((source) => {
              const topic = TOPIC_MAP[(source.beat as TopicId) in TOPIC_MAP ? (source.beat as TopicId) : "world"];
              const status = STATUS[source.lastStatus] ?? STATUS.idle;
              const busy = busyId === source.id;
              return (
                <tr
                  key={source.id}
                  className="border-t border-line align-top transition-colors hover:bg-white/3"
                >
                  <td className="px-4 py-3 sm:px-5">
                    <div className="flex items-start gap-2.5">
                      <button
                        type="button"
                        role="switch"
                        aria-checked={source.enabled}
                        onClick={() => onToggle(source)}
                        title={source.enabled ? "Отключить источник" : "Включить источник"}
                        className="mt-1 h-[18px] w-[32px] shrink-0 rounded-full border transition-colors"
                        style={{
                          borderColor: source.enabled ? topic.hue : "rgba(255,255,255,0.18)",
                          background: source.enabled ? `${topic.hue}30` : "rgba(255,255,255,0.05)",
                        }}
                      >
                        <span
                          className="block h-[12px] w-[12px] rounded-full transition-all duration-200"
                          style={{
                            marginLeft: source.enabled ? "17px" : "3px",
                            background: source.enabled ? topic.hue : "#7e879b",
                          }}
                        />
                      </button>
                      <div className="min-w-0">
                        <div
                          className={`text-[13px] leading-tight font-semibold ${
                            source.enabled ? "text-paper" : "text-muted line-through"
                          }`}
                        >
                          {source.name}
                        </div>
                        <div className="text-[11px] text-muted">{source.org}</div>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5">
                          <span
                            className="rounded border px-1.5 py-0.5 font-mono text-[9.5px] uppercase"
                            style={{
                              borderColor: source.kind === "telegram" ? "#22d3ee88" : "#f5a52466",
                              color: source.kind === "telegram" ? "#22d3ee" : "#f5a524",
                            }}
                          >
                            {source.kind === "telegram" ? "TG" : "RSS"}
                          </span>
                          <span
                            className="rounded border px-1.5 py-0.5 font-mono text-[9.5px] uppercase"
                            style={{ borderColor: `${topic.hue}55`, color: topic.hue }}
                          >
                            {topic.short}
                          </span>
                          <span className="rounded border border-line px-1.5 py-0.5 font-mono text-[9.5px] text-muted uppercase">
                            {source.lang}
                          </span>
                          <span className="text-[10.5px] text-muted">{source.tier}</span>
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="hidden max-w-[240px] px-3 py-3 md:table-cell">
                    <a
                      href={source.feedUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="block truncate font-mono text-[11px] text-muted transition-colors hover:text-cyan"
                      title={source.feedUrl}
                    >
                      {source.kind === "telegram" ? source.handle || source.feedUrl : source.feedUrl.replace(/^https?:\/\//, "")}
                    </a>
                  </td>
                  <td className="px-3 py-3">
                    <span
                      className="inline-flex items-center gap-1.5 text-[11.5px]"
                      style={{ color: status.hue }}
                    >
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${busy ? "pulse-dot" : ""}`}
                        style={{ background: status.hue }}
                      />
                      {busy ? "опрос…" : status.label}
                    </span>
                    {source.lastError ? (
                      <div className="mt-0.5 max-w-[180px] truncate text-[10.5px] text-wire/70" title={source.lastError}>
                        {source.lastError}
                      </div>
                    ) : source.lastFetchedAt ? (
                      <div className="text-[10.5px] text-muted">
                        {timeAgo(source.lastFetchedAt)}
                        {source.lastLatencyMs ? ` · ${source.lastLatencyMs} мс` : ""}
                      </div>
                    ) : null}
                  </td>
                  <td className="tabular px-3 py-3 text-right font-mono text-[12.5px] text-paper">
                    {counts[source.key] ?? 0}
                  </td>
                  <td className="px-4 py-3 text-right sm:px-5">
                    <div className="flex justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => onProbe(source)}
                        disabled={busy}
                        title="Проверить ленту"
                        className="grid h-7 w-7 place-items-center rounded-md border border-line text-muted transition-colors hover:border-cyan/50 hover:text-cyan disabled:opacity-50"
                      >
                        <svg viewBox="0 0 24 24" className={`h-3.5 w-3.5 ${busy ? "spin-slow" : ""}`} fill="none" stroke="currentColor" strokeWidth="1.9">
                          <path d="M20 11a8 8 0 1 0-2.3 6.3" strokeLinecap="round" />
                          <path d="M20 4v6h-6" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                      </button>
                      <button
                        type="button"
                        onClick={() => onDelete(source)}
                        title="Удалить из реестра"
                        className="grid h-7 w-7 place-items-center rounded-md border border-line text-muted transition-colors hover:border-wire/50 hover:text-wire"
                      >
                        <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="1.8">
                          <path d="M4 7h16M9 7V5h6v2M6 7l1 13h10l1-13" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}