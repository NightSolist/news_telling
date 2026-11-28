#!/usr/bin/env bash
#
# 03-firewall-ufw.sh — включает ufw БЕЗ ломания уже работающих сервисов.
#   • бэкап: ufw status, iptables-save, списки слушателей → /root/firewall-backup-<дата>/;
#   • сам находит SSH-порт (в т.ч. нестандартный) и разрешает его;
#   • разрешает ВСЕ порты, которые сервер уже слушает (поведение не меняется);
#   • принимает доп. порты через --extra (например, 3000/tcp для приложения);
#   • ufw --force enable только ПОСЛЕ разрешений; НИКОГДА не делает ufw reset.
#
# Использование:
#   sudo ./03-firewall-ufw.sh [--extra 3000/tcp]... [--install] [--force]
#
set -euo pipefail

ORIG_ARGS=("$@")
usage() {
  cat <<'EOF'
Использование: sudo ./03-firewall-ufw.sh [опции]

  --extra <порт/tcp|udp>  дополнительно разрешить порт (можно несколько раз),
                          например: --extra 3000/tcp --extra 443/tcp
  --install               установить ufw, если его нет (apt-get install ufw)
  --force                 продолжить при обнаружении чужого не-ufw фаервола
                          (iptables-правил вне ufw/docker) — может их перекрыть
EOF
}

EXTRAS=()
INSTALL=0
FORCE=0

while [ $# -gt 0 ]; do
  case "$1" in
    --extra)
      shift
      [ $# -gt 0 ] || { echo "--extra требует значение (напр. 3000/tcp)" >&2; exit 1; }
      EXTRAS+=("$1") ;;
    --install) INSTALL=1 ;;
    --force)   FORCE=1 ;;
    -h|--help) usage; exit 0 ;;
    *)         echo "Неизвестный аргумент: $1" >&2; usage >&2; exit 1 ;;
  esac
  shift
done

if [ "$(id -u)" -ne 0 ]; then
  echo "→ Нужен root. Повторяю через sudo..."
  exec sudo bash "$0" "${ORIG_ARGS[@]}"
fi

# ── ufw установлен? ──────────────────────────────────────────────────────────
if ! command -v ufw >/dev/null 2>&1; then
  if [ "$INSTALL" -eq 1 ]; then
    echo "→ Ставлю ufw..."
    DEBIAN_FRONTEND=noninteractive apt-get update -qq
    DEBIAN_FRONTEND=noninteractive apt-get install -y -qq ufw
  else
    echo "ufw не установлен. Запустите с --install (или: apt-get install -y ufw)." >&2
    exit 1
  fi
fi

# ── Бэкап (ничего не меняем) ────────────────────────────────────────────────
BK_DIR="/root/firewall-backup-$(date +%Y%m%d-%H%M%S)"
mkdir -p "$BK_DIR"
ufw status verbose > "$BK_DIR/ufw-status-before.txt" 2>&1 || true
command -v iptables >/dev/null 2>&1 && iptables-save > "$BK_DIR/iptables-save.txt" 2>/dev/null || true
ss -tlnp > "$BK_DIR/tcp-listeners-before.txt" 2>/dev/null || true
ss -ulnp > "$BK_DIR/udp-listeners-before.txt" 2>/dev/null || true
echo "• Бэкап: $BK_DIR"

# ── Определяем SSH-порт (sshd -T + реально слушающий sshd) ──────────────────
RAW_PORTS=$( { sshd -T 2>/dev/null | awk '/^port /{print $2}'; ss -H -tlnp 2>/dev/null | awk '/sshd/{print $4}'; } \
  | sed 's/.*://' | grep -E '^[0-9]+$' | grep -vx '0' | sort -un || true )
SSH_PORTS=$(echo "$RAW_PORTS" | tr '\n' ' ')
SSH_PORTS="${SSH_PORTS#" "}"
SSH_PORTS="${SSH_PORTS:-22}"
case " $SSH_PORTS " in *" 22 "*) ;; *) SSH_PORTS="22 $SSH_PORTS" ;; esac  # подстраховка: 22 всегда
echo "• SSH-порт(ы): $SSH_PORTS"

# ── Слушатели вне loopback → их поведение не должно измениться ──────────────
# $4 в выводе ss — local_address:port; loopback (127.0.0.1, [::1]) ufw и так
# пропускает по умолчанию, их не перечисляем.
extract_ports() { # $1 = ss-флаги (tln / uln)
  # '-$1': флаги ss обязаны идти с дефисом, иначе ss читает их как фильтр и падает
  ss -H "-$1" 2>/dev/null | awk '{print $4}' | while IFS= read -r LA; do
    [ -n "$LA" ] || continue
    ADDR=${LA%:*}
    PORT=${LA##*:}
    case "$ADDR" in
      127.0.0.1|::1|'[::1]') continue ;;
    esac
    [[ "$PORT" =~ ^[0-9]+$ ]] || continue
    [ "$PORT" != "0" ] || continue
    echo "$PORT"
  done | sort -un
}
TCP_LISTENERS=$(extract_ports tln) || { echo "ОШИБКА: не удалось получить список TCP-слушателей (ss) — ничего не изменено." >&2; exit 1; }
UDP_LISTENERS=$(extract_ports uln) || { echo "ОШИБКА: не удалось получить список UDP-слушателей (ss) — ничего не изменено." >&2; exit 1; }

# ── Чужой не-ufw фаервол? (ufw может перекрыть его правилами) ───────────────
UFW_ACTIVE=0
ufw status 2>/dev/null | grep -q "Status: active" && UFW_ACTIVE=1
if [ "$UFW_ACTIVE" -eq 0 ] && command -v iptables >/dev/null 2>&1; then
  CUSTOM_INPUT=$(iptables -S INPUT 2>/dev/null | grep -E '^-A INPUT' | grep -vE 'ufw-|DOCKER' || true)
  if [ -n "$CUSTOM_INPUT" ]; then
    echo "⚠ Обнаружены не-ufw правила в цепочке INPUT:"
    echo "$CUSTOM_INPUT" | sed 's/^/    /'
    echo "  Включение ufw может их перекрыть."
    if [ "$FORCE" -ne 1 ]; then
      echo "ОШИБКА: без --force не продолжаю. Разберитесь с правилами или подтвердите --force." >&2
      exit 1
    fi
  fi
fi

if command -v docker >/dev/null 2>&1 && docker info >/dev/null 2>&1; then
  echo "• Docker обнаружен: опубликованные порты контейнеров минуют ufw — существующие контейнеры не пострадают."
fi

# ── Проверка формата --extra ────────────────────────────────────────────────
for E in "${EXTRAS[@]:-}"; do
  [ -n "$E" ] || continue
  if ! [[ "$E" =~ ^[0-9]+/(tcp|udp)$ ]]; then
    echo "Неверный формат --extra: '$E' (ожидается порт/tcp или порт/udp, напр. 3000/tcp)" >&2
    exit 1
  fi
done

# ── Разрешаем (правила добавляются; ufw enable поставит их в действие) ──────
echo "• Выставляю политику и правила..."
if [ "$UFW_ACTIVE" -eq 0 ]; then
  # Меняем политику ТОЛЬКО при первом включении — активный ufw с
  # нестандартной политикой (если её выставляли сами) не трогаем.
  ufw default deny incoming  >/dev/null
  ufw default allow outgoing >/dev/null
fi

allow() { # $1 = правило (22/tcp, 8080/udp...), $2 = комментарий
  ufw allow "$1" comment "$2" >/dev/null
  echo "    + $1  ($2)"
}

for P in $SSH_PORTS; do allow "$P/tcp" "SSH"; done

while IFS= read -r P; do
  [ -n "$P" ] || continue
  case " $SSH_PORTS " in *" $P "*) continue ;; esac   # SSH уже добавлен
  allow "$P/tcp" "уже слушавшийся сервис"
done <<< "$TCP_LISTENERS"

while IFS= read -r P; do
  [ -n "$P" ] || continue
  allow "$P/udp" "уже слушавшийся UDP-сервис"
done <<< "$UDP_LISTENERS"

for E in "${EXTRAS[@]:-}"; do
  [ -n "$E" ] || continue
  case "$E" in */*) ;; *) E="$E/tcp" ;; esac
  allow "$E" "заявлено через --extra"
done

# ── Включаем (НЕ reset!) ─────────────────────────────────────────────────────
if [ "$UFW_ACTIVE" -eq 0 ]; then
  echo "• Включаю ufw (после всех разрешений)..."
  ufw --force enable
else
  echo "• ufw уже активен — новые правила применены поверх."
fi

echo
ufw status verbose | sed 's/^/    /'

# ── Пост-проверка: слушатели не должны были исчезнуть ───────────────────────
AFTER=$(ss -H -tln 2>/dev/null | awk '{print $4}' | sort -u)
BEFORE=$(awk 'NR>1{print $4}' "$BK_DIR/tcp-listeners-before.txt" 2>/dev/null | sort -u || true)
GONE=$(comm -23 <(echo "$BEFORE") <(echo "$AFTER") | grep -v '^$' || true)
if [ -n "$GONE" ]; then
  echo "⚠ Исчезли из списка слушателей (проверьте, что это не из-за нас):"
  echo "$GONE" | sed 's/^/    /'
else
  echo "✓ Все порты, слушавшиеся до включения, по-прежнему слушаются."
fi

cat <<'EOF'

══════════════════════════════════════════════════════════════
Проверка (во второй вкладке терминала):
    ssh <пользователь>@<ip>     ← SSH должен работать
    ss -tlnp                    ← старые порты на месте
    systemctl --failed          ← пусто

Если SSH недоступен — немедленный откат:
    sudo ufw disable

Откат по-крупному (все прежние iptables):
    sudo iptables-restore < /root/firewall-backup-<дата>/iptables-save.txt
══════════════════════════════════════════════════════════════
EOF
