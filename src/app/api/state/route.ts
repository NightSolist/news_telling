import { articleStats, listArticleInputs, listRuns, listSources } from "@/lib/server/store";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const [articles, sources, runsList, stats] = await Promise.all([
      listArticleInputs(),
      listSources(),
      listRuns(),
      articleStats(),
    ]);
    return Response.json({
      articles,
      sources: sources.map((s) => ({
        ...s,
        lastFetchedAt: s.lastFetchedAt ? new Date(s.lastFetchedAt).toISOString() : null,
      })),
      runs: runsList.map((r) => ({
        ...r,
        startedAt: new Date(r.startedAt).toISOString(),
        finishedAt: r.finishedAt ? new Date(r.finishedAt).toISOString() : null,
      })),
      stats: {
        total: stats?.total ?? 0,
        words: stats?.words ?? 0,
        freshest: stats?.freshest ?? null,
        oldest: stats?.oldest ?? null,
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Ошибка чтения состояния";
    return Response.json({ error: message }, { status: 500 });
  }
}