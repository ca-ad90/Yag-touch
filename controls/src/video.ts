import { keyFor } from "./keys";
import { isLocked } from "./pointer-lock";
import type { Target } from "./target";

/** Skickar syntetiska händelser till videoelementet, där yag.im:s remote-controller lyssnar. */
export function videoTarget(video: HTMLVideoElement): Target {
  const mouse = (type: string, clientX: number, clientY: number, button = 0, movementX = 0, movementY = 0) =>
    video.dispatchEvent(new MouseEvent(type, { clientX, clientY, button, movementX, movementY, cancelable: true }));
  const bounds = () => {
    const r = video.getBoundingClientRect();
    const { videoWidth: vw, videoHeight: vh } = video;
    const scale = vw && vh ? Math.min(r.width / vw, r.height / vh) : 0;
    const width = scale ? vw * scale : r.width, height = scale ? vh * scale : r.height;
    return { left: r.left + (r.width - width) / 2, top: r.top + (r.height - height) / 2, width, height };
  };
  return {
    bounds,
    relative: isLocked,
    move: (x, y) => { mouse("mousemove", x, y); },
    moveBy: (dx, dy) => {
      const b = bounds();
      mouse("mousemove", b.left + b.width / 2, b.top + b.height / 2, 0, dx, dy);
    },
    button: (button, down, x, y) => { mouse(down ? "mousedown" : "mouseup", x, y, button); },
    wheel: (direction, clientX, clientY) => {
      video.dispatchEvent(new WheelEvent("wheel", { deltaY: direction * 100, clientX, clientY, cancelable: true }));
    },
    key: (code, down) => {
      video.dispatchEvent(new KeyboardEvent(down ? "keydown" : "keyup", { key: keyFor(code), code, cancelable: true }));
    },
  };
}
