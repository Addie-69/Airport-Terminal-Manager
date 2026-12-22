import React from 'react';
import {
  Camera,
  CornerUpLeft,
  CornerUpRight,
  Fuel,
  Lightbulb,
  Link2,
  Power,
  Thermometer,
  Volume2,
  Wrench,
} from 'lucide-react';
import { IndicatorState, ManualGear, TransmissionMode } from '../sim/baggageTugPhysics';

export type VehicleCameraMode = 'chase' | 'cab' | 'reverse';

export interface VehicleTelemetryFull {
  kind: 'baggage_tug' | 'fuel_bowser' | 'catering_truck' | 'pushback_tractor' | 'snow_plow' | 'deice_truck';
  label: string;
  speedKmh: number;
  gear: 'D' | 'N' | 'R';
  braking: boolean;
  steerAngleRad: number;
  engineOn: boolean;
  parkingBrake: boolean;
  transmissionMode: TransmissionMode;
  manualGear: ManualGear;
  supportsManual: boolean;
  fuelPct: number;
  engineTempC: number;
  healthPct: number;
  headlightsOn: boolean;
  indicator: IndicatorState;
  trailersCoupled?: boolean;
  vehicleCamMode: VehicleCameraMode;
  autoDrive?: boolean;
}

export interface VehicleControlActions {
  toggleEngine: () => void;
  toggleParkingBrake: () => void;
  toggleTransmission: () => void;
  shiftGear: (dir: 1 | -1) => void;
  toggleHeadlights: () => void;
  setIndicator: (next: IndicatorState) => void;
  soundHorn: () => void;
  cycleCamera: () => void;
  repairAndRefuel: () => void;
  toggleCoupling: () => void;
  toggleAutoDrive?: () => void;
}

interface VehicleDashboardProps {
  telemetry: VehicleTelemetryFull;
  actions: VehicleControlActions;
  compact?: boolean;
}

export const VehicleDashboard: React.FC<VehicleDashboardProps> = ({
  telemetry,
  actions,
  compact = false,
}) => {
  const steerDeg = Math.round((-telemetry.steerAngleRad * 180) / Math.PI * 3.8);
  const showRearMirror = telemetry.gear === 'R' || telemetry.vehicleCamMode === 'reverse' || telemetry.vehicleCamMode === 'cab';

  return (
    <div
      data-testid="vehicle-dashboard"
      className={`pointer-events-auto flex flex-col items-center gap-1 ${compact ? 'scale-95 origin-bottom' : ''}`}
    >
      {showRearMirror && (
        <div
          data-testid="rear-view-mirror"
          className="apple-glass flex items-center gap-2 rounded-lg border border-sky-300/40 px-2.5 py-0.5 text-[10px] font-medium text-sky-100"
        >
          <Camera className="h-3 w-3" aria-hidden="true" />
          <span>
            {telemetry.vehicleCamMode === 'reverse'
              ? 'REAR PARKING CAM ACTIVE'
              : telemetry.gear === 'R'
                ? 'MIRROR · REVERSING'
                : 'CAB 1P · MIRRORS ACTIVE'}
          </span>
        </div>
      )}

      <div className="apple-glass flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 rounded-2xl border border-amber-300/35 px-3 py-1.5 text-[11px]">
        {/* Animated Steering Wheel SVG */}
        <div className="flex items-center gap-1.5">
          <svg
            width="28"
            height="28"
            viewBox="0 0 32 32"
            aria-hidden="true"
            className="text-slate-200 transition-transform duration-75"
            style={{ transform: `rotate(${steerDeg}deg)` }}
          >
            <circle cx="16" cy="16" r="12" fill="none" stroke="currentColor" strokeWidth="2.8" />
            <circle cx="16" cy="16" r="3" fill="#f59e0b" />
            <path d="M5 15h8M19 15h8M16 19v9" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
          </svg>
          <div className="flex flex-col leading-tight">
            <span className="text-[10px] font-semibold text-amber-300 whitespace-nowrap">
              {telemetry.label}
            </span>
            <span className="font-mono-tabular text-xs font-bold text-white whitespace-nowrap">
              {telemetry.speedKmh} <span className="text-[10px] font-normal text-slate-400">km/h</span>
            </span>
          </div>
        </div>

        <div className="h-5 w-px bg-white/15" aria-hidden="true" />

        {/* Gear & Transmission */}
        <div className="flex items-center gap-1">
          <span
            data-testid="dash-gear"
            className="flex h-6 min-w-6 items-center justify-center rounded bg-amber-400/20 px-1.5 font-mono-tabular text-xs font-bold text-amber-300"
          >
            {telemetry.transmissionMode === 'MANUAL' ? telemetry.manualGear : telemetry.gear}
          </span>
          {telemetry.supportsManual && (
            <>
              <button
                type="button"
                data-testid="dash-trans-toggle"
                onClick={actions.toggleTransmission}
                className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] font-semibold text-slate-200 hover:bg-white/20"
              >
                {telemetry.transmissionMode === 'MANUAL' ? 'MAN' : 'AUTO'}
              </button>
              {telemetry.transmissionMode === 'MANUAL' && (
                <>
                  <button
                    type="button"
                    aria-label="Shift down"
                    onClick={() => actions.shiftGear(-1)}
                    className="rounded bg-white/10 px-1.5 py-0.5 font-bold text-slate-100 hover:bg-white/20"
                  >
                    -
                  </button>
                  <button
                    type="button"
                    aria-label="Shift up"
                    onClick={() => actions.shiftGear(1)}
                    className="rounded bg-white/10 px-1.5 py-0.5 font-bold text-slate-100 hover:bg-white/20"
                  >
                    +
                  </button>
                </>
              )}
            </>
          )}
        </div>

        <div className="hidden sm:block h-5 w-px bg-white/15" aria-hidden="true" />

        {/* Fuel / Temp / Health Gauges */}
        <div className="hidden sm:flex items-center gap-2.5 font-mono-tabular text-[10px]">
          <span
            className={`inline-flex items-center gap-0.5 ${telemetry.fuelPct < 25 ? 'text-rose-300' : 'text-emerald-300'}`}
            title="Fuel Level"
          >
            <Fuel className="h-3 w-3" aria-hidden="true" />
            {Math.round(telemetry.fuelPct)}%
          </span>
          <span
            className={`inline-flex items-center gap-0.5 ${telemetry.engineTempC > 98 ? 'text-amber-300' : 'text-sky-200'}`}
            title="Engine Temperature"
          >
            <Thermometer className="h-3 w-3" aria-hidden="true" />
            {Math.round(telemetry.engineTempC)}°C
          </span>
          <span
            className={`inline-flex items-center gap-0.5 ${telemetry.healthPct < 60 ? 'text-rose-300' : 'text-slate-200'}`}
            title="Vehicle Condition"
          >
            <Wrench className="h-3 w-3" aria-hidden="true" />
            {Math.round(telemetry.healthPct)}%
          </span>
        </div>

        <div className="h-5 w-px bg-white/15" aria-hidden="true" />

        {/* Interactive Vehicle Controls */}
        <div className="flex flex-wrap items-center gap-1">
          <button
            type="button"
            title="Engine Start / Stop (I)"
            data-testid="dash-engine-btn"
            onClick={actions.toggleEngine}
            className={`inline-flex items-center gap-0.5 rounded px-1.5 py-1 text-[10px] font-semibold ${
              telemetry.engineOn ? 'bg-emerald-500/25 text-emerald-200' : 'bg-rose-500/30 text-rose-200'
            }`}
          >
            <Power className="h-3 w-3" aria-hidden="true" />
            <span>{telemetry.engineOn ? 'ON' : 'OFF'}</span>
          </button>

          <button
            type="button"
            title="Parking Brake (P)"
            data-testid="dash-park-btn"
            onClick={actions.toggleParkingBrake}
            className={`rounded px-1.5 py-1 text-[10px] font-bold ${
              telemetry.parkingBrake ? 'bg-rose-500 text-white' : 'bg-white/10 text-slate-300 hover:bg-white/20'
            }`}
          >
            PKB
          </button>

          {actions.toggleAutoDrive && (
            <button
              type="button"
              title="Toggle Vehicle Auto-Drive Pilot"
              data-testid="toggle-auto-drive"
              aria-pressed={Boolean(telemetry.autoDrive)}
              onClick={actions.toggleAutoDrive}
              className={`rounded px-1.5 py-1 text-[10px] font-bold transition-colors ${
                telemetry.autoDrive
                  ? 'bg-emerald-400 text-slate-950'
                  : 'bg-white/10 text-slate-300 hover:bg-white/20'
              }`}
            >
              {telemetry.autoDrive ? 'AUTO ON' : 'AUTO OFF'}
            </button>
          )}

          <button
            type="button"
            title="Headlights (L)"
            data-testid="dash-lights-btn"
            onClick={actions.toggleHeadlights}
            className={`rounded p-1 ${
              telemetry.headlightsOn ? 'bg-amber-400/30 text-amber-200' : 'bg-white/10 text-slate-400'
            }`}
          >
            <Lightbulb className="h-3 w-3" aria-hidden="true" />
          </button>

          <button
            type="button"
            title="Left Indicator"
            data-testid="dash-ind-left"
            onClick={() => actions.setIndicator(telemetry.indicator === 'left' ? 'off' : 'left')}
            className={`rounded p-1 ${
              telemetry.indicator === 'left' || telemetry.indicator === 'hazard'
                ? 'bg-amber-400 text-slate-950'
                : 'bg-white/10 text-slate-300'
            }`}
          >
            <CornerUpLeft className="h-3 w-3" aria-hidden="true" />
          </button>

          <button
            type="button"
            title="Right Indicator"
            data-testid="dash-ind-right"
            onClick={() => actions.setIndicator(telemetry.indicator === 'right' ? 'off' : 'right')}
            className={`rounded p-1 ${
              telemetry.indicator === 'right' || telemetry.indicator === 'hazard'
                ? 'bg-amber-400 text-slate-950'
                : 'bg-white/10 text-slate-300'
            }`}
          >
            <CornerUpRight className="h-3 w-3" aria-hidden="true" />
          </button>

          <button
            type="button"
            title="Hazard Lights"
            data-testid="dash-hazard-btn"
            onClick={() => actions.setIndicator(telemetry.indicator === 'hazard' ? 'off' : 'hazard')}
            className={`rounded px-1.5 py-1 text-[10px] font-bold ${
              telemetry.indicator === 'hazard' ? 'bg-amber-400 text-slate-950' : 'bg-white/10 text-slate-300'
            }`}
          >
            !
          </button>

          <button
            type="button"
            title="Horn (K)"
            data-testid="dash-horn-btn"
            onClick={actions.soundHorn}
            className="rounded bg-white/10 p-1 text-slate-200 hover:bg-white/20 active:bg-amber-400 active:text-slate-950"
          >
            <Volume2 className="h-3 w-3" aria-hidden="true" />
          </button>

          <button
            type="button"
            title="Switch Camera (F): Chase / Cab 1P / Rear Cam"
            data-testid="dash-cam-btn"
            onClick={actions.cycleCamera}
            className="inline-flex items-center gap-0.5 rounded bg-sky-400/20 px-1.5 py-1 text-[10px] font-semibold text-sky-200 hover:bg-sky-400/30"
          >
            <Camera className="h-3 w-3" aria-hidden="true" />
            <span>{telemetry.vehicleCamMode === 'cab' ? 'CAB' : telemetry.vehicleCamMode === 'reverse' ? 'REV' : '3P'}</span>
          </button>

          {telemetry.kind === 'baggage_tug' && (
            <button
              type="button"
              title="Couple / Uncouple Baggage Trailers (U)"
              data-testid="dash-couple-btn"
              onClick={actions.toggleCoupling}
              className={`inline-flex items-center gap-0.5 rounded px-1.5 py-1 text-[10px] font-semibold ${
                telemetry.trailersCoupled
                  ? 'bg-emerald-500/25 text-emerald-200'
                  : 'bg-amber-500/30 text-amber-200'
              }`}
            >
              <Link2 className="h-3 w-3" aria-hidden="true" />
              <span>{telemetry.trailersCoupled ? 'HITCH' : 'FREE'}</span>
            </button>
          )}

          {(telemetry.healthPct < 99 || telemetry.fuelPct < 99) && (
            <button
              type="button"
              title="Repair & Refuel Vehicle"
              data-testid="dash-repair-btn"
              onClick={actions.repairAndRefuel}
              className="inline-flex items-center gap-0.5 rounded bg-emerald-400 px-1.5 py-1 text-[10px] font-bold text-slate-950 hover:bg-emerald-300"
            >
              <Wrench className="h-3 w-3" aria-hidden="true" />
              <span>FIX</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
