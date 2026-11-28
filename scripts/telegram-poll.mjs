#!/usr/bin/env node
/**
 * Long-polling раннер бота для серверов без HTTPS (Telegram требует HTTPS для вебхука).
 *
 * Опросивает getUpdates и пересылает апдейты в локальный API приложения:
 *   node scripts/telegram-poll.mjs
 *
 * Переменные окружения:
 *   TELEGRAM_BOT_TOKEN   — токен бота от @BotFather (обязателен)
 *   APP_BASE_URL         — адрес приложения, по умолчанию http://127.0.0.1:3000
 *   TELEGRAM_POLL_SECRET — общий секрет с приложением (рекомендуется)
 */
const TOKEN = process.env.TELEGRAM_BOT_TOKEN;
const BASE = (process.env.APP_BASE_URL ?? "http://127.0.0.1:3000").replace(/\/$/, "");
const SECRET = process.env.TELEGRAM_POLL_SECRET ?? process.env.TELEGRAM_WEBHOOK_SECRET ?? "";

if (!TOKEN) {
  console.error("[poll] TELEGRAM_BOT_TOKEN is not set");
  process.exit(1);
}

const API = `https://api.telegram.org/bot${TOKEN}`;
let offset = 0;
let stopping = false;

async function call(method, payload) {
  const res = await fetch(`${API}/${method}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload ?? {}),
  });
  const data = await res.json().catch(() => ({}));
  if (!data.ok) throw new Error(data.description ?? `${method} failed`);
  return data.result;
}

async function forward(update) {
  const res = await fetch(`${BASE}/api/telegram/webhook`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(SECRET ? { "x-telegram-bot-api-secret-token": SECRET } : {}),
    },
    body: JSON.stringify(update),
  });
  if (!res.ok) {
    console.error(`[poll] webhook answered ${res.status}: ${await res.text()}`);
  }
}

async function loop() {
  console.log(`[poll] started → ${BASE}/api/telegram/webhook`);
  while (!stopping) {
    try {
      const updates = await call("getUpdates", {
        timeout: 30,
        offset,
        allowed_updates: ["message"],
      });
      for (const update of updates ?? []) {
        offset = update.update_id + 1;
        await forward(update);
      }
    } catch (error) {
      console.error(`[poll] ${error.message} — retry in 3s`);
      await new Promise((r) => setTimeout(r, 3000));
    }
  }
}

process.on("SIGINT", () => {
  stopping = true;
  console.log("\n[poll] stopping…");
});
process.on("SIGTERM", () => {
  stopping = true;
});

loop();