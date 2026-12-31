import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
import { Gestures } from "../src/gestures";
import { directions } from "../src/joystick";
import { ALL_CODES, keyFor } from "../src/keys";
import { MacroPlayer } from "../src/macro";
import { defaultLayout, parseLayout, serialize } from "../src/layout";

let log: string[]; let trackpad: boolean; let g: Gestures;
const T = () => Date.now();
const wait = (ms: number) => vi.advanceTimersByTime(ms);
const tap = (id = 1, x = 100, y = 100) => { g.down(id, x, y, T()); wait(50); g.up(id, T()); wait(80); };

beforeEach(() => {
  vi.useFakeTimers(); log = []; trackpad = false;
  g = new Gestures({
    moveTo: (x, y) => log.push(`to ${x},${y}`), moveBy: (x, y) => log.push(`by ${x},${y}`),
    press: (b) => log.push(`press ${b}`), release: (b) => log.push(`release ${b}`), click: (b) => log.push(`click ${b}`),
    scroll: (n) => log.push(`scroll ${n}`), toggleControls: () => log.push("toggle"), haptic: () => log.push("haptic"),
  }, () => trackpad);
});
afterEach(() => vi.useRealTimers());

describe("gester", () => {
  it("enkeltryck flyttar utan klick", () => { tap(); wait(1000); expect(log).toEqual(["to 100,100"]); });
  it("dubbeltryck klickar vid första trycket", () => { tap(); tap(1, 110, 105); expect(log).toEqual(["to 100,100", "click 0"]); });
  it("trippeltryck ger dubbelklick", () => { tap(); tap(); tap(); expect(log).toEqual(["to 100,100", "click 0", "click 0"]); });
  it("pekaren följer från första pixeln och ett darrigt tryck är fortfarande ett tryck", () => {
    g.down(1, 100, 100, T()); g.move(1, 103, 100); g.move(1, 103, 100); g.up(1, T()); wait(80); tap();
    expect(log).toEqual(["to 100,100", "to 103,100", "click 0"]);
  });
  it("två tryck långt isär klickar inte", () => { tap(); tap(1, 200, 100); expect(log).toEqual(["to 100,100", "to 200,100"]); });
  it("dubbeltryck och drag ger vänsterdrag från första trycket", () => {
    tap(); g.down(1, 105, 100, T()); g.move(1, 125, 100); g.up(1, T());
    expect(log).toEqual(["to 100,100", "press 0", "to 120,100", "release 0"]);
  });
  it("dubbeltryck och håll trycker ner efter 200 ms", () => {
    tap(); g.down(1, 100, 100, T()); wait(210); expect(log.at(-1)).toBe("press 0"); g.up(1, T()); expect(log.at(-1)).toBe("release 0");
  });
  it("långtryck ger högerklick", () => {
    g.down(1, 5, 5, T()); wait(510); g.up(1, T()); expect(log).toEqual(["to 5,5", "haptic", "press 2", "release 2"]);
  });
  it("vila efter rörelse ger inte högerklick", () => {
    g.down(1, 5, 5, T()); g.move(1, 50, 5); wait(2000); g.up(1, T()); expect(log).toEqual(["to 5,5", "to 50,5"]);
  });
  it("två fingrar högerklickar, tre döljer", () => {
    g.down(1, 5, 5, T()); g.down(2, 60, 5, T()); g.up(1, T()); g.up(2, T()); expect(log.at(-1)).toBe("click 2");
    g.down(1, 5, 5, T()); g.down(2, 60, 5, T()); g.down(3, 90, 5, T()); g.up(1, T()); g.up(2, T()); g.up(3, T()); expect(log.at(-1)).toBe("toggle");
  });
  it("två fingrar scrollar utan klick", () => {
    g.down(1, 5, 100, T()); g.down(2, 60, 100, T()); g.move(1, 5, 60); g.move(2, 60, 60); g.up(1, T()); g.up(2, T());
    expect(log).toEqual(["to 5,100", "scroll 1"]);
  });
  it("avbrott släpper knappen", () => { tap(); g.down(1, 100, 100, T()); wait(210); g.cancel(); g.up(1, T()); expect(log.filter((l) => l === "release 0")).toHaveLength(1); });
  it("styrplatta rör sig relativt", () => { trackpad = true; g.down(1, 5, 5, T()); g.move(1, 25, 5); expect(log).toEqual(["by 20,0"]); });
});

it("joystickens riktningar", () => {
  expect(directions(0.1, 0, false)).toEqual([]);
  expect(directions(0, -1, false)).toEqual(["up"]);
  expect(directions(-1, 0.01, false)).toEqual(["left"]);
  expect(directions(-1, -0.01, true)).toEqual(["left"]);
  expect(directions(0.7, 0.7, false).sort()).toEqual(["down", "right"]);
  expect(directions(0.7, 0.6, true)).toEqual(["right"]);
});
it("layout överlever export och import, skräp avvisas", () => {
  const strip = (l: any) => ({ ...l, items: l.items.map(({ id, ...r }: any) => r) });
  expect(strip(parseLayout(serialize(defaultLayout()))!)).toEqual(strip(defaultLayout()));
  for (const bad of ["", "{", "{}", '[{"type":"button"}]', '[{"type":"button","x":1,"y":1,"size":50,"keys":["Hack"]}]']) expect(parseLayout(bad)).toBeNull();
});
it("äldre layouter behålls och får två makroknappar", () => {
  const l = parseLayout('[{"type":"button","x":1,"y":1,"size":50,"keys":["KeyA"]}]')!;
  expect(l.items.map((i) => i.type)).toEqual(["button", "macro", "macro"]);
  expect(l.hidden).toEqual([]);
});
it("makro spelar steg i ordning och släpper allt vid avbrott", async () => {
  const out: string[] = [];
  const p = new MacroPlayer({ press: (c) => out.push("+" + c), release: (c) => out.push("-" + c) });
  const done = p.play([["ControlLeft", "KeyX"], ["Enter"]]);
  await vi.advanceTimersByTimeAsync(1000); await done;
  expect(out).toEqual(["+ControlLeft", "+KeyX", "-KeyX", "-ControlLeft", "+Enter", "-Enter"]);
  out.length = 0; void p.play([["ControlLeft", "KeyX"]]); p.stop(); await vi.advanceTimersByTimeAsync(1000);
  expect(out).toEqual(["+ControlLeft", "-ControlLeft"]);
});
it("alla tangenter finns i yag.im:s tangenttabell", async () => {
  // @ts-ignore
  const { default: keysym } = await import("../vendor/keysyms.js");
  for (const c of ALL_CODES) if (!c.startsWith("Mouse")) expect(keysym(keyFor(c), c), c).not.toBe("Unidentified");
});
