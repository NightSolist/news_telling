"use client";

import type { ReactNode } from "react";
import { play } from "@/lib/sound";

export function Slider({
  label,
  value,
  min,
  max,
  step = 1,
  unit = "",
  hint,
  accent = "#f5a524",
  format,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  hint?: string;
  accent?: string;
  format?: (v: number) => string;
  onChange: (v: number) => void;
}) {
  const fill = ((value - min) / (max - min)) * 100;
  return (
    <label className="block select-none">
      <div className="flex items-baseline justify-between gap-2">
        <span className="kicker">{label}</span>
        <span
          className="tabular font-mono text-[12px] font-semibold"
          style={{ color: accent }}
        >
          {format ? format(value) : value}
          {unit}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        onPointerUp={() => play("tick")}
        style={
          {
            "--range-fill": `${fill}%`,
            "--range-accent": accent,
          } as React.CSSProperties
        }
        aria-label={label}
      />
      {hint ? <p className="-mt-1 text-[11px] leading-snug text-muted">{hint}</p> : null}
    </label>
  );
}

export function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label?: string;
  value: T;
  options: { value: T; label: string; hue?: string }[];
  onChange: (v: T) => void;
}) {
  return (
    <div className="select-none">
      {label ? <span className="kicker">{label}</span> : null}
      <div className="mt-1.5 flex gap-1 rounded-lg border border-line bg-ink-950/70 p-1">
        {options.map((opt) => {
          const active = opt.value === value;
          return (
            <button
              key={opt.value}
              type="button"
              onClick={() => {
                onChange(opt.value);
                play("select");
              }}
              className={`flex-1 rounded-md px-2 py-1.5 text-[11.5px] font-medium tracking-wide transition-all duration-150 ${
                active
                  ? "text-ink-950 shadow-[0_2px_10px_-2px_rgba(0,0,0,0.7)]"
                  : "text-muted hover:bg-white/5 hover:text-paper"
              }`}
              style={active ? { background: opt.hue ?? "#f5a524" } : undefined}
            >
              {opt.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function Toggle({
  label,
  hint,
  checked,
  accent = "#a3e635",
  onChange,
}: {
  label: string;
  hint?: string;
  checked: boolean;
  accent?: string;
  onChange: (v: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => {
        onChange(!checked);
        play("tick");
      }}
      className="group flex w-full items-center justify-between gap-3 rounded-lg border border-line bg-ink-950/50 px-3 py-2 text-left transition-colors hover:border-line-strong hover:bg-white/5"
    >
      <span>
        <span className="block text-[12.5px] font-medium text-paper">{label}</span>
        {hint ? <span className="block text-[11px] text-muted">{hint}</span> : null}
      </span>
      <span
        className="relative h-[20px] w-[36px] shrink-0 rounded-full border transition-colors duration-200"
        style={{
          borderColor: checked ? accent : "rgba(255,255,255,0.18)",
          background: checked ? `${accent}2e` : "rgba(255,255,255,0.05)",
        }}
      >
        <span
          className="absolute top-[2px] h-[14px] w-[14px] rounded-full transition-all duration-200"
          style={{
            left: checked ? "18px" : "3px",
            background: checked ? accent : "#7e879b",
            boxShadow: checked ? `0 0 10px ${accent}99` : "none",
          }}
        />
      </span>
    </button>
  );
}

export function Chip({
  children,
  hue = "#f5a524",
  active,
  onClick,
  title,
}: {
  children: ReactNode;
  hue?: string;
  active?: boolean;
  onClick?: () => void;
  title?: string;
}) {
  const Tag = onClick ? "button" : "span";
  return (
    <Tag
      {...(onClick ? { type: "button" as const, onClick } : {})}
      title={title}
      className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium tracking-wide transition-all duration-150"
      style={{
        borderColor: active ? hue : "rgba(240,232,216,0.14)",
        background: active ? `${hue}22` : "rgba(255,255,255,0.03)",
        color: active ? hue : "#a9b0c0",
        cursor: onClick ? "pointer" : "default",
      }}
    >
      {children}
    </Tag>
  );
}

export function Stat({
  label,
  value,
  sub,
  accent = "#f4efe4",
}: {
  label: string;
  value: ReactNode;
  sub?: string;
  accent?: string;
}) {
  return (
    <div className="panel-flat px-3.5 py-3">
      <div className="kicker">{label}</div>
      <div
        className="tabular mt-1 font-display text-[26px] leading-none font-semibold"
        style={{ color: accent }}
      >
        {value}
      </div>
      {sub ? <div className="mt-1 text-[11px] text-muted">{sub}</div> : null}
    </div>
  );
}

export function SectionTitle({
  id,
  kicker,
  title,
  desc,
  right,
}: {
  id?: string;
  kicker: string;
  title: string;
  desc?: string;
  right?: ReactNode;
}) {
  return (
    <div id={id} className="mb-5 flex flex-wrap items-end justify-between gap-4 scroll-mt-32">
      <div>
        <div className="kicker flex items-center gap-2">
          <span className="inline-block h-[6px] w-[6px] rounded-full bg-amber pulse-dot" />
          {kicker}
        </div>
        <h2 className="mt-1.5 font-display text-[30px] leading-tight font-semibold text-paper sm:text-[36px]">
          {title}
        </h2>
        {desc ? <p className="mt-1.5 max-w-2xl text-[13.5px] text-muted">{desc}</p> : null}
      </div>
      {right}
    </div>
  );
}