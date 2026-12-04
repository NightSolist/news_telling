/** Клиент Telegram Bot API: отправка сообщений и настройка вебхука. */

import { splitTelegramHtml } from "./telegramHtml";

const API = "https://api.telegram.org";

function token(): string {
  const value = process.env.TELEGRAM_BOT_TOKEN;
  if (!value) throw new Error("TELEGRAM_BOT_TOKEN is not set");
  return value;
}

export function isBotConfigured(): boolean {
  return Boolean(process.env.TELEGRAM_BOT_TOKEN);
}

export function webhookSecret(): string | null {
  return process.env.TELEGRAM_WEBHOOK_SECRET ?? null;
}

async function call<T>(method: string, payload: unknown): Promise<T> {
  const res = await fetch(`${API}/bot${token()}/${method}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
    cache: "no-store",
  });
  const data = (await res.json().catch(() => ({}))) as
    | { ok: true; result: T }
    | { ok: false; description?: string };
  if (!data.ok || !("result" in data)) {
    throw new Error(data.description ?? `Telegram API error on ${method}`);
  }
  return data.result;
}

export async function sendMessage(
  chatId: string,
  text: string,
  options: { parseMode?: "HTML" | "Markdown"; disablePreview?: boolean } = {},
) {
  // Раньше здесь был text.slice(0, 4000) — он рвал HTML посреди тега
  // ("Can't find end tag corresponding to start tag a"). Длинное сообщение
  // обязано нарезаться заранее через sendMessages/splitTelegramHtml.
  if (text.length > 4096) {
    throw new Error(
      `Сообщение слишком длинное для одного sendMessage (${text.length} > 4096) — используйте sendMessages`,
    );
  }
  return call<{ message_id: number }>("sendMessage", {
    chat_id: chatId,
    text,
    parse_mode: options.parseMode ?? "HTML",
    disable_web_page_preview: options.disablePreview ?? false,
  });
}

/** Отправка длинного HTML-сообщения несколькими частями (≤4000 симв. каждая),
 *  с нарезкой, не разрывающей теги. */
export async function sendMessages(
  chatId: string,
  text: string,
  options: { parseMode?: "HTML" | "Markdown"; disablePreview?: boolean } = {},
): Promise<number[]> {
  const ids: number[] = [];
  for (const chunk of splitTelegramHtml(text, 4000)) {
    const message = await sendMessage(chatId, chunk, options);
    ids.push(message.message_id);
  }
  return ids;
}

export async function setWebhook(url: string) {
  const secret = webhookSecret();
  return call<{ url: string }>("setWebhook", {
    url,
    allowed_updates: ["message"],
    ...(secret ? { secret_token: secret } : {}),
  });
}

export async function getMe() {
  return call<{ username: string; first_name: string }>("getMe", {});
}

export function escapeHtml(text: string): string {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}