"use client";

import { useSyncExternalStore } from "react";

const noop = () => () => {};

/** The year in the footer, read on the client so the page stays prerenderable. */
export default function CurrentYear({ fallback }: { fallback: number }) {
  return <>{useSyncExternalStore(noop, () => new Date().getFullYear(), () => fallback)}</>;
}
