import { CARS, getDefaultCustomization } from '../data/cars';
import type { GameSettings, PlayerProgress } from '../types/game';

const PROGRESS_KEY = 'usr_player_progress_v1';
const SETTINGS_KEY = 'usr_game_settings_v1';

export function getInitialProgress(): PlayerProgress {
  const starterCar = CARS[0];
  return {
    driverName: 'Apex Driver',
    coins: 6500,
    selectedCarId: starterCar.id,
    ownedCarIds: [starterCar.id],
    carCustomizations: {
      [starterCar.id]: getDefaultCustomization(starterCar),
    },
    achievements: [],
    careerWins: 0,
    totalRaces: 0,
    totalWins: 0,
    totalDriftScore: 0,
    bestTopSpeedKmh: 0,
    dailyStreak: 0,
    lastDailyClaimDay: '',
  };
}

export function getInitialSettings(): GameSettings {
  return {
    masterVolume: 0.75,
    sfxVolume: 0.85,
    musicVolume: 0.55,
    graphicsQuality: 'high',
    cameraMode: 'chase',
    controlScheme: 'buttons',
    showMinimap: true,
  };
}

export function loadLocalProgress(): PlayerProgress {
  try {
    const raw = localStorage.getItem(PROGRESS_KEY);
    if (!raw) return getInitialProgress();
    const parsed = JSON.parse(raw) as Partial<PlayerProgress>;
    const base = getInitialProgress();
    return {
      ...base,
      ...parsed,
      ownedCarIds:
        Array.isArray(parsed.ownedCarIds) && parsed.ownedCarIds.length > 0
          ? parsed.ownedCarIds
          : base.ownedCarIds,
      carCustomizations: {
        ...base.carCustomizations,
        ...(parsed.carCustomizations ?? {}),
      },
      achievements: Array.isArray(parsed.achievements) ? parsed.achievements : [],
    };
  } catch {
    return getInitialProgress();
  }
}

export function saveLocalProgress(progress: PlayerProgress): void {
  try {
    localStorage.setItem(PROGRESS_KEY, JSON.stringify(progress));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadSettings(): GameSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return getInitialSettings();
    return { ...getInitialSettings(), ...(JSON.parse(raw) as Partial<GameSettings>) };
  } catch {
    return getInitialSettings();
  }
}

export function saveSettings(settings: GameSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota errors
  }
}

export function mergeCloudAndLocal(local: PlayerProgress, cloud: PlayerProgress): PlayerProgress {
  const ownedSet = new Set([...local.ownedCarIds, ...cloud.ownedCarIds]);
  const achSet = new Set([...local.achievements, ...cloud.achievements]);
  return {
    driverName: cloud.driverName || local.driverName,
    coins: Math.max(local.coins, cloud.coins),
    selectedCarId: cloud.selectedCarId || local.selectedCarId,
    ownedCarIds: Array.from(ownedSet),
    carCustomizations: {
      ...local.carCustomizations,
      ...cloud.carCustomizations,
    },
    achievements: Array.from(achSet),
    careerWins: Math.max(local.careerWins, cloud.careerWins),
    totalRaces: Math.max(local.totalRaces, cloud.totalRaces),
    totalWins: Math.max(local.totalWins, cloud.totalWins),
    totalDriftScore: Math.max(local.totalDriftScore, cloud.totalDriftScore),
    bestTopSpeedKmh: Math.max(local.bestTopSpeedKmh, cloud.bestTopSpeedKmh),
    dailyStreak: Math.max(local.dailyStreak, cloud.dailyStreak),
    lastDailyClaimDay: cloud.lastDailyClaimDay || local.lastDailyClaimDay,
  };
}
