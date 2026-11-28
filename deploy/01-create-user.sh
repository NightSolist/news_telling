#!/usr/bin/env bash
#
# 01-create-user.sh — создаёт деплой-пользователя (Ubuntu/Debian).
#   • SSH-ключи: --key '<публичный ключ>' | --key-file <путь> | из root;
#   • блокирует пароль пользователя (вход только по ключу);
#   • выдаёт sudo без пароля;
#   • опционально добавляет в группу docker (--docker);
#   • ОТКАЗЫВАЕТСЯ менять существующий системный аккаунт (например,
#     системный 'news' с home /var/spool/news) — ничего не меняя.
# Ничего не перезапускает и не останавливает. Идемпотентен.
#
# Использование:
#   sudo ./01-create-user.sh <имя> [--docker] [--key '<ssh-pubkey>']
#                        [--key-file <путь>] [--skip-check] [--force]
#
set -euo pipefail

ORIG_ARGS=("$@")
usage() {
  cat <<'EOF'
Использование: sudo ./01-create-user.sh <имя_пользователя> [опции]

  --key '<публичный ключ>'  вставить ключ строкой, например
                            --key "ssh-ed25519 AAAA... you@laptop"
  --key-file <путь>         взять ключ(и) из файла authorized_keys
  --docker                  добавить в группу docker (для docker compose)
  --skip-check              пропустить автопроверку входа по SSH на 127.0.0.1
  --force                   продолжить несмотря на предупреждения
                            (системный аккаунт / неудачный автотест входа)

Имя: НЕ берите существующие системные (news, daemon, www, admin...).
Хороший вариант: deploy
EOF
}

USER_NAME=""
ADD_DOCKER=0
SKIP_CHECK=0
FORCE=0
INLINE_KEY=""
KEY_FILE=""

while [ $# -gt 0 ]; do
  case "$1" in
    --docker)    ADD_DOCKER=1 ;;
    --skip-check) SKIP_CHECK=1 ;;
    --force)     FORCE=1 ;;
    --key)
      shift; [ $# -gt 0 ] || { echo "--key требует значение" >&2; exit 1; }
      INLINE_KEY="$1" ;;
    --key-file)
      shift; [ $# -gt 0 ] || { echo "--key-file требует путь" >&2; exit 1; }
      KEY_FILE="$1" ;;
    -h|--help)   usage; exit 0 ;;
    -*)          echo "Неизвестный флаг: $1" >&2; usage >&2; exit 1 ;;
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

# ── 0. Существующий аккаунт: проверка ДО каких-либо изменений ───────────────
# Системные аккаунты (nologin-шелл, home в /var|/usr|/srv) НЕ трогаем:
# например, 'news' в Debian — это аккаунт пакета INN с home /var/spool/news.
EXISTS=0
if id "$USER_NAME" >/dev/null 2>&1; then
  EXISTS=1
  EX_HOME=$(getent passwd "$USER_NAME" | cut -d: -f6)
  EX_SHELL=$(getent passwd "$USER_NAME" | cut -d: -f7)
  SYSLIKE=0
  case "$EX_SHELL" in
    */nologin|*/false|*/shutdown|*/halt|*/sync) SYSLIKE=1 ;;
  esac
  case "$EX_HOME" in
    /var/*|/usr/*|/srv/*|/nonexistent) SYSLIKE=1 ;;
  esac
  if [ "$SYSLIKE" -eq 1 ] && [ "$FORCE" -ne 1 ]; then
    cat >&2 <<EOF
ОШИБКА: '$USER_NAME' уже существует, но это СИСТЕМНЫЙ аккаунт — трогать его нельзя:
    shell: $EX_SHELL
    home:  $EX_HOME
Скрипт НИЧЕГО не изменил.

Возьмите другое имя, например: deploy
(если это действительно ваш пользователь — повторите с --force)
EOF
    exit 1
  fi
  echo "• Пользователь '$USER_NAME' уже существует (shell: $EX_SHELL) — продолжаю (идемпотентно)."
fi

# ── 1. SSH-ключи: источник выбираем ДО каких-либо изменений ─────────────────
# Приоритет: --key > --key-file > authorized_keys от root.
TMPSRC=$(mktemp)
trap 'rm -f "$TMPSRC"' EXIT

if [ -n "$INLINE_KEY" ]; then
  printf '%s\n' "$INLINE_KEY" > "$TMPSRC"
  echo "• SSH-ключ принят из --key"
elif [ -n "$KEY_FILE" ]; then
  if [ ! -s "$KEY_FILE" ]; then
    echo "ОШИБКА: файл ключа пуст или не найден: $KEY_FILE" >&2
    exit 1
  fi
  cp "$KEY_FILE" "$TMPSRC"
  echo "• SSH-ключ(и) взяты из $KEY_FILE"
elif [ -s "/root/.ssh/authorized_keys" ]; then
  cp /root/.ssh/authorized_keys "$TMPSRC"
  echo "• SSH-ключи взяты из /root/.ssh/authorized_keys"
else
  cat >&2 <<EOF
ОШИБКА: передать нечего — SSH-ключи не найдены:
  • /root/.ssh/authorized_keys пуст или отсутствует
  • флаги --key / --key-file не заданы
Скрипт НИЧЕГО не изменил.

Возьмите свой ПУБЛИЧНЫЙ ключ на своём компьютере:
  cat ~/.ssh/id_ed25519.pub     # (если нет ключа: ssh-keygen -t ed25519)
и передайте его одним из способов:
  sudo ./01-create-user.sh $USER_NAME --docker --key "\$(cat ~/.ssh/id_ed25519.pub)"
  sudo ./01-create-user.sh $USER_NAME --docker --key-file /home/<юзер>/.ssh/authorized_keys
EOF
  exit 1
fi

if [ ! -s "$TMPSRC" ]; then
  echo "ОШИБКА: выбранный источник ключей пуст." >&2
  exit 1
fi

# ── 2. Группа sudo ───────────────────────────────────────────────────────────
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

# ── 3. Пользователь ──────────────────────────────────────────────────────────
if [ "$EXISTS" -eq 1 ]; then
  usermod -aG "$SUDO_GROUP" "$USER_NAME"
else
  useradd -m -s /bin/bash -G "$SUDO_GROUP" "$USER_NAME"
  echo "• Создан пользователь '$USER_NAME' (группы: $SUDO_GROUP)."
fi

# Пароль не задаём и блокируем — вход только по SSH-ключу.
passwd -l "$USER_NAME" >/dev/null 2>&1 || true

# ── 4. Запись ключей ─────────────────────────────────────────────────────────
HOME_DIR=$(getent passwd "$USER_NAME" | cut -d: -f6)
AUTH="$HOME_DIR/.ssh/authorized_keys"

install -d -m 700 -o "$USER_NAME" -g "$USER_NAME" "$HOME_DIR/.ssh"

if [ ! -s "$AUTH" ]; then
  install -m 600 -o "$USER_NAME" -g "$USER_NAME" "$TMPSRC" "$AUTH"
  echo "• SSH-ключи записаны в $AUTH"
else
  ADDED=0
  while IFS= read -r LINE; do
    [ -n "$LINE" ] || continue
    if ! grep -qxF "$LINE" "$AUTH" 2>/dev/null; then
      echo "$LINE" >> "$AUTH"
      ADDED=1
    fi
  done < "$TMPSRC"
  if [ "$ADDED" -eq 1 ]; then echo "• Добавлены недостающие SSH-ключи"; else echo "• SSH-ключи уже на месте"; fi
  chown "$USER_NAME:$USER_NAME" "$AUTH"
  chmod 600 "$AUTH"
fi
rm -f "$TMPSRC"

[ -s "$AUTH" ] || { echo "ОШИБКА: $AUTH пуст — входить будет нечем." >&2; exit 1; }

# ── 5. sudo без пароля ───────────────────────────────────────────────────────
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

# ── 6. Группа docker ─────────────────────────────────────────────────────────
if [ "$ADD_DOCKER" -eq 1 ]; then
  if getent group docker >/dev/null 2>&1; then
    usermod -aG docker "$USER_NAME"
    echo "• Добавлен в группу docker (после этого шага понадобится перелогиниться)"
  else
    echo "⚠ Группы docker нет (docker не установлен?) — пропускаю."
  fi
fi

# ── 7. Проверки ──────────────────────────────────────────────────────────────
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
    echo "  Возможно, ключ передан не тот или sshd слушает не localhost."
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
