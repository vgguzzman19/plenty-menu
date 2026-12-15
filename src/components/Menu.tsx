"use client";

import Image from "next/image";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { gsap } from "gsap";
import { useGSAP } from "@gsap/react";
import { catName, prodDesc, prodName, ui, type Lang } from "@/lib/i18n";
import { ALLERGENS } from "@/lib/allergens";
import { euros } from "@/lib/carta";
import { useLang } from "@/lib/prefs";
import { site } from "@/lib/site-text";
import type { Category, Product } from "@/lib/types";
import { NOTE_MAX, cleanOption, ingredientsOf, isExtrasCat, lineKey, optionCatIds } from "@/lib/lines";
import { AllergenIcon, CategoryIcon, FilterIcon } from "./icons";
import OrderReady, { CALL_EVENT } from "./OrderReady";

gsap.registerPlugin(useGSAP);

const reduced = () => typeof window !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;
const byOrder = <T extends { order: number }>(a: T, b: T) => a.order - b.order;

/** The dish's ingredients in the guest's language, when its translation lists the same ones; Spanish otherwise. */
const ingList = (p: Product, lang: Lang) => {
  const es = ingredientsOf(p.description);
  const own = ingredientsOf(prodDesc(p, lang));
  return own.length === es.length ? own : es;
};
const lower = (x: string) => x.charAt(0).toLowerCase() + x.slice(1);

/* ── Small stores over local/session storage: the order and the allergen filter stay on this device ── */
function jsonStore<T>(key: string, empty: T, valid: (v: unknown) => v is T, storage: () => Storage = () => localStorage) {
  let cache: T | undefined;
  const listeners = new Set<() => void>();
  return {
    get: (): T => {
      if (cache !== undefined) return cache;
      try {
        const saved = JSON.parse(storage().getItem(key) || "null");
        cache = valid(saved) ? saved : empty;
      } catch {
        cache = empty;
      }
      return cache;
    },
    set: (next: T) => {
      cache = next;
      try {
        storage().setItem(key, JSON.stringify(next));
      } catch {}
      listeners.forEach((l) => l());
    },
    subscribe: (l: () => void) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
  };
}

/** A line of the order: a dish, how many, and how the guest wants it (removed: positions in its ingredient list). */
type Line = { productId: number; qty: number; extras: number[]; options: number[]; removed?: number[]; note: string };
const isLine = (l: unknown): l is Line =>
  !!l &&
  typeof l === "object" &&
  Number.isInteger((l as Line).productId) &&
  Number.isInteger((l as Line).qty) &&
  Array.isArray((l as Line).extras) &&
  Array.isArray((l as Line).options) &&
  typeof (l as Line).note === "string";
const NO_LINES: Line[] = [];
const NO_FILTER: string[] = [];
const orderStore = jsonStore<Line[]>("plenty-nota-v4", NO_LINES, (v): v is Line[] => Array.isArray(v) && v.every(isLine));
const filterStore = jsonStore<string[]>("plenty-allergen-filters", NO_FILTER, (v): v is string[] => Array.isArray(v));

/** The order this phone sent last, followed until it is served. */
type Sent = { id: number; table: number } | null;
const sentStore = jsonStore<Sent>(
  "plenty-sent-order",
  null,
  (v): v is Sent => v === null || (!!v && typeof v === "object" && Number.isInteger((v as { id: number }).id)),
  () => sessionStorage,
);

type Props = { categories: Category[]; products: Product[]; table?: number };

/**
 * The carta as a self-order kiosk, live from the kitchen's panel.
 * Categories run down a rail on the left; one category at a time fills the
 * screen as cards. A card opens the dish full screen (extras, options, note,
 * how many); the order bar opens "Your order", which goes to the kitchen with
 * the table number. After sending, a pill follows the order until it is ready.
 */
export default function Menu({ categories: initialCategories, products: initialProducts, table }: Props) {
  const lang = useLang();
  const t = ui[lang];
  const s = site[lang];

  const [categories, setCategories] = useState(() => [...initialCategories].sort(byOrder));
  const [products, setProducts] = useState(() => [...initialProducts].sort(byOrder));
  const order = useSyncExternalStore(orderStore.subscribe, orderStore.get, () => NO_LINES);
  const excluded = useSyncExternalStore(filterStore.subscribe, filterStore.get, () => NO_FILTER);

  const [catId, setCatId] = useState<number | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [filterOpen, setFilterOpen] = useState(false);
  const [productId, setProductId] = useState<number | null>(null);
  const [bump, setBump] = useState(0);

  const mainRef = useRef<HTMLDivElement>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  const barRef = useRef<HTMLButtonElement>(null);
  const orderRef = useRef<HTMLDialogElement>(null);
  const productRef = useRef<HTMLDialogElement>(null);
  const filterRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const railRef = useRef<HTMLElement>(null);
  const [railMore, setRailMore] = useState(false);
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

  /* ── What can be ordered, and how ── */
  const foodIds = new Set(categories.filter((c) => c.menu === "food").map((c) => c.id));
  const extrasCats = new Set(categories.filter(isExtrasCat).map((c) => c.id));
  const optionCats = optionCatIds(categories, products);
  const extraList = products.filter((p) => extrasCats.has(p.categoryId) && p.available && p.price > 0);
  const optionList = products.filter((p) => optionCats.has(p.categoryId) && p.available);
  const customizable = (p: Product) =>
    foodIds.has(p.categoryId) && !extrasCats.has(p.categoryId) && !optionCats.has(p.categoryId) && p.price > 0 && (extraList.length > 0 || optionList.length > 0);
  const groups = [
    ...categories.filter((c) => extrasCats.has(c.id)).map((c) => ({ c, items: extraList.filter((x) => x.categoryId === c.id), paid: true })),
    ...categories.filter((c) => optionCats.has(c.id)).map((c) => ({ c, items: optionList.filter((x) => x.categoryId === c.id), paid: false })),
  ].filter((g) => g.items.length > 0);

  /* ── The rail: every orderable category; free options live inside each dish instead ── */
  const visible = excluded.length ? products.filter((p) => !(p.allergens ?? []).some((a) => excluded.includes(a))) : products;
  const inCat = (id: number) => visible.filter((p) => p.categoryId === id && p.price > 0);
  const food = categories.filter((c) => c.menu === "food" && !optionCats.has(c.id) && inCat(c.id).length);
  const drinks = categories.filter((c) => c.menu === "drinks" && inCat(c.id).length);
  const rail = [...food, ...drinks];
  const current = rail.find((c) => c.id === catId) ?? rail[0] ?? null;

  const q = query.trim().toLowerCase();
  const searching = searchOpen && q.length > 0;
  const shown = searching
    ? visible.filter((p) => p.price > 0 && (prodName(p, lang).toLowerCase().includes(q) || prodDesc(p, lang).toLowerCase().includes(q)))
    : current
      ? inCat(current.id)
      : [];

  /* Changing category: cards rise in, from the top of the list */
  const pick = (id: number) => {
    setCatId(id);
    closeSearch();
    mainRef.current?.scrollTo({ top: 0 });
  };
  useGSAP(
    () => {
      if (reduced() || !gridRef.current) return;
      gsap.from(gridRef.current.querySelectorAll(".tile"), { autoAlpha: 0, y: 18, duration: 0.45, ease: "power3.out", stagger: 0.035, clearProps: "all" });
    },
    { dependencies: [current?.id, searching], scope: gridRef },
  );

  /* ── The rail scrolls on its own: say so while more categories wait below ── */
  const railCount = rail.length;
  useEffect(() => {
    const el = railRef.current;
    if (!el) return;
    // The rail keeps room at its foot for the order bar; that room is not "more"
    const check = () => setRailMore(el.scrollTop + el.clientHeight < el.scrollHeight - parseFloat(getComputedStyle(el).paddingBottom) - 8);
    // "More" sits at the foot of the part of the rail you can see: the screen's edge,
    // or the top of whatever in the dock covers the rail (the order bar, the status pill)
    const place = () => {
      const r = el.getBoundingClientRect();
      let seen = Math.min(r.bottom, window.innerHeight);
      document.querySelectorAll<HTMLElement>(".dock .slip[data-show], .dock .call, .dock .ostatus").forEach((d) => {
        const b = d.getBoundingClientRect();
        if (b.width && b.left < r.right && b.right > r.left && b.top < seen) seen = b.top;
      });
      // A sticky child is measured from the rail's inner edge, inside its bottom padding
      const pad = parseFloat(getComputedStyle(el).paddingBottom) || 0;
      el.style.setProperty("--more-bottom", `${Math.max(0, r.bottom - seen) - pad}px`);
    };
    const update = () => {
      check();
      place();
    };
    update();
    const late = setTimeout(update, 450); // after the order bar slides in or out
    el.addEventListener("scroll", check, { passive: true });
    window.addEventListener("scroll", place, { passive: true });
    window.addEventListener("resize", update);
    const ro = new ResizeObserver(update);
    ro.observe(el);
    const dock = document.querySelector(".dock");
    if (dock) ro.observe(dock);
    return () => {
      el.removeEventListener("scroll", check);
      window.removeEventListener("scroll", place);
      window.removeEventListener("resize", update);
      ro.disconnect();
      clearTimeout(late);
    };
  }, [railCount, order.length]);
  // The first time the carta comes into view, the rail peeks down and back so it reads as scrollable
  useEffect(() => {
    const el = railRef.current;
    if (!el || reduced()) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting || el.scrollTop > 0 || el.scrollHeight <= el.clientHeight) return;
        io.disconnect();
        gsap
          .timeline({ delay: 0.5 })
          .to(el, { scrollTop: 90, duration: 0.55, ease: "power2.out" })
          .to(el, { scrollTop: 0, duration: 0.5, ease: "power2.inOut" }, "+=0.25");
      },
      { threshold: 0.6 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  const railDown = () => {
    const el = railRef.current;
    el?.scrollBy({ top: el.clientHeight * 0.6, behavior: reduced() ? "auto" : "smooth" });
  };

  /* ── The order ── */
  const fly = (from: HTMLElement) => {
    const target = barRef.current;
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
        .fromTo(target, { scale: 1 }, { scale: 1.04, duration: 0.12, yoyo: true, repeat: 1, ease: "power1.out" }, 0.55);
    });
  };
  const addLine = (line: Line, from?: HTMLElement) => {
    const all = orderStore.get();
    const key = lineKey(line);
    const at = all.findIndex((l) => lineKey(l) === key);
    orderStore.set(at === -1 ? [...all, line] : all.map((l, i) => (i === at ? { ...l, qty: l.qty + line.qty } : l)));
    setBump((b) => b + 1);
    if (from) fly(from);
  };
  const changeLine = (i: number, n: number) =>
    orderStore.set(orderStore.get().flatMap((l, j) => (j !== i ? [l] : l.qty + n > 0 ? [{ ...l, qty: l.qty + n }] : [])));

  // Prices always come from the live carta; a dish taken off the carta leaves the order.
  const byId = new Map(products.map((p) => [p.id, p]));
  const lines = order.flatMap((l, i) => {
    const p = byId.get(l.productId);
    if (!p || p.price <= 0) return [];
    const extras = l.extras.map((id) => byId.get(id)).filter((x): x is Product => !!x && x.price > 0);
    const options = l.options.map((id) => byId.get(id)).filter((x): x is Product => !!x);
    return [{ i, line: l, p, extras, options, unit: p.price + extras.reduce((sum, x) => sum + x.price, 0) }];
  });
  const inOrder = (id: number) => lines.reduce((n, l) => n + (l.p.id === id ? l.line.qty : 0), 0);
  const count = lines.reduce((n, l) => n + l.line.qty, 0);
  const total = lines.reduce((sum, l) => sum + l.line.qty * l.unit, 0);

  useEffect(() => {
    if (!count) orderRef.current?.close();
  }, [count]);

  /* ── The dish, full screen ── */
  const openProduct = (p: Product) => {
    setProductId(p.id);
    if (!viewed.current.has(p.id)) {
      viewed.current.add(p.id);
      fetch(`/api/products/${p.id}/view`, { method: "POST" }).catch(() => {});
    }
  };
  const product = products.find((p) => p.id === productId) ?? null;
  useEffect(() => {
    const d = productRef.current;
    if (product && d && !d.open) {
      d.showModal();
      // Land on the sheet itself, not the close button (which would show its focus ring)
      d.querySelector<HTMLElement>(".screen__body")?.focus({ preventScroll: true });
    }
    if (!product && d?.open) d.close();
  }, [product]);

  /* The + on a card: straight in, unless the dish can carry extras (then it asks how) */
  const quickAdd = (p: Product, from: HTMLElement) => {
    if (customizable(p)) openProduct(p);
    else addLine({ productId: p.id, qty: 1, extras: [], options: [], note: "" }, from);
  };

  /* ── Search and filter ── */
  const openSearch = () => {
    setFilterOpen(false);
    setSearchOpen(true);
    requestAnimationFrame(() => searchRef.current?.focus());
  };
  function closeSearch() {
    setSearchOpen(false);
    setQuery("");
  }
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

  return (
    <>
      <div className="kiosk">
        <nav className="rail" aria-label={s.categories} ref={railRef}>
          <ul className="rail__list">
            {rail.map((c, i) => (
              <li key={c.id}>
                {c.menu === "drinks" && rail[i - 1]?.menu !== "drinks" && <p className="rail__split">{s.drinksStop}</p>}
                <button
                  type="button"
                  className="rail__item"
                  aria-current={!searching && current?.id === c.id ? "true" : undefined}
                  onClick={() => pick(c.id)}
                >
                  <span className="rail__icon">
                    <CategoryIcon name={c.name} menu={c.menu} className="rail__svg" />
                  </span>
                  <span className="rail__name">{catName(c, lang)}</span>
                </button>
              </li>
            ))}
          </ul>
          <button type="button" className="rail__more" data-show={railMore || undefined} tabIndex={-1} aria-hidden="true" onClick={railDown}>
            <span className="rail__pill">
              {s.moreCats}
              <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true">
                <path d="M3.5 6l4.5 4.5L12.5 6" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </span>
          </button>
        </nav>

        <div className="kiosk__main" ref={mainRef}>
          <div className="kiosk__top">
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
              <h3 className="kiosk__title">{current ? catName(current, lang) : ""}</h3>
            )}
            <div className="kiosk__tools">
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

          <div ref={gridRef} aria-live={searching ? "polite" : undefined}>
            {searching && <p className="search__count">{s.results(shown.length)}</p>}
            {shown.length ? (
              <ul className="tiles">
                {shown.map((p) => (
                  <Tile key={p.id} p={p} lang={lang} n={inOrder(p.id)} cat={categories.find((c) => c.id === p.categoryId)} open={openProduct} add={quickAdd} />
                ))}
              </ul>
            ) : (
              <div className="kiosk__empty">
                <p className="empty">{searching ? `${t.searchEmpty} “${query.trim()}”` : excluded.length ? t.filterNoResults : t.empty}</p>
                {!searching && excluded.length > 0 && (
                  <button type="button" className="btn btn--line" onClick={clearFilter}>
                    {t.filterClear}
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="dock">
        <Status lang={lang} />
        <div className="dock__row">
          <div className="slip" data-show={count > 0 || undefined} aria-hidden={count === 0}>
            <button type="button" className="slip__bar" onClick={() => orderRef.current?.showModal()} tabIndex={count ? 0 : -1} ref={barRef}>
              <span className="slip__count">
                {count}
                <span className="sr-only"> {s.noted(count)}</span>
              </span>
              <span className="slip__label">{s.viewOrder}</span>
              <span className="slip__total" key={bump}>
                {euros(total)}
              </span>
            </button>
          </div>
          <OrderReady
            table={table}
            lang={lang}
            note={lines.map(({ p, line, unit }) => ({ productId: p.id, qty: line.qty, price: unit, extras: line.extras, options: line.options, removed: line.removed, note: line.note }))}
            onNoteSent={(call) => {
              orderStore.set([]);
              if (call.id) sentStore.set(call);
            }}
          />
        </div>
      </div>

      {/* Your order */}
      <dialog className="screen" ref={orderRef} aria-labelledby="order-t" onClick={(e) => e.target === e.currentTarget && orderRef.current?.close()}>
        <div className="screen__paper">
          <div className="screen__head">
            <h2 id="order-t" className="screen__title">
              {s.orderTitle}
            </h2>
            <button type="button" className="nota__close" onClick={() => orderRef.current?.close()} aria-label={s.close}>
              <Close />
            </button>
          </div>
          <div className="screen__body">
            {lines.length === 0 ? (
              <p className="empty">{s.orderEmpty}</p>
            ) : (
              <ul className="olines">
                {lines.map(({ i, line, p, extras, options, unit }) => {
                  const name = prodName(p, lang);
                  const how = [
                    ...(line.removed ?? []).flatMap((k) => { const x = ingList(p, lang)[k]; return x ? [s.without(lower(x))] : []; }),
                    ...extras.map((x) => `+ ${prodName(x, lang)}`),
                    ...options.map((x) => cleanOption(prodName(x, lang))),
                    ...(line.note ? [`“${line.note}”`] : []),
                  ].join(" · ");
                  const cat = categories.find((c) => c.id === p.categoryId);
                  return (
                    <li key={i} className="oline">
                      <span className="oline__thumb">
                        {p.imageUrl ? (
                          <Image src={p.imageUrl} alt="" fill sizes="64px" />
                        ) : (
                          <CategoryIcon name={cat?.name ?? ""} menu={cat?.menu ?? "food"} className="oline__svg" />
                        )}
                      </span>
                      <span className="oline__text">
                        <span className="oline__name">{name}</span>
                        {how && <span className="oline__how">{how}</span>}
                        <span className="oline__price">{euros(unit * line.qty)}</span>
                      </span>
                      <span className="stepper stepper--sm" role="group" aria-label={s.inNote(name)}>
                        <button type="button" onClick={() => changeLine(i, -1)} aria-label={s.removeOne(name)}>
                          <Minus />
                        </button>
                        <output aria-live="polite">{line.qty}</output>
                        <button type="button" onClick={() => changeLine(i, 1)} aria-label={s.addOne(name)} disabled={!p.available}>
                          <Plus />
                        </button>
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
            {lines.length > 0 && (
              <>
                <p className="nota__total">
                  <span>{s.total}</span>
                  <span>{euros(total)}</span>
                </p>
                <p className="screen__hint">{s.orderHint}</p>
                <button type="button" className="link screen__clear" onClick={() => orderStore.set([])}>
                  {s.clearNote}
                </button>
              </>
            )}
          </div>
          <div className="screen__foot">
            <button type="button" className="btn btn--line" onClick={() => orderRef.current?.close()}>
              {s.keepOrdering}
            </button>
            {lines.length > 0 && (
              <button
                type="button"
                className="btn"
                onClick={() => {
                  orderRef.current?.close();
                  dispatchEvent(new Event(CALL_EVENT));
                }}
              >
                {s.sendOrder}
              </button>
            )}
          </div>
        </div>
      </dialog>

      {/* The dish, full screen */}
      <dialog
        className="screen screen--dish"
        ref={productRef}
        aria-labelledby="dish-t"
        onClick={(e) => e.target === e.currentTarget && productRef.current?.close()}
        onClose={() => setProductId(null)}
      >
        {product && (
          <DishScreen
            key={product.id}
            p={product}
            lang={lang}
            groups={customizable(product) ? groups : []}
            category={categories.find((c) => c.id === product.categoryId)}
            onAdd={(line, from) => {
              productRef.current?.close();
              addLine(line, from);
            }}
            close={() => productRef.current?.close()}
          />
        )}
      </dialog>
    </>
  );
}

/* ── A card in the kiosk ── */
function Tile({
  p,
  lang,
  n,
  cat,
  open,
  add,
}: {
  p: Product;
  lang: Lang;
  n: number;
  cat?: Category;
  open: (p: Product) => void;
  add: (p: Product, from: HTMLElement) => void;
}) {
  const t = ui[lang];
  const s = site[lang];
  const name = prodName(p, lang);
  const off = !p.available;
  return (
    <li className={p.imageUrl ? "tile" : "tile tile--plain"} data-off={off || undefined} data-in={n > 0 || undefined}>
      <button type="button" className="tile__open" onClick={() => open(p)}>
        {p.imageUrl ? (
          <span className="tile__photo">
            <Image src={p.imageUrl} alt="" fill sizes="(max-width: 760px) 40vw, 240px" />
          </span>
        ) : (
          <span className="tile__photo tile__photo--type" aria-hidden="true">
            <CategoryIcon name={cat?.name ?? name} menu={cat?.menu ?? "food"} className="tile__svg" />
          </span>
        )}
        <span className="tile__name">{name}</span>
        <span className="tile__price">{off ? t.unavailable : euros(p.price)}</span>
      </button>
      {(p.badge || n > 0) && (
        <span className="tile__flags">
          {n > 0 ? (
            <span className="tile__count">
              {n}
              <span className="sr-only"> {s.noted(n)}</span>
            </span>
          ) : (
            <Badge badge={p.badge!} />
          )}
        </span>
      )}
      <button type="button" className="tile__add" disabled={off} onClick={(e) => add(p, e.currentTarget)} aria-label={`${s.add} ${name}`}>
        <Plus />
      </button>
    </li>
  );
}

/* ── The dish full screen: photo, what is in it, extras, options, note, how many ── */
function DishScreen({
  p,
  lang,
  groups,
  category,
  onAdd,
  close,
}: {
  p: Product;
  lang: Lang;
  groups: { c: Category; items: Product[]; paid: boolean }[];
  category?: Category;
  onAdd: (line: Line, from?: HTMLElement) => void;
  close: () => void;
}) {
  const t = ui[lang];
  const s = site[lang];
  const [picked, setPicked] = useState<number[]>([]);
  const [note, setNote] = useState("");
  const [qty, setQty] = useState(1);
  // Every ingredient comes with the dish unless the guest leaves it out
  const [removed, setRemoved] = useState<number[]>([]);
  const ings = groups.length > 0 ? ingList(p, lang) : [];
  const setIng = (k: number, out: boolean) => setRemoved((v) => (out ? [...v.filter((x) => x !== k), k].sort((a, b) => a - b) : v.filter((x) => x !== k)));
  // While more sits below the fold, a hint over the add bar says so (and scrolls on tap)
  const bodyRef = useRef<HTMLDivElement>(null);
  const [more, setMore] = useState(false);
  useEffect(() => {
    const b = bodyRef.current;
    if (!b) return;
    const check = () => setMore(b.scrollHeight - b.scrollTop - b.clientHeight > 24);
    check();
    b.addEventListener("scroll", check, { passive: true });
    const ro = new ResizeObserver(check);
    ro.observe(b);
    if (b.lastElementChild) ro.observe(b.lastElementChild);
    return () => {
      b.removeEventListener("scroll", check);
      ro.disconnect();
    };
  }, []);
  const name = prodName(p, lang);
  const desc = prodDesc(p, lang);
  const off = !p.available;
  const allergens = ALLERGENS.filter((a) => p.allergens?.includes(a.id));
  const toggle = (id: number) => setPicked((v) => (v.includes(id) ? v.filter((x) => x !== id) : [...v, id]));
  const paid = new Set(groups.filter((g) => g.paid).flatMap((g) => g.items.map((x) => x.id)));
  const unit =
    p.price +
    groups
      .flatMap((g) => g.items)
      .filter((x) => picked.includes(x.id) && paid.has(x.id))
      .reduce((sum, x) => sum + x.price, 0);
  return (
    <div className="screen__paper dsheet">
      <div className="screen__body screen__body--dish" tabIndex={-1} ref={bodyRef}>
        <button type="button" className="nota__close screen__x" onClick={close} aria-label={s.close}>
          <Close />
        </button>
        {p.imageUrl ? (
          <figure className="dishs__photo" data-off={off || undefined}>
            <Image src={p.imageUrl} alt={name} fill sizes="(max-width: 760px) 100vw, 560px" />
          </figure>
        ) : (
          <div className="dishs__photo dishs__photo--type" aria-hidden="true">
            <CategoryIcon name={category?.name ?? name} menu={category?.menu ?? "food"} className="dishs__svg" />
          </div>
        )}
        <div className="dishs__text">
          {(p.badge || off) && <p className="dish__tags">{off ? <span className="tag tag--off">{t.unavailable}</span> : <Badge badge={p.badge!} />}</p>}
          <div className="dishs__head">
            <h2 id="dish-t" className="dishs__name">
              {name}
            </h2>
            <p className="dishs__price">{euros(p.price)}</p>
          </div>
          {/* The chips below already say it, unless the description has more to add (a second sentence) */}
          {desc && !(ings.length > 0 && !/\.\s\S/.test(desc)) && <p className="dishs__desc">{desc}</p>}
          {allergens.length > 0 && (
            <ul className="dishs__allergens" aria-label={s.allergensIn}>
              {allergens.map((a) => (
                <li key={a.id}>
                  <AllergenIcon id={a.id} className="allergen__icon" />
                  {a.label[lang]}
                </li>
              ))}
            </ul>
          )}
          {ings.length > 0 && (
            <div className="dpick" role="group" aria-labelledby="ing-t">
              <p className="dpick__title" id="ing-t">
                {s.ingTitle}
                {removed.length > 0 && <span className="dpick__on">−{removed.length}</span>}
                <span className="dpick__hint">{s.ingHint}</span>
              </p>
              <ul className="ilist">
                {ings.map((x, k) => {
                  const out = removed.includes(k);
                  return (
                    <li key={k}>
                      <label className="irow" data-out={out || undefined}>
                        <span className="irow__name">{x}</span>
                        <input type="checkbox" role="switch" className="sr-only" checked={!out} onChange={() => setIng(k, !out)} />
                        <span className="iswitch" aria-hidden="true">
                          <span className="iswitch__knob">
                            <svg width="12" height="12" viewBox="0 0 16 16">
                              {out ? (
                                <path d="M4.5 4.5l7 7M11.5 4.5l-7 7" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
                              ) : (
                                <path d="M3 8.5l3.2 3L13 4.5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
                              )}
                            </svg>
                          </span>
                        </span>
                      </label>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
          {groups.map(({ c, items, paid: isPaid }) => {
            const on = items.filter((x) => picked.includes(x.id)).length;
            return (
              <fieldset key={c.id} className="dpick">
                <legend className="dpick__title">
                  {catName(c, lang)}
                  {on > 0 && <span className="dpick__on">{on}</span>}
                </legend>
                <div className={isPaid ? "dpick__grid" : "dpick__chips"}>
                  {items.map((x) => (
                    <label key={x.id} className={isPaid ? "xcard" : "xchip"}>
                      <input type="checkbox" className="sr-only" checked={picked.includes(x.id)} onChange={() => toggle(x.id)} />
                      <span className="xcard__name">{isPaid ? prodName(x, lang) : cleanOption(prodName(x, lang))}</span>
                      {isPaid && <span className="xcard__price">+{euros(x.price)}</span>}
                      <span className="xcard__tick" aria-hidden="true">
                        <svg width="12" height="12" viewBox="0 0 16 16">
                          <path d="M3 8.5l3.2 3L13 4.5" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                      </span>
                    </label>
                  ))}
                </div>
              </fieldset>
            );
          })}
          {groups.length > 0 && (
            <details
              className="dnote"
              onToggle={(e) => {
                const d = e.currentTarget;
                if (!d.open) return;
                // Bring the box into view above the add button, with the cursor in it
                const field = d.querySelector("textarea");
                requestAnimationFrame(() => {
                  field?.focus({ preventScroll: true });
                  field?.scrollIntoView({ block: "end", behavior: reduced() ? "auto" : "smooth" });
                });
              }}
            >
              <summary className="dnote__sum">
                <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
                  <path d="M10.5 2.5l3 3-8 8H2.5v-3z" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
                </svg>
                {s.noteLabel}
                {note.trim() && <span className="dnote__dot" aria-hidden="true" />}
              </summary>
              <textarea
                id="dish-note"
                className="field dnote__field"
                rows={2}
                maxLength={NOTE_MAX}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder={s.notePlaceholder}
                aria-label={s.noteLabel}
              />
            </details>
          )}
        </div>
      </div>
      <div className="screen__foot screen__foot--dish" data-more={more || undefined}>
        <button
          type="button"
          className="dmore"
          tabIndex={-1}
          aria-hidden="true"
          onClick={() => bodyRef.current?.scrollBy({ top: bodyRef.current.clientHeight * 0.6, behavior: reduced() ? "auto" : "smooth" })}
        >
          {s.scrollMore}
          <svg width="12" height="12" viewBox="0 0 16 16">
            <path d="M3.5 6l4.5 4.5L12.5 6" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
        <span className="stepper" role="group" aria-label={s.howMany}>
          <button type="button" onClick={() => setQty((v) => Math.max(1, v - 1))} disabled={qty <= 1} aria-label={s.removeOne(name)}>
            <Minus />
          </button>
          <output aria-live="polite">{qty}</output>
          <button type="button" onClick={() => setQty((v) => Math.min(20, v + 1))} disabled={off} aria-label={s.addOne(name)}>
            <Plus />
          </button>
        </span>
        <button
          type="button"
          className="btn"
          disabled={off}
          onClick={(e) =>
            onAdd(
              {
                productId: p.id,
                qty,
                extras: picked.filter((id) => paid.has(id)).sort((a, b) => a - b),
                options: picked.filter((id) => !paid.has(id)).sort((a, b) => a - b),
                ...(removed.length ? { removed } : {}),
                note: note.replace(/\s+/g, " ").trim(),
              },
              e.currentTarget,
            )
          }
        >
          {s.addWith(euros(unit * qty))}
        </button>
      </div>
    </div>
  );
}

/* ── After sending: how the order is doing, until the waiter brings it ── */
function Status({ lang }: { lang: Lang }) {
  const s = site[lang];
  const sent = useSyncExternalStore(sentStore.subscribe, sentStore.get, () => null);
  const [state, setState] = useState<"sent" | "kitchen" | "ready" | null>(null);
  const last = useRef<string | null>(null);

  useEffect(() => {
    if (!sent) return;
    let stop = false;
    let timer = 0;
    const check = async () => {
      try {
        const res = await fetch(`/api/table-calls/${sent.id}/status`, { cache: "no-store" });
        if (res.status === 404) return sentStore.set(null);
        const { state: next } = (await res.json()) as { state: "sent" | "kitchen" | "ready" | "served" };
        if (stop) return;
        if (next === "served") return sentStore.set(null);
        if (next === "ready" && last.current && last.current !== "ready") navigator.vibrate?.([30, 60, 30]);
        last.current = next;
        setState(next);
      } catch {}
      if (!stop) timer = window.setTimeout(check, document.hidden ? 30_000 : 8_000);
    };
    check();
    const wake = () => {
      if (document.hidden) return;
      clearTimeout(timer);
      check();
    };
    document.addEventListener("visibilitychange", wake);
    return () => {
      stop = true;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", wake);
    };
  }, [sent]);

  if (!sent || !state) return null;
  const label = state === "ready" ? s.statusReady : state === "kitchen" ? s.statusKitchen : s.statusSent;
  return (
    <div className="ostatus" data-state={state} role="status">
      <span className="ostatus__dot" aria-hidden="true" />
      <span className="ostatus__table">{s.statusTable(sent.table)}</span>
      <span className="ostatus__label">{label}</span>
      <button type="button" className="ostatus__x" onClick={() => sentStore.set(null)} aria-label={s.close}>
        <Close />
      </button>
    </div>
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
