import type { Rect, Target } from "./target";

/** Finns i ScummVM-appen, se TouchOverlay.kt. */
export interface Bridge {
  /** ScummVM.pushEvent med sex argument. */
  push(type: number, a: number, b: number, c: number, d: number, e: number, f: number): void;
  key(down: boolean, keyCode: number, meta: number): void;
  touchMode(mode: number): void;
  editing(on: boolean): void;
}

// Värdena kommer från ScummVMEvents.java och backends/platform/android/events.cpp.
const JE = { down: 3, scroll: 4, multi: 7, ball: 8, move: 13, wheelUp: 22, wheelDown: 23, menu: 0x1001 };
/** Ner och upp för vänster, mitten och höger. */
const BUTTONS = [[9, 10], [16, 17], [11, 12]];
const TOUCHPAD = 0, MOUSE = 1;
/** _touchpad_scale i ScummVM: 66 enheter flyttar pekaren 100 pixlar. */
const TOUCHPAD_SCALE = 0.66;
const ACTION_POINTER_DOWN = 5, ACTION_POINTER_UP = 6;

const ANDROID_KEYS: Record<string, number> = {
  // På Android har ScummVM bakåtknappen som "hoppa över" i stället för Esc.
  BrowserBack: 4,
  ArrowUp: 19, ArrowDown: 20, ArrowLeft: 21, ArrowRight: 22, Comma: 55, Period: 56, AltLeft: 57, ShiftLeft: 59,
  Tab: 61, Space: 62, Enter: 66, Backspace: 67, Backquote: 68, Minus: 69, Equal: 70, BracketLeft: 71, BracketRight: 72,
  Backslash: 73, Semicolon: 74, Quote: 75, Slash: 76, PageUp: 92, PageDown: 93, Escape: 111, Delete: 112,
  ControlLeft: 113, Home: 122, End: 123, Insert: 124, NumpadSubtract: 156, NumpadAdd: 157, NumpadEnter: 160,
};
/** KeyEvent.META_*_ON tillsammans med vänstervarianten. */
const META: Record<string, number> = { ShiftLeft: 0x41, AltLeft: 0x12, ControlLeft: 0x3000 };

export function androidKey(code: string): number {
  if (code in ANDROID_KEYS) return ANDROID_KEYS[code];
  if (/^Key[A-Z]$/.test(code)) return 29 + code.charCodeAt(3) - 65;
  if (/^Digit\d$/.test(code)) return 7 + Number(code[5]);
  if (/^Numpad\d$/.test(code)) return 144 + Number(code[6]);
  if (/^F([1-9]|1[0-2])$/.test(code)) return 130 + Number(code.slice(1));
  return 0;
}

export const openMenu = (bridge: Bridge) => bridge.push(JE.menu, 0, 0, 0, 0, 0, 0);

export function scummvmTarget(bridge: Bridge, isTrackpad: () => boolean, bounds: () => Rect, density: () => number): Target {
  let meta = 0;
  let total = { x: 0, y: 0 };
  let last: { x: number; y: number } | null = null;
  const push = (type: number, a = 0, b = 0, c = 0, d = 0, e = 0, f = 0) =>
    bridge.push(type, Math.round(a), Math.round(b), Math.round(c), Math.round(d), Math.round(e), Math.round(f));
  // ScummVM byter själv läge när dess menyer öppnas och stängs, så välj läge inför varje gest.
  const start = () => {
    last = null;
    bridge.touchMode(isTrackpad() ? TOUCHPAD : MOUSE);
    if (!isTrackpad()) return;
    // I styrplatteläget räknar ScummVM från pekarens plats vid JE_DOWN. Första JE_SCROLL anger bara nollpunkten.
    total = { x: 0, y: 0 };
    push(JE.down);
    push(JE.scroll);
  };
  return {
    bounds,
    relative: isTrackpad,
    start,
    move: (x, y) => {
      // Förflyttningen används av spel där man ser sig omkring med musen.
      const from = last ?? { x, y };
      last = { x, y };
      push(JE.move, x * density(), y * density(), (x - from.x) * density(), (y - from.y) * density());
    },
    moveBy: (dx, dy) => {
      const x = dx * density(), y = dy * density();
      total = { x: total.x + x, y: total.y + y };
      push(JE.scroll, 0, 0, total.x * TOUCHPAD_SCALE, total.y * TOUCHPAD_SCALE, x, y);
    },
    button: (button, down, x, y) => {
      if (!isTrackpad()) push(BUTTONS[button][down ? 0 : 1], x * density(), y * density());
      // De här händelserna sker där ScummVM:s pekare står.
      else if (button === 0) push(JE.ball, down ? 0 : 1);
      else push(JE.multi, button === 2 ? 2 : 3, down ? ACTION_POINTER_DOWN : ACTION_POINTER_UP);
    },
    wheel: (direction, x, y) => {
      const type = direction < 0 ? JE.wheelUp : JE.wheelDown;
      if (!isTrackpad()) { push(type, x * density(), y * density()); return; }
      start();
      push(type, 0, 0, 1);
    },
    key: (code, down) => {
      const bit = META[code] ?? 0;
      meta = down ? meta | bit : meta & ~bit;
      bridge.key(down, androidKey(code), meta);
    },
  };
}
