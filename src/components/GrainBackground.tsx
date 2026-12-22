import React, { useEffect, useRef } from 'react';

export const GrainBackground: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = 180;
    const h = 110;
    canvas.width = w;
    canvas.height = h;
    const img = ctx.createImageData(w, h);
    const data = img.data;

    let rafId = 0;
    let lastFrame = 0;
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const render = (now: number) => {
      if (!prefersReduced) {
        rafId = requestAnimationFrame(render);
      }
      if (now - lastFrame < 48) return; // ~20fps, ultra-lightweight
      lastFrame = now;

      const t = now * 0.00028;
      for (let y = 0; y < h; y++) {
        const ny = y / h - 0.5;
        for (let x = 0; x < w; x++) {
          const nx = x / w - 0.5;

          // Diagonal coordinate (-45 deg Raycast fluted blades)
          const diag = nx * 0.72 + ny * 0.72;
          const cross = nx * 0.72 - ny * 0.72;

          // 7 sharp-edged fluted light ribs with slow breathing drift
          const ribPhase = diag * 15.0 + Math.sin(t * 0.9) * 0.35;
          const rib = Math.pow(Math.max(0, Math.sin(ribPhase)), 1.7);

          // Elliptical radial mask so blades taper cleanly at the edges
          const mask = Math.max(0, 1 - (diag * diag * 3.8 + cross * cross * 2.2));

          // Stippled dither grain along the light falloff
          const hash = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
          const noise = (hash - Math.floor(hash)) - 0.5;

          const intensity = Math.max(0, Math.min(1, rib * mask * 0.85 + noise * 0.14 * mask));
          const lum = Math.pow(intensity, 1.35) * 62;

          const idx = (y * w + x) * 4;
          data[idx] = 5 + lum * 0.96;
          data[idx + 1] = 5 + lum * 0.96;
          data[idx + 2] = 7 + lum * 1.02;
          data[idx + 3] = 255;
        }
      }
      ctx.putImageData(img, 0, 0);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      style={{
        position: 'fixed',
        inset: 0,
        width: '100vw',
        height: '100vh',
        zIndex: 0,
        pointerEvents: 'none',
        opacity: 0.95,
      }}
    />
  );
};
