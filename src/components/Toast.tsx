"use client";

import { createContext, useCallback, useContext, useRef, useState } from "react";

/** Global toast (showcase interaction convention): a cocoa pill bottom-centre
 * for add / save / delete feedback. Mount <ToastProvider> once in the house
 * layout; call const toast = useToast(); toast("Added to your list!"). */
type ToastContextValue = (message: string) => void;

const ToastContext = createContext<ToastContextValue>(() => {});

export function useToast(): ToastContextValue {
  return useContext(ToastContext);
}

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [message, setMessage] = useState<string | null>(null);
  const [visible, setVisible] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const toast = useCallback((next: string) => {
    if (timer.current) clearTimeout(timer.current);
    if (hideTimer.current) clearTimeout(hideTimer.current);
    setMessage(next);
    setVisible(true);
    timer.current = setTimeout(() => setVisible(false), 2400);
    hideTimer.current = setTimeout(() => setMessage(null), 2700);
  }, []);

  return (
    <ToastContext.Provider value={toast}>
      {children}
      <div
        role="status"
        aria-live="polite"
        className={`fixed bottom-6 left-1/2 z-[60] -translate-x-1/2 rounded-full bg-zinc-700 px-4 py-2.5 text-sm font-bold text-paper shadow-[0_10px_25px_rgba(71,48,36,0.3)] transition-all duration-200 max-[780px]:bottom-[86px] ${
          visible && message ? "opacity-100 translate-y-0" : "pointer-events-none translate-y-3 opacity-0"
        }`}
      >
        {message}
      </div>
    </ToastContext.Provider>
  );
}
