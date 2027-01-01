/** Bindningar är KeyboardEvent.code eller "Mouse0/1/2". */
const CHARS: Record<string, string> = {
  Space: " ", Minus: "-", Equal: "=", BracketLeft: "[", BracketRight: "]", Semicolon: ";",
  Quote: "'", Backquote: "`", Backslash: "\\", Comma: ",", Period: ".", Slash: "/",
};
const NAMES: Record<string, string> = {
  Space: "Space", ArrowUp: "↑", ArrowDown: "↓", ArrowLeft: "←", ArrowRight: "→", Escape: "Esc",
  ControlLeft: "Ctrl", ShiftLeft: "Shift", AltLeft: "Alt", Backspace: "⌫", Delete: "Del", Insert: "Ins",
  PageUp: "PgUp", PageDown: "PgDn", NumpadEnter: "Num ⏎", NumpadAdd: "Num +", NumpadSubtract: "Num −",
  BrowserBack: "Skip", Mouse0: "Vänsterklick", Mouse1: "Mittklick", Mouse2: "Högerklick",
};

/** `key` som remote-controller.js förväntar sig: ett tecken, annars ett längre namn (då används code). */
export function keyFor(code: string): string {
  if (code in CHARS) return CHARS[code];
  if (/^Key[A-Z]$/.test(code)) return code[3].toLowerCase();
  if (/^Digit\d$/.test(code)) return code[5];
  return code;
}

export function nameFor(code: string): string {
  if (code in NAMES) return NAMES[code];
  if (/^Numpad\d$/.test(code)) return "Num " + code[6];
  const k = keyFor(code);
  return k.length === 1 ? k.toUpperCase() : k;
}

export const MODIFIERS = new Set(["ShiftLeft", "ControlLeft", "AltLeft"]);

export const KEY_ROWS: string[][] = [
  ["Escape", ...Array.from({ length: 12 }, (_, i) => `F${i + 1}`)],
  ["Backquote", ..."1234567890".split("").map((d) => `Digit${d}`), "Minus", "Equal", "Backspace"],
  ["Tab", ..."QWERTYUIOP".split("").map((c) => `Key${c}`), "BracketLeft", "BracketRight", "Backslash"],
  [..."ASDFGHJKL".split("").map((c) => `Key${c}`), "Semicolon", "Quote", "Enter"],
  ["ShiftLeft", ..."ZXCVBNM".split("").map((c) => `Key${c}`), "Comma", "Period", "Slash", "ArrowUp"],
  ["ControlLeft", "AltLeft", "Space", "ArrowLeft", "ArrowDown", "ArrowRight"],
];
export const EXTRA_ROWS: string[][] = [
  ["Insert", "Delete", "Home", "End", "PageUp", "PageDown", "Mouse0", "Mouse1", "Mouse2"],
  [..."1234567890".split("").map((d) => `Numpad${d}`), "NumpadAdd", "NumpadSubtract", "NumpadEnter"],
];
export const ALL_CODES = new Set([...KEY_ROWS.flat(), ...EXTRA_ROWS.flat(), "BrowserBack"]);
