"use client";

import { useEffect, useRef } from "react";
import { gsap } from "gsap";

/**
 * Two bands of type that drift across the table and run faster, and lean, as the page
 * scrolls; scrolling back up turns them round. Adapted from React Bits <ScrollVelocity>
 * (reactbits.dev/text-animations/scroll-velocity) to GSAP, which the site already uses:
 * same idea (base speed + scroll-velocity factor 0→1000px/s ⇒ ×0→×5, wrap between one copy's
 * width, skew with the surge), without adding motion/react.
 * Decorative: the real navigation is the index bar, so the bands are hidden from readers.
 * Reduced motion: the bands stand still.
 */
type Row = { items: string[]; reverse?: boolean; outline?: boolean };

const COPIES = 4;
const wrap = (min: number, max: number, v: number) => {
  const r = max - min;
  return ((((v - min) % r) + r) % r) + min;
};

export default function Marquee({ rows }: { rows: Row[] }) {
  const root = useRef<HTMLDivElement>(null);
  const sig = rows.map((r) => r.items.join("|")).join("||");

  useEffect(() => {
    const el = root.current;
    if (!el || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const tracks = [...el.querySelectorAll<HTMLElement>("[data-track]")].map((t) => ({
      el: t,
      copy: t.firstElementChild as HTMLElement,
      dir: t.dataset.track === "rev" ? -1 : 1,
      x: 0,
      w: 0,
      setX: gsap.quickSetter(t, "x", "px"),
      setSkew: gsap.quickSetter(t, "skewX", "deg"),
      skew: 0,
    }));
    const measure = () => tracks.forEach((t) => (t.w = t.copy.offsetWidth));
    measure();
    const ro = new ResizeObserver(measure);
    tracks.forEach((t) => ro.observe(t.copy));

    let inView = false;
    const io = new IntersectionObserver(([e]) => (inView = e.isIntersecting));
    io.observe(el);

    let lastY = scrollY;
    let vel = 0; // smoothed scroll velocity, px/s
    let heading = 1;
    const BASE = 60; // px/s
    const tick = (_t: number, dMs: number) => {
      const dt = Math.min(dMs, 64) / 1000;
      if (dt <= 0) return;
      const y = scrollY;
      const raw = (y - lastY) / dt;
      lastY = y;
      vel += (raw - vel) * (1 - Math.exp(-dMs / 120));
      if (!inView) return;
      const factor = (vel / 1000) * 5;
      if (factor < -0.05) heading = -1;
      else if (factor > 0.05) heading = 1;
      const surge = Math.tanh(Math.abs(vel) / 1600);
      tracks.forEach((t) => {
        const move = heading * t.dir * BASE * dt;
        t.x += move + move * Math.abs(factor);
        if (t.w) t.setX(wrap(-t.w, 0, t.x));
        t.skew += (-heading * t.dir * 8 * surge - t.skew) * (1 - Math.exp(-dMs / 110));
        t.setSkew(t.skew);
      });
    };
    gsap.ticker.add(tick);
    return () => {
      gsap.ticker.remove(tick);
      ro.disconnect();
      io.disconnect();
    };
  }, [sig]);

  return (
    <div className="marquee" ref={root} aria-hidden="true">
      {rows.map((r, i) => (
        <div className={r.outline ? "marquee__row marquee__row--outline" : "marquee__row"} key={i}>
          <div className="marquee__track" data-track={r.reverse ? "rev" : "fwd"}>
            {Array.from({ length: COPIES }, (_, c) => (
              <span className="marquee__copy" key={c}>
                {r.items.map((it, j) => (
                  <span className="marquee__item" key={j}>
                    {it}
                    <Star />
                  </span>
                ))}
              </span>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

function Star() {
  return (
    <svg className="marquee__star" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 1.5l2.6 7.9 7.9 2.6-7.9 2.6L12 22.5l-2.6-7.9L1.5 12l7.9-2.6z" fill="currentColor" />
    </svg>
  );
}
