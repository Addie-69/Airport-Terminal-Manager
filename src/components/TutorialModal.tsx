import React, { useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Compass,
  Play,
  Snowflake,
  Truck,
  X,
} from 'lucide-react';

interface TutorialModalProps {
  onClose: () => void;
}

interface TutorialStep {
  title: string;
  badge: string;
  summary: string;
  bullets: string[];
  icon: React.ComponentType<{ className?: string; 'aria-hidden'?: boolean }>;
}

const TUTORIAL_STEPS: TutorialStep[] = [
  {
    badge: 'STEP 1 OF 4',
    title: 'Welcome, Airport Manager!',
    summary:
      'You manage the entire airport—no driving cars or buses needed! Click each mission step and your AI ground crew automatically drives out, finishes the job, and parks back cleanly:',
    bullets: [
      '1 GPU — Connect 400Hz Ground Power',
      '2 BAG — Dispatch Baggage Tug Crew',
      '3 FUEL — Dispatch Jet A-1 Fuel Crew',
      '4 CAT — Dispatch Catering High-Lift Crew',
      '5 PUSH — Dispatch Pushback Tug for takeoff!',
    ],
    icon: CheckCircle2,
  },
  {
    badge: 'STEP 2 OF 4',
    title: 'Smart AI Ground Crew & Fleet Expansion',
    summary:
      'Every service truck runs along a clear collision-free apron lane, never clips through planes, and returns straight back to its parking bay when done.',
    bullets: [
      'Open Fleet (top-right) to buy Catering, De-Ice, Snow Plow, and extra Shuttle Buses',
      'Expand from 1 starter stand up to 5 active stands at your airport',
      'Unlock airlines in order from Farhan Express up to prestigious Addie Airlines',
    ],
    icon: Truck,
  },
  {
    badge: 'STEP 3 OF 4',
    title: 'Winter Snow & Airport Duties',
    summary:
      'Heavy snowfall coats wings, apron, grass, and Runway 01. Dispatch winter crews before pushback:',
    bullets: [
      'Click De-Ice Crew to spray glycol onto frosted aircraft wings',
      'Click Snow Plow Crew to sweep Runway 01 for a bonus payout',
      'Watch live turnarounds, takeoffs, and arrivals from Overview or Walk mode',
    ],
    icon: Snowflake,
  },
  {
    badge: 'STEP 4 OF 4',
    title: 'Walk Inside Terminal & Global Progression',
    summary:
      'Walk freely around the apron, under parked aircraft wings, and straight inside the terminal lobby to inspect every country hub.',
    bullets: [
      'Start in India (Delhi) and unlock Pakistan, Iraq, Iran, and China sequentially',
      'Walk through the open front terminal entrance to see check-in, security & heritage galleries',
      'In Iraq (Najaf), dispatch the Karbala overland road shuttle contract from the Map',
    ],
    icon: Compass,
  },
];

export const TutorialModal: React.FC<TutorialModalProps> = ({ onClose }) => {
  const [stepIdx, setStepIdx] = useState(0);
  const step = TUTORIAL_STEPS[stepIdx];
  const Icon = step.icon;
  const isLast = stepIdx === TUTORIAL_STEPS.length - 1;

  return (
    <div
      role="dialog"
      aria-label="Starter tutorial guide"
      data-testid="tutorial-modal"
      className="apple-glass-backdrop pointer-events-auto fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5"
    >
      <div className="apple-glass-modal flex w-full max-w-lg [@media(max-height:500px)]:max-w-xl max-h-[92vh] flex-col overflow-hidden rounded-3xl border border-white/25 text-slate-100">
        <div className="flex shrink-0 items-center justify-between border-b border-white/15 px-4 py-3 [@media(max-height:500px)]:py-2">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-400/20 text-amber-300">
              <Icon className="h-4 w-4" aria-hidden={true} />
            </div>
            <div>
              <p className="font-mono-tabular text-[10px] font-bold tracking-widest text-amber-300">
                {step.badge}
              </p>
              <h2 className="text-sm sm:text-base font-bold text-white leading-tight">
                {step.title}
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close tutorial"
            data-testid="tutorial-close-btn"
            className="apple-glass-btn flex h-8 w-8 items-center justify-center rounded-xl border border-white/20 text-slate-200 hover:text-white"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-2 sm:px-5 sm:py-3.5 [@media(max-height:500px)]:py-2">
          <p className="text-[11px] sm:text-[13px] [@media(max-height:500px)]:text-[11px] leading-snug text-slate-200">
            {step.summary}
          </p>
          <ul className="mt-2 space-y-1 sm:space-y-1.5 [@media(max-height:500px)]:grid [@media(max-height:500px)]:grid-cols-2 [@media(max-height:500px)]:gap-1.5 [@media(max-height:500px)]:space-y-0">
            {step.bullets.map((line) => (
              <li
                key={line}
                className="flex items-start gap-2 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 sm:px-3 sm:py-2 [@media(max-height:500px)]:px-2.5 [@media(max-height:500px)]:py-1.5 text-[10.5px] sm:text-xs [@media(max-height:500px)]:text-[11px] leading-tight text-slate-100"
              >
                <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-400" aria-hidden="true" />
                <span>{line}</span>
              </li>
            ))}
          </ul>

          {/* Progress Dots */}
          <div className="mt-2.5 sm:mt-4 [@media(max-height:500px)]:mt-2 flex items-center justify-center gap-1.5" aria-hidden="true">
            {TUTORIAL_STEPS.map((_, idx) => (
              <span
                key={idx}
                className={`h-1.5 rounded-full transition-all ${
                  idx === stepIdx ? 'w-6 bg-amber-400' : 'w-1.5 bg-white/25'
                }`}
              />
            ))}
          </div>
        </div>

        <div className="flex shrink-0 items-center justify-between gap-2 border-t border-white/10 px-4 py-2.5 sm:px-5 [@media(max-height:500px)]:py-2">
          <button
            type="button"
            onClick={onClose}
            data-testid="tutorial-skip-btn"
            className="rounded-lg px-3 py-1.5 text-xs font-medium text-slate-400 hover:text-white"
          >
            Skip Tutorial
          </button>

          <div className="flex items-center gap-2">
            {stepIdx > 0 && (
              <button
                type="button"
                onClick={() => setStepIdx((prev) => Math.max(0, prev - 1))}
                data-testid="tutorial-back-btn"
                className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-white/10"
              >
                <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Back</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                if (isLast) onClose();
                else setStepIdx((prev) => Math.min(TUTORIAL_STEPS.length - 1, prev + 1));
              }}
              data-testid={isLast ? 'tutorial-done-btn' : 'tutorial-next-btn'}
              className="inline-flex items-center gap-1 rounded-lg bg-amber-400 px-4 py-1.5 text-xs font-bold text-slate-950 hover:bg-amber-300"
            >
              {isLast ? (
                <>
                  <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                  <span>Start Playing</span>
                </>
              ) : (
                <>
                  <span>Next</span>
                  <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
