import { listDueSubscriptions, markSubscriptionSent } from "@/lib/server/store";
import { buildServerDigest } from "@/lib/server/digest";
import { isBotConfigured, sendMessage, sendMessages } from "@/lib/server/telegramBot";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

/**
 * Плановая рассылка. Вызывается по cron:
 *   curl -X POST -H "X-Cron-Secret: $CRON_SECRET" https://host/api/telegram/dispatch
 * Отправляет сводку всем чатам, у которых истёк интервал подписки.
 */
export async function POST(request: Request) {
  const secret = process.env.CRON_SECRET;
  const provided = request.headers.get("x-cron-secret");
  if (secret && provided !== secret) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }
  if (!isBotConfigured()) {
    return Response.json({ error: "TELEGRAM_BOT_TOKEN is not set" }, { status: 501 });
  }

  const due = await listDueSubscriptions();
  if (!due.length) {
    return Response.json({ ok: true, sent: 0, skipped: 0, reason: "no due subscriptions" });
  }

  const { digest, html } = await buildServerDigest();
  if (!digest.totals.inWindow) {
    return Response.json({ ok: true, sent: 0, skipped: due.length, reason: "empty digest" });
  }

  let sent = 0;
  const errors: string[] = [];
  for (const sub of due) {
    try {
      await sendMessages(sub.chatId, html);
      await markSubscriptionSent(sub.chatId);
      sent++;
    } catch (error) {
      errors.push(`${sub.chatId}: ${error instanceof Error ? error.message : "error"}`);
    }
  }
  return Response.json({ ok: true, sent, skipped: due.length - sent, errors });
}

export async function GET(request: Request) {
  return POST(request);
}