"use client";

import type { Toast } from "@/lib/clientTypes";

const HUE: Record<Toast["kind"], string> = {
  info: "#22d3ee",
  success: "#10b981",
  warning: "#f5a524",
  danger: "#ff4d3d",
};

export function Toasts({
  toasts,
  onDismiss,
}: {
  toasts: Toast[];
  onDismiss: (id: number) => void;
}) {
  return (
    <div className="pointer-events-none fixed bottom-4 right-4 z-[70] flex w-[min(92vw,380px)] flex-col gap-2">
      {toasts.map((toast) => {
        const hue = HUE[toast.kind];
        return (
          <div
            key={toast.id}
            className="toast-in pointer-events-auto overflow-hidden rounded-xl border bg-ink-850/96 p-3.5 shadow-[0_24px_50px_-24px_rgba(0,0,0,1)] backdrop-blur"
            style={{ borderColor: `${hue}55` }}
          >
            <div className="flex items-start gap-2.5">
              <span
                className="mt-1 h-2 w-2 shrink-0 rounded-full"
                style={{ background: hue, boxShadow: `0 0 10px ${hue}` }}
              />
              <div className="min-w-0 flex-1">
                <div className="text-[13px] leading-tight font-semibold text-paper">
                  {toast.title}
                </div>
                {toast.body ? (
                  <div className="mt-1 text-[11.5px] leading-snug text-muted">{toast.body}</div>
                ) : null}
                {toast.actionLabel && toast.onAction ? (
                  <button
                    type="button"
                    onClick={() => {
                      toast.onAction?.();
                      onDismiss(toast.id);
                    }}
                    className="mt-2 rounded-md border px-2.5 py-1 text-[11.5px] font-semibold transition-colors"
                    style={{ borderColor: `${hue}66`, color: hue }}
                  >
                    {toast.actionLabel}
                  </button>
                ) : null}
              </div>
              <button
                type="button"
                onClick={() => onDismiss(toast.id)}
                aria-label="Закрыть уведомление"
                className="text-muted transition-colors hover:text-paper"
              >
                <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="m6 6 12 12M18 6 6 18" strokeLinecap="round" />
                </svg>
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}