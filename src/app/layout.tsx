import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Plenty · Healthy Brunch & Lunch en Platja d'Aro",
  description:
    "Healthy brunch & lunch en Platja d'Aro, Costa Brava. Cocina abierta de 8:00 a 16:00. Reserva mesa por Instagram.",
  metadataBase: new URL("https://plenty-landing-page.serverpuntozero.es"),
  openGraph: {
    title: "Plenty · Healthy Brunch & Lunch en Platja d'Aro",
    description: "Healthy brunch & lunch en Platja d'Aro, Costa Brava. Cocina abierta de 8:00 a 16:00.",
    type: "website",
    locale: "es_ES",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es" data-type="place">
      <head>
        <meta name="page-type" content="place" />
        <meta name="site-kind" content="other" />
        <meta name="page-kind" content="place" />
        <link rel="icon" href="/icon.svg" />
        <link
          rel="preload"
          href="/fonts/fraunces-variable-latin.woff2"
          as="font"
          type="font/woff2"
          crossOrigin="anonymous"
        />
        <link
          rel="preload"
          href="/fonts/inter-variable-latin.woff2"
          as="font"
          type="font/woff2"
          crossOrigin="anonymous"
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
