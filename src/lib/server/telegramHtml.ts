/** Утилиты для parse_mode=HTML Telegram: экранирование и нарезка без разрыва тегов. */

/** Экранирование текста: & < > (как требует Telegram HTML). */
export function escapeHtml(text: string): string {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

/** Экранирование значения атрибута: то же + двойные кавычки. */
export function escapeHtmlAttr(text: string): string {
  return escapeHtml(text).replace(/"/g, "%22");
}

const TAG_RE = /<(\/?)([a-z][a-z0-9]*)\b[^>]*>/gi;

/** Закрывает все открытые теги в фрагменте (Telegram не принимает
 *  незакрытые <a>/<b>/<i> — ровно ошибка «Can't find end tag … "a"»). */
function closeOpenTags(fragment: string): string {
  // Хвост вида «<a href="…» (срез внутри тега, нет «>») — убираем целиком.
  fragment = fragment.replace(/<[^>]*$/, "");
  const open: string[] = [];
  for (const m of fragment.matchAll(TAG_RE)) {
    if (m[1]) {
      const idx = open.lastIndexOf(m[2]);
      if (idx >= 0) open.splice(idx, 1);
    } else {
      open.push(m[2]);
    }
  }
  let out = fragment;
  for (let i = open.length - 1; i >= 0; i--) out += `</${open[i]}>`;
  return out;
}

/** Тег-безопасное усечение: режет по границе строки, закрывает теги, ставит «…».
 *  Предполагается limit ≤ 4096 − запас (Telegram-лимит сообщения). */
export function truncateTelegramHtml(html: string, limit: number, suffix = "\n…"): string {
  if (html.length + suffix.length <= limit) return html;
  const reserve = suffix.length + 64; // запас на закрывающие теги
  let cut = html.lastIndexOf("\n", Math.max(0, limit - reserve));
  if (cut <= 0) cut = Math.max(1, limit - reserve);
  return `${closeOpenTags(html.slice(0, cut)).trimEnd()}${suffix}`;
}

/** Режет HTML на сообщения ≤ limit символов: только по границам строк
 *  (каждая строка дайджеста самодостаточна) + закрытие тегов на границе. */
export function splitTelegramHtml(html: string, limit = 4000): string[] {
  if (html.length <= limit) return [html];
  const chunks: string[] = [];
  let current = "";
  for (const rawLine of html.split("\n")) {
    let line = rawLine;
    // Один длинный «абзац» — усекаем тег-безопасно.
    if (line.length > limit) {
      if (current) {
        chunks.push(closeOpenTags(current));
        current = "";
      }
      chunks.push(truncateTelegramHtml(line, limit));
      continue;
    }
    const candidate = current ? `${current}\n${line}` : line;
    if (candidate.length > limit) {
      chunks.push(closeOpenTags(current));
      current = line;
    } else {
      current = candidate;
    }
  }
  if (current) chunks.push(closeOpenTags(current));
  return chunks.filter(Boolean);
}
