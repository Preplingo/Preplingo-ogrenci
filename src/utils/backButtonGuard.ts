/**
 * Lightweight overlay/popup registry for App.tsx's centralized back-button guard.
 * Child views register close callbacks for open detail cards, live search pop-ups,
 * or result modals, and notify App.tsx whenever an overlay opens so the single
 * centralized guard in App.tsx can arm history state if needed.
 */

export type BackOverlayHandler = () => boolean;
type OverlayOpenedListener = () => void;

interface RegisteredOverlay {
  id: string;
  priority: number;
  handler: BackOverlayHandler;
}

const overlayHandlers = new Map<string, RegisteredOverlay>();
const overlayOpenedListeners = new Set<OverlayOpenedListener>();

export function registerBackOverlayHandler(
  id: string,
  priority: number,
  handler: BackOverlayHandler
): () => void {
  overlayHandlers.set(id, { id, priority, handler });
  return () => {
    const current = overlayHandlers.get(id);
    if (current && current.handler === handler) {
      overlayHandlers.delete(id);
    }
  };
}

export function subscribeOverlayOpened(listener: OverlayOpenedListener): () => void {
  overlayOpenedListeners.add(listener);
  return () => {
    overlayOpenedListeners.delete(listener);
  };
}

export function notifyOverlayOpened(): void {
  overlayOpenedListeners.forEach((listener) => {
    try {
      listener();
    } catch {
      // ignore
    }
  });
}

export function closeTopOverlay(): boolean {
  if (overlayHandlers.size === 0) return false;
  const sorted = Array.from(overlayHandlers.values()).sort((a, b) => b.priority - a.priority);
  for (const item of sorted) {
    try {
      if (item.handler()) {
        return true;
      }
    } catch {
      // ignore
    }
  }
  return false;
}

export function closeAllOverlays(): boolean {
  if (overlayHandlers.size === 0) return false;
  let closedAny = false;
  const sorted = Array.from(overlayHandlers.values()).sort((a, b) => b.priority - a.priority);
  for (const item of sorted) {
    try {
      if (item.handler()) {
        closedAny = true;
      }
    } catch {
      // ignore
    }
  }
  return closedAny;
}
