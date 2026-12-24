import type { Metadata, Viewport } from "next";
import "./globals.css";
import { ThemeProvider } from "@/context/ThemeContext";
import { APP_AUTHOR, APP_CONTACT_EMAIL } from "@/lib/app-info";

export const metadata: Metadata = {
  title: "Bizu Tracker — Estudo Estratégico para Concursos",
  description:
    "Edital verticalizado, ciclos de estudo ponderados, cronômetro líquido, Bizuário por questões, flashcards SM-2 e estatísticas.",
  authors: [{ name: APP_AUTHOR, url: `mailto:${APP_CONTACT_EMAIL}` }],
  creator: APP_AUTHOR,
  publisher: APP_AUTHOR,
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Bizu Tracker",
  },
  icons: {
    icon: "/icon.svg",
    apple: "/icon.svg",
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f8fafc" },
    { media: "(prefers-color-scheme: dark)", color: "#090d16" },
  ],
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
};

const themeInitScript = `
(function() {
  try {
    var t = localStorage.getItem('bizu_tracker_theme_v1') || 'dark';
    var r = document.documentElement;
    if (t === 'light') {
      r.classList.remove('dark');
      r.classList.add('light');
      r.style.colorScheme = 'light';
    } else {
      r.classList.add('dark');
      r.classList.remove('light');
      r.style.colorScheme = 'dark';
    }
  } catch (e) {}
})();
`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR" className="dark h-full antialiased" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className="min-h-full flex flex-col bg-slate-50 dark:bg-[#090d16] text-slate-900 dark:text-slate-100 selection:bg-indigo-500/20 dark:selection:bg-indigo-500/30 selection:text-indigo-900 dark:selection:text-indigo-200">
        <ThemeProvider>{children}</ThemeProvider>
      </body>
    </html>
  );
}
