import {
  IDLE_NEW_YEAR_SCHEDULE,
  type NewYearScheduleSnapshot,
} from './newYearSchedule';

export type FireworksTone = 'light' | 'dark' | 'amoled';

export type ShellKind =
  | 'chrysanthemum'
  | 'willow'
  | 'peony-pistil'
  | 'ring'
  | 'crackle';

export interface FireworksEngineOptions {
  readonly width: number;
  readonly height: number;
  readonly maxParticles?: number;
  readonly hardwareConcurrency?: number;
  readonly gentleMode?: boolean;
  readonly random?: () => number;
}

export interface SpawnRocketOptions {
  readonly shellKind?: ShellKind;
  readonly x?: number;
  readonly targetX?: number;
  readonly targetY?: number;
  readonly flightDurationSec?: number;
  readonly burstScale?: number;
}

export interface FireworksEngineStats {
  readonly rockets: number;
  readonly particles: number;
  readonly flashes: number;
  readonly pendingBursts: number;
  readonly screenFlashAlpha: number;
  readonly pooledParticles: number;
  readonly adaptiveBudget: number;
  readonly spawnRateMultiplier: number;
}

interface RgbColor {
  readonly r: number;
  readonly g: number;
  readonly b: number;
}

interface Rocket {
  x: number;
  y: number;
  vx: number;
  vy: number;
  targetY: number;
  age: number;
  maxFlightSec: number;
  swayAmp: number;
  swayFreq: number;
  swayPhase: number;
  shellKind: ShellKind;
  color: string;
  burstScale: number;
  trailX: Float32Array;
  trailY: Float32Array;
  trailHead: number;
  trailCount: number;
  sparkTimer: number;
}

interface BurstFlash {
  x: number;
  y: number;
  color: string;
  maxRadius: number;
  age: number;
  duration: number;
  intensity: number;
}

interface PendingBurst {
  delaySec: number;
  x: number;
  y: number;
  kind: ShellKind;
  color: string;
  scale: number;
  largeHalo: boolean;
  flashPulse: number;
}

interface ScreenFlashState {
  active: boolean;
  age: number;
  attackSec: number;
  decaySec: number;
  peakScale: number;
  secondaryEnergy: number;
  currentAlpha: number;
}

type ParticleRole =
  | 'star'
  | 'willow'
  | 'spark'
  | 'crackle-primary'
  | 'crackle-micro';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  lifetime: number;
  dragPerFrame: number;
  gravity: number;
  size: number;
  color: string;
  coolingLut: readonly string[];
  hotCoreRatio: number;
  alphaScale: number;
  trailX: Float32Array;
  trailY: Float32Array;
  trailHead: number;
  trailCount: number;
  maxTrailLength: number;
  twinkle: boolean;
  twinkleFreq: number;
  twinklePhase: number;
  role: ParticleRole;
  splitAtProgress: number | null;
  hasSplit: boolean;
  secondaryColor: string;
}

const MIN_ADAPTIVE_PARTICLES = 1200;
const MAX_ADAPTIVE_PARTICLES = 4000;
const MOBILE_MAX_ADAPTIVE_PARTICLES = 2400;
const ADAPTIVE_SAMPLE_WINDOW_MS = 600;
const ADAPTIVE_FAST_FRAME_MS = 14;
const ADAPTIVE_SLOW_FRAME_MS = 22;
const ADAPTIVE_MAX_VALID_FRAME_MS = 120;
const ADAPTIVE_BUDGET_STEP_UP = 250;
const ADAPTIVE_BUDGET_STEP_DOWN = 350;
const MIN_FLASH_PULSE_INTERVAL_SEC = 0.4;
const MAX_SECONDARY_FLASH_ENERGY = 0.14;
const MAX_SINGLE_FLASH_PULSE = 0.08;
const MOBILE_BREAKPOINT_PX = 768;
const MOBILE_DENSITY_SCALE = 0.62;
const GENTLE_DENSITY_SCALE = 0.52;
const MAX_STEP_SEC = 0.05;
const ROCKET_TRAIL_LENGTH = 9;
const PARTICLE_TRAIL_CAPACITY = 12;
const BURST_FLASH_DURATION_SEC = 0.24;
const CLIMAX_FLASH_DURATION_SEC = 0.34;
const SCREEN_FLASH_ATTACK_SEC = 0.045;
const SCREEN_FLASH_DECAY_SEC = 1.05;
const COOLING_LUT_STEPS = 8;

const DARK_PALETTE = [
  '#FFD97D',
  '#FF6B8B',
  '#6EE7FF',
  '#C792EA',
  '#69F0AE',
  '#F8FAFF',
] as const;

const LIGHT_PALETTE = [
  '#D81B60',
  '#E65100',
  '#D97706',
  '#1D4ED8',
  '#7C3AED',
  '#047857',
] as const;

const DARK_WILLOW_COLORS = ['#FFD97D', '#FFCA57', '#FFE599'] as const;
const LIGHT_WILLOW_COLORS = ['#D97706', '#B45309', '#E65100'] as const;

const DARK_HOT_CORE: RgbColor = { r: 255, g: 251, b: 235 };
const LIGHT_HOT_CORE: RgbColor = { r: 255, g: 214, b: 102 };

const SHELL_KINDS: readonly ShellKind[] = [
  'chrysanthemum',
  'willow',
  'peony-pistil',
  'ring',
  'crackle',
];

const rgbCache = new Map<string, RgbColor>();
const coolingLutCache = new Map<string, readonly string[]>();

function parseHexToRgb(hex: string): RgbColor {
  const cached = rgbCache.get(hex);
  if (cached !== undefined) {
    return cached;
  }

  const normalized = hex.startsWith('#') ? hex.slice(1) : hex;
  const parsed = Number.parseInt(normalized, 16);
  const rgb: RgbColor = Number.isFinite(parsed)
    ? {
        r: (parsed >> 16) & 255,
        g: (parsed >> 8) & 255,
        b: parsed & 255,
      }
    : { r: 255, g: 217, b: 125 };

  rgbCache.set(hex, rgb);
  return rgb;
}

function getCoolingLut(hex: string, isLight: boolean): readonly string[] {
  const key = `${isLight ? 'L' : 'D'}:${hex}`;
  const cached = coolingLutCache.get(key);
  if (cached !== undefined) {
    return cached;
  }

  const core = isLight ? LIGHT_HOT_CORE : DARK_HOT_CORE;
  const target = parseHexToRgb(hex);
  const table: string[] = [];

  for (let i = 0; i < COOLING_LUT_STEPS; i += 1) {
    const t = i / (COOLING_LUT_STEPS - 1);
    const r = Math.round(core.r + (target.r - core.r) * t);
    const g = Math.round(core.g + (target.g - core.g) * t);
    const b = Math.round(core.b + (target.b - core.b) * t);
    table.push(`rgb(${r}, ${g}, ${b})`);
  }

  coolingLutCache.set(key, table);
  return table;
}

function hexToRgba(hex: string, alpha: number): string {
  const { r, g, b } = parseHexToRgb(hex);
  const clamped = Math.max(0, Math.min(1, alpha));
  return `rgba(${r}, ${g}, ${b}, ${clamped.toFixed(3)})`;
}

function createEmptyParticle(): Particle {
  return {
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    age: 0,
    lifetime: 1,
    dragPerFrame: 0.96,
    gravity: 100,
    size: 2,
    color: '#FFD97D',
    coolingLut: getCoolingLut('#FFD97D', false),
    hotCoreRatio: 0.25,
    alphaScale: 1,
    trailX: new Float32Array(PARTICLE_TRAIL_CAPACITY),
    trailY: new Float32Array(PARTICLE_TRAIL_CAPACITY),
    trailHead: 0,
    trailCount: 0,
    maxTrailLength: 1,
    twinkle: false,
    twinkleFreq: 20,
    twinklePhase: 0,
    role: 'star',
    splitAtProgress: null,
    hasSplit: false,
    secondaryColor: '#FFD97D',
  };
}

function createEmptyRocket(): Rocket {
  return {
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    targetY: 0,
    age: 0,
    maxFlightSec: 1,
    swayAmp: 0,
    swayFreq: 8,
    swayPhase: 0,
    shellKind: 'chrysanthemum',
    color: '#FFD97D',
    burstScale: 1,
    trailX: new Float32Array(ROCKET_TRAIL_LENGTH),
    trailY: new Float32Array(ROCKET_TRAIL_LENGTH),
    trailHead: 0,
    trailCount: 0,
    sparkTimer: 0,
  };
}

function swapPop<T>(list: T[], index: number): T | undefined {
  const lastIndex = list.length - 1;
  if (index < 0 || index > lastIndex) {
    return undefined;
  }
  const removed = list[index];
  if (index !== lastIndex) {
    const lastItem = list[lastIndex];
    if (lastItem !== undefined) {
      list[index] = lastItem;
    }
  }
  list.pop();
  return removed;
}

export class FireworksEngine {
  private width: number;
  private height: number;
  private readonly maxParticles: number;
  private readonly minAdaptiveParticles: number;
  private readonly random: () => number;

  private schedule: NewYearScheduleSnapshot = IDLE_NEW_YEAR_SCHEDULE;
  private tone: FireworksTone = 'dark';
  private gentleMode: boolean;
  private adaptiveBudget: number;
  private emaFrameMs = 16.6;
  private adaptiveSampleElapsedMs = 0;
  private spawnRateMultiplier = 1;
  private timeSinceLastFlashPulseSec = MIN_FLASH_PULSE_INTERVAL_SEC;

  private rockets: Rocket[] = [];
  private rocketPool: Rocket[] = [];
  private particles: Particle[] = [];
  private particlePool: Particle[] = [];
  private flashes: BurstFlash[] = [];
  private pendingBursts: PendingBurst[] = [];

  private screenFlash: ScreenFlashState = {
    active: false,
    age: 0,
    attackSec: SCREEN_FLASH_ATTACK_SEC,
    decaySec: SCREEN_FLASH_DECAY_SEC,
    peakScale: 0,
    secondaryEnergy: 0,
    currentAlpha: 0,
  };

  private climaxTriggeredForSession = false;
  private nextLaunchTimerSec = 0.25;
  private lastShellIndex = -1;

  public constructor(options: FireworksEngineOptions) {
    this.width = Math.max(1, options.width);
    this.height = Math.max(1, options.height);
    this.maxParticles =
      options.maxParticles !== undefined
        ? Math.max(64, Math.round(options.maxParticles))
        : MAX_ADAPTIVE_PARTICLES;
    this.minAdaptiveParticles = Math.min(
      MIN_ADAPTIVE_PARTICLES,
      this.maxParticles,
    );
    this.gentleMode = options.gentleMode ?? false;
    this.random = options.random ?? Math.random;

    const cores = options.hardwareConcurrency;
    const hasFiniteCores = cores !== undefined && Number.isFinite(cores);
    let initialBudget = 2400;
    if (this.isMobileViewport() || (hasFiniteCores && cores <= 4)) {
      initialBudget = 1600;
    } else if (hasFiniteCores && cores >= 8) {
      initialBudget = 2800;
    }

    this.adaptiveBudget = this.clamp(
      initialBudget,
      this.getAdaptiveMinCap(),
      this.getAdaptiveMaxCap(),
    );
  }

  public resize(width: number, height: number): void {
    this.width = Math.max(1, width);
    this.height = Math.max(1, height);
    this.adaptiveBudget = this.clamp(
      this.adaptiveBudget,
      this.getAdaptiveMinCap(),
      this.getAdaptiveMaxCap(),
    );
  }

  public setGentleMode(enabled: boolean): void {
    this.gentleMode = enabled;
    if (enabled) {
      this.screenFlash.active = false;
      this.screenFlash.peakScale = 0;
      this.screenFlash.secondaryEnergy = 0;
      this.screenFlash.currentAlpha = 0;
    }
  }

  public recordFrameDurationMs(frameMs: number): void {
    if (
      !Number.isFinite(frameMs) ||
      frameMs <= 0 ||
      frameMs > ADAPTIVE_MAX_VALID_FRAME_MS
    ) {
      return;
    }

    this.emaFrameMs = this.emaFrameMs * 0.85 + frameMs * 0.15;
    this.adaptiveSampleElapsedMs += frameMs;

    if (this.adaptiveSampleElapsedMs < ADAPTIVE_SAMPLE_WINDOW_MS) {
      return;
    }

    const minCap = this.getAdaptiveMinCap();
    const maxCap = this.getAdaptiveMaxCap();

    if (this.emaFrameMs < ADAPTIVE_FAST_FRAME_MS) {
      this.adaptiveBudget = Math.min(
        maxCap,
        this.adaptiveBudget + ADAPTIVE_BUDGET_STEP_UP,
      );
      this.spawnRateMultiplier = Math.max(1, this.spawnRateMultiplier - 0.12);
    } else if (this.emaFrameMs > ADAPTIVE_SLOW_FRAME_MS) {
      this.adaptiveBudget = Math.max(
        minCap,
        this.adaptiveBudget - ADAPTIVE_BUDGET_STEP_DOWN,
      );
      this.spawnRateMultiplier = Math.min(
        1.85,
        this.spawnRateMultiplier + 0.2,
      );
    }

    this.adaptiveSampleElapsedMs = 0;
  }

  public setSchedule(schedule: NewYearScheduleSnapshot): void {
    const prevSchedule = this.schedule;
    this.schedule = schedule;

    if (schedule.phase === 'idle' || schedule.phase === 'standby') {
      this.climaxTriggeredForSession = false;
      return;
    }

    if (schedule.phase === 'climax' && !this.climaxTriggeredForSession) {
      this.climaxTriggeredForSession = true;
      this.triggerMidnightClimax();
      this.nextLaunchTimerSec = this.randomRange(0.22, 0.34);
      return;
    }

    if (!prevSchedule.active && schedule.active) {
      this.nextLaunchTimerSec = Math.min(
        this.nextLaunchTimerSec,
        schedule.phase === 'intense' ? 0.16 : 0.32,
      );
      return;
    }

    if (
      prevSchedule.phase !== schedule.phase &&
      schedule.maxLaunchIntervalSec > 0
    ) {
      this.nextLaunchTimerSec = Math.min(
        this.nextLaunchTimerSec,
        schedule.maxLaunchIntervalSec,
      );
    }
  }

  public setTone(tone: FireworksTone): void {
    this.tone = tone;
  }

  public resetSession(): void {
    this.clear();
    this.climaxTriggeredForSession = false;
  }

  public clear(): void {
    while (this.particles.length > 0) {
      const particle = this.particles.pop();
      if (
        particle !== undefined &&
        this.particlePool.length < this.maxParticles
      ) {
        this.particlePool.push(particle);
      }
    }

    while (this.rockets.length > 0) {
      const rocket = this.rockets.pop();
      if (rocket !== undefined && this.rocketPool.length < 32) {
        this.rocketPool.push(rocket);
      }
    }

    this.flashes.length = 0;
    this.pendingBursts.length = 0;
    this.screenFlash.active = false;
    this.screenFlash.age = 0;
    this.screenFlash.peakScale = 0;
    this.screenFlash.secondaryEnergy = 0;
    this.screenFlash.currentAlpha = 0;
    this.timeSinceLastFlashPulseSec = MIN_FLASH_PULSE_INTERVAL_SEC;
    this.climaxTriggeredForSession = false;
    this.nextLaunchTimerSec = 0.25;
  }

  public getStats(): FireworksEngineStats {
    return {
      rockets: this.rockets.length,
      particles: this.particles.length,
      flashes: this.flashes.length,
      pendingBursts: this.pendingBursts.length,
      screenFlashAlpha: this.screenFlash.currentAlpha,
      pooledParticles: this.particlePool.length,
      adaptiveBudget: this.adaptiveBudget,
      spawnRateMultiplier: this.spawnRateMultiplier,
    };
  }

  public hasActiveEntities(): boolean {
    return (
      this.rockets.length > 0 ||
      this.particles.length > 0 ||
      this.flashes.length > 0 ||
      this.pendingBursts.length > 0 ||
      this.screenFlash.active
    );
  }

  public triggerMidnightClimax(): void {
    this.climaxTriggeredForSession = true;

    const immediateCount = this.gentleMode
      ? this.randomInt(7, 9)
      : this.randomInt(15, 18);
    const kindDeck = this.buildVariedShellDeck(immediateCount);
    const spanStart = this.width * 0.1;
    const spanWidth = this.width * 0.8;
    const slotWidth = spanWidth / immediateCount;

    for (let i = 0; i < immediateCount; i += 1) {
      const slotCenter = spanStart + (i + 0.5) * slotWidth;
      const x = this.clamp(
        slotCenter + this.randomRange(-slotWidth * 0.28, slotWidth * 0.28),
        this.width * 0.09,
        this.width * 0.91,
      );

      // Subtle panoramic arch: central bursts bloom slightly higher
      const normFromCenter = Math.abs((i + 0.5) / immediateCount - 0.5) * 2;
      const minY = this.height * (0.14 + normFromCenter * 0.06);
      const maxY = this.height * (0.44 + normFromCenter * 0.08);
      const y = this.randomRange(minY, maxY);

      const kind = kindDeck[i] ?? this.pickShellKind();
      const color =
        kind === 'willow' ? this.pickWillowColor() : this.pickPaletteColor();
      const scale = this.gentleMode
        ? this.randomRange(1.0, 1.35)
        : this.randomRange(1.15, 1.65);

      this.detonateShell(x, y, kind, color, scale, true);
    }

    // Queue a dense staggered cascade wave over 0.08s..0.52s
    const cascadeCount = this.gentleMode
      ? this.randomInt(4, 6)
      : this.randomInt(9, 13);
    const cascadeDeck = this.buildVariedShellDeck(cascadeCount);

    for (let i = 0; i < cascadeCount; i += 1) {
      const progress = (i + 0.5) / cascadeCount;
      const delaySec = this.clamp(
        0.08 + progress * 0.4 + this.randomRange(-0.03, 0.04),
        0.08,
        0.52,
      );
      const x = this.randomRange(this.width * 0.1, this.width * 0.9);
      const y = this.randomRange(this.height * 0.14, this.height * 0.52);
      const kind = cascadeDeck[i] ?? this.pickShellKind();
      const color =
        kind === 'willow' ? this.pickWillowColor() : this.pickPaletteColor();

      this.pendingBursts.push({
        delaySec,
        x,
        y,
        kind,
        color,
        scale: this.gentleMode
          ? this.randomRange(0.95, 1.25)
          : this.randomRange(1.08, 1.52),
        largeHalo: true,
        flashPulse: this.gentleMode
          ? 0
          : i % 2 === 0
            ? this.randomRange(0.05, 0.08)
            : 0.035,
      });
    }

    if (!this.gentleMode) {
      this.triggerScreenFlash(1.0);
    }
  }

  public triggerScreenFlash(intensity = 1.0): void {
    if (this.gentleMode) {
      this.screenFlash.active = false;
      this.screenFlash.peakScale = 0;
      this.screenFlash.secondaryEnergy = 0;
      this.screenFlash.currentAlpha = 0;
      return;
    }

    const clamped = this.clamp(intensity, 0.1, 1.0);
    this.screenFlash.active = true;
    this.screenFlash.age = 0;
    this.screenFlash.attackSec = SCREEN_FLASH_ATTACK_SEC;
    this.screenFlash.decaySec = SCREEN_FLASH_DECAY_SEC;
    this.screenFlash.peakScale = clamped;
    this.screenFlash.secondaryEnergy = 0;
    this.timeSinceLastFlashPulseSec = 0;
    this.screenFlash.currentAlpha = this.computeScreenFlashAlpha();
  }

  public spawnRocket(options?: SpawnRocketOptions): boolean {
    const startX =
      options?.x !== undefined
        ? this.clamp(options.x, this.width * 0.08, this.width * 0.92)
        : this.randomRange(this.width * 0.12, this.width * 0.88);
    const startY = this.height + 8;

    const targetY =
      options?.targetY !== undefined
        ? this.clamp(options.targetY, this.height * 0.12, this.height * 0.52)
        : this.randomRange(this.height * 0.14, this.height * 0.48);

    const leanOffset = this.randomRange(
      -this.width * 0.075,
      this.width * 0.075,
    );
    const targetX =
      options?.targetX !== undefined
        ? this.clamp(options.targetX, this.width * 0.1, this.width * 0.9)
        : this.clamp(startX + leanOffset, this.width * 0.1, this.width * 0.9);

    const travelHeight = Math.max(80, startY - targetY);
    const flightDuration =
      options?.flightDurationSec !== undefined
        ? this.clamp(options.flightDurationSec, 0.28, 1.5)
        : this.randomRange(0.76, 1.18);
    const ascentGravity = 230;
    const initialVy = -(
      travelHeight / flightDuration +
      0.5 * ascentGravity * flightDuration
    );
    const initialVx = (targetX - startX) / flightDuration;

    const shellKind = options?.shellKind ?? this.pickShellKind();
    const color =
      shellKind === 'willow'
        ? this.pickWillowColor()
        : this.pickPaletteColor();

    const rocket = this.rocketPool.pop() ?? createEmptyRocket();
    rocket.x = startX;
    rocket.y = startY;
    rocket.vx = initialVx;
    rocket.vy = initialVy;
    rocket.targetY = targetY;
    rocket.age = 0;
    rocket.maxFlightSec = flightDuration * 1.15;
    rocket.swayAmp = this.randomRange(9, 22);
    rocket.swayFreq = this.randomRange(6.5, 11.5);
    rocket.swayPhase = this.randomRange(0, Math.PI * 2);
    rocket.shellKind = shellKind;
    rocket.color = color;
    rocket.burstScale = options?.burstScale ?? 1;
    rocket.trailX[0] = startX;
    rocket.trailY[0] = startY;
    rocket.trailHead = 0;
    rocket.trailCount = 1;
    rocket.sparkTimer = 0;

    this.rockets.push(rocket);
    return true;
  }

  public detonateShell(
    x: number,
    y: number,
    kind: ShellKind,
    preferredColor?: string,
    burstScale = 1,
    largeHalo = false,
  ): void {
    const primaryColor =
      preferredColor ??
      (kind === 'willow' ? this.pickWillowColor() : this.pickPaletteColor());
    const secondaryColor = this.pickContrastingColor(primaryColor);
    const clampedScale = this.clamp(burstScale, 0.78, 1.75);
    const speedScale = this.computeViewportSpeedScale() * clampedScale;

    const haloRadius = largeHalo
      ? this.randomRange(175, 280) * this.computeHaloViewportScale()
      : this.randomRange(105, 168) * this.computeHaloViewportScale();

    this.flashes.push({
      x,
      y,
      color: primaryColor,
      maxRadius: haloRadius,
      age: 0,
      duration: largeHalo
        ? CLIMAX_FLASH_DURATION_SEC
        : BURST_FLASH_DURATION_SEC,
      intensity: largeHalo ? 1.18 : 1,
    });

    switch (kind) {
      case 'chrysanthemum':
        this.spawnChrysanthemum(x, y, primaryColor, speedScale);
        break;
      case 'willow':
        this.spawnWillow(x, y, primaryColor, speedScale);
        break;
      case 'peony-pistil':
        this.spawnPeonyPistil(x, y, primaryColor, secondaryColor, speedScale);
        break;
      case 'ring':
        this.spawnRing(x, y, primaryColor, secondaryColor, speedScale);
        break;
      case 'crackle':
        this.spawnCrackle(x, y, primaryColor, secondaryColor, speedScale);
        break;
    }
  }

  public update(dtSec: number, allowSpawn = true): void {
    if (!Number.isFinite(dtSec) || dtSec <= 0) {
      return;
    }

    const dt = Math.min(dtSec, MAX_STEP_SEC);

    if (allowSpawn && this.schedule.active) {
      this.nextLaunchTimerSec -= dt;
      if (this.nextLaunchTimerSec <= 0) {
        this.launchScheduledWave();
      }
    }

    this.updatePendingBursts(dt, allowSpawn);
    this.updateScreenFlash(dt);
    this.updateRockets(dt);
    this.updateFlashes(dt);
    this.updateParticles(dt);
  }

  public render(ctx: CanvasRenderingContext2D, tone?: FireworksTone): void {
    const activeTone = tone ?? this.tone;
    this.tone = activeTone;
    const isLight = activeTone === 'light';

    ctx.clearRect(0, 0, this.width, this.height);
    ctx.globalCompositeOperation = isLight ? 'source-over' : 'lighter';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    this.renderScreenFlash(ctx, isLight);
    this.renderFlashes(ctx, isLight);
    this.renderRockets(ctx, isLight);
    this.renderParticles(ctx, isLight);

    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
  }

  private launchScheduledWave(): void {
    const {
      phase,
      maxConcurrentRockets,
      volleyChance,
      minLaunchIntervalSec,
      maxLaunchIntervalSec,
    } = this.schedule;

    if (phase === 'climax') {
      this.launchClimaxWave(maxConcurrentRockets);
    } else if (phase === 'intense') {
      this.launchIntenseWave(maxConcurrentRockets, volleyChance);
    } else if (phase === 'ambient') {
      this.launchAmbientWave(maxConcurrentRockets, volleyChance);
    }

    const minDelay =
      Math.max(0.14, minLaunchIntervalSec) * this.spawnRateMultiplier;
    const maxDelay = Math.max(
      minDelay,
      maxLaunchIntervalSec * this.spawnRateMultiplier,
    );
    this.nextLaunchTimerSec = this.randomRange(minDelay, maxDelay);
  }

  private launchClimaxWave(maxConcurrentRockets: number): void {
    const effectiveCap = this.getEffectiveMaxParticles();
    const waveSize = this.gentleMode ? 2 : this.random() < 0.55 ? 4 : 3;
    const anchorX = this.randomRange(this.width * 0.14, this.width * 0.86);

    for (let i = 0; i < waveSize; i += 1) {
      const offsetDirection = i === 0 ? 0 : i % 2 === 1 ? 1 : -1;
      const x =
        i === 0
          ? anchorX
          : this.wrapLaunchX(
              anchorX +
                offsetDirection *
                  this.randomRange(this.width * 0.16, this.width * 0.36),
            );
      const y = this.randomRange(this.height * 0.14, this.height * 0.5);

      // Climax prioritizes instant aerial bursts (78%) + ultra-fast streaks (22%)
      if (
        this.random() < 0.78 &&
        this.particles.length < Math.floor(effectiveCap * 0.92)
      ) {
        const kind = this.pickShellKind();
        const color =
          kind === 'willow' ? this.pickWillowColor() : this.pickPaletteColor();
        this.detonateShell(
          x,
          y,
          kind,
          color,
          this.randomRange(1.05, 1.45),
          true,
        );
        this.addScreenFlashPulse(0.04);
      } else if (this.rockets.length < maxConcurrentRockets) {
        this.spawnRocket({
          x,
          targetY: y,
          flightDurationSec: this.randomRange(0.36, 0.54),
          burstScale: this.randomRange(1.05, 1.35),
        });
      }
    }
  }

  private launchIntenseWave(
    maxConcurrentRockets: number,
    volleyChance: number,
  ): void {
    const effectiveCap = this.getEffectiveMaxParticles();
    const count = this.gentleMode
      ? this.random() < volleyChance
        ? 2
        : 1
      : this.random() < volleyChance
        ? 3
        : 2;

    const firstX = this.randomRange(this.width * 0.14, this.width * 0.86);

    for (let i = 0; i < count; i += 1) {
      const offsetDirection = i % 2 === 0 ? 1 : -1;
      const x =
        i === 0
          ? firstX
          : this.wrapLaunchX(
              firstX +
                offsetDirection *
                  this.randomRange(this.width * 0.16, this.width * 0.34),
            );
      const targetY = this.randomRange(this.height * 0.15, this.height * 0.48);

      // Mix of fast rising rockets (52%) and direct aerial blooms (48%)
      if (
        this.random() < 0.48 &&
        this.particles.length < Math.floor(effectiveCap * 0.86)
      ) {
        const kind = this.pickShellKind();
        const color =
          kind === 'willow' ? this.pickWillowColor() : this.pickPaletteColor();
        this.detonateShell(
          x,
          targetY,
          kind,
          color,
          this.randomRange(0.98, 1.3),
          false,
        );
      } else if (this.rockets.length < maxConcurrentRockets) {
        this.spawnRocket({
          x,
          targetY,
          flightDurationSec: this.randomRange(0.55, 0.85),
          burstScale: this.randomRange(1.0, 1.25),
        });
      }
    }
  }

  private launchAmbientWave(
    maxConcurrentRockets: number,
    volleyChance: number,
  ): void {
    if (
      maxConcurrentRockets <= 0 ||
      this.rockets.length >= maxConcurrentRockets
    ) {
      return;
    }

    const firstX = this.randomRange(this.width * 0.14, this.width * 0.86);
    this.spawnRocket({
      x: firstX,
      flightDurationSec: this.randomRange(0.82, 1.18),
      burstScale: this.randomRange(0.95, 1.2),
    });

    const effectiveVolleyChance = this.gentleMode
      ? volleyChance * 0.5
      : volleyChance;
    if (
      this.random() < effectiveVolleyChance &&
      this.rockets.length < maxConcurrentRockets
    ) {
      const direction = this.random() < 0.5 ? 1 : -1;
      const pairedX = this.wrapLaunchX(
        firstX + direction * this.randomRange(this.width * 0.2, this.width * 0.36),
      );
      this.spawnRocket({
        x: pairedX,
        flightDurationSec: this.randomRange(0.85, 1.2),
        burstScale: this.randomRange(0.95, 1.18),
      });
    }
  }

  private updatePendingBursts(dt: number, allowSpawn: boolean): void {
    if (!allowSpawn) {
      this.pendingBursts.length = 0;
      return;
    }

    for (let i = this.pendingBursts.length - 1; i >= 0; i -= 1) {
      const burst = this.pendingBursts[i];
      if (burst === undefined) {
        continue;
      }
      burst.delaySec -= dt;
      if (burst.delaySec <= 0) {
        swapPop(this.pendingBursts, i);
        this.detonateShell(
          burst.x,
          burst.y,
          burst.kind,
          burst.color,
          burst.scale,
          burst.largeHalo,
        );
        if (burst.flashPulse > 0) {
          this.addScreenFlashPulse(burst.flashPulse);
        }
      }
    }
  }

  private addScreenFlashPulse(amount: number): void {
    if (this.gentleMode || amount <= 0) {
      return;
    }
    if (this.timeSinceLastFlashPulseSec < MIN_FLASH_PULSE_INTERVAL_SEC) {
      return;
    }

    const clampedPulse = Math.min(MAX_SINGLE_FLASH_PULSE, amount);
    this.timeSinceLastFlashPulseSec = 0;
    this.screenFlash.secondaryEnergy = Math.min(
      MAX_SECONDARY_FLASH_ENERGY,
      this.screenFlash.secondaryEnergy + clampedPulse,
    );
    this.screenFlash.active = true;
    this.screenFlash.currentAlpha = this.computeScreenFlashAlpha();
  }

  private updateScreenFlash(dt: number): void {
    this.timeSinceLastFlashPulseSec = Math.min(
      10,
      this.timeSinceLastFlashPulseSec + dt,
    );

    if (!this.screenFlash.active) {
      this.screenFlash.currentAlpha = 0;
      return;
    }

    this.screenFlash.age += dt;
    if (this.screenFlash.secondaryEnergy > 0) {
      this.screenFlash.secondaryEnergy *= Math.exp(-dt * 5.2);
      if (this.screenFlash.secondaryEnergy < 0.004) {
        this.screenFlash.secondaryEnergy = 0;
      }
    }

    const totalDuration =
      this.screenFlash.attackSec + this.screenFlash.decaySec;
    if (
      this.screenFlash.age >= totalDuration &&
      this.screenFlash.secondaryEnergy <= 0
    ) {
      this.screenFlash.active = false;
      this.screenFlash.currentAlpha = 0;
      return;
    }

    this.screenFlash.currentAlpha = this.computeScreenFlashAlpha();
    if (this.screenFlash.currentAlpha <= 0.002 && this.screenFlash.age >= totalDuration) {
      this.screenFlash.active = false;
      this.screenFlash.currentAlpha = 0;
    }
  }

  private computeScreenFlashAlpha(): number {
    if (!this.screenFlash.active) {
      return 0;
    }

    const { age, attackSec, decaySec, peakScale, secondaryEnergy } =
      this.screenFlash;
    let envelope = 0;

    if (age <= attackSec) {
      const t = attackSec > 0 ? this.clamp(age / attackSec, 0, 1) : 1;
      // Optical onset starts visibly at ignition (0.35) and peaks sharply at ~45ms
      envelope = 0.35 + 0.65 * (1 - (1 - t) * (1 - t));
    } else if (age < attackSec + decaySec) {
      const decayProgress = this.clamp((age - attackSec) / decaySec, 0, 1);
      const remaining = 1 - decayProgress;
      envelope = remaining * remaining * Math.exp(-1.15 * decayProgress);
    }

    return this.clamp(envelope * peakScale + secondaryEnergy, 0, 1);
  }

  private wrapLaunchX(candidateX: number): number {
    const minX = this.width * 0.12;
    const maxX = this.width * 0.88;
    if (candidateX < minX) {
      return Math.min(maxX, candidateX + this.width * 0.42);
    }
    if (candidateX > maxX) {
      return Math.max(minX, candidateX - this.width * 0.42);
    }
    return candidateX;
  }

  private updateRockets(dt: number): void {
    const ascentGravity = 230;
    const exhaustBudget = Math.floor(this.getEffectiveMaxParticles() * 0.82);

    for (let i = this.rockets.length - 1; i >= 0; i -= 1) {
      const rocket = this.rockets[i];
      if (rocket === undefined) {
        continue;
      }

      rocket.age += dt;
      rocket.vy += ascentGravity * dt;

      const swayVx =
        Math.sin(rocket.age * rocket.swayFreq + rocket.swayPhase) *
        rocket.swayAmp;
      rocket.x += (rocket.vx + swayVx) * dt;
      rocket.y += rocket.vy * dt;

      rocket.trailHead = (rocket.trailHead + 1) % ROCKET_TRAIL_LENGTH;
      rocket.trailX[rocket.trailHead] = rocket.x;
      rocket.trailY[rocket.trailHead] = rocket.y;
      if (rocket.trailCount < ROCKET_TRAIL_LENGTH) {
        rocket.trailCount += 1;
      }

      rocket.sparkTimer -= dt;
      if (rocket.sparkTimer <= 0 && this.particles.length < exhaustBudget) {
        rocket.sparkTimer = 0.032;
        this.spawnExhaustSpark(rocket.x, rocket.y, rocket.vx, rocket.vy);
      }

      const reachedTarget =
        rocket.y <= rocket.targetY ||
        rocket.vy >= -28 ||
        rocket.age >= rocket.maxFlightSec;

      if (reachedTarget) {
        const rx = rocket.x;
        const ry = rocket.y;
        const rKind = rocket.shellKind;
        const rColor = rocket.color;
        const rScale = rocket.burstScale;

        const removed = swapPop(this.rockets, i);
        if (removed !== undefined && this.rocketPool.length < 32) {
          this.rocketPool.push(removed);
        }

        this.detonateShell(
          rx,
          ry,
          rKind,
          rColor,
          rScale,
          this.schedule.phase === 'climax',
        );
      }
    }
  }

  private updateFlashes(dt: number): void {
    for (let i = this.flashes.length - 1; i >= 0; i -= 1) {
      const flash = this.flashes[i];
      if (flash === undefined) {
        continue;
      }
      flash.age += dt;
      if (flash.age >= flash.duration) {
        swapPop(this.flashes, i);
      }
    }
  }

  private updateParticles(dt: number): void {
    const frameFactor = dt * 60;

    for (let i = this.particles.length - 1; i >= 0; i -= 1) {
      const particle = this.particles[i];
      if (particle === undefined) {
        continue;
      }

      particle.age += dt;
      if (particle.age >= particle.lifetime) {
        this.recycleParticleAt(i);
        continue;
      }

      const drag = Math.pow(particle.dragPerFrame, frameFactor);
      particle.vx *= drag;
      particle.vy = particle.vy * drag + particle.gravity * dt;
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;

      if (particle.maxTrailLength > 1) {
        let nextHead = particle.trailHead + 1;
        if (nextHead >= particle.maxTrailLength) {
          nextHead = 0;
        }
        particle.trailHead = nextHead;
        particle.trailX[nextHead] = particle.x;
        particle.trailY[nextHead] = particle.y;
        if (particle.trailCount < particle.maxTrailLength) {
          particle.trailCount += 1;
        }
      }

      if (
        !particle.hasSplit &&
        particle.splitAtProgress !== null &&
        particle.age / particle.lifetime >= particle.splitAtProgress
      ) {
        const sx = particle.x;
        const sy = particle.y;
        const svx = particle.vx;
        const svy = particle.vy;
        const sColor = particle.color;
        const sSecondary = particle.secondaryColor;

        particle.hasSplit = true;
        this.recycleParticleAt(i);
        this.spawnCrackleMicroBurst(sx, sy, svx, svy, sColor, sSecondary);
      }
    }
  }

  private recycleParticleAt(index: number): void {
    const removed = swapPop(this.particles, index);
    if (removed !== undefined && this.particlePool.length < this.maxParticles) {
      this.particlePool.push(removed);
    }
  }

  private spawnExhaustSpark(
    x: number,
    y: number,
    rocketVx: number,
    rocketVy: number,
  ): void {
    const sparkColor = this.tone === 'light' ? '#D97706' : '#FFD97D';
    this.pushParticle(
      x + this.randomRange(-2, 2),
      y + this.randomRange(1, 5),
      rocketVx * 0.15 + this.randomRange(-28, 28),
      Math.max(18, -rocketVy * 0.08) + this.randomRange(15, 52),
      this.randomRange(0.24, 0.42),
      0.94,
      165,
      this.randomRange(1.0, 1.8),
      sparkColor,
      0.15,
      0.72,
      3,
      false,
      'spark',
      null,
      sparkColor,
    );
  }

  private spawnChrysanthemum(
    x: number,
    y: number,
    color: string,
    speedScale: number,
  ): void {
    const count = this.scaleCount(this.randomInt(56, 78));
    const baseSpeed = this.randomRange(215, 295) * speedScale;

    for (let i = 0; i < count; i += 1) {
      const angle = (Math.PI * 2 * i) / count + this.randomRange(-0.07, 0.07);
      const elevation = this.randomRange(-1, 1);
      const shellDepth =
        0.55 + 0.45 * Math.sqrt(Math.max(0, 1 - elevation * elevation));
      const speed = baseSpeed * shellDepth * this.randomRange(0.9, 1.08);

      this.pushParticle(
        x,
        y,
        Math.cos(angle) * speed,
        Math.sin(angle) * speed,
        this.randomRange(1.25, 1.85),
        0.966,
        118,
        this.randomRange(2.4, 3.6),
        color,
        0.28,
        1,
        9,
        false,
        'star',
        null,
        color,
      );
    }
  }

  private spawnWillow(
    x: number,
    y: number,
    color: string,
    speedScale: number,
  ): void {
    const count = this.scaleCount(this.randomInt(44, 64));
    const baseSpeed = this.randomRange(185, 255) * speedScale;

    for (let i = 0; i < count; i += 1) {
      const angle = (Math.PI * 2 * i) / count + this.randomRange(-0.09, 0.09);
      const speed = baseSpeed * this.randomRange(0.58, 1.06);

      this.pushParticle(
        x,
        y,
        Math.cos(angle) * speed,
        Math.sin(angle) * speed - 12,
        this.randomRange(2.05, 2.85),
        0.946,
        82,
        this.randomRange(2.0, 3.1),
        color,
        0.2,
        0.96,
        PARTICLE_TRAIL_CAPACITY,
        true,
        'willow',
        null,
        color,
      );
    }
  }

  private spawnPeonyPistil(
    x: number,
    y: number,
    outerColor: string,
    innerColor: string,
    speedScale: number,
  ): void {
    const outerCount = this.scaleCount(this.randomInt(42, 58));
    const innerCount = this.scaleCount(this.randomInt(18, 28));
    const outerSpeed = this.randomRange(225, 295) * speedScale;
    const innerSpeed = outerSpeed * 0.48;

    for (let i = 0; i < outerCount; i += 1) {
      const angle =
        (Math.PI * 2 * i) / outerCount + this.randomRange(-0.08, 0.08);
      const speed = outerSpeed * this.randomRange(0.84, 1.06);

      this.pushParticle(
        x,
        y,
        Math.cos(angle) * speed,
        Math.sin(angle) * speed,
        this.randomRange(1.2, 1.65),
        0.962,
        112,
        this.randomRange(2.4, 3.6),
        outerColor,
        0.24,
        1,
        6,
        false,
        'star',
        null,
        innerColor,
      );
    }

    for (let i = 0; i < innerCount; i += 1) {
      const angle =
        (Math.PI * 2 * i) / innerCount + this.randomRange(-0.1, 0.1);
      const speed = innerSpeed * this.randomRange(0.75, 1.08);

      this.pushParticle(
        x,
        y,
        Math.cos(angle) * speed,
        Math.sin(angle) * speed,
        this.randomRange(0.95, 1.35),
        0.956,
        96,
        this.randomRange(2.2, 3.1),
        innerColor,
        0.22,
        1,
        4,
        true,
        'star',
        null,
        outerColor,
      );
    }
  }

  private spawnRing(
    x: number,
    y: number,
    ringColor: string,
    coreColor: string,
    speedScale: number,
  ): void {
    const ringCount = this.scaleCount(this.randomInt(36, 48));
    const coreCount = this.scaleCount(this.randomInt(14, 20));
    const ringSpeed = this.randomRange(225, 288) * speedScale;

    const tiltX = this.randomRange(0.35, 1.15);
    const roll = this.randomRange(0, Math.PI * 2);
    const cosTilt = Math.cos(tiltX);
    const sinTilt = Math.sin(tiltX);
    const cosRoll = Math.cos(roll);
    const sinRoll = Math.sin(roll);

    for (let i = 0; i < ringCount; i += 1) {
      const theta = (Math.PI * 2 * i) / ringCount;
      const localX = Math.cos(theta);
      const localY = Math.sin(theta) * cosTilt;
      const depthZ = Math.sin(theta) * sinTilt;

      const projX = localX * cosRoll - localY * sinRoll;
      const projY = localX * sinRoll + localY * cosRoll;
      const perspective = 1 + depthZ * 0.14;
      const jitter = this.randomRange(0.96, 1.04);

      this.pushParticle(
        x,
        y,
        projX * ringSpeed * perspective * jitter,
        projY * ringSpeed * perspective * jitter,
        this.randomRange(1.25, 1.68),
        0.964,
        94,
        this.randomRange(2.4, 3.5) * Math.max(0.8, perspective),
        ringColor,
        0.25,
        1,
        7,
        false,
        'star',
        null,
        coreColor,
      );
    }

    const coreSpeed = ringSpeed * 0.34;
    for (let i = 0; i < coreCount; i += 1) {
      const angle = this.randomRange(0, Math.PI * 2);
      const speed = coreSpeed * this.randomRange(0.35, 1.05);

      this.pushParticle(
        x,
        y,
        Math.cos(angle) * speed,
        Math.sin(angle) * speed,
        this.randomRange(1.0, 1.45),
        0.952,
        86,
        this.randomRange(2.1, 3.0),
        coreColor,
        0.2,
        0.95,
        4,
        true,
        'star',
        null,
        ringColor,
      );
    }
  }

  private spawnCrackle(
    x: number,
    y: number,
    primaryColor: string,
    sparkColor: string,
    speedScale: number,
  ): void {
    const primaryCount = this.scaleCount(this.randomInt(18, 26));
    const baseSpeed = this.randomRange(215, 276) * speedScale;

    for (let i = 0; i < primaryCount; i += 1) {
      const angle =
        (Math.PI * 2 * i) / primaryCount + this.randomRange(-0.14, 0.14);
      const speed = baseSpeed * this.randomRange(0.74, 1.08);

      this.pushParticle(
        x,
        y,
        Math.cos(angle) * speed,
        Math.sin(angle) * speed,
        this.randomRange(1.15, 1.5),
        0.964,
        108,
        this.randomRange(2.9, 4.1),
        primaryColor,
        0.3,
        1,
        6,
        false,
        'crackle-primary',
        this.randomRange(0.42, 0.56),
        sparkColor,
      );
    }
  }

  private spawnCrackleMicroBurst(
    x: number,
    y: number,
    vx: number,
    vy: number,
    primaryColor: string,
    secondaryColor: string,
  ): void {
    const microCount = this.gentleMode ? 3 : this.isMobileViewport() ? 4 : 5;
    const microColor = this.tone === 'light' ? secondaryColor : '#F8FAFF';

    for (let i = 0; i < microCount; i += 1) {
      const angle =
        (Math.PI * 2 * i) / microCount + this.randomRange(-0.35, 0.35);
      const speed = this.randomRange(56, 124);

      this.pushParticle(
        x,
        y,
        vx * 0.25 + Math.cos(angle) * speed,
        vy * 0.25 + Math.sin(angle) * speed,
        this.randomRange(0.32, 0.58),
        0.915,
        115,
        this.randomRange(1.6, 2.6),
        i % 2 === 0 ? microColor : primaryColor,
        0.35,
        1,
        3,
        !this.gentleMode,
        'crackle-micro',
        null,
        primaryColor,
      );
    }
  }

  private pushParticle(
    x: number,
    y: number,
    vx: number,
    vy: number,
    lifetime: number,
    dragPerFrame: number,
    gravity: number,
    size: number,
    color: string,
    hotCoreRatio: number,
    alphaScale: number,
    maxTrailLength: number,
    twinkle: boolean,
    role: ParticleRole,
    splitAtProgress: number | null,
    secondaryColor: string,
  ): void {
    if (this.particles.length >= this.getEffectiveMaxParticles()) {
      return;
    }

    const particle = this.particlePool.pop() ?? createEmptyParticle();
    const clampedTrailLen = this.clamp(
      Math.round(maxTrailLength),
      1,
      PARTICLE_TRAIL_CAPACITY,
    );

    particle.x = x;
    particle.y = y;
    particle.vx = vx;
    particle.vy = vy;
    particle.age = 0;
    particle.lifetime = lifetime;
    particle.dragPerFrame = dragPerFrame;
    particle.gravity = gravity;
    particle.size = size;
    particle.color = color;
    particle.coolingLut = getCoolingLut(color, this.tone === 'light');
    particle.hotCoreRatio = hotCoreRatio;
    particle.alphaScale = alphaScale;
    particle.maxTrailLength = clampedTrailLen;
    particle.trailX[0] = x;
    particle.trailY[0] = y;
    particle.trailHead = 0;
    particle.trailCount = 1;
    particle.twinkle = twinkle;
    particle.twinkleFreq =
      role === 'crackle-micro'
        ? this.randomRange(34, 52)
        : this.randomRange(16, 26);
    particle.twinklePhase = this.randomRange(0, Math.PI * 2);
    particle.role = role;
    particle.splitAtProgress = splitAtProgress;
    particle.hasSplit = false;
    particle.secondaryColor = secondaryColor;

    this.particles.push(particle);
  }

  private renderScreenFlash(
    ctx: CanvasRenderingContext2D,
    isLight: boolean,
  ): void {
    const strength = this.screenFlash.currentAlpha;
    if (!this.screenFlash.active || strength <= 0.002) {
      return;
    }

    const centerX = this.width * 0.5;
    const centerY = this.height * 0.28;
    const domeRadius = Math.max(
      180,
      Math.hypot(this.width * 0.65, this.height * 0.72),
    );

    const veilAlpha = strength * (isLight ? 0.14 : 0.18);
    const domePeakAlpha = strength * (isLight ? 0.34 : 0.44);

    ctx.globalAlpha = 1;
    ctx.fillStyle = isLight
      ? `rgba(255, 241, 206, ${veilAlpha.toFixed(3)})`
      : `rgba(255, 226, 166, ${veilAlpha.toFixed(3)})`;
    ctx.fillRect(0, 0, this.width, this.height);

    const gradient = ctx.createRadialGradient(
      centerX,
      centerY,
      0,
      centerX,
      centerY,
      domeRadius,
    );

    if (isLight) {
      gradient.addColorStop(
        0,
        `rgba(255, 249, 232, ${domePeakAlpha.toFixed(3)})`,
      );
      gradient.addColorStop(
        0.38,
        `rgba(255, 220, 145, ${(domePeakAlpha * 0.58).toFixed(3)})`,
      );
      gradient.addColorStop(
        0.74,
        `rgba(251, 191, 36, ${(domePeakAlpha * 0.2).toFixed(3)})`,
      );
      gradient.addColorStop(1, 'rgba(251, 191, 36, 0)');
    } else {
      gradient.addColorStop(
        0,
        `rgba(255, 250, 235, ${domePeakAlpha.toFixed(3)})`,
      );
      gradient.addColorStop(
        0.35,
        `rgba(255, 214, 130, ${(domePeakAlpha * 0.56).toFixed(3)})`,
      );
      gradient.addColorStop(
        0.72,
        `rgba(255, 166, 98, ${(domePeakAlpha * 0.22).toFixed(3)})`,
      );
      gradient.addColorStop(1, 'rgba(255, 150, 90, 0)');
    }

    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, this.width, this.height);
  }

  private renderFlashes(ctx: CanvasRenderingContext2D, isLight: boolean): void {
    for (let i = 0; i < this.flashes.length; i += 1) {
      const flash = this.flashes[i];
      if (flash === undefined) {
        continue;
      }

      const progress = this.clamp(flash.age / flash.duration, 0, 1);
      const radius = Math.max(8, flash.maxRadius * (0.28 + 0.72 * progress));
      const fade = (1 - progress) * (1 - progress);
      const boost = flash.intensity;
      const coreAlpha = Math.min(1, fade * boost * (isLight ? 0.34 : 0.68));
      const midAlpha = Math.min(1, fade * boost * (isLight ? 0.18 : 0.36));

      const gradient = ctx.createRadialGradient(
        flash.x,
        flash.y,
        0,
        flash.x,
        flash.y,
        radius,
      );
      gradient.addColorStop(
        0,
        isLight
          ? hexToRgba(flash.color, coreAlpha)
          : `rgba(255, 252, 240, ${coreAlpha.toFixed(3)})`,
      );
      gradient.addColorStop(0.38, hexToRgba(flash.color, midAlpha));
      gradient.addColorStop(1, hexToRgba(flash.color, 0));

      ctx.globalAlpha = 1;
      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.arc(flash.x, flash.y, radius, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  private renderRockets(ctx: CanvasRenderingContext2D, isLight: boolean): void {
    const tailColor = isLight ? '#B45309' : '#FFD97D';
    const tipColor = isLight ? '#D97706' : '#FFFDF5';

    for (let i = 0; i < this.rockets.length; i += 1) {
      const rocket = this.rockets[i];
      if (rocket === undefined) {
        continue;
      }

      const trailCount = rocket.trailCount;
      if (trailCount >= 2) {
        let prevIdx =
          (rocket.trailHead - trailCount + 1 + ROCKET_TRAIL_LENGTH) %
          ROCKET_TRAIL_LENGTH;
        let prevX = rocket.trailX[prevIdx] ?? rocket.x;
        let prevY = rocket.trailY[prevIdx] ?? rocket.y;

        ctx.strokeStyle = tailColor;
        for (let t = 1; t < trailCount; t += 1) {
          prevIdx += 1;
          if (prevIdx >= ROCKET_TRAIL_LENGTH) {
            prevIdx = 0;
          }
          const currX = rocket.trailX[prevIdx] ?? rocket.x;
          const currY = rocket.trailY[prevIdx] ?? rocket.y;

          const fraction = t / (trailCount - 1);
          ctx.globalAlpha = fraction * (isLight ? 0.72 : 0.85);
          ctx.lineWidth = 0.7 + fraction * 2.1;
          ctx.beginPath();
          ctx.moveTo(prevX, prevY);
          ctx.lineTo(currX, currY);
          ctx.stroke();

          prevX = currX;
          prevY = currY;
        }
      }

      ctx.globalAlpha = isLight ? 0.92 : 1;
      ctx.fillStyle = tipColor;
      ctx.beginPath();
      ctx.arc(rocket.x, rocket.y, 2.3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  private renderParticles(
    ctx: CanvasRenderingContext2D,
    isLight: boolean,
  ): void {
    const toneAlphaScale = isLight ? 0.92 : 1;

    for (let i = 0; i < this.particles.length; i += 1) {
      const particle = this.particles[i];
      if (particle === undefined) {
        continue;
      }

      const progress = this.clamp(particle.age / particle.lifetime, 0, 1);
      let alpha =
        particle.role === 'willow'
          ? Math.pow(1 - progress, 1.35)
          : Math.pow(1 - progress, 1.65);

      if (
        particle.twinkle &&
        !(this.gentleMode && particle.role === 'crackle-micro')
      ) {
        const wave = Math.sin(
          particle.age * particle.twinkleFreq + particle.twinklePhase,
        );
        if (particle.role === 'crackle-micro') {
          alpha *= wave > -0.15 ? 1 : 0.16;
        } else if (progress > 0.35) {
          alpha *= 0.62 + 0.38 * wave;
        }
      }

      alpha *= particle.alphaScale * toneAlphaScale;
      if (alpha <= 0.015) {
        continue;
      }

      let strokeColor = particle.color;
      if (progress < particle.hotCoreRatio && particle.hotCoreRatio > 0) {
        const lutIndex = Math.min(
          COOLING_LUT_STEPS - 1,
          Math.floor((progress / particle.hotCoreRatio) * COOLING_LUT_STEPS),
        );
        strokeColor = particle.coolingLut[lutIndex] ?? particle.color;
      }

      const trailCount = particle.trailCount;
      if (trailCount >= 2) {
        const maxLen = particle.maxTrailLength;
        let idx = (particle.trailHead - trailCount + 1 + maxLen) % maxLen;
        const startX = particle.trailX[idx] ?? particle.x;
        const startY = particle.trailY[idx] ?? particle.y;

        ctx.globalAlpha = alpha * (particle.role === 'willow' ? 0.68 : 0.54);
        ctx.strokeStyle = strokeColor;
        ctx.lineWidth = Math.max(
          0.85,
          particle.size * (1 - progress * 0.42) * 0.96,
        );
        ctx.beginPath();
        ctx.moveTo(startX, startY);
        for (let t = 1; t < trailCount; t += 1) {
          idx += 1;
          if (idx >= maxLen) {
            idx = 0;
          }
          ctx.lineTo(
            particle.trailX[idx] ?? particle.x,
            particle.trailY[idx] ?? particle.y,
          );
        }
        ctx.stroke();
      }

      const headRadius = Math.max(
        0.55,
        particle.size * (1 - progress * 0.42),
      );
      ctx.globalAlpha = alpha;
      ctx.fillStyle = strokeColor;
      ctx.beginPath();
      ctx.arc(particle.x, particle.y, headRadius, 0, Math.PI * 2);
      ctx.fill();

      if (!isLight && progress < 0.35 && particle.role !== 'spark') {
        ctx.globalAlpha = alpha * (1 - progress / 0.35) * 0.65;
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(
          particle.x,
          particle.y,
          Math.max(0.45, headRadius * 0.52),
          0,
          Math.PI * 2,
        );
        ctx.fill();
      }
    }
  }

  private buildVariedShellDeck(count: number): ShellKind[] {
    const deck: ShellKind[] = [];
    for (let i = 0; i < SHELL_KINDS.length && deck.length < count; i += 1) {
      const kind = SHELL_KINDS[i];
      if (kind !== undefined) {
        deck.push(kind);
      }
    }
    while (deck.length < count) {
      deck.push(this.pickShellKind());
    }
    // Fisher-Yates shuffle
    for (let i = deck.length - 1; i > 0; i -= 1) {
      const j = Math.floor(this.random() * (i + 1));
      const tmp = deck[i];
      const swapItem = deck[j];
      if (tmp !== undefined && swapItem !== undefined) {
        deck[i] = swapItem;
        deck[j] = tmp;
      }
    }
    return deck;
  }

  private isMobileViewport(): boolean {
    return this.width < MOBILE_BREAKPOINT_PX;
  }

  private getAdaptiveMaxCap(): number {
    return this.isMobileViewport()
      ? Math.min(this.maxParticles, MOBILE_MAX_ADAPTIVE_PARTICLES)
      : this.maxParticles;
  }

  private getAdaptiveMinCap(): number {
    return Math.min(this.minAdaptiveParticles, this.getAdaptiveMaxCap());
  }

  private getEffectiveMaxParticles(): number {
    const capped = Math.min(this.adaptiveBudget, this.getAdaptiveMaxCap());
    if (!this.gentleMode) {
      return Math.max(64, Math.round(capped));
    }
    const minGentleCap = Math.min(
      600,
      Math.max(64, Math.round(this.maxParticles * 0.5)),
    );
    return Math.max(minGentleCap, Math.round(capped * 0.5));
  }

  private scaleCount(desktopCount: number): number {
    let scale = this.isMobileViewport() ? MOBILE_DENSITY_SCALE : 1;
    if (this.gentleMode) {
      scale *= GENTLE_DENSITY_SCALE;
    }
    return Math.max(6, Math.round(desktopCount * scale));
  }

  private computeViewportSpeedScale(): number {
    const minDimension = Math.min(this.width, this.height);
    return this.clamp(minDimension / 680, 0.82, 1.52);
  }

  private computeHaloViewportScale(): number {
    const minDimension = Math.min(this.width, this.height);
    return this.clamp(minDimension / 640, 0.88, 1.48);
  }

  private pickShellKind(): ShellKind {
    let index = Math.floor(this.random() * SHELL_KINDS.length);
    if (index === this.lastShellIndex) {
      index =
        (index + 1 + Math.floor(this.random() * (SHELL_KINDS.length - 1))) %
        SHELL_KINDS.length;
    }
    this.lastShellIndex = index;
    return SHELL_KINDS[index] ?? 'chrysanthemum';
  }

  private pickPaletteColor(): string {
    const palette = this.tone === 'light' ? LIGHT_PALETTE : DARK_PALETTE;
    const index = Math.floor(this.random() * palette.length);
    return palette[index] ?? palette[0];
  }

  private pickContrastingColor(primaryColor: string): string {
    const palette = this.tone === 'light' ? LIGHT_PALETTE : DARK_PALETTE;
    const startIndex = Math.floor(this.random() * palette.length);
    for (let offset = 0; offset < palette.length; offset += 1) {
      const candidate = palette[(startIndex + offset) % palette.length];
      if (candidate !== undefined && candidate !== primaryColor) {
        return candidate;
      }
    }
    return palette[0];
  }

  private pickWillowColor(): string {
    const palette =
      this.tone === 'light' ? LIGHT_WILLOW_COLORS : DARK_WILLOW_COLORS;
    const index = Math.floor(this.random() * palette.length);
    return palette[index] ?? palette[0];
  }

  private randomRange(min: number, max: number): number {
    return min + this.random() * (max - min);
  }

  private randomInt(min: number, max: number): number {
    return Math.floor(this.randomRange(min, max + 1));
  }

  private clamp(value: number, min: number, max: number): number {
    return Math.max(min, Math.min(max, value));
  }
}
