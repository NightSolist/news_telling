import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#05070d",
};

export const metadata: Metadata = {
  title: "СВОДКА · Wire Desk — дайджест новостей из первоисточников",
  description:
    "Программное средство формирует сводку новостей из официальных лент первоисточников: дедупликация по SimHash, кластеризация сюжетов по TF-IDF и разбивка по темам.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ru">
      <body className="min-h-screen bg-ink-950 text-body antialiased">
        <script async src="https://telegram.org/js/telegram-web-app.js" />
        <div className="wire-bg" aria-hidden />
        <div className="wire-grid" aria-hidden />
        <div className="wire-scan" aria-hidden />
        <div className="wire-grain" aria-hidden />
        <div className="relative z-10">{children}</div>
      </body>
    </html>
  );
}