import React, { useState } from 'react';
import { Move, Play, ShieldCheck, Sliders, Volume2, X } from 'lucide-react';
import { AudioMixerSettings } from '../audio/audioSettings';
import { GraphicsQuality } from '../sim/saveSystem';

export const DEV_BRANDING = 'Dev by Addiethedev';

export const LoadingScreenOverlay: React.FC<{ progress: number }> = ({ progress }) => {
  return (
    <div
      data-testid="loading-screen"
      className="fixed inset-0 z-50 flex flex-col items-center justify-center p-6 text-center select-none"
      style={{ backgroundColor: 'rgba(6, 11, 22, 0.94)' }}
    >
      <div className="apple-glass-modal flex w-full max-w-xs flex-col items-center rounded-3xl border border-white/25 px-8 py-7">
        <svg
          width="56"
          height="56"
          viewBox="0 0 64 64"
          fill="none"
          aria-hidden="true"
          className="mb-4 text-amber-400 drop-shadow-[0_0_14px_rgba(251,191,36,0.35)]"
        >
          <circle cx="32" cy="32" r="28" stroke="currentColor" strokeWidth="2.5" strokeOpacity="0.4" />
          <path
            d="M14 36l16-6 2-14h4l2 14 12 4v4l-12-2-2 10 4 3v3l-6-2-6 2v-3l4-3-2-10-16 2v-4z"
            fill="currentColor"
          />
        </svg>
        <h1 className="text-xl font-semibold tracking-tight text-slate-50">
          Airport Terminal Manager
        </h1>
        <div className="mt-6 h-1.5 w-full overflow-hidden rounded-full bg-white/15">
          <div
            className="h-full rounded-full bg-amber-400 transition-all duration-200"
            style={{ width: `${Math.min(100, Math.max(8, progress))}%` }}
          />
        </div>
        <p className="mt-2.5 text-[11px] text-slate-300/85">
          Initializing 3D Apron, Weather &amp; Ground Fleet...
        </p>
      </div>
    </div>
  );
};

interface StartScreenOverlayProps {
  hasContinueSave?: boolean;
  onStart: () => void;
  onContinue?: () => void;
  onOpenSettings: () => void;
  onOpenPrivacy: () => void;
}

export const StartScreenOverlay: React.FC<StartScreenOverlayProps> = ({
  hasContinueSave = false,
  onStart,
  onContinue,
  onOpenSettings,
  onOpenPrivacy,
}) => {
  return (
    <div
      data-testid="start-screen"
      className="pointer-events-auto fixed inset-0 z-40 flex flex-col justify-between p-6 sm:p-10 select-none"
      style={{
        background:
          'linear-gradient(108deg, rgba(6,12,26,0.52) 0%, rgba(6,12,26,0.22) 45%, rgba(6,12,26,0.04) 72%, rgba(6,12,26,0.0) 100%)',
      }}
    >
      <div className="flex items-center justify-end">
        <span
          data-testid="start-branding"
          className="apple-glass-btn rounded-full border border-white/25 px-3.5 py-1 text-[11px] font-semibold tracking-widest uppercase text-slate-100/95"
        >
          {DEV_BRANDING}
        </span>
      </div>

      <div className="apple-glass-start-card max-w-md rounded-3xl border border-white/25 p-6 sm:p-8">
        <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-amber-300 drop-shadow-[0_1px_4px_rgba(0,0,0,0.5)]">
          Global Aviation Operations
        </p>
        <h1 className="mt-1.5 text-4xl sm:text-5xl font-extrabold tracking-tight text-white drop-shadow-[0_4px_18px_rgba(0,0,0,0.55)] leading-[1.03]">
          Airport Terminal
          <span className="block text-amber-400">Manager</span>
        </h1>

        <div className="mt-6 flex flex-col gap-2.5 sm:max-w-[290px]">
          {hasContinueSave && onContinue ? (
            <>
              <button
                type="button"
                data-start="true"
                data-testid="continue-game-btn"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onContinue();
                }}
                className="inline-flex items-center justify-center gap-2 rounded-2xl bg-amber-400 px-6 py-3 text-sm font-bold text-slate-950 shadow-[0_8px_28px_rgba(251,191,36,0.35)] transition-all hover:bg-amber-300 active:scale-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white"
              >
                <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                <span>Continue Shift</span>
              </button>
              <button
                type="button"
                data-testid="start-game-btn"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onStart();
                }}
                className="apple-glass-btn inline-flex items-center justify-center gap-2 rounded-2xl border border-white/25 px-6 py-2.5 text-xs font-semibold text-slate-100 transition-colors hover:border-amber-300/60 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-white"
              >
                <span>New / Replay Intro</span>
              </button>
            </>
          ) : (
            <button
              type="button"
              data-start="true"
              data-testid="start-game-btn"
              onClick={(e) => {
                e.currentTarget.blur();
                onStart();
              }}
              className="inline-flex items-center justify-center gap-2 rounded-2xl bg-amber-400 px-6 py-3 text-sm font-bold text-slate-950 shadow-[0_8px_28px_rgba(251,191,36,0.35)] transition-all hover:bg-amber-300 active:scale-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white"
            >
              <Play className="h-4 w-4 fill-current" aria-hidden="true" />
              <span>Start Game</span>
            </button>
          )}

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              data-testid="open-settings-from-start"
              onClick={onOpenSettings}
              className="apple-glass-btn inline-flex items-center justify-center gap-1.5 rounded-2xl border border-white/25 px-3 py-2 text-xs font-semibold text-slate-100 transition-colors hover:border-white/50 hover:text-white"
            >
              <Sliders className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Settings</span>
            </button>

            <button
              type="button"
              data-testid="open-privacy-from-start"
              onClick={onOpenPrivacy}
              className="apple-glass-btn inline-flex items-center justify-center gap-1.5 rounded-2xl border border-white/25 px-3 py-2 text-xs font-semibold text-slate-100 transition-colors hover:border-white/50 hover:text-white"
            >
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-300" aria-hidden="true" />
              <span>Privacy Policy</span>
            </button>
          </div>
        </div>
      </div>

      <div />
    </div>
  );
};

interface PauseMenuModalProps {
  initialTab?: 'audio' | 'settings' | 'hud' | 'privacy';
  mixer: AudioMixerSettings;
  quality: GraphicsQuality;
  fpsTarget?: 30 | 60;
  cameraSensitivity?: number;
  onChangeMixer: (next: AudioMixerSettings) => void;
  onChangeQuality: (q: GraphicsQuality) => void;
  onChangeFpsTarget?: (fps: 30 | 60) => void;
  onChangeCameraSensitivity?: (next: number) => void;
  onOpenHudCustomizer?: () => void;
  onResume: () => void;
  onClose: () => void;
}

const MIXER_ROWS: Array<{ key: keyof AudioMixerSettings; label: string; desc: string }> = [
  { key: 'music', label: 'Background Music', desc: 'Cold-weather ambient pad & piano loop' },
  { key: 'vehicleEngines', label: 'Vehicle Engines', desc: 'Drivetrain, reverse beeper & horn' },
  { key: 'aircraftEngines', label: 'Aircraft Engines', desc: 'Jet wash & 400Hz GPU hum' },
  { key: 'announcements', label: 'Airport Announcements', desc: 'Terminal PA boarding chimes' },
  { key: 'weatherAmbience', label: 'Weather Ambience', desc: 'Snowstorm wind & rain' },
  { key: 'uiSounds', label: 'UI Sounds', desc: 'Turnaround chimes & hitch clicks' },
];

export const PauseMenuModal: React.FC<PauseMenuModalProps> = ({
  initialTab = 'audio',
  mixer,
  quality,
  fpsTarget = 60,
  cameraSensitivity = 1.0,
  onChangeMixer,
  onChangeQuality,
  onChangeFpsTarget,
  onChangeCameraSensitivity,
  onOpenHudCustomizer,
  onResume,
  onClose,
}) => {
  const [tab, setTab] = useState<'audio' | 'settings' | 'hud' | 'privacy'>(initialTab);

  return (
    <div
      role="dialog"
      aria-label="Game pause menu"
      data-testid="pause-menu-modal"
      className="apple-glass-backdrop pointer-events-auto fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4"
    >
      <div className="apple-glass-modal w-full max-w-lg max-h-[92vh] overflow-y-auto rounded-3xl border border-white/25 p-4 sm:p-5 text-slate-100">
        <div className="flex items-center justify-between border-b border-white/15 pb-3">
          <div>
            <h2 className="text-base font-bold text-white">Paused · Airport Terminal Manager</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close pause menu"
            data-testid="close-pause-menu"
            className="apple-glass-btn flex h-8 w-8 items-center justify-center rounded-xl border border-white/20 text-slate-200 hover:text-white"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Tabs */}
        <div className="mt-3 flex flex-wrap gap-1.5">
          {(
            [
              { id: 'audio', label: 'Audio Mixer', icon: Volume2 },
              { id: 'settings', label: 'Performance', icon: Sliders },
              { id: 'hud', label: 'HUD', icon: Move },
              { id: 'privacy', label: 'Privacy Policy', icon: ShieldCheck },
            ] as const
          ).map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              data-testid={`pause-tab-${id}`}
              onClick={() => setTab(id)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors ${
                tab === id
                  ? 'bg-amber-400 text-slate-950 shadow-md'
                  : 'apple-glass-btn border border-white/15 text-slate-200 hover:text-white'
              }`}
            >
              <Icon className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{label}</span>
            </button>
          ))}
        </div>

        <div className="mt-3 sm:mt-4 min-h-[150px] sm:min-h-[210px]">
          {tab === 'audio' && (
            <div className="space-y-3" data-testid="audio-mixer-panel">
              {MIXER_ROWS.map((row) => (
                <div key={row.key} className="flex flex-col gap-1">
                  <div className="flex items-center justify-between text-xs">
                    <label htmlFor={`vol-${row.key}`} className="font-medium text-slate-100">
                      {row.label}
                      <span className="ml-2 text-[10px] font-normal text-slate-400">
                        {row.desc}
                      </span>
                    </label>
                    <span className="font-mono-tabular text-[11px] font-semibold text-amber-300">
                      {Math.round(mixer[row.key] * 100)}%
                    </span>
                  </div>
                  <input
                    id={`vol-${row.key}`}
                    data-testid={`slider-${row.key}`}
                    type="range"
                    min={0}
                    max={1}
                    step={0.02}
                    value={mixer[row.key]}
                    onChange={(e) =>
                      onChangeMixer({
                        ...mixer,
                        [row.key]: Number(e.target.value),
                      })
                    }
                    className="h-1.5 w-full cursor-pointer appearance-none rounded-lg bg-white/15 accent-amber-400"
                  />
                </div>
              ))}
            </div>
          )}

          {tab === 'settings' && (
            <div className="space-y-4" data-testid="graphics-settings-panel">
              <div>
                <h3 className="text-xs font-semibold text-slate-200">
                  Mobile Graphics Quality (Target 30+ FPS)
                </h3>
                <p className="mt-0.5 text-[11px] text-slate-400">
                  Adjust pixel ratio, dynamic shadow fidelity, and snow particle density.
                </p>
                <div className="mt-2.5 grid grid-cols-3 gap-2">
                  {(['low', 'medium', 'high'] as GraphicsQuality[]).map((q) => (
                    <button
                      key={q}
                      type="button"
                      data-testid={`quality-${q}`}
                      onClick={() => onChangeQuality(q)}
                      className={`rounded-lg border px-3 py-2 text-xs font-semibold uppercase tracking-wide transition-colors ${
                        quality === q
                          ? 'border-amber-400 bg-amber-400/20 text-amber-200'
                          : 'border-white/15 bg-white/5 text-slate-300 hover:bg-white/10'
                      }`}
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>
              {onChangeFpsTarget && (
                <div className="apple-glass-panel rounded-2xl border border-white/15 p-3">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-200">Frame Rate Target</span>
                    <span className="font-mono-tabular text-[11px] font-bold text-amber-300">
                      {fpsTarget} FPS
                    </span>
                  </div>
                  <p className="mt-0.5 text-[10px] text-slate-300/80">
                    Use 30 FPS for steady battery-friendly performance on Android or 60 FPS on desktop.
                  </p>
                  <div className="mt-2 grid grid-cols-2 gap-2">
                    {([30, 60] as Array<30 | 60>).map((fps) => (
                      <button
                        key={fps}
                        type="button"
                        data-testid={`fps-target-${fps}`}
                        onClick={() => onChangeFpsTarget(fps)}
                        className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors ${
                          fpsTarget === fps
                            ? 'border-amber-400 bg-amber-400/20 text-amber-200'
                            : 'border-white/15 bg-white/5 text-slate-300 hover:bg-white/12'
                        }`}
                      >
                        {fps === 30 ? '30 FPS · Stable' : '60 FPS · High'}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              {onChangeCameraSensitivity && (
                <div className="apple-glass-panel rounded-2xl border border-white/15 p-3">
                  <div className="flex items-center justify-between text-xs">
                    <label htmlFor="slider-cam-sens" className="font-semibold text-slate-200">
                      Camera Sensitivity
                    </label>
                    <span className="font-mono-tabular text-[11px] font-bold text-amber-300">
                      {cameraSensitivity.toFixed(1)}x
                    </span>
                  </div>
                  <input
                    id="slider-cam-sens"
                    data-testid="slider-camera-sensitivity"
                    type="range"
                    min={0.3}
                    max={2.0}
                    step={0.1}
                    value={cameraSensitivity}
                    onChange={(e) => onChangeCameraSensitivity(Number(e.target.value))}
                    className="mt-2 h-1.5 w-full cursor-pointer appearance-none rounded-lg bg-white/15 accent-amber-400"
                  />
                  <p className="mt-1 text-[10px] text-slate-300/80">
                    Controls mouse look, touch drag, and orbit camera rotation speed.
                  </p>
                </div>
              )}
              <div className="apple-glass-panel rounded-2xl border border-white/15 p-3 text-[11px] text-slate-200/90">
                All progress — unlocked countries &amp; airports, money/XP, vehicle upgrades, fuel/health, flight schedules, weather, camera sensitivity, and audio settings — saves automatically on your device.
              </div>
            </div>
          )}

          {tab === 'hud' && (
            <div className="space-y-4" data-testid="hud-settings-panel">
              <div className="apple-glass-panel rounded-2xl border border-amber-400/30 p-4 text-center">
                <Move className="mx-auto h-8 w-8 text-amber-400" aria-hidden="true" />
                <h3 className="mt-2 text-sm font-bold text-white">Custom Controls HUD</h3>
                <p className="mt-1 text-xs text-slate-200/90">
                  Drag your Joystick, RUN, JUMP, and ACT buttons anywhere on screen, resize them, and change their transparency — just like your favorite mobile games.
                </p>
                {onOpenHudCustomizer && (
                  <button
                    type="button"
                    data-testid="open-hud-customizer-btn"
                    onClick={onOpenHudCustomizer}
                    className="mt-4 inline-flex items-center gap-2 rounded-xl bg-amber-400 px-5 py-2.5 text-xs font-bold text-slate-950 shadow-lg hover:bg-amber-300"
                  >
                    <Move className="h-4 w-4" aria-hidden="true" />
                    <span>Customize HUD Layout</span>
                  </button>
                )}
              </div>
            </div>
          )}

          {tab === 'privacy' && (
            <div
              data-testid="privacy-policy-panel"
              className="space-y-2.5 text-left"
            >
              <div className="apple-glass-panel rounded-2xl border border-emerald-400/25 p-3.5">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="h-5 w-5 shrink-0 text-emerald-300" aria-hidden="true" />
                  <div>
                    <h3 className="text-sm font-bold text-white">Privacy &amp; Data Policy</h3>
                    <p className="text-[10.5px] text-slate-300/80">
                      Airport Terminal Manager · Last updated December 2026
                    </p>
                  </div>
                </div>
              </div>

              <div className="apple-glass-panel space-y-2.5 rounded-2xl border border-white/15 p-3.5 text-[11.5px] leading-relaxed text-slate-200">
                <div>
                  <h4 className="font-semibold text-white">1. Local Storage Only</h4>
                  <p className="mt-0.5 text-slate-300/90">
                    Your manager name, avatar appearance, unlocked airports and airlines, fleet upgrades, balance, XP, flight history, audio volumes, graphics quality, and HUD layout are stored strictly on your own device using local browser/app storage.
                  </p>
                </div>

                <div>
                  <h4 className="font-semibold text-white">2. No Personal Data Collection</h4>
                  <p className="mt-0.5 text-slate-300/90">
                    We do not collect, transmit, or sell personal information such as your email, phone number, contacts, photos, camera, microphone, or precise GPS location. No login or account registration is required to play.
                  </p>
                </div>

                <div>
                  <h4 className="font-semibold text-white">3. No Third-Party Ads or Tracking</h4>
                  <p className="mt-0.5 text-slate-300/90">
                    Airport Terminal Manager does not share gameplay data with third-party advertisers, data brokers, or cross-app tracking SDKs.
                  </p>
                </div>

                <div>
                  <h4 className="font-semibold text-white">4. Managing Your Data</h4>
                  <p className="mt-0.5 text-slate-300/90">
                    You have full control over your saved game data. Clearing your browser site data or uninstalling/resetting the app permanently deletes all locally saved progress and profile settings.
                  </p>
                </div>

                <div>
                  <h4 className="font-semibold text-white">5. Children&apos;s Privacy &amp; Updates</h4>
                  <p className="mt-0.5 text-slate-300/90">
                    The game is safe for all ages with zero social chat or public sharing features. Any future updates to this policy will be posted directly inside Settings → Privacy Policy.
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="mt-3 sm:mt-5 flex justify-end gap-2 border-t border-white/10 pt-2.5 sm:pt-3">
          <button
            type="button"
            data-testid="resume-game-btn"
            onClick={onResume}
            className="inline-flex items-center gap-1.5 rounded-lg bg-amber-400 px-5 py-2 text-xs font-bold text-slate-950 hover:bg-amber-300"
          >
            <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
            <span>Resume Shift</span>
          </button>
        </div>
      </div>
    </div>
  );
};
