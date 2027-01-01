import { videoTarget } from "./video";
import { installPointerLock, setLocked } from "./pointer-lock";
import { Overlay } from "./overlay";
import { installRtc, readLatency } from "./rtc";

const gameId = () => location.pathname.replace(/\/+$/, "") || "default";

if (navigator.maxTouchPoints > 0) {
  installPointerLock();
  installRtc();
  let overlay: Overlay | null = null;

  document.addEventListener("fullscreenchange", () => {
    const root = document.fullscreenElement;
    const video = root?.querySelector("video");
    overlay?.destroy();
    overlay = null;
    if (root && video) {
      overlay = new Overlay(root, {
        createTarget: () => videoTarget(video),
        menuKeys: ["ControlLeft", "KeyP"],
        extraKeys: [],
        menuAction: { text: "Avsluta helskärm", run: () => void document.exitFullscreen() },
        marker: true,
        latency: readLatency,
      }, gameId());
      (screen.orientation as unknown as { lock?: (o: string) => Promise<void> })?.lock?.("landscape")?.catch(() => {});
    } else {
      setLocked(null);
    }
  });
}
