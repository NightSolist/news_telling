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
Использование: sudo ./02-harden-ssh.sh <деплой-пользователь> [--force]

  <деплой-пользователь>  пользователь, чей вход проверяется ДО и ПОСЛЕ изменений
                         (создан скриптом 01-create-user.sh)
  --force                продолжить, несмотря на предупреждения
                         (другие аккаунты с рабочей оболочкой / неудачный
                         автотест входа). Используйте только понимая риск.
EOF
}

DEPLOY_USER=""
FORCE=0

while [ $# -gt 0 ]; do
  case "$1" in
    --force)    FORCE=1 ;;
    -h|--help)  usage; exit 0 ;;
    -*)         echo "Неизвестный флаг: $1" >&2; usage >&2; exit 1 ;;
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
    echo "ОШИБКА: без --force не продолжаю. Разберитесь с аккаунтами или подтвердите --force." >&2
    exit 1
  fi
fi

test_ssh_login() { # $1 = пользователь; 0 = вход работает
  ssh -o BatchMode=yes -o StrictHostKeyChecking=no -o UserKnownHostsFile=/dev/null \
    -o ConnectTimeout=5 "$1@127.0.0.1" true 2>/dev/null
}

if ! test_ssh_login "$DEPLOY_USER"; then
  echo "ОШИБКА: предварительная проверка входа '$DEPLOY_USER@127.0.0.1' не прошла." >&2
  echo "Закрывать root нельзя, пока не подтверждён вход новым пользователем." >&2
  echo "Если вход вручную работает (ssh-agent и т.п.) — повторите с --force." >&2
  [ "$FORCE" -eq 1 ] || exit 1
  echo "⚠ Продолжаю по --force (вход не подтверждёт автоматикой)."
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

# ── Доказательство, что root закрыт ──────────────────────────────────────────
echo "$EFF" | grep -E '^(permitrootlogin|passwordauthentication|pubkeyauthentication) ' | sed 's/^/    /' || true
if test_ssh_login root; then
  echo "⚠ ВНИМАНИЕ: root@127.0.0.1 всё ещё проходит — проверьте sshd -T вручную!"
else
  echo "✓ Root-вход по SSH закрыт"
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
