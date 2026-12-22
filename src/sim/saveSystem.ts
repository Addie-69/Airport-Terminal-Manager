import { ApronSimulationState, WeatherId } from './apronSimulation';
import { CareerState, createInitialCareerState, getRankForXp, loadCareerState } from './groundOpsMissions';
import { SeasonId, COUNTRY_UNLOCK_ORDER, getAirportsByCountry } from './worldAirports';
import { AudioMixerSettings, DEFAULT_AUDIO_MIXER, sanitizeAudioMixer } from '../audio/audioSettings';
import { createDefaultFleetState, FleetProgressionState, sanitizeFleetState } from './fleetAndCrew';

export type GraphicsQuality = 'low' | 'medium' | 'high';

export type DrivableVehicleId =
  | 'baggage_tug'
  | 'fuel_bowser'
  | 'catering_truck'
  | 'pushback_tractor'
  | 'snow_plow'
  | 'deice_truck';

export interface VehicleUpgradeRecord {
  engineLevel: number; // 1..3
  brakesLevel: number; // 1..3
  winterTyresLevel: number; // 1..3
  owned: boolean;
  healthPct: number; // 0..100
  fuelPct: number; // 0..100
}

export type UniformStyleId =
  | 'high_vis'
  | 'manager_navy'
  | 'director_gold'
  | 'executive_slate';

export type HeadwearId = 'none' | 'cap' | 'helmet' | 'hijab' | 'turban';

export interface PlayerProfile {
  completed: boolean;
  name: string;
  skinTone: string;
  uniformStyle: UniformStyleId;
  uniformColor: string;
  hairColor: string;
  headwear: HeadwearId;
  accentColor: string;
}

export interface PlayerStats {
  onTimeDepartures: number;
  lateDepartures: number;
  totalEarnedMoney: number;
  ratingPct: number;
}

export function createDefaultPlayerProfile(): PlayerProfile {
  return {
    completed: false,
    name: 'Captain',
    skinTone: '#d9a47c',
    uniformStyle: 'high_vis',
    uniformColor: '#0f2744',
    hairColor: '#1f1b18',
    headwear: 'cap',
    accentColor: '#f59e0b',
  };
}

export function createDefaultPlayerStats(): PlayerStats {
  return {
    onTimeDepartures: 0,
    lateDepartures: 0,
    totalEarnedMoney: 0,
    ratingPct: 100,
  };
}

export function sanitizePlayerProfile(raw: unknown): PlayerProfile {
  const def = createDefaultPlayerProfile();
  if (!raw || typeof raw !== 'object') return def;
  const o = raw as Partial<PlayerProfile>;
  const validStyles = new Set<UniformStyleId>(['high_vis', 'manager_navy', 'director_gold', 'executive_slate']);
  const validHeadwear = new Set<HeadwearId>(['none', 'cap', 'helmet', 'hijab', 'turban']);
  const safeStr = (v: unknown, fallback: string, maxLen: number) =>
    typeof v === 'string' && v.trim().length > 0 ? v.trim().slice(0, maxLen) : fallback;
  const safeHex = (v: unknown, fallback: string) =>
    typeof v === 'string' && /^#[0-9a-fA-F]{6}$/.test(v) ? v : fallback;
  return {
    completed: Boolean(o.completed),
    name: safeStr(o.name, def.name, 24),
    skinTone: safeHex(o.skinTone, def.skinTone),
    uniformStyle: validStyles.has(o.uniformStyle as UniformStyleId)
      ? (o.uniformStyle as UniformStyleId)
      : def.uniformStyle,
    uniformColor: safeHex(o.uniformColor, def.uniformColor),
    hairColor: safeHex(o.hairColor, def.hairColor),
    headwear: validHeadwear.has(o.headwear as HeadwearId)
      ? (o.headwear as HeadwearId)
      : def.headwear,
    accentColor: safeHex(o.accentColor, def.accentColor),
  };
}

export function sanitizePlayerStats(raw: unknown): PlayerStats {
  const def = createDefaultPlayerStats();
  if (!raw || typeof raw !== 'object') return def;
  const o = raw as Partial<PlayerStats>;
  return {
    onTimeDepartures: Math.max(0, Math.round(Number(o.onTimeDepartures) || 0)),
    lateDepartures: Math.max(0, Math.round(Number(o.lateDepartures) || 0)),
    totalEarnedMoney: Math.max(0, Math.round(Number(o.totalEarnedMoney) || 0)),
    ratingPct: Math.max(0, Math.min(100, Number.isFinite(o.ratingPct) ? Math.round(Number(o.ratingPct)) : 100)),
  };
}

export interface SaveDataV2 {
  version: 2;
  savedAt: number;
  career: {
    money: number;
    xp: number;
    completedTurnarounds: number;
    currentAirportId: string;
    unlockedAirportIds: string[];
    unlockedCountries: string[];
    completedMissionIds: string[];
    introSeen: boolean;
    tutorialSeen?: boolean;
    reputation: number;
    achievements: string[];
    completedChallengeIds: string[];
  };
  vehicles: Record<DrivableVehicleId, VehicleUpgradeRecord>;
  fleet: FleetProgressionState;
  world: {
    season: SeasonId;
    weather: WeatherId;
    dayHour: number;
    dayCycleAuto: boolean;
    scheduleSummary: Array<{
      id: string;
      flightNumber: string;
      state: string;
      gate: string;
    }>;
  };
  profile?: PlayerProfile;
  stats?: PlayerStats;
  settings: {
    graphicsQuality: GraphicsQuality;
    fpsTarget?: 30 | 60;
    muted: boolean;
    touchControls: boolean | null;
    cameraSensitivity?: number;
    audio: AudioMixerSettings;
  };
}

export const SAVE_STORAGE_KEY_V2 = 'addiethedev_airport_ops_save_v2';
export const LEGACY_SAVE_KEY_V1 = 'china_hub_apron_career_v1';

export function createDefaultVehicleUpgrades(): Record<DrivableVehicleId, VehicleUpgradeRecord> {
  const base = (): VehicleUpgradeRecord => ({
    engineLevel: 1,
    brakesLevel: 1,
    winterTyresLevel: 1,
    owned: true,
    healthPct: 100,
    fuelPct: 100,
  });
  return {
    baggage_tug: base(),
    fuel_bowser: base(),
    catering_truck: base(),
    pushback_tractor: base(),
    snow_plow: { ...base(), winterTyresLevel: 2 },
    deice_truck: base(),
  };
}

export function deriveUnlockedCountries(unlockedAirportIds: string[]): string[] {
  const result: string[] = ['INDIA'];
  for (let i = 1; i < COUNTRY_UNLOCK_ORDER.length; i++) {
    const prev = COUNTRY_UNLOCK_ORDER[i - 1];
    const prevAirports = getAirportsByCountry(prev);
    const prevComplete = prevAirports.length > 0 && prevAirports.every((a) => unlockedAirportIds.includes(a.id));
    if (prevComplete) {
      result.push(COUNTRY_UNLOCK_ORDER[i]);
    } else {
      break;
    }
  }
  return result;
}

export function createInitialSaveV2(legacyCareer?: CareerState): SaveDataV2 {
  const c = legacyCareer ?? createInitialCareerState();
  return {
    version: 2,
    savedAt: Date.now(),
    career: {
      money: c.money,
      xp: c.xp,
      completedTurnarounds: c.completedTurnarounds,
      currentAirportId: c.currentAirportId,
      unlockedAirportIds: [...c.unlockedAirportIds],
      unlockedCountries: deriveUnlockedCountries(c.unlockedAirportIds),
      completedMissionIds: [],
      introSeen: false,
      tutorialSeen: false,
      reputation: 0,
      achievements: [],
      completedChallengeIds: [],
    },
    vehicles: createDefaultVehicleUpgrades(),
    fleet: createDefaultFleetState(),
    world: {
      season: 'winter',
      weather: 'heavy_snow',
      dayHour: 17.75,
      dayCycleAuto: false,
      scheduleSummary: [],
    },
    profile: createDefaultPlayerProfile(),
    stats: createDefaultPlayerStats(),
    settings: {
      graphicsQuality: 'medium',
      fpsTarget: 60,
      muted: false,
      touchControls: null,
      cameraSensitivity: 1.0,
      audio: { ...DEFAULT_AUDIO_MIXER },
    },
  };
}

export function migrateSaveToV2(raw: unknown, legacyFallback?: CareerState): SaveDataV2 {
  const fallback = createInitialSaveV2(legacyFallback);
  if (!raw || typeof raw !== 'object') return fallback;
  const obj = raw as Record<string, unknown>;

  if (obj.version === 2 && obj.career && typeof obj.career === 'object') {
    const c = obj.career as Partial<SaveDataV2['career']>;
    const unlockedAirportIds = Array.isArray(c.unlockedAirportIds)
      ? Array.from(new Set(['delhi', ...c.unlockedAirportIds.filter((v): v is string => typeof v === 'string')]))
      : fallback.career.unlockedAirportIds;
    const rawVehicles = (obj.vehicles ?? {}) as Partial<Record<DrivableVehicleId, Partial<VehicleUpgradeRecord>>>;
    const defaultVehicles = createDefaultVehicleUpgrades();
    (Object.keys(defaultVehicles) as DrivableVehicleId[]).forEach((vid) => {
      const src = rawVehicles[vid];
      if (src && typeof src === 'object') {
        defaultVehicles[vid] = {
          engineLevel: Math.max(1, Math.min(3, Math.round(Number(src.engineLevel) || 1))),
          brakesLevel: Math.max(1, Math.min(3, Math.round(Number(src.brakesLevel) || 1))),
          winterTyresLevel: Math.max(1, Math.min(3, Math.round(Number(src.winterTyresLevel) || 1))),
          owned: src.owned !== false,
          healthPct: Math.max(0, Math.min(100, Number.isFinite(src.healthPct) ? Number(src.healthPct) : 100)),
          fuelPct: Math.max(0, Math.min(100, Number.isFinite(src.fuelPct) ? Number(src.fuelPct) : 100)),
        };
      }
    });

    const w = (obj.world ?? {}) as Partial<SaveDataV2['world']>;
    const s = (obj.settings ?? {}) as Partial<SaveDataV2['settings']>;
    const quality: GraphicsQuality =
      s.graphicsQuality === 'low' || s.graphicsQuality === 'medium' || s.graphicsQuality === 'high'
        ? s.graphicsQuality
        : 'medium';

    return {
      version: 2,
      savedAt: typeof obj.savedAt === 'number' ? obj.savedAt : Date.now(),
      career: {
        money: typeof c.money === 'number' && Number.isFinite(c.money) ? Math.max(0, c.money) : fallback.career.money,
        xp: typeof c.xp === 'number' && Number.isFinite(c.xp) ? Math.max(0, c.xp) : fallback.career.xp,
        completedTurnarounds:
          typeof c.completedTurnarounds === 'number' && Number.isFinite(c.completedTurnarounds)
            ? Math.max(0, c.completedTurnarounds)
            : fallback.career.completedTurnarounds,
        currentAirportId:
          typeof c.currentAirportId === 'string' && c.currentAirportId.length > 0
            ? c.currentAirportId
            : 'delhi',
        unlockedAirportIds,
        unlockedCountries: deriveUnlockedCountries(unlockedAirportIds),
        completedMissionIds: Array.isArray(c.completedMissionIds)
          ? c.completedMissionIds.filter((v): v is string => typeof v === 'string').slice(-60)
          : [],
        introSeen:
          typeof c.introSeen === 'boolean'
            ? c.introSeen
            : (Number(c.xp) || 0) > 0 || (Number(c.completedTurnarounds) || 0) > 0,
        tutorialSeen: typeof c.tutorialSeen === 'boolean' ? c.tutorialSeen : false,
        reputation:
          typeof c.reputation === 'number' && Number.isFinite(c.reputation)
            ? Math.max(0, Math.round(c.reputation))
            : 0,
        achievements: Array.isArray(c.achievements)
          ? c.achievements.filter((v): v is string => typeof v === 'string').slice(-60)
          : [],
        completedChallengeIds: Array.isArray(c.completedChallengeIds)
          ? c.completedChallengeIds.filter((v): v is string => typeof v === 'string').slice(-40)
          : [],
      },
      vehicles: defaultVehicles,
      fleet: sanitizeFleetState((obj as { fleet?: unknown }).fleet),
      world: {
        season:
          w.season === 'spring' || w.season === 'summer' || w.season === 'autumn' || w.season === 'winter'
            ? w.season
            : fallback.world.season,
        weather: typeof w.weather === 'string' ? (w.weather as WeatherId) : fallback.world.weather,
        dayHour: typeof w.dayHour === 'number' && Number.isFinite(w.dayHour) ? ((w.dayHour % 24) + 24) % 24 : fallback.world.dayHour,
        dayCycleAuto: Boolean(w.dayCycleAuto),
        scheduleSummary: Array.isArray(w.scheduleSummary) ? w.scheduleSummary.slice(0, 12) : [],
      },
      profile: sanitizePlayerProfile((obj as { profile?: unknown }).profile),
      stats: sanitizePlayerStats((obj as { stats?: unknown }).stats),
      settings: {
        graphicsQuality: quality,
        fpsTarget: s.fpsTarget === 30 || s.fpsTarget === 60 ? s.fpsTarget : 60,
        muted: Boolean(s.muted),
        touchControls: typeof s.touchControls === 'boolean' ? s.touchControls : null,
        cameraSensitivity:
          typeof s.cameraSensitivity === 'number' && Number.isFinite(s.cameraSensitivity)
            ? Math.max(0.3, Math.min(2.0, s.cameraSensitivity))
            : 1.0,
        audio: sanitizeAudioMixer(s.audio),
      },
    };
  }

  // Migrate legacy v1 shape ({ money, xp, completedTurnarounds, currentAirportId, unlockedAirportIds })
  const xp = typeof obj.xp === 'number' && Number.isFinite(obj.xp) ? Math.max(0, obj.xp) : fallback.career.xp;
  const money = typeof obj.money === 'number' && Number.isFinite(obj.money) ? Math.max(0, obj.money) : fallback.career.money;
  const completedTurnarounds =
    typeof obj.completedTurnarounds === 'number' && Number.isFinite(obj.completedTurnarounds)
      ? Math.max(0, obj.completedTurnarounds)
      : fallback.career.completedTurnarounds;
  const unlockedAirportIds = Array.isArray(obj.unlockedAirportIds)
    ? Array.from(new Set(['delhi', ...obj.unlockedAirportIds.filter((v): v is string => typeof v === 'string')]))
    : fallback.career.unlockedAirportIds;
  return {
    ...fallback,
    career: {
      ...fallback.career,
      money,
      xp,
      completedTurnarounds,
      currentAirportId:
        typeof obj.currentAirportId === 'string' && obj.currentAirportId.length > 0
          ? obj.currentAirportId
          : 'delhi',
      unlockedAirportIds,
      unlockedCountries: deriveUnlockedCountries(unlockedAirportIds),
      introSeen: xp > 0 || completedTurnarounds > 0,
    },
  };
}

export function hasSavedProgress(save: SaveDataV2): boolean {
  return (
    save.career.xp > 0 ||
    save.career.completedTurnarounds > 0 ||
    save.career.reputation > 0 ||
    save.career.achievements.length > 0 ||
    save.career.introSeen
  );
}

export function loadSaveDataV2(): SaveDataV2 {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return createInitialSaveV2();
    }
    const rawV2 = window.localStorage.getItem(SAVE_STORAGE_KEY_V2);
    if (rawV2) {
      return migrateSaveToV2(JSON.parse(rawV2));
    }
    const rawV1 = window.localStorage.getItem(LEGACY_SAVE_KEY_V1);
    if (rawV1) {
      const migrated = migrateSaveToV2(JSON.parse(rawV1), loadCareerState());
      window.localStorage.setItem(SAVE_STORAGE_KEY_V2, JSON.stringify(migrated));
      return migrated;
    }
  } catch {
    // ignore storage errors
  }
  return createInitialSaveV2();
}

export function persistSaveDataV2(save: SaveDataV2): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(
      SAVE_STORAGE_KEY_V2,
      JSON.stringify({ ...save, version: 2, savedAt: Date.now() }),
    );
    // Keep legacy key mirrored for backward compatibility
    window.localStorage.setItem(
      LEGACY_SAVE_KEY_V1,
      JSON.stringify({
        money: save.career.money,
        xp: save.career.xp,
        completedTurnarounds: save.career.completedTurnarounds,
        currentAirportId: save.career.currentAirportId,
        unlockedAirportIds: save.career.unlockedAirportIds,
      }),
    );
  } catch {
    // ignore quota errors
  }
}

export function buildSaveSnapshotFromRuntime(
  prev: SaveDataV2,
  career: CareerState,
  sim: ApronSimulationState,
  overrides?: Partial<SaveDataV2['settings']>,
): SaveDataV2 {
  const rank = getRankForXp(career.xp);
  void rank;
  return {
    ...prev,
    version: 2,
    savedAt: Date.now(),
    career: {
      ...prev.career,
      money: career.money,
      xp: career.xp,
      completedTurnarounds: career.completedTurnarounds,
      currentAirportId: career.currentAirportId,
      unlockedAirportIds: [...career.unlockedAirportIds],
      unlockedCountries: deriveUnlockedCountries(career.unlockedAirportIds),
    },
    world: {
      season: sim.season,
      weather: sim.weather,
      dayHour: sim.dayHour,
      dayCycleAuto: sim.dayCycleAuto,
      scheduleSummary: sim.flightSchedule.slice(0, 12).map((f) => ({
        id: f.id,
        flightNumber: f.flightNumber,
        state: f.status,
        gate: f.gateId,
      })),
    },
    settings: overrides ? { ...prev.settings, ...overrides } : prev.settings,
  };
}
