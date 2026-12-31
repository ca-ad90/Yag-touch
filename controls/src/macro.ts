import { nameFor } from "./keys";

export const MACRO_TIMING = { lead: 30, hold: 70, gap: 70 };
export const MAX_STEPS = 40;

export const stepsLabel = (steps: string[][]) => steps.map((s) => s.map(nameFor).join("+")).join(" ");

export interface KeySink { press(code: string): void; release(code: string): void }

/** Spelar upp steg för steg. Varje steg är tangenter som hålls nere samtidigt. */
export class MacroPlayer {
  private run = 0;
  private held: string[] = [];

  constructor(private sink: KeySink) {}

  async play(steps: string[][]): Promise<void> {
    this.stop();
    const run = this.run;
    const wait = async (ms: number) => {
      await new Promise((r) => setTimeout(r, ms));
      return run === this.run;
    };
    for (const step of steps) {
      for (const [i, code] of step.entries()) {
        // Ctrl m.m. måste hinna gå ner före tangenten.
        if (i > 0 && !(await wait(MACRO_TIMING.lead))) return;
        this.sink.press(code);
        this.held.push(code);
      }
      if (!(await wait(MACRO_TIMING.hold))) return;
      this.releaseHeld();
      if (!(await wait(MACRO_TIMING.gap))) return;
    }
  }

  stop(): void {
    this.run++;
    this.releaseHeld();
  }

  private releaseHeld(): void {
    for (const code of this.held.reverse()) this.sink.release(code);
    this.held = [];
  }
}
