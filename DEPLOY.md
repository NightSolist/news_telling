# Развёртывание на сервере: веб-версия + Telegram-бот

Оба варианта работают на одном коде и одной базе:
**веб-сводка** (Next.js + PostgreSQL) и **Telegram-бот** (тот же движок дедупликации и кластеризации).

---

## 0. Требования

- Linux-сервер (VPS), 1 vCPU / 1 ГБ RAM — достаточно.
- Docker + Docker Compose **или** Node.js 22+ и PostgreSQL 16.
- Для вебхука бота — домен с HTTPS (нужен Telegram Bot API).
  Без HTTPS работает режим long-polling — домен не обязателен.

> 🔒 **Сервер уже работает с другими сервисами?** Сначала пройдите чеклист
> хардинга: [deploy/README.md](deploy/README.md) — новый пользователь,
> закрытие root по SSH, фаервол (по шагам, с бэкапами и откатом,
> без остановки существующих сервисов).

---

## 1. Вариант A — Docker Compose (рекомендуется)

```bash
git clone <репозиторий> svodka && cd svodka

# Секреты: токен бота от @BotFather и пароли
cat > .env <<'ENV'
TELEGRAM_BOT_TOKEN=123456789:AA...        # токен от @BotFather
TELEGRAM_WEBHOOK_SECRET=случайная-строка   # общий секрет webhook/polling
CRON_SECRET=другая-случайная-строка        # защита рассылки
ENV

docker compose up -d --build
```

Проверка:

```bash
docker compose ps                 # app, db, bot-poll, dispatcher — healthy
curl -s localhost:3000/api/health # {"ok":true}
curl -s localhost:3000/api/state | head -c 200
```

> Схема БД создаётся автоматически при первом обращении
> (`create table if not exists` в коде приложения) — отдельный
> `drizzle-kit push` для compose не нужен.

Готово: веб-сводка на `http://<ip>:3000`, бот отвечает на команды.

---

## 2. Вариант B — без Docker (bare metal)

```bash
# 1. PostgreSQL
sudo -u postgres psql -c "CREATE DATABASE app_db;"
sudo -u postgres psql -c "ALTER USER postgres PASSWORD 'postgres';"

# 2. Приложение
npm ci
echo "DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:5432/app_db" > .env
echo "TELEGRAM_BOT_TOKEN=123456789:AA..." >> .env
echo "TELEGRAM_WEBHOOK_SECRET=$(openssl rand -hex 16)" >> .env
echo "CRON_SECRET=$(openssl rand -hex 16)" >> .env

npx drizzle-kit push --force        # схема БД
npm run build
npm run start                       # http://localhost:3000
```

В фоне — systemd (два сервиса: приложение и бот):

```ini
# /etc/systemd/system/svodka.service
[Unit]
Description=Svodka web app
After=network.target postgresql.service

[Service]
WorkingDirectory=/opt/svodka
EnvironmentFile=/opt/svodka/.env
ExecStart=/usr/bin/node node_modules/next/dist/bin/next start -p 3000
Restart=always
User=www

[Install]
WantedBy=multi-user.target
```

```ini
# /etc/systemd/system/svodka-bot.service
[Unit]
Description=Svodka Telegram bot (long-polling)
After=network.target svodka.service

[Service]
WorkingDirectory=/opt/svodka
EnvironmentFile=/opt/svodka/.env
Environment=APP_BASE_URL=http://127.0.0.1:3000
ExecStart=/usr/bin/node scripts/telegram-poll.mjs
Restart=always
User=www

[Install]
WantedBy=multi-user.target
```

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now svodka svodka-bot
```

Рассылка подписчикам — cron (раз в минуту планировщик сам решает, кому пора):

```cron
* * * * * www APP_BASE_URL=http://127.0.0.1:3000 CRON_SECRET=... /usr/bin/node /opt/svodka/scripts/dispatch-loop.mjs >/dev/null 2>&1
```

---

## 3. Подключение бота

### Режим 1: long-polling (без HTTPS и домена)

Раннер `scripts/telegram-poll.mjs` уже запущен (compose-сервис `bot-poll` или systemd `svodka-bot`).
Ничего настраивать не нужно — бот отвечает сразу.

### Режим 2: webhook (HTTPS-домен, для продакшена)

```bash
# повесить вебхук
curl -X POST https://<домен>/api/telegram/setup \
  -H 'Content-Type: application/json' \
  -d '{"url":"https://<домен>/api/telegram/webhook"}'

# снять вебхук (вернуться в polling)
curl -X POST https://<домен>/api/telegram/setup \
  -H 'Content-Type: application/json' -d '{"url":""}'
```

Если вебхук повешен — контейнер `bot-poll` / сервис `svodka-bot` можно остановить:
`docker compose stop bot-poll`.

Защита: вебхук проверяет заголовок `x-telegram-bot-api-secret-token`
(значение `TELEGRAM_WEBHOOK_SECRET`), рассылка — `x-cron-secret` (`CRON_SECRET`).

---

## 4. Команды бота

| Команда | Что делает |
|---|---|
| `/digest` | сводка прямо сейчас |
| `/digest 24` | сводка за 24 ч (6…168) |
| `/subscribe 4` | рассылка каждые 4 часа (`/subscribe 30m` — минуты) |
| `/unsubscribe` | отключить рассылку |
| `/status` | состояние подписки и корпуса |
| `/sources` | список источников |
| `/help` | справка |

---

## 5. Обновление

```bash
git pull
docker compose up -d --build      # или npm ci && npm run build && systemctl restart svodka
```

---

## 6. Диагностика

```bash
curl -s localhost:3000/api/health                 # БД на связи
curl -s localhost:3000/api/telegram               # бот настроен?
curl -s localhost:3000/api/state | jq '.sources | length'   # источники
docker compose logs -f bot-poll dispatcher        # логи бота и рассылки
```

Полный обход лент (в т.ч. Telegram-каналов) вручную:

```bash
curl -X POST localhost:3000/api/refresh
```