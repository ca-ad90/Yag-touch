import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
import { Gestures } from "../src/gestures";
import { directions } from "../src/joystick";
import { ALL_CODES, keyFor } from "../src/keys";
import { MacroPlayer } from "../src/macro";
import { defaultLayout, parseLayout, serialize } from "../src/layout";
import { androidKey, scummvmTarget, type Bridge } from "../src/scummvm";
import { Sink } from "../src/sink";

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
  for (const c of ALL_CODES) if (!c.startsWith("Mouse") && c !== "BrowserBack") expect(keysym(keyFor(c), c), c).not.toBe("Unidentified");
});

describe("ScummVM", () => {
  const setup = (trackpad: boolean) => {
    const calls: string[] = [];
    const bridge: Bridge = {
      push: (...a) => calls.push(a.join(",")), key: (d, k, m) => calls.push(`key ${d ? "ner" : "upp"} ${k} ${m}`),
      touchMode: (m) => calls.push(`läge ${m}`), editing: () => {},
    };
    const target = scummvmTarget(bridge, () => trackpad, () => ({ left: 0, top: 0, width: 800, height: 400 }), () => 2);
    return { calls, sink: new Sink(target, () => false) };
  };
  it("alla tangenter har en Android-kod", () => {
    for (const code of ALL_CODES) if (!code.startsWith("Mouse")) expect(androidKey(code), code).toBeGreaterThan(0);
    expect(["KeyA", "KeyZ", "Digit0", "F1", "F12", "Numpad0"].map(androidKey)).toEqual([29, 54, 7, 131, 142, 144]);
  });
  it("direktläge skickar skärmpixlar", () => {
    const { calls, sink } = setup(false);
    sink.start(); sink.moveTo(90, 50); sink.moveTo(100, 50); sink.click(0); wait(100); sink.press("Mouse2"); sink.release("Mouse2");
    expect(calls).toEqual(["läge 1", "13,180,100,0,0,0,0", "13,200,100,20,0,0,0", "9,200,100,0,0,0,0", "10,200,100,0,0,0,0", "11,200,100,0,0,0,0", "12,200,100,0,0,0,0"]);
  });
  it("styrplatta räknar från gestens början, så att inga rörelser tappas", () => {
    const { calls, sink } = setup(true);
    sink.start(); sink.moveBy(50, 0); sink.moveBy(50, -25); sink.press("Mouse0"); sink.release("Mouse0"); sink.press("Mouse2");
    expect(calls).toEqual(["läge 0", "3,0,0,0,0,0,0", "4,0,0,0,0,0,0", "4,0,0,66,0,100,0", "4,0,0,132,-33,100,-50",
      "8,0,0,0,0,0,0", "8,1,0,0,0,0,0", "7,2,5,0,0,0,0"]);
  });
  it("Ctrl+F5 har rätt modifierare", () => {
    const { calls, sink } = setup(false);
    for (const k of ["ControlLeft", "F5"]) sink.press(k);
    for (const k of ["F5", "ControlLeft"]) sink.release(k);
    expect(calls).toEqual(["key ner 113 12288", "key ner 135 12288", "key upp 135 12288", "key upp 113 0"]);
  });
});
