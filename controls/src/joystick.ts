export type Dir = "up" | "down" | "left" | "right";

const EIGHT: Dir[][] = [
  ["right"], ["right", "down"], ["down"], ["down", "left"], ["left"], ["left", "up"], ["up"], ["up", "right"],
];
const FOUR: Dir[][] = [["right"], ["down"], ["left"], ["up"]];

/** dx/dy är normaliserade så att 1 = kanten. */
export function directions(dx: number, dy: number, fourWay: boolean, deadzone = 0.28): Dir[] {
  if (Math.hypot(dx, dy) < deadzone) return [];
  const table = fourWay ? FOUR : EIGHT;
  const turn = Math.atan2(dy, dx) / (2 * Math.PI);
  return table[(Math.round(turn * table.length) + table.length) % table.length];
}
