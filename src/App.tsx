import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  Car,
  Cloud,
  Coins,
  Compass,
  Flag,
  Gift,
  LogIn,
  Play,
  RotateCcw,
  Settings,
  Trophy,
  Wrench,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import { ErrorBoundary } from './components/ErrorBoundary';
import { GarageScreen } from './components/GarageScreen';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallButton';
import {
  AchievementsModal,
  DailyRewardsModal,
  LeaderboardModal,
  SettingsModal,
} from './components/Modals';
import { RaceCanvas, type RaceControlInputs } from './components/RaceCanvas';
import { formatRaceTime, RaceHud } from './components/RaceHud';
import { RaceSetupScreen } from './components/RaceSetupScreen';
import { CARS, getDefaultCustomization, getEffectiveStats } from './data/cars';
import { ACHIEVEMENTS, DAILY_REWARDS, RACE_MODES } from './data/modes';
import { TRACKS } from './data/tracks';
import { sharedAudio } from './engine/audio';
import { initNativeMobile, registerNativeBackHandler } from './services/nativeMobile';
import {
  fetchCloudProfile,
  saveCloudProfile,
  signInWithGoogle,
  signOutUser,
  submitLeaderboardScore,
  subscribeToAuth,
} from './services/firebase';
import {
  loadLocalProgress,
  loadSettings,
  mergeCloudAndLocal,
  saveLocalProgress,
  saveSettings,
} from './services/storage';
import type {
  CarCustomization,
  GameSettings,
  PlayerProgress,
  RaceModeId,
  RaceResult,
  TelemetrySnapshot,
  TrackId,
  UpgradeKey,
} from './types/game';

type ScreenState = 'menu' | 'garage' | 'modes' | 'loading' | 'race' | 'results';
type ModalState = 'none' | 'daily' | 'achievements' | 'leaderboard' | 'settings';

const INITIAL_TELEMETRY: TelemetrySnapshot = {
  speedKmh: 0,
  rpm: 900,
  gear: 1,
  nitro: 100,
  isDrifting: false,
  isBoosting: false,
  lap: 1,
  totalLaps: 3,
  position: 1,
  totalRacers: 6,
  raceTimeMs: 0,
  lapTimeMs: 0,
  bestLapMs: 0,
  driftScore: 0,
  activeDriftPoints: 0,
  nearMisses: 0,
  progressPct: 0,
  countdownValue: 3,
  wrongWay: false,
  playerX: 0,
  playerZ: 0,
  playerHeading: 0,
  racerCoords: [],
};

function GameShell() {
  const [screen, setScreen] = useState<ScreenState>('menu');
  const [garageInitialTab, setGarageInitialTab] = useState<'cars' | 'tune'>('cars');
  const [modal, setModal] = useState<ModalState>('none');

  const [progress, setProgress] = useState<PlayerProgress>(() => loadLocalProgress());
  const [settings, setSettings] = useState<GameSettings>(() => loadSettings());
  const [user, setUser] = useState<User | null>(null);
  const [cloudStatus, setCloudStatus] = useState<string>('Local Save');

  const [selectedModeId, setSelectedModeId] = useState<RaceModeId>('career');
  const [selectedTrackId, setSelectedTrackId] = useState<TrackId>('city_highway');
  const [loadingPct, setLoadingPct] = useState(0);
  const [raceKey, setRaceKey] = useState(1);

  const [paused, setPaused] = useState(false);
  const [muted, setMuted] = useState(false);
  const [telemetry, setTelemetry] = useState<TelemetrySnapshot>(INITIAL_TELEMETRY);
  const [lastResult, setLastResult] = useState<RaceResult | null>(null);

  const isTouchDevice = useMemo(
    () => typeof window !== 'undefined' && ('ontouchstart' in window || navigator.maxTouchPoints > 0),
    [],
  );

  const touchInputsRef = useRef<RaceControlInputs>({
    accelerate: false,
    brake: false,
    left: false,
    right: false,
    nitro: false,
    handbrake: false,
  });

  // Native Capacitor mobile lifecycle + hardware back button
  useEffect(() => {
    void initNativeMobile();
  }, []);

  useEffect(() => {
    return registerNativeBackHandler(() => {
      if (modal !== 'none') {
        setModal('none');
        return true;
      }
      if (screen === 'race') {
        setPaused((p) => !p);
        return true;
      }
      if (screen === 'garage' || screen === 'modes' || screen === 'results') {
        setScreen('menu');
        return true;
      }
      return false;
    });
  }, [modal, screen]);

  // Subscribe to Firebase Auth & merge cloud profile
  useEffect(() => {
    const unsub = subscribeToAuth(async (authUser) => {
      setUser(authUser);
      if (authUser) {
        setCloudStatus('Syncing...');
        try {
          const cloud = await fetchCloudProfile(authUser.uid);
          const local = loadLocalProgress();
          const merged = cloud
            ? mergeCloudAndLocal(local, cloud)
            : {
                ...local,
                driverName: authUser.displayName?.slice(0, 32) || local.driverName,
              };
          setProgress(merged);
          saveLocalProgress(merged);
          await saveCloudProfile(authUser.uid, merged);
          setCloudStatus('Cloud Synced');
        } catch {
          setCloudStatus('Local Fallback');
        }
      } else {
        setCloudStatus('Local Save');
      }
    });
    return unsub;
  }, []);

  const persistProgress = useCallback(
    (updater: (prev: PlayerProgress) => PlayerProgress) => {
      setProgress((prev) => {
        const next = updater(prev);
        saveLocalProgress(next);
        if (user) {
          void saveCloudProfile(user.uid, next).catch(() => {});
        }
        return next;
      });
    },
    [user],
  );

  const handleUpdateSettings = useCallback(
    (next: GameSettings) => {
      setSettings(next);
      saveSettings(next);
      sharedAudio.setVolumes(
        muted ? 0 : next.masterVolume,
        next.sfxVolume,
        next.musicVolume,
      );
    },
    [muted],
  );

  const handleToggleMute = useCallback(() => {
    setMuted((m) => {
      const nextMuted = !m;
      sharedAudio.setVolumes(
        nextMuted ? 0 : settings.masterVolume,
        settings.sfxVolume,
        settings.musicVolume,
      );
      return nextMuted;
    });
  }, [settings]);

  const activeCar = useMemo(
    () => CARS.find((c) => c.id === progress.selectedCarId) ?? CARS[0],
    [progress.selectedCarId],
  );
  const activeCustomization = useMemo(
    () => progress.carCustomizations[activeCar.id] ?? getDefaultCustomization(activeCar),
    [progress.carCustomizations, activeCar],
  );
  const activeMode = useMemo(
    () => RACE_MODES.find((m) => m.id === selectedModeId) ?? RACE_MODES[0],
    [selectedModeId],
  );
  const activeTrack = useMemo(
    () => TRACKS.find((t) => t.id === selectedTrackId) ?? TRACKS[0],
    [selectedTrackId],
  );
  const activeStats = useMemo(
    () => getEffectiveStats(activeCar, activeCustomization),
    [activeCar, activeCustomization],
  );

  const launchRaceWithLoading = useCallback(() => {
    sharedAudio.start();
    sharedAudio.playUiClick();
    setPaused(false);
    setTelemetry(INITIAL_TELEMETRY);
    setLoadingPct(12);
    setScreen('loading');
  }, []);

  useEffect(() => {
    if (screen !== 'loading') return;
    let pct = 12;
    const timer = window.setInterval(() => {
      pct += 22;
      if (pct >= 100) {
        clearInterval(timer);
        setLoadingPct(100);
        setRaceKey((k) => k + 1);
        setScreen('race');
      } else {
        setLoadingPct(pct);
      }
    }, 180);
    return () => clearInterval(timer);
  }, [screen]);

  // Escape key pause toggle
  useEffect(() => {
    if (screen !== 'race') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        setPaused((p) => !p);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [screen]);

  const handleRaceFinish = useCallback(
    (raw: Omit<RaceResult, 'coinsEarned' | 'newlyUnlockedAchievements'>) => {
      const basePayout =
        raw.mode === 'free_drive'
          ? Math.round(raw.driftScore * 0.1 + raw.topSpeedKmh * 3)
          : Math.max(400, (raw.totalRacers - raw.position + 1) * 750 + Math.round(raw.driftScore * 0.12) + raw.nearMisses * 120);

      const coinsEarned = Math.round(basePayout * activeMode.rewardMultiplier);

      let newlyUnlocked: string[] = [];
      let achievementBonus = 0;

      persistProgress((prev) => {
        const unlockedSet = new Set(prev.achievements);
        const checkUnlock = (id: string, cond: boolean) => {
          if (cond && !unlockedSet.has(id)) {
            unlockedSet.add(id);
            newlyUnlocked.push(id);
            const def = ACHIEVEMENTS.find((a) => a.id === id);
            if (def) achievementBonus += def.rewardCoins;
          }
        };

        const nextCareerWins = prev.careerWins + (raw.mode === 'career' && raw.won ? 1 : 0);
        checkUnlock('first_victory', raw.won);
        checkUnlock('speed_demon_300', raw.topSpeedKmh >= 300);
        checkUnlock('drift_king_5000', raw.driftScore >= 5000);
        checkUnlock('near_miss_master', raw.nearMisses >= 8);
        checkUnlock('collector_3', prev.ownedCarIds.length >= 3);
        checkUnlock('career_champion', nextCareerWins >= 5);

        return {
          ...prev,
          coins: prev.coins + coinsEarned + achievementBonus,
          achievements: Array.from(unlockedSet),
          careerWins: nextCareerWins,
          totalRaces: prev.totalRaces + 1,
          totalWins: prev.totalWins + (raw.won ? 1 : 0),
          totalDriftScore: prev.totalDriftScore + raw.driftScore,
          bestTopSpeedKmh: Math.max(prev.bestTopSpeedKmh, raw.topSpeedKmh),
        };
      });

      if (user) {
        void submitLeaderboardScore(user.uid, {
          driverName: progress.driverName,
          trackId: raw.trackId,
          mode: raw.mode,
          carId: raw.carId,
          score: raw.score,
          bestLapMs: raw.bestLapMs,
          totalTimeMs: raw.totalTimeMs,
          topSpeedKmh: raw.topSpeedKmh,
          driftScore: raw.driftScore,
        }).catch(() => {});
      }

      setLastResult({
        ...raw,
        coinsEarned: coinsEarned + achievementBonus,
        newlyUnlockedAchievements: newlyUnlocked,
      });
      setScreen('results');
    },
    [activeMode.rewardMultiplier, persistProgress, progress.driverName, user],
  );

  const handleFinishFreeDrive = useCallback(() => {
    handleRaceFinish({
      mode: 'free_drive',
      trackId: activeTrack.id,
      carId: activeCar.id,
      position: 1,
      totalRacers: 1,
      totalTimeMs: telemetry.raceTimeMs,
      bestLapMs: telemetry.bestLapMs || telemetry.raceTimeMs,
      topSpeedKmh: telemetry.speedKmh,
      driftScore: telemetry.driftScore,
      nearMisses: telemetry.nearMisses,
      collisions: 0,
      score: Math.round(telemetry.driftScore + telemetry.nearMisses * 200 + telemetry.speedKmh * 5),
      won: false,
    });
  }, [activeCar.id, activeTrack.id, handleRaceFinish, telemetry]);

  const handleSignIn = async () => {
    try {
      await signInWithGoogle();
    } catch {
      // Popup closed by user
    }
  };

  const handleSignOut = async () => {
    await signOutUser();
  };

  const handleClaimDaily = () => {
    const today = new Date().toISOString().slice(0, 10);
    if (progress.lastDailyClaimDay === today) return;
    const reward = DAILY_REWARDS[progress.dailyStreak % DAILY_REWARDS.length];
    persistProgress((prev) => ({
      ...prev,
      coins: prev.coins + reward,
      dailyStreak: prev.dailyStreak + 1,
      lastDailyClaimDay: today,
    }));
  };

  const todayStr = new Date().toISOString().slice(0, 10);
  const dailyAvailable = progress.lastDailyClaimDay !== todayStr;

  if (screen === 'garage') {
    return (
      <GarageScreen
        progress={progress}
        initialTab={garageInitialTab}
        onSelectCar={(carId) => {
          persistProgress((prev) => ({ ...prev, selectedCarId: carId }));
        }}
        onUnlockCar={(carId, price) => {
          const target = CARS.find((c) => c.id === carId);
          if (!target) return;
          persistProgress((prev) => {
            if (prev.coins < price || prev.ownedCarIds.includes(carId)) return prev;
            const nextOwned = [...prev.ownedCarIds, carId];
            const nextAch = [...prev.achievements];
            let bonus = 0;
            if (nextOwned.length >= 3 && !nextAch.includes('collector_3')) {
              nextAch.push('collector_3');
              bonus = 4000;
            }
            return {
              ...prev,
              coins: prev.coins - price + bonus,
              ownedCarIds: nextOwned,
              selectedCarId: carId,
              achievements: nextAch,
              carCustomizations: {
                ...prev.carCustomizations,
                [carId]: prev.carCustomizations[carId] ?? getDefaultCustomization(target),
              },
            };
          });
        }}
        onUpdateCustomization={(carId, custom: CarCustomization) => {
          persistProgress((prev) => ({
            ...prev,
            carCustomizations: {
              ...prev.carCustomizations,
              [carId]: custom,
            },
          }));
        }}
        onUpgradeCar={(carId, key: UpgradeKey, cost) => {
          const target = CARS.find((c) => c.id === carId);
          if (!target) return;
          persistProgress((prev) => {
            if (prev.coins < cost) return prev;
            const existing = prev.carCustomizations[carId] ?? getDefaultCustomization(target);
            const currentLvl = existing.upgrades[key];
            if (currentLvl >= 5) return prev;
            return {
              ...prev,
              coins: prev.coins - cost,
              carCustomizations: {
                ...prev.carCustomizations,
                [carId]: {
                  ...existing,
                  upgrades: {
                    ...existing.upgrades,
                    [key]: currentLvl + 1,
                  },
                },
              },
            };
          });
        }}
        onBack={() => setScreen('menu')}
        onRaceNow={launchRaceWithLoading}
      />
    );
  }

  if (screen === 'modes') {
    return (
      <RaceSetupScreen
        selectedModeId={selectedModeId}
        selectedTrackId={selectedTrackId}
        careerWins={progress.careerWins}
        selectedCarName={activeCar.name}
        onSelectMode={setSelectedModeId}
        onSelectTrack={setSelectedTrackId}
        onStartRace={launchRaceWithLoading}
        onOpenGarage={() => {
          setGarageInitialTab('cars');
          setScreen('garage');
        }}
        onBack={() => setScreen('menu')}
      />
    );
  }

  if (screen === 'loading') {
    return (
      <div className="min-h-screen bg-[#07090e] relative flex items-center justify-center p-6 overflow-hidden">
        <img
          src="/src/assets/images/garage_showroom_bg_1796718264783.jpg"
          alt="Showroom loading"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover opacity-35"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#07090e] via-[#07090e]/80 to-[#07090e]/60" />

        <div className="relative z-10 max-w-lg w-full bg-[#0b101c]/95 border border-slate-800 rounded-2xl p-7 space-y-5">
          <div>
            <div className="text-xs text-blue-400 font-medium">
              {activeMode.name} · {activeTrack.subtitle}
            </div>
            <h2 className="font-display text-2xl font-bold text-white mt-1">
              Loading {activeTrack.name}
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              Preparing {activeCar.name} ({activeStats.topSpeedKmh} km/h) on the starting grid...
            </p>
          </div>

          <div className="space-y-2">
            <div className="h-2 w-full bg-slate-800 rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-red-500 to-blue-500 transition-all duration-150"
                style={{ width: `${loadingPct}%` }}
              />
            </div>
            <div className="flex justify-between text-xs font-mono-tabular text-slate-400">
              <span>Initializing 3D Shaders & Physics</span>
              <span>{loadingPct}%</span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (screen === 'race') {
    return (
      <div className="relative w-screen h-screen overflow-hidden bg-[#07090e]">
        <RaceCanvas
          key={raceKey}
          car={activeCar}
          customization={activeCustomization}
          track={activeTrack}
          mode={activeMode}
          settings={settings}
          paused={paused}
          touchInputsRef={touchInputsRef}
          onTelemetry={setTelemetry}
          onFinish={handleRaceFinish}
        />
        <RaceHud
          telemetry={telemetry}
          mode={activeMode}
          track={activeTrack}
          settings={settings}
          paused={paused}
          isTouchDevice={isTouchDevice}
          muted={muted}
          touchInputsRef={touchInputsRef}
          onPauseToggle={() => setPaused((p) => !p)}
          onRestart={launchRaceWithLoading}
          onExit={() => {
            setPaused(false);
            setScreen('menu');
          }}
          onFinishFreeDrive={handleFinishFreeDrive}
          onCycleCamera={() => {
            const order: GameSettings['cameraMode'][] = ['chase', 'hood', 'far'];
            const next = order[(order.indexOf(settings.cameraMode) + 1) % order.length];
            handleUpdateSettings({ ...settings, cameraMode: next });
          }}
          onToggleMute={handleToggleMute}
        />
      </div>
    );
  }

  if (screen === 'results' && lastResult) {
    return (
      <div className="min-h-screen bg-[#07090e] relative flex items-center justify-center p-5">
        <img
          src="/src/assets/images/hero_street_racer_1796718264810.jpg"
          alt="Race Finish"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover opacity-25"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#07090e] via-[#07090e]/85 to-[#07090e]/70" />

        <div className="relative z-10 max-w-xl w-full bg-[#0b101c]/95 border border-slate-800 rounded-2xl p-6 sm:p-8 space-y-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <div className="text-xs font-medium text-blue-400">
                {activeMode.name} · {activeTrack.name}
              </div>
              <h2 className="font-display text-3xl font-bold text-white mt-1">
                {lastResult.won
                  ? '1st Place Victory!'
                  : lastResult.mode === 'free_drive'
                    ? 'Session Complete'
                    : `Finished #${lastResult.position} of ${lastResult.totalRacers}`}
              </h2>
            </div>
            <div className="text-right">
              <div className="text-xs text-slate-400">Earned</div>
              <div className="font-mono-tabular text-2xl font-bold text-amber-400">
                +{lastResult.coinsEarned.toLocaleString()}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {[
              { label: 'Total Time', val: formatRaceTime(lastResult.totalTimeMs) },
              { label: 'Best Lap', val: formatRaceTime(lastResult.bestLapMs) },
              { label: 'Top Speed', val: `${lastResult.topSpeedKmh} km/h` },
              { label: 'Drift Score', val: lastResult.driftScore.toLocaleString() },
              { label: 'Near Misses', val: String(lastResult.nearMisses) },
              { label: 'Race Score', val: lastResult.score.toLocaleString() },
            ].map((item) => (
              <div
                key={item.label}
                className="p-3.5 rounded-xl bg-[#090d16] border border-slate-800"
              >
                <div className="text-[11px] text-slate-400">{item.label}</div>
                <div className="font-mono-tabular text-base font-bold text-white mt-0.5">
                  {item.val}
                </div>
              </div>
            ))}
          </div>

          {lastResult.newlyUnlockedAchievements.length > 0 && (
            <div className="p-4 rounded-xl bg-emerald-950/30 border border-emerald-500/40 space-y-1">
              <div className="text-xs font-semibold text-emerald-300">
                Achievements Unlocked
              </div>
              <div className="text-xs text-slate-200">
                {lastResult.newlyUnlockedAchievements
                  .map((id) => ACHIEVEMENTS.find((a) => a.id === id)?.title ?? id)
                  .join(' · ')}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
            <button
              type="button"
              onClick={launchRaceWithLoading}
              className="h-11 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-semibold flex items-center justify-center gap-2 transition-colors"
            >
              <RotateCcw className="w-4 h-4" />
              Race Again
            </button>
            <button
              type="button"
              onClick={() => {
                setGarageInitialTab('tune');
                setScreen('garage');
              }}
              className="h-11 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold flex items-center justify-center gap-2 transition-colors"
            >
              <Wrench className="w-4 h-4" />
              Upgrade Car
            </button>
            <button
              type="button"
              onClick={() => setScreen('menu')}
              className="h-11 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold transition-colors"
            >
              Main Menu
            </button>
          </div>
        </div>
      </div>
    );
  }

  // MAIN MENU
  return (
    <div className="min-h-screen bg-[#07090e] text-slate-100 relative flex flex-col">
      {/* Cinematic Supercar Backdrop */}
      <div className="fixed inset-0 z-0 pointer-events-none">
        <img
          src="/src/assets/images/hero_street_racer_1796718264810.jpg"
          alt="Ultimate Street Racer supercar"
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover opacity-55"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#07090e] via-[#07090e]/65 to-[#07090e]/50" />
        <div className="absolute inset-0 bg-gradient-to-r from-[#07090e]/90 via-[#07090e]/45 to-transparent" />
      </div>

      {/* Top Navigation Bar (Strict 3-Zone Contract) */}
      <header className="relative z-10 flex items-center justify-between gap-8 px-5 sm:px-10 py-5 border-b border-white/10">
        <a
          href="#top"
          onClick={(e) => e.preventDefault()}
          className="font-display text-lg sm:text-xl font-bold tracking-tight text-white whitespace-nowrap shrink-0"
        >
          Ultimate Street Racer
        </a>

        <nav className="hidden lg:flex items-center gap-6 text-sm font-medium text-slate-300">
          <button
            type="button"
            onClick={() => {
              sharedAudio.playUiClick();
              setGarageInitialTab('tune');
              setScreen('garage');
            }}
            className="hover:text-white transition-colors whitespace-nowrap shrink-0"
          >
            Garage
          </button>
          <button
            type="button"
            onClick={() => {
              sharedAudio.playUiClick();
              setGarageInitialTab('cars');
              setScreen('garage');
            }}
            className="hover:text-white transition-colors whitespace-nowrap shrink-0"
          >
            Car Selection
          </button>
          <button
            type="button"
            onClick={() => {
              sharedAudio.playUiClick();
              setScreen('modes');
            }}
            className="hover:text-white transition-colors whitespace-nowrap shrink-0"
          >
            Race Modes
          </button>
          <button
            type="button"
            onClick={() => {
              sharedAudio.playUiClick();
              setModal('leaderboard');
            }}
            className="hover:text-white transition-colors whitespace-nowrap shrink-0"
          >
            Leaderboard
          </button>
          <button
            type="button"
            onClick={() => {
              sharedAudio.playUiClick();
              setModal('settings');
            }}
            className="hover:text-white transition-colors whitespace-nowrap shrink-0"
          >
            Settings
          </button>
        </nav>

        <div className="shrink-0">
          <button
            type="button"
            onClick={launchRaceWithLoading}
            className="h-10 px-5 rounded-lg bg-red-600 hover:bg-red-500 text-white text-xs font-semibold flex items-center gap-2 whitespace-nowrap transition-colors"
          >
            <Play className="w-3.5 h-3.5" />
            Play Game
          </button>
        </div>
      </header>

      {/* Main Hero & Menu Grid */}
      <main className="relative z-10 flex-1 max-w-7xl w-full mx-auto px-5 sm:px-10 py-8 sm:py-12 flex flex-col justify-between gap-10">
        {/* Driver Summary + Hero Headline */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-end">
          <div className="lg:col-span-7 space-y-5">
            <div className="flex flex-wrap items-center gap-3 text-xs text-slate-300">
              <span>{progress.driverName}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-tabular text-amber-400 font-semibold inline-flex items-center gap-1">
                <Coins className="w-3.5 h-3.5" />
                {progress.coins.toLocaleString()} Coins
              </span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 text-blue-400">
                <Cloud className="w-3.5 h-3.5" />
                {cloudStatus}
              </span>
              {!user && (
                <button
                  type="button"
                  onClick={() => void handleSignIn()}
                  className="text-xs text-white underline underline-offset-4 hover:text-blue-400 inline-flex items-center gap-1"
                >
                  <LogIn className="w-3 h-3" />
                  Sign In
                </button>
              )}
            </div>

            <h1 className="font-display text-4xl sm:text-6xl font-bold tracking-tight text-white leading-[1.06] text-balance">
              Rule Every Street, Canyon, and Circuit.
            </h1>

            <p className="text-sm sm:text-base text-slate-300 max-w-xl leading-relaxed">
              Push 8 custom supercars, hypercars, muscle machines, and performance SUVs across 6 dynamic 3D environments with full drift physics, nitro boosts, and live global leaderboards.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={launchRaceWithLoading}
                className="h-12 px-7 rounded-xl bg-red-600 hover:bg-red-500 text-white font-display font-bold text-sm flex items-center gap-2.5 transition-colors shadow-lg shadow-red-600/20"
              >
                <Play className="w-4 h-4" />
                Play Game
              </button>
              <button
                type="button"
                onClick={() => {
                  sharedAudio.playUiClick();
                  setScreen('modes');
                }}
                className="h-12 px-6 rounded-xl bg-[#0e1422]/90 hover:bg-[#151e33] border border-slate-700 text-white font-medium text-sm flex items-center gap-2 transition-colors"
              >
                <Compass className="w-4 h-4 text-blue-400" />
                Select Track & Mode
              </button>
              <PWAInstallButton />
            </div>
          </div>

          {/* Active Loadout Summary Card */}
          <div className="lg:col-span-5 bg-[#0b101c]/90 border border-slate-800 rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="text-xs text-blue-400 font-medium">Active Grid Loadout</div>
                <div className="font-display text-xl font-bold text-white mt-0.5">
                  {activeCar.name}
                </div>
                <div className="text-xs text-slate-400">
                  {activeMode.name} · {activeTrack.name}
                </div>
              </div>
              <img
                src="/src/assets/images/app_icon_emblem_1796718265547.jpg"
                alt="Ultimate Street Racer crest"
                referrerPolicy="no-referrer"
                className="w-12 h-12 rounded-xl object-cover border border-slate-700"
              />
            </div>

            <div className="grid grid-cols-3 gap-3 pt-2 border-t border-slate-800/80">
              <div>
                <div className="text-[11px] text-slate-400">Top Speed</div>
                <div className="font-mono-tabular text-sm font-bold text-white">
                  {activeStats.topSpeedKmh} km/h
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-400">Total Wins</div>
                <div className="font-mono-tabular text-sm font-bold text-white">
                  {progress.totalWins}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-400">Garage</div>
                <div className="font-mono-tabular text-sm font-bold text-white">
                  {progress.ownedCarIds.length}/{CARS.length} Cars
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* 8-Tile Quick Menu Dock */}
        <section className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
          {[
            {
              label: 'Play Game',
              sub: 'Quick Start',
              icon: Play,
              accent: 'text-red-400',
              onClick: launchRaceWithLoading,
            },
            {
              label: 'Garage',
              sub: 'Paint & Tune',
              icon: Wrench,
              accent: 'text-blue-400',
              onClick: () => {
                setGarageInitialTab('tune');
                setScreen('garage');
              },
            },
            {
              label: 'Car Selection',
              sub: `${CARS.length} Vehicles`,
              icon: Car,
              accent: 'text-blue-400',
              onClick: () => {
                setGarageInitialTab('cars');
                setScreen('garage');
              },
            },
            {
              label: 'Race Modes',
              sub: '6 Tracks & Modes',
              icon: Flag,
              accent: 'text-red-400',
              onClick: () => setScreen('modes'),
            },
            {
              label: 'Daily Rewards',
              sub: dailyAvailable ? 'Claim Ready' : 'Claimed',
              icon: Gift,
              accent: dailyAvailable ? 'text-amber-400' : 'text-slate-400',
              onClick: () => setModal('daily'),
            },
            {
              label: 'Achievements',
              sub: `${progress.achievements.length}/${ACHIEVEMENTS.length}`,
              icon: Award,
              accent: 'text-emerald-400',
              onClick: () => setModal('achievements'),
            },
            {
              label: 'Leaderboard',
              sub: 'Global Ranks',
              icon: Trophy,
              accent: 'text-amber-400',
              onClick: () => setModal('leaderboard'),
            },
            {
              label: 'Settings',
              sub: 'Audio & Android',
              icon: Settings,
              accent: 'text-slate-300',
              onClick: () => setModal('settings'),
            },
          ].map((btn) => {
            const Icon = btn.icon;
            return (
              <button
                key={btn.label}
                type="button"
                onClick={() => {
                  sharedAudio.playUiClick();
                  btn.onClick();
                }}
                className="text-left p-4 rounded-xl bg-[#0c111e]/90 hover:bg-[#131b2e] border border-slate-800 hover:border-blue-500/60 transition-colors flex flex-col justify-between gap-3"
              >
                <Icon className={`w-5 h-5 ${btn.accent}`} />
                <div>
                  <div className="font-display text-sm font-bold text-white whitespace-nowrap truncate">
                    {btn.label}
                  </div>
                  <div className="text-[11px] text-slate-400 whitespace-nowrap truncate mt-0.5">
                    {btn.sub}
                  </div>
                </div>
              </button>
            );
          })}
        </section>
      </main>

      {/* Modals */}
      {modal === 'daily' && (
        <DailyRewardsModal
          progress={progress}
          onClaim={handleClaimDaily}
          onClose={() => setModal('none')}
        />
      )}
      {modal === 'achievements' && (
        <AchievementsModal progress={progress} onClose={() => setModal('none')} />
      )}
      {modal === 'leaderboard' && (
        <LeaderboardModal
          user={user}
          onSignIn={handleSignIn}
          onClose={() => setModal('none')}
        />
      )}
      {modal === 'settings' && (
        <SettingsModal
          settings={settings}
          driverName={progress.driverName}
          user={user}
          onUpdateSettings={handleUpdateSettings}
          onUpdateDriverName={(name) =>
            persistProgress((prev) => ({ ...prev, driverName: name }))
          }
          onSignIn={handleSignIn}
          onSignOut={handleSignOut}
          onClose={() => setModal('none')}
        />
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <GameShell />
      <OfflineIndicator />
    </ErrorBoundary>
  );
}
