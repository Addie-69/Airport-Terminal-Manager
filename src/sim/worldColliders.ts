import { ApronSimulationState } from './apronSimulation';
import {
  AIRPORT_BUILDING_COLLIDERS,
  AirportBoxCollider,
  CollisionLayer,
} from './aircraftTrafficController';
import type {
  BaggageTugState,
  SimpleGroundVehicleState,
} from './baggageTugPhysics';

export interface CityBuildingSpec {
  id: string;
  label: string;
  x: number;
  z: number;
  width: number;
  depth: number;
  height: number;
  kind: 'hotel' | 'garage' | 'office' | 'apartment' | 'warehouse' | 'shop' | 'house';
  colorHex: number;
  roofHex: number;
  hasWindowBand: boolean;
}

export interface DynamicCircleCollider {
  id: string;
  label: string;
  layer: CollisionLayer;
  x: number;
  z: number;
  radius: number;
}

/**
 * Shared outer-world exploration bounds (covers airport, flanks, parking lot, expressway & city approach).
 */
export const WORLD_WALK_BOUNDS = {
  minX: -320,
  maxX: 320,
  minZ: -176,
  maxZ: 215,
};

export const WORLD_DRIVE_BOUNDS = {
  minX: -275,
  maxX: 275,
  minZ: -144,
  maxZ: 205,
};

/**
 * Express highway lane geometry shared identically by the 3D city renderer and car colliders.
 */
export const HIGHWAY_Z_EASTBOUND = -148;
export const HIGHWAY_Z_WESTBOUND = -158;
export const HIGHWAY_HALF_LENGTH = 460;
export const HIGHWAY_CAR_COUNT = 8;

export interface HighwayCarPose {
  x: number;
  z: number;
  yaw: number;
  speed: number;
  colorIndex: number;
}

export function getHighwayCarPose(index: number, simTime: number): HighwayCarPose {
  const eastbound = index % 2 === 0;
  const laneIdx = Math.floor(index / 2);
  const countPerLane = HIGHWAY_CAR_COUNT / 2;
  // Uniform speed per lane guarantees zero cars ever overlap or pass through each other!
  const speed = eastbound ? 12.0 : 11.0;
  const span = HIGHWAY_HALF_LENGTH * 2;
  const baseOffset = (laneIdx / countPerLane) * span;
  const traveled = (baseOffset + simTime * speed) % span;
  const x = eastbound ? -HIGHWAY_HALF_LENGTH + traveled : HIGHWAY_HALF_LENGTH - traveled;
  const z = eastbound ? HIGHWAY_Z_EASTBOUND : HIGHWAY_Z_WESTBOUND;
  const yaw = eastbound ? Math.PI / 2 : -Math.PI / 2;
  return { x, z, yaw, speed, colorIndex: index };
}

/**
 * Deterministic low-poly surrounding city outside the airport perimeter fence.
 * Consumed by both lowPolyCityBuilder.ts (InstancedMesh) and static colliders so visuals and physics match 1:1.
 * South side (z > 240) stays low-rise to protect runway 36R/18L approach clearance.
 */
export const LOW_POLY_CITY_BUILDINGS: CityBuildingSpec[] = (() => {
  const list: CityBuildingSpec[] = [];
  const officeColors = [0x6d8299, 0x5c738a, 0x7c8fa6, 0x4f6478, 0x8ca0b5];
  const aptColors = [0xd6d3cb, 0xc9d1d9, 0xd8c8b8, 0xbec9d4, 0xcfd4cc];
  const houseColors = [0xe2d9c8, 0xcfd8dc, 0xdcc4b4, 0xd1d8c5];
  const roofDark = 0x3b4858;
  const roofTerracotta = 0x8f5d47;
  const roofLight = 0x9aa6b2;

  // Landmark Airport Approach Buildings (just north of the expressway at Z = -188..-210)
  list.push(
    {
      id: 'airport_hotel',
      label: 'Skyline Airport Hotel',
      x: -74,
      z: -196,
      width: 44,
      depth: 22,
      height: 36,
      kind: 'hotel',
      colorHex: 0xd5dee8,
      roofHex: roofDark,
      hasWindowBand: true,
    },
    {
      id: 'parking_garage',
      label: 'Terminal Multi-Deck Garage',
      x: 56,
      z: -196,
      width: 52,
      depth: 26,
      height: 18,
      kind: 'garage',
      colorHex: 0xb6c0cb,
      roofHex: roofLight,
      hasWindowBand: false,
    },
    {
      id: 'city_gas_station',
      label: 'Airport Service Fuel Plaza',
      x: 112,
      z: -192,
      width: 24,
      depth: 18,
      height: 7.5,
      kind: 'shop',
      colorHex: 0xe5e7eb,
      roofHex: 0xd97706,
      hasWindowBand: false,
    },
    {
      id: 'cargo_hub_ulds',
      label: 'West Cargo Container Yard',
      x: -242,
      z: 18,
      width: 28,
      depth: 18,
      height: 5.5,
      kind: 'warehouse',
      colorHex: 0x64748b,
      roofHex: 0x475569,
      hasWindowBand: false,
    },
  );

  // North City Grid (3 rows of commercial, office & residential blocks)
  const blockRows = [-240, -288, -338];
  let idx = 0;
  for (let r = 0; r < blockRows.length; r++) {
    const rz = blockRows[r];
    for (let x = -390; x <= 390; x += 38) {
      // Keep main north arterial avenue open at x = -18..18
      if (Math.abs(x) < 24) continue;
      // Leave small pocket park near hotel
      if (r === 0 && x > -24 && x < 24) continue;

      idx++;
      const seed = (idx * 37 + r * 19) % 100;
      const isDowntown = Math.abs(x) > 120 && r >= 1;
      const isCommercial = seed % 3 === 0 || isDowntown;
      const w = isCommercial ? 22 + (seed % 10) : 18 + (seed % 8);
      const d = isCommercial ? 18 + (seed % 8) : 16 + (seed % 7);
      const h = isDowntown
        ? 30 + (seed % 42)
        : r === 0
          ? 14 + (seed % 16)
          : 18 + (seed % 26);

      list.push({
        id: `city_n_${r}_${idx}`,
        label: isCommercial ? 'City Office Building' : 'City Apartment Block',
        x: x + ((seed % 5) - 2) * 1.4,
        z: rz + (((seed * 3) % 7) - 3) * 1.8,
        width: w,
        depth: d,
        height: h,
        kind: isCommercial ? 'office' : 'apartment',
        colorHex: isCommercial
          ? officeColors[seed % officeColors.length]
          : aptColors[seed % aptColors.length],
        roofHex: roofDark,
        hasWindowBand: true,
      });
    }
  }

  // West & East Low-Poly Logistics Warehouses & Suburban Districts
  for (const side of [-1, 1]) {
    for (let z = -125; z <= 170; z += 44) {
      // Keep runway/taxiway corridors open beyond x=±290 near z=190
      if (z > 135) continue;
      const wx = side * 340;
      const isWarehouse = z < 45;
      list.push({
        id: `city_side_${side > 0 ? 'e' : 'w'}_${z}`,
        label: isWarehouse ? 'Logistics Warehouse' : 'Airport Suburb House',
        x: wx,
        z,
        width: isWarehouse ? 38 : 16,
        depth: isWarehouse ? 24 : 14,
        height: isWarehouse ? 11 + (Math.abs(z) % 4) : 8,
        kind: isWarehouse ? 'warehouse' : 'house',
        colorHex: isWarehouse ? 0xb4bec8 : houseColors[Math.abs(z) % houseColors.length],
        roofHex: isWarehouse ? roofLight : roofTerracotta,
        hasWindowBand: !isWarehouse,
      });
      // Second outer row for true "whole city" depth
      const ox = side * 402;
      const oh = 12 + (Math.abs(z * 3 + side * 17) % 24);
      list.push({
        id: `city_outer_${side > 0 ? 'e' : 'w'}_${z}`,
        label: 'City District Block',
        x: ox,
        z: z + 8,
        width: 28,
        depth: 24,
        height: oh,
        kind: oh > 20 ? 'office' : 'apartment',
        colorHex: oh > 20 ? officeColors[Math.abs(z) % officeColors.length] : aptColors[Math.abs(z) % aptColors.length],
        roofHex: roofDark,
        hasWindowBand: true,
      });
    }
  }

  // South Approach Corridor Low-Rise Town (strictly low <= 9m so aircraft always clear safely!)
  for (let x = -380; x <= 380; x += 48) {
    if (Math.abs(x) < 110) continue; // Keep direct final approach path unobstructed
    const sSeed = Math.abs(x * 13) % 40;
    list.push({
      id: `city_south_${x}`,
      label: 'Town Shop & Residence',
      x,
      z: 278 + (sSeed % 22),
      width: 20 + (sSeed % 10),
      depth: 15,
      height: 5.5 + (sSeed % 3.5),
      kind: sSeed % 2 === 0 ? 'house' : 'shop',
      colorHex: houseColors[sSeed % houseColors.length],
      roofHex: sSeed % 2 === 0 ? roofTerracotta : roofDark,
      hasWindowBand: false,
    });
  }

  return list;
})();

/**
 * Parked cars in the landside parking lot (Z = -118), exact 1:1 match with towerAndApronBuilder.ts.
 */
export const PARKED_LOT_CAR_COLLIDERS: AirportBoxCollider[] = (() => {
  const boxes: AirportBoxCollider[] = [];
  for (let i = 0; i < 36; i++) {
    const row = Math.floor(i / 18);
    const col = i % 18;
    const cx = -86 + col * 8.6;
    const cz = -126 + row * 16;
    boxes.push({
      id: `parked_car_${i}`,
      label: 'Parked Car',
      layer: CollisionLayer.VEHICLE,
      minX: cx - 1.15,
      maxX: cx + 1.15,
      minZ: cz - 2.25,
      maxZ: cz + 2.25,
      height: 1.5,
    });
  }
  return boxes;
})();

/**
 * Staged baggage cart rows on east & west apron flanks, exact 1:1 match with towerAndApronBuilder.ts.
 */
export const STAGED_CART_COLLIDERS: AirportBoxCollider[] = (() => {
  const boxes: AirportBoxCollider[] = [];
  let idx = 0;
  for (const bx of [-114, 114]) {
    for (let j = 0; j < 8; j++) {
      const cx = bx + (j % 2 === 0 ? -2.2 : 2.2);
      const cz = -16 + Math.floor(j / 2) * 3.8;
      boxes.push({
        id: `staged_cart_${idx++}`,
        label: 'Staged Baggage Cart',
        layer: CollisionLayer.EQUIPMENT,
        minX: cx - 1.4,
        maxX: cx + 1.4,
        minZ: cz - 1.0,
        maxZ: cz + 1.0,
        height: 1.6,
      });
    }
  }
  return boxes;
})();

/**
 * Complete interior terminal colliders matching terminalInteriorAndHeritageBuilder.ts 1:1:
 * Check-in desks & conveyor belts, security arches & x-ray scanners, lounge benches,
 * Duty-Free Boutique, Airport Market, Café counter & bistro tables, FIDS board,
 * entrance portal pillars, luggage trolleys, and indoor flagpoles.
 */
export const TERMINAL_INTERIOR_COLLIDERS: AirportBoxCollider[] = [
  // Grand Entrance Portal Pillars (leaving wide clear doorway x = -10.5..+10.5)
  { id: 'portal_pillar_w', label: 'Entrance Pillar', layer: CollisionLayer.BUILDING, minX: -11.9, maxX: -10.7, minZ: -39.4, maxZ: -37.8, height: 7.2 },
  { id: 'portal_pillar_e', label: 'Entrance Pillar', layer: CollisionLayer.BUILDING, minX: 10.7, maxX: 11.9, minZ: -39.4, maxZ: -37.8, height: 7.2 },

  // 4 Check-In Desks + Conveyor Belts (West Side: x = -42 + i*7.2, z = -58)
  ...[0, 1, 2, 3].flatMap((i) => {
    const cx = -42 + i * 7.2;
    return [
      { id: `checkin_desk_${i}`, label: 'Check-In Desk', layer: CollisionLayer.EQUIPMENT, minX: cx - 2.65, maxX: cx + 2.65, minZ: -59.2, maxZ: -56.8, height: 1.8 },
      { id: `checkin_belt_${i}`, label: 'Baggage Conveyor', layer: CollisionLayer.EQUIPMENT, minX: cx + 2.05, maxX: cx + 3.55, minZ: -60.0, maxZ: -57.0, height: 1.2 },
      // Queue stanchion side rails keeping central walk lanes clean
      { id: `checkin_queue_l_${i}`, label: 'Queue Barrier', layer: CollisionLayer.EQUIPMENT, minX: cx - 1.3, maxX: cx - 0.9, minZ: -56.0, maxZ: -51.2, height: 1.1 },
      { id: `checkin_queue_r_${i}`, label: 'Queue Barrier', layer: CollisionLayer.EQUIPMENT, minX: cx + 0.9, maxX: cx + 1.3, minZ: -56.0, maxZ: -51.2, height: 1.1 },
    ];
  }),

  // Security Screening Archways & X-Ray Scanners (East Side: sx = 20, 32; z = -52)
  ...[20, 32].flatMap((sx) => [
    { id: `sec_post_l_${sx}`, label: 'Security Scanner Post', layer: CollisionLayer.EQUIPMENT, minX: sx - 1.55, maxX: sx - 0.85, minZ: -52.65, maxZ: -51.35, height: 2.8 },
    { id: `sec_post_r_${sx}`, label: 'Security Scanner Post', layer: CollisionLayer.EQUIPMENT, minX: sx + 0.85, maxX: sx + 1.55, minZ: -52.65, maxZ: -51.35, height: 2.8 },
    { id: `sec_xray_${sx}`, label: 'X-Ray Baggage Scanner', layer: CollisionLayer.EQUIPMENT, minX: sx + 2.2, maxX: sx + 4.2, minZ: -54.2, maxZ: -49.8, height: 1.8 },
  ]),

  // Departure Lounge Seating Rows (rowX = -24, 24; rowZ = -44.5, -47.5)
  ...[-24, 24].flatMap((rowX) =>
    [-44.5, -47.5].map((rowZ) => ({
      id: `lounge_bench_${rowX}_${Math.abs(rowZ)}`,
      label: 'Departure Lounge Seats',
      layer: CollisionLayer.EQUIPMENT,
      minX: rowX - 5.85,
      maxX: rowX + 5.85,
      minZ: rowZ - 0.65,
      maxZ: rowZ + 0.55,
      height: 1.6,
    })),
  ),

  // Duty-Free Boutique (West: -62, -62) & Airport Market (East: 74, -62)
  { id: 'duty_free_back', label: 'Duty-Free Boutique Shelves', layer: CollisionLayer.BUILDING, minX: -69.2, maxX: -54.8, minZ: -65.6, maxZ: -63.9, height: 4.5 },
  { id: 'duty_free_counter', label: 'Duty-Free Counter', layer: CollisionLayer.EQUIPMENT, minX: -66.3, maxX: -57.7, minZ: -62.3, maxZ: -60.9, height: 1.3 },
  { id: 'market_back', label: 'Airport Market Shelves', layer: CollisionLayer.BUILDING, minX: 66.8, maxX: 81.2, minZ: -65.6, maxZ: -63.9, height: 4.5 },
  { id: 'market_counter', label: 'Airport Market Counter', layer: CollisionLayer.EQUIPMENT, minX: 69.7, maxX: 78.3, minZ: -62.3, maxZ: -60.9, height: 1.3 },

  // Atrium Café Counter (52, -62) & Bistro Tables
  { id: 'cafe_counter', label: 'Atrium Café Counter', layer: CollisionLayer.EQUIPMENT, minX: 46.4, maxX: 57.6, minZ: -63.6, maxZ: -60.4, height: 1.5 },
  ...[
    [45.5, -56.0],
    [50.2, -55.5],
    [55.2, -55.8],
    [59.5, -56.2],
  ].map(([tx, tz], idx) => ({
    id: `cafe_table_${idx}`,
    label: 'Café Table',
    layer: CollisionLayer.EQUIPMENT,
    minX: tx - 1.15,
    maxX: tx + 1.15,
    minZ: tz - 1.05,
    maxZ: tz + 1.05,
    height: 1.5,
  })),

  // Live Flight Departure Board (FIDS)
  { id: 'fids_board_stand', label: 'Flight Departure Board', layer: CollisionLayer.EQUIPMENT, minX: -28.4, maxX: -15.6, minZ: -68.45, maxZ: -67.55, height: 6.0 },

  // Chrome Luggage Trolleys
  ...[
    [-8.2, -43.5],
    [-6.9, -43.5],
    [7.2, -43.5],
  ].map(([cx, cz], idx) => ({
    id: `luggage_trolley_${idx}`,
    label: 'Luggage Trolley',
    layer: CollisionLayer.EQUIPMENT,
    minX: cx - 0.45,
    maxX: cx + 0.45,
    minZ: cz - 0.65,
    maxZ: cz + 0.65,
    height: 1.5,
  })),

  // Heritage Back Gallery Wall Display (z = -74.5)
  { id: 'heritage_wall_barrier', label: 'Heritage Display Wall', layer: CollisionLayer.BUILDING, minX: -14.0, maxX: 14.0, minZ: -75.2, maxZ: -73.8, height: 9.0 },

  // Indoor Flagpoles (x = ±9.5, z = -50.5)
  { id: 'flagpole_in_w', label: 'Flagpole', layer: CollisionLayer.EQUIPMENT, minX: -9.85, maxX: -9.15, minZ: -50.85, maxZ: -50.15, height: 7.8 },
  { id: 'flagpole_in_e', label: 'Flagpole', layer: CollisionLayer.EQUIPMENT, minX: 9.15, maxX: 9.85, minZ: -50.85, maxZ: -50.15, height: 7.8 },
];

/**
 * Exterior apron prop colliders matching towerAndApronBuilder.ts & terminalInteriorAndHeritageBuilder.ts:
 * High-mast floodlight towers, central lighting control cabinet, and exterior national flagpoles.
 */
export const APRON_PROP_COLLIDERS: AirportBoxCollider[] = [
  ...[-142, -104, -52, 0, 52, 104, 142].map((fx) => ({
    id: `floodlight_mast_${fx}`,
    label: 'Apron Floodlight Mast',
    layer: CollisionLayer.EQUIPMENT,
    minX: fx - 0.72,
    maxX: fx + 0.72,
    minZ: -36.52,
    maxZ: -35.08,
    height: 24.5,
  })),
  { id: 'lighting_control_box', label: 'Lighting Control Cabinet', layer: CollisionLayer.EQUIPMENT, minX: -0.7, maxX: 0.7, minZ: -35.4, maxZ: -34.4, height: 1.7 },
  ...[-25, -16.5, 16.5, 25].map((fx) => ({
    id: `flagpole_ext_${fx}`,
    label: 'Flagpole',
    layer: CollisionLayer.EQUIPMENT,
    minX: fx - 0.35,
    maxX: fx + 0.35,
    minZ: -33.95,
    maxZ: -33.25,
    height: 13.5,
  })),
];

/** Iraq-only Karbala Overland Shuttle Information Desk inside Najaf Terminal. */
export const IRAQ_KARBALA_DESK_COLLIDER: AirportBoxCollider = {
  id: 'karbala_shuttle_desk',
  label: 'Karbala Shuttle Desk',
  layer: CollisionLayer.EQUIPMENT,
  minX: 12.5,
  maxX: 19.5,
  minZ: -63.2,
  maxZ: -60.8,
  height: 1.5,
};

/**
 * Precomputed immutable array of ALL static colliders (buildings, terminal interior objects,
 * floodlight masts, flagpoles, fuel farm, hangars, parked cars, staged carts, and city buildings).
 * Reused across frames with zero GC allocation!
 */
export const ALL_STATIC_WORLD_COLLIDERS: AirportBoxCollider[] = [
  ...AIRPORT_BUILDING_COLLIDERS,
  ...TERMINAL_INTERIOR_COLLIDERS,
  ...APRON_PROP_COLLIDERS,
  ...STAGED_CART_COLLIDERS,
  ...PARKED_LOT_CAR_COLLIDERS,
  // Perimeter fence barriers along west/east flanks leaving airside lane open where needed
  { id: 'catering_static_302', label: 'Catering High-Lift', layer: CollisionLayer.VEHICLE, minX: -22.2, maxX: -18.2, minZ: -18.8, maxZ: -10.2, height: 4.0 },
  ...LOW_POLY_CITY_BUILDINGS.map((b) => ({
    id: b.id,
    label: b.label,
    layer: CollisionLayer.BUILDING,
    minX: b.x - b.width * 0.5,
    maxX: b.x + b.width * 0.5,
    minZ: b.z - b.depth * 0.5,
    maxZ: b.z + b.depth * 0.5,
    height: b.height,
  })),
];

/**
 * Appends live solid circle colliders for moving shuttle buses (dual-circle capsule),
 * patrolling GSE trucks, parked/non-driven player vehicles, baggage trailers, and highway cars.
 * Writes into caller-supplied array to eliminate per-frame allocations.
 */
export function fillDynamicVehicleColliders(
  out: DynamicCircleCollider[],
  simState: ApronSimulationState,
  opts?: {
    excludeId?: string;
    drivableVehicles?: Array<{ id: string; label: string; x: number; z: number; radius: number }>;
    tugTrailers?: BaggageTugState['trailers'];
    includeHighwayCars?: boolean;
  },
): DynamicCircleCollider[] {
  out.length = 0;

  // 1. Airport Shuttle Buses (2 overlapping circles cover the full ~10.5m bus chassis accurately)
  for (const bus of simState.shuttleBuses) {
    const sinY = Math.sin(bus.yaw);
    const cosY = Math.cos(bus.yaw);
    out.push(
      {
        id: `${bus.id}_front`,
        label: 'Airport Shuttle Bus',
        layer: CollisionLayer.VEHICLE,
        x: bus.x + sinY * 2.5,
        z: bus.z + cosY * 2.5,
        radius: 2.15,
      },
      {
        id: `${bus.id}_rear`,
        label: 'Airport Shuttle Bus',
        layer: CollisionLayer.VEHICLE,
        x: bus.x - sinY * 2.5,
        z: bus.z - cosY * 2.5,
        radius: 2.15,
      },
    );
  }

  // 2. Patrolling GSE Fleet (baggage train, fuel truck, fire tender, lavatory truck, follow-me car)
  for (const v of simState.vehicles) {
    const rad =
      v.kind === 'fire_tender'
        ? 2.8
        : v.kind === 'fuel_truck' || v.kind === 'baggage_train'
          ? 2.4
          : 1.9;
    const label =
      v.kind === 'fire_tender'
        ? 'ARFF Fire Tender'
        : v.kind === 'fuel_truck'
          ? 'Fuel Tanker Truck'
          : v.kind === 'baggage_train'
            ? 'Baggage Train'
            : v.kind === 'lavatory_truck'
              ? 'Lavatory Truck'
              : 'Follow-Me Car';
    out.push({
      id: v.id,
      label,
      layer: CollisionLayer.VEHICLE,
      x: v.x,
      z: v.z,
      radius: rad,
    });
  }

  // 3. Drivable fleet (other vehicles when player is walking or driving a different one)
  if (opts?.drivableVehicles) {
    for (const dv of opts.drivableVehicles) {
      if (dv.id === opts.excludeId) continue;
      out.push({
        id: dv.id,
        label: dv.label,
        layer: CollisionLayer.VEHICLE,
        x: dv.x,
        z: dv.z,
        radius: dv.radius,
      });
    }
  }

  // 4. Baggage tug trailers (always solid to walking player and other vehicles!)
  if (opts?.tugTrailers && opts.excludeId !== 'driveTug') {
    for (let i = 0; i < opts.tugTrailers.length; i++) {
      const tr = opts.tugTrailers[i];
      out.push({
        id: `tug_trailer_${i}`,
        label: 'Baggage Trailer Cart',
        layer: CollisionLayer.EQUIPMENT,
        x: tr.x,
        z: tr.z,
        radius: 1.35,
      });
    }
  }

  // 5. Highway commuter cars (only checked when player/vehicle is near expressway z < -125)
  if (opts?.includeHighwayCars) {
    for (let i = 0; i < HIGHWAY_CAR_COUNT; i++) {
      const pose = getHighwayCarPose(i, simState.simTime);
      out.push({
        id: `highway_car_${i}`,
        label: 'Highway Car',
        layer: CollisionLayer.VEHICLE,
        x: pose.x,
        z: pose.z,
        radius: 2.2,
      });
    }
  }

  return out;
}

export function buildDrivableVehicleColliderList(
  tug: BaggageTugState,
  fuel: SimpleGroundVehicleState,
  catering: SimpleGroundVehicleState,
  pushback: SimpleGroundVehicleState,
  plow: SimpleGroundVehicleState,
  deice: SimpleGroundVehicleState,
): Array<{ id: string; label: string; x: number; z: number; radius: number }> {
  return [
    { id: 'driveTug', label: 'Baggage Tug', x: tug.x, z: tug.z, radius: 1.6 },
    { id: 'driveFuel', label: 'Jet A-1 Fuel Bowser', x: fuel.x, z: fuel.z, radius: 2.35 },
    { id: 'driveCatering', label: 'Catering Truck', x: catering.x, z: catering.z, radius: 2.25 },
    { id: 'drivePushback', label: 'Pushback Tug', x: pushback.x, z: pushback.z, radius: 2.15 },
    { id: 'drivePlow', label: 'Snow Plow', x: plow.x, z: plow.z, radius: 2.4 },
    { id: 'driveDeice', label: 'De-Ice Truck', x: deice.x, z: deice.z, radius: 2.35 },
  ];
}

/**
 * Resolves a circle (x, z, radius) against all static AABBs + dynamic vehicle circles with sliding push-out.
 */
export function resolveCircleAgainstWorld(
  xInput: number,
  zInput: number,
  radius: number,
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number },
  staticBoxes: AirportBoxCollider[],
  dynamicCircles?: DynamicCircleCollider[],
  extraBoxes?: AirportBoxCollider[],
): { x: number; z: number; collided: boolean; hitLabel: string | null } {
  let x = xInput;
  let z = zInput;
  let collided = false;
  let hitLabel: string | null = null;

  if (x < bounds.minX + radius) {
    x = bounds.minX + radius;
    collided = true;
    hitLabel = 'Perimeter Fence';
  } else if (x > bounds.maxX - radius) {
    x = bounds.maxX - radius;
    collided = true;
    hitLabel = 'Perimeter Fence';
  }
  if (z < bounds.minZ + radius) {
    z = bounds.minZ + radius;
    collided = true;
    hitLabel = 'Perimeter Fence';
  } else if (z > bounds.maxZ - radius) {
    z = bounds.maxZ - radius;
    collided = true;
    hitLabel = 'Runway Safety Zone';
  }

  const testBoxList = (boxes: AirportBoxCollider[]) => {
    const rSq = radius * radius;
    for (let i = 0; i < boxes.length; i++) {
      const box = boxes[i];
      // Fast broadphase skip before clamping
      if (
        x + radius < box.minX ||
        x - radius > box.maxX ||
        z + radius < box.minZ ||
        z - radius > box.maxZ
      ) {
        continue;
      }
      const closestX = x < box.minX ? box.minX : x > box.maxX ? box.maxX : x;
      const closestZ = z < box.minZ ? box.minZ : z > box.maxZ ? box.maxZ : z;
      const dx = x - closestX;
      const dz = z - closestZ;
      const distSq = dx * dx + dz * dz;
      if (distSq < rSq) {
        collided = true;
        if (!hitLabel) hitLabel = box.label;
        const dist = Math.sqrt(distSq);
        if (dist > 1e-5) {
          const push = radius - dist;
          x += (dx / dist) * push;
          z += (dz / dist) * push;
        } else {
          const leftPen = x - box.minX;
          const rightPen = box.maxX - x;
          const topPen = z - box.minZ;
          const botPen = box.maxZ - z;
          const minPen = Math.min(leftPen, rightPen, topPen, botPen);
          if (minPen === leftPen) x = box.minX - radius;
          else if (minPen === rightPen) x = box.maxX + radius;
          else if (minPen === topPen) z = box.minZ - radius;
          else z = box.maxZ + radius;
        }
      }
    }
  };

  testBoxList(staticBoxes);
  if (extraBoxes) testBoxList(extraBoxes);

  if (dynamicCircles) {
    for (let i = 0; i < dynamicCircles.length; i++) {
      const c = dynamicCircles[i];
      const minD = radius + c.radius;
      const dx = x - c.x;
      const dz = z - c.z;
      const distSq = dx * dx + dz * dz;
      if (distSq < minD * minD) {
        collided = true;
        if (!hitLabel) hitLabel = c.label;
        const dist = Math.sqrt(distSq);
        if (dist > 1e-5) {
          const push = minD - dist;
          x += (dx / dist) * push;
          z += (dz / dist) * push;
        } else {
          x += minD;
        }
      }
    }
  }

  return { x, z, collided, hitLabel };
}
