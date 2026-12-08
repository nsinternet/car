export type CarCategory = 'Sports Car' | 'Muscle Car' | 'Supercar' | 'Hypercar' | 'SUV';

export type TrackId =
  | 'city_highway'
  | 'mountain_roads'
  | 'desert_track'
  | 'night_city'
  | 'snow_roads'
  | 'pro_circuit';

export type RaceModeId =
  | 'career'
  | 'free_drive'
  | 'time_trial'
  | 'circuit'
  | 'traffic'
  | 'drift';

export type UpgradeKey = 'engine' | 'speed' | 'handling' | 'braking' | 'nitro';

export interface CarUpgrades {
  engine: number; // 1..5
  speed: number; // 1..5
  handling: number; // 1..5
  braking: number; // 1..5
  nitro: number; // 1..5
}

export interface CarCustomization {
  color: string;
  accentColor: string;
  rimColor: string;
  spoilerStyle: 'none' | 'gt' | 'carbon';
  upgrades: CarUpgrades;
}

export interface CarSpec {
  id: string;
  name: string;
  brand: string;
  category: CarCategory;
  price: number;
  bodyStyle: 'sports' | 'muscle' | 'super' | 'hyper' | 'suv';
  defaultColor: string;
  defaultAccent: string;
  baseStats: {
    topSpeedKmh: number;
    acceleration: number; // 1..100
    handling: number; // 1..100
    braking: number; // 1..100
    nitro: number; // 1..100
  };
  description: string;
}

export interface TrackSpec {
  id: TrackId;
  name: string;
  subtitle: string;
  environment: string;
  laps: number;
  lengthMeters: number;
  roadWidth: number;
  skyColor: string;
  fogColor: string;
  fogDensity: number;
  groundColor: string;
  roadColor: string;
  shoulderColor: string;
  ambientLightColor: string;
  sunColor: string;
  isNight: boolean;
  hasSnow: boolean;
  difficulty: 'Rookie' | 'Pro' | 'Elite';
  previewImage?: string;
}

export interface RaceModeSpec {
  id: RaceModeId;
  name: string;
  tagline: string;
  description: string;
  laps: number;
  opponentsCount: number;
  trafficDensity: number;
  rewardMultiplier: number;
}

export interface AchievementDef {
  id: string;
  title: string;
  description: string;
  rewardCoins: number;
}

export interface GameSettings {
  masterVolume: number;
  sfxVolume: number;
  musicVolume: number;
  graphicsQuality: 'low' | 'medium' | 'high';
  cameraMode: 'chase' | 'hood' | 'far';
  controlScheme: 'buttons' | 'auto_accel';
  showMinimap: boolean;
}

export interface PlayerProgress {
  driverName: string;
  coins: number;
  selectedCarId: string;
  ownedCarIds: string[];
  carCustomizations: Record<string, CarCustomization>;
  achievements: string[];
  careerWins: number;
  totalRaces: number;
  totalWins: number;
  totalDriftScore: number;
  bestTopSpeedKmh: number;
  dailyStreak: number;
  lastDailyClaimDay: string;
}

export interface RaceResult {
  mode: RaceModeId;
  trackId: TrackId;
  carId: string;
  position: number;
  totalRacers: number;
  totalTimeMs: number;
  bestLapMs: number;
  topSpeedKmh: number;
  driftScore: number;
  nearMisses: number;
  collisions: number;
  score: number;
  coinsEarned: number;
  won: boolean;
  newlyUnlockedAchievements: string[];
}

export interface LeaderboardEntry {
  id: string;
  uid: string;
  driverName: string;
  trackId: TrackId;
  mode: RaceModeId;
  carId: string;
  score: number;
  bestLapMs: number;
  totalTimeMs: number;
  topSpeedKmh: number;
  driftScore: number;
}

export interface TelemetrySnapshot {
  speedKmh: number;
  rpm: number;
  gear: number;
  nitro: number; // 0..100
  isDrifting: boolean;
  isBoosting: boolean;
  lap: number;
  totalLaps: number;
  position: number;
  totalRacers: number;
  raceTimeMs: number;
  lapTimeMs: number;
  bestLapMs: number;
  driftScore: number;
  activeDriftPoints: number;
  nearMisses: number;
  progressPct: number;
  countdownValue: number; // 3, 2, 1, 0 (GO), -1 (active)
  wrongWay: boolean;
  playerX: number;
  playerZ: number;
  playerHeading: number;
  racerCoords: Array<{ x: number; z: number; isPlayer: boolean }>;
}
