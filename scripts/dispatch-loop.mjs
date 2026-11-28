#!/usr/bin/env node
/**
 * Планировщик регулярной рассылки: раз в минуту опрашивает эндпоинт dispatch,
 * который сам решает, чьи подписки уже созрели.
 *
 *   node scripts/dispatch-loop.mjs
 *
 * Переменные окружения:
 *   APP_BASE_URL   — адрес приложения, по умолчанию http://127.0.0.1:3000
 *   CRON_SECRET    — общий секрет (X-Cron-Secret)
 *   DISPATCH_INTERVAL_MS — период опроса, по умолчанию 60000
 */
const BASE = (process.env.APP_BASE_URL ?? "http://127.0.0.1:3000").replace(/\/$/, "");
const SECRET = process.env.CRON_SECRET ?? "";
const INTERVAL = Number(process.env.DISPATCH_INTERVAL_MS ?? 60_000);

async function tick() {
  try {
    const res = await fetch(`${BASE}/api/telegram/dispatch`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(SECRET ? { "x-cron-secret": SECRET } : {}) },
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      console.error(`[dispatch] ${res.status} ${JSON.stringify(data)}`);
    } else if (data.sent) {
      console.log(`[dispatch] sent=${data.sent} skipped=${data.skipped ?? 0}`);
    }
  } catch (error) {
    console.error(`[dispatch] ${error.message} — retry next tick`);
  }
}

console.log(`[dispatch] loop every ${INTERVAL}ms → ${BASE}/api/telegram/dispatch`);
await tick();
setInterval(tick, INTERVAL);