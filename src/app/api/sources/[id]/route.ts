import { deleteSource, probeSource, restoreSource, updateSource } from "@/lib/server/store";
import type { ArticleRow, SourceRow } from "@/db/schema";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  const numeric = Number(id);
  if (!Number.isFinite(numeric)) return Response.json({ error: "Некорректный id" }, { status: 400 });
  const body = (await request.json()) as Record<string, unknown>;
  const patch: Partial<SourceRow> = {};
  if (typeof body.enabled === "boolean") patch.enabled = body.enabled;
  if (typeof body.name === "string") patch.name = body.name.slice(0, 120);
  if (typeof body.feedUrl === "string") patch.feedUrl = body.feedUrl.slice(0, 500);
  if (typeof body.siteUrl === "string") patch.siteUrl = body.siteUrl.slice(0, 500);
  if (typeof body.beat === "string") patch.beat = body.beat;
  const row = await updateSource(numeric, patch);
  if (!row) return Response.json({ error: "Источник не найден" }, { status: 404 });
  return Response.json({ source: row });
}

export async function DELETE(_request: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  const numeric = Number(id);
  if (!Number.isFinite(numeric)) return Response.json({ error: "Некорректный id" }, { status: 400 });
  const removed = await deleteSource(numeric);
  if (!removed) return Response.json({ error: "Источник не найден" }, { status: 404 });
  return Response.json({
    removed: {
      source: {
        ...removed.source,
        lastFetchedAt: removed.source.lastFetchedAt
          ? new Date(removed.source.lastFetchedAt).toISOString()
          : null,
      },
      items: removed.items,
    },
  });
}

export async function POST(request: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  const body = (await request.json().catch(() => ({}))) as {
    action?: string;
    source?: SourceRow;
    items?: ArticleRow[];
  };
  if (body.action === "restore" && body.source) {
    await restoreSource({ source: body.source, items: body.items ?? [] });
    return Response.json({ ok: true });
  }
  const numeric = Number(id);
  if (!Number.isFinite(numeric)) return Response.json({ error: "Некорректный id" }, { status: 400 });
  const result = await probeSource(numeric);
  return Response.json({ result });
}