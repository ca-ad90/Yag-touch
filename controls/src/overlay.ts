import { Gestures } from "./gestures";
import { directions, type Dir } from "./joystick";
import { EXTRA_ROWS, KEY_ROWS, MODIFIERS, nameFor } from "./keys";
import {
  JOYSTICK_PRESETS, defaultLayout, labelFor, loadLayout, loadSettings, makeButton, makeJoystick, makeMacro,
  parseLayout, saveLayout, saveSettings, serialize, type ButtonItem, type Item, type JoystickItem, type Kind, type Layout, type MacroItem,
} from "./layout";
import { MAX_STEPS, MacroPlayer, stepsLabel } from "./macro";
import { Sink } from "./sink";
import { CSS } from "./style";
import type { Platform, Target } from "./target";

type Child = Node | string | null;
function el(tag: string, cls = "", ...children: Child[]): HTMLElement {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  e.append(...children.filter((c): c is Node | string => c !== null));
  return e;
}
function action(text: string, run: () => void, cls = ""): HTMLElement {
  const b = el("button", cls, text);
  b.addEventListener("click", run);
  return b;
}
function check(text: string, value: boolean, set: (v: boolean) => void): HTMLElement {
  const i = document.createElement("input");
  i.type = "checkbox"; i.checked = value;
  i.addEventListener("change", () => set(i.checked));
  return el("label", "check", i, text);
}
function slider(text: string, min: number, max: number, value: number, set: (v: number) => void): HTMLElement {
  const i = document.createElement("input");
  i.type = "range"; i.min = String(min); i.max = String(max); i.value = String(value);
  i.addEventListener("input", () => set(Number(i.value)));
  return el("label", "slider", text, i);
}

export class Overlay {
  private host = document.createElement("div");
  private surface = el("div", "surface");
  private marker = el("div", "marker");
  private latencyTimer: ReturnType<typeof setInterval> | undefined;
  private controls = el("div", "controls");
  private bar = el("div", "bar");
  private panel = el("div", "panel");
  private sheet = el("div", "sheet");
  private settings = loadSettings();
  private layout: Layout;
  private player: MacroPlayer;
  private target: Target;
  private sink: Sink;
  private gestures: Gestures;
  private editing = false;
  private hidden = false;
  private selected: string | null = null;
  private latched = new Set<string>();
  private abort = new AbortController();

  constructor(root: Element, private platform: Platform, private game: string) {
    this.layout = loadLayout(game, platform.menuKeys, platform.extraKeys);
    this.target = platform.createTarget(this.settings);
    this.sink = new Sink(this.target, () => this.settings.offset, (x, y) => this.showMarker(x, y));
    const s = this.sink;
    this.player = new MacroPlayer(s);
    this.gestures = new Gestures({
      moveTo: (x, y) => s.moveTo(x, y),
      moveBy: (x, y) => s.moveBy(x, y),
      press: (b) => s.press(`Mouse${b}`),
      release: (b) => s.release(`Mouse${b}`),
      click: (b) => s.click(b),
      scroll: (n) => s.scroll(n),
      toggleControls: () => { this.hidden = !this.hidden; this.reset(); this.render(); },
      haptic: () => this.vibrate(25),
    }, () => this.settings.trackpad || this.target.relative());

    this.host.style.cssText = "position:fixed;inset:0;z-index:1200;touch-action:none;cursor:default";
    const style = document.createElement("style");
    style.textContent = CSS;
    this.host.attachShadow({ mode: "open" }).append(style, this.surface, this.marker, this.controls, this.bar, this.panel, this.sheet);
    this.bindSurface();
    // Webbläsaren får inte göra egna klick av pekningar, men kontroller i menyerna ska fungera.
    this.host.addEventListener("touchstart", (e) => {
      const t = e.composedPath()[0] as HTMLElement;
      if (!t.closest?.(".bar,.panel,.sheet")) e.preventDefault();
    }, { passive: false });
    this.host.addEventListener("contextmenu", (e) => e.preventDefault());
    const signal = this.abort.signal;
    document.addEventListener("visibilitychange", () => { if (document.hidden) this.reset(); }, { signal });
    window.addEventListener("blur", () => this.reset(), { signal });
    root.append(this.host);
    this.render();
  }

  destroy(): void {
    this.reset();
    this.closeSheet();
    this.abort.abort();
    this.host.remove();
  }

  /** Visar direkt var pekaren hamnar, i de lägen där den inte är under fingret. */
  private showMarker(x: number, y: number): void {
    if (!this.platform.marker || this.target.relative() || !(this.settings.trackpad || this.settings.offset)) return;
    this.marker.style.transform = `translate(${x}px, ${y}px)`;
    this.marker.classList.add("visible");
  }

  private vibrate(ms: number): void {
    if (this.settings.haptic) navigator.vibrate?.(ms);
  }

  /** Släpper allt som hålls nere. */
  private reset(): void {
    this.gestures.cancel();
    this.player.stop();
    this.latched.clear();
    this.sink.releaseAll();
    this.controls.querySelectorAll(".on").forEach((e) => e.classList.remove("on"));
  }

  private bindSurface(): void {
    const s = this.surface;
    s.addEventListener("pointerdown", (e) => {
      if (this.editing) { this.select(null); return; }
      s.setPointerCapture(e.pointerId);
      if (e.isPrimary) this.sink.start();
      this.gestures.down(e.pointerId, e.clientX, e.clientY, e.timeStamp);
    });
    const move = (event: Event) => {
      const e = event as PointerEvent;
      const events = e.getCoalescedEvents?.() ?? [];
      const last = events[events.length - 1] ?? e;
      this.gestures.move(e.pointerId, last.clientX, last.clientY);
    };
    // pointerrawupdate kommer före nästa bildruta. Dubbletter sorteras bort i Gestures.
    s.addEventListener("pointerrawupdate", move);
    s.addEventListener("pointermove", move);
    const hide = () => this.marker.classList.remove("visible");
    s.addEventListener("pointerup", (e) => { this.gestures.up(e.pointerId, e.timeStamp); hide(); });
    s.addEventListener("pointercancel", () => { this.gestures.cancel(); hide(); });
  }

  // ---------- Rendering ----------

  private render(): void {
    this.host.style.setProperty("--opacity", String(this.editing ? 0.9 : this.settings.opacity));
    this.controls.replaceChildren(...this.visibleItems().map((i) => this.renderItem(i)));
    this.surface.classList.toggle("editing", this.editing);
    this.bar.replaceChildren(...(this.editing
      ? [
          action("+ Knapp", () => this.add(makeButton(["Enter"], 50, 45))),
          action("+ Joystick", () => this.add(makeJoystick(50, 45))),
          action("+ Makro", () => this.add(makeMacro([], 50, 45))),
          action("Kopiera layout", () => this.openTransfer()),
          action("Spara", () => this.stopEditing(), "primary"),
        ]
      : [
          action("Meny", () => this.openMenu(), "quiet"),
          action("Tangentbord", () => this.openKeyboard(), "quiet"),
        ]));
    this.renderPanel();
  }

  private visibleItems(): Item[] {
    if (this.editing) return this.layout.items;
    return this.hidden ? [] : this.layout.items.filter((i) => !this.layout.hidden.includes(i.type));
  }

  private renderItem(item: Item): HTMLElement {
    const node = el("div", `item ${item.type}`);
    node.dataset.id = item.id;
    this.place(node, item);
    if (item.type !== "joystick") this.setLabel(node, item);
    else node.append(el("div", "knob"));
    if (this.editing) {
      node.classList.toggle("off", this.layout.hidden.includes(item.type));
      node.classList.toggle("selected", item.id === this.selected);
      this.bindDrag(node, item);
    } else if (item.type === "button") this.bindButton(node, item);
    else if (item.type === "macro") this.bindMacro(node, item);
    else this.bindJoystick(node, item);
    return node;
  }

  private place(node: HTMLElement, item: Item): void {
    node.style.left = `${item.x}%`;
    node.style.top = `${item.y}%`;
    node.style.setProperty("--size", `${item.size}px`);
  }

  private setLabel(node: HTMLElement, item: ButtonItem | MacroItem): void {
    const text = labelFor(item);
    node.textContent = text;
    const longest = Math.max(...text.split(/\s+/).map((w) => w.length), 1);
    node.style.setProperty("--fit", String(Math.min(0.3, 1.45 / longest)));
  }

  // ---------- Spelläge ----------

  private bindButton(node: HTMLElement, item: ButtonItem): void {
    let pointer = -1;
    const press = () => { item.keys.forEach((k) => this.sink.press(k)); node.classList.add("on"); };
    const release = () => { [...item.keys].reverse().forEach((k) => this.sink.release(k)); node.classList.remove("on"); };
    node.addEventListener("pointerdown", (e) => {
      if (pointer !== -1) return;
      pointer = e.pointerId;
      node.setPointerCapture(pointer);
      this.vibrate(10);
      if (!item.latch) press();
      else if (this.latched.delete(item.id)) release();
      else { this.latched.add(item.id); press(); }
    });
    const end = (e: PointerEvent) => {
      if (e.pointerId !== pointer) return;
      pointer = -1;
      if (!item.latch) release();
    };
    node.addEventListener("pointerup", end);
    node.addEventListener("pointercancel", end);
  }

  private bindMacro(node: HTMLElement, item: MacroItem): void {
    // click används inte, eftersom pekningar utanför menyerna är avstängda i webbläsaren.
    node.addEventListener("pointerup", () => {
      if (!item.steps.length) { this.openRecorder(item); return; }
      this.vibrate(10);
      node.classList.add("on");
      void this.player.play(item.steps).then(() => node.classList.remove("on"));
    });
  }

  private bindJoystick(node: HTMLElement, item: JoystickItem): void {
    const knob = node.firstElementChild as HTMLElement;
    let pointer = -1;
    let active: Dir[] = [];
    const set = (next: Dir[]) => {
      for (const d of active) if (!next.includes(d)) this.sink.release(item.keys[d]);
      for (const d of next) if (!active.includes(d)) this.sink.press(item.keys[d]);
      active = next;
      node.classList.toggle("on", next.length > 0);
    };
    const track = (e: PointerEvent) => {
      const r = node.getBoundingClientRect();
      const dx = (e.clientX - r.left - r.width / 2) / (r.width / 2);
      const dy = (e.clientY - r.top - r.height / 2) / (r.height / 2);
      const k = Math.min(1, 1 / (Math.hypot(dx, dy) || 1)) * r.width * 0.3;
      knob.style.transform = `translate(${dx * k}px, ${dy * k}px)`;
      set(directions(dx, dy, item.fourWay));
    };
    node.addEventListener("pointerdown", (e) => {
      if (pointer !== -1) return;
      pointer = e.pointerId;
      node.setPointerCapture(pointer);
      track(e);
    });
    node.addEventListener("pointermove", (e) => { if (e.pointerId === pointer) track(e); });
    const end = (e: PointerEvent) => {
      if (e.pointerId !== pointer) return;
      pointer = -1;
      knob.style.transform = "";
      set([]);
    };
    node.addEventListener("pointerup", end);
    node.addEventListener("pointercancel", end);
  }

  // ---------- Redigering ----------

  private startEditing(): void {
    this.reset();
    this.closeSheet();
    this.editing = true;
    this.platform.editing?.(true);
    this.selected = null;
    this.render();
  }

  private stopEditing(): void {
    this.editing = false;
    this.platform.editing?.(false);
    this.hidden = false;
    this.selected = null;
    saveLayout(this.game, this.layout);
    this.render();
  }

  private add(item: Item): void {
    this.layout.items.push(item);
    this.select(item.id);
  }

  private select(id: string | null): void {
    this.selected = id;
    this.render();
  }

  private bindDrag(node: HTMLElement, item: Item): void {
    let grab: { id: number; dx: number; dy: number } | null = null;
    node.addEventListener("pointerdown", (e) => {
      const r = this.host.getBoundingClientRect();
      grab = { id: e.pointerId, dx: e.clientX - (item.x / 100) * r.width, dy: e.clientY - (item.y / 100) * r.height };
      node.setPointerCapture(e.pointerId);
      this.selected = item.id;
      this.controls.querySelectorAll(".selected").forEach((n) => n.classList.remove("selected"));
      node.classList.add("selected");
      this.panel.replaceChildren();
    });
    node.addEventListener("pointermove", (e) => {
      if (grab?.id !== e.pointerId) return;
      const r = this.host.getBoundingClientRect();
      const half = item.size / 2;
      const clamp = (v: number, max: number) => Math.min(max - half, Math.max(half, v));
      item.x = (clamp(e.clientX - grab.dx, r.width) / r.width) * 100;
      item.y = (clamp(e.clientY - grab.dy, r.height) / r.height) * 100;
      this.place(node, item);
    });
    const end = () => { if (grab) { grab = null; this.renderPanel(); } };
    node.addEventListener("pointerup", end);
    node.addEventListener("pointercancel", end);
  }

  private renderPanel(): void {
    const item = this.editing ? this.layout.items.find((i) => i.id === this.selected) : undefined;
    if (!item) { this.panel.replaceChildren(); return; }
    const node = () => this.controls.querySelector<HTMLElement>(`[data-id="${item.id}"]`);
    // Panelen hamnar på motsatt sida av det som redigeras.
    this.panel.classList.toggle("left", item.x > 50);
    const size = slider("Storlek", 36, item.type === "joystick" ? 260 : 140, item.size, (v) => {
      item.size = v;
      const n = node();
      if (n) this.place(n, item);
    });
    const remove = action("Ta bort", () => {
      this.layout.items = this.layout.items.filter((i) => i !== item);
      this.select(null);
    }, "danger");

    if (item.type !== "joystick") {
      const name = document.createElement("input");
      name.type = "text"; name.maxLength = 16; name.value = item.label;
      name.placeholder = labelFor({ ...item, label: "" });
      name.addEventListener("input", () => { item.label = name.value; const n = node(); if (n) this.setLabel(n, item); });
      this.panel.replaceChildren(
        item.type === "macro" ? action(`Spela in: ${stepsLabel(item.steps) || "tomt"}`, () => this.openRecorder(item))
        : action(`Byt tangent: ${item.keys.map(nameFor).join("+") || "ingen"}`, () =>
          this.openPicker("Välj en eller flera tangenter", item.keys, true, (keys) => { item.keys = keys; this.render(); })),
        el("label", "field", "Namn", name),
        size,
        ...(item.type === "button" ? [check("Håll nere tills nästa tryck", item.latch, (v) => { item.latch = v; })] : []),
        remove,
      );
      return;
    }
    const presets = el("div", "row", ...Object.entries(JOYSTICK_PRESETS).map(([name, keys]) =>
      action(name, () => { item.keys = { ...keys }; this.renderPanel(); },
        JSON.stringify(keys) === JSON.stringify(item.keys) ? "primary" : "")));
    const dirs: [Dir, string][] = [["up", "Upp"], ["down", "Ner"], ["left", "Vänster"], ["right", "Höger"]];
    const custom = el("div", "grid", ...dirs.map(([d, text]) =>
      action(`${text}: ${nameFor(item.keys[d])}`, () =>
        this.openPicker(`Välj tangent för ${text.toLowerCase()}`, [], false, ([k]) => {
          if (k) item.keys = { ...item.keys, [d]: k };
          this.render();
        }))));
    this.panel.replaceChildren(presets, custom, size,
      check("Bara fyra riktningar", item.fourWay, (v) => { item.fourWay = v; }), remove);
  }

  // ---------- Menyer ----------

  private openSheet(cls: string, ...children: Child[]): void {
    this.sheet.className = `sheet open ${cls}`;
    this.sheet.replaceChildren(...children.filter((c): c is Node => c !== null));
  }

  private closeSheet(): void {
    clearInterval(this.latencyTimer);
    this.sheet.className = "sheet";
    this.sheet.replaceChildren();
  }

  private openMenu(): void {
    this.reset();
    const s = this.settings;
    const save = () => { saveSettings(s); this.host.style.setProperty("--opacity", String(s.opacity)); };
    const readLatency = this.platform.latency;
    const latency = readLatency ? el("p", "", "Fördröjning: mäter…") : null;
    const update = () => void readLatency?.().then((t) => { latency!.textContent = `Fördröjning: ${t ?? "ingen anslutning"}`; }, () => {});
    clearInterval(this.latencyTimer);
    if (readLatency) { update(); this.latencyTimer = setInterval(update, 1000); }
    this.openSheet("menu",
      el("div", "row",
        action("Anpassa knappar", () => this.startEditing(), "primary"),
        action(this.platform.menuAction.text, () => { this.closeSheet(); this.platform.menuAction.run(); }),
        action("Stäng", () => this.closeSheet())),
      el("div", "row", "Visa:", ...([["joystick", "Joystick"], ["button", "Knappar"], ["macro", "Makron"]] as [Kind, string][])
        .map(([kind, text]) => check(text, !this.layout.hidden.includes(kind), (v) => {
          this.layout.hidden = this.layout.hidden.filter((k) => k !== kind);
          if (!v) this.layout.hidden.push(kind);
          this.hidden = false;
          saveLayout(this.game, this.layout);
          this.render();
        }))),
      check("Styrplatta: pekaren rör sig relativt fingret", s.trackpad, (v) => { s.trackpad = v; save(); }),
      check("Visa pekaren ovanför fingret", s.offset, (v) => { s.offset = v; save(); }),
      check("Vibrera vid tryck", s.haptic, (v) => { s.haptic = v; save(); }),
      slider("Synlighet", 15, 100, s.opacity * 100, (v) => { s.opacity = v / 100; save(); }),
      latency,
    );
  }

  private keyGrid(rows: string[][], make: (code: string) => HTMLElement): HTMLElement {
    return el("div", "keys", ...rows.map((r) => el("div", "keyrow", ...r.map((code) => {
      const k = make(code);
      k.classList.add("key");
      if (code === "Space") k.classList.add("wide");
      return k;
    }))));
  }

  private openKeyboard(): void {
    this.reset();
    const sticky = new Set<string>();
    this.openSheet("typing",
      this.keyGrid(KEY_ROWS, (code) => {
        const k = el("button", "", nameFor(code));
        if (MODIFIERS.has(code)) {
          k.addEventListener("click", () => {
            const on = !sticky.has(code);
            if (on) { sticky.add(code); this.sink.press(code); } else { sticky.delete(code); this.sink.release(code); }
            k.classList.toggle("primary", on);
          });
          return k;
        }
        let down = false;
        k.addEventListener("pointerdown", (e) => { if (!down) { down = true; k.setPointerCapture(e.pointerId); this.vibrate(10); this.sink.press(code); } });
        const up = () => { if (down) { down = false; this.sink.release(code); } };
        k.addEventListener("pointerup", up);
        k.addEventListener("pointercancel", up);
        return k;
      }),
      action("Dölj", () => { this.reset(); this.closeSheet(); }, "primary"));
  }

  private openPicker(title: string, current: string[], multiple: boolean, done: (keys: string[]) => void): void {
    const chosen = [...current];
    const finish = () => { this.closeSheet(); done(chosen); };
    this.openSheet("picker",
      el("div", "row", el("strong", "", title),
        multiple ? action("Använd", finish, "primary") : null,
        action("Avbryt", () => this.closeSheet())),
      this.keyGrid([...KEY_ROWS, ...EXTRA_ROWS, this.platform.extraKeys], (code) => {
        const k = action(nameFor(code), () => {
          if (!multiple) { chosen.push(code); finish(); return; }
          const i = chosen.indexOf(code);
          if (i >= 0) chosen.splice(i, 1); else chosen.push(code);
          k.classList.toggle("primary", i < 0);
        }, chosen.includes(code) ? "primary" : "");
        return k;
      }));
  }

  /** Spelar in ett makro. Inget skickas till spelet under tiden. */
  private openRecorder(item: MacroItem): void {
    this.reset();
    let steps = item.steps.map((s) => [...s]);
    let mods: string[] = [];
    const shown = el("div", "steps");
    const modKeys: [string, HTMLElement][] = [];
    const update = () => {
      const pending = mods.length ? `${mods.map(nameFor).join("+")}+…` : "";
      shown.textContent = [stepsLabel(steps), pending].filter(Boolean).join(" ") || "Tryck på tangenterna i ordning. För Ctrl+X: tryck Ctrl och sedan X.";
      for (const [code, k] of modKeys) k.classList.toggle("primary", mods.includes(code));
    };
    const save = () => {
      if (mods.length && steps.length < MAX_STEPS) steps.push(mods);
      item.steps = steps;
      this.closeSheet();
      if (!this.editing) saveLayout(this.game, this.layout);
      this.render();
    };
    this.openSheet("picker",
      el("div", "row", el("strong", "", "Spela in makro"),
        action("Spara makro", save, "primary"),
        action("Ångra", () => { if (mods.length) mods = []; else steps.pop(); update(); }),
        action("Rensa", () => { steps = []; mods = []; update(); }),
        action("Avbryt", () => this.closeSheet())),
      shown,
      this.keyGrid([...KEY_ROWS, ...EXTRA_ROWS, this.platform.extraKeys], (code) => {
        const k = action(nameFor(code), () => {
          if (MODIFIERS.has(code)) mods = mods.includes(code) ? mods.filter((m) => m !== code) : [...mods, code];
          else if (steps.length < MAX_STEPS) { steps.push([...mods, code]); mods = []; }
          update();
        });
        if (MODIFIERS.has(code)) modKeys.push([code, k]);
        return k;
      }));
    update();
  }

  private openTransfer(): void {
    const area = document.createElement("textarea");
    area.value = serialize(this.layout);
    const status = el("p", "", "Kopiera texten för att spara eller dela layouten, eller klistra in en annan.");
    this.openSheet("transfer", status, area, el("div", "row",
      action("Kopiera", () => {
        area.select();
        const copied = navigator.clipboard?.writeText(area.value) ?? Promise.reject();
        copied.then(() => { status.textContent = "Layouten är kopierad."; },
          () => { status.textContent = "Kunde inte kopiera automatiskt. Markera texten och kopiera den själv."; });
      }),
      action("Använd texten", () => {
        const parsed = parseLayout(area.value);
        if (!parsed) { status.textContent = "Texten är inte en giltig layout. Klistra in hela texten och försök igen."; return; }
        this.layout = parsed; this.selected = null; this.closeSheet(); this.render();
      }, "primary"),
      action("Återställ standard", () => { this.layout = defaultLayout(this.platform.menuKeys, this.platform.extraKeys); this.selected = null; this.closeSheet(); this.render(); }),
      action("Stäng", () => this.closeSheet())));
  }
}
