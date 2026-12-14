"use client";

import Image from "next/image";
import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { catName, prodDesc, prodName, ui, type Lang } from "@/lib/i18n";
import { ALLERGENS } from "@/lib/allergens";
import { euros } from "@/lib/carta";
import { useLang } from "@/lib/prefs";
import { site } from "@/lib/site-text";
import type { Category, Product } from "@/lib/types";
import { AllergenIcon, FilterIcon } from "./icons";
import OrderReady, { CALL_EVENT } from "./OrderReady";

gsap.registerPlugin(useGSAP, ScrollTrigger);

const useIsoLayout = typeof window === "undefined" ? useEffect : useLayoutEffect;
const reduced = () => typeof window !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;
const byOrder = <T extends { order: number }>(a: T, b: T) => a.order - b.order;

/* ── Small stores over localStorage: the nota and the allergen filter stay on this device ── */
function jsonStore<T>(key: string, empty: T, valid: (v: unknown) => v is T) {
  let cache: T | null = null;
  const listeners = new Set<() => void>();
  return {
    get: (): T => {
      if (cache) return cache;
      try {
        const saved = JSON.parse(localStorage.getItem(key) || "null");
        cache = valid(saved) ? saved : empty;
      } catch {
        cache = empty;
      }
      return cache;
    },
    set: (next: T) => {
      cache = next;
      try {
        localStorage.setItem(key, JSON.stringify(next));
      } catch {}
      listeners.forEach((l) => l());
    },
    subscribe: (l: () => void) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    empty: () => empty,
  };
}

type Picks = Record<string, number>;
const notaStore = jsonStore<Picks>("plenty-nota-v3", {}, (v): v is Picks => !!v && typeof v === "object" && !Array.isArray(v));
const filterStore = jsonStore<string[]>("plenty-allergen-filters", [], (v): v is string[] => Array.isArray(v));

type Props = { categories: Category[]; products: Product[] };

/**
 * The carta, live from the kitchen's panel, set as a comanda pad.
 * Index bar: the active copy of the list is clipped to the active item; search and the
 * allergen filter sit at its end. Food is plated (a sticky preview on desktop), drinks are
 * listed, price-0 categories are tags. Tap a dish to see it whole; Apuntar adds it to the
 * nota, which tallies on this device. Changes made in the panel arrive while you read.
 */
export default function Menu({ categories: initialCategories, products: initialProducts }: Props) {
  const lang = useLang();
  const t = ui[lang];
  const s = site[lang];

  const [categories, setCategories] = useState(() => [...initialCategories].sort(byOrder));
  const [products, setProducts] = useState(() => [...initialProducts].sort(byOrder));
  const picks = useSyncExternalStore(notaStore.subscribe, notaStore.get, notaStore.empty);
  const excluded = useSyncExternalStore(filterStore.subscribe, filterStore.get, filterStore.empty);

  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [filterOpen, setFilterOpen] = useState(false);
  const [detailId, setDetailId] = useState<number | null>(null);
  const [bump, setBump] = useState(0);

  const slipRef = useRef<HTMLButtonElement>(null);
  const notaRef = useRef<HTMLDialogElement>(null);
  const detailRef = useRef<HTMLDialogElement>(null);
  const filterRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const viewed = useRef(new Set<number>());

  /* ── Realtime: the same events the original menu listens to ── */
  useEffect(() => {
    const source = new EventSource("/api/events");
    const on = <T,>(type: string, fn: (data: T) => void) =>
      source.addEventListener(type, (e) => fn(JSON.parse((e as MessageEvent).data) as T));
    on<Product>("product_insert", (p) => setProducts((prev) => [...prev.filter((x) => x.id !== p.id), p].sort(byOrder)));
    on<Product>("product_update", (p) => setProducts((prev) => prev.map((x) => (x.id === p.id ? p : x)).sort(byOrder)));
    on<{ id: number }>("product_delete", ({ id }) => setProducts((prev) => prev.filter((x) => x.id !== id)));
    on<Category>("category_insert", (c) => setCategories((prev) => [...prev.filter((x) => x.id !== c.id), c].sort(byOrder)));
    on<Category>("category_update", (c) => setCategories((prev) => prev.map((x) => (x.id === c.id ? c : x)).sort(byOrder)));
    on<{ id: number }>("category_delete", ({ id }) => setCategories((prev) => prev.filter((x) => x.id !== id)));
    on("stats_reset", () => viewed.current.clear());
    return () => source.close();
  }, []);

  /* ── What is on show: the filter hides dishes with any excluded allergen ── */
  const visible = excluded.length ? products.filter((p) => !(p.allergens ?? []).some((a) => excluded.includes(a))) : products;
  const inCat = (id: number) => visible.filter((p) => p.categoryId === id);
  const food = categories.filter((c) => c.menu === "food" && inCat(c.id).length);
  const drinks = categories.filter((c) => c.menu === "drinks" && inCat(c.id).length);
  const stops = [
    ...food.map((c) => ({ id: `cat-${c.id}`, title: catName(c, lang) })),
    ...(drinks.length ? [{ id: "bebidas", title: s.drinksStop }] : []),
  ];
  const stopKey = stops.map((x) => x.id).join();

  const q = query.trim().toLowerCase();
  const results = q
    ? visible.filter((p) => p.price > 0 && (prodName(p, lang).toLowerCase().includes(q) || prodDesc(p, lang).toLowerCase().includes(q)))
    : [];
  const searching = searchOpen && q.length > 0;

  /* ── Index: scroll-spy and the clipped active pill ── */
  const [active, setActive] = useState("");
  const [clip, setClip] = useState<{ l: number; r: number } | null>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const firstStop = stops[0]?.id ?? "";
  const shown = stops.some((x) => x.id === active) ? active : firstStop;

  useEffect(() => {
    let raf = 0;
    const ids = stopKey ? stopKey.split(",") : [];
    const check = () => {
      raf = 0;
      let current = ids[0] ?? "";
      for (const id of ids) {
        const el = document.getElementById(id);
        if (el && el.getBoundingClientRect().top <= 160) current = id;
      }
      setActive(current);
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(check);
    };
    check();
    addEventListener("scroll", onScroll, { passive: true });
    return () => {
      removeEventListener("scroll", onScroll);
      cancelAnimationFrame(raf);
    };
  }, [stopKey]);

  // Place the clip over the active item (again on resize and once the font is in).
  useIsoLayout(() => {
    const list = listRef.current;
    const measure = () => {
      const link = list?.querySelector<HTMLElement>(`[data-cat="${shown}"]`);
      if (!list || !link) return setClip(null);
      const l = link.offsetLeft - list.offsetLeft;
      const r = list.offsetWidth - (l + link.offsetWidth);
      setClip({ l, r });
      const scroller = list.parentElement;
      if (scroller && scroller.scrollWidth > scroller.clientWidth) {
        scroller.scrollTo({
          left: l - 16,
          behavior: reduced() ? "auto" : "smooth",
        });
      }
    };
    measure();
    if (!list) return;
    const ro = new ResizeObserver(measure);
    ro.observe(list);
    document.fonts?.ready.then(measure);
    return () => ro.disconnect();
  }, [shown, lang, stopKey, searchOpen]);

  /* ── Desktop preview: the plate follows the dish under the pointer ── */
  const photoDishes = food.flatMap((c) => inCat(c.id)).filter((p) => p.imageUrl && p.price > 0);
  // The hovered dish counts only within the section it was hovered in.
  const [hover, setHover] = useState<{ id: number; stop: string } | null>(null);
  const hovered = hover?.stop === shown ? hover.id : null;
  const onPreview = (id: number) => setHover({ id, stop: shown });
  const firstPhotoOf = (stop: string) => photoDishes.find((p) => `cat-${p.categoryId}` === stop)?.id;
  const previewId =
    (hovered && photoDishes.some((p) => p.id === hovered) ? hovered : null) ?? firstPhotoOf(shown) ?? photoDishes[0]?.id ?? null;
  const previewDish = photoDishes.find((p) => p.id === previewId);

  /* ── Rows rise as they arrive; ScrollTrigger re-measures the page once the carta is in ── */
  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        gsap.set("[data-rise]", { autoAlpha: 0, y: 24 });
        ScrollTrigger.batch("[data-rise]", {
          start: "top 94%",
          once: true,
          onEnter: (els) =>
            gsap.to(els, {
              autoAlpha: 1,
              y: 0,
              duration: 0.6,
              ease: "power3.out",
              stagger: 0.05,
              overwrite: true,
            }),
        });
      });
      ScrollTrigger.refresh();
      return () => mm.revert();
    },
    { dependencies: [stopKey, lang, searching, q], revertOnUpdate: true },
  );

  /* ── The nota ── */
  const fly = (from: HTMLElement) => {
    const target = slipRef.current;
    if (reduced() || !target) return;
    const a = from.getBoundingClientRect();
    const dot = document.createElement("span");
    dot.className = "fly";
    dot.setAttribute("aria-hidden", "true");
    document.body.appendChild(dot);
    gsap.set(dot, { x: a.left + a.width / 2 - 9, y: a.top + a.height / 2 - 9 });
    requestAnimationFrame(() => {
      const b = target.getBoundingClientRect();
      gsap
        .timeline({ onComplete: () => dot.remove() })
        .to(dot, { x: b.left + 28, duration: 0.6, ease: "power2.inOut" }, 0)
        .to(dot, { y: b.top + b.height / 2 - 9, duration: 0.6, ease: "back.in(1.4)" }, 0)
        .to(dot, { scale: 0.4, autoAlpha: 0, duration: 0.15 }, 0.5)
        .fromTo(
          target,
          { scale: 1 },
          {
            scale: 1.04,
            duration: 0.12,
            yoyo: true,
            repeat: 1,
            ease: "power1.out",
          },
          0.55,
        );
    });
  };
  const add = (id: number, n: number, from?: HTMLElement) => {
    const p = notaStore.get();
    const key = String(id);
    const next = { ...p, [key]: Math.max(0, (p[key] || 0) + n) };
    if (!next[key]) delete next[key];
    notaStore.set(next);
    if (n > 0) {
      setBump((b) => b + 1);
      if (from) fly(from);
    }
  };
  // Prices always come from the live carta; a dish taken off the carta leaves the nota.
  const lines = products.filter((p) => picks[p.id] && p.price > 0);
  const count = lines.reduce((n, p) => n + picks[p.id], 0);
  const total = lines.reduce((sum, p) => sum + picks[p.id] * p.price, 0);

  useEffect(() => {
    if (!count) notaRef.current?.close();
  }, [count]);

  /* ── Detail ── */
  const openDetail = (p: Product) => {
    setDetailId(p.id);
    if (!viewed.current.has(p.id)) {
      viewed.current.add(p.id);
      fetch(`/api/products/${p.id}/view`, { method: "POST" }).catch(() => {});
    }
  };
  const detail = products.find((p) => p.id === detailId) ?? null;
  useEffect(() => {
    const d = detailRef.current;
    if (detail && d && !d.open) d.showModal();
    if (!detail && d?.open) d.close();
  }, [detail]);

  /* ── Search and filter ── */
  const openSearch = () => {
    setFilterOpen(false);
    setSearchOpen(true);
    requestAnimationFrame(() => searchRef.current?.focus());
  };
  const closeSearch = () => {
    setSearchOpen(false);
    setQuery("");
  };
  useEffect(() => {
    if (!filterOpen) return;
    const away = (e: PointerEvent) => {
      if (!filterRef.current?.contains(e.target as Node)) setFilterOpen(false);
    };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setFilterOpen(false);
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("pointerdown", away);
      document.removeEventListener("keydown", esc);
    };
  }, [filterOpen]);
  const toggleAllergen = (id: string) => filterStore.set(excluded.includes(id) ? excluded.filter((x) => x !== id) : [...excluded, id]);
  const clearFilter = () => filterStore.set([]);

  const clipStyle = clip ? { clipPath: `inset(0 ${clip.r}px 0 ${clip.l}px round 999px)` } : { clipPath: "inset(0 100% 0 0 round 999px)" };
  const dishProps = { lang, picks, add, open: openDetail };

  return (
    <>
      <nav className="index" aria-label={s.menuSections}>
        <div className="index__bar">
          {searchOpen ? (
            <div className="search">
              <SearchIcon />
              <input
                ref={searchRef}
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => e.key === "Escape" && closeSearch()}
                placeholder={t.searchPlaceholder}
                aria-label={s.search}
                enterKeyHint="search"
              />
              <button type="button" className="search__close" onClick={closeSearch} aria-label={s.closeSearch}>
                <Close />
              </button>
            </div>
          ) : (
            <div className="index__scroll">
              <ul className="index__list" ref={listRef}>
                {stops.map((x) => (
                  <li key={x.id}>
                    <a href={`#${x.id}`} data-cat={x.id} aria-current={shown === x.id ? "true" : undefined}>
                      {x.title}
                    </a>
                  </li>
                ))}
              </ul>
              <ul className="index__list index__list--on" aria-hidden="true" style={clipStyle}>
                {stops.map((x) => (
                  <li key={x.id}>
                    <span>{x.title}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <div className="index__tools">
            {!searchOpen && (
              <button type="button" className="itool" onClick={openSearch} aria-label={s.search} title={s.search}>
                <SearchIcon />
              </button>
            )}
            <div className="filter" ref={filterRef}>
              <button
                type="button"
                className="itool"
                aria-label={t.filterLabel}
                title={t.filterLabel}
                aria-expanded={filterOpen}
                data-on={excluded.length > 0 || undefined}
                onClick={() => setFilterOpen((v) => !v)}
              >
                <FilterIcon className="itool__svg" />
                {excluded.length > 0 && <span className="itool__count">{excluded.length}</span>}
              </button>
              {filterOpen && (
                <div className="filter__panel" role="group" aria-label={t.filterTitle}>
                  <p className="filter__title">{t.filterTitle}</p>
                  <div className="filter__chips">
                    {ALLERGENS.map((a) => (
                      <button key={a.id} type="button" aria-pressed={excluded.includes(a.id)} onClick={() => toggleAllergen(a.id)}>
                        <AllergenIcon id={a.id} className="filter__icon" />
                        {a.label[lang]}
                      </button>
                    ))}
                  </div>
                  {excluded.length > 0 && (
                    <button type="button" className="link filter__clear" onClick={clearFilter}>
                      {t.filterClear}
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </nav>

      {searching ? (
        <div className="sheet sheet--search" aria-live="polite">
          {results.length ? (
            <>
              <p className="search__count">{s.results(results.length)}</p>
              <ul className="dishes">
                {results.map((p) => (
                  <Dish key={p.id} p={p} {...dishProps} />
                ))}
              </ul>
            </>
          ) : (
            <p className="empty">
              {t.searchEmpty} &ldquo;{query.trim()}&rdquo;
            </p>
          )}
        </div>
      ) : !food.length && !drinks.length ? (
        <div className="sheet sheet--search">
          <p className="empty">{excluded.length ? t.filterNoResults : t.empty}</p>
          {excluded.length > 0 && (
            <p className="empty__act">
              <button type="button" className="btn btn--line" onClick={clearFilter}>
                {t.filterClear}
              </button>
            </p>
          )}
        </div>
      ) : (
        <>
          {food.length > 0 && (
            <div className="sheet sheet--carta">
              <div className="preview" aria-hidden="true">
                <div className="preview__frame">
                  {photoDishes.map((p) => (
                    <div className="preview__img" key={p.id} data-on={previewId === p.id || undefined}>
                      <Image src={p.imageUrl} alt="" fill sizes="(max-width: 1023px) 1px, 40vw" />
                    </div>
                  ))}
                </div>
                <p className="preview__name">{previewDish ? prodName(previewDish, lang) : ""}</p>
              </div>
              <div className="carta__list">
                {food.map((c) => (
                  <Section key={c.id} c={c} items={inCat(c.id)} level={3} onPreview={onPreview} {...dishProps} />
                ))}
              </div>
            </div>
          )}
          {drinks.length > 0 && (
            <div className="sheet sheet--bebidas" id="bebidas">
              <h3 className="bebidas__title">{s.drinksStop}</h3>
              <div className="bebidas__grid">
                {drinks.map((c) => (
                  <Section key={c.id} c={c} items={inCat(c.id)} level={4} line {...dishProps} />
                ))}
              </div>
            </div>
          )}
        </>
      )}

      <div className="dock">
        <div className="slip" data-show={count > 0 || undefined} aria-hidden={count === 0}>
          <button type="button" className="slip__bar" onClick={() => notaRef.current?.showModal()} tabIndex={count ? 0 : -1} ref={slipRef}>
            <span className="slip__count">
              {count}
              <span className="sr-only"> {s.noted(count)}</span>
            </span>
            <span className="slip__label">{s.yourNote}</span>
            <span className="slip__total" key={bump}>
              {euros(total)}
            </span>
          </button>
        </div>
        <OrderReady
          lang={lang}
          note={lines.map((p) => ({ productId: p.id, qty: picks[p.id], price: p.price }))}
          onNoteSent={() => notaStore.set({})}
        />
      </div>

      <dialog
        className="nota"
        ref={notaRef}
        aria-labelledby="nota-t"
        onClick={(e) => e.target === e.currentTarget && notaRef.current?.close()}
      >
        <div className="nota__paper">
          <div className="nota__head">
            <h2 id="nota-t">{s.yourNote}</h2>
            <button type="button" className="nota__close" onClick={() => notaRef.current?.close()} aria-label={s.close}>
              <Close />
            </button>
          </div>
          <ul className="nota__lines">
            {lines.map((p) => (
              <li key={p.id}>
                <span className="nota__n">{picks[p.id]}×</span>
                <span className="nota__name">{prodName(p, lang)}</span>
                <span className="dish__dots" aria-hidden="true" />
                <span className="nota__price">{euros(p.price * picks[p.id])}</span>
              </li>
            ))}
          </ul>
          <p className="nota__total">
            <span>{s.total}</span>
            <span>{euros(total)}</span>
          </p>
          <p className="nota__hint">{s.noteHint}</p>
          <div className="nota__actions">
            <button
              type="button"
              className="btn"
              onClick={() => {
                notaRef.current?.close();
                dispatchEvent(new Event(CALL_EVENT));
              }}
            >
              {t.orderButton}
            </button>
            <button type="button" className="btn btn--line" onClick={() => notaRef.current?.close()}>
              {s.keepLooking}
            </button>
            <button type="button" className="link nota__clear" onClick={() => notaStore.set({})}>
              {s.clearNote}
            </button>
          </div>
        </div>
      </dialog>

      <dialog
        className="nota sheet-dialog detail"
        ref={detailRef}
        aria-labelledby="detail-t"
        onClick={(e) => e.target === e.currentTarget && detailRef.current?.close()}
        onClose={() => setDetailId(null)}
      >
        {detail && <Detail p={detail} lang={lang} n={picks[detail.id] || 0} add={add} close={() => detailRef.current?.close()} />}
      </dialog>
    </>
  );
}

type DishProps = {
  lang: Lang;
  picks: Picks;
  add: (id: number, n: number, from?: HTMLElement) => void;
  open: (p: Product) => void;
};

function Section({
  c,
  items,
  level,
  line,
  onPreview,
  ...dish
}: DishProps & {
  c: Category;
  items: Product[];
  level: 3 | 4;
  line?: boolean;
  onPreview?: (id: number) => void;
}) {
  const Title = level === 3 ? "h3" : "h4";
  const name = catName(c, dish.lang);
  const tags = items.every((p) => p.price === 0);
  return (
    <section className="cat" id={level === 3 ? `cat-${c.id}` : undefined} aria-labelledby={`cat-${c.id}-t`}>
      <Title className="cat__title" id={`cat-${c.id}-t`} data-rise>
        {name}
      </Title>
      {tags ? (
        <ul className="toppings__tags" data-rise>
          {items.map((p) => (
            <li className="toppings__tag" key={p.id} data-off={!p.available || undefined}>
              {prodName(p, dish.lang)}
            </li>
          ))}
        </ul>
      ) : (
        <ul className="dishes">
          {items.map((p) => (
            <Dish key={p.id} p={p} line={line} onPreview={onPreview} {...dish} />
          ))}
        </ul>
      )}
    </section>
  );
}

function Dish({
  p,
  line,
  onPreview,
  lang,
  picks,
  add,
  open,
}: DishProps & {
  p: Product;
  line?: boolean;
  onPreview?: (id: number) => void;
}) {
  const t = ui[lang];
  const s = site[lang];
  const name = prodName(p, lang);
  const desc = prodDesc(p, lang);
  const n = picks[p.id] || 0;
  const off = !p.available;
  const preview = p.imageUrl && onPreview ? () => onPreview(p.id) : undefined;
  return (
    <li
      className={line ? "dish dish--line" : "dish"}
      data-picked={n > 0 || undefined}
      data-off={off || undefined}
      data-rise
      onPointerEnter={preview}
      onFocus={preview}
    >
      {!line &&
        (p.imageUrl ? (
          <figure className="dish__photo">
            <Image src={p.imageUrl} alt="" fill sizes="(max-width: 760px) 34vw, 200px" />
          </figure>
        ) : (
          <div className="dish__photo dish__photo--type" aria-hidden="true">
            <span>{name}</span>
          </div>
        ))}
      <div className="dish__text">
        {(p.badge || off) && (
          <p className="dish__tags">{off ? <span className="tag tag--off">{t.unavailable}</span> : <Badge badge={p.badge!} />}</p>
        )}
        <p className="dish__line">
          <button type="button" className="dish__open" onClick={() => open(p)}>
            <span className="dish__name">{name}</span>
          </button>
          <span className="dish__dots" aria-hidden="true" />
          <span className="dish__price">{euros(p.price)}</span>
        </p>
        {desc && <p className="dish__note">{desc}</p>}
        {p.allergens?.length > 0 && <Allergens ids={p.allergens} lang={lang} />}
        <div className="dish__act">
          {n === 0 ? (
            <button
              type="button"
              className={line ? "stamp stamp--mini" : "stamp"}
              disabled={off}
              onClick={(e) => add(p.id, 1, e.currentTarget)}
            >
              <Plus />
              {line ? (
                <span className="sr-only">
                  {s.note} {name}
                </span>
              ) : (
                <>
                  {s.note} <span className="sr-only">{name}</span>
                </>
              )}
            </button>
          ) : (
            <Qty id={p.id} n={n} name={name} lang={lang} add={add} disabled={off} />
          )}
        </div>
      </div>
    </li>
  );
}

function Qty({
  id,
  n,
  name,
  lang,
  add,
  disabled,
}: {
  id: number;
  n: number;
  name: string;
  lang: Lang;
  add: DishProps["add"];
  disabled?: boolean;
}) {
  const s = site[lang];
  return (
    <div className="qty" role="group" aria-label={s.inNote(name)}>
      <button type="button" onClick={() => add(id, -1)} aria-label={s.removeOne(name)}>
        <Minus />
      </button>
      <output aria-live="polite">{n}</output>
      <button type="button" disabled={disabled} onClick={(e) => add(id, 1, e.currentTarget)} aria-label={s.addOne(name)}>
        <Plus />
      </button>
    </div>
  );
}

function Detail({ p, lang, n, add, close }: { p: Product; lang: Lang; n: number; add: DishProps["add"]; close: () => void }) {
  const t = ui[lang];
  const s = site[lang];
  const name = prodName(p, lang);
  const desc = prodDesc(p, lang);
  const off = !p.available;
  const allergens = ALLERGENS.filter((a) => p.allergens?.includes(a.id));
  return (
    <div className="nota__paper detail__paper">
      <button type="button" className="nota__close detail__close" onClick={close} aria-label={s.close}>
        <Close />
      </button>
      {p.imageUrl ? (
        <figure className="detail__photo" data-off={off || undefined}>
          <Image src={p.imageUrl} alt={name} fill sizes="(max-width: 760px) 100vw, 520px" />
        </figure>
      ) : (
        <div className="detail__photo dish__photo--type" aria-hidden="true">
          <span>{name}</span>
        </div>
      )}
      <div className="detail__body">
        {(p.badge || off) && (
          <p className="dish__tags">{off ? <span className="tag tag--off">{t.unavailable}</span> : <Badge badge={p.badge!} />}</p>
        )}
        <p className="dish__line detail__line">
          <span id="detail-t" className="dish__name">
            {name}
          </span>
          <span className="dish__dots" aria-hidden="true" />
          <span className="dish__price">{euros(p.price)}</span>
        </p>
        {desc && <p className="detail__desc">{desc}</p>}
        {allergens.length > 0 && (
          <div className="detail__allergens">
            <p className="detail__label">{s.allergensIn}</p>
            <ul>
              {allergens.map((a) => (
                <li key={a.id}>
                  <AllergenIcon id={a.id} className="allergen__icon" />
                  {a.label[lang]}
                </li>
              ))}
            </ul>
          </div>
        )}
        <div className="nota__actions">
          {n === 0 ? (
            <button type="button" className="btn" disabled={off} onClick={(e) => add(p.id, 1, e.currentTarget)}>
              <Plus />
              {s.note}
            </button>
          ) : (
            <Qty id={p.id} n={n} name={name} lang={lang} add={add} disabled={off} />
          )}
          <button type="button" className="btn btn--line" onClick={close}>
            {s.keepLooking}
          </button>
        </div>
      </div>
    </div>
  );
}

function Allergens({ ids, lang }: { ids: string[]; lang: Lang }) {
  const list = ALLERGENS.filter((a) => ids.includes(a.id));
  return (
    <ul className="allergens" aria-label={site[lang].allergens}>
      {list.map((a) => (
        <li key={a.id} title={a.label[lang]}>
          <AllergenIcon id={a.id} className="allergen__icon" />
          <span className="sr-only">{a.label[lang]}</span>
        </li>
      ))}
    </ul>
  );
}

const BADGE_KIND: Record<string, string> = {
  "Especial del día": "special",
  Nuevo: "new",
  Temporada: "season",
  Recomendado: "pick",
};
function Badge({ badge }: { badge: string }) {
  return (
    <span className="tag" data-kind={BADGE_KIND[badge] ?? "other"}>
      {badge}
    </span>
  );
}

function SearchIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="11" cy="11" r="7" fill="none" stroke="currentColor" strokeWidth="1.9" />
      <path d="M16.5 16.5L21 21" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
    </svg>
  );
}
function Plus() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
      <path d="M8 2.5v11M2.5 8h11" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}
function Minus() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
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
