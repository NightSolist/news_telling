"use client";

import type { DigestResult, EngineParams } from "@/lib/pipeline";
import { plural } from "@/lib/format";

export function ExportPanel({
  markdown,
  json,
  digest,
  params,
  onCopy,
  onCopyTelegram,
  onSendTelegram,
  onDownload,
}: {
  markdown: string;
  json: string;
  digest: DigestResult;
  params: EngineParams;
  onCopy: () => void;
  onCopyTelegram: () => void;
  onSendTelegram: () => void;
  onDownload: (format: "md" | "json") => void;
}) {
  const bytes = new Blob([markdown]).size;

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)]">
      <div className="panel p-4 sm:p-5">
        <span className="kicker text-emerald">выгрузка выпуска</span>
        <h3 className="mt-1 font-display text-[22px] font-semibold text-paper">
          Забрать сводку в работу
        </h3>
        <p className="mt-2 text-[13px] leading-relaxed text-body">
          Выпуск формируется в текущих настройках пульта: окно {params.windowHours} ч,
          порог дедупликации {params.dedupHamming} бит, порог склейки{" "}
          {params.clusterThreshold.toFixed(2)}, реферат в {params.summarySentences}{" "}
          {plural(params.summarySentences, ["предложение", "предложения", "предложений"])}.
          В файле сохраняются ссылки на всех производителей новости.
        </p>

        <dl className="mt-4 grid grid-cols-2 gap-2.5">
          {[
            { k: "рубрик", v: digest.totals.topics, c: "#f5a524" },
            { k: "сюжетов", v: digest.totals.clusters, c: "#f4efe4" },
            { k: "ссылок на источники", v: digest.clusters.reduce((s, c) => s + c.members.length, 0), c: "#22d3ee" },
            { k: "объём markdown", v: `${(bytes / 1024).toFixed(1)} КБ`, c: "#a3e635" },
          ].map((item) => (
            <div key={item.k} className="panel-flat px-3 py-2.5">
              <div className="tabular font-display text-[21px] leading-none font-semibold" style={{ color: item.c }}>
                {item.v}
              </div>
              <div className="kicker mt-1">{item.k}</div>
            </div>
          ))}
        </dl>

        <div className="mt-4 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={onCopy}
            className="rounded-lg border border-emerald/50 bg-emerald/15 px-4 py-2 text-[12.5px] font-semibold text-emerald transition-colors hover:bg-emerald/25"
          >
            Скопировать markdown
          </button>
          <button
            type="button"
            onClick={onSendTelegram}
            className="rounded-lg border border-cyan/50 bg-cyan/15 px-4 py-2 text-[12.5px] font-semibold text-cyan transition-colors hover:bg-cyan/25"
          >
            ✈ Отправить в Telegram
          </button>
          <button
            type="button"
            onClick={onCopyTelegram}
            className="rounded-lg border border-line bg-white/5 px-4 py-2 text-[12.5px] font-medium text-body transition-colors hover:border-line-strong hover:text-paper"
          >
            Копировать для Telegram
          </button>
          <button
            type="button"
            onClick={() => onDownload("md")}
            className="rounded-lg border border-line bg-white/5 px-4 py-2 text-[12.5px] font-medium text-body transition-colors hover:border-line-strong hover:text-paper"
          >
            Скачать .md
          </button>
          <button
            type="button"
            onClick={() => onDownload("json")}
            className="rounded-lg border border-line bg-white/5 px-4 py-2 text-[12.5px] font-medium text-body transition-colors hover:border-line-strong hover:text-paper"
          >
            Скачать .json
          </button>
        </div>
        <p className="mt-3 text-[11px] leading-relaxed text-muted">
          JSON содержит полную структуру: сюжеты, участников, снятые дубли и параметры
          прогона — пригодно для передачи в CMS или бот-рассылку. Отправка в Telegram
          требует на сервере TELEGRAM_BOT_TOKEN и TELEGRAM_CHAT_ID; без них работает
          копирование готового текста.
        </p>
      </div>

      <div className="panel overflow-hidden">
        <div className="flex items-center justify-between border-b border-line px-4 py-2.5">
          <span className="kicker">предпросмотр · digest.md</span>
          <span className="tabular font-mono text-[10.5px] text-muted">
            {markdown.split("\n").length} строк · {json.length.toLocaleString("ru-RU")} симв. JSON
          </span>
        </div>
        <pre className="max-h-[420px] overflow-auto px-4 py-3.5 font-mono text-[11.5px] leading-relaxed whitespace-pre-wrap text-body/90">
          {markdown}
        </pre>
      </div>
    </div>
  );
}