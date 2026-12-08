"use client";

import { useEffect, useState } from "react";

export default function Nav() {
  const [solid, setSolid] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      setSolid(window.scrollY > window.innerHeight * 0.82);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header className="nav" data-solid={solid}>
      <a className="wordmark" href="#hero">
        Plenty
      </a>
      <nav className="nav__links" aria-label="Principal">
        <a href="#lugar">La cocina</a>
        <a href="#carta">La carta</a>
        <a href="#momentos">Momentos</a>
        <a href="#visita">Visita</a>
      </nav>
      <a className="btn btn--ink" href="https://www.instagram.com/plenty.brunch/">
        Reservar mesa
      </a>
    </header>
  );
}