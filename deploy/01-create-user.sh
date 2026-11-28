#!/usr/bin/env bash
#
# 01-create-user.sh — создаёт деплой-пользователя (Ubuntu/Debian).
#   • копирует SSH-ключи из /root/.ssh/authorized_keys (входите тем же ключом);
#   • блокирует пароль пользователя (только ключ);
#   • выдаёт sudo без пароля;
#   • опционально добавляет в группу docker (--docker).
# Ничего не перезапускает и не останавливает. Идемпотентен.
#
# Использование:
#   sudo ./01-create-user.sh <имя_пользователя> [--docker] [--skip-check]
#
set -euo pipefail

ORIG_ARGS=("$@")
usage() {
  cat <<'EOF'
Использование: sudo ./01-create-user.sh <имя_пользователя> [--docker] [--skip-check]

  --docker      добавить пользователя в группу docker (для docker compose)
  --skip-check  пропустить автоматическую проверку входа по SSH на 127.0.0.1
                (только если уверены, что войдёте вручную)
EOF
}

USER_NAME=""
ADD_DOCKER=0
SKIP_CHECK=0

while [ $# -gt 0 ]; do
  case "$1" in
    --docker)     ADD_DOCKER=1 ;;
    --skip-check) SKIP_CHECK=1 ;;
    -h|--help)    usage; exit 0 ;;
    -*)           echo "Неизвестный флаг: $1" >&2; usage >&2; exit 1 ;;
    *)
      if [ -n "$USER_NAME" ]; then echo "Лишний аргумент: $1" >&2; exit 1; fi
      USER_NAME="$1" ;;
  esac
  shift
done

[ -n "$USER_NAME" ] || { echo "Укажите имя пользователя." >&2; usage >&2; exit 1; }
if ! [[ "$USER_NAME" =~ ^[a-z_][a-z0-9_-]{0,31}$ ]]; then
  echo "Некорректное имя пользователя: '$USER_NAME' (только a-z, 0-9, _, -; с буквы)." >&2
  exit 1
fi

if [ "$(id -u)" -ne 0 ]; then
  echo "→ Нужен root. Повторяю через sudo..."
  exec sudo bash "$0" "${ORIG_ARGS[@]}"
fi

# ── 1. Группа sudo ────────────────────────────────────────────────────────────
if getent group sudo >/dev/null 2>&1; then
  SUDO_GROUP=sudo
elif getent group wheel >/dev/null 2>&1; then
  SUDO_GROUP=wheel
else
  echo "→ Группы sudo нет — ставлю пакет sudo..."
  DEBIAN_FRONTEND=noninteractive apt-get update -qq
  DEBIAN_FRONTEND=noninteractive apt-get install -y -qq sudo
  SUDO_GROUP=sudo
fi

# ── 2. Пользователь ──────────────────────────────────────────────────────────
if id "$USER_NAME" >/dev/null 2>&1; then
  echo "• Пользователь '$USER_NAME' уже существует — продолжаю (скрипт идемпотентен)."
  usermod -aG "$SUDO_GROUP" "$USER_NAME"
else
  useradd -m -s /bin/bash -G "$SUDO_GROUP" "$USER_NAME"
  echo "• Создан пользователь '$USER_NAME' (группы: $SUDO_GROUP)."
fi

# Пароль не задаём и блокируем — вход только по SSH-ключу.
passwd -l "$USER_NAME" >/dev/null 2>&1 || true

# ── 3. SSH-ключи ─────────────────────────────────────────────────────────────
HOME_DIR=$(getent passwd "$USER_NAME" | cut -d: -f6)
KEYS_SRC="/root/.ssh/authorized_keys"
AUTH="$HOME_DIR/.ssh/authorized_keys"

install -d -m 700 -o "$USER_NAME" -g "$USER_NAME" "$HOME_DIR/.ssh"

if [ ! -s "$AUTH" ]; then
  if [ -s "$KEYS_SRC" ]; then
    install -m 600 -o "$USER_NAME" -g "$USER_NAME" "$KEYS_SRC" "$AUTH"
    echo "• SSH-ключи скопированы из $KEYS_SRC"
  else
    cat >&2 <<EOF
ОШИБКА: у root нет SSH-ключей ($KEYS_SRC пуст или отсутствует) — копировать нечего.
Добавьте ключ вручную (подставьте свой публичный ключ) и запустите скрипт снова:

  install -d -m 700 -o $USER_NAME -g $USER_NAME $HOME_DIR/.ssh
  echo 'ssh-ed25519 AAAA... you@laptop' | install -m 600 -o $USER_NAME -g $USER_NAME /dev/stdin $AUTH
EOF
    exit 1
  fi
else
  # Досыпаем из root ключи, которых ещё нет у пользователя.
  if [ -s "$KEYS_SRC" ]; then
    ADDED=0
    while IFS= read -r LINE; do
      [ -n "$LINE" ] || continue
      if ! grep -qxF "$LINE" "$AUTH" 2>/dev/null; then
        echo "$LINE" >> "$AUTH"
        ADDED=1
      fi
    done < "$KEYS_SRC"
    if [ "$ADDED" -eq 1 ]; then echo "• Добавлены недостающие SSH-ключи из root"; else echo "• SSH-ключи уже на месте"; fi
  fi
  chown "$USER_NAME:$USER_NAME" "$AUTH"
  chmod 600 "$AUTH"
fi

[ -s "$AUTH" ] || { echo "ОШИБКА: $AUTH пуст — входить будет нечем." >&2; exit 1; }

# ── 4. sudo без пароля ───────────────────────────────────────────────────────
SUDOERS_FILE="/etc/sudoers.d/90-$USER_NAME"
TMPS=$(mktemp)
echo "$USER_NAME ALL=(ALL) NOPASSWD:ALL" > "$TMPS"
if visudo -cf "$TMPS" >/dev/null 2>&1; then
  install -m 440 -o root -g root "$TMPS" "$SUDOERS_FILE"
  echo "• sudo без пароля: $SUDOERS_FILE"
else
  rm -f "$TMPS"
  echo "ОШИБКА: visudo не принял sudoers-файл — правила не установлены." >&2
  exit 1
fi
rm -f "$TMPS"

# ── 5. Группа docker ─────────────────────────────────────────────────────────
if [ "$ADD_DOCKER" -eq 1 ]; then
  if getent group docker >/dev/null 2>&1; then
    usermod -aG docker "$USER_NAME"
    echo "• Добавлен в группу docker (после этого шага понадобится перелогиниться)"
  else
    echo "⚠ Группы docker нет (docker не установлен?) — пропускаю."
  fi
fi

# ── 6. Проверки ──────────────────────────────────────────────────────────────
echo
echo "--- Проверки ---"
FAIL=0

if runuser -u "$USER_NAME" -- sudo -n true 2>/dev/null; then
  echo "✓ sudo работает без пароля"
else
  echo "✗ sudo НЕ работает для '$USER_NAME'"
  FAIL=1
fi

if [ "$SKIP_CHECK" -eq 1 ]; then
  echo "⚠ Автопроверка SSH пропущена (--skip-check) — проверьте вход ВРУЧНУЮ (см. ниже)."
else
  if ssh -o BatchMode=yes -o StrictHostKeyChecking=no -o UserKnownHostsFile=/dev/null \
      -o ConnectTimeout=5 "$USER_NAME@127.0.0.1" true 2>/dev/null; then
    echo "✓ Вход по SSH ключу на 127.0.0.1 работает"
  else
    echo "✗ Вход по SSH ключу на 127.0.0.1 НЕ работает."
    echo "  Возможно, root заходит через ssh-agent или нестандартный ключ/порт."
    echo "  Проверьте вход вручную (см. ниже) и повторите с --skip-check, если он работает."
    FAIL=1
  fi
fi

if [ "$FAIL" -ne 0 ]; then
  cat >&2 <<EOF

Ни на один шаг с закрытием root не переходите, пока не получите рабочий вход:
  ssh $USER_NAME@<ip-сервера>
EOF
  exit 1
fi

cat <<EOF

══════════════════════════════════════════════════════════════
Готово. ОБЯЗАТЕЛЬНАЯ проверка — откройте ВТОРУЮ вкладку терминала
(текущую root-сессию не закрывайте!):

    ssh $USER_NAME@<ip-сервера>
    sudo -n true && echo SUDO_OK

Если вход работает — переходите к шагу 2 (02-harden-ssh.sh).
══════════════════════════════════════════════════════════════
EOF
