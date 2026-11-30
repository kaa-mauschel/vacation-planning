import type { Metadata, Viewport } from "next";
import "./globals.css";
import ThemeSync from "@/components/ThemeSync";
import OfflineSync from "@/components/OfflineSync";

export const metadata: Metadata = {
  title: "Urlaubsplaner",
  description: "Gemeinsam Urlaube planen – Packliste, Route, Unterkünfte, Kosten und mehr.",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Urlaubsplaner",
  },
  icons: {
    icon: [{ url: "/icons/icon.svg", type: "image/svg+xml" }, { url: "/icons/icon-192.png", sizes: "192x192" }],
    apple: "/icons/apple-touch-icon.png",
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#0A1520" },
    { media: "(prefers-color-scheme: dark)", color: "#0A1520" },
  ],
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="de" data-theme="dunkel" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `
              try {
                var t = 'dunkel';
                try { t = localStorage.getItem('urlaubsplaner-app-theme') || 'dunkel'; } catch (e) {}
                if (t === 'nacht') t = 'dunkel';
                if (t === 'blush') t = 'hell';
                if (t === 'auto') t = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dunkel' : 'hell';
                if (t !== 'hell' && t !== 'dunkel') t = 'dunkel';
                document.documentElement.setAttribute('data-theme', t);
              } catch (e) {}
            `,
          }}
        />
      </head>
      <body>
        <ThemeSync />
        <OfflineSync />
        {children}
        <script
          dangerouslySetInnerHTML={{
            __html: `
              if ('serviceWorker' in navigator) {
                window.addEventListener('load', function () {
                  navigator.serviceWorker.register('/sw.js').catch(function(){});
                });
              }
            `,
          }}
        />
      </body>
    </html>
  );
}
