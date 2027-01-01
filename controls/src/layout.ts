import { ALL_CODES, nameFor } from "./keys";
import type { Dir } from "./joystick";
import { MAX_STEPS, stepsLabel } from "./macro";

export interface ButtonItem { id: string; type: "button"; x: number; y: number; size: number; label: string; keys: string[]; latch: boolean }
export interface JoystickItem { id: string; type: "joystick"; x: number; y: number; size: number; keys: Record<Dir, string>; fourWay: boolean }
export interface MacroItem { id: string; type: "macro"; x: number; y: number; size: number; label: string; steps: string[][] }
export type Item = ButtonItem | JoystickItem | MacroItem;
export type Kind = Item["type"];
export interface Layout { items: Item[]; hidden: Kind[] }

export interface Settings { trackpad: boolean; offset: boolean; haptic: boolean; opacity: number }

export const JOYSTICK_PRESETS: Record<string, Record<Dir, string>> = {
  Pilar: { up: "ArrowUp", down: "ArrowDown", left: "ArrowLeft", right: "ArrowRight" },
  WASD: { up: "KeyW", down: "KeyS", left: "KeyA", right: "KeyD" },
  Numpad: { up: "Numpad8", down: "Numpad2", left: "Numpad4", right: "Numpad6" },
};

let counter = 0;
export const newId = () => `i${Date.now().toString(36)}${counter++}`;

export function makeButton(keys: string[], x: number, y: number, size = 58): ButtonItem {
  return { id: newId(), type: "button", x, y, size, label: "", keys, latch: false };
}
export function makeJoystick(x: number, y: number, size = 140): JoystickItem {
  return { id: newId(), type: "joystick", x, y, size, keys: { ...JOYSTICK_PRESETS.Pilar }, fourWay: false };
}
export function makeMacro(steps: string[][], x: number, y: number, size = 58): MacroItem {
  return { id: newId(), type: "macro", x, y, size, label: "", steps };
}
export const labelFor = (b: ButtonItem | MacroItem) =>
  b.label || (b.type === "macro" ? stepsLabel(b.steps) || "Makro" : b.keys.map(nameFor).join("+") || "–");

/** Öppnar menyn i ScummVM-spel på yag.im. I ScummVM-appen är det Ctrl+F5. */
const MENU_KEYS = ["ControlLeft", "KeyP"];
// Det andra makrot är tomt tills användaren spelar in något.
const defaultMacros = (menuKeys = MENU_KEYS): Item[] => [makeMacro([[...menuKeys]], 5, 14), makeMacro([], 14, 14)];

export const defaultLayout = (menuKeys = MENU_KEYS, extraKeys: string[] = []): Layout => ({ hidden: [], items: [
  makeJoystick(13, 73),
  makeButton(["Enter"], 93, 80, 64),
  makeButton(["Space"], 83, 86, 64),
  makeButton(["ControlLeft"], 93, 58),
  makeButton(["AltLeft"], 84, 63),
  makeButton(["Escape"], 95, 14, 48),
  ...extraKeys.map((key, i) => makeButton([key], 87 - 8 * i, 14, 48)),
  ...defaultMacros(menuKeys),
] });

const num = (v: unknown, lo: number, hi: number): number | null =>
  typeof v === "number" && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : null;

/** Kontrollerar sparad eller inklistrad JSON. Ger null om den inte är en giltig layout. */
export function parseLayout(json: string | null): Layout | null {
  if (!json) return null;
  let data: any;
  try { data = JSON.parse(json); } catch { return null; }
  // Första versionen sparade bara en lista. De layouterna får de två makroknapparna.
  const old = Array.isArray(data);
  const raw: unknown = old ? data : data?.items;
  if (!Array.isArray(raw)) return null;
  const items: Item[] = [];
  for (const r of raw.slice(0, 60)) {
    if (!r || typeof r !== "object") return null;
    const x = num(r.x, 0, 100), y = num(r.y, 0, 100), size = num(r.size, 36, 260);
    if (x === null || y === null || size === null) return null;
    if (r.type === "button" && Array.isArray(r.keys) && r.keys.every((k: unknown) => ALL_CODES.has(k as string))) {
      items.push({ id: newId(), type: "button", x, y, size, label: String(r.label ?? "").slice(0, 16), keys: r.keys, latch: !!r.latch });
    } else if (r.type === "joystick" && r.keys && ["up", "down", "left", "right"].every((d) => ALL_CODES.has(r.keys[d]))) {
      const { up, down, left, right } = r.keys;
      items.push({ id: newId(), type: "joystick", x, y, size, keys: { up, down, left, right }, fourWay: !!r.fourWay });
    } else if (r.type === "macro" && Array.isArray(r.steps) && r.steps.length <= MAX_STEPS && r.steps.every(
      (s: unknown) => Array.isArray(s) && s.length > 0 && s.length <= 5 && s.every((k) => ALL_CODES.has(k)))) {
      items.push({ id: newId(), type: "macro", x, y, size, label: String(r.label ?? "").slice(0, 16), steps: r.steps });
    } else return null;
  }
  if (old) items.push(...defaultMacros());
  const hidden = (["joystick", "button", "macro"] as Kind[]).filter((k) => !old && Array.isArray(data.hidden) && data.hidden.includes(k));
  return { items, hidden };
}

const PREFIX = "yag-touch:";
const read = (k: string) => { try { return localStorage.getItem(PREFIX + k); } catch { return null; } };
const write = (k: string, v: string) => { try { localStorage.setItem(PREFIX + k, v); } catch { /* lagring otillgänglig */ } };

export const serialize = (l: Layout) => JSON.stringify({ hidden: l.hidden, items: l.items.map(({ id: _id, ...rest }) => rest) });
export const loadLayout = (game: string, menuKeys = MENU_KEYS, extraKeys: string[] = []) =>
  parseLayout(read(`layout:${game}`)) ?? parseLayout(read("layout:default")) ?? defaultLayout(menuKeys, extraKeys);
export const saveLayout = (game: string, layout: Layout) => write(`layout:${game}`, serialize(layout));

export function loadSettings(): Settings {
  const base: Settings = { trackpad: false, offset: false, haptic: true, opacity: 0.55 };
  try {
    const s = JSON.parse(read("settings") ?? "{}");
    return {
      trackpad: typeof s.trackpad === "boolean" ? s.trackpad : base.trackpad,
      offset: typeof s.offset === "boolean" ? s.offset : base.offset,
      haptic: typeof s.haptic === "boolean" ? s.haptic : base.haptic,
      opacity: num(s.opacity, 0.15, 1) ?? base.opacity,
    };
  } catch { return base; }
}
export const saveSettings = (s: Settings) => write("settings", JSON.stringify(s));
