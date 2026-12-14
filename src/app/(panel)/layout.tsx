import type { Metadata, Viewport } from "next";
import "./panel.css";

export const metadata: Metadata = {
  title: "Plenty · Panel",
  robots: { index: false, follow: false },
  manifest: "/manifest.json",
  icons: { icon: "/icons/icon-192.png", apple: "/apple-touch-icon.png" },
};

export const viewport: Viewport = {
  themeColor: "#5B3A26",
};

export default function PanelLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="es" suppressHydrationWarning>
      <head>
        <link rel="preload" href="/fonts/bricolage-variable-latin.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
      </head>
      <body>{children}</body>
    </html>
  );
}
