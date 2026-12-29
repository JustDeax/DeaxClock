import { useEffect, useRef, useState } from 'react';
import { FireworksEngine, type FireworksTone } from './fireworksEngine';
import {
  AMBIENT_NEW_YEAR_SCHEDULE,
  CLIMAX_NEW_YEAR_SCHEDULE,
  IDLE_NEW_YEAR_SCHEDULE,
  INTENSE_NEW_YEAR_SCHEDULE,
  NEW_YEAR_PREVIEW_EVENT,
  evaluateNewYearSchedule,
  type NewYearFireworksPhase,
  type NewYearScheduleSnapshot,
} from './newYearSchedule';

export { NEW_YEAR_PREVIEW_EVENT };

export type ForcedNewYearFireworksPhase = Exclude<
  NewYearFireworksPhase,
  'idle' | 'standby'
>;

export interface NewYearFireworksOverlayProps {
  readonly getNowMs?: () => number;
  readonly timeZone?: string;
  readonly tone: FireworksTone;
  readonly forcePhase?: ForcedNewYearFireworksPhase | boolean;
  readonly initialPreviewDetail?: unknown;
}

interface PreviewClockAnchor {
  readonly baseTimestampMs: number;
  readonly startedAtPerfMs: number;
}

interface CanvasLoopController {
  readonly syncActivity: () => void;
}

const MAX_DPR = 1.5;
const MAX_DELTA_SEC = 0.05;
const PREVIEW_MIDNIGHT_UTC_MS = Date.UTC(2027, 0, 1, 0, 0, 0);
const PREVIEW_END_UTC_MS = Date.UTC(2027, 0, 1, 0, 5, 0);

function defaultGetNowMs(): number {
  return Date.now();
}

function getForcedSchedule(
  forcePhase: ForcedNewYearFireworksPhase | boolean,
): NewYearScheduleSnapshot {
  if (forcePhase === false) {
    return IDLE_NEW_YEAR_SCHEDULE;
  }
  if (forcePhase === true || forcePhase === 'climax') {
    return CLIMAX_NEW_YEAR_SCHEDULE;
  }
  if (forcePhase === 'intense') {
    return INTENSE_NEW_YEAR_SCHEDULE;
  }
  return AMBIENT_NEW_YEAR_SCHEDULE;
}

function parsePreviewOffsetSec(detail: unknown): number {
  if (typeof detail === 'object' && detail !== null && 'offsetSec' in detail) {
    const candidate = (detail as { readonly offsetSec?: unknown }).offsetSec;
    if (typeof candidate === 'number' && Number.isFinite(candidate)) {
      return candidate;
    }
  }
  return 0;
}

export function NewYearFireworksOverlay({
  getNowMs = defaultGetNowMs,
  timeZone,
  tone,
  forcePhase,
  initialPreviewDetail,
}: NewYearFireworksOverlayProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const getNowMsRef = useRef(getNowMs);
  getNowMsRef.current = getNowMs;

  const toneRef = useRef<FireworksTone>(tone);
  toneRef.current = tone;

  const previewRef = useRef<PreviewClockAnchor | null>(null);
  const initialPreviewAppliedRef = useRef(false);
  if (
    !initialPreviewAppliedRef.current &&
    forcePhase === undefined &&
    initialPreviewDetail !== undefined &&
    initialPreviewDetail !== false
  ) {
    initialPreviewAppliedRef.current = true;
    const offsetSec = parsePreviewOffsetSec(initialPreviewDetail);
    previewRef.current = {
      baseTimestampMs: PREVIEW_MIDNIGHT_UTC_MS + offsetSec * 1000,
      startedAtPerfMs:
        typeof performance !== 'undefined' ? performance.now() : 0,
    };
  }

  const engineRef = useRef<FireworksEngine | null>(null);
  const loopControllerRef = useRef<CanvasLoopController | null>(null);

  const [schedule, setSchedule] = useState<NewYearScheduleSnapshot>(() => {
    if (forcePhase !== undefined) {
      return getForcedSchedule(forcePhase);
    }
    if (previewRef.current !== null) {
      return evaluateNewYearSchedule(previewRef.current.baseTimestampMs, 'UTC');
    }
    return evaluateNewYearSchedule(getNowMs(), timeZone);
  });
  const [isDraining, setIsDraining] = useState(false);

  const scheduleRef = useRef<NewYearScheduleSnapshot>(schedule);
  scheduleRef.current = schedule;

  const isDrainingRef = useRef(isDraining);
  isDrainingRef.current = isDraining;

  useEffect(() => {
    let timeoutId: number | null = null;
    let disposed = false;

    const clearScheduledPoll = (): void => {
      if (timeoutId !== null) {
        window.clearTimeout(timeoutId);
        timeoutId = null;
      }
    };

    const computeNextSchedule = (): NewYearScheduleSnapshot => {
      if (forcePhase !== undefined) {
        return getForcedSchedule(forcePhase);
      }

      const preview = previewRef.current;
      if (preview !== null) {
        const elapsedMs = performance.now() - preview.startedAtPerfMs;
        const virtualNowMs = preview.baseTimestampMs + elapsedMs;
        if (virtualNowMs >= PREVIEW_END_UTC_MS) {
          previewRef.current = null;
        } else {
          return evaluateNewYearSchedule(virtualNowMs, 'UTC');
        }
      }

      return evaluateNewYearSchedule(getNowMsRef.current(), timeZone);
    };

    const syncSchedule = (): void => {
      if (disposed) {
        return;
      }
      clearScheduledPoll();

      const prev = scheduleRef.current;
      const next = computeNextSchedule();
      scheduleRef.current = next;

      if (next.active) {
        if (isDrainingRef.current) {
          isDrainingRef.current = false;
          setIsDraining(false);
        }
      } else if (prev.active && forcePhase !== false) {
        const engine = engineRef.current;
        const shouldDrain =
          typeof document !== 'undefined' &&
          !document.hidden &&
          engine !== null &&
          engine.hasActiveEntities();

        if (shouldDrain) {
          isDrainingRef.current = true;
          setIsDraining(true);
        } else if (isDrainingRef.current) {
          isDrainingRef.current = false;
          setIsDraining(false);
        }
      } else if (forcePhase === false && isDrainingRef.current) {
        isDrainingRef.current = false;
        setIsDraining(false);
      }

      setSchedule((current) => {
        if (
          current.active === next.active &&
          current.standby === next.standby &&
          current.phase === next.phase &&
          current.nextPollMs === next.nextPollMs
        ) {
          return current;
        }
        return next;
      });

      loopControllerRef.current?.syncActivity();

      if (forcePhase === undefined && typeof window !== 'undefined') {
        const pollDelayMs = Math.max(20, next.nextPollMs);
        timeoutId = window.setTimeout(syncSchedule, pollDelayMs);
      }
    };

    syncSchedule();

    if (typeof window === 'undefined') {
      return () => {
        disposed = true;
      };
    }

    const handleVisibilityChange = (): void => {
      if (!document.hidden) {
        syncSchedule();
      }
    };

    const handlePreviewEvent = (event: Event): void => {
      if (forcePhase !== undefined) {
        return;
      }

      const detail: unknown =
        event instanceof CustomEvent ? event.detail : undefined;

      if (detail === false) {
        previewRef.current = null;
        syncSchedule();
        return;
      }

      const offsetSec = parsePreviewOffsetSec(detail);
      previewRef.current = {
        baseTimestampMs: PREVIEW_MIDNIGHT_UTC_MS + offsetSec * 1000,
        startedAtPerfMs: performance.now(),
      };
      engineRef.current?.resetSession();
      syncSchedule();
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener(NEW_YEAR_PREVIEW_EVENT, handlePreviewEvent);

    return () => {
      disposed = true;
      clearScheduledPoll();
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener(NEW_YEAR_PREVIEW_EVENT, handlePreviewEvent);
    };
  }, [timeZone, forcePhase]);

  useEffect(() => {
    const engine = engineRef.current;
    if (engine !== null) {
      engine.setTone(tone);
    }
  }, [tone]);

  useEffect(() => {
    loopControllerRef.current?.syncActivity();
  }, [schedule, isDraining]);

  const shouldMountCanvas = schedule.standby || schedule.active || isDraining;

  useEffect(() => {
    if (!shouldMountCanvas || typeof window === 'undefined') {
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

    let width = Math.max(1, window.innerWidth);
    let height = Math.max(1, window.innerHeight);
    let dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
    let rafId: number | null = null;
    let lastTimeMs = 0;

    const reducedMotionQuery =
      typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-reduced-motion: reduce)')
        : null;

    const hardwareConcurrency =
      typeof navigator !== 'undefined'
        ? navigator.hardwareConcurrency
        : undefined;

    const engine = new FireworksEngine({
      width,
      height,
      hardwareConcurrency,
      gentleMode: reducedMotionQuery?.matches ?? false,
    });
    engine.setTone(toneRef.current);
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

    const finishDraining = (): void => {
      stopLoop();
      clearCanvas();
      if (isDrainingRef.current) {
        isDrainingRef.current = false;
        setIsDraining(false);
      }
    };

    const frame = (timestampMs: number): void => {
      if (document.hidden) {
        stopLoop();
        return;
      }

      const currentSchedule = scheduleRef.current;
      const allowSpawn = currentSchedule.active;
      const shouldContinue = allowSpawn || isDrainingRef.current;

      if (!shouldContinue) {
        stopLoop();
        clearCanvas();
        return;
      }

      let dtSec = 0.016;
      if (lastTimeMs !== 0) {
        const rawFrameMs = timestampMs - lastTimeMs;
        engine.recordFrameDurationMs(rawFrameMs);
        dtSec = Math.min(Math.max(rawFrameMs / 1000, 0), MAX_DELTA_SEC);
      }
      lastTimeMs = timestampMs;

      engine.setTone(toneRef.current);
      engine.setSchedule(currentSchedule);
      engine.update(dtSec, allowSpawn);
      engine.render(ctx, toneRef.current);

      if (!allowSpawn && !engine.hasActiveEntities()) {
        finishDraining();
        return;
      }

      rafId = window.requestAnimationFrame(frame);
    };

    const startLoop = (renderImmediateFrame: boolean): void => {
      if (document.hidden) {
        return;
      }
      if (renderImmediateFrame) {
        engine.render(ctx, toneRef.current);
      }
      if (rafId !== null) {
        return;
      }
      lastTimeMs = 0;
      rafId = window.requestAnimationFrame(frame);
    };

    const syncActivity = (): void => {
      const currentSchedule = scheduleRef.current;
      engine.setTone(toneRef.current);
      engine.setSchedule(currentSchedule);

      if (currentSchedule.active) {
        startLoop(rafId === null);
        return;
      }

      if (isDrainingRef.current) {
        if (!engine.hasActiveEntities() || document.hidden) {
          finishDraining();
          return;
        }
        startLoop(false);
        return;
      }

      // Standby or idle with no draining entities: keep canvas clean and 0 RAF
      stopLoop();
      clearCanvas();
    };

    const handleVisibilityChange = (): void => {
      if (document.hidden) {
        stopLoop();
      } else {
        syncActivity();
      }
    };

    const handleReducedMotionChange = (event: MediaQueryListEvent): void => {
      engine.setGentleMode(event.matches);
    };

    resizeCanvas();
    loopControllerRef.current = { syncActivity };
    syncActivity();

    window.addEventListener('resize', resizeCanvas, { passive: true });
    document.addEventListener('visibilitychange', handleVisibilityChange);
    if (
      reducedMotionQuery !== null &&
      typeof reducedMotionQuery.addEventListener === 'function'
    ) {
      reducedMotionQuery.addEventListener('change', handleReducedMotionChange);
    }

    return () => {
      stopLoop();
      loopControllerRef.current = null;
      engine.clear();
      clearCanvas();
      engineRef.current = null;
      window.removeEventListener('resize', resizeCanvas);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      if (
        reducedMotionQuery !== null &&
        typeof reducedMotionQuery.removeEventListener === 'function'
      ) {
        reducedMotionQuery.removeEventListener(
          'change',
          handleReducedMotionChange,
        );
      }
    };
  }, [shouldMountCanvas]);

  if (!shouldMountCanvas) {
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
