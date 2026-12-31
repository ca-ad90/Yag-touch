import { keyFor } from "./keys";

const CLICK_MS = 60;
const FINGER_OFFSET = 60;

/** Skickar syntetiska händelser till videoelementet, där yag.im:s remote-controller lyssnar. */
export class Sink {
  private held = new Map<string, number>();
  private pos = { x: 0, y: 0 };
  private rest = { x: 0, y: 0 };
  private pendingClick: { button: number; timer: ReturnType<typeof setTimeout> } | null = null;

  constructor(private video: HTMLVideoElement, private isLocked: () => boolean, private hasOffset: () => boolean,
    private onMove: (x: number, y: number) => void = () => {}) {
    const r = video.getBoundingClientRect();
    this.pos = { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  }

  moveTo(x: number, y: number): void {
    this.setPos(x, y - (this.hasOffset() ? FINGER_OFFSET : 0));
    this.mouse("mousemove", 0);
  }

  moveBy(dx: number, dy: number): void {
    if (!this.isLocked()) {
      this.setPos(this.pos.x + dx, this.pos.y + dy);
      this.mouse("mousemove", 0);
      return;
    }
    // Servern avrundar till heltal, så spara resten till nästa rörelse.
    const x = dx + this.rest.x, y = dy + this.rest.y;
    const ix = Math.trunc(x), iy = Math.trunc(y);
    this.rest = { x: x - ix, y: y - iy };
    if (ix || iy) this.mouse("mousemove", 0, ix, iy);
  }

  press(code: string): void {
    const n = this.held.get(code) ?? 0;
    this.held.set(code, n + 1);
    if (n === 0) this.send(code, true);
  }

  release(code: string): void {
    const n = this.held.get(code) ?? 0;
    if (n === 0) return;
    if (n > 1) { this.held.set(code, n - 1); return; }
    this.held.delete(code);
    this.send(code, false);
  }

  click(button: number): void {
    this.finishClick();
    this.press(`Mouse${button}`);
    this.pendingClick = { button, timer: setTimeout(() => this.finishClick(), CLICK_MS) };
  }

  scroll(steps: number): void {
    for (let i = 0; i < Math.abs(steps); i++) {
      this.video.dispatchEvent(new WheelEvent("wheel", {
        deltaY: Math.sign(steps) * 100, clientX: this.pos.x, clientY: this.pos.y, cancelable: true,
      }));
    }
  }

  releaseAll(): void {
    this.finishClick();
    for (const code of [...this.held.keys()]) this.send(code, false);
    this.held.clear();
  }

  private finishClick(): void {
    if (!this.pendingClick) return;
    const { button, timer } = this.pendingClick;
    clearTimeout(timer);
    this.pendingClick = null;
    this.release(`Mouse${button}`);
  }

  private setPos(x: number, y: number): void {
    const r = this.video.getBoundingClientRect();
    const { videoWidth: vw, videoHeight: vh } = this.video;
    const scale = vw && vh ? Math.min(r.width / vw, r.height / vh) : 0;
    const w = scale ? vw * scale : r.width, h = scale ? vh * scale : r.height;
    const left = r.left + (r.width - w) / 2, top = r.top + (r.height - h) / 2;
    this.pos = { x: Math.min(left + w, Math.max(left, x)), y: Math.min(top + h, Math.max(top, y)) };
    this.onMove(this.pos.x, this.pos.y);
  }

  private send(code: string, down: boolean): void {
    if (code.startsWith("Mouse")) { this.mouse(down ? "mousedown" : "mouseup", Number(code[5])); return; }
    this.video.dispatchEvent(new KeyboardEvent(down ? "keydown" : "keyup", { key: keyFor(code), code, cancelable: true }));
  }

  private mouse(type: string, button: number, movementX = 0, movementY = 0): void {
    this.video.dispatchEvent(new MouseEvent(type, {
      clientX: this.pos.x, clientY: this.pos.y, button, movementX, movementY, cancelable: true,
    }));
  }
}
