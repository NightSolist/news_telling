#!/usr/bin/env bash
#
# 00-snapshot.sh — read-only снапшот состояния сервера.
# Ничего не меняет и ничего не перезапускает. Можно запускать сколько угодно раз.
#
# Использование:
#   sudo ./00-snapshot.sh [путь/для/файла.txt]
#
set -euo pipefail

ORIG_ARGS=("$@")

case "${1:-}" in
  -h|--help)
    cat <<'EOF'
Использование: sudo ./00-snapshot.sh [путь/для/файла.txt]

Read-only снапшот состояния сервера: порты, сервисы, sshd, фаервол, docker.
Ничего не меняет. По умолчанию пишет в /root/server-snapshot-<дата>.txt
EOF
    exit 0 ;;
esac

if [ "$(id -u)" -ne 0 ]; then
  echo "→ Нужен root (список процессов, sshd). Повторяю через sudo..."
  exec sudo bash "$0" "${ORIG_ARGS[@]}"
fi

OUT="${ORIG_ARGS[0]:-/root/server-snapshot-$(date +%Y%m%d-%H%M%S).txt}"

{
  echo "============================================================"
  echo "Снапшот сервера: $(date -Is)  host=$(hostname)"
  echo "============================================================"

  echo; echo "--- [1] ОС ---"
  cat /etc/os-release 2>/dev/null || true
  uname -a || true

  echo; echo "--- [2] Аптайм ---"
  uptime || true

  echo; echo "--- [3] Кто залогинен ---"
  who 2>/dev/null || true
  w 2>/dev/null || true

  echo; echo "--- [4] Слушающие TCP-порты (с процессами) ---"
  ss -tlnp 2>/dev/null || netstat -tlnp 2>/dev/null || true

  echo; echo "--- [5] Слушающие UDP-порты ---"
  ss -ulnp 2>/dev/null || true

  echo; echo "--- [6] Пользователи с рабочей оболочкой ---"
  awk -F: '$7 !~ /(nologin|false|shutdown|halt)$/ {printf "  %-20s %s\n", $1, $7}' /etc/passwd || true

  echo; echo "--- [7] Эффективная конфигурация sshd ---"
  sshd -T 2>/dev/null | grep -Ei '^(port|permitrootlogin|passwordauthentication|pubkeyauthentication|kbdinteractiveauthentication|permitemptypasswords|allowusers|allowgroups|include) ' \
    || echo "  (sshd -T недоступен — не root или sshd не установлен)"

  echo; echo "--- [8] Директивы в файлах конфигурации SSH ---"
  ls -la /etc/ssh/sshd_config.d/ 2>/dev/null || echo "  каталога /etc/ssh/sshd_config.d нет"
  grep -RniE '^[[:space:]]*(PermitRootLogin|PasswordAuthentication|Port|AllowUsers|AllowGroups|Include)[[:space:]]' \
    /etc/ssh/sshd_config /etc/ssh/sshd_config.d/ 2>/dev/null || true

  echo; echo "--- [9] Фаервол ufw ---"
  if command -v ufw >/dev/null 2>&1; then ufw status verbose || true; else echo "  ufw не установлен"; fi

  echo; echo "--- [10] iptables (filter) ---"
  if command -v iptables >/dev/null 2>&1; then
    iptables -S 2>/dev/null || echo "  недоступно (нет прав?)"
    echo
    iptables -L INPUT -n --line-numbers 2>/dev/null | head -60 || true
  else
    echo "  iptables не установлен"
  fi

  echo; echo "--- [11] Docker ---"
  if command -v docker >/dev/null 2>&1; then
    docker ps --format 'table {{.Names}}\t{{.Image}}\t{{.Status}}\t{{.Ports}}' 2>/dev/null \
      || echo "  docker установлен, но демон недоступен"
    iptables -S DOCKER-USER 2>/dev/null | head -5 || true
  else
    echo "  docker не установлен"
  fi

  echo; echo "--- [12] Работающие systemd-сервисы ---"
  systemctl list-units --type=service --state=running --no-pager 2>/dev/null || echo "  systemd недоступен"

  echo; echo "--- [13] Сломанные юниты (должно быть пусто) ---"
  systemctl --failed --no-pager 2>/dev/null || true

  echo; echo "=== Конец снапшота ==="
} | tee "$OUT"

echo
echo "Файл сохранён: $OUT"
echo "Сверяйтесь с ним после каждого шага: порты и сервисы не должны были измениться."
