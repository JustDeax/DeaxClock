import type { Result, SoundPresetId } from '../../domain';

export interface AudioError {
  readonly code: 'AUDIO_UNSUPPORTED' | 'AUDIO_PLAYBACK_FAILED';
  readonly message: string;
}

export interface PlaySoundOptions {
  readonly graduallyIncrease?: boolean;
  readonly loop?: boolean;
}

export interface AudioPort {
  playPreset(
    preset: SoundPresetId,
    options?: PlaySoundOptions,
  ): Result<void, AudioError>;
  stop(): void;
}
