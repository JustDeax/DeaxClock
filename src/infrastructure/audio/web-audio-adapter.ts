import { err, ok, type Result, type SoundPresetId } from '../../domain';
import type { AudioError, AudioPort, PlaySoundOptions } from '../../application';

interface PresetToneSpec {
  readonly frequencies: readonly number[];
  readonly waveform: OscillatorType;
  readonly noteDurationSec: number;
}

const PRESET_SPECS: Readonly<Record<SoundPresetId, PresetToneSpec>> = {
  chime: { frequencies: [523.25, 659.25, 783.99], waveform: 'sine', noteDurationSec: 0.22 },
  bell: { frequencies: [880, 1108.73], waveform: 'triangle', noteDurationSec: 0.28 },
  pulse: { frequencies: [660, 660, 880], waveform: 'sine', noteDurationSec: 0.14 },
  marimba: { frequencies: [440, 554.37, 659.25], waveform: 'triangle', noteDurationSec: 0.18 },
  gentle: { frequencies: [392, 493.88, 587.33], waveform: 'sine', noteDurationSec: 0.3 },
};

export class WebAudioAdapter implements AudioPort {
  private context: AudioContext | null = null;
  private activeOscillators: OscillatorNode[] = [];

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined' || typeof window.AudioContext === 'undefined') {
      return null;
    }
    if (this.context === null) {
      this.context = new window.AudioContext();
    }
    if (this.context.state === 'suspended') {
      void this.context.resume().catch((resumeError: unknown) => {
        console.warn('Unable to resume AudioContext.', resumeError);
      });
    }
    return this.context;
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

    try {
      this.stop();
      const spec = PRESET_SPECS[preset];
      const baseTime = ctx.currentTime;
      const peakGain = options?.graduallyIncrease ? 0.14 : 0.2;

      spec.frequencies.forEach((frequency, index) => {
        const oscillator = ctx.createOscillator();
        const gainNode = ctx.createGain();
        const startTime = baseTime + index * (spec.noteDurationSec * 0.85);
        const endTime = startTime + spec.noteDurationSec;

        oscillator.type = spec.waveform;
        oscillator.frequency.setValueAtTime(frequency, startTime);

        gainNode.gain.setValueAtTime(0.001, startTime);
        gainNode.gain.exponentialRampToValueAtTime(peakGain, startTime + 0.04);
        gainNode.gain.exponentialRampToValueAtTime(0.001, endTime);

        oscillator.connect(gainNode);
        gainNode.connect(ctx.destination);

        oscillator.start(startTime);
        oscillator.stop(endTime + 0.02);
        this.activeOscillators.push(oscillator);
      });

      return ok(undefined);
    } catch (error: unknown) {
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
    for (const oscillator of this.activeOscillators) {
      try {
        oscillator.stop();
        oscillator.disconnect();
      } catch (stopError: unknown) {
        console.debug('Oscillator already stopped.', stopError);
      }
    }
    this.activeOscillators = [];
  }
}
