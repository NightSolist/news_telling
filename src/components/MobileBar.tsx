"use client";

import { play } from "@/lib/sound";

const ITEMS = [
  { id: "digest", label: "Сводка", icon: "M4 6h16M4 12h16M4 18h10" },
  { id: "pipeline", label: "Конвейер", icon: "M4 5h6v6H4zM14 5h6v6h-6zM4 15h6v6H4zM14 15h6v6h-6z" },
  { id: "sources", label: "Ленты", icon: "M4 5h16v14H4zM8 9h8M8 13h5" },
  { id: "export", label: "Экспорт", icon: "M12 4v10m0 0 4-4m-4 4-4-4M5 20h14" },
];

export function MobileBar({
  active,
  onParams,
  paramsOpen,
}: {
  active: string;
  onParams: () => void;
  paramsOpen: boolean;
}) {
  return (
    <nav className="safe-bottom fixed inset-x-0 bottom-0 z-[60] border-t border-line bg-ink-950/92 backdrop-blur-xl lg:hidden">
      <div className="grid grid-cols-5">
        {ITEMS.slice(0, 1).map((item) => (
          <a
            key={item.id}
            href={`#${item.id}`}
            className={`flex flex-col items-center gap-0.5 py-2 text-[10px] font-medium transition-colors ${
              active === item.id ? "text-amber" : "text-muted"
            }`}
          >
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.7">
              <path d={item.icon} strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            {item.label}
          </a>
        ))}
        <button
          type="button"
          onClick={() => {
            onParams();
            play("select");
          }}
          className={`flex flex-col items-center gap-0.5 py-2 text-[10px] font-medium transition-colors ${
            paramsOpen ? "text-amber" : "text-muted"
          }`}
        >
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.7">
            <path d="M4 7h10M18 7h2M4 17h4M12 17h8" strokeLinecap="round" />
            <circle cx="16" cy="7" r="2.2" />
            <circle cx="10" cy="17" r="2.2" />
          </svg>
          Параметры
        </button>
        {ITEMS.slice(1).map((item) => (
          <a
            key={item.id}
            href={`#${item.id}`}
            className={`flex flex-col items-center gap-0.5 py-2 text-[10px] font-medium transition-colors ${
              active === item.id ? "text-amber" : "text-muted"
            }`}
          >
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.7">
              <path d={item.icon} strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            {item.label}
          </a>
        ))}
      </div>
    </nav>
  );
}