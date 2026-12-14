"use client";

import { useSyncExternalStore } from "react";
import { LANGS, detectDeviceLang, type Lang } from "./i18n";

/*
 * Visitor preferences kept on the device, as in the original menu:
 * language ("plenty-lang", else the phone's language) and theme ("plenty-theme").
 * Small external stores so every component reads the same value without a provider.
 */

const LANG_KEY = "plenty-lang";
const THEME_KEY = "plenty-theme";

function store<T>(read: () => T) {
  const listeners = new Set<() => void>();
  let cache: T | undefined;
  return {
    get: () => (cache === undefined ? (cache = read()) : cache),
    set: (value: T) => {
      cache = value;
      listeners.forEach((l) => l());
    },
    subscribe: (l: () => void) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
  };
}

const langStore = store<Lang>(() => {
  try {
    const saved = localStorage.getItem(LANG_KEY) as Lang | null;
    if (saved && LANGS.some((l) => l.code === saved)) return saved;
  } catch {}
  return detectDeviceLang();
});

export function useLang(): Lang {
  return useSyncExternalStore(langStore.subscribe, langStore.get, () => "es");
}

export function setLang(lang: Lang) {
  try {
    localStorage.setItem(LANG_KEY, lang);
  } catch {}
  document.documentElement.lang = lang;
  langStore.set(lang);
}

const themeStore = store<boolean>(() => document.documentElement.classList.contains("dark"));

export function useDark(): boolean {
  return useSyncExternalStore(themeStore.subscribe, themeStore.get, () => false);
}

export function toggleDark() {
  const next = !themeStore.get();
  document.documentElement.classList.toggle("dark", next);
  try {
    localStorage.setItem(THEME_KEY, next ? "dark" : "light");
  } catch {}
  themeStore.set(next);
}
