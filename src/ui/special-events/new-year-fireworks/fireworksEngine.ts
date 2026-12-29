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
  readonly random?: () => number;
}

export interface SpawnRocketOptions {
  readonly shellKind?: ShellKind;
  readonly x?: number;
  readonly targetX?: number;
  readonly targetY?: number;
}

export interface FireworksEngineStats {
  readonly rockets: number;
  readonly particles: number;
  readonly flashes: number;
}

interface TrailPoint {
  readonly x: number;
  readonly y: number;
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
  trail: TrailPoint[];
  sparkTimer: number;
}

interface BurstFlash {
  readonly x: number;
  readonly y: number;
  readonly color: string;
  readonly maxRadius: number;
  age: number;
  readonly duration: number;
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
  colorRgb: RgbColor;
  coreRgb: RgbColor;
  hotCoreRatio: number;
  alphaScale: number;
  trail: TrailPoint[];
  maxTrailLength: number;
  twinkle: boolean;
  twinkleFreq: number;
  twinklePhase: number;
  role: ParticleRole;
  splitAtProgress: number | null;
  hasSplit: boolean;
  secondaryColor: string;
}

const DEFAULT_MAX_PARTICLES = 750;
const MOBILE_BREAKPOINT_PX = 768;
const MOBILE_DENSITY_SCALE = 0.68;
const MAX_STEP_SEC = 0.05;
const ROCKET_TRAIL_LENGTH = 9;
const BURST_FLASH_DURATION_SEC = 0.22;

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

function mixRgbToCss(from: RgbColor, to: RgbColor, t: number): string {
  const clamped = Math.max(0, Math.min(1, t));
  const r = Math.round(from.r + (to.r - from.r) * clamped);
  const g = Math.round(from.g + (to.g - from.g) * clamped);
  const b = Math.round(from.b + (to.b - from.b) * clamped);
  return `rgb(${r}, ${g}, ${b})`;
}

function hexToRgba(hex: string, alpha: number): string {
  const { r, g, b } = parseHexToRgb(hex);
  const clamped = Math.max(0, Math.min(1, alpha));
  return `rgba(${r}, ${g}, ${b}, ${clamped.toFixed(3)})`;
}

export class FireworksEngine {
  private width: number;
  private height: number;
  private readonly maxParticles: number;
  private readonly random: () => number;

  private schedule: NewYearScheduleSnapshot = IDLE_NEW_YEAR_SCHEDULE;
  private tone: FireworksTone = 'dark';
  private rockets: Rocket[] = [];
  private particles: Particle[] = [];
  private flashes: BurstFlash[] = [];
  private nextLaunchTimerSec = 0.25;
  private lastShellIndex = -1;

  public constructor(options: FireworksEngineOptions) {
    this.width = Math.max(1, options.width);
    this.height = Math.max(1, options.height);
    this.maxParticles = Math.max(
      64,
      Math.round(options.maxParticles ?? DEFAULT_MAX_PARTICLES),
    );
    this.random = options.random ?? Math.random;
  }

  public resize(width: number, height: number): void {
    this.width = Math.max(1, width);
    this.height = Math.max(1, height);
  }

  public setSchedule(schedule: NewYearScheduleSnapshot): void {
    const wasActive = this.schedule.active;
    this.schedule = schedule;

    if (!wasActive && schedule.active) {
      this.nextLaunchTimerSec = Math.min(this.nextLaunchTimerSec, 0.28);
    }
  }

  public setTone(tone: FireworksTone): void {
    this.tone = tone;
  }

  public clear(): void {
    this.rockets = [];
    this.particles = [];
    this.flashes = [];
    this.nextLaunchTimerSec = 0.25;
  }

  public getStats(): FireworksEngineStats {
    return {
      rockets: this.rockets.length,
      particles: this.particles.length,
      flashes: this.flashes.length,
    };
  }

  public hasActiveEntities(): boolean {
    return (
      this.rockets.length > 0 ||
      this.particles.length > 0 ||
      this.flashes.length > 0
    );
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
        : this.randomRange(this.height * 0.14, this.height * 0.46);

    const leanOffset = this.randomRange(-this.width * 0.075, this.width * 0.075);
    const targetX =
      options?.targetX !== undefined
        ? this.clamp(options.targetX, this.width * 0.1, this.width * 0.9)
        : this.clamp(startX + leanOffset, this.width * 0.1, this.width * 0.9);

    const travelHeight = Math.max(80, startY - targetY);
    const flightDuration = this.randomRange(0.76, 1.18);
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

    this.rockets.push({
      x: startX,
      y: startY,
      vx: initialVx,
      vy: initialVy,
      targetY,
      age: 0,
      maxFlightSec: flightDuration * 1.15,
      swayAmp: this.randomRange(10, 24),
      swayFreq: this.randomRange(6.5, 11.5),
      swayPhase: this.randomRange(0, Math.PI * 2),
      shellKind,
      color,
      trail: [{ x: startX, y: startY }],
      sparkTimer: 0,
    });

    return true;
  }

  public detonateShell(
    x: number,
    y: number,
    kind: ShellKind,
    preferredColor?: string,
  ): void {
    const primaryColor =
      preferredColor ??
      (kind === 'willow' ? this.pickWillowColor() : this.pickPaletteColor());
    const secondaryColor = this.pickContrastingColor(primaryColor);
    const speedScale = this.computeViewportSpeedScale();

    this.flashes.push({
      x,
      y,
      color: primaryColor,
      maxRadius: this.randomRange(74, 128) * speedScale,
      age: 0,
      duration: BURST_FLASH_DURATION_SEC,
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

    this.renderFlashes(ctx, isLight);
    this.renderRockets(ctx, isLight);
    this.renderParticles(ctx, isLight);

    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
  }

  private launchScheduledWave(): void {
    const {
      maxConcurrentRockets,
      volleyChance,
      minLaunchIntervalSec,
      maxLaunchIntervalSec,
      intensity,
    } = this.schedule;

    if (
      maxConcurrentRockets > 0 &&
      this.rockets.length < maxConcurrentRockets
    ) {
      const firstX = this.randomRange(this.width * 0.14, this.width * 0.86);
      this.spawnRocket({ x: firstX });

      if (
        this.random() < volleyChance &&
        this.rockets.length < maxConcurrentRockets
      ) {
        const extraCount =
          intensity === 'finale' && this.random() < 0.45 ? 2 : 1;

        for (let i = 0; i < extraCount; i += 1) {
          if (this.rockets.length >= maxConcurrentRockets) {
            break;
          }
          const offsetDirection = i % 2 === 0 ? 1 : -1;
          const shiftedX = this.wrapLaunchX(
            firstX +
              offsetDirection *
                this.randomRange(this.width * 0.16, this.width * 0.32),
          );
          this.spawnRocket({ x: shiftedX });
        }
      }
    }

    const minDelay = Math.max(0.15, minLaunchIntervalSec);
    const maxDelay = Math.max(minDelay, maxLaunchIntervalSec);
    this.nextLaunchTimerSec = this.randomRange(minDelay, maxDelay);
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
    const exhaustBudget = Math.floor(this.maxParticles * 0.84);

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

      rocket.trail.push({ x: rocket.x, y: rocket.y });
      if (rocket.trail.length > ROCKET_TRAIL_LENGTH) {
        rocket.trail.shift();
      }

      rocket.sparkTimer -= dt;
      if (rocket.sparkTimer <= 0 && this.particles.length < exhaustBudget) {
        rocket.sparkTimer = 0.028;
        this.spawnExhaustSpark(rocket.x, rocket.y, rocket.vx, rocket.vy);
      }

      const reachedTarget =
        rocket.y <= rocket.targetY ||
        rocket.vy >= -28 ||
        rocket.age >= rocket.maxFlightSec;

      if (reachedTarget) {
        this.rockets.splice(i, 1);
        this.detonateShell(rocket.x, rocket.y, rocket.shellKind, rocket.color);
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
        this.flashes.splice(i, 1);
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
        this.particles.splice(i, 1);
        continue;
      }

      const drag = Math.pow(particle.dragPerFrame, frameFactor);
      particle.vx *= drag;
      particle.vy = particle.vy * drag + particle.gravity * dt;
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;

      if (particle.maxTrailLength > 1) {
        particle.trail.push({ x: particle.x, y: particle.y });
        if (particle.trail.length > particle.maxTrailLength) {
          particle.trail.shift();
        }
      }

      if (
        !particle.hasSplit &&
        particle.splitAtProgress !== null &&
        particle.age / particle.lifetime >= particle.splitAtProgress
      ) {
        particle.hasSplit = true;
        this.spawnCrackleMicroBurst(particle);
        this.particles.splice(i, 1);
      }
    }
  }

  private spawnExhaustSpark(
    x: number,
    y: number,
    rocketVx: number,
    rocketVy: number,
  ): void {
    const sparkColor = this.tone === 'light' ? '#D97706' : '#FFD97D';
    this.pushParticle({
      x: x + this.randomRange(-2, 2),
      y: y + this.randomRange(1, 5),
      vx: rocketVx * 0.15 + this.randomRange(-28, 28),
      vy: Math.max(18, -rocketVy * 0.08) + this.randomRange(15, 52),
      lifetime: this.randomRange(0.24, 0.44),
      dragPerFrame: 0.94,
      gravity: 165,
      size: this.randomRange(1.0, 1.8),
      color: sparkColor,
      hotCoreRatio: 0.15,
      alphaScale: 0.72,
      maxTrailLength: 3,
      twinkle: false,
      role: 'spark',
      splitAtProgress: null,
      secondaryColor: sparkColor,
    });
  }

  private spawnChrysanthemum(
    x: number,
    y: number,
    color: string,
    speedScale: number,
  ): void {
    const count = this.scaleCount(this.randomInt(56, 80));
    const baseSpeed = this.randomRange(185, 255) * speedScale;

    for (let i = 0; i < count; i += 1) {
      const angle =
        (Math.PI * 2 * i) / count + this.randomRange(-0.07, 0.07);
      const elevation = this.randomRange(-1, 1);
      const shellDepth = 0.55 + 0.45 * Math.sqrt(Math.max(0, 1 - elevation * elevation));
      const speed = baseSpeed * shellDepth * this.randomRange(0.9, 1.08);

      this.pushParticle({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        lifetime: this.randomRange(1.25, 1.85),
        dragPerFrame: 0.966,
        gravity: 118,
        size: this.randomRange(1.9, 2.8),
        color,
        hotCoreRatio: 0.28,
        alphaScale: 1,
        maxTrailLength: 9,
        twinkle: false,
        role: 'star',
        splitAtProgress: null,
        secondaryColor: color,
      });
    }
  }

  private spawnWillow(
    x: number,
    y: number,
    color: string,
    speedScale: number,
  ): void {
    const count = this.scaleCount(this.randomInt(46, 66));
    const baseSpeed = this.randomRange(160, 220) * speedScale;

    for (let i = 0; i < count; i += 1) {
      const angle =
        (Math.PI * 2 * i) / count + this.randomRange(-0.09, 0.09);
      const speed = baseSpeed * this.randomRange(0.58, 1.06);

      this.pushParticle({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 12,
        lifetime: this.randomRange(2.1, 2.9),
        dragPerFrame: 0.946,
        gravity: 82,
        size: this.randomRange(1.6, 2.5),
        color,
        hotCoreRatio: 0.2,
        alphaScale: 0.96,
        maxTrailLength: 12,
        twinkle: true,
        role: 'willow',
        splitAtProgress: null,
        secondaryColor: color,
      });
    }
  }

  private spawnPeonyPistil(
    x: number,
    y: number,
    outerColor: string,
    innerColor: string,
    speedScale: number,
  ): void {
    const outerCount = this.scaleCount(this.randomInt(44, 60));
    const innerCount = this.scaleCount(this.randomInt(20, 30));
    const outerSpeed = this.randomRange(195, 255) * speedScale;
    const innerSpeed = outerSpeed * 0.48;

    for (let i = 0; i < outerCount; i += 1) {
      const angle =
        (Math.PI * 2 * i) / outerCount + this.randomRange(-0.08, 0.08);
      const speed = outerSpeed * this.randomRange(0.84, 1.06);

      this.pushParticle({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        lifetime: this.randomRange(1.2, 1.65),
        dragPerFrame: 0.962,
        gravity: 112,
        size: this.randomRange(2.0, 2.9),
        color: outerColor,
        hotCoreRatio: 0.24,
        alphaScale: 1,
        maxTrailLength: 6,
        twinkle: false,
        role: 'star',
        splitAtProgress: null,
        secondaryColor: innerColor,
      });
    }

    for (let i = 0; i < innerCount; i += 1) {
      const angle =
        (Math.PI * 2 * i) / innerCount + this.randomRange(-0.1, 0.1);
      const speed = innerSpeed * this.randomRange(0.75, 1.08);

      this.pushParticle({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        lifetime: this.randomRange(0.95, 1.35),
        dragPerFrame: 0.956,
        gravity: 96,
        size: this.randomRange(1.8, 2.5),
        color: innerColor,
        hotCoreRatio: 0.22,
        alphaScale: 1,
        maxTrailLength: 4,
        twinkle: true,
        role: 'star',
        splitAtProgress: null,
        secondaryColor: outerColor,
      });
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
    const coreCount = this.scaleCount(this.randomInt(14, 22));
    const ringSpeed = this.randomRange(195, 250) * speedScale;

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

      this.pushParticle({
        x,
        y,
        vx: projX * ringSpeed * perspective * jitter,
        vy: projY * ringSpeed * perspective * jitter,
        lifetime: this.randomRange(1.25, 1.68),
        dragPerFrame: 0.964,
        gravity: 94,
        size: this.randomRange(1.8, 2.7) * Math.max(0.8, perspective),
        color: ringColor,
        hotCoreRatio: 0.25,
        alphaScale: 1,
        maxTrailLength: 7,
        twinkle: false,
        role: 'star',
        splitAtProgress: null,
        secondaryColor: coreColor,
      });
    }

    const coreSpeed = ringSpeed * 0.34;
    for (let i = 0; i < coreCount; i += 1) {
      const angle = this.randomRange(0, Math.PI * 2);
      const speed = coreSpeed * this.randomRange(0.35, 1.05);

      this.pushParticle({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        lifetime: this.randomRange(1.0, 1.45),
        dragPerFrame: 0.952,
        gravity: 86,
        size: this.randomRange(1.6, 2.4),
        color: coreColor,
        hotCoreRatio: 0.2,
        alphaScale: 0.95,
        maxTrailLength: 4,
        twinkle: true,
        role: 'star',
        splitAtProgress: null,
        secondaryColor: ringColor,
      });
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
    const baseSpeed = this.randomRange(185, 240) * speedScale;

    for (let i = 0; i < primaryCount; i += 1) {
      const angle =
        (Math.PI * 2 * i) / primaryCount + this.randomRange(-0.14, 0.14);
      const speed = baseSpeed * this.randomRange(0.74, 1.08);

      this.pushParticle({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        lifetime: this.randomRange(1.15, 1.5),
        dragPerFrame: 0.964,
        gravity: 108,
        size: this.randomRange(2.4, 3.3),
        color: primaryColor,
        hotCoreRatio: 0.3,
        alphaScale: 1,
        maxTrailLength: 6,
        twinkle: false,
        role: 'crackle-primary',
        splitAtProgress: this.randomRange(0.42, 0.56),
        secondaryColor: sparkColor,
      });
    }
  }

  private spawnCrackleMicroBurst(source: Particle): void {
    const microCount = this.isMobileViewport() ? 4 : 5;
    const microColor =
      this.tone === 'light' ? source.secondaryColor : '#F8FAFF';

    for (let i = 0; i < microCount; i += 1) {
      const angle =
        (Math.PI * 2 * i) / microCount + this.randomRange(-0.35, 0.35);
      const speed = this.randomRange(48, 108);

      this.pushParticle({
        x: source.x,
        y: source.y,
        vx: source.vx * 0.25 + Math.cos(angle) * speed,
        vy: source.vy * 0.25 + Math.sin(angle) * speed,
        lifetime: this.randomRange(0.32, 0.58),
        dragPerFrame: 0.915,
        gravity: 115,
        size: this.randomRange(1.3, 2.2),
        color: i % 2 === 0 ? microColor : source.color,
        hotCoreRatio: 0.35,
        alphaScale: 1,
        maxTrailLength: 3,
        twinkle: true,
        role: 'crackle-micro',
        splitAtProgress: null,
        secondaryColor: source.color,
      });
    }
  }

  private pushParticle(input: {
    readonly x: number;
    readonly y: number;
    readonly vx: number;
    readonly vy: number;
    readonly lifetime: number;
    readonly dragPerFrame: number;
    readonly gravity: number;
    readonly size: number;
    readonly color: string;
    readonly hotCoreRatio: number;
    readonly alphaScale: number;
    readonly maxTrailLength: number;
    readonly twinkle: boolean;
    readonly role: ParticleRole;
    readonly splitAtProgress: number | null;
    readonly secondaryColor: string;
  }): void {
    if (this.particles.length >= this.maxParticles) {
      return;
    }

    const colorRgb = parseHexToRgb(input.color);
    const coreRgb = this.tone === 'light' ? LIGHT_HOT_CORE : DARK_HOT_CORE;

    this.particles.push({
      x: input.x,
      y: input.y,
      vx: input.vx,
      vy: input.vy,
      age: 0,
      lifetime: input.lifetime,
      dragPerFrame: input.dragPerFrame,
      gravity: input.gravity,
      size: input.size,
      color: input.color,
      colorRgb,
      coreRgb,
      hotCoreRatio: input.hotCoreRatio,
      alphaScale: input.alphaScale,
      trail:
        input.maxTrailLength > 1 ? [{ x: input.x, y: input.y }] : [],
      maxTrailLength: input.maxTrailLength,
      twinkle: input.twinkle,
      twinkleFreq:
        input.role === 'crackle-micro'
          ? this.randomRange(34, 52)
          : this.randomRange(16, 26),
      twinklePhase: this.randomRange(0, Math.PI * 2),
      role: input.role,
      splitAtProgress: input.splitAtProgress,
      hasSplit: false,
      secondaryColor: input.secondaryColor,
    });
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
      const coreAlpha = fade * (isLight ? 0.32 : 0.62);
      const midAlpha = fade * (isLight ? 0.16 : 0.34);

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

      const trailLen = rocket.trail.length;
      if (trailLen >= 2) {
        for (let t = 1; t < trailLen; t += 1) {
          const prev = rocket.trail[t - 1];
          const curr = rocket.trail[t];
          if (prev === undefined || curr === undefined) {
            continue;
          }
          const fraction = t / (trailLen - 1);
          ctx.globalAlpha = fraction * (isLight ? 0.72 : 0.85);
          ctx.strokeStyle = tailColor;
          ctx.lineWidth = 0.7 + fraction * 2.1;
          ctx.beginPath();
          ctx.moveTo(prev.x, prev.y);
          ctx.lineTo(curr.x, curr.y);
          ctx.stroke();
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

      if (particle.twinkle) {
        const wave = Math.sin(
          particle.age * particle.twinkleFreq + particle.twinklePhase,
        );
        if (particle.role === 'crackle-micro') {
          alpha *= wave > -0.15 ? 1 : 0.16;
        } else if (progress > 0.35) {
          alpha *= 0.62 + 0.38 * wave;
        }
      }

      alpha *= particle.alphaScale * (isLight ? 0.92 : 1);
      if (alpha <= 0.015) {
        continue;
      }

      const strokeColor =
        progress < particle.hotCoreRatio && particle.hotCoreRatio > 0
          ? mixRgbToCss(
              particle.coreRgb,
              particle.colorRgb,
              progress / particle.hotCoreRatio,
            )
          : particle.color;

      const trailLen = particle.trail.length;
      if (trailLen >= 2) {
        const start = particle.trail[0];
        if (start !== undefined) {
          ctx.globalAlpha =
            alpha * (particle.role === 'willow' ? 0.68 : 0.54);
          ctx.strokeStyle = strokeColor;
          ctx.lineWidth = Math.max(
            0.65,
            particle.size * (1 - progress * 0.45) * 0.9,
          );
          ctx.beginPath();
          ctx.moveTo(start.x, start.y);
          for (let t = 1; t < trailLen; t += 1) {
            const point = particle.trail[t];
            if (point !== undefined) {
              ctx.lineTo(point.x, point.y);
            }
          }
          ctx.stroke();
        }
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

  private isMobileViewport(): boolean {
    return this.width < MOBILE_BREAKPOINT_PX;
  }

  private scaleCount(desktopCount: number): number {
    const scale = this.isMobileViewport() ? MOBILE_DENSITY_SCALE : 1;
    return Math.max(8, Math.round(desktopCount * scale));
  }

  private computeViewportSpeedScale(): number {
    const minDimension = Math.min(this.width, this.height);
    return this.clamp(minDimension / 820, 0.62, 1.18);
  }

  private pickShellKind(): ShellKind {
    let index = Math.floor(this.random() * SHELL_KINDS.length);
    if (index === this.lastShellIndex) {
      index = (index + 1 + Math.floor(this.random() * (SHELL_KINDS.length - 1))) % SHELL_KINDS.length;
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
