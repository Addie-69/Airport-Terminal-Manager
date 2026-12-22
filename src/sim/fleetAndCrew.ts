import type { AirlineId } from './airlineRegistry';
import type { AircraftTypeId } from './apronSimulation';
import type { DrivableVehicleId } from './saveSystem';

export interface FleetItemCatalogEntry {
  id: DrivableVehicleId | 'bus_2' | 'bus_3' | 'bus_4';
  kind: 'vehicle' | 'bus';
  label: string;
  shortDesc: string;
  price: number;
  starterOwned: boolean;
}

export interface PlaneExpansionSlot {
  slotIndex: number; // 1..5
  standLabel: string;
  aircraftDesc: string;
  price: number;
}

export interface CrewHireSlot {
  id: string;
  name: string;
  role: string;
  planeSlot: number; // 1..5 — requires unlockedPlanes >= planeSlot
  price: number;
  speedBonusPct: number;
}

export interface AircraftCatalogEntry {
  id: AircraftTypeId;
  label: string;
  category: 'Narrowbody' | 'Regional' | 'Widebody';
  shortDesc: string;
  price: number;
  rewardBonusPct: number;
  starterUnlocked: boolean;
}

export interface FleetProgressionState {
  ownedVehicles: DrivableVehicleId[];
  ownedBusCount: number; // 1..4
  unlockedPlaneCount: number; // 1..5
  hiredCrewIds: string[]; // legacy backward-compatibility for saved profiles
  unlockedAircraftTypes: AircraftTypeId[];
  unlockedAirlineIds: AirlineId[];
}

export const AIRCRAFT_CATALOG: AircraftCatalogEntry[] = [
  {
    id: 'A320',
    label: 'Airbus A320neo',
    category: 'Narrowbody',
    shortDesc: 'Balanced short-haul starter airliner',
    price: 0,
    rewardBonusPct: 0,
    starterUnlocked: true,
  },
  {
    id: 'ARJ21',
    label: 'Regional Express ARJ21',
    category: 'Regional',
    shortDesc: 'Compact twinjet · quick boarding & light fuel load',
    price: 1800,
    rewardBonusPct: 12,
    starterUnlocked: false,
  },
  {
    id: 'C919',
    label: 'Next-Gen C919',
    category: 'Narrowbody',
    shortDesc: 'Modern single-aisle jet · higher passenger payout',
    price: 2600,
    rewardBonusPct: 22,
    starterUnlocked: false,
  },
  {
    id: 'B787',
    label: 'Boeing 787 Dreamliner',
    category: 'Widebody',
    shortDesc: 'Long-haul twin-aisle widebody · dual jetway ready',
    price: 4200,
    rewardBonusPct: 38,
    starterUnlocked: false,
  },
  {
    id: 'B777',
    label: 'Boeing 777-300ER',
    category: 'Widebody',
    shortDesc: 'Heavy international twinjet · massive fuel & cargo rewards',
    price: 5600,
    rewardBonusPct: 52,
    starterUnlocked: false,
  },
  {
    id: 'A350',
    label: 'Airbus A350-900',
    category: 'Widebody',
    shortDesc: 'Flagship ultra-long-haul jet · top turnaround payout',
    price: 7400,
    rewardBonusPct: 70,
    starterUnlocked: false,
  },
];

export const FLEET_CATALOG: FleetItemCatalogEntry[] = [
  {
    id: 'baggage_tug',
    kind: 'vehicle',
    label: 'Baggage Tug',
    shortDesc: 'Electric baggage tractor + 3 carts (Starter)',
    price: 0,
    starterOwned: true,
  },
  {
    id: 'fuel_bowser',
    kind: 'vehicle',
    label: 'Fuel Truck (Jet A-1)',
    shortDesc: 'Refuels aircraft wing tanks (Starter)',
    price: 0,
    starterOwned: true,
  },
  {
    id: 'pushback_tractor',
    kind: 'vehicle',
    label: 'Pushback Tug',
    shortDesc: 'Pushes aircraft out for takeoff (Starter)',
    price: 0,
    starterOwned: true,
  },
  {
    id: 'catering_truck',
    kind: 'vehicle',
    label: 'Catering High-Lift',
    shortDesc: 'Loads passenger meals to cabin galley',
    price: 1600,
    starterOwned: false,
  },
  {
    id: 'deice_truck',
    kind: 'vehicle',
    label: 'De-Ice Glycol Truck',
    shortDesc: 'Clears wing snow & frost in winter',
    price: 2200,
    starterOwned: false,
  },
  {
    id: 'snow_plow',
    kind: 'vehicle',
    label: 'Heavy Snow Plow',
    shortDesc: 'Sweeps runway & apron snow accumulation',
    price: 2800,
    starterOwned: false,
  },
  {
    id: 'bus_2',
    kind: 'bus',
    label: 'Apron Shuttle Bus #2',
    shortDesc: 'Adds a second active passenger bus on apron loop',
    price: 1500,
    starterOwned: false,
  },
  {
    id: 'bus_3',
    kind: 'bus',
    label: 'Apron Shuttle Bus #3',
    shortDesc: 'Adds a third active shuttle bus across terminals',
    price: 2100,
    starterOwned: false,
  },
  {
    id: 'bus_4',
    kind: 'bus',
    label: 'VIP Terminal Coach #4',
    shortDesc: 'Adds luxury transfer coach (Najaf–Karbala ready)',
    price: 2900,
    starterOwned: false,
  },
];

export const PLANE_EXPANSION_SLOTS: PlaneExpansionSlot[] = [
  { slotIndex: 1, standLabel: 'Stand 301', aircraftDesc: 'Starter Narrowbody Jet', price: 0 },
  { slotIndex: 2, standLabel: 'Stand 302', aircraftDesc: 'Widebody Long-Haul Jet (B777)', price: 2800 },
  { slotIndex: 3, standLabel: 'Stand 303', aircraftDesc: 'Regional Express Jet (ARJ21)', price: 4200 },
  { slotIndex: 4, standLabel: 'Stand 304', aircraftDesc: 'International Hub Jet (A320)', price: 5600 },
  { slotIndex: 5, standLabel: 'Slot R1/R2', aircraftDesc: 'Extra Active Air Traffic Flight', price: 7200 },
];

export const CREW_ROSTER: CrewHireSlot[] = [
  { id: 'crew_1', name: 'Aarav / Lead Marshal', role: 'Plane 1 Ramp Chief', planeSlot: 1, price: 900, speedBonusPct: 22 },
  { id: 'crew_2', name: 'Zainab / Fuel Specialist', role: 'Plane 2 Turnaround Lead', planeSlot: 2, price: 1200, speedBonusPct: 24 },
  { id: 'crew_3', name: 'Ali / Baggage Master', role: 'Plane 3 Cargo & Catering', planeSlot: 3, price: 1500, speedBonusPct: 25 },
  { id: 'crew_4', name: 'Wei / Pushback Tech', role: 'Plane 4 Dispatch Officer', planeSlot: 4, price: 1850, speedBonusPct: 28 },
  { id: 'crew_5', name: 'Hassan / Chief Ops', role: 'Plane 5 Flight Coordinator', planeSlot: 5, price: 2200, speedBonusPct: 30 },
];

export const MAX_CREW_PER_PLANE = 1;

export function createDefaultFleetState(): FleetProgressionState {
  return {
    ownedVehicles: ['baggage_tug', 'fuel_bowser', 'pushback_tractor'],
    ownedBusCount: 1,
    unlockedPlaneCount: 1,
    hiredCrewIds: [],
    unlockedAircraftTypes: ['A320'],
    unlockedAirlineIds: ['farhan'],
  };
}

export function sanitizeFleetState(raw: unknown): FleetProgressionState {
  const def = createDefaultFleetState();
  if (!raw || typeof raw !== 'object') return def;
  const o = raw as Partial<FleetProgressionState>;
  const validVehicles = new Set<DrivableVehicleId>([
    'baggage_tug',
    'fuel_bowser',
    'catering_truck',
    'pushback_tractor',
    'snow_plow',
    'deice_truck',
  ]);
  const ownedVehicles = Array.isArray(o.ownedVehicles)
    ? Array.from(
        new Set<DrivableVehicleId>([
          ...def.ownedVehicles,
          ...o.ownedVehicles.filter((v): v is DrivableVehicleId => validVehicles.has(v as DrivableVehicleId)),
        ]),
      )
    : def.ownedVehicles;
  const ownedBusCount = Math.max(1, Math.min(4, Math.round(Number(o.ownedBusCount) || 1)));
  const unlockedPlaneCount = Math.max(1, Math.min(5, Math.round(Number(o.unlockedPlaneCount) || 1)));
  const validCrew = new Set(CREW_ROSTER.map((c) => c.id));
  const hiredCrewIds = Array.isArray(o.hiredCrewIds)
    ? Array.from(new Set(o.hiredCrewIds.filter((id): id is string => validCrew.has(id)))).slice(
        0,
        unlockedPlaneCount * MAX_CREW_PER_PLANE,
      )
    : [];
  const validTypes = new Set<AircraftTypeId>([
    'A320',
    'ARJ21',
    'C919',
    'B787',
    'B777',
    'A350',
    'G650',
    'GLOBAL7500',
  ]);
  const unlockedAircraftTypes = Array.isArray(o.unlockedAircraftTypes)
    ? Array.from(
        new Set<AircraftTypeId>([
          'A320',
          ...o.unlockedAircraftTypes.filter((t): t is AircraftTypeId => validTypes.has(t as AircraftTypeId)),
        ]),
      )
    : def.unlockedAircraftTypes;
  const validAirlines = new Set<AirlineId>(['farhan', 'aahan', 'mddie', 'mursal', 'samir', 'addie']);
  const unlockedAirlineIds = Array.isArray(o.unlockedAirlineIds)
    ? Array.from(
        new Set<AirlineId>([
          'farhan',
          ...o.unlockedAirlineIds.filter((id): id is AirlineId => validAirlines.has(id as AirlineId)),
        ]),
      )
    : def.unlockedAirlineIds;
  return {
    ownedVehicles,
    ownedBusCount,
    unlockedPlaneCount,
    hiredCrewIds,
    unlockedAircraftTypes,
    unlockedAirlineIds,
  };
}

export function getCrewServiceSpeedMultiplier(fleet: FleetProgressionState): number {
  const hiredBonus = fleet.hiredCrewIds.reduce((sum, id) => {
    const slot = CREW_ROSTER.find((c) => c.id === id);
    return sum + (slot ? slot.speedBonusPct / 100 : 0);
  }, 0);
  return 1 + Math.min(1.6, hiredBonus);
}

export function getActiveStandIdsForPlaneCount(planeCount: number): Array<'301' | '302' | '303' | '304'> {
  const all: Array<'301' | '302' | '303' | '304'> = ['301', '302', '303', '304'];
  return all.slice(0, Math.max(1, Math.min(4, planeCount)));
}

export function canHireCrewSlot(
  fleet: FleetProgressionState,
  crewId: string,
): { ok: boolean; reason?: string } {
  const slot = CREW_ROSTER.find((c) => c.id === crewId);
  if (!slot) return { ok: false, reason: 'Crew slot not found' };
  if (fleet.hiredCrewIds.includes(crewId)) return { ok: false, reason: 'Already hired' };
  const cap = fleet.unlockedPlaneCount * MAX_CREW_PER_PLANE;
  if (fleet.hiredCrewIds.length >= cap) {
    return {
      ok: false,
      reason: `Crew full (${fleet.hiredCrewIds.length}/${cap}) — unlock another plane to hire more`,
    };
  }
  return { ok: true };
}
