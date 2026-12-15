"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import { useRouter } from "next/navigation";
import { QRCodeSVG } from "qrcode.react";
import { gsap } from "gsap";
import type { Category, KitchenTicket, Product, Role, TableCall, TableCallItem } from "@/lib/types";
import { ALLERGENS } from "@/lib/allergens";
import { ImageCropModal } from "@/components/ImageCropModal";
import { AllergenIcon, ReceiptIcon, StarIcon } from "@/components/icons";
import {
  DndContext, DragEndEvent, PointerSensor, TouchSensor,
  useSensor, useSensors, closestCenter,
} from "@dnd-kit/core";
import {
  SortableContext, useSortable, verticalListSortingStrategy, arrayMove,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { unitPrice } from "@/lib/lines";

type Tab = "orders" | "kitchen" | "products" | "categories" | "analytics" | "qr" | "users" | "feedback";

interface ProductForm {
  name: string;
  description: string;
  name_en: string;
  description_en: string;
  name_fr: string;
  description_fr: string;
  name_ca: string;
  description_ca: string;
  price: string;
  categoryId: string;
  imageUrl: string;
  available: boolean;
  order: string;
  allergens: string[];
  badge: string;
}

interface CategoryForm {
  name: string;
  emoji: string;
  order: string;
  menu: "food" | "drinks";
}

const EMPTY_PRODUCT: ProductForm = {
  name: "", description: "",
  name_en: "", description_en: "", name_fr: "", description_fr: "",
  name_ca: "", description_ca: "",
  price: "", categoryId: "",
  imageUrl: "", available: true, order: "0", allergens: [], badge: "",
};
const EMPTY_CATEGORY: CategoryForm = { name: "", emoji: "", order: "0", menu: "food" };

/* ── Inline SVG icons ── */
function IconBell() {
  return (
    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
    </svg>
  );
}
function IconMenu() {
  return (
    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M4 6h16M4 11h16M4 16h10" />
    </svg>
  );
}
function IconGrid() {
  return (
    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <rect x="3" y="3" width="7" height="7" rx="1" strokeWidth={1.75} />
      <rect x="14" y="3" width="7" height="7" rx="1" strokeWidth={1.75} />
      <rect x="3" y="14" width="7" height="7" rx="1" strokeWidth={1.75} />
      <rect x="14" y="14" width="7" height="7" rx="1" strokeWidth={1.75} />
    </svg>
  );
}
function IconChart() {
  return (
    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
    </svg>
  );
}
function IconQr() {
  return (
    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75}
        d="M3 9V5a2 2 0 012-2h4M3 15v4a2 2 0 002 2h4M15 3h4a2 2 0 012 2v4M15 21h4a2 2 0 002-2v-4" />
      <rect x="7" y="7" width="4" height="4" rx="0.5" strokeWidth={1.5} />
      <rect x="13" y="7" width="4" height="4" rx="0.5" strokeWidth={1.5} />
      <rect x="7" y="13" width="4" height="4" rx="0.5" strokeWidth={1.5} />
      <path strokeLinecap="round" strokeWidth={1.5} d="M13 13h1.5M16.5 13H18M13 16.5v1.5M16.5 15v3" />
    </svg>
  );
}
function IconUsers() {
  return (
    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
    </svg>
  );
}
function IconStar() {
  return <StarIcon className="w-4 h-4" filled />;
}
function IconCheck() {
  return (
    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
    </svg>
  );
}
function IconCross() {
  return (
    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
    </svg>
  );
}
function IconEdit() {
  return (
    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75}
        d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
    </svg>
  );
}
function IconTrash() {
  return (
    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75}
        d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
    </svg>
  );
}
function IconKey() {
  return (
    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75}
        d="M15 7a2 2 0 012 2m4 0a6 6 0 11-12 0 6 6 0 0112 0zM3 21l7.5-7.5" />
    </svg>
  );
}
function IconExternalLink() {
  return (
    <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
        d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
    </svg>
  );
}

function DragHandle(props: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      {...props}
      className="flex flex-col items-center gap-1.5 px-2 py-1.5 rounded-lg text-brand-muted hover:text-brand-espresso hover:bg-brand-parchment cursor-grab active:cursor-grabbing touch-none flex-none transition-colors select-none"
      tabIndex={-1}
      aria-label="Arrastrar para reordenar"
    >
      <svg className="w-4 h-4" viewBox="0 0 16 16" fill="currentColor">
        <circle cx="5" cy="3.5" r="1.4"/><circle cx="11" cy="3.5" r="1.4"/>
        <circle cx="5" cy="8" r="1.4"/><circle cx="11" cy="8" r="1.4"/>
        <circle cx="5" cy="12.5" r="1.4"/><circle cx="11" cy="12.5" r="1.4"/>
      </svg>
      <span className="font-sans text-[9px] tracking-wide uppercase font-semibold leading-none opacity-60">
        Mover
      </span>
    </button>
  );
}

interface SortableProductRowProps {
  product: Product;
  views: number;
  onToggle: (p: Product) => void;
  onEdit: (p: Product) => void;
  onDelete: (id: number) => void;
}
function SortableProductRow({ product: p, views, onToggle, onEdit, onDelete }: SortableProductRowProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: p.id });
  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition, opacity: isDragging ? 0.4 : 1 }}
      className={`bg-white rounded-xl border border-brand-stone hover:border-brand-caramel/40 px-3 py-3.5 flex items-center gap-2 transition-colors ${!p.available ? "opacity-55" : ""}`}
    >
      <DragHandle {...attributes} {...listeners} />
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="font-sans font-medium text-brand-espresso text-sm truncate">{p.name}</span>
          {!p.available && (
            <span className="font-sans text-[10px] bg-brand-parchment text-brand-muted px-2 py-0.5 rounded-full border border-brand-stone flex-none tracking-wider uppercase">
              No disponible
            </span>
          )}
        </div>
        <span className="font-serif font-semibold text-brand-caramel text-sm">
          {p.price.toFixed(2).replace(".", ",")} €
        </span>
      </div>
      {views > 0 && (
        <span className="flex items-center gap-1 text-brand-muted/50 text-[11px] font-sans flex-none px-1" title={`${views} vistas`}>
          <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
          </svg>
          {views}
        </span>
      )}
      <div className="flex items-center gap-0.5 flex-none">
        <button onClick={() => onToggle(p)} title={p.available ? "Ocultar" : "Mostrar"}
          className={`p-2 rounded-lg transition-colors ${p.available ? "text-emerald-500 hover:bg-emerald-50" : "text-brand-muted hover:bg-brand-parchment"}`}>
          {p.available ? <IconCheck /> : <IconCross />}
        </button>
        <button onClick={() => onEdit(p)} className="p-2 rounded-lg text-brand-muted hover:text-brand-espresso hover:bg-brand-parchment" title="Editar">
          <IconEdit />
        </button>
        <button onClick={() => onDelete(p.id)} className="p-2 rounded-lg text-brand-muted hover:text-red-500 hover:bg-red-50" title="Eliminar">
          <IconTrash />
        </button>
      </div>
    </div>
  );
}

interface SortableCategoryRowProps {
  category: Category;
  count: number;
  onEdit: (c: Category) => void;
  onDelete: (id: number) => void;
}
function SortableCategoryRow({ category: cat, count, onEdit, onDelete }: SortableCategoryRowProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: cat.id });
  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition, opacity: isDragging ? 0.4 : 1 }}
      className="bg-white rounded-xl border border-brand-stone px-4 py-4 flex items-center gap-3"
    >
      <DragHandle {...attributes} {...listeners} />
      <span className="text-2xl leading-none w-8 text-center flex-none">{cat.emoji}</span>
      <div className="flex-1 min-w-0">
        <p className="font-sans font-medium text-brand-espresso">{cat.name}</p>
        <p className="font-sans text-xs text-brand-muted mt-0.5">{count} producto{count !== 1 ? "s" : ""}</p>
      </div>
      <div className="flex gap-0.5">
        <button onClick={() => onEdit(cat)} className="p-2 rounded-lg text-brand-muted hover:text-brand-espresso hover:bg-brand-parchment" title="Editar">
          <IconEdit />
        </button>
        <button onClick={() => onDelete(cat.id)} className="p-2 rounded-lg text-brand-muted hover:text-red-500 hover:bg-red-50" title="Eliminar">
          <IconTrash />
        </button>
      </div>
    </div>
  );
}

// Quién ve cada pestaña: el camarero solo Pedidos, la cocina solo Cocina, el admin todo.
const TABS: { id: Tab; label: string; Icon: () => React.JSX.Element; roles: Role[] }[] = [
  { id: "orders",     label: "Pedidos",     Icon: IconBell,  roles: ["admin", "employee"] },
  { id: "kitchen",    label: "Cocina",      Icon: IconChef,  roles: ["admin", "kitchen"] },
  { id: "products",   label: "Carta",       Icon: IconMenu,  roles: ["admin"] },
  { id: "categories", label: "Categorías",  Icon: IconGrid,  roles: ["admin"] },
  { id: "analytics",  label: "Analytics",   Icon: IconChart, roles: ["admin"] },
  { id: "feedback",   label: "Opiniones",   Icon: IconStar,  roles: ["admin"] },
  { id: "qr",         label: "Código QR",   Icon: IconQr,    roles: ["admin"] },
  { id: "users",      label: "Usuarios",    Icon: IconUsers, roles: ["admin"] },
];

function IconChef() {
  return (
    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M7 14.5V20h10v-5.5M7 14.5A4 4 0 1 1 8.6 7a4 4 0 0 1 6.8 0A4 4 0 1 1 17 14.5M7 14.5h10M10 17h4" />
    </svg>
  );
}

/* Un aviso corto con Web Audio: pedido nuevo en cocina, plato listo para el camarero.
   Los navegadores solo dejan sonar después de que la persona haya tocado la página. */
function chime(kind: "new" | "ready") {
  try {
    type W = typeof window & { webkitAudioContext?: typeof AudioContext };
    const Ctx = window.AudioContext || (window as W).webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    const notes = kind === "new" ? [660, 880, 990] : [990, 1320];
    notes.forEach((freq, i) => {
      const t = ctx.currentTime + i * 0.13;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0, t);
      gain.gain.linearRampToValueAtTime(0.25, t + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.32);
    });
    setTimeout(() => ctx.close(), 900);
  } catch {}
}

/* ─────────────────────────────────────────────
   Feedback Tab — opiniones de la encuesta al pedir la cuenta
───────────────────────────────────────────── */
interface FeedbackEntry { id: number; tableNumber: number; rating: number; comment: string | null; createdAt: string }

function FeedbackTab() {
  const [entries, setEntries] = useState<FeedbackEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [confirmingReset, setConfirmingReset] = useState(false);
  const [resetting, setResetting] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const fetchFeedback = useCallback(async () => {
    setLoading(true);
    const res = await fetch("/api/feedback");
    if (res.ok) setEntries(await res.json());
    setLoading(false);
  }, []);

  useEffect(() => { fetchFeedback(); }, [fetchFeedback]);

  // Realtime: las opiniones nuevas aparecen al instante, sin recargar
  useEffect(() => {
    const source = new EventSource("/api/events");
    source.addEventListener("feedback_created", (e) => {
      const entry = JSON.parse(e.data) as FeedbackEntry;
      setEntries((prev) => [entry, ...prev]);
    });
    source.addEventListener("feedback_reset", () => setEntries([]));
    return () => source.close();
  }, []);

  useEffect(() => {
    if (containerRef.current) {
      gsap.from(Array.from(containerRef.current.children), {
        opacity: 0, y: 18, duration: 0.45, ease: "power2.out", stagger: 0.1, clearProps: "all",
      });
    }
  }, [loading]); // eslint-disable-line

  async function handleReset() {
    setResetting(true);
    await fetch("/api/feedback/reset", { method: "POST" });
    setEntries([]);
    setConfirmingReset(false);
    setResetting(false);
  }

  const avg = entries.length > 0 ? entries.reduce((s, e) => s + e.rating, 0) / entries.length : 0;
  const low = entries.filter((e) => e.rating <= 3);

  function formatTime(iso: string) {
    return new Date(iso).toLocaleString("es-ES", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Madrid" });
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="font-serif text-xl font-semibold text-brand-espresso">Opiniones</h2>
          <p className="font-sans text-xs text-brand-muted mt-0.5">
            Encuesta rápida que se muestra al pedir la cuenta.
          </p>
        </div>
        {entries.length > 0 && (
          confirmingReset ? (
            <span className="flex items-center gap-1.5 flex-none">
              <span className="font-sans text-[11px] text-brand-muted/60">¿Borrar todas?</span>
              <button onClick={handleReset} disabled={resetting} className="font-sans text-[11px] font-semibold text-red-600 hover:text-red-700 disabled:opacity-50">
                {resetting ? "…" : "Sí"}
              </button>
              <button onClick={() => setConfirmingReset(false)} disabled={resetting} className="font-sans text-[11px] text-brand-muted/50 hover:text-brand-muted">
                No
              </button>
            </span>
          ) : (
            <button onClick={() => setConfirmingReset(true)} className="flex-none font-sans text-[11px] text-brand-muted/50 hover:text-red-500 transition-colors">
              Vaciar opiniones
            </button>
          )
        )}
      </div>

      {loading ? (
        <div className="space-y-2">
          {[...Array(3)].map((_, i) => <div key={i} className="h-16 bg-brand-stone/40 rounded-xl animate-pulse" />)}
        </div>
      ) : entries.length === 0 ? (
        <div className="py-16 text-center bg-white rounded-2xl border border-brand-stone">
          <p className="font-sans text-sm text-brand-muted/50">Todavía no hay opiniones.</p>
          <p className="font-sans text-xs text-brand-muted/35 mt-1">
            Aparecerán aquí cuando un cliente valore su experiencia al pedir la cuenta.
          </p>
        </div>
      ) : (
        <div ref={containerRef} className="space-y-5">
          <div className="grid grid-cols-2 gap-3">
            <div className="bg-gradient-to-br from-white to-brand-sand rounded-2xl border border-brand-stone/70 shadow-card p-4">
              <p className="font-sans text-[10px] font-bold text-brand-muted/60 tracking-widest uppercase mb-1">Valoración media</p>
              <p className="font-serif text-3xl font-semibold text-brand-espresso flex items-center gap-1.5">
                {avg.toFixed(1)}
                <StarIcon className="w-5 h-5 text-amber-400" filled />
              </p>
            </div>
            <div className="bg-gradient-to-br from-white to-brand-sand rounded-2xl border border-brand-stone/70 shadow-card p-4">
              <p className="font-sans text-[10px] font-bold text-brand-muted/60 tracking-widest uppercase mb-1">Opiniones bajas</p>
              <p className="font-serif text-3xl font-semibold text-brand-espresso">{low.length}</p>
              <p className="font-sans text-[11px] text-brand-muted/50 mt-0.5">de {entries.length} en total</p>
            </div>
          </div>

          <div className="space-y-2">
            {entries.map((e) => (
              <div key={e.id} className={`bg-white rounded-xl border p-4 ${e.rating <= 3 ? "border-amber-200" : "border-brand-stone"}`}>
                <div className="flex items-center justify-between gap-3 mb-1">
                  <div className="flex items-center gap-0.5">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <StarIcon key={n} className={`w-3.5 h-3.5 ${n <= e.rating ? "text-amber-400" : "text-brand-stone"}`} filled={n <= e.rating} />
                    ))}
                  </div>
                  <span className="font-sans text-[11px] text-brand-muted/50 flex-none tabular-nums">
                    Mesa {e.tableNumber} · {formatTime(e.createdAt)}
                  </span>
                </div>
                {e.comment && (
                  <p className="font-sans text-sm text-brand-espresso/90 mt-1.5">{e.comment}</p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

/* ─────────────────────────────────────────────
   Kitchen Tab — la comanda de cocina: solo los platos, por mesa y en orden de llegada
───────────────────────────────────────────── */
function KitchenTab() {
  const [open, setOpen] = useState<KitchenTicket[]>([]);
  const [done, setDone] = useState<KitchenTicket[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<Set<number>>(new Set());
  const [fresh, setFresh] = useState<Set<number>>(new Set());
  const [offset, setOffset] = useState(0);
  const [, tick] = useState(0);

  const load = useCallback(async () => {
    const res = await fetch("/api/kitchen");
    const date = res.headers.get("date");
    if (date) setOffset(new Date(date).getTime() - Date.now());
    if (res.ok) {
      const board = await res.json();
      setOpen(board.open);
      setDone(board.done);
    }
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    const t = setInterval(() => tick(v => v + 1), 30_000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    const source = new EventSource("/api/events");
    source.addEventListener("kitchen_ticket", (e) => {
      const ticket = JSON.parse(e.data) as KitchenTicket;
      // Same table ordering again seconds later: its card grows instead of a new one
      setOpen(prev => (prev.some(t => t.id === ticket.id) ? prev.map(t => (t.id === ticket.id ? ticket : t)) : [...prev, ticket]));
      setFresh(prev => new Set(prev).add(ticket.id));
      setTimeout(() => setFresh(prev => { const n = new Set(prev); n.delete(ticket.id); return n; }), 8000);
      chime("new");
    });
    source.addEventListener("kitchen_ticket_update", (e) => {
      const ticket = JSON.parse(e.data) as KitchenTicket;
      if (ticket.doneAt) {
        setOpen(prev => prev.filter(t => t.id !== ticket.id));
        setDone(prev => [ticket, ...prev.filter(t => t.id !== ticket.id)].slice(0, 8));
      } else {
        setDone(prev => prev.filter(t => t.id !== ticket.id));
        setOpen(prev => [...prev.filter(t => t.id !== ticket.id), ticket].sort((a, b) => a.createdAt.localeCompare(b.createdAt)));
      }
    });
    // Si se corta la conexión, al volver se recarga la lista completa
    source.addEventListener("open", () => { load(); });
    return () => source.close();
  }, [load]);

  async function mark(id: number, isDone: boolean) {
    setBusy(prev => new Set(prev).add(id));
    await fetch(`/api/kitchen/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ done: isDone }),
    });
    setBusy(prev => { const n = new Set(prev); n.delete(id); return n; });
  }

  const minutes = (iso: string) => Math.max(0, Math.floor((Date.now() + offset - new Date(iso).getTime()) / 60000));
  const time = (iso: string) => new Date(iso).toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Madrid" });

  if (loading) {
    return <div className="grid sm:grid-cols-2 gap-4">{[0, 1].map(i => <div key={i} className="h-48 bg-brand-stone/40 rounded-2xl animate-pulse" />)}</div>;
  }

  return (
    <div className="space-y-6">
      {open.length === 0 ? (
        <div className="py-20 text-center bg-white rounded-2xl border border-brand-stone">
          <p className="font-serif text-2xl font-semibold text-brand-espresso">Nada en marcha</p>
          <p className="font-sans text-sm text-brand-muted mt-1.5">Los platos aparecen aquí en cuanto una mesa pide desde la carta.</p>
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {open.map((t, i) => {
            const mins = minutes(t.createdAt);
            const late = mins >= 15;
            const dishes = t.items.reduce((n, it) => n + it.qty, 0);
            return (
              <div
                key={t.id}
                className={`flex flex-col bg-white rounded-2xl border-2 p-5 transition-shadow ${late ? "border-red-400" : i === 0 ? "border-brand-caramel" : "border-brand-stone"} ${fresh.has(t.id) ? "ring-4 ring-brand-honey/70" : ""}`}
              >
                <div className="flex items-baseline justify-between gap-3">
                  <p className="font-serif text-3xl font-bold text-brand-espresso leading-none">Mesa {t.tableNumber}</p>
                  <p className={`font-sans text-sm tabular-nums ${late ? "text-red-600 font-bold" : "text-brand-muted"}`}>
                    {mins < 1 ? "ahora" : `${mins} min`} · {time(t.createdAt)}
                  </p>
                </div>
                <ul className="mt-4 space-y-2 flex-1">
                  {t.items.map((it, k) => (
                    <li key={k} className="flex items-baseline gap-3 font-sans text-lg text-brand-espresso leading-snug">
                      <span className="font-bold text-brand-caramel tabular-nums min-w-[2.5ch]">{it.qty}×</span>
                      <div className="min-w-0">
                        <p className="font-semibold">{it.name}</p>
                        {it.extras?.map(x => (
                          <p key={x.productId} className="text-base font-semibold text-brand-brown">+ {x.name}</p>
                        ))}
                        {it.removed?.map(r => (
                          <p key={r} className="text-base font-bold uppercase tracking-wide text-red-700">Sin {r.charAt(0).toLowerCase() + r.slice(1)}</p>
                        ))}
                        {it.options && it.options.length > 0 && (
                          <p className="flex flex-wrap gap-1.5 mt-1">
                            {it.options.map(o => (
                              <span key={o} className="text-sm font-bold uppercase tracking-wide bg-brand-espresso text-brand-cream rounded-full px-2.5 py-0.5">{o}</span>
                            ))}
                          </p>
                        )}
                        {it.note && (
                          <p className="mt-1 text-base italic bg-brand-honey/30 border-l-4 border-brand-caramel rounded-r-lg px-2.5 py-1">“{it.note}”</p>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
                <button
                  onClick={() => mark(t.id, true)}
                  disabled={busy.has(t.id)}
                  className="mt-5 w-full min-h-[56px] rounded-xl bg-brand-espresso hover:bg-brand-roast text-brand-cream font-sans text-lg font-semibold disabled:opacity-50 transition-colors"
                >
                  Listo · {dishes} {dishes === 1 ? "plato" : "platos"}
                </button>
              </div>
            );
          })}
        </div>
      )}

      {done.length > 0 && (
        <div className="rounded-2xl border border-brand-stone bg-white/70">
          <p className="px-4 pt-3.5 pb-2 font-sans text-[11px] font-bold tracking-widest uppercase text-brand-muted">Últimos listos</p>
          <ul>
            {done.map(t => (
              <li key={t.id} className="flex items-center gap-3 px-4 py-2.5 border-t border-brand-stone/50 font-sans text-sm">
                <span className="font-semibold text-brand-espresso w-16 flex-none">Mesa {t.tableNumber}</span>
                <span className="flex-1 min-w-0 truncate text-brand-muted">{t.items.map(it => `${it.qty}× ${it.name}${it.extras?.length ? ` (+ ${it.extras.map(x => x.name).join(", + ")})` : ""}`).join(", ")}</span>
                <span className="text-brand-muted/70 tabular-nums flex-none">{t.doneAt && time(t.doneAt)}</span>
                <button
                  onClick={() => mark(t.id, false)}
                  disabled={busy.has(t.id)}
                  className="flex-none text-xs font-semibold text-brand-caramel hover:underline disabled:opacity-50 px-2 py-1.5"
                >
                  Deshacer
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

/* ─────────────────────────────────────────────
   Orders Tab — avisos de "listo para pedir" en tiempo real
───────────────────────────────────────────── */
function OrdersTab({ calls, log, isAdmin, clockOffsetMs }: { calls: TableCall[]; log: TableCall[]; isAdmin: boolean; clockOffsetMs: number }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const itemRefs = useRef<Record<number, HTMLDivElement | null>>({});
  const [resolvingIds, setResolvingIds] = useState<Set<number>>(new Set());
  // Avisos desplegados para ver lo que ha apuntado la mesa
  const [openIds, setOpenIds] = useState<Set<number>>(new Set());
  const toggleOpen = (id: number) =>
    setOpenIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  const euro = (n: number) => n.toLocaleString("es-ES", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " €";
  const [, forceTick] = useState(0);
  const [logOpen, setLogOpen] = useState(false);
  const logContentRef = useRef<HTMLDivElement>(null);
  const chevronRef = useRef<SVGSVGElement>(null);
  const logHintRef = useRef<HTMLDivElement>(null);
  const [confirmingLogReset, setConfirmingLogReset] = useState(false);
  const [resettingLog, setResettingLog] = useState(false);

  // Refresca el "hace X min" cada 30s
  useEffect(() => {
    const t = setInterval(() => forceTick(v => v + 1), 30_000);
    return () => clearInterval(t);
  }, []);

  // Acordeón del historial: colapsado desde el primer render (altura 0 va
  // directa en el style, así no hay parpadeo inicial mientras GSAP arranca).
  // Este efecto solo entra en juego cuando el usuario lo abre/cierra después.
  const firstLogRender = useRef(true);
  useEffect(() => {
    if (firstLogRender.current) { firstLogRender.current = false; return; }
    if (!logContentRef.current) return;
    gsap.to(logContentRef.current, { height: logOpen ? "auto" : 0, duration: 0.4, ease: "power2.inOut" });
    if (chevronRef.current) {
      gsap.to(chevronRef.current, { rotate: logOpen ? 180 : 0, duration: 0.3, ease: "power2.out" });
    }
  }, [logOpen]);

  // Pista visual: un par de pulsos suaves en el icono para señalar que es
  // desplegable, la primera vez que hay historial disponible.
  useEffect(() => {
    if (log.length === 0 || logOpen) return;
    const t = setTimeout(() => {
      if (logHintRef.current) {
        gsap.fromTo(logHintRef.current,
          { scale: 1 },
          { scale: 1.15, duration: 0.4, repeat: 3, yoyo: true, ease: "power1.inOut" }
        );
      }
    }, 700);
    return () => clearTimeout(t);
  }, []); // eslint-disable-line

  useEffect(() => {
    if (containerRef.current) {
      gsap.from(Array.from(containerRef.current.children), {
        opacity: 0, y: 18, duration: 0.45, ease: "power2.out", stagger: 0.1, clearProps: "all",
      });
    }
  }, []); // eslint-disable-line

  async function resolve(id: number) {
    setResolvingIds(prev => new Set(prev).add(id));
    const el = itemRefs.current[id];
    if (el) {
      await new Promise<void>(resolveAnim => {
        gsap.to(el, { opacity: 0, x: 40, duration: 0.35, ease: "power2.in", onComplete: resolveAnim });
      });
    }
    await fetch(`/api/table-calls/${id}`, { method: "PUT" });
  }

  async function resetLog() {
    setResettingLog(true);
    await fetch("/api/table-calls/log/reset", { method: "POST" });
    setConfirmingLogReset(false);
    setResettingLog(false);
  }

  // El reloj del dispositivo del camarero/admin no siempre es fiable (zona horaria
  // mal configurada, hora manual, etc.). clockOffsetMs corrige Date.now() usando la
  // hora real del servidor, así "hace X min" no depende del reloj local.
  function serverNow() {
    return Date.now() + clockOffsetMs;
  }

  function elapsed(createdAt: string) {
    const mins = Math.max(0, Math.floor((serverNow() - new Date(createdAt).getTime()) / 60000));
    if (mins < 1) return "ahora mismo";
    if (mins === 1) return "hace 1 min";
    return `hace ${mins} min`;
  }

  function formatTime(iso: string) {
    // Zona horaria fija del restaurante — no depende de cómo tenga
    // configurada la hora/zona el dispositivo del camarero o admin.
    return new Date(iso).toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Madrid" });
  }

  return (
    <div ref={containerRef} className="space-y-3">
      {calls.length === 0 ? (
        <div className="py-16 text-center bg-white rounded-2xl border border-brand-stone">
          <p className="text-4xl mb-2">🔔</p>
          <p className="font-sans text-sm text-brand-muted/50">No hay avisos pendientes.</p>
          <p className="font-sans text-xs text-brand-muted/35 mt-1">
            Aparecerán aquí cuando un cliente toque &ldquo;Pedir ya&rdquo; en la carta.
          </p>
        </div>
      ) : (
        calls.map((c) => {
          const urgent = serverNow() - new Date(c.createdAt).getTime() > 5 * 60_000;
          const items = c.items ?? [];
          const count = items.reduce((n, it) => n + it.qty, 0);
          const total = items.reduce((sum, it) => sum + it.qty * unitPrice(it), 0);
          const open = openIds.has(c.id);
          return (
            <div
              key={c.id}
              ref={el => { itemRefs.current[c.id] = el; }}
              className={`bg-white rounded-2xl border ${urgent ? "border-red-300" : "border-emerald-200"}`}
            >
            <div className="p-4">
              <div className="flex items-center gap-3">
                <div className={`w-12 h-12 rounded-full flex items-center justify-center flex-none font-serif font-bold text-xl ${urgent ? "bg-red-50 text-red-600" : c.type === "bill" ? "bg-amber-50 text-amber-600" : "bg-emerald-50 text-emerald-600"}`}>
                  {c.tableNumber}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-sans font-semibold text-brand-espresso text-base leading-tight">Mesa {c.tableNumber}</p>
                  <p className={`font-sans text-xs mt-0.5 ${urgent ? "text-red-500 font-medium" : "text-brand-muted/60"}`}>
                    {elapsed(c.createdAt)}
                  </p>
                </div>
                <div className="flex flex-col items-end gap-1 flex-none">
                  {c.type === "bill" && (
                    <span className="inline-flex items-center gap-1 font-sans text-[10px] font-bold uppercase tracking-wide text-amber-700 bg-amber-100 px-2 py-1 rounded-full">
                      <ReceiptIcon className="w-3 h-3" /> Cuenta
                    </span>
                  )}
                  {c.kitchen?.pending > 0 ? (
                    <span className="font-sans text-[10px] font-bold uppercase tracking-wide text-brand-brown bg-brand-honey/40 px-2 py-1 rounded-full">
                      Preparando en cocina
                    </span>
                  ) : c.kitchen?.ready > 0 ? (
                    <span className="font-sans text-[10px] font-bold uppercase tracking-wide text-white bg-emerald-500 px-2 py-1 rounded-full animate-pulse">
                      Listo en cocina
                    </span>
                  ) : null}
                </div>
              </div>
              <div className="flex items-stretch gap-2 mt-3.5">
                {count > 0 && (
                  <button
                    type="button"
                    onClick={() => toggleOpen(c.id)}
                    aria-expanded={open}
                    className="flex-1 min-w-0 min-h-[48px] flex items-center justify-between gap-2 font-sans text-sm text-brand-espresso bg-brand-parchment/70 hover:bg-brand-parchment border border-brand-stone px-3.5 rounded-xl transition-colors"
                  >
                    <span className="truncate">
                      <span className="font-semibold">{open ? "Ocultar" : "Ver pedido"}</span>
                      <span className="text-brand-muted"> · {count} {count === 1 ? "producto" : "productos"}</span>
                    </span>
                    <span className="flex items-center gap-1.5 flex-none font-bold tabular-nums text-brand-caramel">
                      {euro(total)}
                      <svg className={`w-3.5 h-3.5 transition-transform ${open ? "rotate-180" : ""}`} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M19 9l-7 7-7-7" />
                      </svg>
                    </span>
                  </button>
                )}
                <button
                  onClick={() => resolve(c.id)}
                  disabled={resolvingIds.has(c.id)}
                  className={`${count > 0 ? "flex-none px-5" : "flex-1"} min-h-[48px] disabled:opacity-50 text-white font-sans text-sm font-semibold rounded-xl transition-colors ${c.type === "bill" ? "bg-amber-500 hover:bg-amber-400" : "bg-emerald-500 hover:bg-emerald-400"}`}
                >
                  {/* Con la nota, la cocina ya tiene los platos: el camarero lo cierra al servir */}
                  {count > 0 ? "Servido" : "Atendido"}
                </button>
              </div>
            </div>
            {count > 0 && open && (
              <div className="border-t border-dashed border-brand-stone mx-4 py-3">
                {([["drinks", "Barra · las preparas tú"], ["food", "Cocina"]] as const).map(([side, title]) => {
                  const lines = items.filter((it: TableCallItem) => (it.menu === "drinks" ? "drinks" : "food") === side);
                  if (lines.length === 0) return null;
                  return (
                    <div key={side} className="mb-2.5 last:mb-0">
                      <p className="font-sans text-[10px] font-bold uppercase tracking-widest text-brand-muted mb-1">{title}</p>
                      <ul className="space-y-1.5">
                        {lines.map((it, k) => {
                          const how = [...(it.removed ?? []).map(r => `Sin ${r.charAt(0).toLowerCase() + r.slice(1)}`), ...(it.extras ?? []).map(x => `+ ${x.name}`), ...(it.options ?? []), ...(it.note ? [`“${it.note}”`] : [])].join(" · ");
                          return (
                            <li key={k} className="flex items-baseline gap-2 font-sans text-sm text-brand-espresso">
                              <span className="font-bold text-brand-caramel min-w-[2.5ch]">{it.qty}×</span>
                              <span className="flex-1 min-w-0">
                                {it.name}
                                {how && <span className="block text-xs text-brand-muted">{how}</span>}
                              </span>
                              <span className="text-brand-muted tabular-nums">{euro(it.qty * unitPrice(it))}</span>
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  );
                })}
                <p className="flex justify-between mt-2.5 pt-2.5 border-t border-brand-stone font-sans text-sm font-bold text-brand-espresso">
                  <span>Total</span>
                  <span className="tabular-nums">{euro(total)}</span>
                </p>
              </div>
            )}
            </div>
          );
        })
      )}

      {log.length > 0 && (
        <div className="mt-2 rounded-2xl border border-brand-stone bg-white overflow-hidden">
          <button
            onClick={() => setLogOpen(v => !v)}
            className="w-full flex items-center justify-between gap-3 px-4 py-3.5 hover:bg-brand-parchment/60 transition-colors"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div ref={logHintRef} className="w-8 h-8 rounded-full bg-brand-parchment flex items-center justify-center flex-none">
                <svg className="w-4 h-4 text-brand-muted" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
              <div className="text-left min-w-0">
                <p className="font-sans text-sm font-semibold text-brand-espresso">
                  Historial de hoy
                  <span className="ml-1.5 font-sans text-[11px] font-bold text-brand-muted bg-brand-parchment px-1.5 py-0.5 rounded-full align-middle">
                    {log.length}
                  </span>
                </p>
                <p className="font-sans text-[11px] text-brand-muted/70 truncate">
                  {logOpen ? "Toca para ocultar" : "Toca para ver quién atendió cada mesa"}
                </p>
              </div>
            </div>
            <svg ref={chevronRef} className="w-4 h-4 text-brand-muted flex-none" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
            </svg>
          </button>
          <div ref={logContentRef} style={{ height: 0, overflow: "hidden" }}>
            <div className="border-t border-brand-stone/60">
              {log.map((c, i) => (
                <div
                  key={c.id}
                  className={`flex items-center gap-3 px-4 py-2.5 ${i !== log.length - 1 ? "border-b border-brand-stone/40" : ""}`}
                >
                  <span className="font-serif font-semibold text-brand-espresso/70 text-sm w-6 text-center flex-none">
                    {c.tableNumber}
                  </span>
                  <span className="flex-1 font-sans text-xs text-brand-muted truncate flex items-center gap-1.5">
                    {c.type === "bill" && <ReceiptIcon className="w-3 h-3 text-amber-600 flex-none" />}
                    {c.items?.length ? "Servido por" : "Atendido por"} <span className="font-semibold text-brand-espresso">{c.resolvedBy ?? "—"}</span>
                  </span>
                  <span className="font-sans text-[11px] text-brand-muted/50 flex-none tabular-nums">
                    {c.resolvedAt && formatTime(c.resolvedAt)}
                  </span>
                </div>
              ))}
            </div>
            {isAdmin && (
              <div className="flex items-center justify-end gap-2 px-4 py-2.5 border-t border-brand-stone/60 bg-brand-parchment/40">
                {confirmingLogReset ? (
                  <>
                    <span className="font-sans text-[11px] text-brand-muted/60">¿Borrar todo el historial?</span>
                    <button
                      onClick={resetLog}
                      disabled={resettingLog}
                      className="font-sans text-[11px] font-semibold text-red-600 hover:text-red-700 disabled:opacity-50 transition-colors"
                    >
                      {resettingLog ? "…" : "Sí"}
                    </button>
                    <button
                      onClick={() => setConfirmingLogReset(false)}
                      disabled={resettingLog}
                      className="font-sans text-[11px] text-brand-muted/50 hover:text-brand-muted transition-colors"
                    >
                      No
                    </button>
                  </>
                ) : (
                  <button
                    onClick={() => setConfirmingLogReset(true)}
                    className="font-sans text-[11px] text-brand-muted/50 hover:text-red-500 transition-colors"
                  >
                    Resetear historial
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

/* ─────────────────────────────────────────────
   Users Tab — solo admin, crea/borra cuentas de empleado
───────────────────────────────────────────── */
interface AdminUser { id: number; username: string; role: Role; active: boolean }

function UsersTab() {
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState<{ username: string; role: "employee" | "kitchen" }>({ username: "", role: "employee" });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [generated, setGenerated] = useState<{ username: string; password: string } | null>(null);
  const [copied, setCopied] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [togglingId, setTogglingId] = useState<number | null>(null);
  const [resettingId, setResettingId] = useState<number | null>(null);
  const [listError, setListError] = useState("");

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    const res = await fetch("/api/users");
    if (res.ok) setUsers(await res.json());
    setLoading(false);
  }, []);

  useEffect(() => { fetchUsers(); }, [fetchUsers]);

  function openModal() {
    setForm({ username: "", role: "employee" });
    setError("");
    setGenerated(null);
    setCopied(false);
    setModalOpen(true);
  }

  function closeModal() {
    setModalOpen(false);
    setGenerated(null);
    fetchUsers();
  }

  async function saveUser() {
    if (!form.username) {
      setError("El usuario es obligatorio");
      return;
    }
    setSaving(true);
    setError("");
    const res = await fetch("/api/users", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    const d = await res.json();
    if (res.ok) {
      // La contraseña se genera sola y solo se muestra esta vez — el jefe no
      // tiene que inventarse ni escribir ninguna al crear el empleado
      setGenerated({ username: d.username, password: d.password });
    } else {
      setError(d.error || "Error al crear el usuario");
    }
    setSaving(false);
  }

  async function copyPassword() {
    if (!generated) return;
    try {
      await navigator.clipboard.writeText(generated.password);
      setCopied(true);
    } catch { /* portapapeles no disponible, el empleado usa el texto en pantalla */ }
  }

  async function removeUser(id: number) {
    if (!confirm("¿Eliminar el acceso de este empleado?")) return;
    setDeletingId(id);
    setListError("");
    const res = await fetch(`/api/users/${id}`, { method: "DELETE" });
    if (!res.ok) {
      const d = await res.json().catch(() => ({}));
      setListError(d.error || `Error al eliminar (HTTP ${res.status})`);
    }
    await fetchUsers();
    setDeletingId(null);
  }

  async function toggleActive(u: AdminUser) {
    setTogglingId(u.id);
    setListError("");
    const res = await fetch(`/api/users/${u.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ active: !u.active }),
    });
    if (!res.ok) {
      const d = await res.json().catch(() => ({}));
      setListError(d.error || `Error al actualizar (HTTP ${res.status})`);
    }
    await fetchUsers();
    setTogglingId(null);
  }

  async function resetPassword(u: AdminUser) {
    if (!confirm(`¿Generar una contraseña nueva para ${u.username}? La anterior dejará de funcionar.`)) return;
    setResettingId(u.id);
    setListError("");
    const res = await fetch(`/api/users/${u.id}/reset-password`, { method: "POST" });
    const d = await res.json().catch(() => ({}));
    if (res.ok) {
      setCopied(false);
      setGenerated({ username: d.username, password: d.password });
      setModalOpen(true);
    } else {
      setListError(d.error || `Error al restablecer la contraseña (HTTP ${res.status})`);
    }
    setResettingId(null);
  }

  const inputCls = "w-full px-4 py-2.5 rounded-xl border border-brand-stone bg-white text-brand-espresso placeholder-brand-muted/40 focus:outline-none focus:ring-2 focus:ring-brand-caramel/25 focus:border-brand-caramel text-sm font-sans";
  const labelCls = "block text-[11px] font-semibold text-brand-brown tracking-widest uppercase mb-1.5 font-sans";

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="font-serif text-xl font-semibold text-brand-espresso">Usuarios</h2>
          <p className="font-sans text-xs text-brand-muted mt-0.5">
            Camareros: solo Pedidos. Cocina: solo la pantalla de Cocina.
          </p>
        </div>
        <button
          onClick={openModal}
          className="flex-none flex items-center gap-1.5 bg-brand-caramel hover:bg-brand-brown shadow-[0_2px_8px_-2px_rgba(184,114,42,0.45)] hover:shadow-[0_4px_14px_-2px_rgba(184,114,42,0.5)] text-white px-4 py-2 rounded-xl text-sm font-sans font-medium"
        >
          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
          </svg>
          Añadir cuenta
        </button>
      </div>

      {listError && (
        <div className="bg-red-50 border border-red-200 text-red-700 font-sans text-sm px-4 py-3 rounded-xl mb-4">
          {listError}
        </div>
      )}

      {loading ? (
        <div className="space-y-2">
          {[...Array(2)].map((_, i) => <div key={i} className="h-16 bg-brand-stone/40 rounded-xl animate-pulse" />)}
        </div>
      ) : (
        <div className="space-y-2">
          {users.map((u) => {
            const disabled = u.role !== "admin" && !u.active;
            return (
              <div key={u.id} className={`flex items-center gap-3 rounded-xl border px-4 py-3.5 transition-colors ${
                disabled ? "bg-amber-50 border-amber-200" : "bg-white border-brand-stone"
              }`}>
                <div className={`w-9 h-9 rounded-full flex items-center justify-center flex-none font-sans font-semibold text-sm ${
                  disabled ? "bg-amber-100 text-amber-700" : "bg-brand-parchment text-brand-espresso"
                }`}>
                  {u.username.slice(0, 2).toUpperCase()}
                </div>
                <div className="flex-1 min-w-0">
                  <p className={`font-sans font-medium text-sm truncate ${disabled ? "text-amber-900" : "text-brand-espresso"}`}>
                    {u.username}
                  </p>
                </div>
                <span className={`font-sans text-[10px] font-bold tracking-widest uppercase px-2 py-1 rounded-full flex-none ${
                  u.role === "admin"
                    ? "bg-brand-caramel/15 text-brand-brown"
                    : disabled ? "bg-amber-100 text-amber-700" : "bg-emerald-50 text-emerald-600"
                }`}>
                  {u.role === "admin" ? "Admin" : disabled ? "Deshabilitado" : u.role === "kitchen" ? "Cocina" : "Camarero"}
                </span>
                {u.role !== "admin" && (
                  <>
                    <button
                      onClick={() => toggleActive(u)}
                      disabled={togglingId === u.id}
                      className={`flex-none font-sans text-xs font-semibold px-3 py-2 rounded-lg transition-colors disabled:opacity-50 ${
                        disabled
                          ? "bg-amber-500 hover:bg-amber-600 text-white"
                          : "border border-brand-stone text-brand-muted hover:text-brand-espresso hover:bg-brand-parchment"
                      }`}
                    >
                      {togglingId === u.id ? "..." : disabled ? "Habilitar" : "Deshabilitar"}
                    </button>
                    <button
                      onClick={() => resetPassword(u)}
                      disabled={resettingId === u.id}
                      className="flex-none p-2 rounded-lg text-brand-muted hover:text-brand-espresso hover:bg-brand-parchment disabled:opacity-50"
                      title="Restablecer contraseña"
                    >
                      <IconKey />
                    </button>
                    <button
                      onClick={() => removeUser(u.id)}
                      disabled={deletingId === u.id}
                      className="flex-none p-2 rounded-lg text-brand-muted hover:text-red-500 hover:bg-red-50 disabled:opacity-50"
                      title="Eliminar acceso"
                    >
                      <IconTrash />
                    </button>
                  </>
                )}
              </div>
            );
          })}
        </div>
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-brand-espresso/50 backdrop-blur-sm px-0 sm:px-4">
          <div className="bg-white rounded-t-2xl sm:rounded-2xl w-full sm:max-w-sm shadow-elevated">
            {generated ? (
              <>
                <div className="px-6 py-5 border-b border-brand-stone">
                  <h3 className="font-serif text-lg font-semibold text-brand-espresso">Contraseña generada</h3>
                </div>
                <div className="px-6 py-5 space-y-4">
                  <div className="bg-amber-50 border border-amber-200 text-amber-800 font-sans text-sm px-4 py-3 rounded-xl">
                    Apunta esta contraseña ahora — no se volverá a mostrar.
                  </div>
                  <div>
                    <label className={labelCls}>Usuario</label>
                    <p className="font-serif text-xl font-semibold text-brand-espresso">{generated.username}</p>
                  </div>
                  <div>
                    <label className={labelCls}>Contraseña</label>
                    <div className="flex items-center gap-2">
                      <p className="flex-1 font-mono text-xl font-semibold text-brand-espresso bg-brand-parchment border border-brand-stone rounded-xl px-4 py-2.5 tracking-wide">
                        {generated.password}
                      </p>
                      <button
                        onClick={copyPassword}
                        className="flex-none px-3 py-2.5 rounded-xl border border-brand-stone text-brand-muted hover:text-brand-espresso hover:bg-brand-parchment text-xs font-sans font-semibold"
                      >
                        {copied ? "¡Copiada!" : "Copiar"}
                      </button>
                    </div>
                  </div>
                </div>
                <div className="px-6 pb-6">
                  <button onClick={closeModal}
                    className="w-full bg-brand-caramel hover:bg-brand-brown shadow-[0_2px_8px_-2px_rgba(184,114,42,0.45)] hover:shadow-[0_4px_14px_-2px_rgba(184,114,42,0.5)] text-white font-sans py-2.5 rounded-xl text-sm font-medium">
                    Listo
                  </button>
                </div>
              </>
            ) : (
              <>
                <div className="px-6 py-5 border-b border-brand-stone flex items-center justify-between">
                  <h3 className="font-serif text-lg font-semibold text-brand-espresso">Nueva cuenta</h3>
                  <button onClick={() => setModalOpen(false)} className="p-1.5 rounded-lg text-brand-muted hover:text-brand-espresso hover:bg-brand-parchment" aria-label="Cerrar">
                    <IconCross />
                  </button>
                </div>
                <div className="px-6 py-5 space-y-4">
                  <div>
                    <label className={labelCls}>Usuario</label>
                    <input type="text" value={form.username}
                      onChange={(e) => setForm({ ...form, username: e.target.value })}
                      className={inputCls} placeholder={form.role === "kitchen" ? "cocina" : "camarero1"} autoComplete="off" />
                  </div>
                  <div>
                    <label className={labelCls}>Qué ve</label>
                    <div className="grid grid-cols-2 gap-2">
                      {([["employee", "Camarero", "Pedidos y cuentas"], ["kitchen", "Cocina", "Solo los platos a cocinar"]] as const).map(([value, title, hint]) => (
                        <button
                          key={value}
                          type="button"
                          onClick={() => setForm({ ...form, role: value })}
                          aria-pressed={form.role === value}
                          className={`text-left rounded-xl border px-3.5 py-3 font-sans transition-colors ${form.role === value ? "border-brand-caramel bg-brand-caramel/10" : "border-brand-stone hover:bg-brand-parchment"}`}
                        >
                          <span className="block text-sm font-semibold text-brand-espresso">{title}</span>
                          <span className="block text-xs text-brand-muted mt-0.5">{hint}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                  <p className="font-sans text-xs text-brand-muted">
                    La contraseña se genera automáticamente — te la mostramos al crear la cuenta.
                  </p>
                  {error && (
                    <div className="bg-red-50 border border-red-200 text-red-700 font-sans text-sm px-4 py-3 rounded-xl">
                      {error}
                    </div>
                  )}
                </div>
                <div className="px-6 pb-6 flex gap-3">
                  <button onClick={() => setModalOpen(false)}
                    className="flex-1 border border-brand-stone text-brand-muted font-sans py-2.5 rounded-xl text-sm font-medium hover:bg-brand-parchment">
                    Cancelar
                  </button>
                  <button onClick={saveUser} disabled={saving}
                    className="flex-1 bg-brand-caramel hover:bg-brand-brown shadow-[0_2px_8px_-2px_rgba(184,114,42,0.45)] hover:shadow-[0_4px_14px_-2px_rgba(184,114,42,0.5)] text-white font-sans py-2.5 rounded-xl text-sm font-medium disabled:opacity-50">
                    {saving ? "Creando..." : "Crear"}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

/* ─────────────────────────────────────────────
   Analytics Tab — con GSAP real-time
───────────────────────────────────────────── */
function AnalyticsTab({
  stats, products, categories, onReset,
}: {
  stats: Record<number, number>;
  products: Product[];
  categories: Category[];
  onReset: () => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const prevStatsRef = useRef<Record<number, number>>({});
  const justMountedRef = useRef(true);
  const itemRefs = useRef<Record<number, HTMLDivElement | null>>({});
  const numberRefs = useRef<Record<number, HTMLSpanElement | null>>({});
  const barRefs = useRef<Record<number, HTMLDivElement | null>>({});
  const totalRef = useRef<HTMLSpanElement>(null);
  const [confirming, setConfirming] = useState(false);
  const [resetting, setResetting] = useState(false);

  const handleReset = async () => {
    setResetting(true);
    const items = Object.values(itemRefs.current).filter(Boolean) as HTMLDivElement[];
    if (items.length > 0) {
      await new Promise<void>(resolve => {
        gsap.to(items, { opacity: 0, y: -10, duration: 0.2, stagger: 0.04, ease: "power2.in", onComplete: resolve });
      });
    }
    await fetch("/api/stats/reset", { method: "POST" });
    onReset();
    setConfirming(false);
    setResetting(false);
  };

  const top = products
    .filter(p => (stats[p.id] ?? 0) > 0)
    .sort((a, b) => (stats[b.id] ?? 0) - (stats[a.id] ?? 0));
  const totalViews = top.reduce((sum, p) => sum + (stats[p.id] ?? 0), 0);
  const maxViews = top[0] ? (stats[top[0].id] ?? 1) : 1;

  // GSAP es el único que controla el ancho de las barras (sin conflicto con React)
  const animateBars = useCallback((statsSnap: Record<number, number>, topList: Product[], delay = 0) => {
    const max = topList[0] ? (statsSnap[topList[0].id] ?? 1) : 1;
    topList.forEach((p, i) => {
      const el = barRefs.current[p.id];
      if (!el) return;
      const pct = Math.round(((statsSnap[p.id] ?? 0) / max) * 100);
      gsap.to(el, { width: `${pct}%`, duration: 0.65, delay: delay + i * 0.04, ease: "power2.out" });
    });
  }, []);

  // Animación de entrada al montar el tab
  useEffect(() => {
    if (containerRef.current) {
      gsap.from(Array.from(containerRef.current.children), {
        opacity: 0, y: 18,
        duration: 0.45, ease: "power2.out", stagger: 0.1, clearProps: "all",
      });
    }
    const items = top.map(p => itemRefs.current[p.id]).filter(Boolean);
    if (items.length > 0) {
      gsap.from(items, {
        opacity: 0, x: 22,
        duration: 0.4, ease: "power2.out", stagger: 0.07, delay: 0.18, clearProps: "all",
      });
    }
    // Barras: inicializar a 0 y animar hasta el valor real
    top.forEach(p => { const el = barRefs.current[p.id]; if (el) gsap.set(el, { width: 0 }); });
    animateBars(stats, top, 0.25);
    prevStatsRef.current = { ...stats };
    const t = setTimeout(() => { justMountedRef.current = false; }, 400);
    return () => clearTimeout(t);
  }, []); // eslint-disable-line

  // Animación en actualizaciones en tiempo real
  useEffect(() => {
    if (justMountedRef.current) return;
    const prev = prevStatsRef.current;

    top.forEach(p => {
      const prevV = prev[p.id];
      const newV = stats[p.id] ?? 0;

      if (prevV === undefined) {
        // Producto nuevo: entra deslizando + barra arranca desde 0
        const el = itemRefs.current[p.id];
        if (el) gsap.fromTo(el, { opacity: 0, x: 28 }, { opacity: 1, x: 0, duration: 0.55, ease: "power3.out", clearProps: "all" });
        const barEl = barRefs.current[p.id];
        if (barEl) gsap.set(barEl, { width: 0 });
      } else if (newV > prevV) {
        // Vista añadida: pulsa el número
        const numEl = numberRefs.current[p.id];
        if (numEl) {
          gsap.fromTo(numEl,
            { scale: 1.45, color: "#B8722A" },
            { scale: 1, color: "#1C0D04", duration: 0.55, ease: "back.out(2.5)", clearProps: "color" }
          );
        }
      }
    });

    // Recalcula y anima TODAS las barras (maxViews puede haber cambiado)
    animateBars(stats, top);

    // Contador animado del total
    if (totalRef.current) {
      const prevTotal = Object.values(prev).reduce((s, v) => s + v, 0);
      if (totalViews !== prevTotal) {
        const obj = { val: prevTotal };
        gsap.to(obj, {
          val: totalViews, duration: 0.7, ease: "power2.out",
          onUpdate() {
            if (totalRef.current) totalRef.current.textContent = String(Math.round(obj.val));
          },
        });
      }
    }

    prevStatsRef.current = { ...stats };
  }, [stats]); // eslint-disable-line

  return (
    <div ref={containerRef} className="space-y-6">
      {/* Resumen */}
      <div className="grid grid-cols-2 gap-3">
        <div className="bg-gradient-to-br from-white to-brand-sand rounded-2xl border border-brand-stone/70 shadow-card p-4">
          <p className="font-sans text-[10px] font-bold text-brand-muted/60 tracking-widest uppercase mb-1">Total vistas</p>
          <p className="font-serif text-3xl font-semibold text-brand-espresso">
            <span ref={totalRef}>{totalViews}</span>
          </p>
        </div>
        <div className="bg-gradient-to-br from-white to-brand-sand rounded-2xl border border-brand-stone/70 shadow-card p-4">
          <p className="font-sans text-[10px] font-bold text-brand-muted/60 tracking-widest uppercase mb-1">Productos vistos</p>
          <p className="font-serif text-3xl font-semibold text-brand-espresso">{top.length}</p>
          <p className="font-sans text-[11px] text-brand-muted/50 mt-0.5">de {products.length} en carta</p>
        </div>
      </div>

      {/* Ranking */}
      <div className="bg-white rounded-2xl border border-brand-stone p-5">
        <div className="flex items-center gap-2 mb-5">
          <svg className="w-3.5 h-3.5 text-brand-caramel flex-none" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
          </svg>
          <h2 className="font-sans text-[11px] font-bold text-brand-muted tracking-widest uppercase">Productos más vistos</h2>
          <div className="ml-auto flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 font-sans text-[10px] text-emerald-600 bg-emerald-50 border border-emerald-200 rounded-full px-2 py-0.5">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse inline-block" />
              En vivo
            </span>
            {confirming ? (
              <span className="flex items-center gap-1.5">
                <span className="font-sans text-[11px] text-brand-muted/60">¿Resetear?</span>
                <button
                  onClick={handleReset}
                  disabled={resetting}
                  className="font-sans text-[11px] font-semibold text-red-600 hover:text-red-700 disabled:opacity-50 transition-colors"
                >
                  {resetting ? "…" : "Sí"}
                </button>
                <button
                  onClick={() => setConfirming(false)}
                  disabled={resetting}
                  className="font-sans text-[11px] text-brand-muted/50 hover:text-brand-muted transition-colors"
                >
                  No
                </button>
              </span>
            ) : (
              <button
                onClick={() => setConfirming(true)}
                title="Resetear estadísticas"
                className="w-6 h-6 flex items-center justify-center rounded-full text-brand-muted/40 hover:text-red-500 hover:bg-red-50 transition-colors"
              >
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                </svg>
              </button>
            )}
          </div>
        </div>

        {top.length === 0 ? (
          <div className="py-12 text-center">
            <p className="font-serif text-3xl text-brand-espresso/10 mb-2">0</p>
            <p className="font-sans text-sm text-brand-muted/50">Aún no hay vistas registradas.</p>
            <p className="font-sans text-xs text-brand-muted/35 mt-1">Se registran cuando los clientes abren un producto en la carta.</p>
          </div>
        ) : (
          <div className="space-y-4">
            {top.map((p, i) => {
              const v = stats[p.id] ?? 0;
              const share = totalViews > 0 ? Math.round((v / totalViews) * 100) : 0;
              const cat = categories.find(c => c.id === p.categoryId);
              const barColor = i === 0 ? "#B8722A" : i === 1 ? "#C8894A" : "#D4A070";
              return (
                <div
                  key={p.id}
                  ref={el => { itemRefs.current[p.id] = el; }}
                  className="flex items-center gap-3"
                >
                  <span className="font-sans text-[11px] text-brand-muted/35 w-5 text-right flex-none">{i + 1}</span>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="font-sans text-sm font-medium text-brand-espresso truncate">
                        {cat && <span className="mr-1.5">{cat.emoji}</span>}{p.name}
                      </span>
                      <div className="flex items-center gap-2 flex-none ml-3">
                        <span className="font-sans text-[11px] text-brand-muted/40">{share}%</span>
                        <span
                          ref={el => { numberRefs.current[p.id] = el; }}
                          className="font-sans text-xs font-semibold text-brand-espresso tabular-nums inline-block"
                        >
                          {v} {v === 1 ? "vista" : "vistas"}
                        </span>
                      </div>
                    </div>
                    <div className="h-1.5 bg-brand-stone/60 rounded-full overflow-hidden">
                      <div
                        ref={el => { barRefs.current[p.id] = el; }}
                        className="h-full rounded-full"
                        style={{ background: barColor }}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

export default function AdminPage() {
  const router = useRouter();
  const [myRole, setMyRole] = useState<Role | null>(null);
  const myRoleRef = useRef<Role | null>(null);
  useEffect(() => { myRoleRef.current = myRole; }, [myRole]);
  const visibleTabs = TABS.filter((t) => myRole !== null && t.roles.includes(myRole));
  const [tab, setTab] = useState<Tab>("orders");
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [stats, setStats] = useState<Record<number, number>>({});
  const [tableCalls, setTableCalls] = useState<TableCall[]>([]);
  const [resolvedLog, setResolvedLog] = useState<TableCall[]>([]);
  const [loading, setLoading] = useState(true);
  // Diferencia entre el reloj local del dispositivo y la hora real del servidor,
  // para que "hace X min" no dependa de que el dispositivo tenga bien la hora/zona horaria.
  const [clockOffsetMs, setClockOffsetMs] = useState(0);

  const [productModal, setProductModal] = useState<"add" | "edit" | null>(null);
  const [productForm, setProductForm] = useState<ProductForm>(EMPTY_PRODUCT);
  const [editingProductId, setEditingProductId] = useState<number | null>(null);
  const [productSaving, setProductSaving] = useState(false);
  const [productError, setProductError] = useState("");
  const [translating, setTranslating] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [cropFile, setCropFile] = useState<File | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [adminMenuType, setAdminMenuType] = useState<"food" | "drinks">("food");

  const [categoryModal, setCategoryModal] = useState<"add" | "edit" | null>(null);
  const [categoryForm, setCategoryForm] = useState<CategoryForm>(EMPTY_CATEGORY);
  const [editingCategoryId, setEditingCategoryId] = useState<number | null>(null);
  const [categorySaving, setCategorySaving] = useState(false);

  // URL del QR: siempre el dominio real de la web, nunca editable
  // (un campo editable aquí llevó a que se cambiara sin querer y hubiera que reimprimir los QR físicos)
  const [qrUrl, setQrUrl] = useState(
    typeof window !== "undefined" ? window.location.origin : "http://localhost:3000"
  );
  const qrContainerRef = useRef<HTMLDivElement>(null);

  const fetchData = useCallback(async () => {
    setLoading(true);
    const [catRes, prodRes, statsRes, callsRes, logRes] = await Promise.all([
      fetch("/api/categories"),
      fetch("/api/products"),
      fetch("/api/stats"),
      fetch("/api/table-calls"),
      fetch("/api/table-calls/log"),
    ]);
    if (catRes.ok) setCategories(await catRes.json());
    if (prodRes.ok) setProducts(await prodRes.json());
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    if (statsRes.ok) setStats(Object.fromEntries((await statsRes.json()).map((s: any) => [s.product_id, s.views])));
    const serverDateHeader = callsRes.headers.get("date");
    if (serverDateHeader) setClockOffsetMs(new Date(serverDateHeader).getTime() - Date.now());
    if (callsRes.ok) setTableCalls(await callsRes.json());
    if (logRes.ok) setResolvedLog(await logRes.json());
    setLoading(false);
  }, []);

  useEffect(() => {
    fetchData();
    if (typeof window !== "undefined") setQrUrl(window.location.origin);
  }, [fetchData]);

  // Quién soy — determina qué pestañas puede ver (los empleados solo Pedidos).
  // Si la cuenta ha sido deshabilitada, /api/auth/me devuelve 401 y nos manda al login.
  useEffect(() => {
    fetch("/api/auth/me").then((r) => {
      if (!r.ok) { router.replace("/login"); return; }
      r.json().then((data) => setMyRole(data?.role === "admin" || data?.role === "kitchen" ? data.role : "employee"));
    });
  }, [router]);

  // Red de seguridad: nadie se queda en una pestaña que no puede ver (la cocina entra directa a Cocina)
  useEffect(() => {
    if (!myRole) return;
    const allowed = TABS.filter((t) => t.roles.includes(myRole));
    if (!allowed.some((t) => t.id === tab)) setTab(allowed[0].id);
  }, [myRole, tab]);

  // Realtime propio (SSE): el endpoint /view emite el evento al instante
  useEffect(() => {
    const source = new EventSource("/api/events");
    source.addEventListener("view", (e) => {
      const payload = JSON.parse(e.data) as { productId: number; views: number };
      if (payload?.productId && payload?.views !== undefined) {
        setStats(prev => ({ ...prev, [payload.productId]: payload.views }));
      }
    });
    source.addEventListener("table_call", (e) => {
      const call = JSON.parse(e.data) as TableCall;
      setTableCalls(prev => [...prev, call]);
    });
    // Otro móvil de la misma mesa ha añadido su nota al aviso pendiente
    source.addEventListener("table_call_update", (e) => {
      const updated = JSON.parse(e.data) as TableCall;
      setTableCalls(prev => prev.map(c => (c.id === updated.id ? updated : c)));
    });
    source.addEventListener("table_call_resolved", (e) => {
      const resolved = JSON.parse(e.data) as TableCall;
      setTableCalls(prev => prev.filter(c => c.id !== resolved.id));
      setResolvedLog(prev => [resolved, ...prev].slice(0, 100));
    });
    // La cocina ha marcado un plato como listo: aviso sonoro para el camarero
    source.addEventListener("kitchen_ticket_update", (e) => {
      const ticket = JSON.parse(e.data) as KitchenTicket;
      if (ticket.doneAt && myRoleRef.current === "employee") chime("ready");
    });
    source.addEventListener("table_calls_log_reset", () => {
      setResolvedLog([]);
    });
    return () => source.close();
  }, []);

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
  }

  /* Products CRUD */
  function openAddProduct() {
    const firstCat = categories.find((c) => c.menu === adminMenuType);
    setProductForm({ ...EMPTY_PRODUCT, categoryId: firstCat?.id?.toString() ?? "" });
    setEditingProductId(null);
    setProductError("");
    setProductModal("add");
  }
  function openEditProduct(p: Product) {
    setProductForm({
      name: p.name, description: p.description,
      name_en: p.name_en ?? "", description_en: p.description_en ?? "",
      name_fr: p.name_fr ?? "", description_fr: p.description_fr ?? "",
      price: p.price.toString(),
      categoryId: p.categoryId.toString(), imageUrl: p.imageUrl,
      available: p.available, order: p.order.toString(),
      allergens: p.allergens ?? [],
      name_ca: p.name_ca ?? "", description_ca: p.description_ca ?? "",
      badge: p.badge ?? "",
    });
    setEditingProductId(p.id);
    setProductError("");
    setProductModal("edit");
  }
  async function saveProduct() {
    if (!productForm.name || !productForm.price || !productForm.categoryId) {
      setProductError("Nombre, precio y categoría son obligatorios");
      return;
    }
    setProductSaving(true);
    setProductError("");
    const body = {
      name: productForm.name, description: productForm.description,
      name_en: productForm.name_en || undefined,
      description_en: productForm.description_en || undefined,
      name_fr: productForm.name_fr || undefined,
      description_fr: productForm.description_fr || undefined,
      price: parseFloat(productForm.price), categoryId: parseInt(productForm.categoryId),
      imageUrl: productForm.imageUrl, available: productForm.available,
      order: parseInt(productForm.order) || 0,
      allergens: productForm.allergens,
      name_ca: productForm.name_ca || undefined,
      description_ca: productForm.description_ca || undefined,
      badge: productForm.badge || null,
    };
    const res = productModal === "add"
      ? await fetch("/api/products", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })
      : await fetch(`/api/products/${editingProductId}`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    if (res.ok) { setProductModal(null); fetchData(); }
    else { const d = await res.json(); setProductError(d.error || "Error al guardar"); }
    setProductSaving(false);
  }
  async function autoTranslate() {
    if (!productForm.name) {
      setProductError("Escribe el nombre antes de traducir");
      return;
    }
    setTranslating(true);
    setProductError("");
    const res = await fetch("/api/translate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: productForm.name, description: productForm.description }),
    });
    if (res.ok) {
      const t = await res.json();
      setProductForm((f) => ({
        ...f,
        name_en: t.name_en ?? f.name_en,
        description_en: t.description_en ?? f.description_en,
        name_fr: t.name_fr ?? f.name_fr,
        description_fr: t.description_fr ?? f.description_fr,
        name_ca: t.name_ca ?? f.name_ca,
        description_ca: t.description_ca ?? f.description_ca,
      }));
    } else {
      setProductError("Error al traducir. Inténtalo de nuevo.");
    }
    setTranslating(false);
  }

  async function uploadImage(blob: Blob) {
    setUploading(true);
    setProductError("");
    const fd = new FormData();
    fd.append("file", new File([blob], "crop.jpg", { type: "image/jpeg" }));
    const res = await fetch("/api/upload", { method: "POST", body: fd });
    if (res.ok) {
      const { url } = await res.json();
      setProductForm((f) => ({ ...f, imageUrl: url }));
    } else {
      setProductError("Error al subir la imagen. Inténtalo de nuevo.");
    }
    setUploading(false);
  }

  async function handleCropConfirm(blob: Blob) {
    setCropFile(null);
    await uploadImage(blob);
  }

  async function deleteProduct(id: number) {
    if (!confirm("¿Eliminar este producto?")) return;
    await fetch(`/api/products/${id}`, { method: "DELETE" });
    fetchData();
  }
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 5 } }),
  );

  async function handleProductDragEnd(event: DragEndEvent, catId: number) {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const catProds = products.filter(p => p.categoryId === catId).sort((a, b) => a.order - b.order);
    const oldIdx = catProds.findIndex(p => p.id === Number(active.id));
    const newIdx = catProds.findIndex(p => p.id === Number(over.id));
    if (oldIdx === -1 || newIdx === -1) return;
    const reordered = arrayMove(catProds, oldIdx, newIdx);
    setProducts(prev => [...prev.filter(p => p.categoryId !== catId), ...reordered.map((p, i) => ({ ...p, order: i }))]);
    await Promise.all(reordered.map((p, i) =>
      fetch(`/api/products/${p.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: p.name, description: p.description,
          name_en: p.name_en, description_en: p.description_en,
          name_fr: p.name_fr, description_fr: p.description_fr,
          name_ca: p.name_ca, description_ca: p.description_ca,
          price: p.price, categoryId: p.categoryId, imageUrl: p.imageUrl,
          available: p.available, order: i, allergens: p.allergens, badge: p.badge,
        }),
      })
    ));
    fetchData();
  }

  async function handleCategoryDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const sorted = [...categories].sort((a, b) => a.order - b.order);
    const oldIdx = sorted.findIndex(c => c.id === Number(active.id));
    const newIdx = sorted.findIndex(c => c.id === Number(over.id));
    if (oldIdx === -1 || newIdx === -1) return;
    const reordered = arrayMove(sorted, oldIdx, newIdx);
    setCategories(reordered.map((c, i) => ({ ...c, order: i })));
    await Promise.all(reordered.map((c, i) =>
      fetch(`/api/categories/${c.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: c.name, emoji: c.emoji, order: i, menu: c.menu }),
      })
    ));
    fetchData();
  }

  async function toggleAvailability(p: Product) {
    await fetch(`/api/products/${p.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ available: !p.available }),
    });
    fetchData();
  }

  /* Categories CRUD */
  function openAddCategory() {
    setCategoryForm(EMPTY_CATEGORY);
    setEditingCategoryId(null);
    setCategoryModal("add");
  }
  function openEditCategory(c: Category) {
    setCategoryForm({ name: c.name, emoji: c.emoji, order: c.order.toString(), menu: c.menu });
    setEditingCategoryId(c.id);
    setCategoryModal("edit");
  }
  async function saveCategory() {
    if (!categoryForm.name) return;
    setCategorySaving(true);
    const body = { name: categoryForm.name, emoji: categoryForm.emoji || "🍽️", order: parseInt(categoryForm.order) || 0, menu: categoryForm.menu };
    const res = categoryModal === "add"
      ? await fetch("/api/categories", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })
      : await fetch(`/api/categories/${editingCategoryId}`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    if (res.ok) { setCategoryModal(null); fetchData(); }
    setCategorySaving(false);
  }
  async function deleteCategory(id: number) {
    if (!confirm("¿Eliminar esta categoría y todos sus productos?")) return;
    await fetch(`/api/categories/${id}`, { method: "DELETE" });
    fetchData();
  }

  const productsByCategory = categories
    .filter((cat) => cat.menu === adminMenuType)
    .map((cat) => ({
      cat,
      items: products.filter((p) => p.categoryId === cat.id).sort((a, b) => a.order - b.order),
    }));

  /* Shared field styles */
  const inputCls = "w-full px-4 py-2.5 rounded-xl border border-brand-stone bg-white text-brand-espresso placeholder-brand-muted/40 focus:outline-none focus:ring-2 focus:ring-brand-caramel/25 focus:border-brand-caramel text-sm font-sans";
  const labelCls = "block text-[11px] font-semibold text-brand-brown tracking-widest uppercase mb-1.5 font-sans";

  return (
    <div className="admin-surface min-h-screen">

      {/* ── TOP BAR ── */}
      <header className="sticky top-0 z-20 bg-gradient-to-b from-white to-brand-sand/40 border-b border-brand-stone shadow-[0_1px_6px_rgba(28,13,4,0.06)]">
        <div className="max-w-5xl mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <span className="flex-none w-9 h-9 rounded-xl bg-gradient-to-br from-brand-espresso to-brand-roast shadow-[0_2px_6px_-1px_rgba(28,13,4,0.35)] flex items-center justify-center">
              <span className="font-serif text-lg font-semibold text-brand-honey leading-none">P.</span>
            </span>
            <div>
              <span className="block font-serif text-lg leading-tight font-semibold text-brand-espresso">Plenty.</span>
              <span className="hidden sm:block text-[10px] leading-tight text-brand-muted font-sans tracking-[0.18em] uppercase">
                Panel de administración
              </span>
            </div>
          </div>
          <div className="flex items-center gap-2.5">
            <a
              href="/"
              target="_blank"
              className="hidden sm:flex items-center gap-1.5 text-xs text-brand-muted hover:text-brand-espresso font-sans px-3 py-1.5 rounded-lg hover:bg-white/70 transition-colors"
            >
              Ver carta
              <IconExternalLink />
            </a>
            <button
              onClick={logout}
              className="text-xs font-sans font-medium bg-white hover:bg-brand-stone/40 text-brand-brown border border-brand-stone/80 shadow-card px-3.5 py-2 rounded-lg transition-all"
            >
              Cerrar sesión
            </button>
          </div>
        </div>
      </header>

      {/* ── TAB BAR ── */}
      <div className="bg-white/70 backdrop-blur-sm border-b border-brand-stone/70">
        <div className="max-w-5xl mx-auto px-3 py-2.5 flex gap-1.5 overflow-x-auto no-scrollbar">
          {visibleTabs.map(({ id, label, Icon }) => {
            const isOrders = id === "orders";
            const pending = tableCalls.length;
            const urgentOrders = isOrders && pending > 0;
            return (
              <button
                key={id}
                onClick={() => setTab(id)}
                className={`relative flex-none flex items-center gap-2 px-4 py-2.5 rounded-full text-sm font-sans font-medium transition-all ${
                  tab === id
                    ? urgentOrders
                      ? "bg-red-500 text-white shadow-[0_2px_8px_-2px_rgba(239,68,68,0.5)]"
                      : "bg-brand-espresso text-brand-cream shadow-[0_2px_8px_-2px_rgba(28,13,4,0.35)]"
                    : urgentOrders
                      ? "text-red-600 bg-red-50 hover:bg-red-100"
                      : "text-brand-muted hover:text-brand-espresso hover:bg-brand-parchment"
                }`}
              >
                <Icon />
                <span className="hidden xs:inline sm:inline">{label}</span>
                {urgentOrders && (
                  <span className={`min-w-[18px] h-[18px] px-1 flex items-center justify-center rounded-full text-[10px] font-bold animate-pulse ${
                    tab === id ? "bg-white/25 text-white" : "bg-red-500 text-white"
                  }`}>
                    {pending}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      <div className={`${tab === "kitchen" ? "max-w-6xl" : "max-w-3xl"} mx-auto px-4 py-7`}>

        {/* ── ORDERS TAB ── */}
        {tab === "orders" && (
          <div>
            <div className="flex items-center justify-between mb-6">
              <h2 className="font-serif text-xl font-semibold text-brand-espresso">Pedidos</h2>
              <span className="inline-flex items-center gap-1.5 font-sans text-[10px] text-emerald-600 bg-emerald-50 border border-emerald-200 rounded-full px-2 py-0.5">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse inline-block" />
                En vivo
              </span>
            </div>
            <OrdersTab calls={tableCalls} log={resolvedLog} isAdmin={myRole === "admin"} clockOffsetMs={clockOffsetMs} />
          </div>
        )}

        {/* ── KITCHEN TAB ── */}
        {tab === "kitchen" && (
          <div>
            <div className="flex items-center justify-between mb-6">
              <h2 className="font-serif text-xl font-semibold text-brand-espresso">Cocina</h2>
              <span className="inline-flex items-center gap-1.5 font-sans text-[10px] text-emerald-600 bg-emerald-50 border border-emerald-200 rounded-full px-2 py-0.5">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse inline-block" />
                En vivo
              </span>
            </div>
            <KitchenTab />
          </div>
        )}

        {/* ── PRODUCTS TAB ── */}
        {tab === "products" && (
          <div>
            {/* Carta / Bebidas switcher */}
            <div className="grid grid-cols-2 gap-2 mb-6">
              {([["food", "🍽️", "Carta"] as const, ["drinks", "☕", "Bebidas"] as const]).map(([type, icon, label]) => (
                <button
                  key={type}
                  onClick={() => setAdminMenuType(type)}
                  className={`flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-sans font-semibold transition-all border ${
                    adminMenuType === type
                      ? "bg-brand-espresso text-brand-cream border-brand-espresso"
                      : "border-brand-stone text-brand-muted hover:text-brand-espresso hover:border-brand-caramel/50"
                  }`}
                >
                  <span>{icon}</span>
                  <span>{label}</span>
                </button>
              ))}
            </div>

            <div className="flex items-center justify-between mb-6">
              <h2 className="font-serif text-xl font-semibold text-brand-espresso">
                {adminMenuType === "food" ? "Carta" : "Bebidas"}
              </h2>
              <button
                onClick={openAddProduct}
                className="flex items-center gap-1.5 bg-brand-caramel hover:bg-brand-brown shadow-[0_2px_8px_-2px_rgba(184,114,42,0.45)] hover:shadow-[0_4px_14px_-2px_rgba(184,114,42,0.5)] text-white px-4 py-2 rounded-xl text-sm font-sans font-medium"
              >
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                </svg>
                Añadir producto
              </button>
            </div>

            {loading ? (
              <div className="space-y-3">
                {[...Array(4)].map((_, i) => (
                  <div key={i} className="h-16 bg-brand-stone/40 rounded-xl animate-pulse" />
                ))}
              </div>
            ) : (
              <div className="space-y-8">
                {productsByCategory.map(({ cat, items }) => (
                  <div key={cat.id}>
                    {/* Category label */}
                    <div className="flex items-center gap-2 mb-3">
                      <span className="text-base leading-none">{cat.emoji}</span>
                      <span className="font-sans text-[11px] font-bold text-brand-muted tracking-widest uppercase">
                        {cat.name}
                      </span>
                      <span className="font-sans text-xs text-brand-stone font-normal">
                        ({items.length})
                      </span>
                    </div>

                    {items.length === 0 ? (
                      <p className="font-sans text-sm text-brand-muted/40 italic pl-2">
                        Sin productos en esta categoría
                      </p>
                    ) : (
                      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={(e) => handleProductDragEnd(e, cat.id)}>
                        <SortableContext items={items.map(p => p.id)} strategy={verticalListSortingStrategy}>
                          <div className="space-y-2">
                            {items.map((p) => (
                              <SortableProductRow
                                key={p.id}
                                product={p}
                                views={stats[p.id] ?? 0}
                                onToggle={toggleAvailability}
                                onEdit={openEditProduct}
                                onDelete={deleteProduct}
                              />
                            ))}
                          </div>
                        </SortableContext>
                      </DndContext>
                    )}
                  </div>
                ))}

                {products.length === 0 && (
                  <div className="text-center py-24">
                    <p className="font-serif text-2xl text-brand-espresso/20 font-light mb-3">
                      Plenty.
                    </p>
                    <p className="font-sans text-sm text-brand-muted mb-4">
                      Todavía no hay productos en la carta
                    </p>
                    <button
                      onClick={openAddProduct}
                      className="font-sans text-sm text-brand-caramel hover:text-brand-brown hover:underline"
                    >
                      Añadir el primero
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* ── CATEGORIES TAB ── */}
        {tab === "categories" && (
          <div>
            <div className="flex items-center justify-between mb-6">
              <h2 className="font-serif text-xl font-semibold text-brand-espresso">Categorías</h2>
              <button
                onClick={openAddCategory}
                className="flex items-center gap-1.5 bg-brand-caramel hover:bg-brand-brown shadow-[0_2px_8px_-2px_rgba(184,114,42,0.45)] hover:shadow-[0_4px_14px_-2px_rgba(184,114,42,0.5)] text-white px-4 py-2 rounded-xl text-sm font-sans font-medium"
              >
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                </svg>
                Añadir categoría
              </button>
            </div>

            {categories.length === 0 ? (
              <p className="text-center font-sans text-sm text-brand-muted py-16">
                Ninguna categoría creada todavía
              </p>
            ) : (
              <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleCategoryDragEnd}>
                <SortableContext
                  items={[...categories].sort((a, b) => a.order - b.order).map(c => c.id)}
                  strategy={verticalListSortingStrategy}
                >
                  <div className="space-y-2">
                    {[...categories].sort((a, b) => a.order - b.order).map((cat) => (
                      <SortableCategoryRow
                        key={cat.id}
                        category={cat}
                        count={products.filter(p => p.categoryId === cat.id).length}
                        onEdit={openEditCategory}
                        onDelete={deleteCategory}
                      />
                    ))}
                  </div>
                </SortableContext>
              </DndContext>
            )}
          </div>
        )}

        {/* ── ANALYTICS TAB ── */}
        {tab === "analytics" && (
          <AnalyticsTab stats={stats} products={products} categories={categories} onReset={() => setStats({})} />
        )}

        {/* ── QR TAB ── */}
        {tab === "qr" && (
          <div className="max-w-sm mx-auto">
            <div className="text-center mb-6">
              <h2 className="font-serif text-xl font-semibold text-brand-espresso mb-1">
                Código QR
              </h2>
              <p className="font-sans text-sm text-brand-muted">
                Los clientes escanean este código para ver la carta
              </p>
            </div>

            {/* QR Card */}
            <div className="bg-brand-espresso rounded-2xl p-7 flex flex-col items-center shadow-elevated">
              <div ref={qrContainerRef} className="bg-white rounded-xl p-4">
                <QRCodeSVG
                  value={qrUrl}
                  size={196}
                  fgColor="#1C0D04"
                  bgColor="#FFFFFF"
                  level="M"
                  includeMargin={false}
                />
              </div>
              <p className="mt-5 font-serif font-light text-2xl text-brand-cream tracking-tight">
                Plenty.
              </p>
              <p className="font-sans text-brand-honey/40 text-[10px] mt-1 tracking-[0.32em] uppercase">
                Escanea para ver la carta
              </p>
            </div>

            {/* URL — solo lectura a propósito: es el mismo QR ya impreso en las mesas */}
            <div className="mt-6">
              <label className={labelCls}>URL de la carta</label>
              <div className="flex items-center gap-2 w-full px-4 py-2.5 rounded-xl border border-brand-stone bg-brand-parchment/60 text-brand-muted text-sm font-sans">
                <svg className="w-3.5 h-3.5 flex-none text-brand-muted/70" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <rect x="5" y="11" width="14" height="10" rx="2" strokeWidth={1.75} />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M8 11V7a4 4 0 018 0v4" />
                </svg>
                <span className="truncate">{qrUrl}</span>
              </div>
              <p className="font-sans text-xs text-brand-muted mt-2">
                Bloqueado a propósito: este es el mismo código que ya tienes impreso en las mesas. No se puede editar para evitar cambiarlo por error.
              </p>
            </div>

            {/* Actions */}
            <div className="mt-5 flex gap-3">
              <a
                href="/"
                target="_blank"
                className="flex-1 flex items-center justify-center gap-1.5 bg-white border border-brand-stone text-brand-espresso py-2.5 rounded-xl text-sm font-sans font-medium hover:bg-brand-parchment text-center"
              >
                Ver carta
                <IconExternalLink />
              </a>
              <button
                onClick={() => {
                  const svg = qrContainerRef.current?.querySelector("svg");
                  if (!svg) return;
                  const data = new XMLSerializer().serializeToString(svg);
                  const blob = new Blob([data], { type: "image/svg+xml" });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement("a");
                  a.href = url;
                  a.download = "plenty-qr.svg";
                  a.click();
                  URL.revokeObjectURL(url);
                }}
                className="flex-1 bg-brand-caramel hover:bg-brand-brown shadow-[0_2px_8px_-2px_rgba(184,114,42,0.45)] hover:shadow-[0_4px_14px_-2px_rgba(184,114,42,0.5)] text-white py-2.5 rounded-xl text-sm font-sans font-medium"
              >
                Descargar QR
              </button>
            </div>
          </div>
        )}

        {/* ── FEEDBACK TAB ── */}
        {tab === "feedback" && <FeedbackTab />}

        {/* ── USERS TAB ── */}
        {tab === "users" && <UsersTab />}
      </div>

      {/* ── PRODUCT MODAL ── */}
      {productModal && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-brand-espresso/50 backdrop-blur-sm px-0 sm:px-4">
          <div className="bg-white rounded-t-2xl sm:rounded-2xl w-full sm:max-w-lg max-h-[92vh] overflow-hidden flex flex-col shadow-elevated"><div className="overflow-y-auto flex-1">
            <div className="px-6 py-5 border-b border-brand-stone flex items-center justify-between">
              <h3 className="font-serif text-lg font-semibold text-brand-espresso">
                {productModal === "add" ? "Nuevo producto" : "Editar producto"}
              </h3>
              <button
                onClick={() => setProductModal(null)}
                className="p-1.5 rounded-lg text-brand-muted hover:text-brand-espresso hover:bg-brand-parchment"
                aria-label="Cerrar"
              >
                <IconCross />
              </button>
            </div>

            <div className="px-6 py-5 space-y-4">
              <div>
                <label className={labelCls}>Nombre <span className="text-brand-caramel">*</span></label>
                <input type="text" value={productForm.name}
                  onChange={(e) => setProductForm({ ...productForm, name: e.target.value })}
                  className={inputCls} placeholder="Tostada con aguacate" />
              </div>
              <div>
                <label className={labelCls}>Descripción</label>
                <textarea value={productForm.description}
                  onChange={(e) => setProductForm({ ...productForm, description: e.target.value })}
                  rows={2} className={`${inputCls} resize-none`} placeholder="Descripción del producto..." />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className={labelCls}>Precio (€) <span className="text-brand-caramel">*</span></label>
                  <input type="number" value={productForm.price}
                    onChange={(e) => setProductForm({ ...productForm, price: e.target.value })}
                    step="0.5" min="0" className={inputCls} placeholder="9.50" />
                </div>
                <div>
                  <label className={labelCls}>Categoría <span className="text-brand-caramel">*</span></label>
                  <select value={productForm.categoryId}
                    onChange={(e) => setProductForm({ ...productForm, categoryId: e.target.value })}
                    className={inputCls}>
                    <option value="">Selecciona</option>
                    {categories.filter((c) => c.menu === adminMenuType).map((c) => (
                      <option key={c.id} value={c.id}>{c.emoji} {c.name}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className={labelCls}>Imagen (opcional)</label>
                <div className="flex gap-2">
                  <input type="url" value={productForm.imageUrl}
                    onChange={(e) => setProductForm({ ...productForm, imageUrl: e.target.value })}
                    className={`${inputCls} flex-1`} placeholder="https://... o sube una foto" />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={uploading}
                    className="flex-none flex items-center gap-1.5 px-3 py-2 rounded-xl border border-brand-stone text-brand-muted text-sm font-sans hover:border-brand-caramel/50 hover:text-brand-espresso transition-all disabled:opacity-50"
                  >
                    {uploading ? (
                      <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z"/>
                      </svg>
                    ) : (
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                      </svg>
                    )}
                    <span>{uploading ? "Subiendo..." : "Subir"}</span>
                  </button>
                </div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => { const f = e.target.files?.[0]; if (f) setCropFile(f); e.target.value = ""; }}
                />
                {productForm.imageUrl && (
                  <div className="relative mt-2">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={productForm.imageUrl} alt="preview" className="h-24 w-full object-cover rounded-xl border border-brand-stone" />
                    <button
                      type="button"
                      onClick={() => setProductForm((f) => ({ ...f, imageUrl: "" }))}
                      className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-black/50 text-white flex items-center justify-center hover:bg-red-500 transition-colors"
                      title="Eliminar imagen"
                    >
                      <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M6 18L18 6M6 6l12 12" />
                      </svg>
                    </button>
                  </div>
                )}
              </div>

              {/* Traducciones */}
              <div className="border border-brand-stone rounded-xl overflow-hidden">
                <div className="flex items-center justify-between px-4 py-3 bg-brand-parchment">
                  <span className="font-sans text-[11px] font-bold text-brand-muted tracking-widest uppercase">
                    Traducciones
                  </span>
                  <button
                    type="button"
                    onClick={autoTranslate}
                    disabled={translating || !productForm.name}
                    className="flex items-center gap-1.5 text-xs font-sans font-medium bg-brand-caramel hover:bg-brand-brown shadow-[0_2px_8px_-2px_rgba(184,114,42,0.45)] hover:shadow-[0_4px_14px_-2px_rgba(184,114,42,0.5)] disabled:opacity-40 text-white px-3 py-1.5 rounded-lg transition-colors"
                  >
                    {translating ? (
                      <>
                        <svg className="w-3 h-3 animate-spin" fill="none" viewBox="0 0 24 24">
                          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
                          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z"/>
                        </svg>
                        Traduciendo...
                      </>
                    ) : (
                      <>✨ Auto-traducir</>
                    )}
                  </button>
                </div>
                <div className="px-4 pb-4 pt-3 space-y-3">
                  <div>
                    <label className={labelCls}>🇬🇧 Nombre EN</label>
                    <input type="text" value={productForm.name_en}
                      onChange={(e) => setProductForm({ ...productForm, name_en: e.target.value })}
                      className={inputCls} placeholder="Avocado toast" />
                  </div>
                  <div>
                    <label className={labelCls}>🇫🇷 Nombre FR</label>
                    <input type="text" value={productForm.name_fr}
                      onChange={(e) => setProductForm({ ...productForm, name_fr: e.target.value })}
                      className={inputCls} placeholder="Toast à l'avocat" />
                  </div>
                  <div>
                    <label className={labelCls}>🏴 Nombre CA</label>
                    <input type="text" value={productForm.name_ca}
                      onChange={(e) => setProductForm({ ...productForm, name_ca: e.target.value })}
                      className={inputCls} placeholder="Toast d'alvocat" />
                  </div>
                  <div>
                    <label className={labelCls}>🇬🇧 Descripción EN</label>
                    <textarea value={productForm.description_en}
                      onChange={(e) => setProductForm({ ...productForm, description_en: e.target.value })}
                      rows={2} className={`${inputCls} resize-none`} placeholder="English description..." />
                  </div>
                  <div>
                    <label className={labelCls}>🇫🇷 Descripción FR</label>
                    <textarea value={productForm.description_fr}
                      onChange={(e) => setProductForm({ ...productForm, description_fr: e.target.value })}
                      rows={2} className={`${inputCls} resize-none`} placeholder="Description en français..." />
                  </div>
                  <div>
                    <label className={labelCls}>🏴 Descripción CA</label>
                    <textarea value={productForm.description_ca}
                      onChange={(e) => setProductForm({ ...productForm, description_ca: e.target.value })}
                      rows={2} className={`${inputCls} resize-none`} placeholder="Descripció en català..." />
                  </div>
                </div>
              </div>

              {/* Badge */}
              <div>
                <label className={labelCls}>Badge destacado</label>
                <div className="flex flex-wrap gap-2">
                  {["", "Especial del día", "Nuevo", "Temporada", "Recomendado"].map((b) => (
                    <button
                      key={b}
                      type="button"
                      onClick={() => setProductForm((f) => ({ ...f, badge: b }))}
                      className={`text-xs font-sans px-3 py-1.5 rounded-full border transition-all ${
                        productForm.badge === b
                          ? "bg-brand-caramel/15 border-brand-caramel text-brand-brown font-semibold"
                          : "bg-white border-brand-stone text-brand-muted hover:border-brand-caramel/50"
                      }`}
                    >
                      {b === "" ? "Sin badge" : b}
                    </button>
                  ))}
                </div>
              </div>

              {/* Alérgenos */}
              <div>
                <label className={labelCls}>Alérgenos</label>
                <div className="flex flex-wrap gap-1.5">
                  {ALLERGENS.map((a) => {
                    const active = productForm.allergens.includes(a.id);
                    return (
                      <button
                        key={a.id}
                        type="button"
                        onClick={() =>
                          setProductForm((f) => ({
                            ...f,
                            allergens: active
                              ? f.allergens.filter((x) => x !== a.id)
                              : [...f.allergens, a.id],
                          }))
                        }
                        className={`flex items-center gap-1 text-xs font-sans px-2.5 py-1 rounded-full border transition-all ${
                          active
                            ? "bg-brand-caramel/15 border-brand-caramel text-brand-brown"
                            : "bg-white border-brand-stone text-brand-muted hover:border-brand-caramel/50"
                        }`}
                      >
                        <AllergenIcon id={a.id} className="w-3.5 h-3.5 flex-none" />
                        <span>{a.label.es}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Toggle */}
              <label className="flex items-center gap-3 cursor-pointer select-none">
                <div className="relative">
                  <input type="checkbox" checked={productForm.available}
                    onChange={(e) => setProductForm({ ...productForm, available: e.target.checked })}
                    className="sr-only peer" />
                  <div className="w-10 h-6 bg-brand-stone rounded-full peer peer-checked:bg-brand-caramel after:content-[''] after:absolute after:top-0.5 after:left-0.5 after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-transform peer-checked:after:translate-x-4" />
                </div>
                <span className="font-sans text-sm font-medium text-brand-espresso">Disponible en carta</span>
              </label>

              {productError && (
                <div className="bg-red-50 border border-red-200 text-red-700 font-sans text-sm px-4 py-3 rounded-xl">
                  {productError}
                </div>
              )}
            </div>

          </div>
          <div className="px-6 pb-6 pt-4 flex gap-3 border-t border-brand-stone">
              <button onClick={() => setProductModal(null)}
                className="flex-1 border border-brand-stone text-brand-muted font-sans py-2.5 rounded-xl text-sm font-medium hover:bg-brand-parchment">
                Cancelar
              </button>
              <button onClick={saveProduct} disabled={productSaving}
                className="flex-1 bg-brand-caramel hover:bg-brand-brown shadow-[0_2px_8px_-2px_rgba(184,114,42,0.45)] hover:shadow-[0_4px_14px_-2px_rgba(184,114,42,0.5)] text-white font-sans py-2.5 rounded-xl text-sm font-medium disabled:opacity-50">
                {productSaving ? "Guardando..." : "Guardar"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── IMAGE CROP MODAL ── */}
      {cropFile && (
        <ImageCropModal
          file={cropFile}
          onConfirm={handleCropConfirm}
          onCancel={() => setCropFile(null)}
        />
      )}

      {/* ── CATEGORY MODAL ── */}
      {categoryModal && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-brand-espresso/50 backdrop-blur-sm px-0 sm:px-4">
          <div className="bg-white rounded-t-2xl sm:rounded-2xl w-full sm:max-w-md shadow-elevated">
            <div className="px-6 py-5 border-b border-brand-stone flex items-center justify-between">
              <h3 className="font-serif text-lg font-semibold text-brand-espresso">
                {categoryModal === "add" ? "Nueva categoría" : "Editar categoría"}
              </h3>
              <button
                onClick={() => setCategoryModal(null)}
                className="p-1.5 rounded-lg text-brand-muted hover:text-brand-espresso hover:bg-brand-parchment"
                aria-label="Cerrar"
              >
                <IconCross />
              </button>
            </div>
            <div className="px-6 py-5 space-y-4">
              <div className="grid grid-cols-2 gap-2">
                {([["food", "🍽️ Carta"], ["drinks", "☕ Bebidas"]] as const).map(([val, lbl]) => (
                  <button key={val} type="button"
                    onClick={() => setCategoryForm({ ...categoryForm, menu: val })}
                    className={`py-2 rounded-xl text-sm font-sans font-medium transition-all border ${
                      categoryForm.menu === val
                        ? "bg-brand-espresso text-brand-cream border-brand-espresso"
                        : "border-brand-stone text-brand-muted hover:text-brand-espresso"
                    }`}>
                    {lbl}
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-4 gap-4">
                <div>
                  <label className={labelCls}>Emoji</label>
                  <input type="text" value={categoryForm.emoji}
                    onChange={(e) => setCategoryForm({ ...categoryForm, emoji: e.target.value.slice(0, 2) })}
                    className={`${inputCls} text-center text-xl`} placeholder="🍽️" maxLength={2} />
                </div>
                <div className="col-span-3">
                  <label className={labelCls}>Nombre <span className="text-brand-caramel">*</span></label>
                  <input type="text" value={categoryForm.name}
                    onChange={(e) => setCategoryForm({ ...categoryForm, name: e.target.value })}
                    className={inputCls} placeholder="Desayunos" />
                </div>
              </div>
            </div>
            <div className="px-6 pb-6 flex gap-3">
              <button onClick={() => setCategoryModal(null)}
                className="flex-1 border border-brand-stone text-brand-muted font-sans py-2.5 rounded-xl text-sm font-medium hover:bg-brand-parchment">
                Cancelar
              </button>
              <button onClick={saveCategory} disabled={categorySaving}
                className="flex-1 bg-brand-caramel hover:bg-brand-brown shadow-[0_2px_8px_-2px_rgba(184,114,42,0.45)] hover:shadow-[0_4px_14px_-2px_rgba(184,114,42,0.5)] text-white font-sans py-2.5 rounded-xl text-sm font-medium disabled:opacity-50">
                {categorySaving ? "Guardando..." : "Guardar"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
