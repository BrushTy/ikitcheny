import type { SVGProps } from "react";

/** The showcase's inline SVG icon set (from docs/design-showcase/app.js):
 * 24×24 viewBox, rounded caps/joins, 1.7px stroke, currentColor. Usage:
 * <Icon name="FRIDGE" size={18} className="..." />. Emoji stay inside user
 * content only; navigation, headings, buttons and badges use these. */

const PATHS: Record<string, string> = {
  HOME: '<path d="m3 10 9-7 9 7"/><path d="M5 9v11h14V9M9 20v-6h6v6"/>',
  FRIDGE: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M5 11h14M8 7v2m0 5v2"/>',
  SNOW: '<path d="M12 2v20M4.93 6l14.14 12M4.93 18 19.07 6M8 4l4 2 4-2M8 20l4-2 4 2M3 9l4-1 1-4M21 15l-4 1-1 4M3 15l4 1 1 4M21 9l-4-1-1-4"/>',
  PANTRY: '<path d="M4 4h16v17H4zM4 9h16M9 4v5m6-5v5M8 13h8M8 17h5"/>',
  COOK: '<path d="M4 10h16v8a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3zM2 10h20M8 6c-1-1 1-2 0-4m4 4c-1-1 1-2 0-4m4 4c-1-1 1-2 0-4"/>',
  BELL: '<path d="M6 9a6 6 0 0 1 12 0c0 6 2.5 7.5 2.5 7.5h-17S6 15 6 9Z"/><path d="M10 20a2.2 2.2 0 0 0 4 0"/>',
  WALLET: '<path d="M4 7a2 2 0 0 1 2-2h12v4"/><path d="M4 7v11a2 2 0 0 0 2 2h14V9H6a2 2 0 0 1-2-2Z"/><path d="M16 14.5h.01"/>',
  BASKET: '<path d="m3 10 2 10h14l2-10H3zM8 10l4-7 4 7M8 14v3m4-3v3m4-3v3"/>',
  HEART: '<path d="M20.8 8.6c0 5.2-8.8 11-8.8 11s-8.8-5.8-8.8-11A4.6 4.6 0 0 1 12 6.1a4.6 4.6 0 0 1 8.8 2.5Z"/>',
  HEART_FILLED: '<path fill="currentColor" stroke="none" d="M20.8 8.6c0 5.2-8.8 11-8.8 11s-8.8-5.8-8.8-11A4.6 4.6 0 0 1 12 6.1a4.6 4.6 0 0 1 8.8 2.5Z"/>',
  CHECKLIST: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="m8 8 1.5 1.5L12 7m2 2h3m-9 5 1.5 1.5L12 13m2 2h3"/>',
  USER: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  USERS: '<path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2m6-10a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm7-7a4 4 0 0 1 0 8m3 9v-2a4 4 0 0 0-3-3.9"/>',
  SETTINGS: '<circle cx="12" cy="12" r="3"/><path d="m19.4 15 .1.1 1.4 1.1-1.4 2.4-1.7-.7a8 8 0 0 1-1.5.9l-.3 1.8h-2.8l-.3-1.8a8 8 0 0 1-1.5-.9l-1.7.7-1.4-2.4 1.4-1.1a7 7 0 0 1 0-1.8l-1.4-1.1 1.4-2.4 1.7.7a8 8 0 0 1 1.5-.9l.3-1.8h2.8l.3 1.8a8 8 0 0 1 1.5.9l1.7-.7 1.4 2.4-1.4 1.1a7 7 0 0 1 0 1.8Z"/>',
  PLUS: '<path d="M12 5v14M5 12h14"/>',
  MINUS: '<path d="M5 12h14"/>',
  CAMERA: '<path d="M4 7h3l1.5-2h7L17 7h3a1 1 0 0 1 1 1v11H3V8a1 1 0 0 1 1-1Z"/><circle cx="12" cy="13" r="3.5"/>',
  SCAN: '<path d="M4 8V5a1 1 0 0 1 1-1h3m8 0h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3M7 12h10"/>',
  SEARCH: '<circle cx="10.8" cy="10.8" r="6.8"/><path d="m16 16 5 5"/>',
  CLOCK: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  CALENDAR: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18m-13 4h3m-3 3h7"/>',
  SPROUT: '<path d="M12 21v-8m0 3c-5 0-8-3-8-8 5 0 8 3 8 8Zm0-4c0-5 3-8 8-8 0 5-3 8-8 8Z"/>',
  LEAF: '<path d="M20 4c-8 0-14 3-14 10a6 6 0 0 0 6 6c7 0 10-8 8-16ZM4 20c3-5 7-8 12-11"/>',
  CARROT: '<path d="M5 10c3-3 8-3 12 1s2 9-2 10-12-7-10-11ZM5 10 3 6m5 3-1-6m5 5 2-5"/>',
  APPLE: '<path d="M12 8c-2-3-7-2-8 2-1 5 3 11 6 11 1 0 1.5-.6 2-.6s1 .6 2 .6c3 0 7-6 6-11-1-4-6-5-8-2ZM12 8c0-3 1-5 4-6"/>',
  MILK: '<path d="M8 3h8l2 4v14H6V7l2-4Zm0 0 2 4m6-4-2 4M6 7h12M6 12h12"/>',
  BEEF: '<path d="M4 14c0-3 2.5-6.5 7-6.5 4 0 9 1.5 9 5.5 0 3.5-3 6-7.5 6-2.5 0-4-.5-5.5-1.5L4 19z"/><path d="M9 12.5c1.5 1 4 1 5.5-.5M9.5 15.5c1 .8 3 .8 4.2-.2"/>',
  CHICKEN: '<path d="M15.5 4.5a4.2 4.2 0 0 1 4 4.4c-.1 2.5-2 4.6-5.5 5.6l-3.2.9-3.4-3.4.9-3.2c1-3.5 3.1-5.4 5.6-5.5Z"/><circle cx="6.2" cy="17.8" r="2.3"/><circle cx="4.4" cy="14.2" r="1.6"/>',
  WHEAT: '<path d="M12 22V5m0 4C7 9 6 6 6 4c4 0 6 2 6 5Zm0 4c5 0 6-3 6-5-4 0-6 2-6 5Zm0 3c-5 0-6-3-6-5 4 0 6 2 6 5Zm0 3c5 0 6-3 6-5-4 0-6 2-6 5Z"/>',
  CHEESE: '<path d="M3 10 19 5l2 6v8H3zM3 10l6 2 4-2m-3 8h.01m5-5h.01"/>',
  FISH: '<path d="M3 12c4-6 11-7 16 0-5 7-12 6-16 0Zm16 0 3-4v8l-3-4ZM8 10h.01"/>',
  EGG: '<path d="M12 3c-4 0-7 6-7 11a7 7 0 0 0 14 0c0-5-3-11-7-11Z"/>',
  TRASH: '<path d="M3 6h18M8 6V4h8v2m3 0-1 14H6L5 6m4 4v6m6-6v6"/>',
  EDIT: '<path d="m15 5 4 4M4 20l4-.8L19 8a2.1 2.1 0 0 0-3-3L5 16l-1 4Z"/>',
  CHECK: '<path d="m5 12 4 4L19 6"/>',
  X: '<path d="m18 6-12 12M6 6l12 12"/>',
  CHEVRON: '<path d="m9 18 6-6-6-6"/>',
  SUN: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4M2 12h2m16 0h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  MOON: '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z"/>',
  LOGOUT: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4m7 14 5-5-5-5m5 5H9"/>',
  SPARKLES: '<path d="m12 3 1.5 5.5L19 10l-5.5 1.5L12 17l-1.5-5.5L5 10l5.5-1.5L12 3ZM19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8L19 16ZM5 2l.7 1.8L7.5 4.5l-1.8.7L5 7l-.7-1.8-1.8-.7 1.8-.7L5 2Z"/>',
  CHEF: '<path d="M6 12a4 4 0 0 1 0-8c1.3 0 2.4.6 3.1 1.6a4 4 0 0 1 7.8 1.2A3.5 3.5 0 0 1 18 13v5H6v-6Zm-1 6h14v3H5z"/>',
  PACKAGE: '<path d="m12 3 9 5v9l-9 5-9-5V8l9-5Z"/><path d="m3 8 9 5 9-5m-9 5v9"/>',
  ARROW: '<path d="M5 12h14m-6-6 6 6-6 6"/>',
  MAIL: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
  KEY: '<circle cx="8" cy="15" r="4.5"/><path d="m11 12 9-9m-3 3 2.5 2.5M14.5 8.5 17 11"/>',
  MESSAGE: '<path d="M4 5h16a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H9l-5 4V6a1 1 0 0 1 1-1Z"/><path d="M8 10h8M8 13h5"/>',
  HELP: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 0 1 4.9.7c0 1.6-2.4 2-2.4 3.3M12 16.5h.01"/>',
  LOCK: '<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3M12 15v2"/>',
  IMAGE: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="1.8"/><path d="m3 17 5-4 4 3 4-4 5 5"/>',
  REFRESH: '<path d="M20 11a8 8 0 0 0-14.9-3M4 13a8 8 0 0 0 14.9 3"/><path d="M5 3v5h5M19 21v-5h-5"/>',
};

export type IconName = keyof typeof PATHS;

export function Icon({
  name,
  size = 18,
  ...rest
}: { name: IconName; size?: number } & SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...rest}
      dangerouslySetInnerHTML={{ __html: PATHS[name] ?? PATHS.PACKAGE }}
    />
  );
}
