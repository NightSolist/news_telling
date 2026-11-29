export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Отправка сводки в Telegram через Bot API.
 * Требуется: TELEGRAM_BOT_TOKEN (бот от @BotFather) и TELEGRAM_CHAT_ID
 * (чат, куда бот должен писать; для канала бот должен быть администратором).
 */
export async function GET() {
  return Response.json({
    configured: Boolean(process.env.TELEGRAM_BOT_TOKEN && process.env.TELEGRAM_CHAT_ID),
  });
}

import { splitTelegramHtml } from "@/lib/server/telegramHtml";

export async function POST(request: Request) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;
  if (!token || !chatId) {
    return Response.json(
      {
        error:
          "Бот не настроен: задайте TELEGRAM_BOT_TOKEN и TELEGRAM_CHAT_ID в переменных окружения сервера.",
      },
      { status: 501 },
    );
  }
  const body = (await request.json().catch(() => ({}))) as { text?: string };
  const text = (body.text ?? "").trim();
  if (!text) return Response.json({ error: "Текст сводки пуст" }, { status: 400 });

  const chunks = splitTelegramHtml(text);
  let sent = 0;
  for (const chunk of chunks) {
    const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: chatId,
        text: chunk,
        parse_mode: "HTML",
        disable_web_page_preview: false,
      }),
    });
    const data = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      description?: string;
    };
    if (!res.ok || !data.ok) {
      return Response.json(
        { error: `Telegram отклонил отправку: ${data.description ?? `HTTP ${res.status}`}`, sent },
        { status: 502 },
      );
    }
    sent++;
  }
  return Response.json({ ok: true, sent, total: chunks.length });
}