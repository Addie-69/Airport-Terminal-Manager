export interface AudioMixerSettings {
  music: number; // 0..1 cold-weather ambient pad & piano
  vehicleEngines: number; // 0..1 ground vehicle drivetrain & horn
  aircraftEngines: number; // 0..1 distant jet turbine & GPU hum
  announcements: number; // 0..1 terminal boarding chimes & gate announcements
  weatherAmbience: number; // 0..1 wind, rain & snowstorm bed
  uiSounds: number; // 0..1 step chimes, mission rewards, hitch clicks
}

export const DEFAULT_AUDIO_MIXER: AudioMixerSettings = {
  music: 0.42,
  vehicleEngines: 0.68,
  aircraftEngines: 0.45,
  announcements: 0.55,
  weatherAmbience: 0.52,
  uiSounds: 0.65,
};

export function clampVolume(value: number, fallback = 0.5): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.max(0, Math.min(1, value));
}

export function sanitizeAudioMixer(raw?: Partial<AudioMixerSettings> | null): AudioMixerSettings {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_AUDIO_MIXER };
  return {
    music: clampVolume(raw.music ?? DEFAULT_AUDIO_MIXER.music, DEFAULT_AUDIO_MIXER.music),
    vehicleEngines: clampVolume(
      raw.vehicleEngines ?? DEFAULT_AUDIO_MIXER.vehicleEngines,
      DEFAULT_AUDIO_MIXER.vehicleEngines,
    ),
    aircraftEngines: clampVolume(
      raw.aircraftEngines ?? DEFAULT_AUDIO_MIXER.aircraftEngines,
      DEFAULT_AUDIO_MIXER.aircraftEngines,
    ),
    announcements: clampVolume(
      raw.announcements ?? DEFAULT_AUDIO_MIXER.announcements,
      DEFAULT_AUDIO_MIXER.announcements,
    ),
    weatherAmbience: clampVolume(
      raw.weatherAmbience ?? DEFAULT_AUDIO_MIXER.weatherAmbience,
      DEFAULT_AUDIO_MIXER.weatherAmbience,
    ),
    uiSounds: clampVolume(
      raw.uiSounds ?? DEFAULT_AUDIO_MIXER.uiSounds,
      DEFAULT_AUDIO_MIXER.uiSounds,
    ),
  };
}
