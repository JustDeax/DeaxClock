import { describe, expect, it, vi } from 'vitest';
import {
  FireworksEngine,
  type FireworksTone,
  type ShellKind,
} from '../fireworksEngine';
import {
  AMBIENT_NEW_YEAR_SCHEDULE,
  CLIMAX_NEW_YEAR_SCHEDULE,
  IDLE_NEW_YEAR_SCHEDULE,
  INTENSE_NEW_YEAR_SCHEDULE,
  STANDBY_NEW_YEAR_SCHEDULE,
  evaluateNewYearSchedule,
} from '../newYearSchedule';

function createDeterministicRandom(seed = 123456789): () => number {
  let state = seed >>> 0;
  return () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

interface MockCanvasContextTracker {
  readonly ctx: CanvasRenderingContext2D;
  readonly compositeHistory: GlobalCompositeOperation[];
  readonly clearRectCalls: number;
  readonly fillRectCalls: number;
  readonly radialGradientCalls: number;
  readonly arcCalls: number;
  readonly strokeCalls: number;
}

function createMockCanvasContext(): MockCanvasContextTracker {
  const compositeHistory: GlobalCompositeOperation[] = [];
  let currentComposite: GlobalCompositeOperation = 'source-over';
  let clearRectCalls = 0;
  let fillRectCalls = 0;
  let radialGradientCalls = 0;
  let arcCalls = 0;
  let strokeCalls = 0;

  const mockGradient: CanvasGradient = {
    addColorStop: vi.fn(),
  };

  const mockCtx = {
    get globalCompositeOperation(): GlobalCompositeOperation {
      return currentComposite;
    },
    set globalCompositeOperation(value: GlobalCompositeOperation) {
      currentComposite = value;
      compositeHistory.push(value);
    },
    globalAlpha: 1,
    fillStyle: '#000000' as string | CanvasGradient | CanvasPattern,
    strokeStyle: '#000000' as string | CanvasGradient | CanvasPattern,
    lineWidth: 1,
    lineCap: 'butt' as CanvasLineCap,
    lineJoin: 'miter' as CanvasLineJoin,
    clearRect: vi.fn(() => {
      clearRectCalls += 1;
    }),
    fillRect: vi.fn(() => {
      fillRectCalls += 1;
    }),
    createRadialGradient: vi.fn(() => {
      radialGradientCalls += 1;
      return mockGradient;
    }),
    beginPath: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    arc: vi.fn(() => {
      arcCalls += 1;
    }),
    fill: vi.fn(),
    stroke: vi.fn(() => {
      strokeCalls += 1;
    }),
  };

  return {
    ctx: mockCtx as unknown as CanvasRenderingContext2D,
    compositeHistory,
    get clearRectCalls() {
      return clearRectCalls;
    },
    get fillRectCalls() {
      return fillRectCalls;
    },
    get radialGradientCalls() {
      return radialGradientCalls;
    },
    get arcCalls() {
      return arcCalls;
    },
    get strokeCalls() {
      return strokeCalls;
    },
  };
}

describe('evaluateNewYearSchedule', () => {
  it('stays completely inactive before 00:00 with 60s idle polling far from midnight, faster near-window polling, and standby in the final 5 seconds of Dec 31', () => {
    const dec31_2200 = Date.UTC(2026, 11, 31, 22, 0, 0);
    const dec31_2354_59 = Date.UTC(2026, 11, 31, 23, 54, 59);
    const dec31_2355 = Date.UTC(2026, 11, 31, 23, 55, 0);
    const dec31_2357_59 = Date.UTC(2026, 11, 31, 23, 57, 59);
    const dec31_2359_50 = Date.UTC(2026, 11, 31, 23, 59, 50);
    const dec31_2359_55 = Date.UTC(2026, 11, 31, 23, 59, 55);
    const dec31_2359_56 = Date.UTC(2026, 11, 31, 23, 59, 56);
    const dec31_2359_59_999 = Date.UTC(2026, 11, 31, 23, 59, 59, 999);

    expect(IDLE_NEW_YEAR_SCHEDULE.nextPollMs).toBe(60_000);
    expect(evaluateNewYearSchedule(dec31_2200, 'UTC')).toEqual(
      IDLE_NEW_YEAR_SCHEDULE,
    );
    expect(evaluateNewYearSchedule(dec31_2354_59, 'UTC')).toEqual(
      IDLE_NEW_YEAR_SCHEDULE,
    );

    for (const nearWindowTs of [dec31_2355, dec31_2357_59]) {
      const nearWindow = evaluateNewYearSchedule(nearWindowTs, 'UTC');
      expect(nearWindow.active).toBe(false);
      expect(nearWindow.standby).toBe(false);
      expect(nearWindow.phase).toBe('idle');
      expect(nearWindow.nextPollMs).toBe(1_500);
    }

    const nearMidnight = evaluateNewYearSchedule(dec31_2359_50, 'UTC');
    expect(nearMidnight.active).toBe(false);
    expect(nearMidnight.standby).toBe(false);
    expect(nearMidnight.phase).toBe('idle');
    expect(nearMidnight.nextPollMs).toBe(250);

    for (const standbyTs of [
      dec31_2359_55,
      dec31_2359_56,
      dec31_2359_59_999,
    ]) {
      const snapshot = evaluateNewYearSchedule(standbyTs, 'UTC');
      expect(snapshot).toEqual(STANDBY_NEW_YEAR_SCHEDULE);
      expect(snapshot.active).toBe(false);
      expect(snapshot.standby).toBe(true);
      expect(snapshot.phase).toBe('standby');
      expect(snapshot.nextPollMs).toBe(40);
    }
  });

  it('evaluates climax (0..3.0s), intense (3.0..18.0s), ambient (18.0..300s), and idle (>= 00:05:00)', () => {
    const jan01_0000_000 = Date.UTC(2027, 0, 1, 0, 0, 0, 0);
    const jan01_0001_500 = Date.UTC(2027, 0, 1, 0, 0, 1, 500);
    const jan01_0002_999 = Date.UTC(2027, 0, 1, 0, 0, 2, 999);
    const jan01_0003_000 = Date.UTC(2027, 0, 1, 0, 0, 3, 0);
    const jan01_0017_999 = Date.UTC(2027, 0, 1, 0, 0, 17, 999);
    const jan01_0018_000 = Date.UTC(2027, 0, 1, 0, 0, 18, 0);
    const jan01_0230_000 = Date.UTC(2027, 0, 1, 0, 2, 30, 0);
    const jan01_0459_999 = Date.UTC(2027, 0, 1, 0, 4, 59, 999);
    const jan01_0500_000 = Date.UTC(2027, 0, 1, 0, 5, 0, 0);
    const jan01_0501_000 = Date.UTC(2027, 0, 1, 0, 5, 1, 0);

    const climaxStart = evaluateNewYearSchedule(jan01_0000_000, 'UTC');
    expect(climaxStart.active).toBe(true);
    expect(climaxStart.standby).toBe(false);
    expect(climaxStart.phase).toBe('climax');
    expect(climaxStart.elapsedSinceMidnightSec).toBe(0);
    expect(climaxStart.nextPollMs).toBe(80);
    expect(climaxStart.maxConcurrentRockets).toBe(12);

    const climaxMid = evaluateNewYearSchedule(jan01_0001_500, 'UTC');
    expect(climaxMid.active).toBe(true);
    expect(climaxMid.phase).toBe('climax');
    expect(climaxMid.elapsedSinceMidnightSec).toBeCloseTo(1.5, 3);

    const climaxEnd = evaluateNewYearSchedule(jan01_0002_999, 'UTC');
    expect(climaxEnd.phase).toBe('climax');
    expect(climaxEnd.elapsedSinceMidnightSec).toBeCloseTo(2.999, 3);

    const intenseStart = evaluateNewYearSchedule(jan01_0003_000, 'UTC');
    expect(intenseStart.active).toBe(true);
    expect(intenseStart.phase).toBe('intense');
    expect(intenseStart.elapsedSinceMidnightSec).toBeCloseTo(3.0, 3);
    expect(intenseStart.nextPollMs).toBe(200);
    expect(intenseStart.maxConcurrentRockets).toBe(9);

    expect(evaluateNewYearSchedule(jan01_0017_999, 'UTC').phase).toBe(
      'intense',
    );

    const ambientStart = evaluateNewYearSchedule(jan01_0018_000, 'UTC');
    expect(ambientStart.active).toBe(true);
    expect(ambientStart.phase).toBe('ambient');
    expect(ambientStart.elapsedSinceMidnightSec).toBeCloseTo(18.0, 3);
    expect(ambientStart.nextPollMs).toBe(500);
    expect(ambientStart.maxConcurrentRockets).toBe(3);

    expect(evaluateNewYearSchedule(jan01_0230_000, 'UTC').phase).toBe(
      'ambient',
    );
    expect(evaluateNewYearSchedule(jan01_0459_999, 'UTC').phase).toBe(
      'ambient',
    );

    expect(evaluateNewYearSchedule(jan01_0500_000, 'UTC')).toEqual(
      IDLE_NEW_YEAR_SCHEDULE,
    );
    expect(evaluateNewYearSchedule(jan01_0501_000, 'UTC')).toEqual(
      IDLE_NEW_YEAR_SCHEDULE,
    );
  });

  it('stays idle on regular dates throughout the year', () => {
    const midYearDates = [
      Date.UTC(2026, 2, 15, 23, 59, 58),
      Date.UTC(2026, 6, 1, 0, 0, 1),
      Date.UTC(2026, 9, 31, 22, 30, 0),
      Date.UTC(2026, 11, 30, 23, 59, 58),
      Date.UTC(2027, 0, 2, 0, 0, 0),
    ];

    for (const timestamp of midYearDates) {
      const snapshot = evaluateNewYearSchedule(timestamp, 'UTC');
      expect(snapshot.active).toBe(false);
      expect(snapshot.standby).toBe(false);
      expect(snapshot.phase).toBe('idle');
      expect(snapshot.maxConcurrentRockets).toBe(0);
      expect(snapshot.nextPollMs).toBe(60_000);
    }
  });

  it('respects explicit IANA time zones such as Asia/Tashkent (UTC+5)', () => {
    // 2026-12-31 18:59:57 UTC === 2026-12-31 23:59:57 Asia/Tashkent
    const tashkentStandby = Date.UTC(2026, 11, 31, 18, 59, 57);
    expect(evaluateNewYearSchedule(tashkentStandby, 'UTC').phase).toBe('idle');
    expect(evaluateNewYearSchedule(tashkentStandby, 'Asia/Tashkent')).toEqual(
      STANDBY_NEW_YEAR_SCHEDULE,
    );

    // 2026-12-31 19:00:00 UTC === 2027-01-01 00:00:00 Asia/Tashkent
    const tashkentMidnight = Date.UTC(2026, 11, 31, 19, 0, 0);
    expect(evaluateNewYearSchedule(tashkentMidnight, 'UTC').active).toBe(false);
    const tashkentClimax = evaluateNewYearSchedule(
      tashkentMidnight,
      'Asia/Tashkent',
    );
    expect(tashkentClimax.active).toBe(true);
    expect(tashkentClimax.phase).toBe('climax');
    expect(tashkentClimax.elapsedSinceMidnightSec).toBe(0);

    // 2026-12-31 19:00:10 UTC === 2027-01-01 00:00:10 Asia/Tashkent
    const tashkentIntense = Date.UTC(2026, 11, 31, 19, 0, 10);
    expect(
      evaluateNewYearSchedule(tashkentIntense, 'Asia/Tashkent').phase,
    ).toBe('intense');

    // 2026-12-31 19:05:00 UTC === 2027-01-01 00:05:00 Asia/Tashkent
    const tashkentEnd = Date.UTC(2026, 11, 31, 19, 5, 0);
    expect(evaluateNewYearSchedule(tashkentEnd, 'Asia/Tashkent')).toEqual(
      IDLE_NEW_YEAR_SCHEDULE,
    );
  });

  it('falls back safely when timeZone is invalid or omitted and guards non-finite timestamps', () => {
    expect(evaluateNewYearSchedule(Number.NaN, 'UTC')).toEqual(
      IDLE_NEW_YEAR_SCHEDULE,
    );

    const localMidnight = new Date(2027, 0, 1, 0, 0, 1, 200).getTime();
    const localSnapshot = evaluateNewYearSchedule(localMidnight);
    const fallbackSnapshot = evaluateNewYearSchedule(
      localMidnight,
      'Invalid/TimeZone',
    );

    expect(localSnapshot.active).toBe(true);
    expect(localSnapshot.phase).toBe('climax');
    expect(fallbackSnapshot).toEqual(localSnapshot);
  });
});

describe('FireworksEngine', () => {
  it('fires an instant panoramic climax burst with queued cascade and decaying screen flash at 00:00', () => {
    const engine = new FireworksEngine({
      width: 1280,
      height: 720,
      random: createDeterministicRandom(42),
    });

    engine.setSchedule(STANDBY_NEW_YEAR_SCHEDULE);
    expect(engine.hasActiveEntities()).toBe(false);

    // Entering climax detonates immediately without waiting for rockets to ascend
    engine.setSchedule(CLIMAX_NEW_YEAR_SCHEDULE);
    const instantStats = engine.getStats();

    expect(instantStats.particles).toBeGreaterThan(600);
    expect(instantStats.flashes).toBeGreaterThanOrEqual(15);
    expect(instantStats.pendingBursts).toBeGreaterThanOrEqual(9);
    expect(instantStats.screenFlashAlpha).toBeGreaterThan(0);

    // Calling setSchedule repeatedly inside climax must not duplicate the opening mega-volley
    const particlesBeforeRepeat = instantStats.particles;
    engine.setSchedule({
      ...CLIMAX_NEW_YEAR_SCHEDULE,
      elapsedSinceMidnightSec: 0.4,
    });
    expect(engine.getStats().particles).toBe(particlesBeforeRepeat);

    // Advance 45ms to optical flash peak
    engine.update(0.045, true);
    const peakFlashAlpha = engine.getStats().screenFlashAlpha;
    expect(peakFlashAlpha).toBeGreaterThan(instantStats.screenFlashAlpha);
    expect(peakFlashAlpha).toBeGreaterThan(0.8);

    // Advance 0.6s so cascade bursts have fired
    for (let step = 0; step < 36; step += 1) {
      engine.update(1 / 60, true);
    }
    expect(engine.getStats().pendingBursts).toBe(0);

    // Stop spawning and advance ~1.4s so screen flash decays completely to 0
    for (let step = 0; step < 90; step += 1) {
      engine.update(1 / 60, false);
    }
    expect(engine.getStats().screenFlashAlpha).toBe(0);
  });

  it('maintains descending activity density across climax > intense > ambient', () => {
    const measurePhasePeakParticles = (
      schedule: typeof CLIMAX_NEW_YEAR_SCHEDULE,
      steps: number,
    ): number => {
      const engine = new FireworksEngine({
        width: 1280,
        height: 720,
        random: createDeterministicRandom(77),
      });
      engine.setSchedule(schedule);

      let sumParticles = 0;
      for (let step = 0; step < steps; step += 1) {
        engine.update(1 / 60, true);
        sumParticles += engine.getStats().particles;
      }
      return sumParticles / steps;
    };

    const climaxAvg = measurePhasePeakParticles(CLIMAX_NEW_YEAR_SCHEDULE, 150);
    const intenseAvg = measurePhasePeakParticles(
      INTENSE_NEW_YEAR_SCHEDULE,
      360,
    );
    const ambientAvg = measurePhasePeakParticles(
      AMBIENT_NEW_YEAR_SCHEDULE,
      360,
    );

    expect(climaxAvg).toBeGreaterThan(intenseAvg);
    expect(intenseAvg).toBeGreaterThan(ambientAvg);
    expect(ambientAvg).toBeGreaterThan(0);
  });

  it('recycles expired particles through the object pool and drains completely when spawning stops', () => {
    const engine = new FireworksEngine({
      width: 1280,
      height: 720,
      random: createDeterministicRandom(123),
    });

    engine.setSchedule(CLIMAX_NEW_YEAR_SCHEDULE);
    expect(engine.hasActiveEntities()).toBe(true);

    // Stop spawning and allow all particles, flashes, and screen flash to expire naturally
    engine.setSchedule(IDLE_NEW_YEAR_SCHEDULE);
    for (let step = 0; step < 300; step += 1) {
      engine.update(1 / 60, false);
    }

    const drained = engine.getStats();
    expect(drained.rockets).toBe(0);
    expect(drained.particles).toBe(0);
    expect(drained.flashes).toBe(0);
    expect(drained.pendingBursts).toBe(0);
    expect(drained.screenFlashAlpha).toBe(0);
    expect(drained.pooledParticles).toBeGreaterThan(400);
    expect(engine.hasActiveEntities()).toBe(false);

    // Triggering a new burst reuses objects from the pool instead of allocating anew
    const poolBefore = drained.pooledParticles;
    engine.detonateShell(640, 260, 'chrysanthemum');
    const afterReuse = engine.getStats();
    expect(afterReuse.particles).toBeGreaterThan(30);
    expect(afterReuse.pooledParticles).toBe(poolBefore - afterReuse.particles);
  });

  it('detonates into all 5 pyrotechnic shell kinds, splits crackle stars, and enforces mobile/cap budgets', () => {
    const shellKinds: readonly ShellKind[] = [
      'chrysanthemum',
      'willow',
      'peony-pistil',
      'ring',
      'crackle',
    ];

    for (const kind of shellKinds) {
      const engine = new FireworksEngine({
        width: 1280,
        height: 720,
        maxParticles: 900,
        random: createDeterministicRandom(101),
      });

      engine.spawnRocket({
        shellKind: kind,
        x: 640,
        targetX: 640,
        targetY: 220,
      });

      expect(engine.getStats().rockets).toBe(1);

      let burstObserved = false;
      let peakParticles = 0;
      for (let step = 0; step < 150; step += 1) {
        engine.update(1 / 60, false);
        const stats = engine.getStats();
        peakParticles = Math.max(peakParticles, stats.particles);
        if (stats.rockets === 0 && stats.particles > 10) {
          burstObserved = true;
        }
      }

      expect(burstObserved).toBe(true);
      expect(peakParticles).toBeGreaterThan(15);
      expect(peakParticles).toBeLessThanOrEqual(900);
    }

    // Verify crackle primary stars split into additional micro-burst sparks
    const crackleEngine = new FireworksEngine({
      width: 1280,
      height: 720,
      random: createDeterministicRandom(7),
    });
    crackleEngine.detonateShell(640, 260, 'crackle');
    const initialCrackleCount = crackleEngine.getStats().particles;
    let peakCrackleCount = initialCrackleCount;

    for (let step = 0; step < 80; step += 1) {
      crackleEngine.update(1 / 60, false);
      peakCrackleCount = Math.max(
        peakCrackleCount,
        crackleEngine.getStats().particles,
      );
    }

    expect(peakCrackleCount).toBeGreaterThan(initialCrackleCount);

    // Verify mobile viewport scales down burst density
    const desktopEngine = new FireworksEngine({
      width: 1280,
      height: 720,
      random: createDeterministicRandom(99),
    });
    const mobileEngine = new FireworksEngine({
      width: 390,
      height: 844,
      random: createDeterministicRandom(99),
    });

    desktopEngine.detonateShell(640, 240, 'chrysanthemum');
    mobileEngine.detonateShell(195, 240, 'chrysanthemum');
    expect(mobileEngine.getStats().particles).toBeLessThan(
      desktopEngine.getStats().particles,
    );
  });

  it('renders cleanly on a mock 2D context for dark, amoled, and light tones including screen flash', () => {
    const tones: readonly FireworksTone[] = ['dark', 'amoled', 'light'];

    for (const tone of tones) {
      const engine = new FireworksEngine({
        width: 1024,
        height: 640,
        random: createDeterministicRandom(555),
      });
      engine.setTone(tone);
      engine.setSchedule(CLIMAX_NEW_YEAR_SCHEDULE);
      engine.spawnRocket({ shellKind: 'willow', x: 300, targetY: 180 });
      engine.update(0.03, false);

      const tracker = createMockCanvasContext();
      expect(() => {
        engine.render(tracker.ctx, tone);
      }).not.toThrow();

      expect(tracker.clearRectCalls).toBe(1);
      expect(tracker.fillRectCalls).toBeGreaterThanOrEqual(2);
      expect(tracker.radialGradientCalls).toBeGreaterThan(0);
      expect(tracker.arcCalls).toBeGreaterThan(0);
      expect(tracker.strokeCalls).toBeGreaterThan(0);

      const expectedDrawComposite = tone === 'light' ? 'source-over' : 'lighter';
      expect(tracker.compositeHistory[0]).toBe(expectedDrawComposite);
      expect(tracker.ctx.globalCompositeOperation).toBe('source-over');
      expect(tracker.ctx.globalAlpha).toBe(1);
    }
  });

  it('adapts particle budget and spawn rate to real frame durations while ignoring spikes', () => {
    const engine = new FireworksEngine({
      width: 1280,
      height: 720,
      hardwareConcurrency: 6,
      random: createDeterministicRandom(2027),
    });

    expect(engine.getStats().adaptiveBudget).toBe(2400);
    expect(engine.getStats().spawnRateMultiplier).toBe(1);

    // Spikes > 120ms and invalid durations must be ignored completely
    for (let i = 0; i < 40; i += 1) {
      engine.recordFrameDurationMs(250);
      engine.recordFrameDurationMs(0);
      engine.recordFrameDurationMs(-16);
      engine.recordFrameDurationMs(Number.NaN);
    }
    expect(engine.getStats().adaptiveBudget).toBe(2400);
    expect(engine.getStats().spawnRateMultiplier).toBe(1);

    // Sustained fast frames (10ms) scale adaptiveBudget smoothly up to 4000
    for (let i = 0; i < 500; i += 1) {
      engine.recordFrameDurationMs(10);
    }
    const fastStats = engine.getStats();
    expect(fastStats.adaptiveBudget).toBe(4000);
    expect(fastStats.spawnRateMultiplier).toBe(1);

    // Sustained slow frames (30ms) throttle adaptiveBudget down to 1200 and raise spawnRateMultiplier
    for (let i = 0; i < 250; i += 1) {
      engine.recordFrameDurationMs(30);
    }
    const slowStats = engine.getStats();
    expect(slowStats.adaptiveBudget).toBe(1200);
    expect(slowStats.spawnRateMultiplier).toBeGreaterThan(1);
    expect(slowStats.spawnRateMultiplier).toBeLessThanOrEqual(1.85);

    // Hardware concurrency hints and mobile ceiling (2400)
    const highCoreDesktop = new FireworksEngine({
      width: 1440,
      height: 900,
      hardwareConcurrency: 12,
    });
    expect(highCoreDesktop.getStats().adaptiveBudget).toBe(2800);

    const lowCoreMobile = new FireworksEngine({
      width: 390,
      height: 844,
      hardwareConcurrency: 4,
    });
    expect(lowCoreMobile.getStats().adaptiveBudget).toBe(1600);
    for (let i = 0; i < 500; i += 1) {
      lowCoreMobile.recordFrameDurationMs(10);
    }
    expect(lowCoreMobile.getStats().adaptiveBudget).toBe(2400);
  });

  it('keeps fireworks running in gentleMode (prefers-reduced-motion) with zero screen flash and reduced density', () => {
    const normalEngine = new FireworksEngine({
      width: 1280,
      height: 720,
      random: createDeterministicRandom(808),
    });
    const gentleEngine = new FireworksEngine({
      width: 1280,
      height: 720,
      gentleMode: true,
      random: createDeterministicRandom(808),
    });

    normalEngine.setSchedule(CLIMAX_NEW_YEAR_SCHEDULE);
    gentleEngine.setSchedule(CLIMAX_NEW_YEAR_SCHEDULE);

    const normalInstant = normalEngine.getStats();
    const gentleInstant = gentleEngine.getStats();

    expect(gentleInstant.particles).toBeGreaterThan(0);
    expect(gentleInstant.flashes).toBeGreaterThanOrEqual(7);
    expect(gentleInstant.pendingBursts).toBeGreaterThanOrEqual(4);
    expect(gentleInstant.screenFlashAlpha).toBe(0);
    expect(gentleInstant.particles).toBeLessThan(normalInstant.particles);

    // Advance through peak flash and cascade detonations: gentleMode must never flash
    for (let step = 0; step < 60; step += 1) {
      gentleEngine.update(1 / 60, true);
      expect(gentleEngine.getStats().screenFlashAlpha).toBe(0);
    }
    expect(gentleEngine.getStats().particles).toBeGreaterThan(0);

    // Enabling gentleMode dynamically mid-flash immediately clears the screen flash
    expect(normalEngine.getStats().screenFlashAlpha).toBeGreaterThan(0);
    normalEngine.setGentleMode(true);
    expect(normalEngine.getStats().screenFlashAlpha).toBe(0);
  });

  it('throttles secondary screen flash pulses to WCAG 2.3.1 limits (< 2.5/sec, energy <= 0.14)', () => {
    const engine = new FireworksEngine({
      width: 1280,
      height: 720,
      random: createDeterministicRandom(31415),
    });

    // Trigger climax (main flash + dense cascade bursts inside 0.08..0.52s)
    engine.setSchedule(CLIMAX_NEW_YEAR_SCHEDULE);
    // Advance past main flash attack (45ms) and well past 1.1s decay while stopping spawn
    for (let step = 0; step < 80; step += 1) {
      engine.update(1 / 60, false);
    }
    expect(engine.getStats().screenFlashAlpha).toBe(0);

    // Now simulate rapid climax waves where multiple aerial bursts fire within < 400ms
    let maxSecondaryAlpha = 0;
    let pulseIncreaseCount = 0;
    let prevAlpha = 0;

    // Run 1.2s of continuous climax waves (~72 frames); with 0.4s cooldown at most 3 pulses can occur
    for (let step = 0; step < 72; step += 1) {
      engine.update(1 / 60, true);
      const alpha = engine.getStats().screenFlashAlpha;
      maxSecondaryAlpha = Math.max(maxSecondaryAlpha, alpha);
      if (alpha > prevAlpha + 0.005) {
        pulseIncreaseCount += 1;
      }
      prevAlpha = alpha;
    }

    expect(maxSecondaryAlpha).toBeGreaterThan(0);
    expect(maxSecondaryAlpha).toBeLessThanOrEqual(0.14 + 1e-6);
    expect(pulseIncreaseCount).toBeGreaterThanOrEqual(1);
    expect(pulseIncreaseCount).toBeLessThanOrEqual(3);
  });
});
