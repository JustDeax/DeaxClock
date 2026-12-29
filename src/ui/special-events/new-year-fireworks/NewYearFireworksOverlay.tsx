import { useEffect, useRef, useState } from 'react';
import {
  FireworksEngine,
  type FireworksTone,
} from './fireworksEngine';
import {
  CELEBRATION_NEW_YEAR_SCHEDULE,
  IDLE_NEW_YEAR_SCHEDULE,
  evaluateNewYearSchedule,
  type NewYearScheduleSnapshot,
} from './newYearSchedule';

export interface NewYearFireworksOverlayProps {
  readonly getNowMs?: () => number;
  readonly timeZone?: string;
  readonly tone: FireworksTone;
  readonly motionEnabled?: boolean;
  readonly forceActive?: boolean;
}

const MAX_DPR = 1.5;
const MAX_DELTA_SEC = 0.05;
const SCHEDULE_POLL_INTERVAL_MS = 15_000;
const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

function defaultGetNowMs(): number {
  return Date.now();
}

function resolveSchedule(
  getNowMs: () => number,
  timeZone: string | undefined,
  forceActive: boolean | undefined,
): NewYearScheduleSnapshot {
  if (forceActive === false) {
    return IDLE_NEW_YEAR_SCHEDULE;
  }

  const natural = evaluateNewYearSchedule(getNowMs(), timeZone);
  if (forceActive === true) {
    return natural.active ? natural : CELEBRATION_NEW_YEAR_SCHEDULE;
  }

  return natural;
}

export function NewYearFireworksOverlay({
  getNowMs = defaultGetNowMs,
  timeZone,
  tone,
  motionEnabled = true,
  forceActive,
}: NewYearFireworksOverlayProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const getNowMsRef = useRef(getNowMs);
  getNowMsRef.current = getNowMs;

  const toneRef = useRef<FireworksTone>(tone);
  toneRef.current = tone;

  const [schedule, setSchedule] = useState<NewYearScheduleSnapshot>(() =>
    resolveSchedule(getNowMs, timeZone, forceActive),
  );

  const scheduleRef = useRef<NewYearScheduleSnapshot>(schedule);
  scheduleRef.current = schedule;

  const engineRef = useRef<FireworksEngine | null>(null);

  useEffect(() => {
    const syncSchedule = (): void => {
      const next = resolveSchedule(getNowMsRef.current, timeZone, forceActive);
      setSchedule((prev) => {
        if (prev.active === next.active && prev.intensity === next.intensity) {
          return prev;
        }
        return next;
      });
    };

    syncSchedule();

    if (
      !motionEnabled ||
      forceActive !== undefined ||
      typeof window === 'undefined'
    ) {
      return;
    }

    const intervalId = window.setInterval(
      syncSchedule,
      SCHEDULE_POLL_INTERVAL_MS,
    );

    const handleVisibilityChange = (): void => {
      if (!document.hidden) {
        syncSchedule();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [timeZone, motionEnabled, forceActive]);

  useEffect(() => {
    const engine = engineRef.current;
    if (engine !== null) {
      engine.setSchedule(schedule);
    }
  }, [schedule]);

  useEffect(() => {
    const engine = engineRef.current;
    if (engine !== null) {
      engine.setTone(tone);
    }
  }, [tone]);

  const isActive = schedule.active && motionEnabled;

  useEffect(() => {
    if (!isActive || typeof window === 'undefined') {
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
    let width = Math.max(1, window.innerWidth);
    let height = Math.max(1, window.innerHeight);
    let dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
    let rafId: number | null = null;
    let lastTimeMs = 0;

    const engine = new FireworksEngine({ width, height });
    engine.setTone(toneRef.current);
    engine.setSchedule(scheduleRef.current);
    engineRef.current = engine;

    const resizeCanvas = (): void => {
      width = Math.max(1, window.innerWidth);
      height = Math.max(1, window.innerHeight);
      dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);

      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      engine.resize(width, height);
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
          engine.clear();
          clearCanvas();
        }
        return;
      }

      const dtSec =
        lastTimeMs === 0
          ? 0.016
          : Math.min(
              Math.max((timestampMs - lastTimeMs) / 1000, 0),
              MAX_DELTA_SEC,
            );
      lastTimeMs = timestampMs;

      engine.setTone(toneRef.current);
      engine.setSchedule(scheduleRef.current);
      engine.update(dtSec);
      engine.render(ctx, toneRef.current);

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
        engine.clear();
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
      engine.clear();
      clearCanvas();
      engineRef.current = null;
      window.removeEventListener('resize', resizeCanvas);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      reducedMotionQuery?.removeEventListener(
        'change',
        handleReducedMotionChange,
      );
    };
  }, [isActive]);

  if (!isActive) {
    return null;
  }

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="md-fireworks-canvas"
    />
  );
}
