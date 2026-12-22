import React, { useMemo, useState } from 'react';
import { PlaneLanding, PlaneTakeoff, Radio, X } from 'lucide-react';
import { ApronSimulationState } from '../sim/apronSimulation';
import { LiveFlightStatus } from '../sim/liveFlightTracker';
import { getAirportById } from '../sim/worldAirports';
import { AirlineLogo } from './AirlineLogo';

interface AirportBoardsModalProps {
  simState: ApronSimulationState;
  onInspectAircraft?: (aircraftId: string) => void;
  onClose: () => void;
}

type BoardTab = 'radar' | 'departures' | 'arrivals';

const STATUS_CLASS: Record<LiveFlightStatus, string> = {
  Scheduled: 'bg-slate-500/20 text-slate-300 border-slate-400/35',
  Boarding: 'bg-sky-400/20 text-sky-300 border-sky-400/35',
  Departed: 'bg-amber-400/20 text-amber-300 border-amber-400/35',
  Airborne: 'bg-emerald-400/20 text-emerald-300 border-emerald-400/35',
  Approaching: 'bg-indigo-400/20 text-indigo-300 border-indigo-400/35',
  Landed: 'bg-cyan-400/20 text-cyan-200 border-cyan-400/35',
  Delayed: 'bg-rose-500/20 text-rose-300 border-rose-400/40',
};

const SHIFT_LABEL: Record<string, string> = {
  morning_peak: 'Morning Peak Shift',
  day_ops: 'Day Operations Shift',
  evening_peak: 'Evening Peak Shift',
  night_skeleton: 'Night Skeleton Crew',
};

export const AirportBoardsModal: React.FC<AirportBoardsModalProps> = ({
  simState,
  onInspectAircraft,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<BoardTab>('radar');
  const airport = getAirportById(simState.currentAirportId);
  const activeWorkers = simState.workers.filter((w) => w.active).length;

  const liveTracks = simState.liveTracks;

  const rows = useMemo(() => {
    if (activeTab === 'departures') {
      return [...liveTracks].sort((a, b) => {
        const aLocal = a.originAirportId === airport.id ? 0 : 1;
        const bLocal = b.originAirportId === airport.id ? 0 : 1;
        if (aLocal !== bLocal) return aLocal - bLocal;
        return a.etdLabel.localeCompare(b.etdLabel);
      });
    }
    if (activeTab === 'arrivals') {
      return [...liveTracks].sort((a, b) => {
        const aLocal = a.destinationAirportId === airport.id ? 0 : 1;
        const bLocal = b.destinationAirportId === airport.id ? 0 : 1;
        if (aLocal !== bLocal) return aLocal - bLocal;
        return a.etaMinutes - b.etaMinutes;
      });
    }
    return [...liveTracks].sort((a, b) => {
      if (a.isOnActiveAirport !== b.isOnActiveAirport) return a.isOnActiveAirport ? -1 : 1;
      return b.altitudeFt - a.altitudeFt;
    });
  }, [activeTab, liveTracks, airport.id]);

  const airborneCount = liveTracks.filter(
    (t) => t.status === 'Airborne' || t.status === 'Departed' || t.status === 'Approaching',
  ).length;

  return (
    <div
      role="dialog"
      aria-label="Live Flight Radar, Departures and Arrivals Boards"
      data-testid="fids-board-modal"
      className="apple-glass-backdrop pointer-events-auto fixed inset-0 z-40 flex items-center justify-center p-2.5 sm:p-4"
    >
      <div className="apple-glass-modal flex h-full max-h-[580px] w-full max-w-[1120px] flex-col overflow-hidden rounded-3xl border border-white/25 text-slate-100">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/15 px-4 py-2.5">
          <div className="flex items-center gap-2">
            <Radio className="h-4 w-4 text-emerald-400" aria-hidden="true" />
            <h2 className="text-sm font-semibold">
              {airport.fictionalName} · Live Flight Hub
            </h2>
            <span className="hidden sm:inline font-mono-tabular text-[11px] text-slate-400">
              RWY {airport.runwayLabel} · {SHIFT_LABEL[simState.currentShift]} ({activeWorkers}/8 Crew)
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setActiveTab('radar')}
              data-testid="board-tab-radar"
              className={`inline-flex items-center gap-1 rounded px-2.5 py-1 text-[11px] font-semibold ${
                activeTab === 'radar'
                  ? 'bg-emerald-400 text-slate-950'
                  : 'bg-white/8 text-slate-300 hover:bg-white/16'
              }`}
            >
              <Radio className="h-3 w-3" aria-hidden="true" />
              <span>Live Radar ({airborneCount}/{liveTracks.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('departures')}
              data-testid="board-tab-departures"
              className={`inline-flex items-center gap-1 rounded px-2.5 py-1 text-[11px] font-semibold ${
                activeTab === 'departures'
                  ? 'bg-amber-400 text-slate-950'
                  : 'bg-white/8 text-slate-300 hover:bg-white/16'
              }`}
            >
              <PlaneTakeoff className="h-3 w-3" aria-hidden="true" />
              <span>Departures</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('arrivals')}
              data-testid="board-tab-arrivals"
              className={`inline-flex items-center gap-1 rounded px-2.5 py-1 text-[11px] font-semibold ${
                activeTab === 'arrivals'
                  ? 'bg-sky-400 text-slate-950'
                  : 'bg-white/8 text-slate-300 hover:bg-white/16'
              }`}
            >
              <PlaneLanding className="h-3 w-3" aria-hidden="true" />
              <span>Arrivals</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close flight schedule"
              data-testid="close-fids-board"
              className="apple-glass-btn ml-1 flex h-7 w-7 items-center justify-center rounded-xl border border-white/20 text-slate-200 hover:text-white"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Live Apron Status Strip */}
        <div className="flex flex-wrap items-center gap-2 border-b border-white/10 bg-white/[0.04] px-4 py-1.5 text-[11px]">
          <span className="font-semibold text-amber-300">Active Apron Stands:</span>
          {simState.stands.map((s) => (
            <span
              key={s.standId}
              className="inline-flex items-center gap-1.5 rounded border border-white/15 bg-white/5 px-2 py-0.5 font-mono-tabular"
            >
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: s.liveryAccent }}
              />
              <span className="font-bold text-slate-100">{s.standId}</span>
              <span className="text-slate-300">{s.flightNumber}</span>
              <span className="text-slate-400">{s.aircraftType}</span>
            </span>
          ))}
          <span className="ml-auto font-mono-tabular text-slate-300">
            Runway Snow: {Math.round(simState.runwaySnowCover * 100)}%
            {simState.runwaySnowCover > 0.78 && ' (CLEAR REQUIRED)'}
          </span>
        </div>

        {/* Synced 30-Aircraft Live Radar / Departure / Arrival Table */}
        <div className="min-h-0 flex-1 overflow-auto p-2.5">
          <table className="w-full border-collapse text-left text-[11px]">
            <thead>
              <tr className="border-b border-white/15 text-[10px] uppercase tracking-wider text-slate-400">
                <th className="px-2 py-1.5">Flight</th>
                <th className="px-2 py-1.5">Airline</th>
                <th className="px-2 py-1.5">Aircraft / Tail</th>
                <th className="px-2 py-1.5">Route (Next)</th>
                <th className="px-2 py-1.5">Location</th>
                <th className="px-2 py-1.5">Speed / Alt</th>
                <th className="px-2 py-1.5">{activeTab === 'departures' ? 'ETD' : 'ETA'}</th>
                <th className="px-2 py-1.5">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/8">
              {rows.map((track) => (
                <tr
                  key={track.aircraftId}
                  onClick={() => onInspectAircraft?.(track.aircraftId)}
                  className={`${onInspectAircraft ? 'cursor-pointer' : ''} hover:bg-white/6`}
                  data-testid={`board-row-${track.profile.registration}`}
                >
                  <td className="px-2 py-1.5 font-mono-tabular font-bold text-slate-50">
                    {track.flightNumber}
                    {track.gateId && (
                      <span className="ml-1.5 rounded bg-amber-400/20 px-1 py-0.5 text-[9px] text-amber-300">
                        G{track.gateId}
                      </span>
                    )}
                  </td>
                  <td className="px-2 py-1.5">
                    <div className="flex items-center gap-1.5">
                      <AirlineLogo
                        motif={track.profile.logoMotif}
                        primaryColor={track.profile.primaryColor}
                        secondaryColor={track.profile.secondaryColor}
                        size={18}
                      />
                      <span className="whitespace-nowrap text-slate-200">{track.profile.name}</span>
                    </div>
                  </td>
                  <td className="px-2 py-1.5">
                    <div className="font-medium text-slate-100">{track.profile.name}</div>
                    <div className="font-mono-tabular text-[10px] text-slate-400">
                      {track.profile.model} · {track.profile.registration}
                    </div>
                  </td>
                  <td className="px-2 py-1.5 font-mono-tabular">
                    <div className="text-sky-200">
                      {track.originIata} → {track.destinationIata}
                    </div>
                    <div className="text-[10px] text-slate-400">
                      Next: {track.nextDestinationIata}
                    </div>
                  </td>
                  <td className="max-w-[190px] truncate px-2 py-1.5 text-slate-300">
                    {track.currentLocationLabel}
                  </td>
                  <td className="px-2 py-1.5 font-mono-tabular">
                    <div className="text-emerald-300">{track.speedKmh} km/h</div>
                    <div className="text-[10px] text-slate-400">
                      {track.altitudeFt.toLocaleString()} ft
                    </div>
                  </td>
                  <td className="px-2 py-1.5 font-mono-tabular text-slate-200">
                    {activeTab === 'departures' ? track.etdLabel : track.etaLabel}
                    {track.delayMinutes > 0 && (
                      <span className="ml-1 text-[10px] text-rose-300">+{track.delayMinutes}m</span>
                    )}
                  </td>
                  <td className="px-2 py-1.5">
                    <span
                      className={`inline-block rounded border px-1.5 py-0.5 font-mono-tabular text-[10px] font-semibold ${STATUS_CLASS[track.status]}`}
                    >
                      {track.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
