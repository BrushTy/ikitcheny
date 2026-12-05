"use client";

import { useCallback, useEffect, useRef } from "react";

/** Dialog dismissal helpers: Escape closes, and focus returns to the button
 * that opened the dialog. Usage in an overlay component:
 *   const setOverlayRef = useEscapeClose(open, onClose);
 *   <div ref={setOverlayRef} ...>
 * The hook records document.activeElement when `open` flips true, listens
 * for Escape while open, and restores focus on close. */
export function useEscapeClose(
  open: boolean,
  onClose: () => void,
  /** When set, focus returns to #<focusReturnId> instead of the last
   * activeElement (used when the opener is far away, e.g. a header button). */
  focusReturnId?: string,
) {
  const overlayRef = useRef<HTMLDivElement | null>(null);
  const returnFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (open) {
      returnFocusRef.current = document.activeElement as HTMLElement | null;
      return;
    }
    // Closed (or just closed): give focus back to the opener.
    const byId = focusReturnId ? document.getElementById(focusReturnId) : null;
    (byId ?? returnFocusRef.current)?.focus?.();
    returnFocusRef.current = null;
  }, [open, focusReturnId]);

  useEffect(() => {
    if (!open) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.stopPropagation();
        onClose();
      }
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  // A ref callback, not the ref object, so callers never touch .current in render.
  const setOverlayRef = useCallback((node: HTMLDivElement | null) => {
    overlayRef.current = node;
  }, []);

  return setOverlayRef;
}
