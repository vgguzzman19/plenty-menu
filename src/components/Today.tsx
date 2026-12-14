"use client";

import { useSyncExternalStore } from "react";
import { hours } from "@/lib/carta";
import { useLang } from "@/lib/prefs";
import { site } from "@/lib/site-text";

const noop = () => () => {};
const madridDay = () => new Date(new Date().toLocaleString("en-US", { timeZone: "Europe/Madrid" })).getDay();

/** Today's hours in Platja d'Aro time, read on the client so the page stays prerendered. */
export default function Today() {
  const day = useSyncExternalStore(noop, madridDay, () => null);
  const t = site[useLang()];
  if (day === null) return <>{t.todayFallback}</>;
  const row = day === 1 ? hours[0] : day === 0 || day === 6 ? hours[2] : hours[1];
  if (!row.open) return <>{t.todayClosed(t.days[day])}</>;
  const [from, to] = row.time.split(" a ");
  return <>{t.todayOpen(t.days[day], from, to)}</>;
}
