import type { AircraftTypeId, WeatherId } from './apronSimulation';

export type AirlineId = 'farhan' | 'addie' | 'mddie' | 'aahan' | 'mursal' | 'samir';

export type AircraftCategory = 'passenger' | 'private' | 'business';

export type LiveryPatternId =
  | 'classic_cheatline'
  | 'swept_ribbon'
  | 'executive_split'
  | 'horizon_wave'
  | 'royal_stripe'
  | 'diagonal_tail';

export type AirlineLogoMotif =
  | 'crescent_wings'
  | 'sky_compass'
  | 'delta_crest'
  | 'twin_star'
  | 'royal_crown'
  | 'apex_falcon';

export interface AirlineCompany {
  id: AirlineId;
  name: string;
  shortName: string;
  code: string;
  callsign: string;
  hubAirportId: string;
  hubIata: string;
  tagline: string;
  foundedYear: number;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  bellyColor: string;
  tailTextColor: string;
  liveryPattern: LiveryPatternId;
  logoMotif: AirlineLogoMotif;
  /** Sequential progression order (1 = starter, 6 = most prestigious) */
  unlockOrder: number;
  /** Unlock price in unified in-game currency ($) */
  unlockPrice: number;
  /** Minimum manager level required to unlock */
  requiredLevel: number;
  /** Payout multiplier applied to service steps and turnaround bonuses */
  rewardMultiplier: number;
  /** Scheduled turnaround countdown window in seconds (tighter for higher tiers) */
  turnaroundTimeSec: number;
  /** Tier label displayed in airline progression cards */
  prestigeLabel: string;
}

export interface FlightHistoryRecord {
  id: string;
  flightNumber: string;
  originIata: string;
  destinationIata: string;
  departedAt: string;
  arrivedAt: string;
  distanceKm: number;
  durationMin: number;
  status: 'Landed' | 'Delayed';
}

export interface FleetAircraftSpecs {
  lengthM: number;
  wingspanM: number;
  massTons: number;
  seats: number;
  maxRangeKm: number;
  cruiseKmh: number;
  cruiseAltFt: number;
  /** Base taxi speed (km/h) within 15–30 km/h range */
  taxiKmhBase: number;
  /** Base takeoff rotation speed Vr (km/h) — passenger 250–290 km/h */
  rotationVrKmhBase: number;
  /** Base approach speed Vapp (km/h) — passenger 230–270 km/h */
  approachVappKmhBase: number;
  engineCount: number;
}

export interface FleetAircraftProfile {
  id: string;
  airlineId: AirlineId;
  airlineName: string;
  airlineCode: string;
  callsign: string;
  flightPrefix: string;
  defaultFlightNumber: string;
  name: string;
  registration: string;
  category: AircraftCategory;
  model: AircraftTypeId;
  modelDisplayName: string;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  bellyColor: string;
  liveryPattern: LiveryPatternId;
  logoMotif: AirlineLogoMotif;
  specs: FleetAircraftSpecs;
  initialHistory: FlightHistoryRecord[];
}

export interface AdjustedSpeedEnvelope {
  taxiKmh: number;
  rotationVrKmh: number;
  liftoffKmh: number;
  approachVappKmh: number;
  touchdownKmh: number;
  rolloutExitKmh: number;
  accelMs2: number;
  brakeMs2: number;
}

export const AIRLINE_COMPANIES: AirlineCompany[] = [
  {
    id: 'farhan',
    name: 'Farhan Express',
    shortName: 'Farhan',
    code: 'FHN',
    callsign: 'FARHAN',
    hubAirportId: 'delhi',
    hubIata: 'DEL',
    tagline: 'Emerald Wings Across Continents',
    foundedYear: 2014,
    primaryColor: '#047857',
    secondaryColor: '#f59e0b',
    accentColor: '#10b981',
    bellyColor: '#d1fae5',
    tailTextColor: '#fef3c7',
    liveryPattern: 'classic_cheatline',
    logoMotif: 'crescent_wings',
    unlockOrder: 1,
    unlockPrice: 0,
    requiredLevel: 1,
    rewardMultiplier: 1.0,
    turnaroundTimeSec: 210,
    prestigeLabel: 'Starter Carrier',
  },
  {
    id: 'aahan',
    name: 'Aahan Airways',
    shortName: 'Aahan',
    code: 'AHN',
    callsign: 'AAHAN',
    hubAirportId: 'shanghai',
    hubIata: 'PVG',
    tagline: 'Connecting Eastern & Western Skies',
    foundedYear: 2019,
    primaryColor: '#0f766e',
    secondaryColor: '#f97316',
    accentColor: '#14b8a6',
    bellyColor: '#ccfbf1',
    tailTextColor: '#ffedd5',
    liveryPattern: 'horizon_wave',
    logoMotif: 'twin_star',
    unlockOrder: 2,
    unlockPrice: 32000,
    requiredLevel: 3,
    rewardMultiplier: 1.2,
    turnaroundTimeSec: 195,
    prestigeLabel: 'Regional Partner',
  },
  {
    id: 'mddie',
    name: 'Mddie Aviation',
    shortName: 'Mddie',
    code: 'MDD',
    callsign: 'MDDIEJET',
    hubAirportId: 'najaf',
    hubIata: 'NJF',
    tagline: 'Crimson Heritage & Luxury Charters',
    foundedYear: 2016,
    primaryColor: '#9f1239',
    secondaryColor: '#fbbf24',
    accentColor: '#e11d48',
    bellyColor: '#ffe4e6',
    tailTextColor: '#fef3c7',
    liveryPattern: 'executive_split',
    logoMotif: 'delta_crest',
    unlockOrder: 3,
    unlockPrice: 78000,
    requiredLevel: 5,
    rewardMultiplier: 1.45,
    turnaroundTimeSec: 185,
    prestigeLabel: 'Premier Charter',
  },
  {
    id: 'mursal',
    name: 'Mursal Airlines',
    shortName: 'Mursal',
    code: 'MRS',
    callsign: 'MURSAL',
    hubAirportId: 'tehran',
    hubIata: 'IKA',
    tagline: 'Sovereign Comfort Above the Clouds',
    foundedYear: 2013,
    primaryColor: '#1e293b',
    secondaryColor: '#eab308',
    accentColor: '#ca8a04',
    bellyColor: '#e2e8f0',
    tailTextColor: '#fef08a',
    liveryPattern: 'royal_stripe',
    logoMotif: 'royal_crown',
    unlockOrder: 4,
    unlockPrice: 155000,
    requiredLevel: 7,
    rewardMultiplier: 1.75,
    turnaroundTimeSec: 170,
    prestigeLabel: 'Executive Line',
  },
  {
    id: 'samir',
    name: 'Samir Air',
    shortName: 'Samir',
    code: 'SMR',
    callsign: 'SAMIRAIR',
    hubAirportId: 'islamabad',
    hubIata: 'ISB',
    tagline: 'Fast Horizon Express',
    foundedYear: 2020,
    primaryColor: '#4338ca',
    secondaryColor: '#22d3ee',
    accentColor: '#6366f1',
    bellyColor: '#e0e7ff',
    tailTextColor: '#cffafe',
    liveryPattern: 'diagonal_tail',
    logoMotif: 'apex_falcon',
    unlockOrder: 5,
    unlockPrice: 265000,
    requiredLevel: 9,
    rewardMultiplier: 2.05,
    turnaroundTimeSec: 158,
    prestigeLabel: 'Flagship Fleet',
  },
  {
    id: 'addie',
    name: 'Addie Airlines',
    shortName: 'Addie',
    code: 'ADD',
    callsign: 'SKYADDIE',
    hubAirportId: 'mumbai',
    hubIata: 'BOM',
    tagline: 'The Pinnacle of Global Aviation',
    foundedYear: 2017,
    primaryColor: '#1d4ed8',
    secondaryColor: '#38bdf8',
    accentColor: '#0284c7',
    bellyColor: '#dbeafe',
    tailTextColor: '#f0f9ff',
    liveryPattern: 'swept_ribbon',
    logoMotif: 'sky_compass',
    unlockOrder: 6,
    unlockPrice: 450000,
    requiredLevel: 12,
    rewardMultiplier: 2.4,
    turnaroundTimeSec: 145,
    prestigeLabel: 'Prestige Flagship',
  },
];

export const AIRLINE_UNLOCK_ORDER: AirlineId[] = AIRLINE_COMPANIES.map((a) => a.id);

export function formatCurrency(amount: number): string {
  const rounded = Math.round(amount);
  const abs = Math.abs(rounded).toLocaleString('en-US');
  return rounded < 0 ? `-$${abs}` : `$${abs}`;
}

export function getPreviousAirline(id: AirlineId): AirlineCompany | null {
  const idx = AIRLINE_COMPANIES.findIndex((a) => a.id === id);
  return idx > 0 ? AIRLINE_COMPANIES[idx - 1] : null;
}

export function canUnlockAirline(
  id: AirlineId,
  unlockedAirlineIds: AirlineId[],
  money: number,
  level: number,
): { ok: boolean; reason?: string; airline: AirlineCompany } {
  const airline = getAirlineById(id);
  if (unlockedAirlineIds.includes(id)) {
    return { ok: false, reason: 'Already unlocked', airline };
  }
  const prev = getPreviousAirline(id);
  if (prev && !unlockedAirlineIds.includes(prev.id)) {
    return { ok: false, reason: `Unlock ${prev.name} first`, airline };
  }
  if (level < airline.requiredLevel) {
    return { ok: false, reason: `Requires Level ${airline.requiredLevel}`, airline };
  }
  if (money < airline.unlockPrice) {
    return { ok: false, reason: `Need ${formatCurrency(airline.unlockPrice)}`, airline };
  }
  return { ok: true, airline };
}

export const MODEL_SPECS: Record<
  AircraftTypeId,
  { displayName: string } & FleetAircraftSpecs
> = {
  A320: {
    displayName: 'Airbus A320neo',
    lengthM: 37.6,
    wingspanM: 35.8,
    massTons: 79,
    seats: 180,
    maxRangeKm: 6300,
    cruiseKmh: 840,
    cruiseAltFt: 37000,
    taxiKmhBase: 24,
    rotationVrKmhBase: 262,
    approachVappKmhBase: 244,
    engineCount: 2,
  },
  C919: {
    displayName: 'COMAC C919',
    lengthM: 38.9,
    wingspanM: 35.8,
    massTons: 77,
    seats: 168,
    maxRangeKm: 5555,
    cruiseKmh: 835,
    cruiseAltFt: 36000,
    taxiKmhBase: 23,
    rotationVrKmhBase: 260,
    approachVappKmhBase: 242,
    engineCount: 2,
  },
  ARJ21: {
    displayName: 'Regional ARJ21',
    lengthM: 33.5,
    wingspanM: 27.3,
    massTons: 44,
    seats: 90,
    maxRangeKm: 3700,
    cruiseKmh: 785,
    cruiseAltFt: 33000,
    taxiKmhBase: 26,
    rotationVrKmhBase: 252,
    approachVappKmhBase: 234,
    engineCount: 2,
  },
  B787: {
    displayName: 'Boeing 787 Dreamliner',
    lengthM: 56.0,
    wingspanM: 56.0,
    massTons: 228,
    seats: 296,
    maxRangeKm: 13620,
    cruiseKmh: 903,
    cruiseAltFt: 41000,
    taxiKmhBase: 21,
    rotationVrKmhBase: 276,
    approachVappKmhBase: 256,
    engineCount: 2,
  },
  B777: {
    displayName: 'Boeing 777-300ER',
    lengthM: 62.0,
    wingspanM: 60.0,
    massTons: 351,
    seats: 368,
    maxRangeKm: 13649,
    cruiseKmh: 905,
    cruiseAltFt: 40000,
    taxiKmhBase: 19,
    rotationVrKmhBase: 286,
    approachVappKmhBase: 264,
    engineCount: 2,
  },
  A350: {
    displayName: 'Airbus A350-900',
    lengthM: 66.8,
    wingspanM: 64.7,
    massTons: 280,
    seats: 325,
    maxRangeKm: 15000,
    cruiseKmh: 908,
    cruiseAltFt: 41000,
    taxiKmhBase: 20,
    rotationVrKmhBase: 280,
    approachVappKmhBase: 258,
    engineCount: 2,
  },
  G650: {
    displayName: 'Gulfstream G650ER',
    lengthM: 30.4,
    wingspanM: 30.3,
    massTons: 47,
    seats: 16,
    maxRangeKm: 13890,
    cruiseKmh: 956,
    cruiseAltFt: 45000,
    taxiKmhBase: 27,
    rotationVrKmhBase: 242,
    approachVappKmhBase: 224,
    engineCount: 2,
  },
  GLOBAL7500: {
    displayName: 'Bombardier Global 7500',
    lengthM: 33.8,
    wingspanM: 31.7,
    massTons: 52,
    seats: 19,
    maxRangeKm: 14260,
    cruiseKmh: 945,
    cruiseAltFt: 47000,
    taxiKmhBase: 26,
    rotationVrKmhBase: 248,
    approachVappKmhBase: 230,
    engineCount: 2,
  },
};

interface SeedAircraftDef {
  airlineId: AirlineId;
  slot: 1 | 2 | 3 | 4 | 5;
  name: string;
  registration: string;
  flightNumber: string;
  category: AircraftCategory;
  model: AircraftTypeId;
  histRoutes: Array<[string, string, string, string, number, number]>;
}

// Exactly 5 aircraft per airline: 2 Passenger, 2 Private Jets, 1 Premium/Business = 30 total
const SEED_AIRCRAFT_DEFS: SeedAircraftDef[] = [
  // 1. FARHAN Airways (FHN)
  {
    airlineId: 'farhan', slot: 1, name: 'Emerald Sovereign', registration: 'FH-P101', flightNumber: 'FHN101',
    category: 'passenger', model: 'A320',
    histRoutes: [
      ['BOM', 'DEL', '06:20', '08:25', 1148, 125],
      ['DEL', 'LKO', '09:30', '10:35', 420, 65],
    ],
  },
  {
    airlineId: 'farhan', slot: 2, name: 'Indus Crescent', registration: 'FH-P102', flightNumber: 'FHN102',
    category: 'passenger', model: 'B777',
    histRoutes: [
      ['PEK', 'DEL', '02:10', '07:50', 3785, 340],
      ['DEL', 'BGW', '10:00', '14:15', 3160, 255],
    ],
  },
  {
    airlineId: 'farhan', slot: 3, name: 'Jade Swift', registration: 'FH-J201', flightNumber: 'FHN201',
    category: 'private', model: 'G650',
    histRoutes: [
      ['DEL', 'MHD', '05:40', '08:25', 1820, 165],
    ],
  },
  {
    airlineId: 'farhan', slot: 4, name: 'Verdant Arrow', registration: 'FH-J202', flightNumber: 'FHN202',
    category: 'private', model: 'G650',
    histRoutes: [
      ['LKO', 'BOM', '07:15', '09:20', 1190, 125],
    ],
  },
  {
    airlineId: 'farhan', slot: 5, name: 'Crown of Emerald', registration: 'FH-B301', flightNumber: 'FHN301',
    category: 'business', model: 'GLOBAL7500',
    histRoutes: [
      ['DEL', 'PVG', '01:30', '08:00', 4240, 390],
      ['PVG', 'BOM', '09:40', '15:10', 4980, 330],
    ],
  },

  // 2. ADDIE Airlines (ADD)
  {
    airlineId: 'addie', slot: 1, name: 'Cobalt Horizon', registration: 'AD-P101', flightNumber: 'ADD101',
    category: 'passenger', model: 'A350',
    histRoutes: [
      ['PVG', 'BOM', '04:00', '10:15', 4980, 375],
      ['BOM', 'DEL', '11:30', '13:35', 1148, 125],
    ],
  },
  {
    airlineId: 'addie', slot: 2, name: 'Azure Mariner', registration: 'AD-P102', flightNumber: 'ADD102',
    category: 'passenger', model: 'C919',
    histRoutes: [
      ['VNS', 'BOM', '06:50', '09:05', 1245, 135],
    ],
  },
  {
    airlineId: 'addie', slot: 3, name: 'Sky Vector', registration: 'AD-J201', flightNumber: 'ADD201',
    category: 'private', model: 'G650',
    histRoutes: [
      ['BOM', 'KHI', '08:10', '09:55', 880, 105],
    ],
  },
  {
    airlineId: 'addie', slot: 4, name: 'Nimbus Pulse', registration: 'AD-J202', flightNumber: 'ADD202',
    category: 'private', model: 'G650',
    histRoutes: [
      ['IKA', 'BOM', '03:40', '07:50', 2810, 250],
    ],
  },
  {
    airlineId: 'addie', slot: 5, name: 'Addie Sovereign One', registration: 'AD-B301', flightNumber: 'ADD301',
    category: 'business', model: 'GLOBAL7500',
    histRoutes: [
      ['BOM', 'CAN', '02:00', '07:45', 3920, 345],
    ],
  },

  // 3. MDDIE Aviation (MDD)
  {
    airlineId: 'mddie', slot: 1, name: 'Ruby Euphrates', registration: 'MD-P101', flightNumber: 'MDD101',
    category: 'passenger', model: 'B787',
    histRoutes: [
      ['IKA', 'NJF', '05:10', '06:50', 760, 100],
      ['NJF', 'DEL', '08:00', '12:20', 3090, 260],
    ],
  },
  {
    airlineId: 'mddie', slot: 2, name: 'Garnet Pilgrim', registration: 'MD-P102', flightNumber: 'MDD102',
    category: 'passenger', model: 'A320',
    histRoutes: [
      ['MHD', 'BGW', '06:00', '08:30', 1430, 150],
    ],
  },
  {
    airlineId: 'mddie', slot: 3, name: 'Crimson Dart', registration: 'MD-J201', flightNumber: 'MDD201',
    category: 'private', model: 'G650',
    histRoutes: [
      ['BGW', 'IFN', '07:40', '09:15', 790, 95],
    ],
  },
  {
    airlineId: 'mddie', slot: 4, name: 'Scarlet Crest', registration: 'MD-J202', flightNumber: 'MDD202',
    category: 'private', model: 'G650',
    histRoutes: [
      ['NJF', 'LHE', '09:00', '12:40', 2840, 220],
    ],
  },
  {
    airlineId: 'mddie', slot: 5, name: 'Velvet Meridian', registration: 'MD-B301', flightNumber: 'MDD301',
    category: 'business', model: 'GLOBAL7500',
    histRoutes: [
      ['NJF', 'PEK', '01:00', '08:50', 6190, 470],
    ],
  },

  // 4. AAHAN Airways (AHN)
  {
    airlineId: 'aahan', slot: 1, name: 'Lotus Typhoon', registration: 'AH-P101', flightNumber: 'AHN101',
    category: 'passenger', model: 'C919',
    histRoutes: [
      ['PEK', 'PVG', '07:00', '09:10', 1078, 130],
    ],
  },
  {
    airlineId: 'aahan', slot: 2, name: 'Harbor Starlight', registration: 'AH-P102', flightNumber: 'AHN102',
    category: 'passenger', model: 'B777',
    histRoutes: [
      ['CAN', 'PVG', '05:40', '07:55', 1210, 135],
    ],
  },
  {
    airlineId: 'aahan', slot: 3, name: 'Amber Teal', registration: 'AH-J201', flightNumber: 'AHN201',
    category: 'private', model: 'G650',
    histRoutes: [
      ['PVG', 'DEL', '03:20', '09:40', 4240, 380],
    ],
  },
  {
    airlineId: 'aahan', slot: 4, name: 'Pacific Flare', registration: 'AH-J202', flightNumber: 'AHN202',
    category: 'private', model: 'G650',
    histRoutes: [
      ['PEK', 'ISB', '04:50', '10:35', 3890, 345],
    ],
  },
  {
    airlineId: 'aahan', slot: 5, name: 'Celestial Jade', registration: 'AH-B301', flightNumber: 'AHN301',
    category: 'business', model: 'GLOBAL7500',
    histRoutes: [
      ['PVG', 'IKA', '00:45', '09:10', 6410, 505],
    ],
  },

  // 5. MURSAL Airlines (MRS)
  {
    airlineId: 'mursal', slot: 1, name: 'Golden Alborz', registration: 'MR-P101', flightNumber: 'MRS101',
    category: 'passenger', model: 'B787',
    histRoutes: [
      ['IFN', 'IKA', '06:10', '07:15', 340, 65],
      ['IKA', 'MHD', '08:30', '10:00', 745, 90],
    ],
  },
  {
    airlineId: 'mursal', slot: 2, name: 'Obsidian Monarch', registration: 'MR-P102', flightNumber: 'MRS102',
    category: 'passenger', model: 'A350',
    histRoutes: [
      ['DEL', 'IKA', '04:20', '08:15', 2550, 235],
    ],
  },
  {
    airlineId: 'mursal', slot: 3, name: 'Gilded Falcon', registration: 'MR-J201', flightNumber: 'MRS201',
    category: 'private', model: 'G650',
    histRoutes: [
      ['IKA', 'NJF', '07:05', '08:40', 760, 95],
    ],
  },
  {
    airlineId: 'mursal', slot: 4, name: 'Nocturne Gold', registration: 'MR-J202', flightNumber: 'MRS202',
    category: 'private', model: 'G650',
    histRoutes: [
      ['MHD', 'KHI', '09:15', '11:30', 1320, 135],
    ],
  },
  {
    airlineId: 'mursal', slot: 5, name: 'Mursal Imperial', registration: 'MR-B301', flightNumber: 'MRS301',
    category: 'business', model: 'GLOBAL7500',
    histRoutes: [
      ['IKA', 'PEK', '02:30', '10:15', 5610, 465],
    ],
  },

  // 6. SAMIR Air (SMR)
  {
    airlineId: 'samir', slot: 1, name: 'Margalla Breeze', registration: 'SM-P101', flightNumber: 'SMR101',
    category: 'passenger', model: 'A320',
    histRoutes: [
      ['KHI', 'ISB', '06:40', '08:40', 1120, 120],
    ],
  },
  {
    airlineId: 'samir', slot: 2, name: 'Cyan Comet', registration: 'SM-P102', flightNumber: 'SMR102',
    category: 'passenger', model: 'ARJ21',
    histRoutes: [
      ['LHE', 'ISB', '08:10', '09:05', 265, 55],
    ],
  },
  {
    airlineId: 'samir', slot: 3, name: 'Violet Dart', registration: 'SM-J201', flightNumber: 'SMR201',
    category: 'private', model: 'G650',
    histRoutes: [
      ['ISB', 'DEL', '05:30', '07:05', 690, 95],
    ],
  },
  {
    airlineId: 'samir', slot: 4, name: 'Indigo Nova', registration: 'SM-J202', flightNumber: 'SMR202',
    category: 'private', model: 'G650',
    histRoutes: [
      ['KHI', 'MHD', '07:50', '10:05', 1320, 135],
    ],
  },
  {
    airlineId: 'samir', slot: 5, name: 'Apex Horizon One', registration: 'SM-B301', flightNumber: 'SMR301',
    category: 'business', model: 'GLOBAL7500',
    histRoutes: [
      ['ISB', 'CAN', '01:50', '07:55', 4160, 365],
    ],
  },
];

export const ALL_FLEET_AIRCRAFT: FleetAircraftProfile[] = SEED_AIRCRAFT_DEFS.map((def) => {
  const airline = AIRLINE_COMPANIES.find((a) => a.id === def.airlineId)!;
  const specEntry = MODEL_SPECS[def.model];
  const { displayName, ...specs } = specEntry;
  return {
    id: `${def.airlineId}_${def.slot}`,
    airlineId: airline.id,
    airlineName: airline.name,
    airlineCode: airline.code,
    callsign: airline.callsign,
    flightPrefix: airline.code,
    defaultFlightNumber: def.flightNumber,
    name: def.name === 'VerdantArrow' ? 'Verdant Arrow' : def.name,
    registration: def.registration,
    category: def.category,
    model: def.model,
    modelDisplayName: displayName,
    primaryColor: airline.primaryColor,
    secondaryColor: airline.secondaryColor,
    accentColor: airline.accentColor,
    bellyColor: airline.bellyColor,
    liveryPattern: airline.liveryPattern,
    logoMotif: airline.logoMotif,
    specs,
    initialHistory: def.histRoutes.map((r, idx) => ({
      id: `${def.registration}_h${idx}`,
      flightNumber: def.flightNumber,
      originIata: r[0],
      destinationIata: r[1],
      departedAt: r[2],
      arrivedAt: r[3],
      distanceKm: r[4],
      durationMin: r[5],
      status: idx === 1 ? 'Delayed' : 'Landed',
    })),
  };
});

export function getAirlineById(id: AirlineId): AirlineCompany {
  return AIRLINE_COMPANIES.find((a) => a.id === id) ?? AIRLINE_COMPANIES[0];
}

export function getAirlineByNameOrCode(nameOrCode: string): AirlineCompany {
  const upper = nameOrCode.toUpperCase();
  return (
    AIRLINE_COMPANIES.find(
      (a) =>
        upper.includes(a.shortName.toUpperCase()) ||
        upper === a.code ||
        a.name.toUpperCase() === upper,
    ) ?? AIRLINE_COMPANIES[0]
  );
}

export function getFleetAircraftById(id: string): FleetAircraftProfile | undefined {
  return ALL_FLEET_AIRCRAFT.find((ac) => ac.id === id);
}

export function getFleetAircraftByRegistration(reg: string): FleetAircraftProfile | undefined {
  return ALL_FLEET_AIRCRAFT.find((ac) => ac.registration === reg);
}

export function getAircraftForAirline(airlineId: AirlineId): FleetAircraftProfile[] {
  return ALL_FLEET_AIRCRAFT.filter((ac) => ac.airlineId === airlineId);
}

/**
 * Computes realistic aircraft-specific taxi, takeoff rotation (Vr), and landing approach (Vapp)
 * speeds in km/h adjusted for aircraft type, weight factor, weather, and runway snow cover.
 * Reference ranges for passenger airliners:
 *  - Taxi: ~15–30 km/h
 *  - Takeoff rotation: ~250–290 km/h
 *  - Approach: ~230–270 km/h
 */
export function computeAircraftFlightSpeeds(
  model: AircraftTypeId,
  options?: {
    weightLoad?: number; // 0.65 (light) .. 1.0 (max takeoff weight)
    weather?: WeatherId;
    runwaySnowCover?: number; // 0..1
  },
): AdjustedSpeedEnvelope {
  const spec = MODEL_SPECS[model] ?? MODEL_SPECS.A320;
  const load = Math.max(0.65, Math.min(1.0, options?.weightLoad ?? 0.88));
  const snow = Math.max(0, Math.min(1, options?.runwaySnowCover ?? 0));
  const weather = options?.weather ?? 'clear';
  const wetOrSnow =
    weather === 'rain' ||
    weather === 'light_snow' ||
    weather === 'heavy_snow' ||
    weather === 'snowstorm' ||
    weather === 'freezing_fog' ||
    snow > 0.12;
  const windy = weather === 'windy' || weather === 'snowstorm';

  const loadDelta = (load - 0.88) * 32; // heavier plane needs slightly higher Vr / Vapp
  const windDelta = windy ? 6 : 0;
  const taxiPenalty = wetOrSnow ? 1 - Math.min(0.32, 0.14 + snow * 0.25) : 1;

  const isJet = model === 'G650' || model === 'GLOBAL7500';
  const taxiKmh = Math.round(Math.max(15, Math.min(30, spec.taxiKmhBase * taxiPenalty)));
  const vrMin = isJet ? 225 : 250;
  const vrMax = isJet ? 260 : 290;
  const appMin = isJet ? 205 : 230;
  const appMax = isJet ? 245 : 270;

  const rotationVrKmh = Math.round(
    Math.max(vrMin, Math.min(vrMax, spec.rotationVrKmhBase + loadDelta + (wetOrSnow ? 5 : 0))),
  );
  const liftoffKmh = Math.round(rotationVrKmh + 12);
  const approachVappKmh = Math.round(
    Math.max(appMin, Math.min(appMax, spec.approachVappKmhBase + loadDelta * 0.7 + windDelta)),
  );
  const touchdownKmh = Math.round(approachVappKmh - 14);
  const rolloutExitKmh = taxiKmh;

  // Realistic longitudinal runway acceleration (m/s^2) and braking (m/s^2)
  const baseAccel = isJet ? 2.65 : spec.massTons > 180 ? 1.85 : 2.15;
  const accelMs2 = Number((baseAccel * (wetOrSnow ? 0.9 : 1.0) * (1.08 - load * 0.12)).toFixed(2));
  const brakeMs2 = Number(((isJet ? 2.9 : 2.45) * (wetOrSnow ? 0.72 : 1.0)).toFixed(2));

  return {
    taxiKmh,
    rotationVrKmh,
    liftoffKmh,
    approachVappKmh,
    touchdownKmh,
    rolloutExitKmh,
    accelMs2,
    brakeMs2,
  };
}
