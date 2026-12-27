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

export class WebAudioSoundAdapter implements AudioPort {
  private context: AudioContext | null = null;
  private activeOscillators: OscillatorNode[] = [];
  private loopTimerId: number | null = null;
  private playing = false;

  private getAudioContextConstructor(): typeof AudioContext | null {
    if (typeof window === 'undefined') {
      return null;
    }
    if (typeof window.AudioContext === 'function') {
      return window.AudioContext;
    }
    return null;
  }

  private ensureContext(): AudioContext | null {
    const AudioCtx = this.getAudioContextConstructor();
    if (AudioCtx === null) {
      return null;
    }
    if (this.context === null) {
      this.context = new AudioCtx();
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
    peakGain: number,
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
        Math.max(0.002, peakGain),
        startTime + 0.035,
      );
      gainNode.gain.exponentialRampToValueAtTime(0.0008, endTime);

      oscillator.connect(gainNode);
      gainNode.connect(ctx.destination);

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

      let cycleIndex = 0;
      const gainForCycle = (cycle: number): number => {
        if (!gradual) {
          return 0.22;
        }
        return Math.min(0.26, 0.05 + cycle * 0.045);
      };

      this.playing = true;
      this.scheduleMotif(ctx, spec, gainForCycle(cycleIndex));

      if (shouldLoop && typeof window !== 'undefined') {
        this.loopTimerId = window.setInterval(() => {
          if (this.context === null || !this.playing) {
            return;
          }
          cycleIndex += 1;
          this.scheduleMotif(this.context, spec, gainForCycle(cycleIndex));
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
      this.playing = false;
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
    if (this.loopTimerId !== null && typeof window !== 'undefined') {
      window.clearInterval(this.loopTimerId);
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
    this.playing = false;
  }
}
