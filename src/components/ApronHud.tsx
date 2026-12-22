import React, { useEffect, useState } from 'react';
import {
  Building2,
  Camera,
  Check,
  ChevronDown,
  ChevronUp,
  CloudRain,
  FastForward,
  Footprints,
  Gamepad2,
  Globe,
  HelpCircle,
  Lock,
  Maximize2,
  Pause,
  PlaneLanding,
  Play,
  PlaneTakeoff,
  RotateCw,
  SlidersHorizontal,
  Sun,
  Trophy,
  Truck,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  ApronSimulationState,
  CAMERA_PRESETS,
  CameraPresetId,
  formatPhaseLabel,
  TimeOfDayId,
  WeatherId,
} from '../sim/apronSimulation';
import { CameraMode, WorldInteractionTarget } from '../sim/firstPerson';
import {
  CareerState,
  formatCurrency,
  getActiveMissionChecklist,
  getContextualGameplayHint,
  getRankForXp,
  MissionStepKey,
} from '../sim/groundOpsMissions';
import { getGuidedMissionObjective } from '../sim/missionGuide';
import { HudLayoutConfig } from '../sim/hudLayout';
import { PlayerProfile } from '../sim/saveSystem';
import { getAirportById, SeasonId } from '../sim/worldAirports';
import { ActiveMissionCard } from './ActiveMissionCard';
import { ExtendedServiceKey, TugTelemetry } from './ApronViewport';
import { MobileTouchControls, VirtualControlState } from './MobileTouchControls';
import { PlayerAvatar } from './PlayerProfileModals';
import { VehicleControlActions, VehicleDashboard, VehicleTelemetryFull } from './VehicleDashboard';

interface ApronHudProps {
  simState: ApronSimulationState;
  career: CareerState;
  cameraMode: CameraMode;
  activeTarget: WorldInteractionTarget | null;
  tugTelemetry: TugTelemetry;
  vehicleTelemetry?: VehicleTelemetryFull | null;
  vehicleActions?: VehicleControlActions;
  interactionFeedback: string | null;
  muted: boolean;
  touchControlsEnabled: boolean;
  hudLayout?: HudLayoutConfig;
  reputation?: number;
  unlockedPlaneCount?: number;
  profile?: PlayerProfile;
  onOpenProfile?: () => void;
  onToggleTouchControls: () => void;
  onToggleMute: () => void;
  onVirtualInput: (next: VirtualControlState) => void;
  onSelectCamera: (preset: CameraPresetId) => void;
  onSetCameraMode: (mode: CameraMode) => void;
  onInteract: () => void;
  onMissionStepAction: (step: MissionStepKey) => void;
  onSelectTimeOfDay: (mode: TimeOfDayId) => void;
  onToggleDayCycleAuto: () => void;
  onSelectWeather: (weather: WeatherId) => void;
  onTogglePause: () => void;
  onOpenPause: () => void;
  onToggleSpeed: () => void;
  onSelectStand: (standId: '301' | '302' | '303' | '304') => void;
  onTriggerPushback: (standId: '301' | '302' | '303' | '304') => void;
  onOpenWorldMap: () => void;
  onOpenFlightBoard: () => void;
  onOpenAirlineFleet?: () => void;
  onOpenFleetCrew?: () => void;
  onOpenChallenges?: () => void;
  onOpenTutorial?: () => void;
  onSelectSeason: (season: SeasonId) => void;
  onExtendedServiceAction: (step: ExtendedServiceKey) => void;
}

const TIME_MODES: Array<{ id: TimeOfDayId; label: string }> = [
  { id: 'morning', label: 'Morning' },
  { id: 'dusk', label: 'Dusk' },
  { id: 'overcast', label: 'Overcast' },
  { id: 'night', label: 'Night' },
];

const WEATHER_MODES: Array<{ id: WeatherId; label: string }> = [
  { id: 'clear', label: 'Clear' },
  { id: 'rain', label: 'Rain' },
  { id: 'fog', label: 'Fog' },
  { id: 'light_snow', label: 'L.Snow' },
  { id: 'heavy_snow', label: 'H.Snow' },
  { id: 'snowstorm', label: 'Storm' },
  { id: 'freezing_fog', label: 'IceFog' },
  { id: 'frosty_morning', label: 'Frost' },
  { id: 'clear_winter_night', label: 'W.Night' },
];

function formatClockHour(hour: number): string {
  const h = Math.floor(((hour % 24) + 24) % 24);
  const m = Math.floor((hour - Math.floor(hour)) * 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export const ApronHud: React.FC<ApronHudProps> = ({
  simState,
  career,
  cameraMode,
  activeTarget,
  tugTelemetry,
  vehicleTelemetry,
  vehicleActions,
  interactionFeedback,
  muted,
  touchControlsEnabled,
  hudLayout,
  reputation = 0,
  unlockedPlaneCount = 4,
  profile,
  onOpenProfile,
  onToggleTouchControls,
  onToggleMute,
  onVirtualInput,
  onSelectCamera,
  onSetCameraMode,
  onInteract,
  onMissionStepAction,
  onSelectTimeOfDay,
  onToggleDayCycleAuto,
  onSelectWeather,
  onTogglePause,
  onOpenPause,
  onToggleSpeed,
  onSelectStand,
  onTriggerPushback,
  onOpenWorldMap,
  onOpenFlightBoard,
  onOpenAirlineFleet,
  onOpenFleetCrew,
  onOpenChallenges,
  onOpenTutorial,
  onSelectSeason,
  onExtendedServiceAction,
}) => {
  const [collapsed, setCollapsed] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.innerHeight <= 560 || window.matchMedia?.('(pointer: coarse)').matches;
  });
  const [isPortrait, setIsPortrait] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.innerHeight > window.innerWidth + 40;
  });
  const [portraitDismissed, setPortraitDismissed] = useState(false);

  useEffect(() => {
    const checkOrientation = () => {
      const portrait = window.innerHeight > window.innerWidth + 40;
      setIsPortrait(portrait);
      if (!portrait) setPortraitDismissed(false);
      if (window.innerHeight <= 560 && !portrait) {
        setCollapsed(true);
      }
    };
    window.addEventListener('resize', checkOrientation);
    return () => window.removeEventListener('resize', checkOrientation);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'h' || e.key === 'H') {
        setCollapsed((prev) => !prev);
      } else if (e.key === 'm' || e.key === 'M') {
        onToggleMute();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onToggleMute]);

  const selectedStand =
    simState.stands.find((s) => s.standId === simState.selectedStandId) ??
    simState.stands[0];
  const missionStand = selectedStand;
  const missionChecklist = getActiveMissionChecklist(missionStand, career);
  const rankInfo = getRankForXp(career.xp);
  const contextualHint = getContextualGameplayHint({
    stand: missionStand,
    deiceRequired: simState.deiceRequired,
    targetLabel: activeTarget?.title ?? null,
    cameraMode,
  });

  const canPushback =
    selectedStand.phase === 'DOCKED_SERVICING' ||
    selectedStand.phase === 'BOARDING';

  const isFirstPerson = cameraMode === 'firstPerson';
  // Pure Airport Manager mode: players manage and dispatch AI crew without entering/driving vehicles
  const isDrivingVehicle = false;

  const currentAirport = getAirportById(simState.currentAirportId);

  const tryEnterLandscapeFullscreen = async () => {
    try {
      if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
        await document.documentElement.requestFullscreen().catch(() => {});
      }
      const orientation = screen.orientation as ScreenOrientation & {
        lock?: (mode: string) => Promise<void>;
      };
      await orientation?.lock?.('landscape')?.catch(() => {});
    } catch {
      // Orientation lock or fullscreen may not be supported on desktop/iOS browsers
    }
  };

  const showTouchOverlay =
    touchControlsEnabled && (isFirstPerson || isDrivingVehicle);

  return (
    <div
      className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between pl-[max(0.625rem,env(safe-area-inset-left))] pr-[max(0.625rem,env(safe-area-inset-right))] pt-[max(0.625rem,env(safe-area-inset-top))] pb-[max(0.625rem,env(safe-area-inset-bottom))] sm:p-4"
      data-hud-collapsed={collapsed ? 'true' : 'false'}
      data-orientation={isPortrait ? 'portrait' : 'landscape'}
    >
      {/* Portrait Orientation Prompt (Game runs on Landscape) */}
      {isPortrait && !portraitDismissed && (
        <div
          role="dialog"
          aria-label="Landscape orientation recommended"
          data-testid="landscape-prompt"
          className="apple-glass-backdrop pointer-events-auto fixed inset-0 z-50 flex flex-col items-center justify-center p-6 text-center"
        >
          <RotateCw className="h-10 w-10 text-amber-400" aria-hidden="true" />
          <h2 className="mt-4 text-lg font-semibold text-slate-50">
            Rotate Device to Landscape
          </h2>
          <p className="mt-1.5 max-w-xs text-xs text-slate-300">
            Airport Ground Ops runs in widescreen landscape for airport management, winter snow clearing, and aircraft turnarounds.
          </p>
          <button
            type="button"
            onClick={() => {
              void tryEnterLandscapeFullscreen();
              setPortraitDismissed(true);
            }}
            data-testid="dismiss-landscape-prompt"
            className="mt-5 rounded-lg border border-white/20 px-4 py-2 text-xs font-medium text-slate-200 hover:text-white"
            style={{ backgroundColor: 'rgba(255, 255, 255, 0.08)' }}
          >
            Continue Anyway
          </button>
        </div>
      )}

      {/* First-Person Subtle Minimal Reticle */}
      {isFirstPerson && (
        <div
          className="pointer-events-none fixed inset-0 flex items-center justify-center"
          aria-hidden="true"
        >
          <div
            className={`flex h-2.5 w-2.5 items-center justify-center rounded-full border transition-transform ${
              activeTarget ? 'scale-125 border-amber-400/90' : 'border-white/35'
            }`}
          >
            <div
              className={`h-0.5 w-0.5 rounded-full ${
                activeTarget ? 'bg-amber-400' : 'bg-white/60'
              }`}
            />
          </div>
        </div>
      )}

      {/* Non-blocking Bottom-Center Action Pill (never blocks center screen!) */}
      {isFirstPerson && activeTarget && (
        <div
          className={`pointer-events-none fixed inset-x-0 z-20 flex justify-center px-3 ${
            collapsed ? 'bottom-12' : 'bottom-32 sm:bottom-36'
          }`}
          aria-live="polite"
        >
          <button
            type="button"
            onClick={onInteract}
            data-testid="fp-interact-prompt"
            className="apple-glass pointer-events-auto inline-flex items-center gap-2 rounded-full border border-amber-300/55 px-4 py-1.5 text-xs font-semibold text-amber-200 transition-colors hover:border-amber-200"
          >
            <span className="rounded bg-amber-400 px-1.5 py-0.5 font-mono-tabular text-[10px] font-extrabold text-slate-950">
              ACT
            </span>
            <span className="text-slate-100 whitespace-nowrap">{activeTarget.title}</span>
            <span className="text-amber-300 whitespace-nowrap">· {activeTarget.actionLabel}</span>
          </button>
        </div>
      )}

      {/* Customizable Free Fire / PUBG-style Mobile Touch Controls */}
      {showTouchOverlay && (
        <MobileTouchControls
          cameraMode={cameraMode}
          canInteract={Boolean(activeTarget)}
          interactLabel={activeTarget?.actionLabel ?? 'Action'}
          hudLayout={hudLayout}
          parkingBrakeActive={vehicleTelemetry?.parkingBrake}
          onToggleParkingBrake={vehicleActions?.toggleParkingBrake}
          onVirtualInput={onVirtualInput}
          onInteract={onInteract}
        />
      )}

      {/* Top Row: Minimal Transparent Career / Mission Bar + Compact Stand & Utility Controls */}
      <header className="relative flex items-start justify-between gap-1.5 lg:gap-2.5">
        <div className="flex min-w-0 flex-col gap-1.5">
          {/* Brand + Clickable Profile Avatar + Career Money & Rank Strip */}
          <div
            className="apple-glass pointer-events-auto flex items-center gap-x-1 lg:gap-x-1.5 rounded-lg border border-white/25 px-1.5 lg:px-2 py-1 drop-shadow-[0_1px_2px_rgba(0,0,0,0.45)]"
            data-testid="career-hud-strip"
          >
            {profile && onOpenProfile && (
              <button
                type="button"
                onClick={onOpenProfile}
                data-testid="open-profile-avatar"
                aria-label={`Open ${profile.name} profile`}
                title={`${profile.name} · View Profile`}
                className="mr-0.5 flex shrink-0 items-center rounded-full ring-offset-0 transition-transform hover:scale-105 focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-400"
              >
                <PlayerAvatar profile={profile} size={26} />
              </button>
            )}
            <h1
              className="text-[11px] lg:text-sm font-semibold tracking-tight text-slate-50 whitespace-nowrap"
              data-testid="active-airport-title"
            >
              {currentAirport.city} ({currentAirport.iata})
            </h1>
            <span className="text-white/25" aria-hidden="true">·</span>
            <span
              className="font-mono-tabular text-[11px] lg:text-xs font-bold text-emerald-300 whitespace-nowrap"
              data-testid="career-money"
            >
              {formatCurrency(career.money)}
            </span>
            <span className="text-white/25" aria-hidden="true">·</span>
            <span
              className="font-mono-tabular text-[10px] lg:text-[11px] font-medium text-amber-300 whitespace-nowrap"
              data-testid="career-rank"
            >
              Lv.{rankInfo.level}<span className="hidden lg:inline"> · {career.xp} XP</span>
            </span>
            <span className="hidden lg:inline text-white/25" aria-hidden="true">·</span>
            <span
              className="hidden lg:inline font-mono-tabular text-[11px] font-medium text-amber-200 whitespace-nowrap"
              data-testid="career-reputation"
            >
              Rep {reputation}
            </span>
            <span className="hidden xl:inline text-white/25" aria-hidden="true">·</span>
            <span className="hidden xl:inline font-mono-tabular text-[11px] text-sky-200 whitespace-nowrap">
              {simState.temperatureC}°C · {simState.season.toUpperCase()}
              {simState.snowAccumulation > 0.05 && ` · Snow ${Math.round(simState.snowAccumulation * 100)}%`}
            </span>
            <span className="hidden 2xl:inline text-white/25" aria-hidden="true">·</span>
            <span className="hidden 2xl:inline font-mono-tabular text-[11px] text-slate-300 whitespace-nowrap">
              {formatClockHour(simState.dayHour)}
            </span>
          </div>

          {/* Clear Beginner-Friendly Step-by-Step Mission Guide Card */}
          <ActiveMissionCard
            objective={getGuidedMissionObjective(
              missionStand,
              missionChecklist,
              simState.deiceRequired,
            )}
            stand={missionStand}
            deiceRequired={simState.deiceRequired}
            runwaySnowCover={simState.runwaySnowCover}
            onDispatchPlow={() => onSetCameraMode('drivePlow')}
            onPrimaryAction={() => {
              const obj = getGuidedMissionObjective(
                missionStand,
                missionChecklist,
                simState.deiceRequired,
              );
              if (obj.key === 'deice') {
                onExtendedServiceAction('deice');
              } else if (obj.key !== 'complete') {
                onMissionStepAction(obj.key);
              }
            }}
            onSelectStep={onMissionStepAction}
            onExtendedService={onExtendedServiceAction}
          />
        </div>

        {/* Non-intrusive Top-Right Toast (never blocks center screen!) */}
        {interactionFeedback && (
          <div
            role="status"
            data-testid="fp-feedback-toast"
            className={`pointer-events-none fixed top-16 right-3 z-30 max-w-[380px] rounded-xl border px-3 py-1.5 text-[11px] font-semibold shadow-lg ${
              /ATC|Warning|Hold/i.test(interactionFeedback)
                ? 'border-rose-400/70 text-rose-100 backdrop-blur-xl'
                : 'apple-glass border-amber-300/45 text-amber-100'
            }`}
            style={
              /ATC|Warning|Hold/i.test(interactionFeedback)
                ? { backgroundColor: 'rgba(72, 16, 28, 0.72)' }
                : undefined
            }
          >
            {interactionFeedback}
          </div>
        )}

        {/* Top-Right Compact Stand Info & Live Progress Strip + Utility Icons */}
        <div className="flex shrink-0 items-start gap-1 lg:gap-2">
          <section
            aria-label="Selected Stand Briefing"
            data-testid="selected-stand-briefing"
            className="apple-glass pointer-events-auto hidden lg:flex flex-col gap-0.5 rounded-xl border border-white/25 px-3 py-1 text-[11px]"
          >
              <div className="flex items-center gap-2.5">
                <span className="font-semibold text-slate-100 whitespace-nowrap">
                  Stand {selectedStand.standId} · {selectedStand.aircraftType} ({selectedStand.registration})
                </span>
                <span className="text-white/20" aria-hidden="true">|</span>
                <span className="font-mono-tabular font-semibold text-amber-300 whitespace-nowrap">
                  {formatPhaseLabel(selectedStand.phase)}
                </span>
              </div>
              <div className="flex items-center gap-1.5 font-mono-tabular text-[10px]">
                <span className={selectedStand.serviceOps.gpuConnected ? 'text-emerald-300 font-bold' : 'text-slate-400'}>
                  GPU {selectedStand.serviceOps.gpuConnected ? '✓' : '○'}
                </span>
                <span className="text-white/15">·</span>
                <span className={selectedStand.serviceOps.baggageProgress >= 1 ? 'text-emerald-300 font-bold' : 'text-slate-300'}>
                  BAG {Math.round(selectedStand.serviceOps.baggageProgress * 100)}%
                </span>
                <span className="text-white/15">·</span>
                <span className={selectedStand.serviceOps.fuelProgress >= 1 ? 'text-emerald-300 font-bold' : 'text-sky-200'}>
                  FUEL {Math.round(selectedStand.serviceOps.fuelProgress * 100)}%
                </span>
                <span className="text-white/15">·</span>
                <span className={selectedStand.serviceOps.cateringProgress >= 1 ? 'text-emerald-300 font-bold' : 'text-slate-300'}>
                  CAT {Math.round(selectedStand.serviceOps.cateringProgress * 100)}%
                </span>
                {simState.deiceRequired && (
                  <>
                    <span className="text-white/15">·</span>
                    <span className={selectedStand.serviceOps.deiceProgress >= 1 ? 'text-emerald-300 font-bold' : 'text-sky-300'}>
                      ICE {Math.round(selectedStand.serviceOps.deiceProgress * 100)}%
                    </span>
                  </>
                )}
              </div>
          </section>

          <button
            type="button"
            onClick={onOpenWorldMap}
            aria-label="Open global airport map"
            data-testid="open-world-map"
            className="apple-glass-btn pointer-events-auto inline-flex h-8 lg:h-9 shrink-0 items-center gap-1 rounded-lg border border-sky-300/45 px-2 lg:px-2.5 text-[11px] lg:text-xs font-semibold text-sky-100 transition-colors hover:border-sky-200/80 hover:text-white"
          >
            <Globe className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline">Map</span>
          </button>

          <button
            type="button"
            onClick={onOpenFlightBoard}
            aria-label="Open flight schedule board"
            data-testid="open-fids-board"
            className="apple-glass-btn pointer-events-auto inline-flex h-8 lg:h-9 shrink-0 items-center gap-1 rounded-lg border border-amber-300/45 px-2 lg:px-2.5 text-[11px] lg:text-xs font-semibold text-amber-100 transition-colors hover:border-amber-200/80 hover:text-white"
          >
            <PlaneLanding className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline">Flights</span>
          </button>

          {onOpenAirlineFleet && (
            <button
              type="button"
              onClick={onOpenAirlineFleet}
              aria-label="Open airline companies and 30-aircraft fleet registry"
              data-testid="open-airline-fleet"
              className="apple-glass-btn pointer-events-auto inline-flex h-8 lg:h-9 shrink-0 items-center gap-1 rounded-lg border border-emerald-300/45 px-2 lg:px-2.5 text-[11px] lg:text-xs font-semibold text-emerald-100 transition-colors hover:border-emerald-200/80 hover:text-white"
            >
              <Building2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">Airlines</span>
            </button>
          )}

          {onOpenFleetCrew && (
            <button
              type="button"
              onClick={onOpenFleetCrew}
              aria-label="Open fleet, planes and crew manager"
              data-testid="open-fleet-crew"
              className="apple-glass-btn pointer-events-auto inline-flex h-8 lg:h-9 shrink-0 items-center gap-1 rounded-lg border border-orange-300/45 px-2 lg:px-2.5 text-[11px] lg:text-xs font-semibold text-orange-100 transition-colors hover:border-orange-200/80 hover:text-white"
            >
              <Truck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">Fleet</span>
            </button>
          )}

          {onOpenChallenges && (
            <button
              type="button"
              onClick={onOpenChallenges}
              aria-label="Open mission ratings and challenges"
              data-testid="open-challenges-modal"
              className="apple-glass-btn pointer-events-auto inline-flex h-8 lg:h-9 shrink-0 items-center gap-1 rounded-lg border border-emerald-300/45 px-2 lg:px-2.5 text-[11px] lg:text-xs font-semibold text-emerald-100 transition-colors hover:border-emerald-200/80 hover:text-white"
            >
              <Trophy className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">Ratings</span>
            </button>
          )}

          {onOpenTutorial && (
            <button
              type="button"
              onClick={onOpenTutorial}
              aria-label="Open starter tutorial guide"
              data-testid="open-tutorial-btn"
              className="apple-glass-btn pointer-events-auto flex h-8 w-8 lg:h-9 lg:w-9 shrink-0 items-center justify-center rounded-lg border border-amber-300/45 text-amber-100 transition-colors hover:border-amber-200/80 hover:text-white"
            >
              <HelpCircle className="h-3.5 w-3.5 lg:h-4 lg:w-4" aria-hidden="true" />
            </button>
          )}

          <button
            type="button"
            onClick={() => void tryEnterLandscapeFullscreen()}
            aria-label="Enter fullscreen landscape mode"
            data-testid="toggle-fullscreen"
            className="apple-glass-btn pointer-events-auto flex h-8 w-8 lg:h-9 lg:w-9 shrink-0 items-center justify-center rounded-lg border border-white/25 text-slate-100 transition-colors hover:text-white"
          >
            <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={onToggleTouchControls}
            aria-pressed={touchControlsEnabled}
            aria-label="Toggle touch controls"
            data-testid="toggle-touch-controls"
            className={`apple-glass-btn pointer-events-auto flex h-8 w-8 lg:h-9 lg:w-9 shrink-0 items-center justify-center rounded-lg border text-xs transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-400 ${
              touchControlsEnabled
                ? 'border-amber-300/70 text-amber-200'
                : 'border-white/25 text-slate-100 hover:text-white'
            }`}
          >
            <Gamepad2 className="h-3.5 w-3.5 lg:h-4 lg:w-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={onOpenPause}
            aria-label="Open pause menu and audio settings"
            data-testid="open-pause-menu"
            className="apple-glass-btn pointer-events-auto flex h-8 w-8 lg:h-9 lg:w-9 shrink-0 items-center justify-center rounded-lg border border-white/25 text-slate-100 transition-colors hover:border-amber-300/60 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-400"
          >
            <SlidersHorizontal className="h-3.5 w-3.5 lg:h-4 lg:w-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={onToggleMute}
            aria-pressed={muted}
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
            data-testid="toggle-audio-mute"
            className="apple-glass-btn pointer-events-auto flex h-8 w-8 lg:h-9 lg:w-9 shrink-0 items-center justify-center rounded-lg border border-white/25 text-slate-100 transition-colors hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-400"
          >
            {muted ? (
              <VolumeX className="h-3.5 w-3.5 lg:h-4 lg:w-4 text-slate-400" aria-hidden="true" />
            ) : (
              <Volume2 className="h-3.5 w-3.5 lg:h-4 lg:w-4 text-emerald-300" aria-hidden="true" />
            )}
          </button>
        </div>
      </header>

      {/* Bottom Telemetry + Minimalist Collapsible Dock */}
      <div className="flex flex-col items-center">
        {isDrivingVehicle && vehicleTelemetry && vehicleActions ? (
          <div className="mb-1.5">
            <VehicleDashboard
              telemetry={vehicleTelemetry}
              actions={vehicleActions}
              compact={touchControlsEnabled}
            />
          </div>
        ) : (
          isDrivingVehicle && (
            <div
              data-testid="tug-telemetry-bar"
              className="apple-glass pointer-events-auto mb-1.5 flex items-center gap-3 rounded-xl border border-amber-300/40 px-3.5 py-1 text-xs"
            >
              <span className="text-[11px] font-semibold text-amber-300 whitespace-nowrap">
                {cameraMode === 'driveFuel'
                  ? 'Jet A-1 Bowser'
                  : cameraMode === 'driveCatering'
                    ? 'Catering CL-04'
                    : cameraMode === 'drivePushback'
                      ? 'Pushback Tug'
                      : cameraMode === 'drivePlow'
                        ? 'Snow Plow SP-01'
                        : cameraMode === 'driveDeice'
                          ? 'De-Ice Truck DI-02'
                          : 'Baggage Tug'}
              </span>
              <div className="h-3.5 w-px bg-white/15" aria-hidden="true" />
              <div className="flex items-center gap-1.5">
                <span className="text-slate-400">Gear</span>
                <span className="font-mono-tabular font-bold text-amber-300">
                  {tugTelemetry.gear}
                </span>
              </div>
              <div className="h-3.5 w-px bg-white/15" aria-hidden="true" />
              <div className="flex items-center gap-1">
                <span className="font-mono-tabular text-sm font-bold text-slate-50">
                  {tugTelemetry.speedKmh}
                </span>
                <span className="text-slate-400">km/h</span>
              </div>
            </div>
          )
        )}

        {activeTarget && !isFirstPerson && (
          <p
            data-testid="contextual-hint"
            aria-live="polite"
            className="apple-glass pointer-events-none mb-1.5 max-w-[92vw] truncate rounded-xl border border-amber-300/30 px-3 py-1 text-[11px] font-medium text-amber-100"
          >
            {contextualHint}
          </p>
        )}

        <button
          type="button"
          onClick={() => setCollapsed((prev) => !prev)}
          aria-expanded={!collapsed}
          data-testid="toggle-controls-dock"
          className="apple-glass-btn pointer-events-auto mb-1 inline-flex items-center gap-1.5 rounded-t-xl border border-b-0 border-white/25 px-3.5 py-1 text-[11px] font-medium text-slate-100 transition-colors hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-400"
        >
          {collapsed ? (
            <>
              <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Controls</span>
            </>
          ) : (
            <>
              <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Hide</span>
            </>
          )}
        </button>

        {!collapsed && (
          <nav
            aria-label="Apron simulation controls"
            className="apple-glass pointer-events-auto w-full max-w-[1380px] max-h-[45vh] overflow-y-auto rounded-xl border border-white/25 px-2.5 py-2"
          >
            <div className="flex flex-col gap-1.5">
              {/* Row 1: Walk & Drive Vehicles + Camera Views + Gates */}
              <div className="flex flex-wrap items-center justify-between gap-1">
                <div className="flex flex-wrap items-center gap-1">
                  <button
                    type="button"
                    onClick={() => onSetCameraMode(isFirstPerson ? 'orbit' : 'firstPerson')}
                    aria-pressed={isFirstPerson}
                    data-testid="walk-apron-toggle"
                    className={`inline-flex items-center gap-1 rounded-md px-1.5 py-1 text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors ${
                      isFirstPerson
                        ? 'bg-emerald-400 text-slate-950'
                        : 'bg-white/10 text-slate-100 hover:bg-white/20'
                    }`}
                  >
                    <Footprints className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{isFirstPerson ? 'Orbit' : 'Walk'}</span>
                  </button>

                  <span className="ml-0.5 hidden md:inline-flex items-center gap-1 text-[11px] font-medium text-slate-400 whitespace-nowrap shrink-0">
                    <Camera className="h-3 w-3" aria-hidden="true" />
                  </span>
                  {(Object.keys(CAMERA_PRESETS) as CameraPresetId[])
                    .filter(
                      (presetId) =>
                        presetId !== 'stand301' &&
                        presetId !== 'stand302' &&
                        presetId !== 'stand303' &&
                        presetId !== 'stand304',
                    )
                    .map((presetId) => {
                      const active =
                        cameraMode === 'orbit' && simState.activeCamera === presetId;
                      return (
                        <button
                          key={presetId}
                          type="button"
                          onClick={() => onSelectCamera(presetId)}
                          className={`rounded-md px-1.5 py-1 text-[11px] font-medium whitespace-nowrap shrink-0 transition-colors ${
                            active
                              ? 'bg-amber-400 text-slate-950'
                              : 'bg-white/6 text-slate-200 hover:bg-white/15'
                          }`}
                        >
                          {CAMERA_PRESETS[presetId].label}
                        </button>
                      );
                    })}
                </div>

                {/* Stand Camera & Mission Selectors (numbers only: 301, 302, 303, 304) */}
                <div className="flex items-center gap-1" role="group" aria-label="Select stand">
                  {simState.stands.map((st, idx) => {
                    const active = simState.selectedStandId === st.standId;
                    const unlocked = idx < Math.max(1, unlockedPlaneCount);
                    return (
                      <button
                        key={st.standId}
                        type="button"
                        data-testid={`stand-btn-${st.standId}`}
                        data-locked={unlocked ? 'false' : 'true'}
                        aria-label={unlocked ? `Select stand ${st.standId}` : `Stand ${st.standId} locked`}
                        onClick={() => onSelectStand(st.standId)}
                        className={`font-mono-tabular inline-flex items-center gap-0.5 rounded-md px-2 py-1 text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors ${
                          !unlocked
                            ? 'bg-slate-900/60 text-slate-500 ring-1 ring-white/10 hover:bg-slate-800/70'
                            : active
                              ? 'bg-amber-400 text-slate-950'
                              : 'bg-white/10 text-slate-200 hover:bg-white/20'
                        }`}
                      >
                        {!unlocked && <Lock className="h-2.5 w-2.5 shrink-0" aria-hidden="true" />}
                        <span>{st.standId}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="h-px w-full bg-white/10" aria-hidden="true" />

              {/* Row 2: Day/Night Lighting, Weather, Speed & Pushback */}
              <div className="flex flex-wrap items-center justify-between gap-1.5">
                <div className="flex flex-wrap items-center gap-1">
                  <Sun className="h-3.5 w-3.5 text-slate-400 mr-0.5" aria-hidden="true" />
                  {TIME_MODES.map((mode) => {
                    const active = !simState.dayCycleAuto && simState.timeOfDay === mode.id;
                    return (
                      <button
                        key={mode.id}
                        type="button"
                        onClick={() => onSelectTimeOfDay(mode.id)}
                        className={`rounded-md px-2 py-1 text-[11px] font-medium whitespace-nowrap shrink-0 transition-colors ${
                          active
                            ? 'bg-slate-100 text-slate-950'
                            : 'bg-white/6 text-slate-200 hover:bg-white/15'
                        }`}
                      >
                        {mode.label}
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    onClick={onToggleDayCycleAuto}
                    aria-pressed={simState.dayCycleAuto}
                    data-testid="toggle-auto-daycycle"
                    className={`rounded-md px-2 py-1 text-[11px] font-medium whitespace-nowrap shrink-0 transition-colors ${
                      simState.dayCycleAuto
                        ? 'bg-amber-400 text-slate-950'
                        : 'bg-white/6 text-slate-200 hover:bg-white/15'
                    }`}
                  >
                    Auto Cycle
                  </button>

                  <span className="mx-1 h-3.5 w-px bg-white/15" aria-hidden="true" />
                  <button
                    type="button"
                    onClick={() => onSelectSeason(simState.season === 'winter' ? 'summer' : 'winter')}
                    data-testid="toggle-season"
                    className={`rounded-md px-2 py-1 text-[11px] font-medium whitespace-nowrap shrink-0 transition-colors ${
                      simState.season === 'winter'
                        ? 'bg-sky-300 text-slate-950'
                        : 'bg-white/8 text-slate-200 hover:bg-white/18'
                    }`}
                  >
                    {simState.season === 'winter' ? 'Winter' : 'Season'}
                  </button>
                  <CloudRain className="h-3.5 w-3.5 text-slate-400 mr-0.5" aria-hidden="true" />
                  {WEATHER_MODES.map((w) => {
                    const active = simState.weather === w.id;
                    return (
                      <button
                        key={w.id}
                        type="button"
                        onClick={() => onSelectWeather(w.id)}
                        data-testid={`weather-${w.id}`}
                        className={`rounded-md px-2 py-1 text-[11px] font-medium whitespace-nowrap shrink-0 transition-colors ${
                          active
                            ? 'bg-sky-300 text-slate-950'
                            : 'bg-white/6 text-slate-200 hover:bg-white/15'
                        }`}
                      >
                        {w.label}
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={onTogglePause}
                    className="inline-flex items-center gap-1 rounded-md bg-white/8 px-2.5 py-1 text-[11px] font-medium text-slate-100 whitespace-nowrap shrink-0 hover:bg-white/15"
                  >
                    {simState.paused ? (
                      <>
                        <Play className="h-3 w-3" aria-hidden="true" />
                        <span>Resume</span>
                      </>
                    ) : (
                      <>
                        <Pause className="h-3 w-3" aria-hidden="true" />
                        <span>Pause</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={onToggleSpeed}
                    className="font-mono-tabular inline-flex items-center gap-1 rounded-md bg-white/8 px-2 py-1 text-[11px] font-medium text-slate-100 whitespace-nowrap shrink-0 hover:bg-white/15"
                    aria-label="Toggle simulation speed"
                  >
                    <FastForward className="h-3 w-3" aria-hidden="true" />
                    <span>{simState.speedMultiplier}x</span>
                  </button>

                  <button
                    type="button"
                    disabled={!canPushback}
                    onClick={() => onTriggerPushback(selectedStand.standId)}
                    className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors ${
                      canPushback
                        ? 'bg-amber-400 text-slate-950 hover:bg-amber-300'
                        : 'cursor-not-allowed bg-white/8 text-slate-400'
                    }`}
                  >
                    <PlaneTakeoff className="h-3 w-3" aria-hidden="true" />
                    <span>
                      {canPushback
                        ? `Pushback ${selectedStand.standId}`
                        : formatPhaseLabel(selectedStand.phase)}
                    </span>
                  </button>
                </div>
              </div>
            </div>
          </nav>
        )}
      </div>
    </div>
  );
};
