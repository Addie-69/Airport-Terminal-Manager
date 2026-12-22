/**
 * Pure geometric clearance filter for airport vegetation, trees, shrubs, and decorative props.
 * Single source of truth ensuring zero trees or rocks ever spawn on runways, overrun/approach
 * corridors, taxiways, connectors, parking stands, apron lanes, depots, or access roads.
 */

export interface ExclusionRect {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

/**
 * Coordinates synchronized with aircraftTrafficController.ts, terminalBuilder.ts,
 * and towerAndApronBuilder.ts (RUNWAY_Z = 190, TAXIWAY_OUT_Z = 128, TAXIWAY_IN_Z = 72).
 */
export const VEGETATION_EXCLUSION_ZONES: ExclusionRect[] = [
  // Active Runway 01/19 asphalt + paved blast pads + ILS approach & climbout corridors
  { id: 'runway_and_approach', minX: -520, maxX: 520, minZ: 146, maxZ: 234 },
  // Parallel Taxiway OUT (z=128), Taxiway IN (z=72), median strip, and safety shoulders
  { id: 'taxiway_corridor', minX: -275, maxX: 275, minZ: 60, maxZ: 146 },
  // West departure hold-short connector (x = -196) & East landing exit connector (x = 186)
  { id: 'west_taxi_connector', minX: -228, maxX: -162, minZ: 20, maxZ: 224 },
  { id: 'east_taxi_connector', minX: 152, maxX: 222, minZ: -10, maxZ: 224 },
  // Main Apron, Stands 301–304, remote stands 305/306, jetways & GSE lanes
  { id: 'main_apron_and_stands', minX: -195, maxX: 215, minZ: -46, maxZ: 74 },
  // Terminal building footprint & landside curb/boulevard drop-off
  { id: 'terminal_footprint', minX: -145, maxX: 158, minZ: -108, maxZ: -34 },
  // Main North entrance avenue & landside highway
  { id: 'entrance_boulevard', minX: -34, maxX: 34, minZ: -260, maxZ: -95 },
  { id: 'landside_ring_road', minX: -260, maxX: 260, minZ: -132, maxZ: -102 },
  // West GSE Depot, Cargo Hangars & Fire Station
  { id: 'west_hangars_and_depot', minX: -315, maxX: -155, minZ: -75, maxZ: 75 },
  // East Ops Garage, ATC Tower pad & Jet A-1 Fuel Farm
  { id: 'east_ops_and_fuel', minX: 120, maxX: 290, minZ: -92, maxZ: 30 },
];

/**
 * Returns true strictly when (x, z) is safely outside every operational surface,
 * road, runway, approach path, taxiway, apron stand, and building pad.
 */
export function isSafeVegetationSpot(x: number, z: number, extraMargin = 0): boolean {
  if (!Number.isFinite(x) || !Number.isFinite(z)) return false;
  for (const r of VEGETATION_EXCLUSION_ZONES) {
    if (
      x >= r.minX - extraMargin &&
      x <= r.maxX + extraMargin &&
      z >= r.minZ - extraMargin &&
      z <= r.maxZ + extraMargin
    ) {
      return false;
    }
  }
  return true;
}

/**
 * Finds the blocking exclusion zone id for diagnostics/testing (null if safe).
 */
export function getBlockingZoneId(x: number, z: number, extraMargin = 0): string | null {
  for (const r of VEGETATION_EXCLUSION_ZONES) {
    if (
      x >= r.minX - extraMargin &&
      x <= r.maxX + extraMargin &&
      z >= r.minZ - extraMargin &&
      z <= r.maxZ + extraMargin
    ) {
      return r.id;
    }
  }
  return null;
}
