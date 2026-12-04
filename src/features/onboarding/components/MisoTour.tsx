"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Image from "next/image";
import { createAuthClient } from "@/database/auth-client";
import { Icon } from "@/components/icons";

/** First-time welcome tours with Miso.
 * - "house": inside a house, the 4 things that matter most (add/scan
 *   groceries, "Use these soon", recipe ideas, inviting housemates).
 * - "home": on the homepage, how to get started (create a house, join one
 *   with an invite, how the app works).
 * The server decides who sees each one (new accounts only, once); finishing
 * or skipping saves a flag on the account so it never shows again. */

const VARIANTS = {
  house: { doneKey: "ikitcheny:tour-done", metaKey: "tour_done" },
  home: { doneKey: "ikitcheny:home-tour-done", metaKey: "home_tour_done" },
} as const;

type Step = {
  /** data-tour value of the element to spotlight; null = centred welcome. */
  target: string | null;
  title: string;
  text: string;
  /** Different wording on phones (e.g. the invite step goes via "More"). */
  phoneText?: string;
};

export default function MisoTour({
  variant = "house",
  houseName = "",
  firstName,
  userId = "",
  force,
}: {
  variant?: keyof typeof VARIANTS;
  /** The signed-in account: the device's "done" note is kept per account,
   * so a new account on a browser that already did the tour still gets it. */
  userId?: string;
  houseName?: string;
  firstName: string;
  /** ?tour=1: show even if this device/account already finished it. */
  force: boolean;
}) {
  const { doneKey, metaKey } = VARIANTS[variant];
  const DONE_KEY = `${doneKey}:${userId || "guest"}`;
  const homeSteps: Step[] = [
    {
      target: null,
      title: firstName ? `Hi ${firstName}, I'm Miso!` : "Hi, I'm Miso!",
      text: "Welcome to iKitcheny, your shared kitchen with your housemates. Let me show you how to get started.",
    },
    {
      target: "create",
      title: "Start your own kitchen",
      text: "Give your house a name and tap Create. You'll be the owner, and you get a private link to share.",
    },
    {
      target: "join",
      title: "Got an invite?",
      text: "If a housemate already made a house, tap here and paste their link or code, or scan their QR code.",
    },
    {
      target: "how",
      title: "Then I'll help out",
      text: "Add your groceries, and I'll warn you before food expires and suggest what to cook with it.",
    },
  ];
  const houseSteps: Step[] = [
    {
      target: null,
      title: firstName ? `Hi ${firstName}, I'm Miso!` : "Hi, I'm Miso!",
      text: `Welcome to ${houseName}. Let me show you the 4 things that matter most. It only takes a moment.`,
    },
    {
      target: "actions",
      title: "Add your groceries",
      text: "Type them in, or snap a photo of your shopping and I'll list everything for you, with expiry dates.",
    },
    {
      target: "soon",
      title: "I'll watch the dates",
      text: "Food that's about to expire shows up here, so you can use it before it goes to waste.",
    },
    {
      target: "recipes",
      title: "Not sure what to cook?",
      text: "Tap here and I'll suggest recipes using what's already in your kitchen.",
    },
    {
      target: "invite",
      title: "Bring your housemates",
      text: "Open Members to share your house link or QR code, so everyone sees the same kitchen.",
      phoneText: "Tap More, then Members, to share your house link or QR code, so everyone sees the same kitchen.",
    },
  ];
  const steps = variant === "home" ? homeSteps : houseSteps;

  const [open, setOpen] = useState(false);
  const [index, setIndex] = useState(0);
  const [rect, setRect] = useState<DOMRect | null>(null);
  const [isPhone, setIsPhone] = useState(false);
  const nextRef = useRef<HTMLButtonElement>(null);
  const step = steps[index];
  const last = index === steps.length - 1;

  // Open once the page has painted, unless this device already finished it.
  useEffect(() => {
    let done = false;
    try {
      done = window.localStorage.getItem(DONE_KEY) === "1";
    } catch {
      /* storage blocked: rely on the account flag only */
    }
    if (done && !force) return;
    const timer = setTimeout(() => setOpen(true), 600);
    return () => clearTimeout(timer);
  }, [force, DONE_KEY]);

  // The visible element for this step (the invite target exists twice:
  // the sidebar Members link on desktop and the More tab on phones).
  const findTarget = useCallback((name: string | null): HTMLElement | null => {
    if (!name) return null;
    return (
      [...document.querySelectorAll<HTMLElement>(`[data-tour="${name}"]`)].find((el) => el.getClientRects().length > 0) ??
      null
    );
  }, []);

  // Bring the target into view, then keep the spotlight on it while the
  // page scrolls or resizes.
  useLayoutEffect(() => {
    if (!open) return;
    const measure = () => {
      setIsPhone(window.innerWidth < 640);
      const el = findTarget(step.target);
      setRect(el ? el.getBoundingClientRect() : null);
    };
    const el = findTarget(step.target);
    if (el) {
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      el.scrollIntoView({ block: "center", behavior: reduce ? "auto" : "smooth" });
    }
    measure();
    const late = setTimeout(measure, 400); // after the smooth scroll settles
    window.addEventListener("resize", measure);
    window.addEventListener("scroll", measure, true);
    return () => {
      clearTimeout(late);
      window.removeEventListener("resize", measure);
      window.removeEventListener("scroll", measure, true);
    };
  }, [open, index, step.target, findTarget]);

  useEffect(() => {
    if (open) nextRef.current?.focus();
  }, [open, index]);

  // Lock the page while the tour is open: people scrolled during the tour
  // and lost the highlight. The tour itself scrolls each target into view.
  useEffect(() => {
    if (!open) return;
    const html = document.documentElement;
    const body = document.body;
    const prev = [html.style.overflow, body.style.overflow];
    html.style.overflow = "hidden";
    body.style.overflow = "hidden";
    // Block scrolling but never zooming: ctrl/cmd + wheel (and trackpad
    // pinch, which arrives as ctrl + wheel) and two-finger pinch on phones
    // still work.
    const blockWheel = (event: WheelEvent) => {
      if (!event.ctrlKey && !event.metaKey) event.preventDefault();
    };
    const blockTouch = (event: TouchEvent) => {
      // Two fingers = pinch zoom; once zoomed in, one finger pans around.
      const zoomed = (window.visualViewport?.scale ?? 1) > 1.01;
      if (event.touches.length < 2 && !zoomed) event.preventDefault();
    };
    document.addEventListener("wheel", blockWheel, { passive: false });
    document.addEventListener("touchmove", blockTouch, { passive: false });
    return () => {
      [html.style.overflow, body.style.overflow] = prev;
      document.removeEventListener("wheel", blockWheel);
      document.removeEventListener("touchmove", blockTouch);
    };
  }, [open]);

  const finish = useCallback((completed = false) => {
    setOpen(false);
    try {
      window.localStorage.setItem(DONE_KEY, "1");
    } catch {
      /* ignore */
    }
    // Remember on the account too, so it doesn't come back on another device.
    const supabase = createAuthClient();
    supabase.auth.getUser().then(({ data }) => {
      if (data.user) supabase.auth.updateUser({ data: { [metaKey]: true } }).catch(() => {});
    });
    // Homepage tour finished (not skipped): take them straight to the
    // create form, ready to type a house name.
    if (completed && variant === "home") window.dispatchEvent(new CustomEvent("ikitcheny:goto-create"));
  }, [DONE_KEY, metaKey, variant]);

  useEffect(() => {
    if (!open) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") finish();
      if (event.key === "ArrowRight") setIndex((i) => Math.min(i + 1, steps.length - 1));
      if (event.key === "ArrowLeft") setIndex((i) => Math.max(i - 1, 0));
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, finish, steps.length]);

  if (!open) return null;

  // Card placement: centred for the welcome step; otherwise on the opposite
  // half of the screen from the spotlight so it never covers it.
  const pad = 10;
  const cardWidth = 340;
  const ARROW = 78; // room for Miso riding the arrow between card and target
  let cardStyle: React.CSSProperties;
  // Where the arrow sits: below the target pointing up (card underneath), or
  // above it pointing down (card on top).
  let arrowUp = true;
  if (!rect) {
    cardStyle = { left: "50%", top: "50%", transform: "translate(-50%, -50%)" };
  } else if (isPhone) {
    const cardOnTop = rect.top + rect.height / 2 > window.innerHeight / 2;
    arrowUp = !cardOnTop;
    cardStyle = cardOnTop
      ? { left: 12, right: 12, top: "calc(12px + env(safe-area-inset-top))" }
      : { left: 12, right: 12, bottom: "calc(12px + env(safe-area-inset-bottom))" };
  } else {
    const left = Math.min(Math.max(rect.left, 16), window.innerWidth - cardWidth - 16);
    const below = rect.bottom + pad + ARROW;
    arrowUp = below + 230 < window.innerHeight;
    cardStyle = arrowUp
      ? { left, top: below, width: cardWidth }
      : { left, top: Math.max(16, rect.top - pad - ARROW - 230), width: cardWidth };
  }
  const arrowLeft = rect
    ? Math.min(Math.max(rect.left + rect.width / 2 - 30, 8), window.innerWidth - 68)
    : 0;
  const arrowTop = rect ? (arrowUp ? rect.bottom + pad + 4 : rect.top - pad - 4 - 70) : 0;

  return createPortal(
    <div className="fixed inset-0 z-[80]" role="dialog" aria-modal="true" aria-labelledby="miso-tour-title">
      {/* Dimmed page with a spotlight hole around the target. Clicks on the
          page are blocked during the tour so nothing happens by accident. */}
      {rect ? (
        <>
          {/* Spotlight: darker page around a thick glowing caramel frame. */}
          <div
            aria-hidden="true"
            className="pointer-events-none fixed rounded-[22px] transition-all duration-300 motion-reduce:transition-none"
            style={{
              left: rect.left - pad,
              top: rect.top - pad,
              width: rect.width + pad * 2,
              height: rect.height + pad * 2,
              boxShadow:
                "0 0 0 9999px rgba(20, 12, 8, 0.7), 0 0 0 4px #F5A24B, 0 0 28px 8px rgba(245, 162, 75, 0.55)",
            }}
          />
          {/* A soft ring that keeps pulsing outwards to draw the eye. */}
          <div
            aria-hidden="true"
            className="miso-tour-pulse pointer-events-none fixed rounded-[22px] border-4 border-caramel"
            style={{ left: rect.left - pad, top: rect.top - pad, width: rect.width + pad * 2, height: rect.height + pad * 2 }}
          />
          {/* Miso riding a big bouncing arrow that points at the target. */}
          <div
            aria-hidden="true"
            className={`${arrowUp ? "miso-tour-bounce flex-col" : "miso-tour-bounce-down flex-col-reverse"} pointer-events-none fixed flex w-[60px] items-center`}
            style={{ left: arrowLeft, top: arrowTop, height: 70 }}
          >
            <svg viewBox="0 0 40 44" width="40" height="44" className={arrowUp ? "" : "rotate-180"}>
              <path
                d="M20 2 L37 21 H27 V42 H13 V21 H3 Z"
                fill="#E07B39"
                stroke="#FFF7EA"
                strokeWidth="3"
                strokeLinejoin="round"
              />
            </svg>
            <Image
              src="/showcase/miso-app-icon.jpg"
              alt=""
              width={30}
              height={30}
              className="-my-0.5 h-[30px] w-[30px] max-w-none rounded-full border-2 border-[#FFF7EA] object-cover shadow"
            />
          </div>
        </>
      ) : (
        <div aria-hidden="true" className="fixed inset-0 bg-[rgba(20,12,8,0.62)]" />
      )}
      <div className="fixed inset-0" aria-hidden="true" />

      <div
        className="fixed rounded-[20px] border border-[#f0d9be] bg-paper p-4 pr-10 shadow-[0_25px_80px_rgba(20,12,8,0.45)] dark:border-[#3d2e24] dark:bg-[#261b15]"
        style={{ ...cardStyle, maxWidth: rect && isPhone ? undefined : "calc(100vw - 24px)", width: cardStyle.width ?? (rect ? undefined : cardWidth) }}
      >
        {/* Always-visible way out: a close button in the corner on every step. */}
        <button
          type="button"
          onClick={() => finish()}
          aria-label="Skip tour"
          title="Skip tour"
          className="absolute right-2.5 top-2.5 grid h-8 w-8 place-items-center rounded-full text-zinc-400 transition hover:bg-zinc-100 hover:text-cocoa dark:hover:bg-[#3d2e24]"
        >
          <Icon name="X" size={16} />
        </button>
        <div className="flex items-start gap-3">
          <Image
            src="/showcase/miso-app-icon.jpg"
            alt="Miso the kitchen cat"
            width={48}
            height={48}
            className="h-12 w-12 max-w-none shrink-0 rounded-2xl border-2 border-[#fff4e4] object-cover shadow-sm dark:border-[#3d2e24]"
          />
          <div className="min-w-0">
            <p id="miso-tour-title" className="font-heading text-lg font-bold leading-tight text-cocoa">
              {step.title}
            </p>
            <p className="mt-1 text-sm leading-snug text-zinc-600 dark:text-zinc-500">
              {isPhone && step.phoneText ? step.phoneText : step.text}
            </p>
          </div>
        </div>

        <div className="mt-4 flex items-center justify-between gap-2">
          {/* Progress dots */}
          <div className="flex items-center gap-1.5" aria-label={`Step ${index + 1} of ${steps.length}`}>
            {steps.map((_, i) => (
              <span
                key={i}
                className={`h-1.5 rounded-full transition-all ${i === index ? "w-5 bg-terracotta" : "w-1.5 bg-zinc-300"}`}
              />
            ))}
          </div>
          <div className="flex items-center gap-1.5">
            {!last && (
              <button
                type="button"
                onClick={() => finish()}
                className="rounded-full px-3 py-2 text-xs font-bold text-zinc-500 hover:bg-zinc-100 dark:hover:bg-[#3d2e24]"
              >
                Skip tour
              </button>
            )}
            {index > 0 && (
              <button
                type="button"
                onClick={() => setIndex((i) => i - 1)}
                className="rounded-full border border-line-warm px-3 py-2 text-xs font-bold text-cocoa-soft hover:bg-zinc-50 dark:border-[#3d2e24] dark:hover:bg-[#3d2e24]"
              >
                Back
              </button>
            )}
            <button
              ref={nextRef}
              type="button"
              onClick={() => (last ? finish(true) : setIndex((i) => i + 1))}
              className="rounded-full bg-caramel px-4 py-2 text-xs font-extrabold text-paper transition hover:brightness-95 active:scale-95"
            >
              {index === 0 ? "Show me" : last ? (variant === "home" ? "Create my house" : "Let's go!") : "Next"}
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
