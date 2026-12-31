/** Håller videobufferten så kort som möjligt och läser av anslutningens fördröjning. */
let current: RTCPeerConnection | null = null;

function minimizeBuffer(receiver: RTCRtpReceiver): void {
  const r = receiver as RTCRtpReceiver & { jitterBufferTarget?: number | null; playoutDelayHint?: number };
  try {
    if ("jitterBufferTarget" in r) r.jitterBufferTarget = 0;
    else if ("playoutDelayHint" in r) (r as { playoutDelayHint?: number }).playoutDelayHint = 0;
  } catch { /* stöds inte */ }
}

export function installRtc(): void {
  const Native = window.RTCPeerConnection;
  if (!Native) return;
  window.RTCPeerConnection = class extends Native {
    constructor(config?: RTCConfiguration) {
      super(config);
      current = this;
      this.addEventListener("track", (e) => minimizeBuffer(e.receiver));
    }
  };
}

interface Sample { delay: number; frames: number; decode: number; decoded: number }
let previous: Sample | null = null;

/** Nätverkets tur- och returtid, videobuffert och avkodning i ms sedan förra avläsningen. */
export async function readLatency(): Promise<string | null> {
  if (!current || current.connectionState !== "connected") return null;
  let rtt: number | undefined;
  let fps: number | undefined;
  let now: Sample | null = null;
  (await current.getStats()).forEach((s) => {
    if (s.type === "candidate-pair" && s.nominated && s.currentRoundTripTime !== undefined) rtt = s.currentRoundTripTime * 1000;
    if (s.type === "inbound-rtp" && s.kind === "video") {
      fps = s.framesPerSecond;
      now = { delay: s.jitterBufferDelay ?? 0, frames: s.jitterBufferEmittedCount ?? 0, decode: s.totalDecodeTime ?? 0, decoded: s.framesDecoded ?? 0 };
    }
  });
  const parts: string[] = [];
  if (rtt !== undefined) parts.push(`nätverk ${Math.round(rtt)} ms`);
  const n = now as Sample | null;
  if (n) {
    const p = previous ?? { delay: 0, frames: 0, decode: 0, decoded: 0 };
    if (n.frames > p.frames) parts.push(`buffert ${Math.round(((n.delay - p.delay) / (n.frames - p.frames)) * 1000)} ms`);
    if (n.decoded > p.decoded) parts.push(`avkodning ${Math.round(((n.decode - p.decode) / (n.decoded - p.decoded)) * 1000)} ms`);
    previous = n;
  }
  if (fps !== undefined) parts.push(`${Math.round(fps)} bilder/s`);
  return parts.length ? parts.join(", ") : null;
}
