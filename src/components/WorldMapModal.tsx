import React, { useState } from 'react';
import {
  Bus,
  CloudSnow,
  Lock,
  MapPin,
  Plane,
  Sun,
  X,
} from 'lucide-react';
import {
  AirportDefinition,
  COUNTRY_META,
  CountryId,
  estimateRouteInfo,
  getAirportById,
  getCountryUnlockProgress,
  GLOBAL_COUNTRIES,
  isAirportUnlocked,
  MAP_DESTINATIONS,
  MapDestination,
  SeasonId,
  getSeasonalWeatherForAirport,
} from '../sim/worldAirports';

import { LiveAircraftTrack } from '../sim/liveFlightTracker';
import { AirlineLogo } from './AirlineLogo';

interface WorldMapModalProps {
  currentAirportId: string;
  season: SeasonId;
  dayHour: number;
  careerXp: number;
  careerMoney: number;
  unlockedAirportIds: string[];
  liveTracks?: LiveAircraftTrack[];
  initialSelectedAircraftId?: string | null;
  onInspectAircraft?: (aircraftId: string) => void;
  onClose: () => void;
  onSelectSeason: (season: SeasonId) => void;
  onLoadAirport: (airportId: string) => void;
  onUnlockAirport: (airport: AirportDefinition) => void;
  onLaunchKarbalaShuttle: () => void;
}

const SEASON_LABELS: Record<SeasonId, string> = {
  spring: 'Spring',
  summer: 'Summer',
  autumn: 'Autumn',
  winter: 'Winter',
};

function formatWeatherShort(weather: string): string {
  return weather
    .split('_')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

export const WorldMapModal: React.FC<WorldMapModalProps> = ({
  currentAirportId,
  season,
  dayHour,
  careerXp,
  careerMoney,
  unlockedAirportIds,
  liveTracks = [],
  initialSelectedAircraftId = null,
  onInspectAircraft,
  onClose,
  onSelectSeason,
  onLoadAirport,
  onUnlockAirport,
  onLaunchKarbalaShuttle,
}) => {
  const [countryFilter, setCountryFilter] = useState<CountryId | 'ALL'>('ALL');
  const [selectedId, setSelectedId] = useState<string>(currentAirportId);
  const [selectedAircraftId, setSelectedAircraftId] = useState<string | null>(
    initialSelectedAircraftId,
  );
  const [showLiveRadar, setShowLiveRadar] = useState<boolean>(true);

  const currentAirport = getAirportById(currentAirportId);
  const selectedDest: MapDestination =
    MAP_DESTINATIONS.find((d) => d.id === selectedId) ?? currentAirport;
  const selectedTrack =
    selectedAircraftId ? liveTracks.find((t) => t.aircraftId === selectedAircraftId) ?? null : null;
  const airborneTracks = liveTracks.filter(
    (t) =>
      t.status === 'Airborne' ||
      t.status === 'Approaching' ||
      t.status === 'Departed',
  );

  const filteredDestinations =
    countryFilter === 'ALL'
      ? MAP_DESTINATIONS
      : MAP_DESTINATIONS.filter((d) => d.country === countryFilter);

  const najaf = getAirportById('najaf');
  const karbala = MAP_DESTINATIONS.find((d) => d.id === 'karbala');
  const routeInfo = estimateRouteInfo(currentAirport, selectedDest);

  return (
    <div
      role="dialog"
      aria-label="Global Airport Network Map"
      data-testid="world-map-modal"
      className="apple-glass-backdrop pointer-events-auto fixed inset-0 z-40 flex items-center justify-center p-2.5 sm:p-4"
    >
      <div className="apple-glass-modal flex h-full max-h-[540px] w-full max-w-[1040px] flex-col overflow-hidden rounded-3xl border border-white/25 text-slate-100">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/15 px-4 py-2.5">
          <div className="flex items-center gap-2">
            <Plane className="h-4 w-4 text-sky-400" aria-hidden="true" />
            <h2 className="text-sm font-semibold tracking-tight">Global Airport Network</h2>
            <span className="hidden sm:inline text-[11px] text-slate-400">
              5 Countries · 14 Playable Hubs + Karbala Overland Link
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            {(['spring', 'summer', 'autumn', 'winter'] as SeasonId[]).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => onSelectSeason(s)}
                data-testid={`map-season-${s}`}
                className={`rounded px-2 py-0.5 text-[11px] font-medium transition-colors ${
                  season === s
                    ? s === 'winter'
                      ? 'bg-sky-300 text-slate-950'
                      : 'bg-amber-400 text-slate-950'
                    : 'bg-white/10 text-slate-300 hover:bg-white/20'
                }`}
              >
                {SEASON_LABELS[s]}
              </button>
            ))}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close map"
              data-testid="close-world-map"
              className="apple-glass-btn ml-1 flex h-7 w-7 items-center justify-center rounded-xl border border-white/20 text-slate-200 hover:text-white"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Country Tabs */}
        <div className="flex items-center gap-1 overflow-x-auto border-b border-white/10 px-3.5 py-1.5">
          <button
            type="button"
            onClick={() => setCountryFilter('ALL')}
            className={`rounded px-2.5 py-1 text-[11px] font-medium whitespace-nowrap ${
              countryFilter === 'ALL' ? 'bg-slate-100 text-slate-950' : 'bg-white/8 text-slate-300 hover:bg-white/16'
            }`}
          >
            All Regions (15)
          </button>
          {GLOBAL_COUNTRIES.map((c) => {
            const prog = getCountryUnlockProgress(c, unlockedAirportIds);
            return (
              <button
                key={c}
                type="button"
                onClick={() => setCountryFilter(c)}
                data-testid={`map-country-${c}`}
                className={`inline-flex items-center gap-1 rounded px-2.5 py-1 text-[11px] font-medium whitespace-nowrap ${
                  countryFilter === c
                    ? 'bg-sky-400 text-slate-950'
                    : prog.isCountryAvailable
                      ? 'bg-white/8 text-slate-300 hover:bg-white/16'
                      : 'bg-white/[0.04] text-slate-500 hover:bg-white/10'
                }`}
              >
                {!prog.isCountryAvailable && <Lock className="h-2.5 w-2.5" aria-hidden="true" />}
                <span>{COUNTRY_META[c].label} ({prog.unlocked}/{prog.total})</span>
              </button>
            );
          })}
          {liveTracks.length > 0 && (
            <button
              type="button"
              onClick={() => setShowLiveRadar((v) => !v)}
              data-testid="toggle-map-radar"
              className={`ml-auto inline-flex items-center gap-1 rounded px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap ${
                showLiveRadar
                  ? 'bg-emerald-400 text-slate-950'
                  : 'bg-white/8 text-slate-300 hover:bg-white/16'
              }`}
            >
              <Plane className="h-3 w-3" aria-hidden="true" />
              <span>Radar ({airborneTracks.length}/{liveTracks.length})</span>
            </button>
          )}
        </div>

        {/* Body: Interactive SVG Map + Details Inspector */}
        <div className="grid min-h-0 flex-1 grid-cols-1 gap-3 overflow-y-auto p-3 sm:grid-cols-[1.55fr_1fr]">
          {/* Regional Map SVG */}
          <div className="relative min-h-[220px] overflow-hidden rounded-2xl border border-white/15 bg-[#081322]/75">
            <svg
              viewBox="0 0 100 84"
              className="h-full w-full"
              role="img"
              aria-label="Stylized regional map showing Iraq, Iran, Pakistan, India, and China airports"
            >
              {/* Subtle latitude/longitude grid */}
              {[15, 30, 45, 60, 75].map((gy) => (
                <line key={`lat-${gy}`} x1="0" y1={gy} x2="100" y2={gy} stroke="rgba(148,163,184,0.12)" strokeWidth="0.25" />
              ))}
              {[20, 40, 60, 80].map((gx) => (
                <line key={`lon-${gx}`} x1={gx} y1="0" x2={gx} y2="84" stroke="rgba(148,163,184,0.12)" strokeWidth="0.25" />
              ))}

              {/* Stylized landmass silhouettes */}
              <path
                d="M6,34 L18,28 L29,28 L38,31 L48,30 L58,31 L66,24 L79,19 L93,21 L95,46 L89,64 L78,66 L68,54 L60,57 L52,72 L45,73 L39,58 L30,54 L20,52 L11,50 Z"
                fill="rgba(30, 58, 86, 0.48)"
                stroke="rgba(125, 211, 252, 0.28)"
                strokeWidth="0.45"
              />

              {/* Country labels */}
              <text x="5" y="54" fill="rgba(186,230,253,0.4)" fontSize="2.6" fontWeight="600">IRAQ</text>
              <text x="20" y="25" fill="rgba(167,243,208,0.4)" fontSize="2.6" fontWeight="600">IRAN</text>
              <text x="33" y="67" fill="rgba(187,247,208,0.4)" fontSize="2.4" fontWeight="600">PAKISTAN</text>
              <text x="52" y="72" fill="rgba(254,215,170,0.44)" fontSize="2.9" fontWeight="600">INDIA</text>
              <text x="72" y="42" fill="rgba(254,202,202,0.44)" fontSize="3.4" fontWeight="600">CHINA</text>

              {/* Flight Route Arcs from Current Airport */}
              {MAP_DESTINATIONS.filter((d) => d.kind === 'airport' && d.id !== currentAirport.id).map((dest) => {
                const mx = (currentAirport.mapX + dest.mapX) / 2;
                const my = Math.min(currentAirport.mapY, dest.mapY) - 6.5;
                const isSelected = selectedDest.id === dest.id;
                return (
                  <path
                    key={`arc-${dest.id}`}
                    d={`M ${currentAirport.mapX} ${currentAirport.mapY} Q ${mx} ${my} ${dest.mapX} ${dest.mapY}`}
                    fill="none"
                    stroke={isSelected ? '#38bdf8' : 'rgba(56,189,248,0.22)'}
                    strokeWidth={isSelected ? '0.65' : '0.32'}
                    strokeDasharray={isSelected ? undefined : '1.1 0.9'}
                  />
                );
              })}

              {/* Explicit Overland Highway Link: Najaf <-> Karbala (NOT an airport) */}
              {karbala && (
                <line
                  x1={najaf.mapX}
                  y1={najaf.mapY}
                  x2={karbala.mapX}
                  y2={karbala.mapY}
                  stroke="#fbbf24"
                  strokeWidth="0.7"
                  strokeDasharray="1.1 0.7"
                />
              )}

              {/* Selected Aircraft Active Journey Arc */}
              {selectedTrack && (() => {
                const orig = getAirportById(selectedTrack.originAirportId);
                const dest = getAirportById(selectedTrack.destinationAirportId);
                const mx = (orig.mapX + dest.mapX) / 2;
                const my = Math.min(orig.mapY, dest.mapY) - 8;
                return (
                  <g>
                    <path
                      d={`M ${orig.mapX} ${orig.mapY} Q ${mx} ${my} ${dest.mapX} ${dest.mapY}`}
                      fill="none"
                      stroke={selectedTrack.profile.primaryColor}
                      strokeWidth="1.05"
                      strokeDasharray="1.8 0.9"
                    />
                    <circle cx={orig.mapX} cy={orig.mapY} r="2.8" fill="none" stroke="#f8fafc" strokeWidth="0.55" />
                    <circle cx={dest.mapX} cy={dest.mapY} r="3.1" fill="none" stroke={selectedTrack.profile.secondaryColor} strokeWidth="0.65" />
                  </g>
                );
              })()}

              {/* Destination Pins */}
              {filteredDestinations.map((dest) => {
                const isRoad = dest.kind === 'road_destination';
                const isSelected = !selectedTrack && selectedDest.id === dest.id;
                const isCurrent = dest.id === currentAirport.id;
                const unlocked =
                  isRoad || isAirportUnlocked(dest, careerXp, unlockedAirportIds);
                const fill = isRoad
                  ? '#fbbf24'
                  : isCurrent
                    ? '#22c55e'
                    : unlocked
                      ? '#38bdf8'
                      : '#64748b';

                return (
                  <g
                    key={dest.id}
                    className="cursor-pointer"
                    onClick={() => {
                      setSelectedAircraftId(null);
                      setSelectedId(dest.id);
                    }}
                    data-testid={`map-pin-${dest.id}`}
                  >
                    {isSelected && (
                      <circle cx={dest.mapX} cy={dest.mapY} r="3.4" fill="none" stroke="#f8fafc" strokeWidth="0.5" />
                    )}
                    {isRoad ? (
                      <rect
                        x={dest.mapX - 1.35}
                        y={dest.mapY - 1.35}
                        width="2.7"
                        height="2.7"
                        rx="0.4"
                        fill={fill}
                        stroke="#0f172a"
                        strokeWidth="0.35"
                      />
                    ) : (
                      <circle
                        cx={dest.mapX}
                        cy={dest.mapY}
                        r={isCurrent ? 2.1 : 1.75}
                        fill={fill}
                        stroke="#0f172a"
                        strokeWidth="0.4"
                      />
                    )}
                    {(() => {
                      const labelPos: Record<string, { dx: number; dy: number; anchor: 'start' | 'middle' | 'end' }> = {
                        karbala: { dx: -2.3, dy: -0.6, anchor: 'end' },
                        najaf: { dx: -2.3, dy: 2.9, anchor: 'end' },
                        tehran: { dx: -2.4, dy: -0.4, anchor: 'end' },
                        mashhad: { dx: 0, dy: -3.1, anchor: 'middle' },
                        isfahan: { dx: 2.5, dy: 1.0, anchor: 'start' },
                        islamabad: { dx: 2.2, dy: -2.1, anchor: 'start' },
                        lahore: { dx: 2.4, dy: 0.9, anchor: 'start' },
                        karachi: { dx: -2.4, dy: 1.0, anchor: 'end' },
                        delhi: { dx: -2.4, dy: 0.9, anchor: 'end' },
                        lucknow: { dx: 2.4, dy: -1.1, anchor: 'start' },
                        varanasi: { dx: 2.4, dy: 1.9, anchor: 'start' },
                        mumbai: { dx: 0, dy: 4.3, anchor: 'middle' },
                        beijing: { dx: 0, dy: -4.4, anchor: 'middle' },
                        shanghai: { dx: 2.4, dy: 0.9, anchor: 'start' },
                        guangzhou: { dx: 2.4, dy: 0.9, anchor: 'start' },
                      };
                      const lp = labelPos[dest.id] ?? { dx: 2.3, dy: 0.8, anchor: 'start' as const };
                      return (
                        <text
                          x={dest.mapX + lp.dx}
                          y={dest.mapY + lp.dy}
                          textAnchor={lp.anchor}
                          fill={isSelected ? '#f8fafc' : 'rgba(226,232,240,0.92)'}
                          fontSize="2.15"
                          fontWeight={isSelected || isCurrent ? '700' : '500'}
                        >
                          {dest.kind === 'airport' ? `${dest.city} (${dest.iata})` : `${dest.city} [Road]`}
                        </text>
                      );
                    })()}
                  </g>
                );
              })}
              {/* Live Moving Aircraft Markers on World Radar */}
              {showLiveRadar &&
                liveTracks.map((track) => {
                  const isSel = selectedTrack?.aircraftId === track.aircraftId;
                  const isFlying =
                    track.status === 'Airborne' ||
                    track.status === 'Approaching' ||
                    track.status === 'Departed';
                  if (!isFlying && !isSel) return null;
                  return (
                    <g
                      key={`live-ac-${track.aircraftId}`}
                      transform={`translate(${track.mapX}, ${track.mapY})`}
                      className="cursor-pointer"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedAircraftId(track.aircraftId);
                      }}
                      data-testid={`map-aircraft-${track.profile.registration}`}
                    >
                      {isSel && (
                        <circle
                          r="3.2"
                          fill="rgba(56,189,248,0.18)"
                          stroke="#f8fafc"
                          strokeWidth="0.45"
                        />
                      )}
                      <g transform={`rotate(${track.headingDeg})`}>
                        <path
                          d="M 1.8 0 L -0.4 0.55 L -1.1 1.65 L -1.55 1.55 L -1.15 0.35 L -1.8 0.25 L -2.1 0.85 L -2.4 0.8 L -2.2 0 L -2.4 -0.8 L -2.1 -0.85 L -1.8 -0.25 L -1.15 -0.35 L -1.55 -1.55 L -1.1 -1.65 L -0.4 -0.55 Z"
                          fill={track.profile.primaryColor}
                          stroke="#ffffff"
                          strokeWidth={isSel ? '0.28' : '0.16'}
                        />
                      </g>
                      {isSel && (
                        <g transform="translate(0, -5.8)">
                          <rect
                            x="-10.8"
                            y="-2.3"
                            width="21.6"
                            height="3.4"
                            rx="0.8"
                            fill="rgba(2, 6, 23, 0.9)"
                            stroke={track.profile.primaryColor}
                            strokeWidth="0.3"
                          />
                          <text
                            y="0"
                            textAnchor="middle"
                            fontSize="1.85"
                            fontWeight="700"
                            fill="#f8fafc"
                          >
                            {track.flightNumber} · {track.speedKmh} km/h
                          </text>
                        </g>
                      )}
                    </g>
                  );
                })}
            </svg>

            <div className="apple-glass pointer-events-none absolute bottom-2 left-2 flex flex-wrap items-center gap-2.5 rounded-xl border border-white/15 px-2.5 py-1 text-[10px] text-slate-200">
              <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-emerald-400" /> Active Hub</span>
              <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-sky-400" /> Unlocked</span>
              <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-slate-500" /> Locked</span>
              <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-sm bg-amber-400" /> Road Link</span>
              {showLiveRadar && (
                <span className="flex items-center gap-1 text-emerald-300">
                  <Plane className="h-2.5 w-2.5" aria-hidden="true" /> Live Radar ({airborneTracks.length})
                </span>
              )}
            </div>
          </div>

          {/* Destination Details & Action Card */}
          <div
            className="apple-glass-panel flex flex-col justify-between gap-2.5 rounded-2xl border border-white/15 p-3"
            data-testid="map-detail-card"
          >
            {selectedTrack ? (
              <div className="flex h-full flex-col justify-between gap-2.5" data-testid="map-aircraft-detail">
                <div className="flex flex-col gap-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <AirlineLogo
                        motif={selectedTrack.profile.logoMotif}
                        primaryColor={selectedTrack.profile.primaryColor}
                        secondaryColor={selectedTrack.profile.secondaryColor}
                        size={30}
                      />
                      <div>
                        <div className="text-xs font-bold text-white">{selectedTrack.profile.name}</div>
                        <div className="text-[10px] text-slate-400">
                          {selectedTrack.profile.airlineName} · {selectedTrack.profile.registration}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedAircraftId(null)}
                      className="rounded border border-white/15 bg-white/8 px-1.5 py-0.5 text-[10px] text-slate-300 hover:bg-white/15"
                    >
                      Airport View
                    </button>
                  </div>

                  <div className="rounded-md border border-white/10 bg-white/5 p-2 text-[11px]">
                    <div className="flex items-center justify-between">
                      <span className="font-mono-tabular text-sm font-bold text-sky-300">
                        {selectedTrack.originIata} → {selectedTrack.destinationIata}
                      </span>
                      <span className="rounded bg-emerald-400/20 px-1.5 py-0.5 font-mono-tabular text-[10px] font-bold text-emerald-300">
                        {selectedTrack.status}
                      </span>
                    </div>
                    <div className="mt-1 text-[10px] text-slate-400">
                      {selectedTrack.originCity} to {selectedTrack.destinationCity} · Next: {selectedTrack.destinationIata} → {selectedTrack.nextDestinationIata}
                    </div>
                    <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${Math.round(selectedTrack.routeProgress * 100)}%`,
                          backgroundColor: selectedTrack.profile.primaryColor,
                        }}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-1.5 rounded-md border border-white/10 bg-white/5 p-2 text-[11px]">
                    <div>
                      <div className="text-slate-400">Flight / Type</div>
                      <div className="font-mono-tabular font-semibold text-white">
                        {selectedTrack.flightNumber} · {selectedTrack.profile.model}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-400">ETA</div>
                      <div className="font-mono-tabular font-semibold text-amber-300">
                        {selectedTrack.etaLabel} ({selectedTrack.etaMinutes}m)
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-400">Speed</div>
                      <div className="font-mono-tabular font-bold text-emerald-300">
                        {selectedTrack.speedKmh} km/h
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-400">Altitude</div>
                      <div className="font-mono-tabular font-bold text-sky-200">
                        {selectedTrack.altitudeFt.toLocaleString()} ft
                      </div>
                    </div>
                    <div className="col-span-2">
                      <div className="text-slate-400">Current Position</div>
                      <div className="text-slate-100">{selectedTrack.currentLocationLabel}</div>
                    </div>
                  </div>
                </div>

                {onInspectAircraft && (
                  <button
                    type="button"
                    onClick={() => onInspectAircraft(selectedTrack.aircraftId)}
                    data-testid="map-open-aircraft-inspector"
                    className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-amber-400 px-3 py-2 text-xs font-bold text-slate-950 hover:bg-amber-300"
                  >
                    <Plane className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Inspect Full Livery & History</span>
                  </button>
                )}
              </div>
            ) : selectedDest.kind === 'road_destination' ? (
              <div className="flex flex-col gap-2">
                <div className="flex items-center gap-1.5 text-amber-300">
                  <Bus className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span className="text-[11px] font-semibold uppercase tracking-wide">
                    Overland Road Destination · No Airport
                  </span>
                </div>
                <h3 className="text-base font-bold text-slate-50">{selectedDest.displayName}</h3>
                <p className="text-xs leading-relaxed text-slate-300">{selectedDest.description}</p>
                <div className="grid grid-cols-2 gap-1.5 rounded-md border border-white/10 bg-white/5 p-2 text-[11px]">
                  <div>
                    <div className="text-slate-400">Nearest Airport</div>
                    <div className="font-semibold text-sky-300">Najaf Intl (NJF)</div>
                  </div>
                  <div>
                    <div className="text-slate-400">Road Transfer</div>
                    <div className="font-semibold text-slate-100">
                      {selectedDest.roadDistanceKm} km · {selectedDest.roadDurationMin} min
                    </div>
                  </div>
                  <div className="col-span-2">
                    <div className="text-slate-400">Route Corridor</div>
                    <div className="text-slate-200">{selectedDest.highwayName}</div>
                  </div>
                  <div className="col-span-2">
                    <div className="text-slate-400">Est. Total Journey</div>
                    <div className="font-mono-tabular text-amber-200">{routeInfo.label}</div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onLaunchKarbalaShuttle}
                  data-testid="launch-karbala-shuttle"
                  className="mt-1 flex w-full items-center justify-center gap-1.5 rounded-lg bg-amber-400 px-3 py-2 text-xs font-bold text-slate-950 hover:bg-amber-300"
                >
                  <Bus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    Load Najaf + Karbala Shuttle (+${selectedDest.shuttleMissionReward.toLocaleString()} / +{selectedDest.shuttleMissionXp} XP)
                  </span>
                </button>
              </div>
            ) : (
              (() => {
                const weatherPreview = getSeasonalWeatherForAirport(selectedDest, season, dayHour);
                const countryProg = getCountryUnlockProgress(selectedDest.country, unlockedAirportIds);
                const unlocked = isAirportUnlocked(selectedDest, careerXp, unlockedAirportIds);
                const isActive = selectedDest.id === currentAirport.id;
                const canUnlockNow = countryProg.isCountryAvailable && careerMoney >= selectedDest.unlockCost;
                const isSnow = weatherPreview.weather.includes('snow') || weatherPreview.weather === 'frosty_morning' || weatherPreview.weather === 'freezing_fog';

                return (
                  <>
                    <div className="flex flex-col gap-2">
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className="rounded px-1.5 py-0.5 text-[10px] font-bold uppercase text-slate-950"
                          style={{ backgroundColor: COUNTRY_META[selectedDest.country].badgeColor }}
                        >
                          {COUNTRY_META[selectedDest.country].label}
                        </span>
                        <span className="font-mono-tabular text-[11px] text-slate-400">
                          {selectedDest.iata} / {selectedDest.icao}
                        </span>
                      </div>
                      <div>
                        <h3 className="text-base font-bold text-slate-50">{selectedDest.fictionalName}</h3>
                        <p className="text-[11px] text-slate-400">
                          Runway {selectedDest.runwayLabel} · {selectedDest.city}
                        </p>
                      </div>

                      <div className="grid grid-cols-2 gap-1.5 rounded-md border border-white/10 bg-white/5 p-2 text-[11px]">
                        <div className="flex items-center gap-1.5">
                          {isSnow ? (
                            <CloudSnow className="h-3.5 w-3.5 text-sky-300" aria-hidden="true" />
                          ) : (
                            <Sun className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
                          )}
                          <div>
                            <div className="text-slate-400">{SEASON_LABELS[season]}</div>
                            <div className="font-semibold text-slate-100">
                              {formatWeatherShort(weatherPreview.weather)}
                            </div>
                          </div>
                        </div>
                        <div>
                          <div className="text-slate-400">Temperature</div>
                          <div className="font-mono-tabular font-semibold text-sky-200">
                            {weatherPreview.temperatureC}°C {selectedDest.snowCapable ? '(Snow Ops)' : '(Warm)'}
                          </div>
                        </div>
                        <div>
                          <div className="text-slate-400">Route Distance</div>
                          <div className="font-mono-tabular text-slate-200">
                            {routeInfo.distanceKm === 0 ? 'Here' : `${routeInfo.distanceKm.toLocaleString()} km`}
                          </div>
                        </div>
                        <div>
                          <div className="text-slate-400">Contract Pay</div>
                          <div className="font-mono-tabular font-semibold text-emerald-300">
                            {selectedDest.contractMultiplier.toFixed(2)}x Multiplier
                          </div>
                        </div>
                      </div>

                      <div className="text-[11px] text-slate-300">
                        <span className="text-slate-400">Airlines: </span>
                        {selectedDest.fictionalAirlines.map((a) => a.name).join(', ')}
                      </div>
                      <div className="text-[11px] text-slate-300">
                        <span className="text-slate-400">Fleet: </span>
                        {selectedDest.preferredAircraft.join(' · ')}
                      </div>

                      {selectedDest.id === 'najaf' && (
                        <div className="rounded border border-amber-400/35 bg-amber-500/10 px-2 py-1 text-[10px] text-amber-200">
                          Gateway airport for overland road transfer to Karbala (82 km via Highway 1).
                        </div>
                      )}
                    </div>

                    <div className="flex flex-col gap-1.5">
                      {isActive ? (
                        <div className="flex items-center justify-center gap-1.5 rounded-lg border border-emerald-400/40 bg-emerald-400/15 py-2 text-xs font-semibold text-emerald-300">
                          <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Currently Active Airport</span>
                        </div>
                      ) : unlocked ? (
                        <button
                          type="button"
                          onClick={() => onLoadAirport(selectedDest.id)}
                          data-testid="load-selected-airport"
                          className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-sky-400 px-3 py-2 text-xs font-bold text-slate-950 hover:bg-sky-300"
                        >
                          <Plane className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Load {selectedDest.city} ({selectedDest.iata})</span>
                        </button>
                      ) : !countryProg.isCountryAvailable && countryProg.requiredPrevCountry ? (
                        <div className="flex flex-col items-center gap-1 rounded-lg border border-amber-400/30 bg-amber-500/10 px-3 py-2 text-center text-[11px] text-amber-200">
                          <div className="flex items-center gap-1 font-bold">
                            <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>{COUNTRY_META[selectedDest.country].label} Locked</span>
                          </div>
                          <span>
                            Unlock all {COUNTRY_META[countryProg.requiredPrevCountry].label} airports first ({countryProg.prevUnlocked}/{countryProg.prevTotal})
                          </span>
                        </div>
                      ) : (
                        <button
                          type="button"
                          disabled={!canUnlockNow}
                          onClick={() => onUnlockAirport(selectedDest)}
                          data-testid="unlock-selected-airport"
                          className={`flex w-full items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold ${
                            canUnlockNow
                              ? 'bg-amber-400 text-slate-950 hover:bg-amber-300'
                              : 'cursor-not-allowed bg-white/10 text-slate-400'
                          }`}
                        >
                          <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>
                            Unlock Hub: ${selectedDest.unlockCost.toLocaleString()}
                          </span>
                        </button>
                      )}
                    </div>
                  </>
                );
              })()
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
