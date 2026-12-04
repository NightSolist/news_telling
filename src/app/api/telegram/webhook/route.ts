import { DEFAULT_PARAMS, type EngineParams } from "@/lib/pipeline";
import {
  deactivateSubscription,
  getSubscription,
  listArticleInputs,
  listSources,
  upsertSubscription,
} from "@/lib/server/store";
import { buildServerDigest } from "@/lib/server/digest";
import {
  escapeHtml,
  isBotConfigured,
  sendMessage,
  sendMessages,
  webhookSecret,
} from "@/lib/server/telegramBot";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

type TelegramUpdate = {
  message?: {
    message_id?: number;
    text?: string;
    chat?: { id?: number; type?: string; title?: string; username?: string };
    from?: { username?: string; first_name?: string };
  };
};

const HELP = [
  "<b>СВОДКА · Wire Desk</b> — сводка новостей из первоисточников без повторов.",
  "",
  "/digest — сводка прямо сейчас",
  "/digest 24 — сводка за 24 часа (6, 12, 24, 48, 72, 168)",
  "/subscribe 4 — присылать сводку каждые 4 часа",
  "/unsubscribe — отключить рассылку",
  "/status — состояние подписки и корпуса",
  "/sources — список источников",
  "/help — эта справка",
].join("\n");

function parseWindow(arg?: string): number | null {
  if (!arg) return null;
  const value = Number.parseInt(arg, 10);
  if (!Number.isFinite(value)) return null;
  return Math.min(168, Math.max(6, value));
}

function parseInterval(arg?: string): number {
  if (!arg) return 240;
  const match = arg.trim().match(/^(\d{1,3})(h|m)?$/i);
  if (!match) return 240;
  const value = Number.parseInt(match[1], 10);
  const unit = (match[2] ?? "h").toLowerCase();
  return unit === "m" ? value : value * 60;
}

export async function POST(request: Request) {
  if (!isBotConfigured()) {
    return Response.json({ error: "TELEGRAM_BOT_TOKEN is not set" }, { status: 501 });
  }
  const secret = webhookSecret();
  const provided = request.headers.get("x-telegram-bot-api-secret-token");
  if (secret && provided !== secret) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }

  const update = (await request.json().catch(() => ({}))) as TelegramUpdate;
  const message = update.message;
  const text = message?.text?.trim();
  const chatId = message?.chat?.id != null ? String(message.chat.id) : null;
  if (!text || !chatId || !text.startsWith("/")) {
    return Response.json({ ok: true, ignored: true });
  }

  const [rawCommand, ...args] = text.split(/\s+/);
  const command = rawCommand.split("@")[0].toLowerCase();

  try {
    switch (command) {
      case "/start":
      case "/help":
        await sendMessage(chatId, HELP);
        break;

      case "/digest": {
        const window = parseWindow(args[0]);
        const overrides: Partial<EngineParams> = window ? { windowHours: window } : {};
        const { digest, html } = await buildServerDigest(overrides);
        if (!digest.totals.inWindow) {
          await sendMessage(
            chatId,
            `В окне ${window ?? DEFAULT_PARAMS.windowHours} ч сообщений нет. Попробуйте /digest 168.`,
          );
          break;
        }
        await sendMessages(chatId, html);
        break;
      }

      case "/subscribe": {
        const intervalMinutes = parseInterval(args[0]);
        const chatTitle =
          message?.chat?.title ?? message?.chat?.username ?? message?.from?.username ?? "чат";
        await upsertSubscription({ chatId, chatTitle, intervalMinutes });
        const hours = intervalMinutes >= 60 ? intervalMinutes / 60 : 0;
        const label = hours
          ? `каждые ${hours} ${hours === 1 ? "час" : hours < 5 ? "часа" : "часов"}`
          : `каждые ${intervalMinutes} мин`;
        await sendMessage(
          chatId,
          `Подписка оформлена: сводка — ${label}.\nОтмена: /unsubscribe`,
        );
        break;
      }

      case "/unsubscribe": {
        const row = await deactivateSubscription(chatId);
        await sendMessage(
          chatId,
          row ? "Рассылка отключена. Вернуть: /subscribe 4" : "Подписки и не было — /subscribe 4.",
        );
        break;
      }

      case "/status": {
        const sub = await getSubscription(chatId);
        const [articles, sources] = await Promise.all([listArticleInputs(), listSources()]);
        const lines = [
          `<b>Состояние</b>`,
          `Сообщений в корпусе: ${articles.length}`,
          `Источников: ${sources.length} (активных: ${sources.filter((s) => s.enabled).length})`,
          `Подписка: ${
            sub?.active
              ? `включена, каждые ${sub.intervalMinutes} мин, последняя отправка ${
                  sub.lastSentAt ? new Date(sub.lastSentAt).toLocaleString("ru-RU") : "нет"
                }`
              : "выключена"
          }`,
        ];
        await sendMessage(chatId, lines.join("\n"));
        break;
      }

      case "/sources": {
        const sources = await listSources();
        const byKind = sources.reduce<Record<string, number>>((acc, s) => {
          acc[s.kind] = (acc[s.kind] ?? 0) + 1;
          return acc;
        }, {});
        const top = sources
          .filter((s) => s.enabled)
          .slice(0, 12)
          .map((s) => `· ${s.name} <i>(${s.kind === "telegram" ? "TG" : "RSS"})</i>`)
          .join("\n");
        await sendMessage(
          chatId,
          [
            `<b>Источники</b> — всего ${sources.length}`,
            `RSS/Atom: ${byKind.rss ?? 0} · Telegram: ${byKind.telegram ?? 0}`,
            "",
            top,
            sources.length > 12 ? `\n…и ещё ${sources.length - 12}` : "",
          ].join("\n"),
        );
        break;
      }

      default:
        await sendMessage(chatId, `Неизвестная команда. Справка: /help`);
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : "Ошибка обработки команды";
    await sendMessage(chatId, `⚠️ ${escapeHtml(message)}`).catch(() => undefined);
  }

  return Response.json({ ok: true });
}