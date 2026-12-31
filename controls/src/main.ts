import { installPointerLock, setLocked } from "./pointer-lock";
import { Overlay } from "./overlay";

const gameId = () => location.pathname.replace(/\/+$/, "") || "default";

if (navigator.maxTouchPoints > 0) {
  installPointerLock();
  let overlay: Overlay | null = null;

  document.addEventListener("fullscreenchange", () => {
    const root = document.fullscreenElement;
    const video = root?.querySelector("video");
    overlay?.destroy();
    overlay = null;
    if (root && video) {
      overlay = new Overlay(root, video, gameId());
      (screen.orientation as unknown as { lock?: (o: string) => Promise<void> })?.lock?.("landscape")?.catch(() => {});
    } else {
      setLocked(null);
    }
  });
}
