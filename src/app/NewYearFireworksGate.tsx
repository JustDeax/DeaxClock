import { Suspense, lazy, useEffect, useRef, useState } from 'react';
import {
  NEW_YEAR_PREVIEW_EVENT,
  evaluateNewYearSchedule,
  type SnowfallTone,
} from '../ui';

const LazyNewYearFireworksOverlay = lazy(() =>
  import(
    '../ui/special-events/new-year-fireworks/NewYearFireworksOverlay'
  ).then((module) => ({ default: module.NewYearFireworksOverlay })),
);

export interface NewYearFireworksGateProps {
  readonly getNowMs: () => number;
  readonly timeZone: string;
  readonly tone: SnowfallTone;
}

interface GateMountState {
  readonly mounted: boolean;
  readonly initialPreviewDetail?: unknown;
}

export function NewYearFireworksGate({
  getNowMs,
  timeZone,
  tone,
}: NewYearFireworksGateProps) {
  const getNowMsRef = useRef(getNowMs);
  getNowMsRef.current = getNowMs;

  const [gateState, setGateState] = useState<GateMountState>(() => ({
    mounted: evaluateNewYearSchedule(getNowMs(), timeZone).phase !== 'idle',
  }));

  useEffect(() => {
    if (gateState.mounted || typeof window === 'undefined') {
      return;
    }

    let timeoutId: number | null = null;
    let disposed = false;

    const clearPoll = (): void => {
      if (timeoutId !== null) {
        window.clearTimeout(timeoutId);
        timeoutId = null;
      }
    };

    const checkSchedule = (): void => {
      if (disposed) {
        return;
      }
      clearPoll();

      const snap = evaluateNewYearSchedule(getNowMsRef.current(), timeZone);
      if (snap.phase !== 'idle') {
        setGateState({ mounted: true });
        return;
      }

      timeoutId = window.setTimeout(checkSchedule, Math.max(20, snap.nextPollMs));
    };

    const handleVisibilityChange = (): void => {
      if (!document.hidden) {
        checkSchedule();
      }
    };

    const handlePreviewEvent = (event: Event): void => {
      const detail: unknown =
        event instanceof CustomEvent ? event.detail : undefined;
      if (detail === false) {
        return;
      }
      clearPoll();
      setGateState({
        mounted: true,
        initialPreviewDetail: detail !== undefined ? detail : {},
      });
    };

    checkSchedule();

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener(NEW_YEAR_PREVIEW_EVENT, handlePreviewEvent);

    return () => {
      disposed = true;
      clearPoll();
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener(NEW_YEAR_PREVIEW_EVENT, handlePreviewEvent);
    };
  }, [gateState.mounted, timeZone]);

  if (!gateState.mounted) {
    return null;
  }

  return (
    <Suspense fallback={null}>
      <LazyNewYearFireworksOverlay
        getNowMs={getNowMs}
        timeZone={timeZone}
        tone={tone}
        initialPreviewDetail={gateState.initialPreviewDetail}
      />
    </Suspense>
  );
}
