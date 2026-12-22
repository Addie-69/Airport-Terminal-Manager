import React, { useMemo, useState } from 'react';
import {
  Building2,
  Check,
  Compass,
  Gauge,
  History,
  Lock,
  MapPin,
  Plane,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import {
  AIRLINE_COMPANIES,
  AirlineId,
  AircraftCategory,
  canUnlockAirline,
  formatCurrency,
} from '../sim/airlineRegistry';
import {
  computeAirlineStatistics,
  LiveAircraftTrack,
  LiveFlightStatus,
} from '../sim/liveFlightTracker';
import { AircraftProfilePreview, AirlineLogo } from './AirlineLogo';

interface AirlineFleetModalProps {
  liveTracks: LiveAircraftTrack[];
  unlockedAirlineIds: AirlineId[];
  money: number;
  level: number;
  initialSelectedAircraftId?: string | null;
  onUnlockAirline: (airlineId: AirlineId) => void;
  onSelectStandIn3D: (standId: '301' | '302' | '303' | '304') => void;
  onTrackOnMap: (aircraftId: string) => void;
  onClose: () => void;
}

const STATUS_BADGE: Record<LiveFlightStatus, string> = {
  Scheduled: 'bg-slate-500/20 text-slate-300 border-slate-400/35',
  Boarding: 'bg-sky-400/20 text-sky-300 border-sky-400/40',
  Departed: 'bg-amber-400/20 text-amber-300 border-amber-400/40',
  Airborne: 'bg-emerald-400/20 text-emerald-300 border-emerald-400/40',
  Approaching: 'bg-indigo-400/20 text-indigo-300 border-indigo-400/40',
  Landed: 'bg-cyan-400/20 text-cyan-200 border-cyan-400/35',
  Delayed: 'bg-rose-500/20 text-rose-300 border-rose-400/45',
};

const CATEGORY_LABEL: Record<AircraftCategory, string> = {
  passenger: 'Passenger Airliner',
  private: 'Private Jet',
  business: 'Premium Business',
};

export const AirlineFleetModal: React.FC<AirlineFleetModalProps> = ({
  liveTracks,
  unlockedAirlineIds,
  money,
  level,
  initialSelectedAircraftId = null,
  onUnlockAirline,
  onSelectStandIn3D,
  onTrackOnMap,
  onClose,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [airlineFilter, setAirlineFilter] = useState<AirlineId | 'ALL'>('ALL');
  const [categoryFilter, setCategoryFilter] = useState<AircraftCategory | 'ALL'>('ALL');
  const [selectedId, setSelectedId] = useState<string>(
    initialSelectedAircraftId ?? liveTracks[0]?.aircraftId ?? '',
  );

  const stats = useMemo(() => computeAirlineStatistics(liveTracks), [liveTracks]);

  const filteredTracks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return liveTracks.filter((t) => {
      if (airlineFilter !== 'ALL' && t.profile.airlineId !== airlineFilter) return false;
      if (categoryFilter !== 'ALL' && t.profile.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        t.profile.name.toLowerCase().includes(q) ||
        t.profile.registration.toLowerCase().includes(q) ||
        t.profile.airlineName.toLowerCase().includes(q) ||
        t.flightNumber.toLowerCase().includes(q) ||
        t.profile.model.toLowerCase().includes(q) ||
        t.originIata.toLowerCase().includes(q) ||
        t.destinationIata.toLowerCase().includes(q)
      );
    });
  }, [liveTracks, airlineFilter, categoryFilter, searchQuery]);

  const selectedTrack =
    liveTracks.find((t) => t.aircraftId === selectedId) ??
    filteredTracks[0] ??
    liveTracks[0];

  const activeStats =
    airlineFilter === 'ALL'
      ? null
      : stats.find((s) => s.airlineId === airlineFilter) ?? null;

  return (
    <div
      role="dialog"
      aria-label="Airline Companies and 30-Aircraft Fleet Registry"
      data-testid="airline-fleet-modal"
      className="apple-glass-backdrop pointer-events-auto fixed inset-0 z-40 flex items-center justify-center p-2.5 sm:p-4"
    >
      <div className="apple-glass-modal flex h-full max-h-[610px] w-full max-w-[1160px] flex-col overflow-hidden rounded-3xl border border-white/25 text-slate-100">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/15 px-4 py-2.5">
          <div className="flex items-center gap-2">
            <Building2 className="h-4 w-4 text-amber-400" aria-hidden="true" />
            <h2 className="text-sm font-semibold tracking-tight">
              Airlines &amp; Global Fleet
            </h2>
            <span className="rounded bg-emerald-400/20 px-2 py-0.5 font-mono-tabular text-[11px] font-bold text-emerald-300">
              {formatCurrency(money)}
            </span>
            <span className="rounded bg-amber-400/15 px-1.5 py-0.5 font-mono-tabular text-[10px] font-bold text-amber-300">
              Lv.{level}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" aria-hidden="true" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search flight, tail, name..."
                data-testid="airline-search-input"
                className="h-7 w-40 rounded-md border border-white/15 bg-white/8 pr-2 pl-7 text-[11px] text-slate-100 placeholder:text-slate-400 focus:border-sky-400 focus:outline-none sm:w-52"
              />
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close airline fleet registry"
              data-testid="close-airline-fleet"
              className="apple-glass-btn flex h-7 w-7 items-center justify-center rounded-xl border border-white/20 text-slate-200 hover:text-white"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Ordered Airline Progression Strip */}
        <div
          data-testid="airline-progression-strip"
          className="grid grid-cols-2 gap-1.5 border-b border-white/10 bg-white/[0.03] px-3 py-2 sm:grid-cols-3 lg:grid-cols-6"
        >
          {AIRLINE_COMPANIES.map((co) => {
            const unlocked = unlockedAirlineIds.includes(co.id);
            const eligibility = canUnlockAirline(co.id, unlockedAirlineIds, money, level);
            const moneyPct =
              co.unlockPrice === 0
                ? 100
                : Math.min(100, Math.round((money / co.unlockPrice) * 100));
            const lvlMet = level >= co.requiredLevel;
            const active = airlineFilter === co.id;
            return (
              <div
                key={co.id}
                data-testid={`airline-tier-${co.id}`}
                className={`flex flex-col gap-1 rounded-lg border p-2 text-[10px] transition-colors ${
                  active
                    ? 'border-sky-400 bg-sky-500/12'
                    : unlocked
                      ? 'border-emerald-400/35 bg-emerald-500/[0.06]'
                      : 'border-white/12 bg-white/[0.03]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => setAirlineFilter(active ? 'ALL' : co.id)}
                  data-testid={`airline-filter-${co.id}`}
                  className="flex items-center gap-1.5 text-left"
                >
                  <AirlineLogo
                    motif={co.logoMotif}
                    primaryColor={co.primaryColor}
                    secondaryColor={co.secondaryColor}
                    size={18}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[10.5px] font-bold text-white leading-tight">
                      {co.unlockOrder}. {co.name}
                    </div>
                    <div className="text-[9px] text-slate-400 leading-tight">
                      {co.rewardMultiplier.toFixed(2)}× pay · {co.turnaroundTimeSec}s
                    </div>
                  </div>
                </button>

                {unlocked ? (
                  <div className="mt-0.5 flex items-center justify-between text-[9.5px] font-semibold text-emerald-300">
                    <span className="inline-flex items-center gap-0.5">
                      <Check className="h-2.5 w-2.5" aria-hidden="true" />
                      Active
                    </span>
                    <span className="font-mono-tabular text-slate-400">{co.code}</span>
                  </div>
                ) : (
                  <div className="mt-0.5 space-y-1">
                    <div className="flex items-center justify-between font-mono-tabular text-[9px]">
                      <span className={money >= co.unlockPrice ? 'text-emerald-300 font-bold' : 'text-amber-300 font-bold'}>
                        {formatCurrency(co.unlockPrice)}
                      </span>
                      <span className={lvlMet ? 'text-emerald-300' : 'text-slate-400'}>
                        Lv.{co.requiredLevel}
                      </span>
                    </div>
                    <div className="h-1 w-full overflow-hidden rounded-full bg-white/10">
                      <div
                        className={`h-full transition-all ${eligibility.ok ? 'bg-emerald-400' : 'bg-amber-400'}`}
                        style={{ width: `${moneyPct}%` }}
                      />
                    </div>
                    {eligibility.ok ? (
                      <button
                        type="button"
                        data-testid={`unlock-airline-${co.id}`}
                        onClick={() => onUnlockAirline(co.id)}
                        className="w-full rounded bg-amber-400 px-1.5 py-0.5 text-[9.5px] font-bold text-slate-950 hover:bg-amber-300"
                      >
                        Unlock
                      </button>
                    ) : (
                      <div className="flex items-center gap-0.5 truncate text-[9px] text-slate-400">
                        <Lock className="h-2.5 w-2.5 shrink-0" aria-hidden="true" />
                        <span className="truncate">{eligibility.reason}</span>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Filter Bar */}
        <div className="flex flex-wrap items-center justify-between gap-1.5 border-b border-white/10 bg-white/[0.02] px-4 py-1.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setAirlineFilter('ALL')}
              data-testid="airline-filter-ALL"
              className={`rounded px-2 py-0.5 text-[10px] font-semibold transition-colors ${
                airlineFilter === 'ALL'
                  ? 'bg-slate-100 text-slate-950'
                  : 'bg-white/8 text-slate-300 hover:bg-white/16'
              }`}
            >
              All Airlines ({liveTracks.length})
            </button>
            {activeStats && (
              <span className="text-[10.5px] text-slate-300">
                <strong className="text-white">{activeStats.name}</strong> ·{' '}
                {activeStats.airborneCount} Fly · {activeStats.onTimePct}% On-Time
              </span>
            )}
          </div>
          <div className="flex items-center gap-1">
            {(['ALL', 'passenger', 'private', 'business'] as const).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                data-testid={`category-filter-${cat}`}
                className={`rounded px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
                  categoryFilter === cat
                    ? 'bg-amber-400 text-slate-950'
                    : 'bg-white/6 text-slate-300 hover:bg-white/14'
                }`}
              >
                {cat === 'ALL' ? 'All Types' : cat}
              </button>
            ))}
          </div>
        </div>

        {/* Main Split: Fleet Cards Grid + Detailed Aircraft Inspection View */}
        <div className="grid min-h-0 flex-1 grid-cols-1 gap-3 overflow-hidden p-3 lg:grid-cols-[1.3fr_1fr]">
          {/* Fleet Grid */}
          <div className="min-h-0 overflow-y-auto pr-1">
            {filteredTracks.length === 0 ? (
              <div className="flex h-40 flex-col items-center justify-center rounded-lg border border-dashed border-white/15 text-xs text-slate-400">
                No aircraft match "{searchQuery}". Clear filters to see all 30 aircraft.
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {filteredTracks.map((track) => {
                  const isSelected = selectedTrack?.aircraftId === track.aircraftId;
                  return (
                    <button
                      key={track.aircraftId}
                      type="button"
                      onClick={() => setSelectedId(track.aircraftId)}
                      data-testid={`fleet-card-${track.profile.registration}`}
                      className={`flex flex-col gap-1.5 rounded-lg border p-2.5 text-left transition-colors ${
                        isSelected
                          ? 'border-sky-400 bg-sky-500/12'
                          : 'border-white/10 bg-white/[0.03] hover:border-white/25 hover:bg-white/[0.06]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex min-w-0 items-center gap-2">
                          <AirlineLogo
                            motif={track.profile.logoMotif}
                            primaryColor={track.profile.primaryColor}
                            secondaryColor={track.profile.secondaryColor}
                            size={24}
                          />
                          <div className="min-w-0">
                            <div className="truncate text-xs font-bold text-slate-50">
                              {track.profile.name}
                            </div>
                            <div className="font-mono-tabular text-[10px] text-slate-400">
                              {track.flightNumber} · {track.profile.registration} · {track.profile.model}
                            </div>
                          </div>
                        </div>
                        <span
                          className={`shrink-0 rounded border px-1.5 py-0.5 font-mono-tabular text-[9px] font-bold ${STATUS_BADGE[track.status]}`}
                        >
                          {track.status}
                        </span>
                      </div>

                      <div className="flex items-center justify-between text-[10px]">
                        <span className="text-slate-300">
                          {track.originIata} → {track.destinationIata}
                          {track.gateId && (
                            <span className="ml-1.5 font-mono-tabular font-bold text-amber-300">
                              Gate {track.gateId}
                            </span>
                          )}
                        </span>
                        <span className="font-mono-tabular text-sky-200">
                          {track.speedKmh} km/h · {track.altitudeFt.toLocaleString()} ft
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Aircraft Inspection Panel */}
          {selectedTrack && (
            <div
              data-testid="aircraft-inspection-panel"
              className="apple-glass-panel flex min-h-0 flex-col gap-2.5 overflow-y-auto rounded-2xl border border-white/15 p-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <AirlineLogo
                    motif={selectedTrack.profile.logoMotif}
                    primaryColor={selectedTrack.profile.primaryColor}
                    secondaryColor={selectedTrack.profile.secondaryColor}
                    size={36}
                  />
                  <div>
                    <div className="text-sm font-bold text-white">
                      {selectedTrack.profile.name}
                    </div>
                    <div className="text-[11px] text-slate-300">
                      {selectedTrack.profile.airlineName} ·{' '}
                      <span className="font-mono-tabular text-amber-300">
                        {selectedTrack.profile.registration}
                      </span>
                    </div>
                  </div>
                </div>
                <span
                  className={`rounded border px-2 py-0.5 font-mono-tabular text-[10px] font-bold ${STATUS_BADGE[selectedTrack.status]}`}
                >
                  {selectedTrack.status}
                </span>
              </div>

              {/* Custom Side-Profile Livery Preview */}
              <div className="shrink-0 overflow-hidden rounded-xl border border-white/15 bg-white/[0.04] px-2 py-1.5">
                <AircraftProfilePreview
                  primaryColor={selectedTrack.profile.primaryColor}
                  secondaryColor={selectedTrack.profile.secondaryColor}
                  liveryPattern={selectedTrack.profile.liveryPattern}
                  category={selectedTrack.profile.category}
                  registration={selectedTrack.profile.registration}
                  airlineName={selectedTrack.profile.airlineName}
                  className="block h-[96px] w-full"
                />
              </div>

              {/* Live Flight Telemetry & Journey */}
              <div className="grid grid-cols-2 gap-1.5 rounded-md border border-white/10 bg-white/[0.04] p-2 text-[11px]">
                <div>
                  <div className="text-[10px] text-slate-400">Active Flight & Class</div>
                  <div className="font-semibold text-white">
                    {selectedTrack.flightNumber} · {CATEGORY_LABEL[selectedTrack.profile.category]}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-slate-400">Model & Seats</div>
                  <div className="font-mono-tabular text-slate-200">
                    {selectedTrack.profile.modelDisplayName} ({selectedTrack.profile.specs.seats} seats)
                  </div>
                </div>
                <div>
                  <div className="flex items-center gap-1 text-[10px] text-slate-400">
                    <Plane className="h-3 w-3 text-sky-300" aria-hidden="true" />
                    Current Route
                  </div>
                  <div className="font-semibold text-sky-300">
                    {selectedTrack.originIata} → {selectedTrack.destinationIata}
                  </div>
                  <div className="text-[10px] text-slate-400">
                    Next leg: {selectedTrack.destinationIata} → {selectedTrack.nextDestinationIata}
                  </div>
                </div>
                <div>
                  <div className="flex items-center gap-1 text-[10px] text-slate-400">
                    <Gauge className="h-3 w-3 text-emerald-300" aria-hidden="true" />
                    Live Speed / Alt
                  </div>
                  <div className="font-mono-tabular font-bold text-emerald-300">
                    {selectedTrack.speedKmh} km/h · {selectedTrack.altitudeFt.toLocaleString()} ft
                  </div>
                  <div className="font-mono-tabular text-[10px] text-slate-400">
                    Thrust {Math.round(selectedTrack.thrustPct)}% · ETA {selectedTrack.etaLabel}
                  </div>
                </div>
                <div className="col-span-2">
                  <div className="text-[10px] text-slate-400">Current Position</div>
                  <div className="text-slate-100">{selectedTrack.currentLocationLabel}</div>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => onTrackOnMap(selectedTrack.aircraftId)}
                  data-testid="inspect-track-on-map"
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-sky-400 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-sky-300"
                >
                  <Compass className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Track Live on Map</span>
                </button>
                {selectedTrack.gateId && (
                  <button
                    type="button"
                    onClick={() => onSelectStandIn3D(selectedTrack.gateId!)}
                    data-testid="inspect-focus-3d"
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-amber-400 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-amber-300"
                  >
                    <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>View at Gate {selectedTrack.gateId}</span>
                  </button>
                )}
              </div>

              {/* Performance Specs */}
              <div className="grid grid-cols-4 gap-1 text-center text-[10px]">
                <div className="rounded border border-white/10 bg-white/[0.03] p-1">
                  <div className="text-slate-400">Taxi</div>
                  <div className="font-mono-tabular font-bold text-slate-100">
                    {selectedTrack.profile.specs.taxiKmhBase} km/h
                  </div>
                </div>
                <div className="rounded border border-white/10 bg-white/[0.03] p-1">
                  <div className="text-slate-400">Rotate Vr</div>
                  <div className="font-mono-tabular font-bold text-amber-200">
                    {selectedTrack.profile.specs.rotationVrKmhBase} km/h
                  </div>
                </div>
                <div className="rounded border border-white/10 bg-white/[0.03] p-1">
                  <div className="text-slate-400">Vapp</div>
                  <div className="font-mono-tabular font-bold text-sky-200">
                    {selectedTrack.profile.specs.approachVappKmhBase} km/h
                  </div>
                </div>
                <div className="rounded border border-white/10 bg-white/[0.03] p-1">
                  <div className="text-slate-400">Cruise</div>
                  <div className="font-mono-tabular font-bold text-emerald-200">
                    {selectedTrack.profile.specs.cruiseKmh} km/h
                  </div>
                </div>
              </div>

              {/* Individual Flight History */}
              <div className="flex flex-col gap-1">
                <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                  <History className="h-3 w-3" aria-hidden="true" />
                  <span>Flight History ({selectedTrack.history.length} recent)</span>
                </div>
                <div className="divide-y divide-white/8 rounded-md border border-white/10 bg-black/20">
                  {selectedTrack.history.slice(0, 4).map((h) => (
                    <div key={h.id} className="flex items-center justify-between px-2 py-1 text-[10px]">
                      <span className="font-mono-tabular font-bold text-slate-200">{h.flightNumber}</span>
                      <span className="text-slate-300">
                        {h.originIata} → {h.destinationIata}
                      </span>
                      <span className="font-mono-tabular text-slate-400">
                        {h.distanceKm} km · {h.durationMin}m
                      </span>
                      <span className={h.status === 'Delayed' ? 'text-rose-300' : 'text-emerald-300'}>
                        {h.status}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between text-[10px] text-slate-400">
                <span className="inline-flex items-center gap-1">
                  <Sparkles className="h-3 w-3 text-amber-300" aria-hidden="true" />
                  Livery: {selectedTrack.profile.liveryPattern.replace(/_/g, ' ')}
                </span>
                <span className="font-mono-tabular">
                  {selectedTrack.profile.specs.lengthM}m × {selectedTrack.profile.specs.wingspanM}m · {selectedTrack.profile.specs.massTons}t
                </span>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
