import type { ReactNode } from "react";
import { AuthProvider } from "../context/AuthProvider";
import { PreferencesProvider } from "../context/PreferencesProvider";
import "./globals.css";

export default function RootLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <html lang="ru" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: "if (document.cookie.split('; ').includes('moments_theme=light')) document.documentElement.dataset.theme = 'light'" }} />
      </head>
      <body>
        <AuthProvider>
          <PreferencesProvider>{children}</PreferencesProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
