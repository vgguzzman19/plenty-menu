import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import Menu from "@/components/Menu";
import SiteTools from "@/components/SiteTools";
import { T } from "@/components/Text";
import { getCategories, getProducts } from "@/lib/storage";

export const metadata: Metadata = {
  title: "Plenty · Pedir",
  description: "La carta de Plenty a pantalla completa: elige, personaliza y envía tu pedido a cocina desde la mesa.",
};

type Props = { searchParams: Promise<{ mesa?: string | string[] }> };

/**
 * The kiosk on its own, filling the screen: a thin bar (back to the website,
 * language, light/dark), then the categories and the dishes.
 * /pedir?mesa=5 (a QR on each table) fills in the table number.
 */
export default function Pedir({ searchParams }: Props) {
  return (
    <div className="app">
      <header className="top app__bar">
        <Link className="top__mark app__back" href="/">
          <svg width="18" height="18" viewBox="0 0 16 16" aria-hidden="true">
            <path d="M10 3.5L5.5 8l4.5 4.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <span aria-hidden="true">Plenty</span>
          <span className="sr-only">
            <T k="backToWeb" />
          </span>
        </Link>
        <div className="top__end">
          <SiteTools />
        </div>
      </header>
      <main className="app__main">
        <Suspense fallback={<Loading />}>
          <LiveKiosk searchParams={searchParams} />
        </Suspense>
      </main>
    </div>
  );
}

/* The carta is read at request time, so dishes switched off in the panel never show. */
async function LiveKiosk({ searchParams }: Props) {
  await connection();
  const { mesa } = await searchParams;
  const n = Number(Array.isArray(mesa) ? mesa[0] : mesa);
  const table = Number.isInteger(n) && n >= 1 && n <= 999 ? n : undefined;
  const data = await Promise.all([getCategories(), getProducts()]).catch((err) => {
    console.error("Carta no disponible:", err);
    return null;
  });
  if (data) return <Menu categories={data[0]} products={data[1]} table={table} />;
  return (
    <div className="app__msg">
      <p className="empty">
        <T k="menuError" />
      </p>
    </div>
  );
}

function Loading() {
  return (
    <div className="app__msg" aria-busy="true">
      <div className="loading" aria-hidden="true">
        <span />
        <span />
        <span />
      </div>
    </div>
  );
}
