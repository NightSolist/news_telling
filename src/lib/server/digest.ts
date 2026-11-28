import { listArticleInputs } from "@/lib/server/store";
import {
  DEFAULT_PARAMS,
  buildDigest,
  digestToMarkdown,
  digestToTelegramHtml,
  type DigestResult,
  type EngineParams,
} from "@/lib/pipeline";

export type ServerDigest = {
  digest: DigestResult;
  params: EngineParams;
  html: string;
  markdown: string;
};

/** Сводка на сервере с базовыми параметрами — используется ботом и рассылкой. */
export async function buildServerDigest(overrides: Partial<EngineParams> = {}): Promise<ServerDigest> {
  const params: EngineParams = { ...DEFAULT_PARAMS, ...overrides };
  const articles = await listArticleInputs();
  const digest = buildDigest(articles, params);
  return {
    digest,
    params,
    html: digestToTelegramHtml(digest, params),
    markdown: digestToMarkdown(digest, params),
  };
}