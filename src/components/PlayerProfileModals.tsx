import React, { useState } from 'react';
import {
  Award,
  Building2,
  Check,
  Clock,
  Globe,
  Plane,
  Shield,
  Sparkles,
  Star,
  User,
  X,
} from 'lucide-react';
import { AIRLINE_COMPANIES, AirlineId, formatCurrency } from '../sim/airlineRegistry';
import { getRankForXp } from '../sim/groundOpsMissions';
import {
  HeadwearId,
  PlayerProfile,
  PlayerStats,
  UniformStyleId,
} from '../sim/saveSystem';

const SKIN_TONES = ['#f3d2b3', '#e6b891', '#d9a47c', '#b97e56', '#8d5535', '#5e3722'];
const UNIFORM_COLORS = ['#0f2744', '#064e3b', '#1e293b', '#4c1d95', '#7f1d1d', '#1d4ed8'];
const HAIR_COLORS = ['#1f1b18', '#4a3222', '#7a542f', '#a16207', '#6b7280', '#0f172a'];
const ACCENT_COLORS = ['#f59e0b', '#38bdf8', '#10b981', '#f43f5e', '#a78bfa', '#eab308'];

const UNIFORM_STYLES: Array<{ id: UniformStyleId; label: string }> = [
  { id: 'high_vis', label: 'High-Vis Crew' },
  { id: 'manager_navy', label: 'Manager Coat' },
  { id: 'director_gold', label: 'Director Suit' },
  { id: 'executive_slate', label: 'Executive Blazer' },
];

const HEADWEAR_OPTIONS: Array<{ id: HeadwearId; label: string }> = [
  { id: 'cap', label: 'Cap' },
  { id: 'helmet', label: 'Ramp Helmet' },
  { id: 'hijab', label: 'Hijab' },
  { id: 'turban', label: 'Turban' },
  { id: 'none', label: 'Classic' },
];

export const PlayerAvatar: React.FC<{
  profile: PlayerProfile;
  size?: number;
  className?: string;
}> = ({ profile, size = 40, className = '' }) => {
  const isHighVis = profile.uniformStyle === 'high_vis';
  const isDirector = profile.uniformStyle === 'director_gold';
  const isExecutive = profile.uniformStyle === 'executive_slate';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      className={className}
      aria-label={`${profile.name} avatar`}
    >
      <defs>
        <clipPath id={`avatar-clip-${size}`}>
          <circle cx="32" cy="32" r="29" />
        </clipPath>
      </defs>
      <circle cx="32" cy="32" r="30" fill="#0f172a" stroke={profile.accentColor} strokeWidth="3" />
      <g clipPath={`url(#avatar-clip-${size})`}>
        {/* Subtle apron horizon background */}
        <rect x="0" y="0" width="64" height="64" fill="#1e293b" />
        <rect x="0" y="42" width="64" height="22" fill="#0f172a" opacity="0.6" />

        {/* Shoulders / Uniform */}
        <path
          d="M10 64c2-15 10-21 22-21s20 6 22 21H10z"
          fill={profile.uniformColor}
        />
        {isHighVis && (
          <>
            <path d="M15 64l5-19h6l-4 19h-7z" fill="#facc15" opacity="0.9" />
            <path d="M49 64l-5-19h-6l4 19h7z" fill="#facc15" opacity="0.9" />
            <rect x="14" y="54" width="36" height="3" fill="#e2e8f0" opacity="0.9" />
          </>
        )}
        {/* Collar & Tie / Badge */}
        <path d="M26 43l6 10 6-10-6 2-6-2z" fill="#f8fafc" />
        <path d="M30.5 46h3l1.2 11h-5.4l1.2-11z" fill={profile.accentColor} />
        {(isDirector || isExecutive) && (
          <>
            <rect x="19" y="45" width="7" height="2.4" rx="1" fill="#fbbf24" />
            <rect x="38" y="45" width="7" height="2.4" rx="1" fill="#fbbf24" />
          </>
        )}
        {/* Neck */}
        <rect x="27" y="36" width="10" height="9" rx="4" fill={profile.skinTone} />

        {/* Hijab backing */}
        {profile.headwear === 'hijab' && (
          <path
            d="M16 32c0-11 7-19 16-19s16 8 16 19c0 8-3 14-5 19H21c-2-5-5-11-5-19z"
            fill={profile.uniformColor}
            stroke={profile.accentColor}
            strokeWidth="1.5"
          />
        )}

        {/* Hair behind ears for none/cap */}
        {(profile.headwear === 'none' || profile.headwear === 'cap') && (
          <path
            d="M19 28c0-9 6-14 13-14s13 5 13 14v5H19v-5z"
            fill={profile.hairColor}
          />
        )}

        {/* Face */}
        <ellipse cx="32" cy="27" rx="11" ry="12.5" fill={profile.skinTone} />
        {/* Eyes & Smile */}
        <circle cx="27.5" cy="26.5" r="1.4" fill="#0f172a" />
        <circle cx="36.5" cy="26.5" r="1.4" fill="#0f172a" />
        <path
          d="M28 32.2c2.3 1.8 5.7 1.8 8 0"
          stroke="#451a03"
          strokeWidth="1.5"
          strokeLinecap="round"
          fill="none"
          opacity="0.7"
        />

        {/* Headwear */}
        {profile.headwear === 'cap' && (
          <>
            <path d="M19 22c0-7.5 6-11.5 13-11.5s13 4 13 11.5H19z" fill={profile.uniformColor} />
            <rect x="19" y="20" width="26" height="3.2" rx="1.5" fill={profile.accentColor} />
            <path d="M22 21.5h20l4 2.5H18l4-2.5z" fill="#0f172a" opacity="0.85" />
            <circle cx="32" cy="16.5" r="2.2" fill="#fbbf24" />
          </>
        )}
        {profile.headwear === 'helmet' && (
          <>
            <path d="M18 23c0-8.5 6-13.5 14-13.5s14 5 14 13.5H18z" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="1" />
            <rect x="29.5" y="10" width="5" height="12" rx="1.5" fill={profile.accentColor} />
            <rect x="17" y="21.5" width="30" height="2.6" rx="1.3" fill="#334155" />
          </>
        )}
        {profile.headwear === 'turban' && (
          <>
            <ellipse cx="32" cy="17.5" rx="14.5" ry="9" fill={profile.uniformColor} stroke={profile.accentColor} strokeWidth="1.5" />
            <path d="M20 18c6-5 18-5 24 0" stroke={profile.accentColor} strokeWidth="1.6" fill="none" />
            <circle cx="32" cy="14" r="2" fill="#fbbf24" />
          </>
        )}
        {profile.headwear === 'none' && (
          <path d="M21 22c2-7 20-7 22 0-4-3.5-18-3.5-22 0z" fill={profile.hairColor} />
        )}
      </g>
    </svg>
  );
};

interface CharacterCreationModalProps {
  initialProfile: PlayerProfile;
  onComplete: (profile: PlayerProfile) => void;
}

export const CharacterCreationModal: React.FC<CharacterCreationModalProps> = ({
  initialProfile,
  onComplete,
}) => {
  const [draft, setDraft] = useState<PlayerProfile>({
    ...initialProfile,
    name: initialProfile.name === 'Captain' ? '' : initialProfile.name,
  });

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = draft.name.trim().slice(0, 24) || 'Captain';
    onComplete({
      ...draft,
      name: trimmed,
      completed: true,
    });
  };

  return (
    <div
      role="dialog"
      aria-label="Create your airport manager profile"
      data-testid="character-creation-modal"
      className="apple-glass-backdrop pointer-events-auto fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4"
    >
      <form
        onSubmit={handleSave}
        className="apple-glass-modal flex w-full max-w-2xl max-h-[92vh] flex-col overflow-hidden rounded-3xl border border-white/25 text-slate-100"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/15 px-4 py-3 sm:px-5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-400/20 text-amber-300 border border-amber-300/30">
              <User className="h-4 w-4" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-bold text-white leading-tight">
                Create Manager Profile
              </h2>
              <p className="text-[11px] text-slate-300/80">
                Customize your avatar and uniform before your first shift.
              </p>
            </div>
          </div>
          <span className="rounded-lg border border-amber-400/35 bg-amber-400/15 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-amber-200">
            First Setup
          </span>
        </div>

        {/* Body */}
        <div className="grid min-h-0 flex-1 grid-cols-1 gap-4 overflow-y-auto p-4 sm:grid-cols-[190px_1fr] sm:p-5">
          {/* Live Preview */}
          <div className="apple-glass-panel flex flex-col items-center justify-center rounded-2xl border border-white/15 p-3 text-center">
            <PlayerAvatar profile={{ ...draft, name: draft.name || 'Captain' }} size={96} />
            <div className="mt-2.5 text-sm font-bold text-white truncate max-w-[160px]">
              {draft.name.trim() || 'Captain'}
            </div>
            <div className="mt-0.5 text-[11px] text-amber-300">
              {UNIFORM_STYLES.find((u) => u.id === draft.uniformStyle)?.label}
            </div>
            <div className="mt-2 text-[10px] text-slate-400">
              Level 1 · Apron Trainee
            </div>
          </div>

          {/* Controls */}
          <div className="space-y-3">
            <div>
              <label
                htmlFor="manager-name-input"
                className="block text-[11px] font-semibold uppercase tracking-wide text-slate-300"
              >
                Manager Name
              </label>
              <input
                id="manager-name-input"
                data-testid="profile-name-input"
                type="text"
                maxLength={24}
                placeholder="Enter your name..."
                value={draft.name}
                onChange={(e) => setDraft((p) => ({ ...p, name: e.target.value }))}
                className="mt-1 h-9 w-full rounded-lg border border-white/20 bg-white/[0.06] px-3 text-sm font-medium text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
              />
            </div>

            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-300">
                Uniform Style
              </div>
              <div className="mt-1 grid grid-cols-2 gap-1.5">
                {UNIFORM_STYLES.map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    data-testid={`uniform-style-${st.id}`}
                    onClick={() => setDraft((p) => ({ ...p, uniformStyle: st.id }))}
                    className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                      draft.uniformStyle === st.id
                        ? 'border-amber-400 bg-amber-400/20 text-amber-200'
                        : 'border-white/12 bg-white/[0.04] text-slate-300 hover:bg-white/10'
                    }`}
                  >
                    {st.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-300">
                Headwear
              </div>
              <div className="mt-1 flex flex-wrap gap-1.5">
                {HEADWEAR_OPTIONS.map((hw) => (
                  <button
                    key={hw.id}
                    type="button"
                    data-testid={`headwear-${hw.id}`}
                    onClick={() => setDraft((p) => ({ ...p, headwear: hw.id }))}
                    className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                      draft.headwear === hw.id
                        ? 'border-sky-400 bg-sky-400/20 text-sky-200'
                        : 'border-white/12 bg-white/[0.04] text-slate-300 hover:bg-white/10'
                    }`}
                  >
                    {hw.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <div className="text-[10.5px] font-semibold uppercase tracking-wide text-slate-300">
                  Skin Tone
                </div>
                <div className="mt-1 flex flex-wrap gap-1.5">
                  {SKIN_TONES.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      aria-label={`Skin tone ${hex}`}
                      onClick={() => setDraft((p) => ({ ...p, skinTone: hex }))}
                      className={`h-6 w-6 rounded-full border-2 ${
                        draft.skinTone === hex ? 'border-amber-400 scale-110' : 'border-white/25'
                      }`}
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </div>
              </div>

              <div>
                <div className="text-[10.5px] font-semibold uppercase tracking-wide text-slate-300">
                  Uniform Color
                </div>
                <div className="mt-1 flex flex-wrap gap-1.5">
                  {UNIFORM_COLORS.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      aria-label={`Uniform color ${hex}`}
                      onClick={() => setDraft((p) => ({ ...p, uniformColor: hex }))}
                      className={`h-6 w-6 rounded-full border-2 ${
                        draft.uniformColor === hex ? 'border-amber-400 scale-110' : 'border-white/25'
                      }`}
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </div>
              </div>

              <div>
                <div className="text-[10.5px] font-semibold uppercase tracking-wide text-slate-300">
                  Hair Color
                </div>
                <div className="mt-1 flex flex-wrap gap-1.5">
                  {HAIR_COLORS.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      aria-label={`Hair color ${hex}`}
                      onClick={() => setDraft((p) => ({ ...p, hairColor: hex }))}
                      className={`h-6 w-6 rounded-full border-2 ${
                        draft.hairColor === hex ? 'border-amber-400 scale-110' : 'border-white/25'
                      }`}
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </div>
              </div>

              <div>
                <div className="text-[10.5px] font-semibold uppercase tracking-wide text-slate-300">
                  Accent Trim
                </div>
                <div className="mt-1 flex flex-wrap gap-1.5">
                  {ACCENT_COLORS.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      aria-label={`Accent color ${hex}`}
                      onClick={() => setDraft((p) => ({ ...p, accentColor: hex }))}
                      className={`h-6 w-6 rounded-full border-2 ${
                        draft.accentColor === hex ? 'border-white scale-110' : 'border-white/25'
                      }`}
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end border-t border-white/10 px-4 py-3 sm:px-5">
          <button
            type="submit"
            data-testid="save-profile-btn"
            className="inline-flex items-center gap-2 rounded-lg bg-amber-400 px-5 py-2 text-xs sm:text-sm font-bold text-slate-950 shadow-lg hover:bg-amber-300"
          >
            <Check className="h-4 w-4" aria-hidden="true" />
            <span>Save &amp; Start Shift</span>
          </button>
        </div>
      </form>
    </div>
  );
};

interface PlayerProfileModalProps {
  profile: PlayerProfile;
  stats: PlayerStats;
  money: number;
  xp: number;
  completedFlights: number;
  unlockedAirlineIds: AirlineId[];
  unlockedAirportIds: string[];
  onEditProfile: () => void;
  onClose: () => void;
}

export const PlayerProfileModal: React.FC<PlayerProfileModalProps> = ({
  profile,
  stats,
  money,
  xp,
  completedFlights,
  unlockedAirlineIds,
  unlockedAirportIds,
  onEditProfile,
  onClose,
}) => {
  const rank = getRankForXp(xp);
  const xpSpan = Math.max(1, rank.nextLevelXp - rank.currentLevelXp);
  const xpPct =
    rank.nextLevelXp === rank.currentLevelXp
      ? 100
      : Math.max(0, Math.min(100, Math.round(((xp - rank.currentLevelXp) / xpSpan) * 100)));
  const totalTimed = stats.onTimeDepartures + stats.lateDepartures;
  const onTimeRate = totalTimed > 0 ? Math.round((stats.onTimeDepartures / totalTimed) * 100) : 100;

  return (
    <div
      role="dialog"
      aria-label="Manager profile and career stats"
      data-testid="player-profile-modal"
      className="apple-glass-backdrop pointer-events-auto fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4"
    >
      <div className="apple-glass-modal flex w-full max-w-xl max-h-[90vh] flex-col overflow-hidden rounded-3xl border border-white/25 text-slate-100">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/15 px-4 py-3 sm:px-5">
          <div className="flex items-center gap-3">
            <PlayerAvatar profile={profile} size={48} />
            <div>
              <h2 className="text-base font-bold text-white leading-tight" data-testid="profile-modal-name">
                {profile.name}
              </h2>
              <p className="text-xs font-medium text-amber-300">
                Level {rank.level} · {rank.rankTitle}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onEditProfile}
              data-testid="edit-profile-btn"
              className="apple-glass-btn rounded-xl border border-white/20 px-3 py-1.5 text-[11px] font-semibold text-slate-100 hover:text-white"
            >
              Edit Look
            </button>
            <button
              type="button"
              onClick={onClose}
              data-testid="close-profile-modal"
              aria-label="Close player profile"
              className="apple-glass-btn flex h-8 w-8 items-center justify-center rounded-xl border border-white/20 text-slate-200 hover:text-white"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="overflow-y-auto p-4 sm:p-5 space-y-4">
          {/* XP Progress Bar */}
          <div className="apple-glass-panel rounded-2xl border border-white/15 p-3">
            <div className="flex items-center justify-between text-xs">
              <span className="inline-flex items-center gap-1.5 font-semibold text-slate-200">
                <Sparkles className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
                Experience Progress
              </span>
              <span className="font-mono-tabular text-[11px] font-bold text-amber-300">
                {xp.toLocaleString()} / {rank.nextLevelXp.toLocaleString()} XP ({xpPct}%)
              </span>
            </div>
            <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full rounded-full bg-amber-400 transition-all duration-300"
                style={{ width: `${xpPct}%` }}
              />
            </div>
          </div>

          {/* KPI Grid */}
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            <div className="apple-glass-panel rounded-2xl border border-white/15 p-3">
              <div className="flex items-center gap-1 text-[10.5px] text-slate-400">
                <Star className="h-3 w-3 text-amber-400" aria-hidden="true" />
                Rating
              </div>
              <div className="mt-1 font-mono-tabular text-lg font-bold text-amber-300">
                {stats.ratingPct}%
              </div>
            </div>

            <div className="apple-glass-panel rounded-2xl border border-white/15 p-3">
              <div className="flex items-center gap-1 text-[10.5px] text-slate-400">
                <Plane className="h-3 w-3 text-sky-400" aria-hidden="true" />
                Completed Flights
              </div>
              <div className="mt-1 font-mono-tabular text-lg font-bold text-white">
                {completedFlights}
              </div>
            </div>

            <div className="apple-glass-panel rounded-2xl border border-white/15 p-3">
              <div className="flex items-center gap-1 text-[10.5px] text-slate-400">
                <Clock className="h-3 w-3 text-emerald-400" aria-hidden="true" />
                On-Time Rate
              </div>
              <div className="mt-1 font-mono-tabular text-lg font-bold text-emerald-300">
                {onTimeRate}%
              </div>
            </div>

            <div className="apple-glass-panel rounded-2xl border border-white/15 p-3">
              <div className="flex items-center gap-1 text-[10.5px] text-slate-400">
                <Award className="h-3 w-3 text-emerald-300" aria-hidden="true" />
                Current Balance
              </div>
              <div className="mt-1 font-mono-tabular text-base font-bold text-emerald-300">
                {formatCurrency(money)}
              </div>
            </div>

            <div className="apple-glass-panel rounded-2xl border border-white/15 p-3">
              <div className="flex items-center gap-1 text-[10.5px] text-slate-400">
                <Shield className="h-3 w-3 text-sky-300" aria-hidden="true" />
                Total Earned
              </div>
              <div className="mt-1 font-mono-tabular text-base font-bold text-sky-300">
                {formatCurrency(Math.max(stats.totalEarnedMoney, money))}
              </div>
            </div>

            <div className="apple-glass-panel rounded-2xl border border-white/15 p-3">
              <div className="flex items-center gap-1 text-[10.5px] text-slate-400">
                <Globe className="h-3 w-3 text-amber-300" aria-hidden="true" />
                Airports Open
              </div>
              <div className="mt-1 font-mono-tabular text-base font-bold text-white">
                {unlockedAirportIds.length}
              </div>
            </div>
          </div>

          {/* Unlocked Airlines Strip */}
          <div className="apple-glass-panel rounded-2xl border border-white/15 p-3">
            <div className="flex items-center justify-between text-xs">
              <span className="inline-flex items-center gap-1.5 font-semibold text-slate-200">
                <Building2 className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                Unlocked Airlines
              </span>
              <span className="font-mono-tabular text-[11px] text-slate-400">
                {unlockedAirlineIds.length} / {AIRLINE_COMPANIES.length}
              </span>
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {AIRLINE_COMPANIES.map((co) => {
                const open = unlockedAirlineIds.includes(co.id);
                return (
                  <span
                    key={co.id}
                    className={`rounded-md border px-2 py-1 text-[11px] font-semibold ${
                      open
                        ? 'border-emerald-400/45 bg-emerald-400/15 text-emerald-200'
                        : 'border-white/10 bg-white/[0.03] text-slate-500'
                    }`}
                  >
                    {co.name}
                  </span>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
