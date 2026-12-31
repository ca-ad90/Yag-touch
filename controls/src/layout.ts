import { ALL_CODES, nameFor } from "./keys";
import type { Dir } from "./joystick";

export interface ButtonItem { id: string; type: "button"; x: number; y: number; size: number; label: string; keys: string[]; latch: boolean }
export interface JoystickItem { id: string; type: "joystick"; x: number; y: number; size: number; keys: Record<Dir, string>; fourWay: boolean }
export type Item = ButtonItem | JoystickItem;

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
export const labelFor = (b: ButtonItem) => b.label || b.keys.map(nameFor).join("+") || "–";

export const defaultLayout = (): Item[] => [
  makeJoystick(13, 73),
  makeButton(["Enter"], 93, 80, 64),
  makeButton(["Space"], 83, 86, 64),
  makeButton(["ControlLeft"], 93, 58),
  makeButton(["AltLeft"], 84, 63),
  makeButton(["Escape"], 95, 14, 48),
];

const num = (v: unknown, lo: number, hi: number): number | null =>
  typeof v === "number" && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : null;

/** Kontrollerar sparad eller inklistrad JSON. Ger null om den inte är en giltig layout. */
export function parseLayout(json: string | null): Item[] | null {
  if (!json) return null;
  let raw: unknown;
  try { raw = JSON.parse(json); } catch { return null; }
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
    } else return null;
  }
  return items;
}

const PREFIX = "yag-touch:";
const read = (k: string) => { try { return localStorage.getItem(PREFIX + k); } catch { return null; } };
const write = (k: string, v: string) => { try { localStorage.setItem(PREFIX + k, v); } catch { /* lagring otillgänglig */ } };

export const serialize = (items: Item[]) => JSON.stringify(items.map(({ id: _id, ...rest }) => rest));
export const loadLayout = (game: string) => parseLayout(read(`layout:${game}`)) ?? parseLayout(read("layout:default")) ?? defaultLayout();
export const saveLayout = (game: string, items: Item[]) => write(`layout:${game}`, serialize(items));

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
