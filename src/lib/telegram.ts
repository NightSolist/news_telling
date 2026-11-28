/**
 * Интеграция с Telegram Mini App (Web App API).
 * Вне Telegram все функции — безопасные no-op.
 */

type ThemeParams = Record<string, string | undefined>;

type TelegramWebApp = {
  ready: () => void;
  expand: () => void;
  setHeaderColor: (color: string) => void;
  setBackgroundColor: (color: string) => void;
  themeParams: ThemeParams;
  colorScheme: "light" | "dark";
  HapticFeedback?: {
    impactOccurred: (style: "light" | "medium" | "heavy" | "rigid" | "soft") => void;
    notificationOccurred: (type: "success" | "error" | "warning") => void;
  };
  MainButton?: {
    text: string;
    color: string;
    textColor: string;
    isVisible: boolean;
    isProgressVisible: boolean;
    show: (progress?: boolean) => void;
    hide: () => void;
    showProgress: (leaveActive?: boolean) => void;
    hideProgress: (leaveActive?: boolean) => void;
    onClick: (fn: () => void) => void;
  };
  BackButton?: {
    isVisible: boolean;
    show: () => void;
    hide: () => void;
    onClick: (fn: () => void) => void;
  };
  onEvent: (event: string, fn: () => void) => void;
};

function webApp(): TelegramWebApp | null {
  if (typeof window === "undefined") return null;
  const tg = (window as unknown as { Telegram?: { WebApp?: TelegramWebApp } }).Telegram?.WebApp;
  return tg ?? null;
}

export function isTelegram(): boolean {
  return webApp() != null;
}

export function initTelegram(): TelegramWebApp | null {
  const tg = webApp();
  if (!tg) return null;
  try {
    tg.ready();
    tg.expand();
    const params = tg.themeParams ?? {};
    const root = document.documentElement;
    const map: Record<string, string> = {
      "--tg-bg": "bg_color",
      "--tg-text": "text_color",
      "--tg-hint": "hint_color",
      "--tg-link": "link_color",
      "--tg-button": "button_color",
      "--tg-button-text": "button_text_color",
      "--tg-secondary-bg": "secondary_bg_color",
    };
    for (const [cssVar, param] of Object.entries(map)) {
      const value = params[param];
      if (value) root.style.setProperty(cssVar, value);
    }
    document.body.classList.add("tg-app");
    if (params.bg_color) tg.setBackgroundColor(params.bg_color);
    if (params.bg_color) tg.setHeaderColor(params.bg_color);
  } catch {
    /* Web App API может быть недоступен в старых клиентах */
  }
  return tg;
}

export function hapticImpact(style: "light" | "medium" | "heavy" = "light") {
  try {
    webApp()?.HapticFeedback?.impactOccurred(style);
  } catch {
    /* no-op */
  }
}

export function hapticNotify(type: "success" | "error" | "warning") {
  try {
    webApp()?.HapticFeedback?.notificationOccurred(type);
  } catch {
    /* no-op */
  }
}

export function setMainButton(
  tg: TelegramWebApp | null,
  text: string,
  onClick: () => void,
  progress = false,
) {
  if (!tg?.MainButton) return;
  try {
    tg.MainButton.text = text;
    const params = tg.themeParams ?? {};
    if (params.button_color) tg.MainButton.color = params.button_color;
    if (params.button_text_color) tg.MainButton.textColor = params.button_text_color;
    tg.MainButton.onClick(onClick);
    tg.MainButton.show(progress);
    if (progress) tg.MainButton.showProgress(true);
    else tg.MainButton.hideProgress(true);
  } catch {
    /* no-op */
  }
}

export function setBackButton(tg: TelegramWebApp | null, visible: boolean, onClick: () => void) {
  if (!tg?.BackButton) return;
  try {
    tg.BackButton.onClick(onClick);
    if (visible) tg.BackButton.show();
    else tg.BackButton.hide();
  } catch {
    /* no-op */
  }
}