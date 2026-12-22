import React from 'react';
import { FastForward } from 'lucide-react';

export interface IntroShotCaption {
  title: string;
  speaker: string;
  line: string;
}

export const INTRO_SHOTS: IntroShotCaption[] = [
  {
    title: 'Terminal & Airside Overview',
    speaker: 'Operations Dispatch',
    line: 'Morning shift active. Clear separation across stands 301–304 and dual taxiways.',
  },
  {
    title: 'Active Runway Approach',
    speaker: 'ATC Tower',
    line: 'Inbound traffic holds runway priority with separated arrival and departure lanes.',
  },
  {
    title: 'Ground Support Fleet',
    speaker: 'Ramp Lead',
    line: 'Baggage tugs, fuel bowsers, catering high-lifts, pushback and winter units are staged.',
  },
  {
    title: 'Entering the Apron',
    speaker: 'Ramp Supervisor',
    line: 'Head out onto the concrete lane — watch for moving wings, hoses, and marshallers.',
  },
  {
    title: 'Day 1 Briefing · Stand 301',
    speaker: 'Ramp Supervisor',
    line: 'Welcome to the crew! Your first C919 turnaround is parked ahead at Stand 301. Good luck!',
  },
];

interface CinematicIntroOverlayProps {
  shotIndex: number;
  progress: number; // 0..1 across full intro
  onSkip: () => void;
}

export const CinematicIntroOverlay: React.FC<CinematicIntroOverlayProps> = ({
  shotIndex,
  progress,
  onSkip,
}) => {
  const safeIdx = Math.max(0, Math.min(INTRO_SHOTS.length - 1, shotIndex));
  const shot = INTRO_SHOTS[safeIdx];

  return (
    <div
      data-testid="cinematic-intro-overlay"
      className="pointer-events-none fixed inset-0 z-40 flex flex-col justify-between select-none"
    >
      {/* Top letterbox bar */}
      <div className="apple-glass flex items-center justify-between border-b border-white/15 px-6 py-3 sm:px-10">
        <div className="flex items-center gap-3">
          <span className="font-mono-tabular text-[11px] font-bold tracking-widest uppercase text-amber-400">
            0{safeIdx + 1} / 0{INTRO_SHOTS.length}
          </span>
          <span className="text-xs font-semibold text-slate-100">{shot.title}</span>
        </div>

        <div className="flex items-center gap-4">
          <button
            type="button"
            data-testid="skip-intro-btn"
            onClick={onSkip}
            className="apple-glass-btn pointer-events-auto inline-flex items-center gap-1.5 rounded-xl border border-white/25 px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:border-amber-300 hover:text-amber-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-400"
          >
            <span>Skip Intro</span>
            <FastForward className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Bottom letterbox bar with supervisor caption */}
      <div className="apple-glass border-t border-white/15 px-6 py-4 sm:px-10">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-[11px] font-semibold uppercase tracking-widest text-amber-300">
            {shot.speaker}
          </p>
          <p className="mt-1 text-sm sm:text-base font-medium text-white">
            {shot.line}
          </p>
          <div className="mt-3 h-1 w-full overflow-hidden rounded-full bg-white/15">
            <div
              className="h-full rounded-full bg-amber-400 transition-all duration-150"
              style={{ width: `${Math.min(100, Math.max(0, Math.round(progress * 100)))}%` }}
            />
          </div>
        </div>
      </div>
    </div>
  );
};
