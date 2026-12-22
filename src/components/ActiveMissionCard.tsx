import React, { useState } from 'react';
import {
  ArrowRight,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Loader2,
  Snowflake,
  Sparkles,
  Zap,
} from 'lucide-react';
import { StandState } from '../sim/apronSimulation';
import { formatCurrency, MissionStepKey } from '../sim/groundOpsMissions';
import { GuidedMissionObjective } from '../sim/missionGuide';
import { ExtendedServiceKey } from './ApronViewport';

interface ActiveMissionCardProps {
  objective: GuidedMissionObjective;
  stand: StandState;
  deiceRequired: boolean;
  runwaySnowCover?: number;
  onDispatchPlow?: () => void;
  onPrimaryAction: () => void;
  onSelectStep: (step: MissionStepKey) => void;
  onExtendedService: (step: ExtendedServiceKey) => void;
}

export const ActiveMissionCard: React.FC<ActiveMissionCardProps> = ({
  objective,
  stand,
  deiceRequired,
  runwaySnowCover = 0,
  onDispatchPlow,
  onPrimaryAction,
  onSelectStep,
  onExtendedService,
}) => {
  const [minimized, setMinimized] = useState(false);
  const [showExtras, setShowExtras] = useState(false);

  const isDone = objective.key === 'complete';
  const isIce = objective.key === 'deice';
  const pct = Math.round(objective.progress * 100);
  const isDocked = stand.phase === 'DOCKED_SERVICING' || stand.phase === 'BOARDING';
  const remSec = Math.round(stand.departureTimeRemainingSec ?? 210);
  const isLate = remSec < 0 || Boolean(stand.departureLate);
  const isUrgent = !isLate && remSec <= 45;
  const absSec = Math.abs(remSec);
  const timerLabel = `${isLate ? '-' : ''}${Math.floor(absSec / 60)}:${String(absSec % 60).padStart(2, '0')}`;

  if (minimized) {
    return (
      <button
        type="button"
        data-testid="mission-guide-expand"
        onClick={() => setMinimized(false)}
        className="apple-glass-btn pointer-events-auto inline-flex items-center gap-1.5 rounded-xl border border-amber-300/45 px-2.5 py-1 text-[10.5px] font-semibold text-amber-100 hover:border-amber-200/80"
      >
        <Zap className="h-3 w-3 text-amber-400" aria-hidden="true" />
        <span>
          {isDone
            ? `${objective.standId} Done`
            : `${objective.stepNumber}/${objective.totalSteps} · ${objective.headline}`}
        </span>
        <ChevronDown className="h-3 w-3" aria-hidden="true" />
      </button>
    );
  }

  return (
    <section
      aria-label="Current mission guide"
      data-testid="mission-checklist"
      className="apple-glass pointer-events-auto w-[214px] sm:w-[238px] rounded-lg border border-white/25 px-2.5 py-2 text-slate-100"
    >
      {/* Top Meta Row */}
      <div className="flex items-center justify-between gap-1.5">
        <div className="flex items-center gap-1 min-w-0">
          <span
            className={`inline-flex items-center rounded px-1 py-0.5 font-mono-tabular text-[9px] font-bold uppercase leading-none ${
              isDone
                ? 'bg-emerald-400/25 text-emerald-300'
                : isIce
                  ? 'bg-sky-400/25 text-sky-200'
                  : 'bg-amber-400/25 text-amber-300'
            }`}
          >
            {isDone ? 'OK' : `${objective.stepNumber}/${objective.totalSteps}`}
          </span>
          <span className="truncate font-mono-tabular text-[9.5px] font-medium text-slate-300">
            {objective.standId} · {objective.flightNumber}
          </span>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          {isDocked && (
            <span
              data-testid="departure-timer"
              className={`inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 font-mono-tabular text-[9px] font-bold leading-none ${
                isLate
                  ? 'bg-rose-500/30 text-rose-200 animate-pulse'
                  : isUrgent
                    ? 'bg-amber-500/30 text-amber-200'
                    : 'bg-emerald-500/20 text-emerald-200'
              }`}
            >
              <Clock className="h-2.5 w-2.5" aria-hidden="true" />
              <span>{isLate ? `LATE ${timerLabel}` : timerLabel}</span>
            </span>
          )}
          <button
            type="button"
            onClick={() => setMinimized(true)}
            aria-label="Minimize mission guide"
            className="rounded p-0.5 text-slate-400 hover:bg-white/10 hover:text-white"
          >
            <ChevronUp className="h-3 w-3" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Compact Headline & Micro-Hint */}
      <div className="mt-1 flex items-center gap-1 min-w-0">
        {isDone ? (
          <Sparkles className="h-3 w-3 shrink-0 text-emerald-400" aria-hidden="true" />
        ) : isIce ? (
          <Snowflake className="h-3 w-3 shrink-0 text-sky-300" aria-hidden="true" />
        ) : null}
        <h2
          className="truncate text-[11.5px] font-bold leading-tight text-white"
          data-testid="mission-guide-headline"
        >
          {objective.headline}
        </h2>
      </div>
      <p
        className="mt-0.5 truncate text-[9.5px] leading-tight text-slate-300/90"
        data-testid="mission-guide-instruction"
      >
        {objective.instruction}
      </p>

      {/* Active Step Progress Bar */}
      {!isDone && objective.isActive && (
        <div className="mt-1 h-1 w-full overflow-hidden rounded-full bg-white/12">
          <div
            className={`h-full transition-all duration-200 ${
              isIce ? 'bg-sky-400' : 'bg-amber-400'
            }`}
            style={{ width: `${Math.max(4, pct)}%` }}
          />
        </div>
      )}

      {/* Primary Action Button */}
      {!isDone && (
        <button
          type="button"
          data-testid="mission-guide-cta"
          onClick={onPrimaryAction}
          className={`mt-1.5 flex w-full items-center justify-between gap-1.5 rounded-md px-2 py-1 text-[10.5px] font-bold shadow transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-white ${
            isIce
              ? 'bg-sky-400 text-slate-950 hover:bg-sky-300'
              : objective.isActive
                ? 'border border-amber-400/55 bg-amber-400/20 text-amber-200 hover:bg-amber-400/30'
                : 'bg-amber-400 text-slate-950 hover:bg-amber-300'
          }`}
        >
          <span className="flex items-center gap-1 truncate">
            {objective.isActive && <Loader2 className="h-3 w-3 shrink-0 animate-spin" aria-hidden="true" />}
            <span className="truncate">{objective.ctaLabel}</span>
          </span>
          <span className="inline-flex shrink-0 items-center gap-0.5 font-mono-tabular text-[9px] font-bold opacity-85">
            <span>+{formatCurrency(objective.rewardMoney)}</span>
            {!objective.isActive && <ArrowRight className="h-2.5 w-2.5" aria-hidden="true" />}
          </span>
        </button>
      )}

      {/* Contextual Winter Runway Snow Plow trigger (only shown when runway has heavy snow) */}
      {runwaySnowCover >= 0.25 && onDispatchPlow && (
        <button
          type="button"
          data-testid="mission-dispatch-plow"
          onClick={onDispatchPlow}
          className="mt-1 flex w-full items-center justify-between gap-1 rounded-md border border-sky-300/40 bg-sky-400/15 px-2 py-1 text-[10px] font-semibold text-sky-100 hover:bg-sky-400/25"
        >
          <span className="flex items-center gap-1 truncate">
            <Snowflake className="h-3 w-3 shrink-0 text-sky-300" aria-hidden="true" />
            <span>Call Snow Plow</span>
          </span>
          <span className="font-mono-tabular text-[9px] text-sky-200">
            {Math.round(runwaySnowCover * 100)}% snow
          </span>
        </button>
      )}

      {/* Compact Numbered Step Dots */}
      <div className="mt-1.5 flex items-center justify-between gap-1">
        <div className="flex items-center gap-0.5">
          {objective.steps.map((dot) => {
            const testId =
              dot.key === 'deice' ? 'mission-ext-deice' : `mission-step-${dot.key}`;
            return (
              <button
                key={dot.key}
                type="button"
                data-testid={testId}
                data-step-done={dot.done ? 'true' : 'false'}
                onClick={() => {
                  if (dot.key === 'deice') {
                    onExtendedService('deice');
                  } else if (dot.key !== 'complete') {
                    onSelectStep(dot.key);
                  }
                }}
                title={`${dot.number}. ${dot.shortLabel}`}
                className={`inline-flex h-4 min-w-[18px] items-center justify-center rounded px-1 font-mono-tabular text-[9px] font-bold transition-colors ${
                  dot.done
                    ? 'bg-emerald-400/25 text-emerald-200 border border-emerald-400/35'
                    : dot.current
                      ? dot.key === 'deice'
                        ? 'bg-sky-400/30 text-sky-100 border border-sky-300/70'
                        : 'bg-amber-400/30 text-amber-100 border border-amber-300/80'
                      : 'bg-white/6 text-slate-400 border border-white/10 hover:bg-white/15 hover:text-slate-200'
                }`}
              >
                {dot.done ? <Check className="h-2.5 w-2.5" aria-hidden="true" /> : dot.number}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => setShowExtras((v) => !v)}
          className="text-[9px] font-medium text-slate-400 hover:text-slate-200 whitespace-nowrap"
        >
          {showExtras ? '−' : '+'}
        </button>
      </div>

      {/* Optional Extended Services Drawer */}
      {showExtras && (
        <div className="mt-1.5 flex flex-wrap gap-1 border-t border-white/10 pt-1.5">
          {(
            [
              { key: 'water', label: 'H2O', done: stand.serviceOps.waterProgress >= 1, pct: stand.serviceOps.waterProgress },
              { key: 'lavatory', label: 'LAV', done: stand.serviceOps.lavatoryProgress >= 1, pct: stand.serviceOps.lavatoryProgress },
              ...(deiceRequired
                ? []
                : [{ key: 'deice' as const, label: 'ICE', done: stand.serviceOps.deiceProgress >= 1, pct: stand.serviceOps.deiceProgress }]),
              { key: 'safety', label: 'CHK', done: stand.serviceOps.safetyCheckDone, pct: stand.serviceOps.safetyCheckDone ? 1 : 0 },
              { key: 'disconnect', label: 'DISC', done: stand.serviceOps.equipmentDisconnected, pct: stand.serviceOps.equipmentDisconnected ? 1 : 0 },
            ] as Array<{ key: ExtendedServiceKey; label: string; done: boolean; pct: number }>
          ).map((ext) => (
            <button
              key={ext.key}
              type="button"
              data-testid={`mission-ext-${ext.key}`}
              onClick={() => onExtendedService(ext.key)}
              className={`inline-flex items-center gap-0.5 rounded px-1 py-0.5 font-mono-tabular text-[9px] font-medium transition-colors ${
                ext.done
                  ? 'bg-emerald-400/20 text-emerald-200 border border-emerald-400/35'
                  : 'bg-white/8 text-slate-300 border border-white/12 hover:bg-white/18'
              }`}
            >
              {ext.done && <Check className="h-2.5 w-2.5" aria-hidden="true" />}
              <span>{ext.label}</span>
              {!ext.done && ext.pct > 0 && <span>{Math.round(ext.pct * 100)}%</span>}
            </button>
          ))}
        </div>
      )}
    </section>
  );
};
