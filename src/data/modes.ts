import type { AchievementDef, RaceModeSpec } from '../types/game';

export const RACE_MODES: RaceModeSpec[] = [
  {
    id: 'career',
    name: 'Career Mode',
    tagline: 'Championship Progression',
    description: 'Battle 5 rival street racers across 3 laps to advance your career rank and earn championship payouts.',
    laps: 3,
    opponentsCount: 5,
    trafficDensity: 4,
    rewardMultiplier: 1.5,
  },
  {
    id: 'circuit',
    name: 'Circuit Racing',
    tagline: 'Head-to-Head Pack',
    description: 'Pure 3-lap wheel-to-wheel competition against 5 aggressive AI contenders with clean track limits.',
    laps: 3,
    opponentsCount: 5,
    trafficDensity: 0,
    rewardMultiplier: 1.3,
  },
  {
    id: 'traffic',
    name: 'Traffic Racing',
    tagline: 'High-Speed Slalom',
    description: 'Weave through dense multi-lane street traffic at 300+ km/h. Near-misses charge nitro and multiply coins.',
    laps: 2,
    opponentsCount: 2,
    trafficDensity: 18,
    rewardMultiplier: 1.4,
  },
  {
    id: 'drift',
    name: 'Drift Challenge',
    tagline: 'Sideways Precision',
    description: 'Chain long, high-angle drifts through sweepers using handbrake slides to rack up massive drift combos.',
    laps: 2,
    opponentsCount: 1,
    trafficDensity: 0,
    rewardMultiplier: 1.35,
  },
  {
    id: 'time_trial',
    name: 'Time Trial',
    tagline: 'Beat the Clock',
    description: 'Solo hot-lap session with zero traffic. Push your braking points and nitro exits for leaderboard records.',
    laps: 2,
    opponentsCount: 0,
    trafficDensity: 0,
    rewardMultiplier: 1.1,
  },
  {
    id: 'free_drive',
    name: 'Free Drive',
    tagline: 'Open Track Exploration',
    description: 'Cruising and top-speed tuning with light traffic and no race pressure. Test every upgrade freely.',
    laps: 99,
    opponentsCount: 0,
    trafficDensity: 8,
    rewardMultiplier: 0.75,
  },
];

export const ACHIEVEMENTS: AchievementDef[] = [
  {
    id: 'first_victory',
    title: 'Checkered Flag',
    description: 'Win your first competitive race in Career or Circuit mode.',
    rewardCoins: 2500,
  },
  {
    id: 'speed_demon_300',
    title: '300 KM/H Club',
    description: 'Reach a verified top speed of 300 km/h or higher in a race.',
    rewardCoins: 3500,
  },
  {
    id: 'drift_king_5000',
    title: 'Tire Shredder',
    description: 'Score at least 5,000 drift points in a single race.',
    rewardCoins: 3000,
  },
  {
    id: 'near_miss_master',
    title: 'Needle Threader',
    description: 'Execute 8 or more traffic near-misses in a single run.',
    rewardCoins: 2500,
  },
  {
    id: 'collector_3',
    title: 'Garage Builder',
    description: 'Own at least 3 vehicles in your garage.',
    rewardCoins: 4000,
  },
  {
    id: 'career_champion',
    title: 'Street Legend',
    description: 'Accumulate 5 Career Mode victories.',
    rewardCoins: 10000,
  },
];

export const DAILY_REWARDS = [1000, 1750, 2500, 4000, 5500, 7500, 12000];
