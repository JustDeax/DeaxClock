import { useEffect, useRef } from 'react';

export type SnowfallTone = 'light' | 'dark' | 'amoled';

export interface SnowfallOverlayProps {
  readonly enabled: boolean;
  readonly tone: SnowfallTone;
}

interface Snowflake {
  x: number;
  y: number;
  radius: number;
  speedY: number;
  swayAmp: number;
  swayFreq: number;
  phase: number;
  alpha: number;
}

const MAX_DPR = 1.5;
const MAX_DELTA_SEC = 0.05;
const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

function computeFlakeCount(width: number, height: number): number {
  const area = Math.max(1, width * height);
  if (width < 768) {
    return Math.max(30, Math.min(45, Math.round(area / 9_500)));
  }
  return Math.max(60, Math.min(85, Math.round(area / 23_000)));
}

function createFlake(
  width: number,
  height: number,
  spawnAnywhere: boolean,
): Snowflake {
  const depth = Math.random(); // 0 = far/small, 1 = near/larger
  const radius = 1.2 + depth * 2.6; // 1.2px .. 3.8px
  return {
    x: Math.random() * width,
    y: spawnAnywhere ? Math.random() * height : -radius - Math.random() * 24,
    radius,
    speedY: 18 + depth * 36,
    swayAmp: 8 + (1 - depth * 0.4) * 18,
    swayFreq: 0.45 + Math.random() * 0.75,
    phase: Math.random() * Math.PI * 2,
    alpha: 0.28 + depth * 0.52,
  };
}

function resetFlakeToTop(flake: Snowflake, width: number): void {
  const depth = Math.random();
  flake.radius = 1.2 + depth * 2.6;
  flake.x = Math.random() * width;
  flake.y = -flake.radius - Math.random() * 16;
  flake.speedY = 18 + depth * 36;
  flake.swayAmp = 8 + (1 - depth * 0.4) * 18;
  flake.swayFreq = 0.45 + Math.random() * 0.75;
  flake.phase = Math.random() * Math.PI * 2;
  flake.alpha = 0.28 + depth * 0.52;
}

function resolveFlakeFill(tone: SnowfallTone): string {
  return tone === 'light' ? '#7898C4' : '#FFFFFF';
}

export function SnowfallOverlay({ enabled, tone }: SnowfallOverlayProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const toneRef = useRef<SnowfallTone>(tone);
  toneRef.current = tone;

  useEffect(() => {
    if (!enabled || typeof window === 'undefined') {
      return;
    }

    const canvas = canvasRef.current;
    if (canvas === null) {
      return;
    }

    const ctx = canvas.getContext('2d');
    if (ctx === null) {
      return;
    }

    const reducedMotionQuery =
      typeof window.matchMedia === 'function'
        ? window.matchMedia(REDUCED_MOTION_QUERY)
        : null;

    let isReducedMotion = reducedMotionQuery?.matches ?? false;
    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
    let flakes: Snowflake[] = [];
    let rafId: number | null = null;
    let lastTimeMs = 0;
    let elapsedSec = 0;

    const resizeCanvas = (): void => {
      width = Math.max(1, window.innerWidth);
      height = Math.max(1, window.innerHeight);
      dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);

      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const targetCount = computeFlakeCount(width, height);
      if (flakes.length < targetCount) {
        for (let i = flakes.length; i < targetCount; i += 1) {
          flakes.push(createFlake(width, height, true));
        }
      } else if (flakes.length > targetCount) {
        flakes.length = targetCount;
      }

      for (let i = 0; i < flakes.length; i += 1) {
        const flake = flakes[i];
        if (flake !== undefined) {
          if (flake.x > width) {
            flake.x = Math.random() * width;
          }
          if (flake.y > height) {
            flake.y = Math.random() * height;
          }
        }
      }
    };

    const clearCanvas = (): void => {
      ctx.clearRect(0, 0, width, height);
    };

    const stopLoop = (): void => {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
      lastTimeMs = 0;
    };

    const frame = (timestampMs: number): void => {
      if (document.hidden || isReducedMotion) {
        stopLoop();
        if (isReducedMotion) {
          clearCanvas();
        }
        return;
      }

      const dt =
        lastTimeMs === 0
          ? 0.016
          : Math.min(Math.max((timestampMs - lastTimeMs) / 1000, 0), MAX_DELTA_SEC);
      lastTimeMs = timestampMs;
      elapsedSec += dt;

      ctx.clearRect(0, 0, width, height);
      const activeTone = toneRef.current;
      const alphaScale = activeTone === 'light' ? 0.85 : 0.92;
      ctx.fillStyle = resolveFlakeFill(activeTone);

      const len = flakes.length;
      for (let i = 0; i < len; i += 1) {
        const flake = flakes[i];
        if (flake === undefined) {
          continue;
        }

        flake.y += flake.speedY * dt;
        flake.x +=
          Math.sin(elapsedSec * flake.swayFreq + flake.phase) *
          flake.swayAmp *
          dt;

        if (flake.y - flake.radius > height) {
          resetFlakeToTop(flake, width);
        } else if (flake.x < -flake.radius * 2) {
          flake.x = width + flake.radius;
        } else if (flake.x > width + flake.radius * 2) {
          flake.x = -flake.radius;
        }

        ctx.globalAlpha = flake.alpha * alphaScale;
        ctx.beginPath();
        ctx.arc(flake.x, flake.y, flake.radius, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.globalAlpha = 1;
      rafId = window.requestAnimationFrame(frame);
    };

    const startLoop = (): void => {
      if (rafId !== null || document.hidden || isReducedMotion) {
        return;
      }
      lastTimeMs = 0;
      rafId = window.requestAnimationFrame(frame);
    };

    const handleVisibilityChange = (): void => {
      if (document.hidden) {
        stopLoop();
      } else {
        startLoop();
      }
    };

    const handleReducedMotionChange = (event: MediaQueryListEvent): void => {
      isReducedMotion = event.matches;
      if (isReducedMotion) {
        stopLoop();
        clearCanvas();
      } else {
        startLoop();
      }
    };

    resizeCanvas();
    if (!isReducedMotion && !document.hidden) {
      startLoop();
    }

    window.addEventListener('resize', resizeCanvas, { passive: true });
    document.addEventListener('visibilitychange', handleVisibilityChange);
    reducedMotionQuery?.addEventListener('change', handleReducedMotionChange);

    return () => {
      stopLoop();
      clearCanvas();
      window.removeEventListener('resize', resizeCanvas);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      reducedMotionQuery?.removeEventListener(
        'change',
        handleReducedMotionChange,
      );
      flakes = [];
    };
  }, [enabled]);

  if (!enabled) {
    return null;
  }

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="md-snowfall-canvas"
    />
  );
}
