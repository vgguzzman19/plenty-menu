"use client";

import { useLayoutEffect, useRef } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useLang } from "@/lib/prefs";
import { site } from "@/lib/site-text";

gsap.registerPlugin(ScrollTrigger);

/**
 * The carta's head: the title set across the whole width, then the lead.
 * Two React Bits text effects, adapted to this page:
 * - <ScrollFloat> (reactbits.dev/text-animations/scroll-float): the letters float up,
 *   stretched, and settle as the head scrolls in (GSAP + ScrollTrigger, scrubbed, back.inOut(2),
 *   stagger 0.03, as in the original).
 * - <TextPressure> (reactbits.dev/text-animations/text-pressure): on desktop the letters
 *   nearest the pointer lighten and warm (variable weight here, since the title is already at
 *   its narrowest width), easing back as it leaves.
 * The title is fitted to the width of its column. Reduced motion: none of it runs.
 */
export default function CartaHead({ id }: { id: string }) {
  const lang = useLang();
  const t = site[lang];
  const title = useRef<HTMLHeadingElement>(null);

  /* fit the title to the column: measure at 100px, scale to the width */
  useLayoutEffect(() => {
    const h = title.current;
    if (!h) return;
    const line = h.firstElementChild as HTMLElement;
    const fit = () => {
      h.style.fontSize = "100px";
      const w = line.getBoundingClientRect().width;
      if (w) h.style.fontSize = `${Math.min((100 * h.clientWidth) / w, 520)}px`;
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(h);
    document.fonts?.ready.then(fit);
    return () => ro.disconnect();
  }, [lang]);

  useLayoutEffect(() => {
    const h = title.current;
    if (!h) return;
    const chars = [...h.querySelectorAll<HTMLElement>(".ctitle__ch")];
    const mm = gsap.matchMedia();
    mm.add("(prefers-reduced-motion: no-preference)", () => {
      /* Scroll Float */
      gsap.fromTo(
        chars,
        { autoAlpha: 0, yPercent: 120, scaleY: 2.3, scaleX: 0.7, transformOrigin: "50% 0%" },
        {
          autoAlpha: 1,
          yPercent: 0,
          scaleY: 1,
          scaleX: 1,
          ease: "back.inOut(2)",
          stagger: 0.03,
          scrollTrigger: { trigger: h, start: "top bottom-=8%", end: "bottom center+=10%", scrub: 0.6 },
        },
      );
    });
    mm.add("(prefers-reduced-motion: no-preference) and (pointer: fine) and (min-width: 761px)", () => {
      /* Text Pressure */
      const mouse = { x: -1e4, y: -1e4 };
      const press = chars.map(() => 0);
      const move = (e: PointerEvent) => {
        mouse.x = e.clientX;
        mouse.y = e.clientY;
      };
      const tick = () => {
        const r = h.getBoundingClientRect();
        if (r.bottom < 0 || r.top > innerHeight) return;
        const reach = r.width * 0.22;
        chars.forEach((c, i) => {
          const b = c.getBoundingClientRect();
          const d = Math.hypot(mouse.x - (b.left + b.width / 2), mouse.y - (b.top + b.height / 2));
          const target = Math.max(0, 1 - d / reach);
          press[i] += (target - press[i]) * 0.14;
          if (press[i] < 0.002) press[i] = 0;
          const p = press[i];
          c.style.fontVariationSettings = `"opsz" 96, "wght" ${Math.round(800 - 560 * p)}`;
          c.style.color = p ? `color-mix(in oklab, var(--butter) ${Math.round(p * 100)}%, currentColor)` : "";
        });
      };
      addEventListener("pointermove", move, { passive: true });
      gsap.ticker.add(tick);
      return () => {
        removeEventListener("pointermove", move);
        gsap.ticker.remove(tick);
        chars.forEach((c) => {
          c.style.fontVariationSettings = "";
          c.style.color = "";
        });
      };
    });
    return () => mm.revert();
  }, [lang]);

  const words = t.menuTitle.toUpperCase().split(" ");
  return (
    <div className="carta__head">
      <h2 className="ctitle" id={id} ref={title} aria-label={t.menuTitle}>
        <span className="ctitle__line" aria-hidden="true">
          {words.map((w, i) => (
            <span className="ctitle__word" key={`${lang}-${i}`}>
              {Array.from(w).map((ch, j) => (
                <span className="ctitle__ch" key={j}>
                  {ch}
                </span>
              ))}
            </span>
          ))}
        </span>
      </h2>
      <p className="carta__lead" data-reveal>
        {t.menuLead}
      </p>
    </div>
  );
}
