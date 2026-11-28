/** Клиент Telegram Bot API: отправка сообщений и настройка вебхука. */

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
  return call<{ message_id: number }>("sendMessage", {
    chat_id: chatId,
    text: text.slice(0, 4000),
    parse_mode: options.parseMode ?? "HTML",
    disable_web_page_preview: options.disablePreview ?? false,
  });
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