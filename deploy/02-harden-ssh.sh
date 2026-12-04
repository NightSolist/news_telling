#!/usr/bin/env bash
#
# 02-harden-ssh.sh — закывает root и парольный вход по SSH (Ubuntu/Debian).
#   • СНАЧАЛА проверяет, что деплой-пользователь может войти по ключу;
#   • бэкапит /etc/ssh перед любыми изменениями;
#   • PermitRootLogin no, PasswordAuthentication no, PubkeyAuthentication yes;
#   • валидирует sshd -t и эффективные настройки sshd -T;
#   • reload sshd (НЕ restart — активные соединения не рвутся);
#   • при любой проблеме — автоматический откат из бэкапа.
#
# Использование:
#   sudo ./02-harden-ssh.sh <деплой-пользователь> [--force]
#
set -euo pipefail

ORIG_ARGS=("$@")
usage() {
  cat <<'EOF'
Использование: sudo ./02-harden-ssh.sh <деплой-пользователь> [опции]

  <деплой-пользователь>  пользователь, чей вход проверяется ДО и ПОСЛЕ изменений
                         (создан скриптом 01-create-user.sh)
  --login-tested         подтвердить, что вход ssh <пользователь>@<ip> из
                         отдельного окна терминала УЖЕ проверен вручную
                         (без терминала этот флаг обязателен)
  --force                продолжить, несмотря на предупреждения
                         (другие аккаунты с рабочей оболочкой / неудачный
                         сквозной автотест). Используйте только понимая риск.
EOF
}

DEPLOY_USER=""
FORCE=0
LOGIN_TESTED=0

while [ $# -gt 0 ]; do
  case "$1" in
    --force)        FORCE=1 ;;
    --login-tested) LOGIN_TESTED=1 ;;
    -h|--help)      usage; exit 0 ;;
    -*)             echo "Неизвестный флаг: $1" >&2; usage >&2; exit 1 ;;
    *)
      if [ -n "$DEPLOY_USER" ]; then echo "Лишний аргумент: $1" >&2; exit 1; fi
      DEPLOY_USER="$1" ;;
  esac
  shift
done

[ -n "$DEPLOY_USER" ] || { echo "Укажите деплой-пользователя." >&2; usage >&2; exit 1; }

if [ "$(id -u)" -ne 0 ]; then
  echo "→ Нужен root. Повторяю через sudo..."
  exec sudo bash "$0" "${ORIG_ARGS[@]}"
fi

# ── Предварительные проверки ─────────────────────────────────────────────────
if ! id "$DEPLOY_USER" >/dev/null 2>&1; then
  echo "ОШИБКА: пользователь '$DEPLOY_USER' не существует. Сначала запустите 01-create-user.sh." >&2
  exit 1
fi
DEPLOY_HOME=$(getent passwd "$DEPLOY_USER" | cut -d: -f6)
if [ ! -s "$DEPLOY_HOME/.ssh/authorized_keys" ]; then
  echo "ОШИБКА: у '$DEPLOY_USER' нет SSH-ключей в $DEPLOY_HOME/.ssh/authorized_keys." >&2
  echo "Сначала запустите 01-create-user.sh и убедитесь, что вход работает." >&2
  exit 1
fi

# Другие живые аккаунты: им перестанет работать ПАРОЛЬНЫЙ вход (по ключу — останется).
OTHER_ACCOUNTS=$(awk -F: -v keep="$DEPLOY_USER" \
  '$7 ~ /(bash|zsh|ksh|fish)$/ && $1 != "root" && $1 != keep {print $1}' /etc/passwd | tr '\n' ' ')
OTHER_ACCOUNTS=${OTHER_ACCOUNTS%% }
if [ -n "$OTHER_ACCOUNTS" ]; then
  echo "⚠ Обнаружены другие аккаунты с рабочей оболочкой: $OTHER_ACCOUNTS"
  echo "  Им перестанет работать парольный вход по SSH (вход по ключу сохранится)."
  if [ "$FORCE" -ne 1 ]; then
    cat >&2 <<EOF
ОШИБКА: без --force не продолжаю. Разбор:
  • Аккаунтом не пользуетесь (типично для облачного 'ubuntu')?
        ./02-harden-ssh.sh $DEPLOY_USER --force
    Закроется только ПАРОЛЬНЫЙ вход; по ключу он останется, если ключ у него есть.
  • Нужен ПАРОЛЬНЫЙ вход этих аккаунтов? Тогда сначала положите им свой
    публичный ключ — после этого --force безопасен.
  • Посмотреть состояние:
        passwd -S <юзер>
        cat /home/<юзер>/.ssh/authorized_keys
EOF
    exit 1
  fi
fi

# ── Подтверждение входа с ЛИЧНОЙ машины ─────────────────────────────────────
# Скрипт физически не может проверить ваш приватный ключ (он на вашей машине,
# в authorized_keys лежит только публичная часть). Поэтому:
#   • сквозной автотест ниже доказывает, что sshd и права устроены верно;
#   • а вход ИМЕННО вашим ключом вы подтверждаете сами из отдельного окна.
# Это главный барьер от «запирания» root.
if [ "$LOGIN_TESTED" -ne 1 ]; then
  if [ -t 0 ]; then
    cat <<EOF

Перед закрытием root войдите из ОТДЕЛЬНОГО окна терминала:
    ssh $DEPLOY_USER@<ip-сервера>
EOF
    read -r -p "Если вход успешен, введите 'да': " LOGIN_ANS
    case "$LOGIN_ANS" in
      да|Да|DA|da|y|Y|yes|Yes) ;;
      *) echo "Отмена: вход не подтверждён. Ничего не изменено."; exit 1 ;;
    esac
  else
    echo "ОШИБКА: нет терминала для подтверждения входа." >&2
    echo "Проверьте вход вручную и запустите с --login-tested:" >&2
    echo "  sudo ./02-harden-ssh.sh $DEPLOY_USER --login-tested" >&2
    exit 1
  fi
fi

# ── Пробный ключ для сквозного теста ─────────────────────────────────────────
# Приватного ключа пользователя на сервере нет (он на его машине) — временный
# пробный ключ проверяет, что sshd принимает pubkey для этого пользователя.
PROBE_KEY="/root/.ssh/probe_$DEPLOY_USER"
PROBE_PUB="$PROBE_KEY.pub"
if [ ! -s "$PROBE_KEY" ]; then
  install -d -m 700 /root/.ssh
  ssh-keygen -q -t ed25519 -N "" -C "loopback-probe" -f "$PROBE_KEY"
fi
AUTH_FILE="$DEPLOY_HOME/.ssh/authorized_keys"
PROBE_LINE=$(cat "$PROBE_PUB")
if ! grep -qxF "$PROBE_LINE" "$AUTH_FILE" 2>/dev/null; then
  echo "$PROBE_LINE" >> "$AUTH_FILE"
fi
cleanup_probe() {
  if [ -n "${PROBE_LINE:-}" ] && [ -f "${AUTH_FILE:-}" ] \
     && grep -qxF "$PROBE_LINE" "$AUTH_FILE" 2>/dev/null; then
    grep -vxF "$PROBE_LINE" "$AUTH_FILE" > "$AUTH_FILE.tmp" 2>/dev/null || true
    chown "$DEPLOY_USER:$DEPLOY_USER" "$AUTH_FILE.tmp" 2>/dev/null || true
    chmod 600 "$AUTH_FILE.tmp" 2>/dev/null || true
    mv -f "$AUTH_FILE.tmp" "$AUTH_FILE" 2>/dev/null || true
  fi
}
trap cleanup_probe EXIT

SSH_TEST_PORTS=$( { sshd -T 2>/dev/null | awk '/^port /{print $2}'; echo 22; } \
  | grep -E '^[0-9]+$' | sort -un | tr '\n' ' ' )
test_ssh_login() { # 0 = sshd принял пробный ключ деплой-пользователя
  local p
  for p in $SSH_TEST_PORTS; do
    ssh -i "$PROBE_KEY" -o IdentitiesOnly=yes -o BatchMode=yes \
      -o StrictHostKeyChecking=no -o UserKnownHostsFile=/dev/null \
      -o ConnectTimeout=5 -p "$p" "$DEPLOY_USER@127.0.0.1" true 2>/dev/null && return 0
  done
  return 1
}

if ! test_ssh_login; then
  echo "ОШИБКА: сквозной тест входа '$DEPLOY_USER' (пробный ключ через sshd) не прошёл." >&2
  echo "Проверьте: sshd запущен, права на ~/.ssh, нет AllowUsers/DenyUsers, мешающих входу." >&2
  echo "Закрывать root нельзя. Если вход с вашей машины работает — повторите с --force." >&2
  [ "$FORCE" -eq 1 ] || exit 1
  echo "⚠ Продолжаю по --force (сквозной тест не подтверждён)."
fi

# ── Бэкап ────────────────────────────────────────────────────────────────────
BK="/etc/ssh/sshd_config.bak.$(date +%Y%m%d-%H%M%S)"
cp -a /etc/ssh/sshd_config "$BK"
BK_D=""
if [ -d /etc/ssh/sshd_config.d ]; then
  BK_D="$BK.d"
  cp -a /etc/ssh/sshd_config.d "$BK_D"
fi
echo "• Бэкап: $BK${BK_D:+ и $BK_D}"

restore_ssh() {
  echo "→ Восстанавливаю конфигурацию SSH из бэкапа..."
  cp -a "$BK" /etc/ssh/sshd_config
  if [ -n "$BK_D" ]; then
    rm -rf /etc/ssh/sshd_config.d
    cp -a "$BK_D" /etc/ssh/sshd_config.d
  else
    rm -rf /etc/ssh/sshd_config.d   # каталога не было — убираем созданный нами
  fi
}
reload_ssh() {
  systemctl reload ssh 2>/dev/null \
    || systemctl reload sshd 2>/dev/null \
    || service ssh reload 2>/dev/null \
    || service sshd reload 2>/dev/null
}

# ── Версия OpenSSH: KbdInteractiveAuthentication есть с 8.7 ─────────────────
# На старых (<8.7) пишем ChallengeResponseAuthentication; если версию не
# распознали — оставляем KbdInteractive, а валидация sshd -t решит сама.
KBD_LINE="KbdInteractiveAuthentication no"
OSSH_VER=$(ssh -V 2>&1 | sed -nE 's/.*OpenSSH_([0-9]+)\.([0-9]+).*/\1 \2/p' | head -1)
if [ -n "$OSSH_VER" ]; then
  OSSH_MAJ=${OSSH_VER% *}
  OSSH_MIN=${OSSH_VER#* }
  if [ "$OSSH_MAJ" -lt 8 ] || { [ "$OSSH_MAJ" -eq 8 ] && [ "$OSSH_MIN" -lt 7 ]; }; then
    KBD_LINE="ChallengeResponseAuthentication no"
  fi
fi

# ── Гасим конфликтующие директивы (иначе «первое значение выигрывает») ────────
neutralize_conflicts() {
  local f
  for f in /etc/ssh/sshd_config /etc/ssh/sshd_config.d/*.conf; do
    [ -f "$f" ] || continue
    # разделитель '~' — в паттерне есть альтернативы через '|'
    sed -i -E \
      's~^([[:space:]]*)(PermitRootLogin|PasswordAuthentication|PubkeyAuthentication|PermitEmptyPasswords|KbdInteractiveAuthentication|ChallengeResponseAuthentication)([[:space:]]+)~\1#\2\3~' \
      "$f"
  done
}
neutralize_conflicts

# ── Пишем наши настройки ────────────────────────────────────────────────────
HARDEN_DIR=/etc/ssh/sshd_config.d
HARDEN_FILE="$HARDEN_DIR/00-hardening.conf"
write_block() { # печатает блок директив
  cat <<EOF
# Добавлено deploy/02-harden-ssh.sh $(date -Is). Откат: см. вывод скрипта.
PermitRootLogin no
PasswordAuthentication no
PubkeyAuthentication yes
PermitEmptyPasswords no
$KBD_LINE
EOF
}

if grep -qiE '^[[:space:]]*Include[[:space:]].*sshd_config\.d' /etc/ssh/sshd_config; then
  mkdir -p "$HARDEN_DIR"
  write_block > "$HARDEN_FILE"
  chown root:root "$HARDEN_FILE"
  chmod 644 "$HARDEN_FILE"
  echo "• Настройки: $HARDEN_FILE"
else
  # Нет Include — вставляем в основной файл ПЕРЕД первым блоком Match
  # (после Match директивы были бы условными).
  TMPB=$(mktemp)
  write_block > "$TMPB"
  FIRST_MATCH=$(grep -nE '^[[:space:]]*Match[[:space:]]' /etc/ssh/sshd_config | head -1 | cut -d: -f1 || true)
  TMPC=$(mktemp)
  if [ -n "$FIRST_MATCH" ]; then
    head -n "$((FIRST_MATCH - 1))" /etc/ssh/sshd_config > "$TMPC"
    cat "$TMPB" >> "$TMPC"
    tail -n "+$FIRST_MATCH" /etc/ssh/sshd_config >> "$TMPC"
  else
    cat /etc/ssh/sshd_config > "$TMPC"
    echo >> "$TMPC"
    cat "$TMPB" >> "$TMPC"
  fi
  chmod --reference=/etc/ssh/sshd_config "$TMPC"
  mv "$TMPC" /etc/ssh/sshd_config
  rm -f "$TMPB"
  echo "• Настройки добавлены в /etc/ssh/sshd_config (Include не найден)"
fi

# ── Валидация ────────────────────────────────────────────────────────────────
if ! sshd -t 2>&1; then
  echo "ОШИБКА: sshd -t не прошёл — конфигурация невалидна." >&2
  restore_ssh
  exit 1
fi

EFF=$(sshd -T 2>/dev/null) || {
  echo "ОШИБКА: sshd -T не запустился." >&2
  restore_ssh
  exit 1
}

CHECK_OK=1
check_eff() { # ожидаемое значение
  local got
  got=$(echo "$EFF" | awk -v k="$1" 'tolower($1)==k{print $2; exit}')
  if [ "$got" != "$2" ]; then
    echo "✗ $1 = '${got:-<нет>}' (ожидалось '$2')"
    CHECK_OK=0
  fi
}
check_eff permitrootlogin no
check_eff passwordauthentication no
check_eff pubkeyauthentication yes
check_eff permitemptypasswords no
if [ "$CHECK_OK" -ne 1 ]; then
  echo "ОШИБКА: эффективные настройки sshd не соответствуют ожидаемым (что-то их перебивает)." >&2
  restore_ssh
  exit 1
fi
echo "✓ sshd -t: конфиг валиден; sshd -T: root и парольный вход закрыты"

# ── Применяем (reload, не restart) ───────────────────────────────────────────
if ! reload_ssh; then
  echo "ОШИБКА: не удалось перечитать конфиг sshd — откатываю." >&2
  restore_ssh
  reload_ssh || true
  exit 1
fi
echo "• sshd перечитал конфиг (reload). Существующие соединения не разорваны."

# ── Пост-проверка входа деплой-пользователя (автооткат при провале) ──────────
if [ "$FORCE" -eq 1 ] && ! test_ssh_login "$DEPLOY_USER"; then
  echo "⚠ --force: автотест входа не проходит, как и до изменений — пропускаю."
else
  if ! test_ssh_login "$DEPLOY_USER"; then
    echo
    echo "╔══════════════════════════════════════════════════════════════╗"
    echo "║  ПРОВАЛ ВХОДА '$DEPLOY_USER' ПОСЛЕ ИЗМЕНЕНИЙ — АВТООТКАТ!   ║"
    echo "╚══════════════════════════════════════════════════════════════╝"
    restore_ssh
    reload_ssh || true
    echo "Конфигурация восстановлена. Разберитесь вручную и повторите шаг."
    exit 1
  fi
  echo "✓ Вход '$DEPLOY_USER@127.0.0.1' после изменений работает"
fi

# ── Доказательство, что root закрыт: эффективные настройки ПОСЛЕ reload ─────
EFF=$(sshd -T 2>/dev/null || true)
echo "$EFF" | grep -E '^(permitrootlogin|passwordauthentication|pubkeyauthentication) ' | sed 's/^/    /' || true
if echo "$EFF" | grep -q '^permitrootlogin no$' && echo "$EFF" | grep -q '^passwordauthentication no$'; then
  echo "✓ Root и парольный вход по SSH закрыты (sshd -T после reload)"
else
  echo "⚠ Ожидаемые значения не подтвердились — проверьте sshd -T вручную!"
fi

if [ -n "$BK_D" ]; then
  ROLLBACK="sudo cp $BK /etc/ssh/sshd_config && sudo rm -rf /etc/ssh/sshd_config.d && sudo cp -a $BK_D /etc/ssh/sshd_config.d && sudo systemctl reload ssh"
else
  ROLLBACK="sudo cp $BK /etc/ssh/sshd_config && sudo rm -rf /etc/ssh/sshd_config.d && sudo systemctl reload ssh"
fi

cat <<EOF

══════════════════════════════════════════════════════════════
Готово. Что дальше:
  • НЕ выходите из текущей root-сессии, пока не проверите всё ниже.
  • Во второй вкладке:  ssh $DEPLOY_USER@<ip>   → должен работать
  • Там же:             ssh root@<ip>            → должен быть отказ

Откат (если что-то не так):
  $ROLLBACK
══════════════════════════════════════════════════════════════
EOF
