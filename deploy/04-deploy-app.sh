#!/usr/bin/env bash
#
# 04-deploy-app.sh — клонирует news_telling и поднимает его через Docker Compose.
# Запускать ОТ ИМЕНИ деплой-пользователя (не от root!), после шагов 01–03:
#
#   ./04-deploy-app.sh [каталог]     # по умолчанию ~/news_telling
#
# Что делает:
#   • клонирует репозиторий (если ещё не склонировано);
#   • создаёт .env с сгенерированными секретами (токен бота можно ввести);
#   • docker compose up -d --build;
#   • ждёт health-check на :3000/api/health.
#
set -euo pipefail

usage() {
  cat <<'EOF'
Использование: ./04-deploy-app.sh [каталог]

  [каталог]   куда клонировать/где лежит проект (по умолчанию ~/news_telling)

Запускать от деплой-пользователя, членом группы docker, НЕ от root.
EOF
}

case "${1:-}" in -h|--help) usage; exit 0 ;; esac

if [ "$(id -u)" -eq 0 ]; then
  echo "Запускать от деплой-пользователя, а не от root (файлы и docker-доступ):" >&2
  echo "  su - <пользователь> && $0" >&2
  exit 1
fi

REPO_URL="https://github.com/NightSolist/news_telling.git"
DIR="${1:-$HOME/news_telling}"

# ── git ──────────────────────────────────────────────────────────────────────
command -v git >/dev/null 2>&1 || { echo "git не установлен: sudo apt-get install -y git" >&2; exit 1; }

if [ -d "$DIR/.git" ]; then
  echo "• Репозиторий уже есть: $DIR"
  git -C "$DIR" pull --ff-only || echo "⚠ git pull не прошёл — продолжаю с текущей версией"
else
  if [ -e "$DIR" ] && [ -n "$(ls -A "$DIR" 2>/dev/null)" ]; then
    echo "ОШИБКА: $DIR существует и не пуст, но не является git-репозиторием." >&2
    exit 1
  fi
  echo "• Клонирую $REPO_URL → $DIR"
  git clone "$REPO_URL" "$DIR"
fi
cd "$DIR"

# ── .env ─────────────────────────────────────────────────────────────────────
if [ ! -f .env ]; then
  BOT_TOKEN=""
  if [ -t 0 ]; then
    read -rp "TELEGRAM_BOT_TOKEN (Enter, чтобы пропустить — вставить позже): " BOT_TOKEN || true
  fi
  TOKEN_STATE="НЕ задан — вставьте позже"
  [ -n "$BOT_TOKEN" ] && TOKEN_STATE="задан"
  {
    echo "TELEGRAM_BOT_TOKEN=${BOT_TOKEN}"
    echo "TELEGRAM_WEBHOOK_SECRET=$(openssl rand -hex 16)"
    echo "CRON_SECRET=$(openssl rand -hex 16)"
  } > .env
  chmod 600 .env
  echo "• Создан .env с новыми секретами (токен бота: $TOKEN_STATE)"
else
  echo "• .env уже есть — не трогаю"
fi

# ── docker ───────────────────────────────────────────────────────────────────
command -v docker >/dev/null 2>&1 || { echo "docker не установлен." >&2; exit 1; }
if ! docker info >/dev/null 2>&1; then
  cat >&2 <<EOF
ОШИБКА: нет доступа к демону docker.
Если docker установлен — добавьте себя в группу и перелогиньтесь:
  sudo usermod -aG docker $(whoami)
  exit   # затем снова ssh на сервер
EOF
  exit 1
fi

# ── compose ──────────────────────────────────────────────────────────────────
# Пакет docker.io НЕ включает compose — проверяем оба варианта явно и честно
# сообщаем, если нет ни того, ни другого (иначе 'command not found' без контекста).
COMPOSE=""
if docker compose version >/dev/null 2>&1; then
  COMPOSE="docker compose"
elif command -v docker-compose >/dev/null 2>&1; then
  COMPOSE="docker-compose"
else
  cat >&2 <<'EOF'
ОШИБКА: не найден ни `docker compose` (v2), ни `docker-compose` (v1).
Пакет docker.io ставит только движок — compose устанавливается отдельно.

Установите ЛЮБОЙ из вариантов (можно от deploy — sudo без пароля):

  # 1) пакет из репозитория:
  sudo apt-get update -qq && sudo apt-get install -y docker-compose-v2 \
    || sudo apt-get install -y docker-compose

  # 2) либо официальный бинарник (работает всегда):
  sudo mkdir -p /usr/local/lib/docker/cli-plugins
  sudo curl -fsSL "https://github.com/docker/compose/releases/latest/download/docker-compose-linux-$(uname -m)" \
    -o /usr/local/lib/docker/cli-plugins/docker-compose
  sudo chmod +x /usr/local/lib/docker/cli-plugins/docker-compose

  # проверка и повтор:
  docker compose version || docker-compose version
  ./04-deploy-app.sh
EOF
  exit 1
fi

# ── Поднимаем ────────────────────────────────────────────────────────────────
echo "• $COMPOSE up -d --build (сборка Next.js может занять несколько минут)..."
$COMPOSE up -d --build

# ── Health-check ─────────────────────────────────────────────────────────────
echo "• Жду health-check на http://127.0.0.1:3000/api/health ..."
HEALTH_OK=0
for _ in $(seq 1 60); do
  if curl -fsS --max-time 3 http://127.0.0.1:3000/api/health >/dev/null 2>&1 \
     || wget -q -T 3 -O - http://127.0.0.1:3000/api/health >/dev/null 2>&1; then
    HEALTH_OK=1
    break
  fi
  sleep 10
done

echo
$COMPOSE ps || true
if [ "$HEALTH_OK" -eq 1 ]; then
  echo "✓ Приложение отвечает: http://<ip-сервера>:3000/api/health"
else
  echo "⚠ Health-check не прошёл за 10 мин. Смотрите логи: $COMPOSE logs --tail 50 app"
fi

cat <<'EOF'

══════════════════════════════════════════════════════════════
Дальше — по DEPLOY.md:
  • подключение Telegram-бота (long-polling уже поднят — просто работает);
  • проверка:  curl -s localhost:3000/api/state | head -c 200
  • полный обход лент: curl -X POST localhost:3000/api/refresh

Напоминание про фаервол: если порт 3000 не разрешался заранее —
  sudo /root/news_telling/deploy/03-firewall-ufw.sh --extra 3000/tcp
══════════════════════════════════════════════════════════════
EOF
