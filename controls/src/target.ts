import type { Settings } from "./layout";

export interface Rect { left: number; top: number; width: number; height: number }

/** Det som styrs: videon på yag.im eller en lokal ScummVM. Koordinaterna är CSS-pixlar. */
export interface Target {
  bounds(): Rect;
  /** Sant om målet själv håller reda på pekaren och bara vill ha förflyttningar. */
  relative(): boolean;
  /** En ny gest börjar. */
  start?(): void;
  move(x: number, y: number): void;
  moveBy(dx: number, dy: number): void;
  button(button: number, down: boolean, x: number, y: number): void;
  wheel(direction: number, x: number, y: number): void;
  key(code: string, down: boolean): void;
}

export interface Platform {
  createTarget(settings: Settings): Target;
  /** Kombinationen som öppnar spelets meny, används i det förvalda makrot. */
  menuKeys: string[];
  /** Knappar som bara finns här. De får en plats i standardlayouten och i tangentväljaren. */
  extraKeys: string[];
  menuAction: { text: string; run(): void };
  /** Visa en markör direkt, när pekaren i bilden släpar efter. */
  marker: boolean;
  latency?(): Promise<string | null>;
  /** Textfält behöver fokus bara medan man redigerar. */
  editing?(on: boolean): void;
}
