import { getMe, isBotConfigured, setWebhook, webhookSecret } from "@/lib/server/telegramBot";

export const dynamic = "force-dynamic";

/**
 * Настройка вебхука бота на этом сервере.
 * POST /api/telegram/setup  { "url": "https://host/api/telegram/webhook" }
 * POST /api/telegram/setup  { "url": "" }  — снять вебхук (переключиться на long-polling)
 */
export async function POST(request: Request) {
  if (!isBotConfigured()) {
    return Response.json({ error: "TELEGRAM_BOT_TOKEN is not set" }, { status: 501 });
  }
  const body = (await request.json().catch(() => ({}))) as { url?: string };
  const url = (body.url ?? "").trim();
  try {
    if (!url) {
      const result = await setWebhook("");
      return Response.json({ ok: true, webhook: result, mode: "polling" });
    }
    if (!/^https:\/\//i.test(url)) {
      return Response.json(
        { error: "Telegram принимает вебхук только по HTTPS" },
        { status: 400 },
      );
    }
    const result = await setWebhook(url);
    const me = await getMe();
    return Response.json({
      ok: true,
      webhook: result,
      mode: "webhook",
      bot: me.username,
      secret: webhookSecret() ? "установлен" : "не задан (TELEGRAM_WEBHOOK_SECRET)",
    });
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : "Не удалось настроить вебхук" },
      { status: 502 },
    );
  }
}

export async function GET() {
  return Response.json({
    configured: isBotConfigured(),
    webhookSecret: Boolean(webhookSecret()),
    hint: "POST {\"url\":\"https://host/api/telegram/webhook\"} для вебхука или {\"url\":\"\"} для long-polling",
  });
}