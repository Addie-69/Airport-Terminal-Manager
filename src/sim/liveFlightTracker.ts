import {
  ALL_FLEET_AIRCRAFT,
  AirlineId,
  computeAircraftFlightSpeeds,
  FlightHistoryRecord,
  FleetAircraftProfile,
} from './airlineRegistry';
import type { ApronSimulationState } from './apronSimulation';
import { getAllAirports, getAirportById, estimateRouteInfo } from './worldAirports';

export type LiveFlightStatus =
  | 'Scheduled'
  | 'Boarding'
  | 'Departed'
  | 'Airborne'
  | 'Approaching'
  | 'Landed'
  | 'Delayed';

export interface LiveAircraftTrack {
  aircraftId: string;
  profile: FleetAircraftProfile;
  flightNumber: string;
  originAirportId: string;
  originIata: string;
  originCity: string;
  destinationAirportId: string;
  destinationIata: string;
  destinationCity: string;
  nextDestinationIata: string;
  nextDestinationCity: string;
  currentLocationLabel: string;
  status: LiveFlightStatus;
  /** Progress along current leg (0..1) */
  routeProgress: number;
  /** World map SVG coords (0..100, 0..84) */
  mapX: number;
  mapY: number;
  /** Heading in degrees on the SVG map (0 = East, 90 = South) */
  headingDeg: number;
  speedKmh: number;
  altitudeFt: number;
  thrustPct: number;
  etaMinutes: number;
  etaLabel: string;
  etdLabel: string;
  distanceKm: number;
  gateId: '301' | '302' | '303' | '304' | null;
  isOnActiveAirport: boolean;
  delayMinutes: number;
  completedLegCount: number;
  history: FlightHistoryRecord[];
  /** Internal leg duration (sim seconds) */
  legDurationSec: number;
  /** Internal wait timer at terminal before departing */
  turnaroundRemainingSec: number;
}

export interface AirlineStatistics {
  airlineId: AirlineId;
  name: string;
  code: string;
  primaryColor: string;
  secondaryColor: string;
  totalAircraft: number;
  passengerCount: number;
  privateCount: number;
  businessCount: number;
  airborneCount: number;
  boardingCount: number;
  approachingCount: number;
  delayedCount: number;
  landedOrScheduledCount: number;
  completedFlights: number;
  onTimePct: number;
  totalDistanceKm: number;
}

function formatClockMinutes(baseHour: number, addMinutes: number): string {
  const totalMin = Math.round(((baseHour * 60 + addMinutes) % 1440 + 1440) % 1440);
  const hh = Math.floor(totalMin / 60);
  const mm = totalMin % 60;
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

function quadBezierPoint(
  x0: number,
  y0: number,
  cx: number,
  cy: number,
  x1: number,
  y1: number,
  t: number,
): { x: number; y: number; headingDeg: number } {
  const u = Math.max(0, Math.min(1, t));
  const omt = 1 - u;
  const x = omt * omt * x0 + 2 * omt * u * cx + u * u * x1;
  const y = omt * omt * y0 + 2 * omt * u * cy + u * u * y1;
  // Derivative for smooth marker rotation along curved route arc
  const dx = 2 * omt * (cx - x0) + 2 * u * (x1 - cx);
  const dy = 2 * omt * (cy - y0) + 2 * u * (y1 - cy);
  const headingDeg = (Math.atan2(dy, dx) * 180) / Math.PI;
  return { x, y, headingDeg };
}

function pickAirportPair(idx: number, excludeId?: string) {
  const airports = getAllAirports();
  const origin = airports[idx % airports.length];
  let dest = airports[(idx * 5 + 3) % airports.length];
  if (dest.id === origin.id) dest = airports[(idx + 1) % airports.length];
  let next = airports[(idx * 7 + 5) % airports.length];
  if (next.id === dest.id) next = airports[(idx + 2) % airports.length];
  if (excludeId && origin.id === excludeId) {
    return { origin: dest, dest: next, next: origin };
  }
  return { origin, dest, next };
}

export function createInitialLiveFlightTracks(
  activeAirportId: string,
  baseHour = 13.5,
): LiveAircraftTrack[] {
  const airports = getAllAirports();
  const activeAirport = getAirportById(activeAirportId);
  const otherAirports = airports.filter((a) => a.id !== activeAirport.id);

  // Assign first 4 aircraft cleanly to active airport Stands 301–304 (distinct airlines!)
  const standSeedIndices = [0, 15, 10, 5]; // Farhan, Aahan, Mddie, Addie
  const standIds: Array<'301' | '302' | '303' | '304'> = ['301', '302', '303', '304'];

  return ALL_FLEET_AIRCRAFT.map((profile, idx) => {
    const standSlot = standSeedIndices.indexOf(idx);
    if (standSlot >= 0) {
      const origin = otherAirports[(standSlot * 2) % otherAirports.length];
      const dest = otherAirports[(standSlot * 2 + 3) % otherAirports.length];
      const next = otherAirports[(standSlot * 2 + 5) % otherAirports.length];
      const route = estimateRouteInfo(activeAirport, dest);
      const isBoarding = standSlot % 2 === 0;
      return {
        aircraftId: profile.id,
        profile,
        flightNumber: profile.defaultFlightNumber,
        originAirportId: origin.id,
        originIata: origin.iata,
        originCity: origin.city,
        destinationAirportId: dest.id,
        destinationIata: dest.iata,
        destinationCity: dest.city,
        nextDestinationIata: next.iata,
        nextDestinationCity: next.city,
        currentLocationLabel: `${activeAirport.city} (${activeAirport.iata}) · Stand ${standIds[standSlot]}`,
        status: isBoarding ? 'Boarding' : 'Scheduled',
        routeProgress: 0,
        mapX: activeAirport.mapX,
        mapY: activeAirport.mapY,
        headingDeg: 0,
        speedKmh: 0,
        altitudeFt: 0,
        thrustPct: 0,
        etaMinutes: Math.round((route.distanceKm / profile.specs.cruiseKmh) * 60),
        etaLabel: formatClockMinutes(baseHour, 40 + standSlot * 15),
        etdLabel: formatClockMinutes(baseHour, 8 + standSlot * 10),
        distanceKm: route.distanceKm,
        gateId: standIds[standSlot],
        isOnActiveAirport: true,
        delayMinutes: 0,
        completedLegCount: profile.initialHistory.length,
        history: [...profile.initialHistory],
        legDurationSec: Math.max(70, Math.min(180, Math.round(route.distanceKm / 26))),
        turnaroundRemainingSec: 0,
      };
    }

    const { origin, dest, next } = pickAirportPair(idx + 2);
    const route = estimateRouteInfo(origin, dest);
    const mx = (origin.mapX + dest.mapX) / 2;
    const my = Math.min(origin.mapY, dest.mapY) - 6.5;

    // Distribute remaining 26 aircraft cleanly across realistic flight phases
    const phaseMod = idx % 7;
    let status: LiveFlightStatus;
    let progress = 0;
    let delayMinutes = 0;
    if (phaseMod === 0 || phaseMod === 1) {
      status = 'Airborne';
      progress = 0.25 + ((idx * 17) % 50) / 100;
    } else if (phaseMod === 2) {
      status = 'Departed';
      progress = 0.08 + (idx % 5) * 0.025;
    } else if (phaseMod === 3) {
      status = 'Approaching';
      progress = 0.84 + (idx % 4) * 0.03;
    } else if (phaseMod === 4) {
      status = 'Landed';
      progress = 1;
    } else if (phaseMod === 5) {
      status = 'Delayed';
      progress = 0;
      delayMinutes = 18 + (idx % 4) * 7;
    } else {
      status = 'Scheduled';
      progress = 0;
    }

    const pos = quadBezierPoint(origin.mapX, origin.mapY, mx, my, dest.mapX, dest.mapY, progress);
    const speeds = computeAircraftFlightSpeeds(profile.model);
    let speedKmh = 0;
    let altitudeFt = 0;
    let thrustPct = 0;
    if (status === 'Airborne') {
      speedKmh = Math.round(profile.specs.cruiseKmh * (0.94 + (idx % 5) * 0.015));
      altitudeFt = profile.specs.cruiseAltFt - (idx % 3) * 1000;
      thrustPct = 82;
    } else if (status === 'Departed') {
      speedKmh = Math.round(speeds.liftoffKmh + progress * 420);
      altitudeFt = Math.round(1200 + progress * 18000);
      thrustPct = 96;
    } else if (status === 'Approaching') {
      const rem = Math.max(0, 1 - progress);
      speedKmh = Math.round(speeds.approachVappKmh + rem * 220);
      altitudeFt = Math.round(Math.max(800, rem * 22000));
      thrustPct = 42;
    }

    const legDurationSec = Math.max(70, Math.min(180, Math.round(route.distanceKm / 26)));
    const totalFlightMin = Math.max(40, Math.round((route.distanceKm / profile.specs.cruiseKmh) * 60));
    const etaMinutes =
      status === 'Landed'
        ? 0
        : status === 'Scheduled' || status === 'Delayed'
          ? totalFlightMin + delayMinutes
          : Math.max(4, Math.round(totalFlightMin * (1 - progress)));

    return {
      aircraftId: profile.id,
      profile,
      flightNumber: profile.defaultFlightNumber,
      originAirportId: origin.id,
      originIata: origin.iata,
      originCity: origin.city,
      destinationAirportId: dest.id,
      destinationIata: dest.iata,
      destinationCity: dest.city,
      nextDestinationIata: next.iata,
      nextDestinationCity: next.city,
      currentLocationLabel:
        status === 'Airborne' || status === 'Departed'
          ? `En route ${origin.iata} → ${dest.iata}`
          : status === 'Approaching'
            ? `Approach ${dest.city} (${dest.iata})`
            : status === 'Landed'
              ? `${dest.city} (${dest.iata}) · Gate`
              : `${origin.city} (${origin.iata}) · Ramp`,
      status,
      routeProgress: progress,
      mapX: pos.x,
      mapY: pos.y,
      headingDeg: pos.headingDeg,
      speedKmh,
      altitudeFt,
      thrustPct,
      etaMinutes,
      etaLabel: formatClockMinutes(baseHour, etaMinutes),
      etdLabel: formatClockMinutes(baseHour, delayMinutes + (status === 'Scheduled' ? 12 : -15)),
      distanceKm: route.distanceKm,
      gateId: null,
      isOnActiveAirport: false,
      delayMinutes,
      completedLegCount: profile.initialHistory.length,
      history: [...profile.initialHistory],
      legDurationSec,
      turnaroundRemainingSec: status === 'Landed' ? 18 + (idx % 12) : status === 'Delayed' ? 28 : 12 + (idx % 14),
    };
  });
}

function advanceAircraftLeg(track: LiveAircraftTrack, baseHour: number): LiveAircraftTrack {
  const airports = getAllAirports();
  const prevOrigin = track.originIata;
  const prevDest = track.destinationIata;
  const nextOriginAirport = getAirportById(track.destinationAirportId);
  const nextDestAirport =
    airports.find((a) => a.iata === track.nextDestinationIata && a.id !== nextOriginAirport.id) ??
    airports[(track.completedLegCount + 3) % airports.length];
  const upcomingAirport =
    airports[(airports.findIndex((a) => a.id === nextDestAirport.id) + 3) % airports.length];

  const route = estimateRouteInfo(nextOriginAirport, nextDestAirport);
  const newHistory: FlightHistoryRecord = {
    id: `${track.profile.registration}_${Date.now()}_${track.completedLegCount}`,
    flightNumber: track.flightNumber,
    originIata: prevOrigin,
    destinationIata: prevDest,
    departedAt: track.etdLabel,
    arrivedAt: formatClockMinutes(baseHour, 0),
    distanceKm: track.distanceKm,
    durationMin: Math.max(35, Math.round((track.distanceKm / track.profile.specs.cruiseKmh) * 60)),
    status: track.delayMinutes > 0 ? 'Delayed' : 'Landed',
  };

  return {
    ...track,
    originAirportId: nextOriginAirport.id,
    originIata: nextOriginAirport.iata,
    originCity: nextOriginAirport.city,
    destinationAirportId: nextDestAirport.id,
    destinationIata: nextDestAirport.iata,
    destinationCity: nextDestAirport.city,
    nextDestinationIata: upcomingAirport.iata,
    nextDestinationCity: upcomingAirport.city,
    currentLocationLabel: `${nextOriginAirport.city} (${nextOriginAirport.iata}) · Ramp`,
    status: 'Scheduled',
    routeProgress: 0,
    mapX: nextOriginAirport.mapX,
    mapY: nextOriginAirport.mapY,
    speedKmh: 0,
    altitudeFt: 0,
    thrustPct: 0,
    etaMinutes: Math.max(35, Math.round((route.distanceKm / track.profile.specs.cruiseKmh) * 60)),
    etaLabel: formatClockMinutes(baseHour, Math.max(35, Math.round((route.distanceKm / track.profile.specs.cruiseKmh) * 60))),
    etdLabel: formatClockMinutes(baseHour, 14),
    distanceKm: route.distanceKm,
    delayMinutes: 0,
    completedLegCount: track.completedLegCount + 1,
    history: [newHistory, ...track.history].slice(0, 8),
    legDurationSec: Math.max(70, Math.min(180, Math.round(route.distanceKm / 26))),
    turnaroundRemainingSec: 16,
  };
}

/**
 * Advances all 30 live aircraft tracks AND strictly mirrors the 4 active airport stands
 * (301–304) so tracker, world map, departure board, arrival board & 3D airport stay 100% synced.
 */
export function stepLiveFlightTracks(
  tracks: LiveAircraftTrack[],
  rawDt: number,
  sim: ApronSimulationState,
): LiveAircraftTrack[] {
  const dt = Math.min(0.25, Math.max(0, rawDt)) * sim.speedMultiplier;
  if (sim.paused || dt <= 0) return tracks;

  const activeAirport = getAirportById(sim.currentAirportId);

  return tracks.map((track) => {
    const matchedStand = sim.stands.find(
      (s) => s.registration === track.profile.registration || s.aircraftId === track.aircraftId,
    );

    // 1. Synchronize aircraft currently assigned to Stands 301–304 directly with 3D stand physics!
    if (matchedStand) {
      const origin = getAirportById(track.originAirportId);
      const dest = getAirportById(track.destinationAirportId);
      const mx = (origin.mapX + dest.mapX) / 2;
      const my = Math.min(origin.mapY, dest.mapY) - 6.5;
      const speeds = computeAircraftFlightSpeeds(matchedStand.aircraftType, {
        weather: sim.weather,
        runwaySnowCover: sim.runwaySnowCover,
      });

      let status: LiveFlightStatus = 'Scheduled';
      let speedKmh = 0;
      let altitudeFt = 0;
      let thrustPct = 0;
      let routeProgress = 0;
      let mapX = activeAirport.mapX;
      let mapY = activeAirport.mapY;
      let headingDeg = 0;
      let location = `${activeAirport.city} (${activeAirport.iata}) · Stand ${matchedStand.standId}`;

      if (matchedStand.phase === 'DOCKED_SERVICING') {
        status = 'Scheduled';
      } else if (matchedStand.phase === 'BOARDING') {
        status = 'Boarding';
      } else if (matchedStand.phase === 'JETWAY_RETRACTING') {
        status = 'Boarding';
        location = `${activeAirport.iata} Stand ${matchedStand.standId} · Jetway Retracting`;
      } else if (matchedStand.phase === 'PUSHBACK') {
        status = 'Departed';
        speedKmh = 6;
        thrustPct = 18;
        location = `${activeAirport.iata} Stand ${matchedStand.standId} · Pushback`;
      } else if (matchedStand.phase === 'TAXI_OUT') {
        const p = matchedStand.phaseProgress;
        if (p < 0.44) {
          status = 'Departed';
          speedKmh = speeds.taxiKmh;
          thrustPct = 24;
          location = `${activeAirport.iata} Taxiway → RWY ${activeAirport.runwayLabel}`;
        } else if (p < 0.50) {
          status = 'Departed';
          speedKmh = 0;
          thrustPct = 42;
          location = `${activeAirport.iata} Holding RWY ${activeAirport.runwayLabel}`;
        } else {
          const rt = (p - 0.50) / 0.50;
          const speedFrac = Math.pow(Math.min(1, rt / 0.56), 1.45);
          speedKmh = Math.round(
            rt < 0.56
              ? speeds.liftoffKmh * speedFrac
              : speeds.liftoffKmh + (rt - 0.56) * 260,
          );
          altitudeFt = rt > 0.42 ? Math.round(Math.pow((rt - 0.42) / 0.58, 1.95) * 3200) : 0;
          thrustPct = 98;
          status = rt > 0.62 ? 'Airborne' : 'Departed';
          routeProgress = Math.max(0.01, (rt - 0.42) * 0.25);
          const pos = quadBezierPoint(activeAirport.mapX, activeAirport.mapY, (activeAirport.mapX + dest.mapX) / 2, Math.min(activeAirport.mapY, dest.mapY) - 6.5, dest.mapX, dest.mapY, routeProgress);
          mapX = pos.x;
          mapY = pos.y;
          headingDeg = pos.headingDeg;
          location =
            status === 'Airborne'
              ? `Climbing out ${activeAirport.iata} → ${dest.iata}`
              : `Takeoff Roll RWY ${activeAirport.runwayLabel}`;
        }
      } else if (matchedStand.phase === 'RETURNING') {
        const p = matchedStand.phaseProgress;
        if (p < 0.28) {
          status = 'Approaching';
          routeProgress = 0.72 + (p / 0.28) * 0.22;
          const pos = quadBezierPoint(origin.mapX, origin.mapY, mx, my, activeAirport.mapX, activeAirport.mapY, routeProgress);
          mapX = pos.x;
          mapY = pos.y;
          headingDeg = pos.headingDeg;
          speedKmh = Math.round(speeds.approachVappKmh + (1 - p / 0.28) * 180);
          altitudeFt = Math.round(1800 + (1 - p / 0.28) * 12000);
          thrustPct = 44;
          location = `Inbound ${origin.iata} → ${activeAirport.iata}`;
        } else if (p < 0.46) {
          const g = (p - 0.28) / 0.18;
          status = 'Approaching';
          speedKmh = Math.round(speeds.approachVappKmh - g * (speeds.approachVappKmh - speeds.touchdownKmh));
          altitudeFt = Math.round(Math.pow(1 - g, 1.85) * 1200);
          thrustPct = 36;
          location = `Final Approach RWY ${activeAirport.runwayLabel}`;
        } else if (p < 0.60) {
          const rt = (p - 0.46) / 0.14;
          status = 'Landed';
          speedKmh = Math.round(speeds.touchdownKmh * (1 - rt) + speeds.taxiKmh * rt);
          thrustPct = 28;
          location = `Landing Rollout RWY ${activeAirport.runwayLabel}`;
        } else if (p < 0.88) {
          status = 'Landed';
          speedKmh = speeds.taxiKmh;
          thrustPct = 18;
          location = `Taxiing to Stand ${matchedStand.standId}`;
        } else {
          status = 'Landed';
          location = `${activeAirport.iata} Stand ${matchedStand.standId} · Deplaning`;
        }
      }

      return {
        ...track,
        flightNumber: matchedStand.flightNumber,
        status,
        speedKmh,
        altitudeFt,
        thrustPct,
        routeProgress,
        mapX,
        mapY,
        headingDeg,
        currentLocationLabel: location,
        gateId: matchedStand.standId,
        isOnActiveAirport: true,
      };
    }

    // 2. Step the remaining 26 global aircraft autonomously across real world map routes
    const origin = getAirportById(track.originAirportId);
    const dest = getAirportById(track.destinationAirportId);
    const mx = (origin.mapX + dest.mapX) / 2;
    const my = Math.min(origin.mapY, dest.mapY) - 6.5;
    const speeds = computeAircraftFlightSpeeds(track.profile.model, { weather: 'clear' });

    if (track.status === 'Scheduled' || track.status === 'Delayed') {
      const rem = track.turnaroundRemainingSec - dt;
      if (rem <= 0) {
        return {
          ...track,
          status: 'Boarding',
          turnaroundRemainingSec: 9,
          currentLocationLabel: `${origin.city} (${origin.iata}) · Boarding`,
        };
      }
      return { ...track, turnaroundRemainingSec: rem, isOnActiveAirport: false, gateId: null };
    }

    if (track.status === 'Boarding') {
      const rem = track.turnaroundRemainingSec - dt;
      if (rem <= 0) {
        return {
          ...track,
          status: 'Departed',
          routeProgress: 0.01,
          speedKmh: speeds.liftoffKmh,
          altitudeFt: 800,
          thrustPct: 96,
          currentLocationLabel: `Departing ${origin.iata} → ${dest.iata}`,
        };
      }
      return { ...track, turnaroundRemainingSec: rem, isOnActiveAirport: false, gateId: null };
    }

    if (track.status === 'Landed') {
      const rem = track.turnaroundRemainingSec - dt;
      if (rem <= 0) {
        return advanceAircraftLeg(track, sim.dayHour);
      }
      return { ...track, turnaroundRemainingSec: rem, speedKmh: 0, altitudeFt: 0, thrustPct: 0 };
    }

    // Flying legs: Departed -> Airborne -> Approaching -> Landed
    const nextProgress = Math.min(1, track.routeProgress + dt / track.legDurationSec);
    const pos = quadBezierPoint(origin.mapX, origin.mapY, mx, my, dest.mapX, dest.mapY, nextProgress);
    const totalFlightMin = Math.max(40, Math.round((track.distanceKm / track.profile.specs.cruiseKmh) * 60));
    const etaMinutes = Math.max(0, Math.round(totalFlightMin * (1 - nextProgress)));

    let status: LiveFlightStatus = 'Airborne';
    let speedKmh = track.profile.specs.cruiseKmh;
    let altitudeFt = track.profile.specs.cruiseAltFt;
    let thrustPct = 82;
    let location = `En route ${origin.iata} → ${dest.iata}`;

    if (nextProgress < 0.14) {
      status = 'Departed';
      const climbT = nextProgress / 0.14;
      speedKmh = Math.round(speeds.liftoffKmh + climbT * (track.profile.specs.cruiseKmh - speeds.liftoffKmh) * 0.65);
      altitudeFt = Math.round(600 + climbT * (track.profile.specs.cruiseAltFt * 0.55));
      thrustPct = 95;
      location = `Climbing ${origin.iata} → ${dest.iata}`;
    } else if (nextProgress >= 0.84 && nextProgress < 1) {
      status = 'Approaching';
      const descT = (nextProgress - 0.84) / 0.16;
      speedKmh = Math.round(
        track.profile.specs.cruiseKmh * (1 - descT) + speeds.approachVappKmh * descT,
      );
      altitudeFt = Math.round(Math.max(400, track.profile.specs.cruiseAltFt * (1 - descT)));
      thrustPct = 38;
      location = `Approach ${dest.city} (${dest.iata})`;
    } else if (nextProgress >= 1) {
      status = 'Landed';
      speedKmh = 0;
      altitudeFt = 0;
      thrustPct = 0;
      location = `${dest.city} (${dest.iata}) · Gate`;
    }

    return {
      ...track,
      status,
      routeProgress: nextProgress,
      mapX: pos.x,
      mapY: pos.y,
      headingDeg: pos.headingDeg,
      speedKmh,
      altitudeFt,
      thrustPct,
      etaMinutes,
      etaLabel: formatClockMinutes(sim.dayHour, etaMinutes),
      currentLocationLabel: location,
      isOnActiveAirport: false,
      gateId: null,
      turnaroundRemainingSec: status === 'Landed' ? 18 : track.turnaroundRemainingSec,
    };
  });
}

export function computeAirlineStatistics(tracks: LiveAircraftTrack[]): AirlineStatistics[] {
  const byAirline = new Map<AirlineId, LiveAircraftTrack[]>();
  for (const t of tracks) {
    const arr = byAirline.get(t.profile.airlineId) ?? [];
    arr.push(t);
    byAirline.set(t.profile.airlineId, arr);
  }

  return Array.from(byAirline.entries()).map(([airlineId, list]) => {
    const sample = list[0].profile;
    const passengerCount = list.filter((t) => t.profile.category === 'passenger').length;
    const privateCount = list.filter((t) => t.profile.category === 'private').length;
    const businessCount = list.filter((t) => t.profile.category === 'business').length;
    const airborneCount = list.filter((t) => t.status === 'Airborne' || t.status === 'Departed').length;
    const boardingCount = list.filter((t) => t.status === 'Boarding').length;
    const approachingCount = list.filter((t) => t.status === 'Approaching').length;
    const delayedCount = list.filter((t) => t.status === 'Delayed').length;
    const landedOrScheduledCount = list.filter((t) => t.status === 'Landed' || t.status === 'Scheduled').length;
    const completedFlights = list.reduce((sum, t) => sum + t.completedLegCount, 0);
    const totalHist = list.reduce((sum, t) => sum + t.history.length, 0);
    const delayedHist = list.reduce(
      (sum, t) => sum + t.history.filter((h) => h.status === 'Delayed').length,
      0,
    );
    const onTimePct = totalHist > 0 ? Math.round(((totalHist - delayedHist) / totalHist) * 100) : 100;
    const totalDistanceKm = list.reduce(
      (sum, t) => sum + t.history.reduce((s2, h) => s2 + h.distanceKm, 0),
      0,
    );

    return {
      airlineId,
      name: sample.airlineName,
      code: sample.airlineCode,
      primaryColor: sample.primaryColor,
      secondaryColor: sample.secondaryColor,
      totalAircraft: list.length,
      passengerCount,
      privateCount,
      businessCount,
      airborneCount,
      boardingCount,
      approachingCount,
      delayedCount,
      landedOrScheduledCount,
      completedFlights,
      onTimePct,
      totalDistanceKm,
    };
  });
}
