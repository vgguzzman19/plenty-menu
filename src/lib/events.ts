type Listener = (event: string, payload: unknown) => void;

// Shared across every route bundle in the process, so a change saved from the
// panel reaches every open menu and panel through /api/events.
const g = globalThis as typeof globalThis & { __plentyListeners?: Set<Listener> };
const listeners = (g.__plentyListeners ??= new Set<Listener>());

export function subscribe(fn: Listener): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function publish(event: string, payload: unknown) {
  listeners.forEach((fn) => fn(event, payload));
}
