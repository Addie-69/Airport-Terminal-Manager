import test from 'node:test';
import assert from 'node:assert/strict';
import { clampVolume, sanitizeAudioMixer, DEFAULT_AUDIO_MIXER } from '../audio/audioSettings';
import {
  createDefaultVehicleUpgrades,
  createInitialSaveV2,
  deriveUnlockedCountries,
  migrateSaveToV2,
} from './saveSystem';

test('audio mixer clamps out-of-range volumes and fills missing channels safely', () => {
  assert.equal(clampVolume(1.6, 0.5), 1);
  assert.equal(clampVolume(-0.4, 0.5), 0);
  assert.equal(clampVolume(Number.NaN, 0.42), 0.42);

  const sanitized = sanitizeAudioMixer({ music: 2.5, vehicleEngines: -1, uiSounds: 0.35 });
  assert.equal(sanitized.music, 1);
  assert.equal(sanitized.vehicleEngines, 0);
  assert.equal(sanitized.uiSounds, 0.35);
  assert.equal(sanitized.aircraftEngines, DEFAULT_AUDIO_MIXER.aircraftEngines);
  assert.equal(sanitized.announcements, DEFAULT_AUDIO_MIXER.announcements);
  assert.equal(sanitized.weatherAmbience, DEFAULT_AUDIO_MIXER.weatherAmbience);
});

test('deriveUnlockedCountries starts with INDIA and unlocks subsequent countries sequentially', () => {
  const base = deriveUnlockedCountries(['delhi']);
  assert.deepEqual(base, ['INDIA']);

  const withPartialIndia = deriveUnlockedCountries(['delhi', 'mumbai']);
  assert.deepEqual(withPartialIndia, ['INDIA']);

  const allIndia = ['delhi', 'mumbai', 'varanasi', 'lucknow'];
  const afterIndia = deriveUnlockedCountries(allIndia);
  assert.ok(afterIndia.includes('INDIA'));
  assert.ok(afterIndia.includes('PAKISTAN'));
  assert.ok(!afterIndia.includes('IRAQ'));

  const allIndiaPak = [...allIndia, 'islamabad', 'lahore', 'karachi'];
  const afterPak = deriveUnlockedCountries(allIndiaPak);
  assert.ok(afterPak.includes('IRAQ'));
  assert.ok(!afterPak.includes('IRAN'));
});

test('migrateSaveToV2 preserves legacy v1 career progress and attaches defaults', () => {
  const legacyV1 = {
    money: 18400,
    xp: 920,
    completedTurnarounds: 4,
    currentAirportId: 'lahore',
    unlockedAirportIds: ['delhi', 'mumbai', 'varanasi', 'lucknow', 'lahore'],
  };
  const v2 = migrateSaveToV2(legacyV1);
  assert.equal(v2.version, 2);
  assert.equal(v2.career.money, 18400);
  assert.equal(v2.career.xp, 920);
  assert.equal(v2.career.completedTurnarounds, 4);
  assert.equal(v2.career.currentAirportId, 'lahore');
  assert.ok(v2.career.unlockedAirportIds.includes('lahore'));
  assert.ok(v2.career.unlockedCountries.includes('PAKISTAN'));
  assert.equal(v2.settings.graphicsQuality, 'medium');
  assert.equal(v2.vehicles.catering_truck.owned, true);
  assert.equal(v2.vehicles.snow_plow.winterTyresLevel, 2);
});

test('migrateSaveToV2 sanitizes corrupt v2 fields safely', () => {
  const base = createInitialSaveV2();
  const dirty = {
    ...base,
    version: 2,
    career: {
      ...base.career,
      money: -500,
      xp: -10,
      unlockedAirportIds: ['tehran'],
    },
    vehicles: {
      ...createDefaultVehicleUpgrades(),
      fuel_bowser: {
        engineLevel: 99,
        brakesLevel: -2,
        winterTyresLevel: 2,
        owned: true,
        healthPct: 140,
        fuelPct: -20,
      },
    },
    settings: {
      graphicsQuality: 'ultra-broken',
      muted: true,
      touchControls: true,
      audio: { music: 9, weatherAmbience: -4 },
    },
  };

  const clean = migrateSaveToV2(dirty);
  assert.equal(clean.career.money, 0);
  assert.equal(clean.career.xp, 0);
  assert.ok(clean.career.unlockedAirportIds.includes('delhi'));
  assert.ok(clean.career.unlockedAirportIds.includes('tehran'));
  assert.equal(clean.vehicles.fuel_bowser.engineLevel, 3);
  assert.equal(clean.vehicles.fuel_bowser.brakesLevel, 1);
  assert.equal(clean.vehicles.fuel_bowser.healthPct, 100);
  assert.equal(clean.vehicles.fuel_bowser.fuelPct, 0);
  assert.equal(clean.settings.graphicsQuality, 'medium');
  assert.equal(clean.settings.muted, true);
  assert.equal(clean.settings.touchControls, true);
  assert.equal(clean.settings.audio.music, 1);
  assert.equal(clean.settings.audio.weatherAmbience, 0);
});
