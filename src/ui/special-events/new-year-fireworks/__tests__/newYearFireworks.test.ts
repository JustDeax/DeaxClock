import { describe, expect, it, vi } from 'vitest';
import {
  FireworksEngine,
  type FireworksTone,
  type ShellKind,
} from '../fireworksEngine';
import {
  CELEBRATION_NEW_YEAR_SCHEDULE,
  FINALE_NEW_YEAR_SCHEDULE,
  IDLE_NEW_YEAR_SCHEDULE,
  WARMUP_NEW_YEAR_SCHEDULE,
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
  readonly radialGradientCalls: number;
  readonly arcCalls: number;
  readonly strokeCalls: number;
}

function createMockCanvasContext(): MockCanvasContextTracker {
  const compositeHistory: GlobalCompositeOperation[] = [];
  let currentComposite: GlobalCompositeOperation = 'source-over';
  let clearRectCalls = 0;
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
  it('evaluates exact New Year night boundaries in UTC', () => {
    const dec31_2159 = Date.UTC(2026, 11, 31, 21, 59, 59);
    const dec31_2200 = Date.UTC(2026, 11, 31, 22, 0, 0);
    const dec31_2354 = Date.UTC(2026, 11, 31, 23, 54, 59);
    const dec31_2355 = Date.UTC(2026, 11, 31, 23, 55, 0);
    const dec31_2359 = Date.UTC(2026, 11, 31, 23, 59, 59);
    const jan01_0000 = Date.UTC(2027, 0, 1, 0, 0, 0);
    const jan01_0020 = Date.UTC(2027, 0, 1, 0, 20, 59);
    const jan01_0021 = Date.UTC(2027, 0, 1, 0, 21, 0);
    const jan01_0025 = Date.UTC(2027, 0, 1, 0, 25, 0);
    const jan01_0559 = Date.UTC(2027, 0, 1, 5, 59, 59);
    const jan01_0600 = Date.UTC(2027, 0, 1, 6, 0, 0);

    expect(evaluateNewYearSchedule(dec31_2159, 'UTC')).toEqual(
      IDLE_NEW_YEAR_SCHEDULE,
    );
    expect(evaluateNewYearSchedule(dec31_2200, 'UTC')).toEqual(
      WARMUP_NEW_YEAR_SCHEDULE,
    );
    expect(evaluateNewYearSchedule(dec31_2354, 'UTC')).toEqual(
      WARMUP_NEW_YEAR_SCHEDULE,
    );
    expect(evaluateNewYearSchedule(dec31_2355, 'UTC')).toEqual(
      FINALE_NEW_YEAR_SCHEDULE,
    );
    expect(evaluateNewYearSchedule(dec31_2359, 'UTC')).toEqual(
      FINALE_NEW_YEAR_SCHEDULE,
    );
    expect(evaluateNewYearSchedule(jan01_0000, 'UTC')).toEqual(
      FINALE_NEW_YEAR_SCHEDULE,
    );
    expect(evaluateNewYearSchedule(jan01_0020, 'UTC')).toEqual(
      FINALE_NEW_YEAR_SCHEDULE,
    );
    expect(evaluateNewYearSchedule(jan01_0021, 'UTC')).toEqual(
      CELEBRATION_NEW_YEAR_SCHEDULE,
    );
    expect(evaluateNewYearSchedule(jan01_0025, 'UTC')).toEqual(
      CELEBRATION_NEW_YEAR_SCHEDULE,
    );
    expect(evaluateNewYearSchedule(jan01_0559, 'UTC')).toEqual(
      CELEBRATION_NEW_YEAR_SCHEDULE,
    );
    expect(evaluateNewYearSchedule(jan01_0600, 'UTC')).toEqual(
      IDLE_NEW_YEAR_SCHEDULE,
    );
  });

  it('stays idle on regular dates throughout the year', () => {
    const midYearDates = [
      Date.UTC(2026, 2, 15, 23, 58, 0),
      Date.UTC(2026, 6, 1, 0, 5, 0),
      Date.UTC(2026, 9, 31, 22, 30, 0),
      Date.UTC(2026, 11, 30, 23, 59, 0),
      Date.UTC(2027, 0, 2, 0, 0, 0),
    ];

    for (const timestamp of midYearDates) {
      const snapshot = evaluateNewYearSchedule(timestamp, 'UTC');
      expect(snapshot.active).toBe(false);
      expect(snapshot.intensity).toBe('idle');
      expect(snapshot.maxConcurrentRockets).toBe(0);
    }
  });

  it('respects explicit IANA time zones such as Asia/Tashkent (UTC+5)', () => {
    // 2026-12-31 17:00 UTC === 2026-12-31 22:00 Asia/Tashkent
    const tashkentWarmup = Date.UTC(2026, 11, 31, 17, 0, 0);
    expect(evaluateNewYearSchedule(tashkentWarmup, 'UTC').active).toBe(false);
    expect(evaluateNewYearSchedule(tashkentWarmup, 'Asia/Tashkent')).toEqual(
      WARMUP_NEW_YEAR_SCHEDULE,
    );

    // 2026-12-31 19:00 UTC === 2027-01-01 00:00 Asia/Tashkent
    const tashkentMidnight = Date.UTC(2026, 11, 31, 19, 0, 0);
    expect(evaluateNewYearSchedule(tashkentMidnight, 'UTC').active).toBe(false);
    expect(evaluateNewYearSchedule(tashkentMidnight, 'Asia/Tashkent')).toEqual(
      FINALE_NEW_YEAR_SCHEDULE,
    );

    // 2027-01-01 01:00 UTC === 2027-01-01 06:00 Asia/Tashkent
    const tashkentMorningEnd = Date.UTC(2027, 0, 1, 1, 0, 0);
    expect(evaluateNewYearSchedule(tashkentMorningEnd, 'UTC')).toEqual(
      CELEBRATION_NEW_YEAR_SCHEDULE,
    );
    expect(
      evaluateNewYearSchedule(tashkentMorningEnd, 'Asia/Tashkent').active,
    ).toBe(false);
  });

  it('falls back safely when timeZone is invalid or omitted and guards non-finite timestamps', () => {
    expect(evaluateNewYearSchedule(Number.NaN, 'UTC')).toEqual(
      IDLE_NEW_YEAR_SCHEDULE,
    );

    const localMidnight = new Date(2027, 0, 1, 0, 5, 0).getTime();
    expect(evaluateNewYearSchedule(localMidnight)).toEqual(
      FINALE_NEW_YEAR_SCHEDULE,
    );
    expect(evaluateNewYearSchedule(localMidnight, 'Invalid/TimeZone')).toEqual(
      FINALE_NEW_YEAR_SCHEDULE,
    );
  });
});

describe('FireworksEngine', () => {
  it('spawns rockets under an active schedule, detonates, and fades completely when spawning stops', () => {
    const engine = new FireworksEngine({
      width: 1280,
      height: 720,
      random: createDeterministicRandom(42),
    });

    engine.setSchedule(FINALE_NEW_YEAR_SCHEDULE);

    // Advance until rockets launch and detonate into particles
    for (let step = 0; step < 90; step += 1) {
      engine.update(1 / 60, true);
    }

    const activeStats = engine.getStats();
    expect(activeStats.rockets + activeStats.particles).toBeGreaterThan(0);
    expect(engine.hasActiveEntities()).toBe(true);

    // Stop spawning and let all rockets, flashes, and particles expire naturally
    engine.setSchedule(IDLE_NEW_YEAR_SCHEDULE);
    for (let step = 0; step < 360; step += 1) {
      engine.update(1 / 60, false);
    }

    expect(engine.getStats()).toEqual({ rockets: 0, particles: 0, flashes: 0 });
    expect(engine.hasActiveEntities()).toBe(false);
  });

  it('detonates into all 5 pyrotechnic shell kinds and enforces the particle cap', () => {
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
        maxParticles: 750,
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
      expect(peakParticles).toBeLessThanOrEqual(750);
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

  it('renders cleanly on a mock 2D context for dark, amoled, and light tones', () => {
    const tones: readonly FireworksTone[] = ['dark', 'amoled', 'light'];

    for (const tone of tones) {
      const engine = new FireworksEngine({
        width: 1024,
        height: 640,
        random: createDeterministicRandom(555),
      });
      engine.setTone(tone);
      engine.spawnRocket({ shellKind: 'willow', x: 300, targetY: 180 });
      engine.detonateShell(520, 220, 'chrysanthemum');
      engine.detonateShell(700, 240, 'peony-pistil');
      engine.update(0.03, false);

      const tracker = createMockCanvasContext();
      expect(() => {
        engine.render(tracker.ctx, tone);
      }).not.toThrow();

      expect(tracker.clearRectCalls).toBe(1);
      expect(tracker.radialGradientCalls).toBeGreaterThan(0);
      expect(tracker.arcCalls).toBeGreaterThan(0);
      expect(tracker.strokeCalls).toBeGreaterThan(0);

      const expectedDrawComposite = tone === 'light' ? 'source-over' : 'lighter';
      expect(tracker.compositeHistory[0]).toBe(expectedDrawComposite);
      expect(tracker.ctx.globalCompositeOperation).toBe('source-over');
      expect(tracker.ctx.globalAlpha).toBe(1);
    }
  });
});
