"use client";

import { useEffect, useState } from "react";
import { clockTime } from "@/lib/format";

const LINKS = [
  { id: "digest", label: "Сводка" },
  { id: "pipeline", label: "Конвейер" },
  { id: "topics", label: "Аналитика" },
  { id: "sources", label: "Первоисточники" },
  { id: "export", label: "Экспорт" },
];

export function TopBar({
  active,
  muted,
  onToggleMute,
  onRefresh,
  refreshing,
  lastRunAt,
  clusterCount,
}: {
  active: string;
  muted: boolean;
  onToggleMute: () => void;
  onRefresh: () => void;
  refreshing: boolean;
  lastRunAt: string | null;
  clusterCount: number;
}) {
  const [scrolled, setScrolled] = useState(false);
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    const timer = setInterval(() => setNow(new Date()), 15000);
    return () => {
      window.removeEventListener("scroll", onScroll);
      clearInterval(timer);
    };
  }, []);

  return (
    <header
      className={`fixed inset-x-0 top-0 z-50 transition-all duration-300 ${
        scrolled
          ? "border-b border-line bg-ink-950/88 backdrop-blur-xl shadow-[0_16px_40px_-30px_rgba(0,0,0,1)]"
          : "border-b border-transparent bg-gradient-to-b from-ink-950/90 to-transparent"
      }`}
    >
      <div className="mx-auto flex h-[56px] max-w-[1500px] items-center gap-2 px-3 sm:h-[62px] sm:gap-3 sm:px-6">
        <a href="#digest" className="group flex shrink-0 items-center gap-2.5">
          <span className="relative grid h-9 w-9 place-items-center rounded-[10px] border border-amber/45 bg-gradient-to-br from-amber/25 to-wire/10">
            <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none">
              <path
                d="M2 12h3.2l2.1-6.4 3.1 13.2 2.6-9.3 2 5.2 1.6-2.7H22"
                stroke="#f5a524"
                strokeWidth="1.7"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            <span className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-wire pulse-dot" />
          </span>
          <span className="leading-none">
            <span className="block font-display text-[17px] font-semibold tracking-tight text-paper">
              СВОДКА
            </span>
            <span className="kicker block text-[9px]">wire desk · первоисточники</span>
          </span>
        </a>

        <nav className="ml-2 hidden items-center gap-0.5 lg:flex">
          {LINKS.map((link) => (
            <a
              key={link.id}
              href={`#${link.id}`}
              className={`relative rounded-md px-3 py-2 text-[12.5px] font-medium transition-colors ${
                active === link.id ? "text-paper" : "text-muted hover:text-paper"
              }`}
            >
              {link.label}
              <span
                className={`absolute inset-x-2.5 -bottom-[1px] h-[2px] rounded-full bg-amber transition-all duration-300 ${
                  active === link.id ? "opacity-100" : "opacity-0"
                }`}
              />
            </a>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-2">
          <div className="hidden items-center gap-2 rounded-lg border border-line bg-ink-900/70 px-2.5 py-1.5 md:flex">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald pulse-dot" />
            <span className="tabular font-mono text-[11px] text-muted">
              {clockTime(now)} · сюжетов{" "}
              <span className="font-semibold text-paper">{clusterCount}</span>
            </span>
          </div>

          <button
            type="button"
            onClick={onToggleMute}
            title={muted ? "Включить звук телетайпа" : "Выключить звук"}
            aria-pressed={!muted}
            className={`grid h-9 w-9 place-items-center rounded-lg border transition-colors ${
              muted
                ? "border-line bg-ink-900/60 text-muted hover:text-paper"
                : "border-cyan/45 bg-cyan/10 text-cyan"
            }`}
          >
            {muted ? (
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8">
                <path d="M11 5 6 9H3v6h3l5 4V5Z" strokeLinejoin="round" />
                <path d="m16 9 5 6M21 9l-5 6" strokeLinecap="round" />
              </svg>
            ) : (
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8">
                <path d="M11 5 6 9H3v6h3l5 4V5Z" strokeLinejoin="round" />
                <path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13" strokeLinecap="round" />
              </svg>
            )}
          </button>

          <button
            type="button"
            onClick={onRefresh}
            disabled={refreshing}
            className="group relative flex h-10 items-center gap-2 overflow-hidden rounded-lg border border-amber/50 bg-gradient-to-b from-amber/25 to-amber-deep/20 px-3 text-[12.5px] font-semibold text-amber transition-all hover:border-amber hover:from-amber/35 disabled:opacity-70 sm:h-9 sm:px-4"
          >
            <svg
              viewBox="0 0 24 24"
              className={`h-4 w-4 ${refreshing ? "spin-slow" : ""}`}
              fill="none"
              stroke="currentColor"
              strokeWidth="1.9"
            >
              <path d="M20 11a8 8 0 1 0-2.3 6.3" strokeLinecap="round" />
              <path d="M20 4v6h-6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <span className="hidden sm:inline">
              {refreshing ? "Опрос лент…" : "Обновить ленты"}
            </span>
            <span className="sm:hidden">{refreshing ? "…" : "Обновить"}</span>
          </button>
        </div>
      </div>

      <div className="mx-auto flex max-w-[1500px] items-center justify-between px-4 pb-1 sm:px-6">
        <span className="kicker hidden text-[9px] sm:block">
          последний обход: {lastRunAt ? clockTime(lastRunAt) : "нет данных"}
        </span>
        <nav className="flex w-full items-center gap-1 overflow-x-auto pb-1.5 lg:hidden [&::-webkit-scrollbar]:h-0">
          {LINKS.map((link) => (
            <a
              key={link.id}
              href={`#${link.id}`}
              className={`whitespace-nowrap rounded-md px-2.5 py-1 text-[11.5px] ${
                active === link.id ? "bg-amber/15 text-amber" : "text-muted"
              }`}
            >
              {link.label}
            </a>
          ))}
        </nav>
      </div>
    </header>
  );
}