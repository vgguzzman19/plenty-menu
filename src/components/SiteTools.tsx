"use client";

import { useEffect, useRef, useState } from "react";
import { LANGS, ui } from "@/lib/i18n";
import { setLang, toggleDark, useDark, useLang } from "@/lib/prefs";
import { site } from "@/lib/site-text";

type InstallEvent = Event & { prompt?: () => void; userChoice?: Promise<{ outcome: string }> };

/**
 * Header tools from the original menu: language (es · ca · en · fr), light/dark,
 * and "install as an app" (Android prompt, or Safari's steps on iPhone).
 */
export default function SiteTools() {
  const lang = useLang();
  const dark = useDark();
  const u = ui[lang];
  const t = site[lang];
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  /* Language menu closes on outside click and Escape */
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  /* Install: Chrome/Android announce it; iOS Safari never does, so it gets steps */
  const [installable, setInstallable] = useState(false);
  const deferred = useRef<InstallEvent | null>(null);
  const iosRef = useRef(false);
  const iosDialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const standalone =
      matchMedia("(display-mode: standalone)").matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone === true;
    let dismissed = false;
    try {
      dismissed = localStorage.getItem("plenty-pwa-dismissed") === "1";
    } catch {}
    if (standalone || dismissed) return;
    iosRef.current = /iphone|ipad|ipod/i.test(navigator.userAgent);
    const onPrompt = (e: Event) => {
      e.preventDefault();
      deferred.current = e as InstallEvent;
      setInstallable(true);
    };
    const onInstalled = () => setInstallable(false);
    addEventListener("beforeinstallprompt", onPrompt);
    addEventListener("appinstalled", onInstalled);
    let raf = 0;
    if (iosRef.current) raf = requestAnimationFrame(() => setInstallable(true));
    return () => {
      cancelAnimationFrame(raf);
      removeEventListener("beforeinstallprompt", onPrompt);
      removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  const dismissInstall = () => {
    setInstallable(false);
    try {
      localStorage.setItem("plenty-pwa-dismissed", "1");
    } catch {}
  };
  const install = async () => {
    if (deferred.current?.prompt) {
      deferred.current.prompt();
      try {
        await deferred.current.userChoice;
      } catch {}
      deferred.current = null;
      dismissInstall();
    } else if (iosRef.current) {
      iosDialog.current?.showModal();
    }
  };

  return (
    <div className="tools">
      <div className="lang" ref={wrapRef}>
        <button
          type="button"
          className="tool"
          aria-expanded={open}
          aria-haspopup="true"
          aria-label={u.langLabel}
          onClick={() => setOpen((o) => !o)}
        >
          <Globe />
          <span className="tool__code">{lang.toUpperCase()}</span>
        </button>
        {open && (
          <ul className="lang__menu" role="list">
            {LANGS.map((l) => (
              <li key={l.code}>
                <button
                  type="button"
                  lang={l.code}
                  aria-current={l.code === lang ? "true" : undefined}
                  onClick={() => {
                    setLang(l.code);
                    setOpen(false);
                  }}
                >
                  {l.label}
                  {l.code === lang && <Check />}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <button type="button" className="tool" onClick={toggleDark} aria-label={dark ? t.darkOff : t.darkOn} aria-pressed={dark}>
        {dark ? <Sun /> : <Moon />}
      </button>

      {installable && (
        <button type="button" className="tool tool--install" onClick={install} aria-label={u.installButton} title={u.installButton}>
          <Download />
        </button>
      )}

      <dialog
        className="nota sheet-dialog"
        ref={iosDialog}
        aria-labelledby="ios-t"
        onClick={(e) => e.target === e.currentTarget && iosDialog.current?.close()}
        onClose={dismissInstall}
      >
        <div className="nota__paper">
          <div className="nota__head">
            <h2 id="ios-t" className="dlg__title">{u.installIOSTitle}</h2>
          </div>
          <ol className="steps">
            <li>{u.installIOSStep1}</li>
            <li>{u.installIOSStep2}</li>
          </ol>
          <div className="nota__actions">
            <button type="button" className="btn" onClick={() => iosDialog.current?.close()}>
              {u.installIOSGotIt}
            </button>
          </div>
        </div>
      </dialog>
    </div>
  );
}

function Globe() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeWidth="1.8" />
      <path d="M3 12h18M12 3c2.6 2.6 3.8 5.6 3.8 9s-1.2 6.4-3.8 9c-2.6-2.6-3.8-5.6-3.8-9S9.4 5.6 12 3Z" fill="none" stroke="currentColor" strokeWidth="1.8" />
    </svg>
  );
}
function Check() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
      <path d="M3 8.5l3.2 3.2L13 5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
function Moon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5Z" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
    </svg>
  );
}
function Sun() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="4.2" fill="none" stroke="currentColor" strokeWidth="1.8" />
      <path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M5.3 18.7l1.6-1.6M17.1 6.9l1.6-1.6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}
function Download() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 3.5v11M7.5 10.5 12 15l4.5-4.5M5 19.5h14" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
