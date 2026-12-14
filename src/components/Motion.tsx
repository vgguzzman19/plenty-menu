"use client";

import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";
import { useGSAP } from "@gsap/react";
import { useLang } from "@/lib/prefs";

gsap.registerPlugin(useGSAP, ScrollTrigger, SplitText);

/**
 * The page's motion, one grammar: things rise out of a mask, photos are uncovered,
 * depth comes from planes moving at different rates. Transform, opacity and clip-path only.
 *
 * Hero: PLENTY rises letter by letter (adapted from React Bits <SplitText effect="rise" mask>),
 *   photos are uncovered from the bottom; on desktop the planes part with the scroll and
 *   lean towards the pointer.
 * Sections: headings rise line by line, rows and copy arrive in short staggered batches,
 *   the visit photo is wiped open.
 * Reduced motion: none of it runs and everything is visible.
 * A language change swaps the split headings for new elements (keyed by language), so the
 * scroll motion is rebuilt for them; the hero entrance plays only once.
 */
let entered = false;
export default function Motion() {
  const lang = useLang();
  useGSAP(
    () => {
      const root = document.documentElement;
      const mm = gsap.matchMedia();

      mm.add("(prefers-reduced-motion: no-preference)", () => {
        const splits: SplitText[] = [];
        const cleanups: (() => void)[] = [];
        let dead = false;

        const build = () => {
          if (dead) return;
          /* ── Hero entrance, once on load ── */
          const word = entered ? null : document.querySelector<HTMLElement>("[data-word]");
          if (!entered) {
            const tl = gsap.timeline({
              defaults: { ease: "expo.out" },
              onComplete: () => root.removeAttribute("data-enter"),
            });
            if (word) {
              const s = SplitText.create(word, {
                type: "chars",
                mask: "chars",
                charsClass: "ch",
                aria: "hidden",
              });
              splits.push(s);
              tl.from(s.chars, { yPercent: 105, duration: 1.1, stagger: 0.055 }, 0);
            }
            tl.fromTo(
              "[data-enter='photo']",
              { clipPath: "inset(100% 0% 0% 0%)" },
              {
                clipPath: "inset(0% 0% 0% 0%)",
                duration: 1.2,
                ease: "power4.out",
                stagger: 0.12,
              },
              0.25,
            )
              .from("[data-enter='photo'] img", { scale: 1.2, duration: 1.6, stagger: 0.12 }, 0.25)
              .from("[data-enter='line']", { y: 18, autoAlpha: 0, duration: 0.8, stagger: 0.07 }, 0.45);
            root.setAttribute("data-enter", "go");
            entered = true;
          }

          /* ── Hero depth on desktop: planes part with the scroll, lean to the pointer ── */
          const desk = gsap.matchMedia();
          desk.add("(min-width: 761px)", () => {
            const hoja = document.querySelector<HTMLElement>(".hoja");
            if (!hoja) return;
            const rates: Record<string, number> = {
              "0": -40,
              "1": -120,
              "2": -210,
            };
            hoja.querySelectorAll<HTMLElement>("[data-depth]").forEach((el) => {
              gsap.to(el, {
                y: rates[el.dataset.depth || "0"],
                ease: "none",
                scrollTrigger: {
                  trigger: hoja,
                  start: "top top",
                  end: "bottom top",
                  scrub: 0.6,
                },
              });
            });
            if (matchMedia("(pointer: fine)").matches) {
              const planes = [...hoja.querySelectorAll<HTMLElement>("[data-depth='1'], [data-depth='2']")].map((el) => ({
                k: el.dataset.depth === "2" ? 22 : 12,
                x: gsap.quickTo(el, "x", { duration: 0.9, ease: "power3.out" }),
              }));
              const move = (e: PointerEvent) => {
                const nx = e.clientX / innerWidth - 0.5;
                planes.forEach((p) => {
                  p.x(nx * p.k);
                });
              };
              hoja.addEventListener("pointermove", move);
              return () => hoja.removeEventListener("pointermove", move);
            }
          });
          cleanups.push(() => desk.revert());

          /* ── Headings rise line by line as they arrive ── */
          document.querySelectorAll<HTMLElement>("[data-split]").forEach((h) => {
            const s = SplitText.create(h, {
              type: "lines",
              mask: "lines",
              linesClass: "ln",
              aria: "hidden",
            });
            splits.push(s);
            gsap.from(s.lines, {
              yPercent: 110,
              duration: 0.9,
              ease: "expo.out",
              stagger: 0.08,
              scrollTrigger: { trigger: h, start: "top 88%", once: true },
            });
          });

          /* ── Rows and copy arrive in short batches ── */
          gsap.set("[data-reveal]", { autoAlpha: 0, y: 28 });
          ScrollTrigger.batch("[data-reveal]", {
            start: "top 92%",
            once: true,
            onEnter: (els) =>
              gsap.to(els, {
                autoAlpha: 1,
                y: 0,
                duration: 0.7,
                ease: "power3.out",
                stagger: 0.06,
                overwrite: true,
              }),
          });

          /* ── The visit photo is wiped open ── */
          const wipe = document.querySelector<HTMLElement>("[data-wipe]");
          if (wipe) {
            const t = gsap.timeline({
              scrollTrigger: { trigger: wipe, start: "top 80%", once: true },
            });
            t.fromTo(
              wipe,
              { clipPath: "inset(100% 0% 0% 0%)" },
              {
                clipPath: "inset(0% 0% 0% 0%)",
                duration: 1.2,
                ease: "power4.out",
              },
            ).from(wipe.querySelector("img"), { scale: 1.25, duration: 1.6, ease: "expo.out" }, 0);
          }

          ScrollTrigger.refresh();
        };

        if (document.fonts?.status === "loaded") build();
        else document.fonts.ready.then(build);

        return () => {
          dead = true;
          root.removeAttribute("data-enter");
          cleanups.forEach((c) => c());
          splits.forEach((s) => s.revert());
        };
      });

      mm.add("(prefers-reduced-motion: reduce)", () => {
        root.removeAttribute("data-enter");
      });
    },
    { dependencies: [lang], revertOnUpdate: true },
  );

  return null;
}
