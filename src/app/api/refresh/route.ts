import { listArticleInputs, recordRun, refreshFromSources } from "@/lib/server/store";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST() {
  try {
    const { results, fetched, inserted } = await refreshFromSources();
    const ok = results.filter((r) => r.ok);
    const failed = results.filter((r) => !r.ok);
    const articles = await listArticleInputs();
    const run = await recordRun({
      kind: "refresh",
      sourcesOk: ok.length,
      sourcesFailed: failed.length,
      fetched,
      inserted,
      duplicates: 0,
      clusters: 0,
      topics: 0,
      detail: {
        errors: failed.slice(0, 8).map((f) => ({ name: f.name, error: f.error })),
      },
    });
    return Response.json({
      results,
      fetched,
      inserted,
      okCount: ok.length,
      failedCount: failed.length,
      run: {
        ...run,
        startedAt: new Date(run.startedAt).toISOString(),
        finishedAt: run.finishedAt ? new Date(run.finishedAt).toISOString() : null,
      },
      articles,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Ошибка обновления";
    return Response.json({ error: message }, { status: 500 });
  }
}