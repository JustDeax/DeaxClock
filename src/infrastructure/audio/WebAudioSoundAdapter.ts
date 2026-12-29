import { err, ok, type Result, type SoundPresetId } from '../../domain';
import type { AudioError, AudioPort, PlaySoundOptions } from '../../application';

interface PresetToneSpec {
  readonly frequencies: readonly number[];
  readonly waveform: OscillatorType;
  readonly noteDurationSec: number;
  readonly repeatIntervalMs: number;
}

const PRESET_SPECS: Readonly<Record<SoundPresetId, PresetToneSpec>> = {
  chime: {
    frequencies: [523.25, 659.25, 783.99, 1046.5],
    waveform: 'sine',
    noteDurationSec: 0.22,
    repeatIntervalMs: 2200,
  },
  bell: {
    frequencies: [880, 1108.73, 1318.51],
    waveform: 'triangle',
    noteDurationSec: 0.28,
    repeatIntervalMs: 2000,
  },
  pulse: {
    frequencies: [660, 660, 880],
    waveform: 'sine',
    noteDurationSec: 0.14,
    repeatIntervalMs: 1400,
  },
  marimba: {
    frequencies: [440, 554.37, 659.25, 880],
    waveform: 'triangle',
    noteDurationSec: 0.18,
    repeatIntervalMs: 1800,
  },
  gentle: {
    frequencies: [392, 493.88, 587.33],
    waveform: 'sine',
    noteDurationSec: 0.34,
    repeatIntervalMs: 2600,
  },
};

const NOTE_PEAK_GAIN = 0.25;
const GRADUAL_INITIAL_GAIN = 0.06;
const GRADUAL_RAMP_DURATION_SEC = 20;

function createBrowserAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') {
    return null;
  }
  if (typeof window.AudioContext === 'function') {
    return new window.AudioContext();
  }
  return null;
}

export class WebAudioSoundAdapter implements AudioPort {
  private readonly audioContextFactory: () => AudioContext | null;
  private context: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private activeOscillators: OscillatorNode[] = [];
  private loopTimerId: ReturnType<typeof globalThis.setInterval> | null = null;
  private playing = false;

  public constructor(audioContextFactory?: () => AudioContext | null) {
    this.audioContextFactory = audioContextFactory ?? createBrowserAudioContext;
  }

  private ensureContext(): AudioContext | null {
    if (this.context === null) {
      this.context = this.audioContextFactory();
    }
    return this.context;
  }

  public async unlock(): Promise<Result<void, AudioError>> {
    const ctx = this.ensureContext();
    if (ctx === null) {
      return err({
        code: 'AUDIO_UNSUPPORTED',
        message: 'Web Audio API is not supported in this browser.',
      });
    }

    if (ctx.state === 'suspended') {
      try {
        await ctx.resume();
      } catch (resumeError: unknown) {
        return err({
          code: 'AUDIO_AUTOPLAY_BLOCKED',
          message:
            resumeError instanceof Error
              ? resumeError.message
              : 'Browser blocked audio unlock until user interaction.',
        });
      }
    }

    return ok(undefined);
  }

  public isPlaying(): boolean {
    return this.playing;
  }

  private scheduleMotif(
    ctx: AudioContext,
    spec: PresetToneSpec,
    outputNode: AudioNode,
  ): void {
    const baseTime = ctx.currentTime + 0.01;
    spec.frequencies.forEach((frequency, index) => {
      const oscillator = ctx.createOscillator();
      const gainNode = ctx.createGain();
      const startTime = baseTime + index * (spec.noteDurationSec * 0.85);
      const endTime = startTime + spec.noteDurationSec;

      oscillator.type = spec.waveform;
      oscillator.frequency.setValueAtTime(frequency, startTime);

      gainNode.gain.setValueAtTime(0.0008, startTime);
      gainNode.gain.exponentialRampToValueAtTime(
        NOTE_PEAK_GAIN,
        startTime + 0.035,
      );
      gainNode.gain.exponentialRampToValueAtTime(0.0008, endTime);

      oscillator.connect(gainNode);
      gainNode.connect(outputNode);

      oscillator.onended = () => {
        this.activeOscillators = this.activeOscillators.filter(
          (item) => item !== oscillator,
        );
        if (this.activeOscillators.length === 0 && this.loopTimerId === null) {
          this.playing = false;
        }
      };

      oscillator.start(startTime);
      oscillator.stop(endTime + 0.02);
      this.activeOscillators.push(oscillator);
    });
  }

  public playPreset(
    preset: SoundPresetId,
    options?: PlaySoundOptions,
  ): Result<void, AudioError> {
    const ctx = this.ensureContext();
    if (ctx === null) {
      return err({
        code: 'AUDIO_UNSUPPORTED',
        message: 'Web Audio API is not supported in this browser.',
      });
    }

    if (ctx.state === 'suspended') {
      void ctx.resume().catch((resumeError: unknown) => {
        console.warn(
          'AudioContext remains suspended due to browser autoplay policy.',
          resumeError,
        );
      });
    }

    try {
      this.stop();
      const spec = PRESET_SPECS[preset];
      const gradual = options?.graduallyIncrease === true;
      const shouldLoop = options?.loop === true;

      const masterGain = ctx.createGain();
      masterGain.connect(ctx.destination);
      if (gradual) {
        masterGain.gain.setValueAtTime(GRADUAL_INITIAL_GAIN, ctx.currentTime);
        masterGain.gain.linearRampToValueAtTime(
          1.0,
          ctx.currentTime + GRADUAL_RAMP_DURATION_SEC,
        );
      } else {
        masterGain.gain.setValueAtTime(1.0, ctx.currentTime);
      }
      this.masterGain = masterGain;

      this.playing = true;
      this.scheduleMotif(ctx, spec, masterGain);

      if (shouldLoop) {
        this.loopTimerId = globalThis.setInterval(() => {
          if (
            this.context === null ||
            this.masterGain === null ||
            !this.playing
          ) {
            return;
          }
          this.scheduleMotif(this.context, spec, this.masterGain);
        }, spec.repeatIntervalMs);
      }

      if (ctx.state === 'suspended') {
        return err({
          code: 'AUDIO_AUTOPLAY_BLOCKED',
          message:
            'Audio playback requires prior user interaction under browser autoplay policy.',
        });
      }

      return ok(undefined);
    } catch (error: unknown) {
      this.stop();
      return err({
        code: 'AUDIO_PLAYBACK_FAILED',
        message:
          error instanceof Error
            ? error.message
            : 'Web Audio playback failed.',
      });
    }
  }

  public stop(): void {
    if (this.loopTimerId !== null) {
      globalThis.clearInterval(this.loopTimerId);
      this.loopTimerId = null;
    }

    for (const oscillator of this.activeOscillators) {
      try {
        oscillator.stop();
        oscillator.disconnect();
      } catch (stopError: unknown) {
        console.debug('Oscillator already stopped.', stopError);
      }
    }
    this.activeOscillators = [];

    if (this.masterGain !== null) {
      try {
        this.masterGain.disconnect();
      } catch (disconnectError: unknown) {
        console.debug('Master gain already disconnected.', disconnectError);
      }
      this.masterGain = null;
    }

    this.playing = false;
  }
}
