export type SourceView = {
  id: number;
  key: string;
  name: string;
  org: string;
  feedUrl: string;
  siteUrl: string;
  beat: string;
  lang: string;
  tier: string;
  kind: string;
  handle: string;
  enabled: boolean;
  lastFetchedAt: string | null;
  lastStatus: string;
  lastError: string | null;
  lastLatencyMs: number;
  itemsIngested: number;
};

export type RunView = {
  id: number;
  kind: string;
  startedAt: string;
  finishedAt: string | null;
  sourcesOk: number;
  sourcesFailed: number;
  fetched: number;
  inserted: number;
  duplicates: number;
  clusters: number;
  topics: number;
  detail: unknown;
};

export type ToastKind = "info" | "success" | "warning" | "danger";

export type Toast = {
  id: number;
  kind: ToastKind;
  title: string;
  body?: string;
  actionLabel?: string;
  onAction?: () => void;
};