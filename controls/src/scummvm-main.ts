import { Overlay } from "./overlay";
import { openMenu, scummvmTarget, type Bridge } from "./scummvm";

declare global {
  interface Window { ScummBridge: Bridge; yagTouchGame(target: string | null): void }
}

let overlay: Overlay | null = null;

/** Anropas av appen när ett spel startar, och med null när det avslutas. */
window.yagTouchGame = (target) => {
  const bridge = window.ScummBridge;
  overlay?.destroy();
  overlay = target === null ? null : new Overlay(document.body, {
    createTarget: (settings) => scummvmTarget(bridge, () => settings.trackpad,
      () => ({ left: 0, top: 0, width: innerWidth, height: innerHeight }), () => devicePixelRatio),
    menuKeys: ["ControlLeft", "F5"],
    extraKeys: ["BrowserBack"],
    menuAction: { text: "ScummVM-meny", run: () => openMenu(bridge) },
    marker: false,
    editing: (on) => bridge.editing(on),
  }, target);
};
