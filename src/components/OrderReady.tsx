"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { LANGS, ui, type Lang } from "@/lib/i18n";
import { setLang } from "@/lib/prefs";
import { euros } from "@/lib/carta";
import { site } from "@/lib/site-text";
import { GOOGLE_REVIEW_URL } from "@/lib/links";
import { isNearVenue, type GeoReading } from "@/lib/venue";
import { LocationPinIcon, ReceiptIcon, ServiceBellIcon, StarIcon } from "./icons";

/*
 * "Pedir ya": the guest tells the waiter their table is ready to order, or asks
 * for the bill (then a one-question survey). Same flow and server checks as the
 * original menu: location must be inside Plenty (or the owner's test mode), one
 * pending call per table and type, a 90 s cooldown, a ding and a buzz.
 */

const TABLE_KEY = "plenty-table-number";
const TEST_KEY = "plenty-test-call";
const COOLDOWN_MS = 90_000;
const HINT_DELAY_MS = 4500;
export const CALL_EVENT = "plenty:call";

function vibrate(pattern: number | number[]) {
  if (typeof navigator !== "undefined" && "vibrate" in navigator) navigator.vibrate(pattern);
}

// Synthesised two-note ding; must run inside the tap (Safari blocks audio otherwise).
function playConfirmSound() {
  try {
    type W = typeof window & { webkitAudioContext?: typeof AudioContext };
    const Ctx = window.AudioContext || (window as W).webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    const now = ctx.currentTime;
    const tone = (freq: number, start: number, duration: number) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0, now + start);
      gain.gain.linearRampToValueAtTime(0.2, now + start + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, now + start + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + start);
      osc.stop(now + start + duration);
    };
    tone(880, 0, 0.12);
    tone(1318.5, 0.1, 0.22);
    setTimeout(() => ctx.close(), 600);
  } catch {}
}

type Status = "idle" | "geoAsk" | "modal" | "sending" | "sent" | "survey" | "surveyLow" | "surveyHappy" | "surveyDone" | "cooldown";
type RequestType = "order" | "bill";
type GeoState =
  { state: "checking" } | { state: "ok"; reading: GeoReading } | { state: "test" } | { state: "denied" | "far" | "unavailable" };

const IN_MODAL: Status[] = ["modal", "sending", "sent", "survey", "surveyLow", "surveyHappy", "surveyDone"];

/** The nota as it stands on this phone: sent with an order call so the waiter needn't write it down. */
/** price is per unit, extras included; extras and options are product ids, removed are positions in the dish's ingredient list. */
export type NoteLine = { productId: number; qty: number; price: number; extras?: number[]; options?: number[]; removed?: number[]; note?: string };

export default function OrderReady({
  lang,
  note = [],
  onNoteSent,
  table,
}: {
  lang: Lang;
  note?: NoteLine[];
  onNoteSent?: (call: { id: number; table: number }) => void;
  /** The table from the link (a QR on the table): wins over the one this phone remembers. */
  table?: number;
}) {
  const t = ui[lang];
  const s = site[lang];

  const [status, setStatus] = useState<Status>("idle");
  const [tableNumber, setTableNumber] = useState(1);
  const [requestType, setRequestType] = useState<RequestType>("order");
  const noteCount = note.reduce((n, l) => n + l.qty, 0);
  const noteTotal = note.reduce((sum, l) => sum + l.qty * l.price, 0);
  const sendsNote = requestType === "order" && noteCount > 0;
  const [error, setError] = useState("");
  const [rating, setRating] = useState<number | null>(null);
  const [comment, setComment] = useState("");
  const [surveySending, setSurveySending] = useState(false);
  const [geo, setGeo] = useState<GeoState>({ state: "checking" });
  const [ios, setIos] = useState(false);
  const [testPassword, setTestPassword] = useState<string | null>(null);
  const [testOpen, setTestOpen] = useState(false);
  const [testInput, setTestInput] = useState("");
  const [testError, setTestError] = useState("");
  const [testChecking, setTestChecking] = useState(false);
  const [hint, setHint] = useState(false);

  const modalRef = useRef<HTMLDialogElement>(null);
  const geoRef = useRef<HTMLDialogElement>(null);
  const hintRef = useRef<HTMLDialogElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const afterClose = useRef<Status>("idle");

  /* Restore the last table, the test mode of this browser session, and the platform */
  useEffect(() => {
    const raf = requestAnimationFrame(() => {
      try {
        const saved = localStorage.getItem(TABLE_KEY);
        if (table) {
          setTableNumber(table);
          localStorage.setItem(TABLE_KEY, String(table));
        } else if (saved) setTableNumber(Math.max(1, parseInt(saved) || 1));
        const test = sessionStorage.getItem(TEST_KEY);
        if (test) setTestPassword(test);
      } catch {}
      setIos(/iphone|ipad|ipod/i.test(navigator.userAgent));
    });
    return () => cancelAnimationFrame(raf);
  }, [table]);

  /* The button waits off-screen while the cover is in view (it would sit on "Ver la carta") */
  const [onCover, setOnCover] = useState(true);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    let raf = 0;
    const check = () => {
      raf = 0;
      const cover = document.getElementById("hoja");
      const covered = !!cover && scrollY < cover.offsetHeight * 0.55;
      setOnCover(covered);
      if (!covered) setSeen(true);
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(check);
    };
    raf = requestAnimationFrame(check);
    addEventListener("scroll", onScroll, { passive: true });
    return () => {
      removeEventListener("scroll", onScroll);
      cancelAnimationFrame(raf);
    };
  }, []);

  /* The tip appears a few seconds after the button does, on every visit, as in the original */
  useEffect(() => {
    if (!seen) return;
    const timer = setTimeout(() => setHint(true), HINT_DELAY_MS);
    return () => clearTimeout(timer);
  }, [seen]);
  useEffect(() => {
    if (!hint) return;
    // Never on top of another sheet or while the guest is typing: try again a little later.
    let timer = 0;
    const show = () => {
      const d = hintRef.current;
      if (!d || d.open) return;
      if (document.querySelector("dialog[open]") || document.activeElement?.tagName === "INPUT") {
        timer = window.setTimeout(show, 3000);
        return;
      }
      d.showModal();
      vibrate([20, 40, 20]);
    };
    show();
    return () => clearTimeout(timer);
  }, [hint]);

  /* Keep the native dialogs in step with the flow */
  useEffect(() => {
    const m = modalRef.current;
    if (m && IN_MODAL.includes(status) && !m.open) m.showModal();
    const g = geoRef.current;
    if (g && status === "geoAsk" && !g.open) g.showModal();
  }, [status]);

  useEffect(() => {
    if (status !== "cooldown") return;
    const timer = setTimeout(() => setStatus("idle"), COOLDOWN_MS);
    return () => clearTimeout(timer);
  }, [status]);

  const closeModal = (next: Status) => {
    afterClose.current = next;
    modalRef.current?.close();
  };

  const locate = useCallback(() => {
    if (!("geolocation" in navigator)) {
      setGeo({ state: "unavailable" });
      return;
    }
    setGeo({ state: "checking" });
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const reading = {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracy: pos.coords.accuracy,
        };
        setGeo((prev) => (prev.state === "test" ? prev : isNearVenue(reading) ? { state: "ok", reading } : { state: "far" }));
      },
      (err) =>
        setGeo((prev) =>
          prev.state === "test"
            ? prev
            : {
                state: err.code === err.PERMISSION_DENIED ? "denied" : "unavailable",
              },
        ),
      { enableHighAccuracy: true, timeout: 12_000, maximumAge: 60_000 },
    );
  }, []);

  /* Location already allowed: straight to the table. Otherwise explain first. */
  const openFlow = useCallback(
    async (type: RequestType = "order") => {
      if (status !== "idle") return;
      setError("");
      setRequestType(type);
      setRating(null);
      setComment("");
      if (testPassword) {
        setGeo({ state: "test" });
        setStatus("modal");
        return;
      }
      let granted = false;
      try {
        const perm = await navigator.permissions?.query({
          name: "geolocation" as PermissionName,
        });
        granted = perm?.state === "granted";
      } catch {}
      if (granted) {
        setStatus("modal");
        locate();
      } else {
        setStatus("geoAsk");
      }
    },
    [status, testPassword, locate],
  );

  /* The nota's "call the waiter" button opens the same flow */
  useEffect(() => {
    const onCall = () => openFlow("order");
    addEventListener(CALL_EVENT, onCall);
    return () => removeEventListener(CALL_EVENT, onCall);
  }, [openFlow]);

  const allowLocation = () => {
    locate(); // inside the tap: iOS ignores the request otherwise
    geoRef.current?.close();
    setStatus("modal");
  };

  /* Test mode without sharing location: straight to the table sheet with the password box open */
  const openTest = () => {
    setGeo({ state: "unavailable" });
    setTestOpen(true);
    setTestError("");
    geoRef.current?.close();
    setStatus("modal");
  };

  async function unlockTest(e: React.FormEvent) {
    e.preventDefault();
    if (!testInput) return;
    setTestChecking(true);
    setTestError("");
    try {
      const res = await fetch("/api/table-calls/test-unlock", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password: testInput }),
      });
      const d = await res.json().catch(() => ({}));
      if (res.ok) {
        setTestPassword(testInput);
        try {
          sessionStorage.setItem(TEST_KEY, testInput);
        } catch {}
        setGeo({ state: "test" });
        setTestOpen(false);
        setTestInput("");
      } else {
        setTestError(d.error || "Contraseña incorrecta");
      }
    } catch {
      setTestError("No se pudo comprobar. Inténtalo de nuevo.");
    }
    setTestChecking(false);
  }

  function exitTest() {
    setTestPassword(null);
    try {
      sessionStorage.removeItem(TEST_KEY);
    } catch {}
    locate();
  }

  async function sendFeedback(r: number, c: string | null) {
    try {
      await fetch("/api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tableNumber, rating: r, comment: c }),
      });
    } catch {}
  }

  function rate(r: number) {
    setRating(r);
    if (r >= 4) {
      sendFeedback(r, null);
      setStatus("surveyHappy");
    } else {
      setStatus("surveyLow");
    }
  }

  async function submitLow(c: string | null) {
    if (!rating) return;
    setSurveySending(true);
    await sendFeedback(rating, c);
    setSurveySending(false);
    setStatus("surveyDone");
    setTimeout(() => closeModal("cooldown"), 1600);
  }

  async function confirmCall() {
    if (geo.state !== "ok" && geo.state !== "test") return;
    vibrate(15);
    playConfirmSound();
    setStatus("sending");
    setError("");
    try {
      localStorage.setItem(TABLE_KEY, String(tableNumber));
    } catch {}
    try {
      const res = await fetch("/api/table-calls", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          {
            tableNumber,
            type: requestType,
            ...(geo.state === "test" ? { testPassword } : geo.reading),
            ...(sendsNote ? { items: note.map(({ productId, qty, extras, options, removed, note }) => ({ productId, qty, extras, options, removed, note })) } : {}),
          },
        ),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        if (d.code === "too_far") {
          setGeo({ state: "far" });
          setStatus("modal");
          return;
        }
        if (typeof d.code === "string" && d.code.startsWith("test_")) {
          // The saved test password no longer works: ask for it again
          setTestPassword(null);
          try {
            sessionStorage.removeItem(TEST_KEY);
          } catch {}
          setGeo({ state: "unavailable" });
          setTestOpen(true);
          setTestError(d.error || "Contraseña incorrecta");
          setStatus("modal");
          return;
        }
        if (d.code === "location_required") {
          setGeo({ state: "unavailable" });
          setStatus("modal");
          return;
        }
        throw new Error();
      }
      const sent = (await res.json().catch(() => null)) as { id?: number } | null;
      setStatus("sent");
      if (sendsNote) onNoteSent?.({ id: sent?.id ?? 0, table: tableNumber });
      if (requestType === "bill") setTimeout(() => setStatus("survey"), 1600);
      else setTimeout(() => closeModal("cooldown"), 1600);
    } catch {
      setError(t.errorMsg);
      setStatus("modal");
    }
  }

  const cooling = status === "cooldown";
  const canSend = geo.state === "ok" || geo.state === "test";

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        className="call"
        data-cooling={cooling || undefined}
        data-away={(onCover && status === "idle") || undefined}
        onClick={() => openFlow("order")}
        disabled={cooling || status === "sending"}
      >
        {cooling ? <Check /> : <ServiceBellIcon className="call__icon" />}
        {cooling ? t.orderButtonSent : t.orderButton}
      </button>

      {/* Tip: how calling the waiter works, with the language picker */}
      <dialog
        className="nota sheet-dialog"
        ref={hintRef}
        aria-labelledby="hint-t"
        onClose={() => {
          setHint(false);
          buttonRef.current?.animate([{ transform: "scale(1)" }, { transform: "scale(1.08)" }, { transform: "scale(1)" }], {
            duration: 700,
            iterations: 2,
            easing: "ease-in-out",
          });
        }}
      >
        <div className="nota__paper dlg">
          <div className="dlg__top">
            <span className="tag">{t.hintBadge}</span>
            <div className="langs" role="group" aria-label={t.langLabel}>
              {LANGS.map((l) => (
                <button key={l.code} type="button" lang={l.code} aria-pressed={l.code === lang} onClick={() => setLang(l.code)}>
                  {l.code.toUpperCase()}
                </button>
              ))}
            </div>
          </div>
          <ServiceBellIcon className="dlg__icon" />
          <h2 id="hint-t" className="dlg__title">
            {t.hintTitle}
          </h2>
          <p className="dlg__text">{t.hintDesc}</p>
          <div className="nota__actions">
            <button type="button" className="btn" onClick={() => hintRef.current?.close()} autoFocus>
              {t.hintButton}
            </button>
          </div>
        </div>
      </dialog>

      {/* Why we ask for location, before the browser asks */}
      <dialog
        className="nota sheet-dialog"
        ref={geoRef}
        aria-labelledby="geo-t"
        onClick={(e) => e.target === e.currentTarget && geoRef.current?.close()}
        onClose={() => setStatus((s) => (s === "geoAsk" ? "idle" : s))}
      >
        <div className="nota__paper dlg">
          <LocationPinIcon className="dlg__icon" />
          <h2 id="geo-t" className="dlg__title">
            {t.geoAskTitle}
          </h2>
          <p className="dlg__text">{t.geoAskDesc}</p>
          <p className="dlg__small">{t.geoAskPrivacy}</p>
          <div className="nota__actions">
            <button type="button" className="btn" onClick={allowLocation}>
              {t.geoAskAllow}
            </button>
            <button type="button" className="btn btn--line" onClick={() => geoRef.current?.close()}>
              {t.geoAskLater}
            </button>
          </div>
          <button type="button" className="link dlg__small" onClick={openTest}>
            <Key /> Modo prueba
          </button>
        </div>
      </dialog>

      {/* Table, call or bill; then the confirmation and, for the bill, the survey */}
      <dialog
        className="nota sheet-dialog"
        ref={modalRef}
        aria-labelledby="call-t"
        onClick={(e) => e.target === e.currentTarget && status === "modal" && closeModal("idle")}
        onCancel={(e) => {
          if (status === "sending") e.preventDefault();
        }}
        onClose={() => {
          const next = afterClose.current;
          afterClose.current = "idle";
          setStatus((s) => (s === "modal" || s === "sending" ? next : next === "idle" ? "cooldown" : next));
        }}
      >
        <div className="nota__paper dlg">
          {status === "sent" ? (
            <div className="dlg__done">
              <span className="dlg__check">
                <Check />
              </span>
              <h2 id="call-t" className="dlg__title">
                {requestType === "bill" ? t.billSuccessTitle : t.successTitle}
              </h2>
              <p className="dlg__text">
                {requestType === "bill" ? t.billSuccessDesc : t.successDesc} {tableNumber}.
              </p>
            </div>
          ) : status === "survey" ? (
            <div className="dlg__done">
              <h2 id="call-t" className="dlg__title">
                {t.surveyTitle}
              </h2>
              <p className="dlg__text">{t.surveyDesc}</p>
              <div className="stars">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button key={n} type="button" onClick={() => rate(n)} aria-label={`${n} / 5`}>
                    <StarIcon className="stars__icon" />
                  </button>
                ))}
              </div>
            </div>
          ) : status === "surveyLow" ? (
            <div>
              <h2 id="call-t" className="dlg__title">
                {t.surveyLowTitle}
              </h2>
              <label className="dlg__text" htmlFor="survey-c">
                {t.surveyLowDesc}
              </label>
              <textarea
                id="survey-c"
                className="field"
                rows={3}
                maxLength={500}
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder={t.surveyLowPlaceholder}
              />
              <div className="nota__actions">
                <button type="button" className="btn" disabled={surveySending} onClick={() => submitLow(comment.trim() || null)}>
                  {surveySending ? "…" : t.surveyLowSubmit}
                </button>
                <button type="button" className="btn btn--line" disabled={surveySending} onClick={() => submitLow(null)}>
                  {t.surveyLowSkip}
                </button>
              </div>
            </div>
          ) : status === "surveyHappy" ? (
            <div className="dlg__done">
              <StarIcon className="dlg__icon" filled />
              <h2 id="call-t" className="dlg__title">
                {t.surveyHappyTitle}
              </h2>
              <p className="dlg__text">{t.surveyHappyDesc}</p>
              <div className="nota__actions nota__actions--center">
                <a
                  className="btn"
                  href={GOOGLE_REVIEW_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => closeModal("cooldown")}
                >
                  {t.surveyHappyBtn}
                </a>
                <button type="button" className="btn btn--line" onClick={() => closeModal("cooldown")}>
                  {t.surveyHappySkip}
                </button>
              </div>
            </div>
          ) : status === "surveyDone" ? (
            <div className="dlg__done">
              <span className="dlg__check">
                <Check />
              </span>
              <h2 id="call-t" className="dlg__title">
                {t.surveyThanks}
              </h2>
            </div>
          ) : (
            <>
              <div className="nota__head">
                <h2 id="call-t" className="dlg__title">
                  {t.modalTitle}
                </h2>
                <div className="dlg__head-actions">
                  <button
                    type="button"
                    className="dlg__key"
                    aria-label="Modo prueba"
                    title="Modo prueba"
                    onClick={() => {
                      setTestOpen((v) => !v);
                      setTestError("");
                    }}
                  >
                    <Key />
                  </button>
                  <button type="button" className="nota__close" onClick={() => closeModal("idle")} aria-label="Cerrar">
                    <Close />
                  </button>
                </div>
              </div>

              <div className="segment" role="group">
                {(["order", "bill"] as RequestType[]).map((rt) => (
                  <button key={rt} type="button" aria-pressed={requestType === rt} onClick={() => setRequestType(rt)}>
                    {rt === "order" ? <ServiceBellIcon className="segment__icon" /> : <ReceiptIcon className="segment__icon" />}
                    {rt === "order" ? t.orderButton : t.billButton}
                  </button>
                ))}
              </div>

              {testOpen && geo.state !== "test" && (
                <form onSubmit={unlockTest} className="test">
                  <input
                    type="password"
                    className="field"
                    value={testInput}
                    onChange={(e) => setTestInput(e.target.value)}
                    placeholder="Contraseña de prueba"
                    aria-label="Contraseña de prueba"
                    autoComplete="off"
                  />
                  <button type="submit" className="btn" disabled={testChecking || !testInput}>
                    {testChecking ? "…" : "Activar"}
                  </button>
                  {testError && <p className="dlg__error">{testError}</p>}
                </form>
              )}

              <p className="dlg__text">{requestType === "bill" ? t.billModalDesc : t.modalDesc}</p>

              <div className="table">
                <button type="button" onClick={() => setTableNumber((n) => Math.max(1, n - 1))} aria-label="Restar mesa">
                  <Minus />
                </button>
                <output aria-live="polite">{tableNumber}</output>
                <button type="button" onClick={() => setTableNumber((n) => n + 1)} aria-label="Sumar mesa">
                  <Plus />
                </button>
              </div>
              <p className="dlg__small dlg__center">{t.tableWarning}</p>

              {requestType === "order" && noteCount > 0 && (
                <div className="send-note">
                  <ReceiptIcon className="send-note__icon" />
                  <span>
                    <strong>{s.sendNote}</strong>
                    <span className="send-note__info">{s.sendNoteInfo(noteCount, euros(noteTotal))}</span>
                  </span>
                </div>
              )}

              {geo.state === "test" && (
                <p className="notice notice--info">
                  Modo prueba: sin comprobar ubicación.{" "}
                  <button type="button" className="link" onClick={exitTest}>
                    Salir
                  </button>
                </p>
              )}
              {geo.state === "checking" && <p className="notice">{t.geoChecking}</p>}
              {(geo.state === "denied" || geo.state === "far" || geo.state === "unavailable") && (
                <div className="notice notice--warn">
                  <p>{geo.state === "denied" ? t.geoDenied : geo.state === "far" ? t.geoFar : t.geoUnavailable}</p>
                  {geo.state === "denied" && (
                    <ol className="steps">
                      <li>{ios ? t.geoDeniedStepIOS1 : t.geoDeniedStepAndroid1}</li>
                      <li>{ios ? t.geoDeniedStepIOS2 : t.geoDeniedStepAndroid2}</li>
                    </ol>
                  )}
                  <button type="button" className="link" onClick={locate}>
                    {t.geoRetry}
                  </button>
                </div>
              )}
              {error && <p className="notice notice--warn">{error}</p>}

              <button type="button" className="btn btn--wide" onClick={confirmCall} disabled={status === "sending" || !canSend}>
                {status === "sending"
                  ? requestType === "bill"
                    ? t.confirmBillBtnSending
                    : t.confirmBtnSending
                  : requestType === "bill"
                    ? t.confirmBillBtn
                    : t.confirmBtn}
              </button>
            </>
          )}
        </div>
      </dialog>
    </>
  );
}

function Check() {
  return (
    <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true">
      <path d="M4 10.5l4 4L16 6" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
function Plus() {
  return (
    <svg width="18" height="18" viewBox="0 0 16 16" aria-hidden="true">
      <path d="M8 2.5v11M2.5 8h11" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}
function Minus() {
  return (
    <svg width="18" height="18" viewBox="0 0 16 16" aria-hidden="true">
      <path d="M2.5 8h11" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}
function Close() {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
      <path d="M3.5 3.5l11 11M14.5 3.5l-11 11" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}
function Key() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M15 7a2 2 0 012 2m4 0a6 6 0 11-12 0 6 6 0 0112 0zM3 21l7.5-7.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
