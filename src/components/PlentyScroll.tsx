"use client";

import { useEffect } from "react";

declare global {
  interface Window {
    __plentyScrollCleanup?: () => void;
  }
}

/**
 * Scroll direction for the page.
 *
 * Six device families, one per beat, none twice in a row:
 * hero = scrub across three photographic planes,
 * cocina = kinetic line assembly,
 * carta = pin + horizontal pan (the signature move),
 * momentos = pinned clip chapters,
 * local = a frame that expands.
 * Each keeps to transform and opacity, except clip-path on reveals
 * and width on the expanding frame.
 */
export default function PlentyScroll() {
  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let cleanup = () => {};

    let disposed = false;
    (async () => {
      if (reduce) return;
      const [{ gsap }, { ScrollTrigger }] = await Promise.all([
        import("gsap"),
        import("gsap/ScrollTrigger"),
      ]);
      if (disposed) return;
      gsap.registerPlugin(ScrollTrigger);

      const ctx = gsap.context(() => {
        /* Hero: enters once on load. */
        const heroLines = gsap.utils.toArray<HTMLElement>(".hero [data-line], .hero__eyebrow");
        gsap.set(heroLines, { opacity: 0, y: 26 });
        gsap.to(heroLines, {
          opacity: 1,
          y: 0,
          duration: 0.9,
          stagger: 0.09,
          ease: "power3.out",
          delay: 0.15,
        });

        /* Hero: parallax across the three planes. */
        const hero = document.querySelector<HTMLElement>(".hero");
        const planes = gsap.utils.toArray<HTMLElement>(".hero [data-plane]");
        if (hero && planes.length) {
          const depths: Record<string, number> = { sky: -12, cup: -26, table: 16 };
          planes.forEach((plane) => {
            const key = plane.dataset.plane ?? "sky";
            const img = plane.querySelector("img");
            if (!img) return;
            gsap.fromTo(
              img,
              { yPercent: 0 },
              {
                yPercent: depths[key],
                ease: "none",
                scrollTrigger: {
                  trigger: hero,
                  start: "top top",
                  end: "bottom top",
                  scrub: true,
                },
              }
            );
          });
        }

        /* Cocina: the heading assembles line by line as the section arrives. */
        gsap.utils.toArray<HTMLElement>("[data-kinetic] .lugar__line > span").forEach((line) => {
          gsap.fromTo(
            line,
            { yPercent: 16 },
            {
              yPercent: 0,
              ease: "power2.out",
              scrollTrigger: { trigger: line.closest("[data-kinetic]"), start: "top 78%", end: "top 38%", scrub: true },
            }
          );
        });

        /* Carta: vertical scroll drives the strip sideways, heading held still. */
        const track = document.querySelector<HTMLElement>("[data-track]");
        const stage = document.querySelector<HTMLElement>(".carta__stage");
        if (track && stage && window.innerWidth > 860) {
          const distance = track.scrollWidth - window.innerWidth;
          gsap.fromTo(
            track,
            { x: 0 },
            {
              x: -distance,
              ease: "none",
              scrollTrigger: {
                trigger: ".carta__viewport",
                start: "top top",
                end: "bottom bottom",
                scrub: 0.6,
                invalidateOnRefresh: true,
              },
            }
          );
        }

        /* Momentos: four chapters open with a clip wipe, one after another. */
        const figures = gsap.utils.toArray<HTMLElement>("[data-chapter]");
        if (figures.length > 1) {
          figures.forEach((figure, i) => {
            if (i === 0) return;
            gsap.fromTo(
              figure,
              { clipPath: "inset(0% 0% 100% 0%)" },
              {
                clipPath: "inset(0% 0% 0% 0%)",
                ease: "none",
                scrollTrigger: {
                  trigger: ".momentos__viewport",
                  start: () => `top+=${(i - 1) * 26}% top`,
                  end: () => `top+=${i * 26}% top`,
                  scrub: true,
                },
              }
            );
          });
        }

        /* Local: the frame widens from a card to the full measure. */
        const frame = document.querySelector<HTMLElement>("[data-expand]");
        if (frame) {
          gsap.fromTo(
            frame,
            { width: "54%" },
            {
              width: "100%",
              ease: "power2.out",
              scrollTrigger: { trigger: frame, start: "top 88%", end: "top 34%", scrub: true },
            }
          );
        }
      });

      cleanup = () => {
        ctx.revert();
        ScrollTrigger.getAll().forEach((t) => t.kill());
      };
    })();

    return () => {
      disposed = true;
      cleanup();
    };
  }, []);

  return null;
}