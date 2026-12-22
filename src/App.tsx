import { useCallback, useEffect, useRef, useState } from 'react';
import { AirlineFleetModal } from './components/AirlineFleetModal';
import { AirportBoardsModal } from './components/AirportBoardsModal';
import { ApronHud } from './components/ApronHud';
import { HudCustomizerModal } from './components/HudCustomizerModal';
import { HudLayoutConfig, loadHudLayout, saveHudLayout } from './sim/hudLayout';
import {
  ApronViewport,
  ExtendedServiceKey,
  TugTelemetry,
  ViewportImperativeApi,
} from './components/ApronViewport';
import { CinematicIntroOverlay } from './components/CinematicIntroOverlay';
import {
  LoadingScreenOverlay,
  PauseMenuModal,
  StartScreenOverlay,
} from './components/GameShellModals';
import { MissionRatingModal } from './components/MissionRatingModal';
import { VirtualControlState } from './components/MobileTouchControls';
import {
  CharacterCreationModal,
  PlayerProfileModal,
} from './components/PlayerProfileModals';
import { TutorialModal } from './components/TutorialModal';
import { VehicleControlActions, VehicleTelemetryFull } from './components/VehicleDashboard';
import { FleetAndCrewModal } from './components/FleetAndCrewModal';
import { WorldMapModal } from './components/WorldMapModal';
import { AudioMixerSettings } from './audio/audioSettings';
import {
  calculateTurnaroundRating,
  evaluateAchievements,
  evaluateDailyChallenges,
  TurnaroundScorecard,
} from './sim/missionRating';
import {
  applyAirportSwitch,
  ApronSimulationState,
  CameraPresetId,
  createInitialSimulationState,
  resetStandDepartureTimer,
  swapStandAircraftType,
  TimeOfDayId,
  triggerStandPushback,
  WeatherId,
} from './sim/apronSimulation';
import { AirlineId, canUnlockAirline, formatCurrency } from './sim/airlineRegistry';
import { getSingleRunwayOwner } from './sim/runwayAtcLogic';
import { CameraMode, WorldInteractionTarget } from './sim/firstPerson';
import {
  assignMissionStand,
  awardKarbalaShuttleBonus,
  awardRunwayClearingBonus,
  CareerState,
  createInitialCareerState,
  getRankForXp,
  MissionStepKey,
  saveCareerState,
  syncCareerWithSim,
  unlockAirport,
} from './sim/groundOpsMissions';
import {
  buildSaveSnapshotFromRuntime,
  createDefaultPlayerProfile,
  createDefaultPlayerStats,
  GraphicsQuality,
  hasSavedProgress,
  loadSaveDataV2,
  persistSaveDataV2,
  PlayerProfile,
  PlayerStats,
  SaveDataV2,
} from './sim/saveSystem';
import {
  createDefaultFleetState,
  AircraftCatalogEntry,
  FleetItemCatalogEntry,
  FleetProgressionState,
} from './sim/fleetAndCrew';
import {
  AirportDefinition,
  getCountryUnlockProgress,
  isCountryUnlocked,
  SeasonId,
} from './sim/worldAirports';

type AppPhase = 'loading' | 'title' | 'intro' | 'playing';
type PauseTab = 'audio' | 'settings' | 'privacy';

function checkAutostartParam(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return new URLSearchParams(window.location.search).get('autostart') === '1';
  } catch {
    return false;
  }
}

export default function App() {
  const [initialBoot] = useState<{
    save: SaveDataV2;
    sim: ApronSimulationState;
    career: CareerState;
    autostart: boolean;
  }>(() => {
    const save = loadSaveDataV2();
    let sim = createInitialSimulationState();
    const targetAirport = save.career.currentAirportId || 'delhi';
    if (targetAirport !== sim.currentAirportId || save.world.season !== sim.season) {
      sim = applyAirportSwitch(sim, targetAirport, save.world.season);
    }
    sim = {
      ...sim,
      weather: save.world.weather || sim.weather,
      dayHour: Number.isFinite(save.world.dayHour) ? save.world.dayHour : sim.dayHour,
      dayCycleAuto: Boolean(save.world.dayCycleAuto),
    };
    const baseCareer = createInitialCareerState();
    const rank = getRankForXp(save.career.xp);
    const career: CareerState = {
      ...baseCareer,
      money: save.career.money,
      xp: save.career.xp,
      level: rank.level,
      rankTitle: rank.rankTitle,
      completedTurnarounds: save.career.completedTurnarounds,
      currentAirportId: targetAirport,
      unlockedAirportIds: [...save.career.unlockedAirportIds],
      lastRewardEvent: null,
    };
    return { save, sim, career, autostart: checkAutostartParam() };
  });

  const saveRef = useRef<SaveDataV2>(initialBoot.save);
  const [simState, setSimState] = useState<ApronSimulationState>(initialBoot.sim);
  const simStateRef = useRef<ApronSimulationState>(initialBoot.sim);
  simStateRef.current = simState;

  const [career, setCareer] = useState<CareerState>(initialBoot.career);
  const careerRef = useRef<CareerState>(career);
  careerRef.current = career;

  const [fleet, setFleet] = useState<FleetProgressionState>(
    () => initialBoot.save.fleet ?? createDefaultFleetState(),
  );
  const fleetRef = useRef<FleetProgressionState>(fleet);
  fleetRef.current = fleet;

  const [appPhase, setAppPhase] = useState<AppPhase>(() =>
    initialBoot.autostart ? 'playing' : 'loading',
  );
  const [loadProgress, setLoadProgress] = useState<number>(initialBoot.autostart ? 100 : 18);
  const [pauseModalOpen, setPauseModalOpen] = useState(false);
  const [pauseTab, setPauseTab] = useState<PauseTab>('audio');

  const [audioMixer, setAudioMixer] = useState<AudioMixerSettings>(initialBoot.save.settings.audio);
  const [graphicsQuality, setGraphicsQuality] = useState<GraphicsQuality>(
    initialBoot.save.settings.graphicsQuality,
  );
  const [fpsTarget, setFpsTarget] = useState<30 | 60>(() => {
    if (initialBoot.save.settings.fpsTarget === 30 || initialBoot.save.settings.fpsTarget === 60) {
      return initialBoot.save.settings.fpsTarget;
    }
    if (typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches) {
      return 30;
    }
    return 60;
  });
  const [cameraSensitivity, setCameraSensitivity] = useState<number>(
    initialBoot.save.settings.cameraSensitivity ?? 1.0,
  );
  const [showTutorial, setShowTutorial] = useState<boolean>(false);
  const [hudLayout, setHudLayout] = useState<HudLayoutConfig>(() => loadHudLayout());
  const [showHudCustomizer, setShowHudCustomizer] = useState<boolean>(false);
  const [muted, setMuted] = useState<boolean>(initialBoot.save.settings.muted);
  const [touchControlsEnabled, setTouchControlsEnabled] = useState<boolean>(() => {
    if (initialBoot.save.settings.touchControls !== null) {
      return initialBoot.save.settings.touchControls;
    }
    if (typeof window === 'undefined') return false;
    return (
      window.matchMedia?.('(pointer: coarse)').matches ||
      window.innerHeight <= 520
    );
  });

  const [cameraMode, setCameraMode] = useState<CameraMode>('orbit');
  const [activeTarget, setActiveTarget] = useState<WorldInteractionTarget | null>(null);
  const [tugTelemetry, setTugTelemetry] = useState<TugTelemetry>({
    speedKmh: 0,
    gear: 'N',
    braking: false,
  });
  const [vehicleTelemetry, setVehicleTelemetry] = useState<VehicleTelemetryFull | null>(null);
  const [vehicleActions, setVehicleActions] = useState<VehicleControlActions | undefined>(undefined);
  const [interactionFeedback, setInteractionFeedback] = useState<string | null>(null);

  const [showWorldMap, setShowWorldMap] = useState(false);
  const [showFlightBoard, setShowFlightBoard] = useState(false);
  const [showAirlineFleet, setShowAirlineFleet] = useState(false);
  const [selectedFleetAircraftId, setSelectedFleetAircraftId] = useState<string | null>(null);
  const [mapSelectedAircraftId, setMapSelectedAircraftId] = useState<string | null>(null);
  const [showFleetCrew, setShowFleetCrew] = useState(false);
  const [showChallengesModal, setShowChallengesModal] = useState(false);
  const [challengesTab, setChallengesTab] = useState<'scorecard' | 'challenges' | 'achievements'>('challenges');
  const [introShotIndex, setIntroShotIndex] = useState(0);
  const [introProgress, setIntroProgress] = useState(0);
  const [reputation, setReputation] = useState(initialBoot.save.career.reputation);
  const [completedChallengeIds, setCompletedChallengeIds] = useState<string[]>(
    initialBoot.save.career.completedChallengeIds,
  );
  const [unlockedAchievementIds, setUnlockedAchievementIds] = useState<string[]>(
    initialBoot.save.career.achievements,
  );
  const [latestScorecard, setLatestScorecard] = useState<TurnaroundScorecard | null>(null);
  const [hasContinueSave, setHasContinueSave] = useState<boolean>(() =>
    hasSavedProgress(initialBoot.save),
  );
  const [playerProfile, setPlayerProfile] = useState<PlayerProfile>(
    () => initialBoot.save.profile ?? createDefaultPlayerProfile(),
  );
  const playerProfileRef = useRef<PlayerProfile>(playerProfile);
  playerProfileRef.current = playerProfile;

  const [playerStats, setPlayerStats] = useState<PlayerStats>(
    () => initialBoot.save.stats ?? createDefaultPlayerStats(),
  );
  const playerStatsRef = useRef<PlayerStats>(playerStats);
  playerStatsRef.current = playerStats;

  const [showCharacterSetup, setShowCharacterSetup] = useState<boolean>(false);
  const [showProfileModal, setShowProfileModal] = useState<boolean>(false);
  const pendingEnterAfterSetupRef = useRef<boolean>(false);
  const apiRef = useRef<ViewportImperativeApi | null>(null);
  const rewardTimerRef = useRef<number>(0);
  const lastPersistRef = useRef<number>(0);
  const turnaroundStartMsRef = useRef<number>(Date.now());
  const safetyIncidentsRef = useRef<number>(0);
  const deiceCompletedThisTurnaroundRef = useRef<boolean>(false);

  const persistSnapshot = useCallback(
    (
      nextCareer: CareerState,
      nextSim: ApronSimulationState,
      settingsOverrides?: Partial<SaveDataV2['settings']>,
      force = false,
    ) => {
      const now = Date.now();
      if (!force && now - lastPersistRef.current < 4000) return;
      lastPersistRef.current = now;
      const updated = buildSaveSnapshotFromRuntime(saveRef.current, nextCareer, nextSim, settingsOverrides);
      saveRef.current = updated;
      persistSaveDataV2(updated);
      saveCareerState(nextCareer);
    },
    [],
  );

  // Brief loading bar sequence before presenting the live-world start screen
  useEffect(() => {
    if (appPhase !== 'loading') return;
    const t1 = window.setTimeout(() => setLoadProgress(56), 140);
    const t2 = window.setTimeout(() => setLoadProgress(88), 320);
    const t3 = window.setTimeout(() => {
      setLoadProgress(100);
      setAppPhase('title');
    }, 560);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
    };
  }, [appPhase]);

  // Sync body state attribute for accessibility/diagnostics
  useEffect(() => {
    document.body.dataset.state =
      appPhase === 'playing' ? (pauseModalOpen ? 'paused' : 'playing') : appPhase;
  }, [appPhase, pauseModalOpen]);

  // Global keyboard shortcuts for Start (Enter/Space) and Pause (Escape)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (appPhase === 'title' && !pauseModalOpen && !showCharacterSetup) {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          if (!playerProfileRef.current.completed) {
            pendingEnterAfterSetupRef.current = true;
            setShowCharacterSetup(true);
          } else if (!saveRef.current.career.introSeen) {
            setIntroShotIndex(0);
            setIntroProgress(0);
            setAppPhase('intro');
          } else {
            turnaroundStartMsRef.current = Date.now();
            setAppPhase('playing');
          }
        }
      } else if (e.key === 'Escape') {
        if (showProfileModal) {
          setShowProfileModal(false);
        } else if (showTutorial) {
          setShowTutorial(false);
        } else if (showAirlineFleet) {
          setShowAirlineFleet(false);
        } else if (showFleetCrew) {
          setShowFleetCrew(false);
        } else if (showWorldMap) {
          setShowWorldMap(false);
        } else if (showFlightBoard) {
          setShowFlightBoard(false);
        } else if (showChallengesModal) {
          setShowChallengesModal(false);
        } else if (pauseModalOpen) {
          setPauseModalOpen(false);
        } else if (appPhase === 'playing') {
          setPauseTab('audio');
          setPauseModalOpen(true);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [appPhase, pauseModalOpen, showCharacterSetup, showProfileModal, showTutorial, showAirlineFleet, showFleetCrew, showWorldMap, showFlightBoard, showChallengesModal]);

  useEffect(() => {
    return () => {
      window.clearTimeout(rewardTimerRef.current);
    };
  }, []);

  const showTransientFeedback = useCallback((msg: string) => {
    window.clearTimeout(rewardTimerRef.current);
    setInteractionFeedback(msg);
    const duration = /ATC|Warning|Hold/i.test(msg) ? 4800 : 3000;
    rewardTimerRef.current = window.setTimeout(() => {
      setInteractionFeedback(null);
    }, duration);
  }, []);

  const handleBindApi = useCallback((api: ViewportImperativeApi) => {
    apiRef.current = api;
    setVehicleActions(api.vehicleActions);
    api.setMuted(muted);
  }, [muted]);

  const handleSimSnapshot = useCallback(
    (nextSim: ApronSimulationState) => {
      setSimState(nextSim);
      simStateRef.current = nextSim;

      const synced = syncCareerWithSim(careerRef.current, nextSim);
      if (synced.career !== careerRef.current) {
        const completedTurnaround =
          synced.career.completedTurnarounds > careerRef.current.completedTurnarounds;
        careerRef.current = synced.career;
        setCareer(synced.career);
        persistSnapshot(synced.career, nextSim, undefined, true);

        if (completedTurnaround) {
          apiRef.current?.playAudioCue('complete');
          const elapsedSec = Math.max(25, Math.round((Date.now() - turnaroundStartMsRef.current) / 1000));
          const healthPct = apiRef.current?.getAverageVehicleHealth() ?? 96;
          const scoreInput = {
            elapsedSec,
            targetSec: 180,
            safetyIncidents: safetyIncidentsRef.current,
            vehicleHealthPct: healthPct,
            servicesCompleted: 5,
            servicesTotal: 5,
            deIceCompleted: deiceCompletedThisTurnaroundRef.current,
          };
          const scorecard = calculateTurnaroundRating(scoreInput);
          const newlyCompletedCh = evaluateDailyChallenges(
            scoreInput,
            scorecard,
            saveRef.current.career.completedChallengeIds,
          );
          const nextRep = saveRef.current.career.reputation + scorecard.reputationAward + newlyCompletedCh.length * 15;
          const nextChallengeIds = Array.from(
            new Set([...saveRef.current.career.completedChallengeIds, ...newlyCompletedCh]),
          );
          const newlyAchieved = evaluateAchievements({
            completedTurnarounds: synced.career.completedTurnarounds,
            latestGrade: scorecard.grade,
            safetyIncidents: safetyIncidentsRef.current,
            vehicleHealthPct: healthPct,
            unlockedAirportCount: synced.career.unlockedAirportIds.length,
            reputation: nextRep,
            deIceCompleted: deiceCompletedThisTurnaroundRef.current,
            existingIds: saveRef.current.career.achievements,
          });
          const nextAchievements = Array.from(
            new Set([...saveRef.current.career.achievements, ...newlyAchieved]),
          );

          // Apply bonus money and persist meta-progression
          const bonusCareer: CareerState = {
            ...synced.career,
            money: synced.career.money + scorecard.bonusMoney,
          };
          careerRef.current = bonusCareer;
          setCareer(bonusCareer);
          setLatestScorecard(scorecard);
          setReputation(nextRep);
          setCompletedChallengeIds(nextChallengeIds);
          setUnlockedAchievementIds(nextAchievements);
          setChallengesTab('scorecard');
          setShowChallengesModal(true);

          saveRef.current = {
            ...saveRef.current,
            career: {
              ...saveRef.current.career,
              reputation: nextRep,
              completedChallengeIds: nextChallengeIds,
              achievements: nextAchievements,
            },
          };
          persistSnapshot(bonusCareer, nextSim, undefined, true);
          turnaroundStartMsRef.current = Date.now();
          safetyIncidentsRef.current = 0;
          deiceCompletedThisTurnaroundRef.current = false;
        } else {
          apiRef.current?.playAudioCue('step');
        }

        if (synced.career.lastRewardEvent) {
          const ev = synced.career.lastRewardEvent;
          if (ev.money > 0) {
            const wasLateTurnaround = /Late/i.test(ev.label);
            const wasOnTimeTurnaround = /On-Time Turnaround/i.test(ev.label);
            const prevStats = playerStatsRef.current;
            const nextStats: PlayerStats = {
              onTimeDepartures: prevStats.onTimeDepartures + (wasOnTimeTurnaround ? 1 : 0),
              lateDepartures: prevStats.lateDepartures + (wasLateTurnaround ? 1 : 0),
              totalEarnedMoney: prevStats.totalEarnedMoney + ev.money,
              ratingPct: wasLateTurnaround
                ? Math.max(40, prevStats.ratingPct - 4)
                : wasOnTimeTurnaround
                  ? Math.min(100, prevStats.ratingPct + 2)
                  : prevStats.ratingPct,
            };
            playerStatsRef.current = nextStats;
            setPlayerStats(nextStats);
            saveRef.current = { ...saveRef.current, stats: nextStats };
            persistSnapshot(synced.career, nextSim, undefined, true);
          }
          showTransientFeedback(`${ev.label} · +${formatCurrency(ev.money)} · +${ev.xp} XP`);
        }

        if (synced.nextStandId) {
          const nextId = synced.nextStandId;
          apiRef.current?.syncExternalState((prev) => assignMissionStand(prev, nextId));
        }
      } else {
        persistSnapshot(careerRef.current, nextSim, undefined, false);
      }
    },
    [persistSnapshot, showTransientFeedback],
  );

  const isStandIdUnlocked = useCallback((standId: '301' | '302' | '303' | '304') => {
    const idx = ['301', '302', '303', '304'].indexOf(standId);
    return idx >= 0 && idx < Math.max(1, fleetRef.current.unlockedPlaneCount);
  }, []);

  const handleSelectCamera = useCallback((preset: CameraPresetId) => {
    if (preset === 'stand301' || preset === 'stand302' || preset === 'stand303' || preset === 'stand304') {
      const standId = preset.slice(5) as '301' | '302' | '303' | '304';
      if (!isStandIdUnlocked(standId)) {
        showTransientFeedback(`Stand ${standId} is locked — unlock it in Fleet first!`);
        return;
      }
      apiRef.current?.setCameraPreset(preset);
      apiRef.current?.syncExternalState((prev) => ({
        ...prev,
        selectedStandId: standId,
        missionStandId: standId,
      }));
      return;
    }
    apiRef.current?.setCameraPreset(preset);
  }, [isStandIdUnlocked, showTransientFeedback]);

  const handleSetCameraMode = useCallback((mode: CameraMode) => {
    apiRef.current?.setCameraMode(mode);
  }, []);

  const handleInteract = useCallback(() => {
    apiRef.current?.triggerInteraction();
  }, []);

  const handleMissionStepAction = useCallback((step: MissionStepKey) => {
    const targetStand = simStateRef.current.selectedStandId;
    if (!isStandIdUnlocked(targetStand)) {
      showTransientFeedback(`Stand ${targetStand} is locked — unlock it in Fleet first!`);
      return;
    }
    apiRef.current?.performMissionAction(step, targetStand);
  }, [isStandIdUnlocked, showTransientFeedback]);

  const handleSelectTimeOfDay = useCallback((mode: TimeOfDayId) => {
    apiRef.current?.setTimeOfDay(mode);
  }, []);

  const handleToggleDayCycleAuto = useCallback(() => {
    apiRef.current?.toggleDayCycleAuto();
  }, []);

  const handleSelectWeather = useCallback((weather: WeatherId) => {
    apiRef.current?.setWeather(weather);
  }, []);

  const handleToggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      apiRef.current?.setMuted(next);
      persistSnapshot(careerRef.current, simStateRef.current, { muted: next }, true);
      return next;
    });
  }, [persistSnapshot]);

  const handleChangeMixer = useCallback(
    (next: AudioMixerSettings) => {
      setAudioMixer(next);
      apiRef.current?.setAudioMixer(next);
      persistSnapshot(careerRef.current, simStateRef.current, { audio: next }, true);
    },
    [persistSnapshot],
  );

  const handleChangeQuality = useCallback(
    (q: GraphicsQuality) => {
      setGraphicsQuality(q);
      apiRef.current?.setGraphicsQuality(q);
      persistSnapshot(careerRef.current, simStateRef.current, { graphicsQuality: q }, true);
    },
    [persistSnapshot],
  );

  const handleChangeFpsTarget = useCallback(
    (fps: 30 | 60) => {
      setFpsTarget(fps);
      apiRef.current?.setFpsTarget(fps);
      persistSnapshot(careerRef.current, simStateRef.current, { fpsTarget: fps }, true);
    },
    [persistSnapshot],
  );

  const handleChangeCameraSensitivity = useCallback(
    (next: number) => {
      const clamped = Math.max(0.3, Math.min(2.0, next));
      setCameraSensitivity(clamped);
      apiRef.current?.setCameraSensitivity(clamped);
      persistSnapshot(careerRef.current, simStateRef.current, { cameraSensitivity: clamped }, true);
    },
    [persistSnapshot],
  );

  const handleCloseTutorial = useCallback(() => {
    setShowTutorial(false);
    saveRef.current = {
      ...saveRef.current,
      career: { ...saveRef.current.career, tutorialSeen: true },
    };
    persistSnapshot(careerRef.current, simStateRef.current, undefined, true);
  }, [persistSnapshot]);

  const handleToggleTouchControls = useCallback(() => {
    setTouchControlsEnabled((prev) => {
      const next = !prev;
      persistSnapshot(careerRef.current, simStateRef.current, { touchControls: next }, true);
      return next;
    });
  }, [persistSnapshot]);

  const handleVirtualInput = useCallback((input: VirtualControlState) => {
    apiRef.current?.setVirtualInput(input);
  }, []);

  const handleTogglePause = useCallback(() => {
    apiRef.current?.syncExternalState((prev) => ({
      ...prev,
      paused: !prev.paused,
    }));
  }, []);

  const handleOpenPause = useCallback(() => {
    setPauseTab('audio');
    setPauseModalOpen(true);
  }, []);

  const handleOpenPrivacyFromStart = useCallback(() => {
    setPauseTab('privacy');
    setPauseModalOpen(true);
  }, []);

  const handleOpenSettingsFromStart = useCallback(() => {
    setPauseTab('settings');
    setPauseModalOpen(true);
  }, []);

  const handleFinishIntro = useCallback(() => {
    saveRef.current = {
      ...saveRef.current,
      career: { ...saveRef.current.career, introSeen: true },
    };
    setHasContinueSave(true);
    persistSnapshot(careerRef.current, simStateRef.current, undefined, true);
    turnaroundStartMsRef.current = Date.now();
    setAppPhase('playing');
    if (!saveRef.current.career.tutorialSeen) {
      setShowTutorial(true);
    }
    apiRef.current?.finishIntroToFirstPerson();
  }, [persistSnapshot]);

  const enterAfterProfileSetup = useCallback(() => {
    if (!saveRef.current.career.introSeen) {
      setIntroShotIndex(0);
      setIntroProgress(0);
      setAppPhase('intro');
    } else {
      turnaroundStartMsRef.current = Date.now();
      setAppPhase('playing');
      if (!saveRef.current.career.tutorialSeen) {
        setShowTutorial(true);
      }
    }
  }, []);

  const handleSaveProfile = useCallback(
    (nextProfile: PlayerProfile) => {
      playerProfileRef.current = nextProfile;
      setPlayerProfile(nextProfile);
      saveRef.current = { ...saveRef.current, profile: nextProfile };
      setShowCharacterSetup(false);
      persistSnapshot(careerRef.current, simStateRef.current, undefined, true);
      if (pendingEnterAfterSetupRef.current) {
        pendingEnterAfterSetupRef.current = false;
        enterAfterProfileSetup();
      } else {
        showTransientFeedback(`Profile saved · Welcome, ${nextProfile.name}`);
      }
    },
    [enterAfterProfileSetup, persistSnapshot, showTransientFeedback],
  );

  const handleStartGame = useCallback(() => {
    if (!playerProfileRef.current.completed) {
      pendingEnterAfterSetupRef.current = true;
      setShowCharacterSetup(true);
      return;
    }
    enterAfterProfileSetup();
  }, [enterAfterProfileSetup]);

  const handleContinueGame = useCallback(() => {
    if (!playerProfileRef.current.completed) {
      pendingEnterAfterSetupRef.current = true;
      setShowCharacterSetup(true);
      return;
    }
    turnaroundStartMsRef.current = Date.now();
    setAppPhase('playing');
  }, []);

  const handleSafetyIncident = useCallback(
    (reason: string) => {
      safetyIncidentsRef.current += 1;
      showTransientFeedback(`Safety Incident: ${reason}`);
    },
    [showTransientFeedback],
  );

  const handleToggleSpeed = useCallback(() => {
    apiRef.current?.syncExternalState((prev) => ({
      ...prev,
      speedMultiplier: prev.speedMultiplier === 1 ? 2 : 1,
    }));
  }, []);

  const handleSelectStand = useCallback((standId: '301' | '302' | '303' | '304') => {
    if (!isStandIdUnlocked(standId)) {
      showTransientFeedback(`Stand ${standId} is locked — unlock it in Fleet first!`);
      return;
    }
    const preset = `stand${standId}` as CameraPresetId;
    apiRef.current?.setCameraPreset(preset);
    apiRef.current?.syncExternalState((prev) => ({
      ...prev,
      selectedStandId: standId,
      missionStandId: standId,
    }));
  }, [isStandIdUnlocked, showTransientFeedback]);

  const handleTriggerPushback = useCallback(
    (standId: '301' | '302' | '303' | '304') => {
      if (!isStandIdUnlocked(standId)) {
        showTransientFeedback(`Stand ${standId} is locked — unlock it in Fleet first!`);
        return;
      }
      const curOwner = getSingleRunwayOwner(simStateRef.current.stands);
      if (curOwner !== null && curOwner !== standId) {
        showTransientFeedback(
          `ATC Warning: Stand ${curOwner} is currently taking off / landing — wait until runway clears!`,
        );
        return;
      }
      apiRef.current?.syncExternalState((prev) =>
        triggerStandPushback(prev, standId),
      );
      showTransientFeedback(`Pushback cleared for Stand ${standId}`);
    },
    [isStandIdUnlocked, showTransientFeedback],
  );

  const handleSelectSeason = useCallback((season: SeasonId) => {
    apiRef.current?.setSeason(season);
  }, []);

  const handleExtendedServiceAction = useCallback((step: ExtendedServiceKey) => {
    const targetStand = simStateRef.current.selectedStandId;
    if (!isStandIdUnlocked(targetStand)) {
      showTransientFeedback(`Stand ${targetStand} is locked — unlock it in Fleet first!`);
      return;
    }
    if (step === 'deice') {
      deiceCompletedThisTurnaroundRef.current = true;
    }
    apiRef.current?.performExtendedService(step, targetStand);
  }, [isStandIdUnlocked, showTransientFeedback]);

  const handleLoadAirport = useCallback(
    (airportId: string) => {
      apiRef.current?.switchAirport(airportId);
      const updatedCareer: CareerState = {
        ...careerRef.current,
        currentAirportId: airportId,
      };
      careerRef.current = updatedCareer;
      setCareer(updatedCareer);
      persistSnapshot(updatedCareer, simStateRef.current, undefined, true);
      setShowWorldMap(false);
    },
    [persistSnapshot],
  );

  const handleUnlockAirport = useCallback(
    (airport: AirportDefinition) => {
      const unlockedIds = careerRef.current.unlockedAirportIds;
      if (!isCountryUnlocked(airport.country, unlockedIds)) {
        const progress = getCountryUnlockProgress(airport.country, unlockedIds);
        showTransientFeedback(
          `Unlock all ${progress.requiredPrevCountry ?? 'previous'} airports first (${progress.prevUnlocked}/${progress.prevTotal})`,
        );
        return;
      }
      const res = unlockAirport(careerRef.current, airport.id, airport.unlockCost);
      if (!res.unlocked) {
        showTransientFeedback(`Need ${formatCurrency(airport.unlockCost)} to unlock ${airport.city}`);
        return;
      }
      careerRef.current = res.career;
      setCareer(res.career);
      persistSnapshot(res.career, simStateRef.current, undefined, true);
      apiRef.current?.switchAirport(airport.id);
      apiRef.current?.playAudioCue('complete');
      showTransientFeedback(`Unlocked ${airport.city} (${airport.icao})`);
      setShowWorldMap(false);
    },
    [persistSnapshot, showTransientFeedback],
  );

  const handleBuyFleetItem = useCallback(
    (item: FleetItemCatalogEntry) => {
      if (careerRef.current.money < item.price) {
        showTransientFeedback(`Need ${formatCurrency(item.price)} for ${item.label}`);
        return;
      }
      const cur = fleetRef.current;
      let nextFleet: FleetProgressionState = cur;
      if (item.kind === 'bus') {
        const targetBusCount =
          item.id === 'bus_2' ? 2 : item.id === 'bus_3' ? 3 : item.id === 'bus_4' ? 4 : cur.ownedBusCount + 1;
        if (cur.ownedBusCount >= targetBusCount) return;
        nextFleet = { ...cur, ownedBusCount: Math.min(4, targetBusCount) };
      } else {
        const vId = item.id as FleetProgressionState['ownedVehicles'][number];
        if (cur.ownedVehicles.includes(vId)) return;
        nextFleet = { ...cur, ownedVehicles: [...cur.ownedVehicles, vId] };
      }
      const nextCareer: CareerState = {
        ...careerRef.current,
        money: careerRef.current.money - item.price,
      };
      careerRef.current = nextCareer;
      fleetRef.current = nextFleet;
      saveRef.current = { ...saveRef.current, fleet: nextFleet };
      setCareer(nextCareer);
      setFleet(nextFleet);
      persistSnapshot(nextCareer, simStateRef.current, undefined, true);
      apiRef.current?.playAudioCue('complete');
      showTransientFeedback(`Purchased ${item.label} · -${formatCurrency(item.price)}`);
    },
    [persistSnapshot, showTransientFeedback],
  );

  const handleUnlockPlane = useCallback(
    (slotIndex: number, price: number) => {
      const cur = fleetRef.current;
      if (slotIndex !== cur.unlockedPlaneCount + 1) return;
      if (careerRef.current.money < price) {
        showTransientFeedback(`Need ${formatCurrency(price)} to unlock Stand #${slotIndex}`);
        return;
      }
      const nextFleet: FleetProgressionState = {
        ...cur,
        unlockedPlaneCount: Math.min(5, slotIndex),
      };
      const nextCareer: CareerState = {
        ...careerRef.current,
        money: careerRef.current.money - price,
      };
      careerRef.current = nextCareer;
      fleetRef.current = nextFleet;
      saveRef.current = { ...saveRef.current, fleet: nextFleet };
      setCareer(nextCareer);
      setFleet(nextFleet);
      const unlockedStandId = (['301', '302', '303', '304'] as const)[slotIndex - 1];
      if (unlockedStandId) {
        apiRef.current?.syncExternalState((prev) => ({
          ...prev,
          stands: prev.stands.map((s) =>
            s.standId === unlockedStandId
              ? resetStandDepartureTimer(s, prev.weather, prev.deiceRequired)
              : s,
          ),
        }));
      }
      persistSnapshot(nextCareer, simStateRef.current, undefined, true);
      apiRef.current?.playAudioCue('complete');
      showTransientFeedback(
        unlockedStandId
          ? `Stand ${unlockedStandId} unlocked with a fresh departure timer!`
          : `Stand #${slotIndex} unlocked on your airport!`,
      );
    },
    [persistSnapshot, showTransientFeedback],
  );

  const handleUnlockAircraftType = useCallback(
    (entry: AircraftCatalogEntry) => {
      const cur = fleetRef.current;
      if (cur.unlockedAircraftTypes.includes(entry.id)) return;
      if (careerRef.current.money < entry.price) {
        showTransientFeedback(`Need ${formatCurrency(entry.price)} to unlock ${entry.label}`);
        return;
      }
      const nextFleet: FleetProgressionState = {
        ...cur,
        unlockedAircraftTypes: [...cur.unlockedAircraftTypes, entry.id],
      };
      const nextCareer: CareerState = {
        ...careerRef.current,
        money: careerRef.current.money - entry.price,
      };
      careerRef.current = nextCareer;
      fleetRef.current = nextFleet;
      saveRef.current = { ...saveRef.current, fleet: nextFleet };
      setCareer(nextCareer);
      setFleet(nextFleet);
      // Immediately preview the newly unlocked aircraft type on the selected docked stand!
      apiRef.current?.syncExternalState((prev) =>
        swapStandAircraftType(prev, prev.selectedStandId, entry.id),
      );
      persistSnapshot(nextCareer, simStateRef.current, undefined, true);
      apiRef.current?.playAudioCue('complete');
      showTransientFeedback(`Unlocked ${entry.label}! Now arriving at your airport.`);
    },
    [persistSnapshot, showTransientFeedback],
  );

  const handleUnlockAirline = useCallback(
    (airlineId: AirlineId) => {
      const curFleet = fleetRef.current;
      const curCareer = careerRef.current;
      const check = canUnlockAirline(
        airlineId,
        curFleet.unlockedAirlineIds,
        curCareer.money,
        curCareer.level,
      );
      if (!check.ok) {
        showTransientFeedback(check.reason ?? 'Cannot unlock airline yet');
        return;
      }
      const nextFleet: FleetProgressionState = {
        ...curFleet,
        unlockedAirlineIds: [...curFleet.unlockedAirlineIds, airlineId],
      };
      const nextCareer: CareerState = {
        ...curCareer,
        money: curCareer.money - check.airline.unlockPrice,
      };
      careerRef.current = nextCareer;
      fleetRef.current = nextFleet;
      saveRef.current = { ...saveRef.current, fleet: nextFleet };
      setCareer(nextCareer);
      setFleet(nextFleet);
      persistSnapshot(nextCareer, simStateRef.current, undefined, true);
      apiRef.current?.playAudioCue('complete');
      showTransientFeedback(`Unlocked ${check.airline.name} · ${check.airline.rewardMultiplier.toFixed(2)}x payouts!`);
    },
    [persistSnapshot, showTransientFeedback],
  );

  const handleLaunchKarbalaShuttle = useCallback(() => {
    const nextCareer = awardKarbalaShuttleBonus(careerRef.current);
    careerRef.current = nextCareer;
    setCareer(nextCareer);
    persistSnapshot(nextCareer, simStateRef.current, undefined, true);
    apiRef.current?.switchAirport('najaf');
    apiRef.current?.playAudioCue('complete');
    showTransientFeedback('Najaf → Karbala Road Shuttle Contract Dispatched · +$1,850 / +165 XP');
    setShowWorldMap(false);
  }, [persistSnapshot, showTransientFeedback]);

  const handleRunwaySnowCleared = useCallback(() => {
    const nextCareer = awardRunwayClearingBonus(careerRef.current);
    careerRef.current = nextCareer;
    setCareer(nextCareer);
    persistSnapshot(nextCareer, simStateRef.current, undefined, true);
  }, [persistSnapshot]);

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-slate-950 select-none">
      <ApronViewport
        initialState={initialBoot.sim}
        initialMixer={audioMixer}
        initialQuality={graphicsQuality}
        initialFpsTarget={fpsTarget}
        initialCameraSensitivity={cameraSensitivity}
        fleet={fleet}
        titleMode={appPhase === 'title'}
        introActive={appPhase === 'intro'}
        onIntroShot={(idx, progress) => {
          setIntroShotIndex(idx);
          setIntroProgress(progress);
        }}
        onIntroComplete={handleFinishIntro}
        onSafetyIncident={handleSafetyIncident}
        onSimSnapshot={handleSimSnapshot}
        onCameraModeChange={setCameraMode}
        onTargetChange={setActiveTarget}
        onTugTelemetry={setTugTelemetry}
        onVehicleTelemetry={setVehicleTelemetry}
        onInteractionFeedback={setInteractionFeedback}
        onRunwaySnowCleared={handleRunwaySnowCleared}
        onOpenFleetNeeded={() => setShowFleetCrew(true)}
        onBindApi={handleBindApi}
      />

      {appPhase === 'playing' && (
        <ApronHud
          simState={simState}
          career={career}
          cameraMode={cameraMode}
          activeTarget={activeTarget}
          tugTelemetry={tugTelemetry}
          vehicleTelemetry={vehicleTelemetry}
          vehicleActions={vehicleActions}
          interactionFeedback={interactionFeedback}
          muted={muted}
          touchControlsEnabled={touchControlsEnabled}
          hudLayout={hudLayout}
          reputation={reputation}
          unlockedPlaneCount={fleet.unlockedPlaneCount}
          profile={playerProfile}
          onOpenProfile={() => setShowProfileModal(true)}
          onToggleTouchControls={handleToggleTouchControls}
          onToggleMute={handleToggleMute}
          onVirtualInput={handleVirtualInput}
          onSelectCamera={handleSelectCamera}
          onSetCameraMode={handleSetCameraMode}
          onInteract={handleInteract}
          onMissionStepAction={handleMissionStepAction}
          onSelectTimeOfDay={handleSelectTimeOfDay}
          onToggleDayCycleAuto={handleToggleDayCycleAuto}
          onSelectWeather={handleSelectWeather}
          onTogglePause={handleTogglePause}
          onOpenPause={handleOpenPause}
          onToggleSpeed={handleToggleSpeed}
          onSelectStand={handleSelectStand}
          onTriggerPushback={handleTriggerPushback}
          onOpenWorldMap={() => {
            setMapSelectedAircraftId(null);
            setShowWorldMap(true);
          }}
          onOpenFlightBoard={() => setShowFlightBoard(true)}
          onOpenAirlineFleet={() => setShowAirlineFleet(true)}
          onOpenFleetCrew={() => setShowFleetCrew(true)}
          onOpenChallenges={() => {
            setChallengesTab(latestScorecard ? 'scorecard' : 'challenges');
            setShowChallengesModal(true);
          }}
          onOpenTutorial={() => setShowTutorial(true)}
          onSelectSeason={handleSelectSeason}
          onExtendedServiceAction={handleExtendedServiceAction}
        />
      )}

      {showTutorial && <TutorialModal onClose={handleCloseTutorial} />}

      {appPhase === 'loading' && <LoadingScreenOverlay progress={loadProgress} />}

      {appPhase === 'intro' && (
        <CinematicIntroOverlay
          shotIndex={introShotIndex}
          progress={introProgress}
          onSkip={handleFinishIntro}
        />
      )}

      {appPhase === 'title' && !pauseModalOpen && (
        <StartScreenOverlay
          hasContinueSave={hasContinueSave}
          onStart={handleStartGame}
          onContinue={handleContinueGame}
          onOpenSettings={handleOpenSettingsFromStart}
          onOpenPrivacy={handleOpenPrivacyFromStart}
        />
      )}

      {showChallengesModal && (
        <MissionRatingModal
          key={challengesTab}
          initialTab={challengesTab}
          latestScorecard={latestScorecard}
          reputation={reputation}
          completedChallengeIds={completedChallengeIds}
          unlockedAchievementIds={unlockedAchievementIds}
          onClose={() => setShowChallengesModal(false)}
        />
      )}

      {pauseModalOpen && (
        <PauseMenuModal
          key={pauseTab}
          initialTab={pauseTab}
          mixer={audioMixer}
          quality={graphicsQuality}
          fpsTarget={fpsTarget}
          cameraSensitivity={cameraSensitivity}
          onChangeMixer={handleChangeMixer}
          onChangeQuality={handleChangeQuality}
          onChangeFpsTarget={handleChangeFpsTarget}
          onChangeCameraSensitivity={handleChangeCameraSensitivity}
          onOpenHudCustomizer={() => {
            setPauseModalOpen(false);
            setShowHudCustomizer(true);
            setTouchControlsEnabled(true);
          }}
          onResume={() => {
            setPauseModalOpen(false);
            if (appPhase === 'title') setAppPhase('playing');
          }}
          onClose={() => setPauseModalOpen(false)}
        />
      )}

      {showHudCustomizer && (
        <HudCustomizerModal
          layout={hudLayout}
          onSave={(next) => {
            setHudLayout(next);
            saveHudLayout(next);
            setShowHudCustomizer(false);
            setTouchControlsEnabled(true);
            setInteractionFeedback('HUD Layout Saved');
          }}
          onClose={() => setShowHudCustomizer(false)}
        />
      )}

      {showWorldMap && (
        <WorldMapModal
          currentAirportId={simState.currentAirportId}
          season={simState.season}
          dayHour={simState.dayHour}
          careerXp={career.xp}
          careerMoney={career.money}
          unlockedAirportIds={career.unlockedAirportIds}
          liveTracks={simState.liveTracks}
          initialSelectedAircraftId={mapSelectedAircraftId}
          onInspectAircraft={(aircraftId) => {
            setShowWorldMap(false);
            setSelectedFleetAircraftId(aircraftId);
            setShowAirlineFleet(true);
          }}
          onClose={() => setShowWorldMap(false)}
          onSelectSeason={handleSelectSeason}
          onLoadAirport={handleLoadAirport}
          onUnlockAirport={handleUnlockAirport}
          onLaunchKarbalaShuttle={handleLaunchKarbalaShuttle}
        />
      )}

      {showFlightBoard && (
        <AirportBoardsModal
          simState={simState}
          onInspectAircraft={(aircraftId) => {
            setShowFlightBoard(false);
            setSelectedFleetAircraftId(aircraftId);
            setShowAirlineFleet(true);
          }}
          onClose={() => setShowFlightBoard(false)}
        />
      )}

      {showAirlineFleet && (
        <AirlineFleetModal
          liveTracks={simState.liveTracks}
          unlockedAirlineIds={fleet.unlockedAirlineIds}
          money={career.money}
          level={career.level}
          initialSelectedAircraftId={selectedFleetAircraftId}
          onUnlockAirline={handleUnlockAirline}
          onSelectStandIn3D={(standId) => {
            handleSelectStand(standId);
            setShowAirlineFleet(false);
          }}
          onTrackOnMap={(aircraftId) => {
            setShowAirlineFleet(false);
            setMapSelectedAircraftId(aircraftId);
            setShowWorldMap(true);
          }}
          onClose={() => setShowAirlineFleet(false)}
        />
      )}

      {showFleetCrew && (
        <FleetAndCrewModal
          fleet={fleet}
          money={career.money}
          onBuyFleetItem={handleBuyFleetItem}
          onUnlockPlane={handleUnlockPlane}
          onUnlockAircraftType={handleUnlockAircraftType}
          onClose={() => setShowFleetCrew(false)}
        />
      )}

      {showCharacterSetup && (
        <CharacterCreationModal
          initialProfile={playerProfile}
          onComplete={handleSaveProfile}
        />
      )}

      {showProfileModal && (
        <PlayerProfileModal
          profile={playerProfile}
          stats={playerStats}
          money={career.money}
          xp={career.xp}
          completedFlights={career.completedTurnarounds}
          unlockedAirlineIds={fleet.unlockedAirlineIds}
          unlockedAirportIds={career.unlockedAirportIds}
          onEditProfile={() => {
            setShowProfileModal(false);
            pendingEnterAfterSetupRef.current = false;
            setShowCharacterSetup(true);
          }}
          onClose={() => setShowProfileModal(false)}
        />
      )}
    </main>
  );
}
