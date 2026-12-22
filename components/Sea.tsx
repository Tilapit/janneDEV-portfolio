"use client";

import { useEffect, useRef, useState } from "react";

/**
 * The hero backdrop: a night sea with the initials J and L afloat in it.
 * The still poster shows first, and stays if WebGL is missing or the
 * visitor has asked their device to save data.
 */
export default function Sea() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [live, setLive] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const connection = (navigator as Navigator & { connection?: { saveData?: boolean } })
      .connection;
    if (connection?.saveData) return;

    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let cancelled = false;
    let dispose: (() => void) | undefined;

    const start = async () => {
      try {
        const { createSea } = await import("./sea/createSea");
        if (cancelled) return;
        dispose = createSea(canvas, {
          still,
          onReady: () => setLive(true),
          onLost: () => setLive(false),
        }).dispose;
      } catch {
        // No WebGL: the poster stays.
      }
    };

    // Let the text paint first; the sea is decoration.
    const idle = window.requestIdleCallback
      ? window.requestIdleCallback(start, { timeout: 1200 })
      : window.setTimeout(start, 200);

    return () => {
      cancelled = true;
      if (window.cancelIdleCallback) window.cancelIdleCallback(idle);
      else window.clearTimeout(idle);
      dispose?.();
    };
  }, []);

  return (
    <div
      className="sea"
      role="img"
      aria-label="A heavy sea at night under a cold moon and torn cloud. The initials J and L, in dark brushed metal, ride the swell. The water ripples under the cursor."
    >
      <canvas ref={canvasRef} className={live ? "is-live" : undefined} aria-hidden="true" />
    </div>
  );
}
