export interface GestureOutput {
  /** Flytta pekaren till fingrets plats (direktläge). */
  moveTo(x: number, y: number): void;
  /** Flytta pekaren relativt (styrplattsläge). */
  moveBy(dx: number, dy: number): void;
  press(button: number): void;
  release(button: number): void;
  click(button: number): void;
  scroll(steps: number): void;
  toggleControls(): void;
  haptic(): void;
}

export const TIMING = {
  tapGap: 300, tapDistance: 30, slop: 10, trackpadSlop: 6,
  dragHold: 200, longPress: 500, multiTap: 400, scrollStep: 30,
};

type State = "idle" | "pending" | "move" | "repeat" | "drag" | "multi" | "ignore";
interface Point { x: number; y: number }

export class Gestures {
  private state: State = "idle";
  private touches = new Map<number, Point>();
  private primary = -1;
  private start: Point = { x: 0, y: 0 };
  private last: Point = { x: 0, y: 0 };
  private origin: Point = { x: 0, y: 0 };
  private lastTap: (Point & { t: number }) | null = null;
  private button = -1;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private startTime = 0;
  private maxFingers = 0;
  private multiMoved = false;
  private scrollY = 0;

  constructor(private out: GestureOutput, private isTrackpad: () => boolean) {}

  down(id: number, x: number, y: number, t: number): void {
    this.touches.set(id, { x, y });
    if (this.touches.size > 1) {
      if (this.state === "drag" || this.state === "ignore") return;
      clearTimeout(this.timer);
      if (this.state !== "multi") {
        this.multiMoved = this.state === "move";
        this.state = "multi";
      }
      this.lastTap = null;
      this.maxFingers = Math.max(this.maxFingers, this.touches.size);
      this.scrollY = this.averageY();
      return;
    }
    this.primary = id;
    this.maxFingers = 1;
    this.startTime = t;
    this.start = this.last = { x, y };
    const tap = this.lastTap;
    if (tap && t - tap.t <= TIMING.tapGap && Math.hypot(x - tap.x, y - tap.y) <= TIMING.tapDistance) {
      // Pekaren står kvar på första tryckets plats.
      this.state = "repeat";
      this.origin = { x: tap.x, y: tap.y };
      this.timer = setTimeout(() => this.beginDrag(0), TIMING.dragHold);
      return;
    }
    this.lastTap = null;
    this.state = "pending";
    this.origin = { x, y };
    if (!this.isTrackpad()) this.out.moveTo(x, y);
    this.timer = setTimeout(() => { this.out.haptic(); this.beginDrag(2); }, TIMING.longPress);
  }

  move(id: number, x: number, y: number): void {
    const touch = this.touches.get(id);
    if (!touch || (touch.x === x && touch.y === y)) return;
    touch.x = x; touch.y = y;
    if (this.state === "multi") return this.multiMove();
    if (id !== this.primary) return;
    const slop = this.isTrackpad() ? TIMING.trackpadSlop : TIMING.slop;
    const beyond = Math.hypot(x - this.start.x, y - this.start.y) > slop;
    if (this.state === "repeat") {
      if (!beyond) return;
      clearTimeout(this.timer);
      this.beginDrag(0);
    } else if (this.state === "pending") {
      // Pekaren följer med från första pixeln. Gränsen avgör bara om det fortfarande kan bli ett tryck.
      if (beyond) { clearTimeout(this.timer); this.state = "move"; }
      else this.origin = { x: this.origin.x + x - this.last.x, y: this.origin.y + y - this.last.y };
    } else if (this.state !== "move" && this.state !== "drag") return;
    if (this.isTrackpad()) this.out.moveBy(x - this.last.x, y - this.last.y);
    else if (this.state === "drag") this.out.moveTo(this.origin.x + x - this.start.x, this.origin.y + y - this.start.y);
    else this.out.moveTo(x, y);
    this.last = { x, y };
  }

  up(id: number, t: number): void {
    if (!this.touches.delete(id)) return;
    if (this.state === "multi") {
      if (this.touches.size > 0) { this.scrollY = this.averageY(); return; }
      if (!this.multiMoved && t - this.startTime <= TIMING.multiTap) {
        if (this.maxFingers === 2) this.out.click(2);
        else if (this.maxFingers === 3) this.out.toggleControls();
      }
      this.state = "idle";
      return;
    }
    if (id === this.primary) {
      clearTimeout(this.timer);
      if (this.state === "repeat") {
        this.out.click(0);
        this.lastTap = { ...this.origin, t };
      } else if (this.state === "pending") {
        this.lastTap = { ...this.last, t };
      } else {
        this.lastTap = null;
      }
      this.endDrag();
      this.state = "ignore";
    }
    if (this.touches.size === 0) this.state = "idle";
  }

  /** Avbrott: släpp allt så att ingen knapp fastnar. */
  cancel(): void {
    clearTimeout(this.timer);
    this.endDrag();
    this.touches.clear();
    this.lastTap = null;
    this.state = "idle";
  }

  private beginDrag(button: number): void {
    this.state = "drag";
    this.button = button;
    this.out.press(button);
  }

  private endDrag(): void {
    if (this.button >= 0) this.out.release(this.button);
    this.button = -1;
  }

  private averageY(): number {
    let sum = 0;
    for (const p of this.touches.values()) sum += p.y;
    return sum / this.touches.size;
  }

  private multiMove(): void {
    if (this.touches.size !== 2 || this.maxFingers !== 2) return;
    const delta = this.scrollY - this.averageY();
    if (Math.abs(delta) > TIMING.slop) this.multiMoved = true;
    const steps = Math.trunc(delta / TIMING.scrollStep);
    if (steps) {
      this.scrollY -= steps * TIMING.scrollStep;
      this.out.scroll(steps);
    }
  }
}
