import type { Target } from "./target";

const CLICK_MS = 60;
const FINGER_OFFSET = 60;

/** Håller reda på pekarens plats och vad som är nedtryckt, och skickar vidare till det som styrs. */
export class Sink {
  private held = new Map<string, number>();
  private pos = { x: 0, y: 0 };
  private rest = { x: 0, y: 0 };
  private pendingClick: { button: number; timer: ReturnType<typeof setTimeout> } | null = null;

  constructor(private target: Target, private hasOffset: () => boolean,
    private onMove: (x: number, y: number) => void = () => {}) {
    const r = target.bounds();
    this.pos = { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  }

  start(): void { this.target.start?.(); }

  moveTo(x: number, y: number): void {
    this.setPos(x, y - (this.hasOffset() ? FINGER_OFFSET : 0));
    this.target.move(this.pos.x, this.pos.y);
  }

  moveBy(dx: number, dy: number): void {
    if (!this.target.relative()) {
      this.setPos(this.pos.x + dx, this.pos.y + dy);
      this.target.move(this.pos.x, this.pos.y);
      return;
    }
    // Målet avrundar till heltal, så spara resten till nästa rörelse.
    const x = dx + this.rest.x, y = dy + this.rest.y;
    const ix = Math.trunc(x), iy = Math.trunc(y);
    this.rest = { x: x - ix, y: y - iy };
    if (ix || iy) this.target.moveBy(ix, iy);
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
    for (let i = 0; i < Math.abs(steps); i++) this.target.wheel(Math.sign(steps), this.pos.x, this.pos.y);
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
    const { left, top, width, height } = this.target.bounds();
    this.pos = { x: Math.min(left + width, Math.max(left, x)), y: Math.min(top + height, Math.max(top, y)) };
    this.onMove(this.pos.x, this.pos.y);
  }

  private send(code: string, down: boolean): void {
    if (code.startsWith("Mouse")) this.target.button(Number(code[5]), down, this.pos.x, this.pos.y);
    else this.target.key(code, down);
  }
}
