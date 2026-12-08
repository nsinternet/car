import type { CarCustomization, CarSpec, UpgradeKey } from '../types/game';

export const PAINT_SWATCHES = [
  { name: 'Crimson Fury', hex: '#dc2626' },
  { name: 'Electric Cobalt', hex: '#2563eb' },
  { name: 'Obsidian Carbon', hex: '#18181b' },
  { name: 'Glacier Pearl', hex: '#f1f5f9' },
  { name: 'Solar Amber', hex: '#f59e0b' },
  { name: 'Emerald Apex', hex: '#059669' },
  { name: 'Titanium Silver', hex: '#64748b' },
  { name: 'Midnight Violet', hex: '#6d28d9' },
];

export const RIM_SWATCHES = [
  { name: 'Brushed Alloy', hex: '#cbd5e1' },
  { name: 'Stealth Matte', hex: '#1e293b' },
  { name: 'Bronze Forged', hex: '#b45309' },
  { name: 'Racing Red', hex: '#ef4444' },
  { name: 'Electric Blue', hex: '#3b82f6' },
];

export const CARS: CarSpec[] = [
  {
    id: 'vortex_gt',
    name: 'Vortex GT-R',
    brand: 'Kuroda',
    category: 'Sports Car',
    price: 0,
    bodyStyle: 'sports',
    defaultColor: '#2563eb',
    defaultAccent: '#ef4444',
    baseStats: {
      topSpeedKmh: 245,
      acceleration: 66,
      handling: 74,
      braking: 70,
      nitro: 62,
    },
    description: 'Balanced twin-turbo street coupe engineered for sharp cornering and agile drift control.',
  },
  {
    id: 'apex_muscle',
    name: 'Apex V8 Dominator',
    brand: 'Ironworks',
    category: 'Muscle Car',
    price: 8000,
    bodyStyle: 'muscle',
    defaultColor: '#dc2626',
    defaultAccent: '#f59e0b',
    baseStats: {
      topSpeedKmh: 262,
      acceleration: 76,
      handling: 60,
      braking: 64,
      nitro: 72,
    },
    description: 'Supercharged V8 brute with relentless low-end torque and dramatic rear-wheel drift angles.',
  },
  {
    id: 'titan_suv',
    name: 'Titan Ridge RS',
    brand: 'Boreal',
    category: 'SUV',
    price: 12000,
    bodyStyle: 'suv',
    defaultColor: '#18181b',
    defaultAccent: '#3b82f6',
    baseStats: {
      topSpeedKmh: 248,
      acceleration: 72,
      handling: 66,
      braking: 74,
      nitro: 68,
    },
    description: 'All-wheel-drive performance SUV built to shrug off traffic bumps and snow-packed corners.',
  },
  {
    id: 'striker_super',
    name: 'Striker F8 Corsa',
    brand: 'Veloce',
    category: 'Supercar',
    price: 22000,
    bodyStyle: 'super',
    defaultColor: '#f59e0b',
    defaultAccent: '#18181b',
    baseStats: {
      topSpeedKmh: 298,
      acceleration: 82,
      handling: 84,
      braking: 80,
      nitro: 78,
    },
    description: 'Mid-engine Italian exotic with razor-sharp aero downforce and high-revving telemetry.',
  },
  {
    id: 'phantom_super',
    name: 'Phantom Viper RS',
    brand: 'Kestrel',
    category: 'Supercar',
    price: 34000,
    bodyStyle: 'super',
    defaultColor: '#f1f5f9',
    defaultAccent: '#dc2626',
    baseStats: {
      topSpeedKmh: 315,
      acceleration: 86,
      handling: 86,
      braking: 84,
      nitro: 82,
    },
    description: 'Track-bred carbon coupe featuring active rear wing aero and relentless braking stability.',
  },
  {
    id: 'solaris_hyper',
    name: 'Solaris Aero X',
    brand: 'Aether',
    category: 'Hypercar',
    price: 55000,
    bodyStyle: 'hyper',
    defaultColor: '#059669',
    defaultAccent: '#3b82f6',
    baseStats: {
      topSpeedKmh: 348,
      acceleration: 91,
      handling: 89,
      braking: 88,
      nitro: 88,
    },
    description: 'Hybrid-electric hypercar delivering instantaneous boost velocity and extreme corner grip.',
  },
  {
    id: 'eclipse_hyper',
    name: 'Eclipse Valkyrie Z',
    brand: 'Aether',
    category: 'Hypercar',
    price: 85000,
    bodyStyle: 'hyper',
    defaultColor: '#6d28d9',
    defaultAccent: '#ef4444',
    baseStats: {
      topSpeedKmh: 372,
      acceleration: 95,
      handling: 93,
      braking: 92,
      nitro: 94,
    },
    description: 'Le Mans-inspired street weapon sculpted for 370+ km/h highway sprints.',
  },
  {
    id: 'valhalla_proto',
    name: 'Valhalla Apex One',
    brand: 'Kuroda Motorsport',
    category: 'Hypercar',
    price: 120000,
    bodyStyle: 'hyper',
    defaultColor: '#18181b',
    defaultAccent: '#3b82f6',
    baseStats: {
      topSpeedKmh: 396,
      acceleration: 99,
      handling: 97,
      braking: 96,
      nitro: 98,
    },
    description: 'Flagship prototype hypercar with unmatched downforce, titanium exhaust, and dual-stage nitro.',
  },
];

export function getDefaultCustomization(car: CarSpec): CarCustomization {
  return {
    color: car.defaultColor,
    accentColor: car.defaultAccent,
    rimColor: '#cbd5e1',
    spoilerStyle: car.bodyStyle === 'suv' ? 'none' : 'gt',
    upgrades: {
      engine: 1,
      speed: 1,
      handling: 1,
      braking: 1,
      nitro: 1,
    },
  };
}

export function getUpgradeCost(currentLevel: number): number {
  if (currentLevel >= 5) return 0;
  return 1500 * currentLevel * currentLevel;
}

export function getEffectiveStats(car: CarSpec, custom?: CarCustomization) {
  const u = custom?.upgrades ?? { engine: 1, speed: 1, handling: 1, braking: 1, nitro: 1 };
  const topSpeedKmh = Math.round(car.baseStats.topSpeedKmh + (u.speed - 1) * 11 + (u.engine - 1) * 4);
  const acceleration = Math.min(100, car.baseStats.acceleration + (u.engine - 1) * 5);
  const handling = Math.min(100, car.baseStats.handling + (u.handling - 1) * 5);
  const braking = Math.min(100, car.baseStats.braking + (u.braking - 1) * 5);
  const nitro = Math.min(100, car.baseStats.nitro + (u.nitro - 1) * 6);
  return { topSpeedKmh, acceleration, handling, braking, nitro };
}

export const UPGRADE_LABELS: Record<UpgradeKey, { label: string; detail: string }> = {
  engine: { label: 'Engine', detail: 'Boosts launch torque & acceleration' },
  speed: { label: 'Top Speed', detail: 'Extends final drive gear & max velocity' },
  handling: { label: 'Handling', detail: 'Improves steering response & corner grip' },
  braking: { label: 'Braking', detail: 'Reduces stopping distance into hairpins' },
  nitro: { label: 'Nitro', detail: 'Increases tank capacity & boost thrust' },
};
