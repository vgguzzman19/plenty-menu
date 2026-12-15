import type { Metadata, Viewport } from "next";
import "./globals.css";
import "./kiosk.css";

export const metadata: Metadata = {
  title: "Plenty · Carta de brunch y lunch en Platja d'Aro",
  description:
    "La carta de Plenty, healthy brunch & lunch en Platja d'Aro, Costa Brava. Martes a viernes de 8:00 a 16:00, sábado y domingo de 8:30 a 17:00.",
  metadataBase: new URL("https://plenty-landing-page.serverpuntozero.es"),
  openGraph: {
    title: "Plenty · Healthy Brunch & Lunch en Platja d'Aro",
    description: "La carta de Plenty. Martes a viernes de 8:00 a 16:00, sábado y domingo de 8:30 a 17:00.",
    type: "website",
    locale: "es_ES",
    images: ["/images/hero-cafe.jpg"],
  },
  manifest: "/manifest.json",
  icons: { icon: "/icon.svg", apple: "/apple-touch-icon.png" },
  appleWebApp: { capable: true, statusBarStyle: "black-translucent", title: "Plenty." },
};

export const viewport: Viewport = {
  themeColor: "#5B3A26",
};

/* Before paint, as in the original menu: the saved theme and language (so the page
   never flashes the wrong one), then the installable app's service worker. */
const prefs = `try{var d=document.documentElement;if(localStorage.getItem("plenty-theme")==="dark")d.classList.add("dark");var l=localStorage.getItem("plenty-lang");if(l&&/^(es|ca|en|fr)$/.test(l))d.lang=l}catch(e){}`;
const sw = `if("serviceWorker" in navigator){addEventListener("load",function(){navigator.serviceWorker.register("/sw.js").catch(function(){})})}`;

/* Hides the pad's entrance pieces before hydration so they rise without a flash.
   Skipped under reduced motion; CSS reveals them anyway after 2.4 s if scripts fail. */
const enter = `try{if(!matchMedia('(prefers-reduced-motion: reduce)').matches)document.documentElement.setAttribute('data-enter','wait')}catch(e){}`;

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="es" data-type="place" suppressHydrationWarning>
      <head>
        <meta name="page-type" content="place" />
        <meta name="site-kind" content="other" />
        <meta name="page-kind" content="place" />
                <link rel="preload" href="/fonts/bricolage-variable-latin.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
        <script dangerouslySetInnerHTML={{ __html: prefs + enter }} />
        <script dangerouslySetInnerHTML={{ __html: sw }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
