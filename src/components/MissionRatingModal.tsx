import React, { useState } from 'react';
import { Award, CheckCircle2, ShieldCheck, Star, Trophy, X } from 'lucide-react';
import { formatCurrency } from '../sim/airlineRegistry';
import {
  ACHIEVEMENTS,
  DAILY_CHALLENGES,
  getReputationTitle,
  TurnaroundScorecard,
} from '../sim/missionRating';

interface MissionRatingModalProps {
  initialTab?: 'scorecard' | 'challenges' | 'achievements';
  latestScorecard: TurnaroundScorecard | null;
  reputation: number;
  completedChallengeIds: string[];
  unlockedAchievementIds: string[];
  onClose: () => void;
}

const GRADE_STYLE: Record<TurnaroundScorecard['grade'], string> = {
  S: 'border-amber-400 bg-amber-400/20 text-amber-200',
  A: 'border-emerald-400 bg-emerald-400/20 text-emerald-200',
  B: 'border-sky-400 bg-sky-400/20 text-sky-200',
  C: 'border-orange-400 bg-orange-400/20 text-orange-200',
  D: 'border-rose-400 bg-rose-400/20 text-rose-200',
};

export const MissionRatingModal: React.FC<MissionRatingModalProps> = ({
  initialTab,
  latestScorecard,
  reputation,
  completedChallengeIds,
  unlockedAchievementIds,
  onClose,
}) => {
  const defaultTab = initialTab ?? (latestScorecard ? 'scorecard' : 'challenges');
  const [tab, setTab] = useState<'scorecard' | 'challenges' | 'achievements'>(defaultTab);
  const repTitle = getReputationTitle(reputation);
  const completedSet = new Set(completedChallengeIds);
  const achievedSet = new Set(unlockedAchievementIds);

  return (
    <div
      role="dialog"
      aria-label="Mission ratings, challenges and achievements"
      data-testid="challenges-modal"
      className="apple-glass-backdrop pointer-events-auto fixed inset-0 z-50 flex items-center justify-center p-4"
    >
      <div className="apple-glass-modal flex max-h-[88vh] w-full max-w-2xl flex-col rounded-3xl border border-white/25 p-5 text-slate-100">
        <div className="flex items-center justify-between border-b border-white/15 pb-3">
          <div className="flex items-center gap-2.5">
            <Trophy className="h-5 w-5 text-amber-400" aria-hidden="true" />
            <div>
              <h2 className="text-base font-bold text-white">Operations Rating &amp; Challenges</h2>
              <p className="text-[11px] text-amber-300/90">
                {repTitle} · <span className="font-mono-tabular">{reputation}</span> Reputation ·{' '}
                {unlockedAchievementIds.length}/{ACHIEVEMENTS.length} Badges
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close ratings modal"
            data-testid="close-challenges-modal"
            className="apple-glass-btn flex h-8 w-8 items-center justify-center rounded-xl border border-white/20 text-slate-200 hover:text-white"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Tabs */}
        <div className="mt-3 flex flex-wrap gap-1.5">
          {(
            [
              { id: 'scorecard', label: 'Latest Rating', icon: Star },
              { id: 'challenges', label: `Daily Challenges (${completedChallengeIds.length}/${DAILY_CHALLENGES.length})`, icon: ShieldCheck },
              { id: 'achievements', label: `Achievements (${unlockedAchievementIds.length}/${ACHIEVEMENTS.length})`, icon: Award },
            ] as const
          ).map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              data-testid={`rating-tab-${id}`}
              onClick={() => setTab(id)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                tab === id
                  ? 'bg-amber-400 text-slate-950'
                  : 'bg-white/8 text-slate-200 hover:bg-white/15'
              }`}
            >
              <Icon className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{label}</span>
            </button>
          ))}
        </div>

        <div className="mt-4 overflow-y-auto pr-1">
          {tab === 'scorecard' && (
            <div data-testid="scorecard-panel">
              {latestScorecard ? (
                <div className="space-y-4">
                  <div className="apple-glass-panel flex items-center justify-between rounded-2xl border border-white/15 p-4">
                    <div className="flex items-center gap-4">
                      <div
                        data-testid="scorecard-grade"
                        className={`flex h-16 w-16 items-center justify-center rounded-2xl border-2 text-3xl font-black ${GRADE_STYLE[latestScorecard.grade]}`}
                      >
                        {latestScorecard.grade}
                      </div>
                      <div>
                        <p className="text-sm font-bold text-white">
                          Turnaround Score:{' '}
                          <span className="font-mono-tabular text-amber-300">
                            {latestScorecard.totalScore}/100
                          </span>
                        </p>
                        <p className="mt-0.5 text-xs text-slate-300">{latestScorecard.summary}</p>
                        <p className="mt-1 font-mono-tabular text-[11px] font-semibold text-emerald-300">
                          +{formatCurrency(latestScorecard.bonusMoney)} Bonus · +{latestScorecard.reputationAward} Rep
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                    {[
                      { label: 'Time', val: latestScorecard.timeScore, max: 25 },
                      { label: 'Safety', val: latestScorecard.safetyScore, max: 25 },
                      { label: 'Accuracy', val: latestScorecard.accuracyScore, max: 20 },
                      { label: 'Completion', val: latestScorecard.completionScore, max: 20 },
                      { label: 'Condition', val: latestScorecard.conditionScore, max: 10 },
                    ].map((metric) => (
                      <div
                        key={metric.label}
                        className="rounded-lg border border-white/10 bg-white/5 p-2.5 text-center"
                      >
                        <p className="text-[10px] uppercase tracking-wider text-slate-400">
                          {metric.label}
                        </p>
                        <p className="mt-1 font-mono-tabular text-sm font-bold text-white">
                          {metric.val}/{metric.max}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="rounded-xl border border-white/10 bg-white/5 px-6 py-10 text-center">
                  <Star className="mx-auto h-8 w-8 text-amber-400/70" aria-hidden="true" />
                  <p className="mt-2 text-sm font-semibold text-slate-100">
                    Complete a Turnaround to Earn Your Rating
                  </p>
                  <p className="mt-1 text-xs text-slate-400">
                    Grades from S to D evaluate turnaround pace, safety incidents, docking accuracy, service completion, and vehicle condition.
                  </p>
                </div>
              )}
            </div>
          )}

          {tab === 'challenges' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5" data-testid="challenges-list">
              {DAILY_CHALLENGES.map((ch) => {
                const done = completedSet.has(ch.id);
                return (
                  <div
                    key={ch.id}
                    className={`rounded-xl border p-3 ${
                      done
                        ? 'border-emerald-400/45 bg-emerald-400/10'
                        : 'border-white/12 bg-white/5'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-xs font-bold text-white">{ch.title}</h3>
                      {done ? (
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-300" aria-hidden="true" />
                      ) : (
                        <span className="font-mono-tabular text-[10px] uppercase text-amber-300/90">
                          {ch.category}
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-[11px] leading-snug text-slate-300">{ch.description}</p>
                    <p className="mt-2 font-mono-tabular text-[10px] font-semibold text-amber-200/90">
                      +{formatCurrency(ch.rewardMoney)} · +{ch.rewardXp} XP · +{ch.rewardReputation} Rep
                    </p>
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'achievements' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5" data-testid="achievements-list">
              {ACHIEVEMENTS.map((ach) => {
                const unlocked = achievedSet.has(ach.id);
                return (
                  <div
                    key={ach.id}
                    className={`flex items-start gap-3 rounded-xl border p-3 ${
                      unlocked
                        ? 'border-amber-400/50 bg-amber-400/10'
                        : 'border-white/10 bg-white/4 opacity-70'
                    }`}
                  >
                    <span
                      className={`mt-0.5 inline-flex shrink-0 items-center justify-center rounded-md border px-1.5 py-1 font-mono-tabular text-[10px] font-bold ${
                        unlocked
                          ? 'border-amber-400/60 bg-amber-400/20 text-amber-200'
                          : 'border-white/15 bg-white/5 text-slate-400'
                      }`}
                    >
                      {ach.badgeCode}
                    </span>
                    <div>
                      <h3 className="text-xs font-bold text-white">{ach.title}</h3>
                      <p className="mt-0.5 text-[11px] text-slate-300">{ach.description}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
