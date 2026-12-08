import { useState } from 'react';
import { ArrowLeft, Check, Coins, Lock, Palette, Play, Wrench } from 'lucide-react';
import {
  CARS,
  getDefaultCustomization,
  getEffectiveStats,
  getUpgradeCost,
  PAINT_SWATCHES,
  RIM_SWATCHES,
  UPGRADE_LABELS,
} from '../data/cars';
import { sharedAudio } from '../engine/audio';
import type { CarCategory, CarCustomization, PlayerProgress, UpgradeKey } from '../types/game';
import { GarageCanvas } from './GarageCanvas';

interface GarageScreenProps {
  progress: PlayerProgress;
  initialTab?: 'cars' | 'tune';
  onSelectCar: (carId: string) => void;
  onUnlockCar: (carId: string, price: number) => void;
  onUpdateCustomization: (carId: string, custom: CarCustomization) => void;
  onUpgradeCar: (carId: string, key: UpgradeKey, cost: number) => void;
  onBack: () => void;
  onRaceNow: () => void;
}

const CATEGORIES: Array<'All' | CarCategory> = [
  'All',
  'Sports Car',
  'Muscle Car',
  'Supercar',
  'Hypercar',
  'SUV',
];

export function GarageScreen({
  progress,
  initialTab = 'cars',
  onSelectCar,
  onUnlockCar,
  onUpdateCustomization,
  onUpgradeCar,
  onBack,
  onRaceNow,
}: GarageScreenProps) {
  const [tab, setTab] = useState<'cars' | 'tune'>(initialTab);
  const [category, setCategory] = useState<'All' | CarCategory>('All');
  const [viewedCarId, setViewedCarId] = useState<string>(progress.selectedCarId);

  const viewedCar = CARS.find((c) => c.id === viewedCarId) ?? CARS[0];
  const isOwned = progress.ownedCarIds.includes(viewedCar.id);
  const isSelected = progress.selectedCarId === viewedCar.id;
  const customization =
    progress.carCustomizations[viewedCar.id] ?? getDefaultCustomization(viewedCar);
  const effectiveStats = getEffectiveStats(viewedCar, customization);

  const filteredCars =
    category === 'All' ? CARS : CARS.filter((c) => c.category === category);

  return (
    <div className="min-h-screen bg-[#07090e] text-slate-100 flex flex-col">
      {/* Top Bar */}
      <header className="flex items-center justify-between gap-6 px-5 sm:px-8 py-4 border-b border-slate-800/80 bg-[#0a0e18]">
        <div className="flex items-center gap-4 min-w-0">
          <button
            type="button"
            onClick={() => {
              sharedAudio.playUiClick();
              onBack();
            }}
            className="h-10 px-3.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 text-xs font-medium flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            Menu
          </button>
          <h1 className="font-display text-lg sm:text-xl font-bold tracking-tight text-white whitespace-nowrap shrink-0">
            Garage & Showroom
          </h1>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-900 rounded-lg border border-slate-800 shrink-0">
          <button
            type="button"
            onClick={() => {
              sharedAudio.playUiClick();
              setTab('cars');
            }}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md whitespace-nowrap transition-colors ${
              tab === 'cars' ? 'bg-red-600 text-white' : 'text-slate-400 hover:text-white'
            }`}
          >
            Car Selection
          </button>
          <button
            type="button"
            onClick={() => {
              sharedAudio.playUiClick();
              setTab('tune');
            }}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md whitespace-nowrap transition-colors ${
              tab === 'tune' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'
            }`}
          >
            Paint & Upgrades
          </button>
        </div>

        <div className="flex items-center gap-4 shrink-0">
          <div className="flex items-center gap-2 text-sm font-mono-tabular font-bold text-amber-400 whitespace-nowrap">
            <Coins className="w-4 h-4" />
            {progress.coins.toLocaleString()}
          </div>
          <button
            type="button"
            onClick={() => {
              sharedAudio.playUiClick();
              onRaceNow();
            }}
            className="h-10 px-4 rounded-lg bg-red-600 hover:bg-red-500 text-white text-xs font-semibold flex items-center gap-2 whitespace-nowrap transition-colors"
          >
            <Play className="w-3.5 h-3.5" />
            Race Car
          </button>
        </div>
      </header>

      {/* Main Split Workspace */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 min-h-0">
        {/* Left: 3D Showroom Viewport + Live Specs */}
        <div className="lg:col-span-7 relative flex flex-col min-h-[380px] lg:min-h-[600px] border-b lg:border-b-0 lg:border-r border-slate-800/80">
          <div className="relative flex-1 bg-[#090c14]">
            <GarageCanvas car={viewedCar} customization={customization} />

            {/* Top-left Car Identity Overlay (Unboxed Typography) */}
            <div className="pointer-events-none absolute top-5 left-5 right-5 flex flex-wrap items-start justify-between gap-4">
              <div>
                <div className="text-xs text-blue-400 font-medium">
                  {viewedCar.brand} · {viewedCar.category}
                </div>
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-white mt-0.5">
                  {viewedCar.name}
                </h2>
                <p className="text-xs text-slate-300 max-w-md mt-1 leading-relaxed">
                  {viewedCar.description}
                </p>
              </div>
              <div className="text-right">
                <div className="text-xs text-slate-400">Drag to Rotate 360°</div>
                <div className="font-display text-2xl font-bold text-white tabular-nums mt-0.5">
                  {effectiveStats.topSpeedKmh} <span className="text-xs text-slate-400">KM/H</span>
                </div>
              </div>
            </div>

            {/* Bottom Performance Strip */}
            <div className="pointer-events-auto absolute bottom-4 left-4 right-4 bg-[#0b0f1b]/95 border border-slate-800 rounded-xl p-4">
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                {[
                  { label: 'Top Speed', val: `${effectiveStats.topSpeedKmh} km/h`, pct: (effectiveStats.topSpeedKmh / 420) * 100 },
                  { label: 'Acceleration', val: `${effectiveStats.acceleration}/100`, pct: effectiveStats.acceleration },
                  { label: 'Handling', val: `${effectiveStats.handling}/100`, pct: effectiveStats.handling },
                  { label: 'Braking', val: `${effectiveStats.braking}/100`, pct: effectiveStats.braking },
                  { label: 'Nitro Boost', val: `${effectiveStats.nitro}/100`, pct: effectiveStats.nitro },
                ].map((stat) => (
                  <div key={stat.label}>
                    <div className="flex items-center justify-between text-[11px] text-slate-400">
                      <span>{stat.label}</span>
                      <span className="font-mono-tabular text-slate-200">{stat.val}</span>
                    </div>
                    <div className="mt-1.5 h-1.5 bg-slate-800 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-red-500 to-blue-500 transition-all duration-200"
                        style={{ width: `${Math.min(100, stat.pct)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>

              <div className="mt-3 pt-3 border-t border-slate-800/80 flex items-center justify-between gap-3">
                <div className="text-xs text-slate-400">
                  {isOwned
                    ? isSelected
                      ? 'Active vehicle in your starting grid'
                      : 'Owned in your garage'
                    : `Unlock Price: ${viewedCar.price.toLocaleString()} coins`}
                </div>
                {isOwned ? (
                  <button
                    type="button"
                    onClick={() => {
                      sharedAudio.playUiClick();
                      onSelectCar(viewedCar.id);
                    }}
                    disabled={isSelected}
                    className={`h-10 px-5 rounded-lg text-xs font-semibold flex items-center gap-2 whitespace-nowrap transition-colors ${
                      isSelected
                        ? 'bg-slate-800 text-blue-400 cursor-default'
                        : 'bg-blue-600 hover:bg-blue-500 text-white'
                    }`}
                  >
                    <Check className="w-4 h-4" />
                    {isSelected ? 'Selected Vehicle' : 'Select This Car'}
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={progress.coins < viewedCar.price}
                    onClick={() => {
                      sharedAudio.playUiClick();
                      onUnlockCar(viewedCar.id, viewedCar.price);
                    }}
                    className={`h-10 px-5 rounded-lg text-xs font-semibold flex items-center gap-2 whitespace-nowrap transition-colors ${
                      progress.coins >= viewedCar.price
                        ? 'bg-red-600 hover:bg-red-500 text-white'
                        : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                    }`}
                  >
                    <Lock className="w-4 h-4" />
                    {progress.coins >= viewedCar.price
                      ? `Unlock (${viewedCar.price.toLocaleString()} Coins)`
                      : `Need ${(viewedCar.price - progress.coins).toLocaleString()} More`}
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Right: Vehicle Roster OR Tuning & Paint Panel */}
        <div className="lg:col-span-5 bg-[#0a0e18] p-5 sm:p-6 overflow-y-auto max-h-[calc(100vh-73px)]">
          {tab === 'cars' ? (
            <div className="space-y-5">
              <div>
                <h3 className="font-display text-base font-bold text-white">Vehicle Classes</h3>
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {CATEGORIES.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => {
                        sharedAudio.playUiClick();
                        setCategory(cat);
                      }}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
                        category === cat
                          ? 'bg-blue-600 text-white'
                          : 'bg-slate-900 text-slate-400 hover:text-white border border-slate-800'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2.5">
                {filteredCars.map((c) => {
                  const owned = progress.ownedCarIds.includes(c.id);
                  const active = progress.selectedCarId === c.id;
                  const viewing = viewedCar.id === c.id;
                  const custom = progress.carCustomizations[c.id];
                  const stats = getEffectiveStats(c, custom);

                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => {
                        sharedAudio.playUiClick();
                        setViewedCarId(c.id);
                      }}
                      className={`w-full text-left p-4 rounded-xl border transition-colors ${
                        viewing
                          ? 'bg-[#121829] border-blue-500'
                          : 'bg-[#0e1320] border-slate-800 hover:border-slate-700'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div>
                          <div className="text-xs text-slate-400">
                            {c.brand} · {c.category}
                          </div>
                          <div className="font-display text-base font-bold text-white mt-0.5">
                            {c.name}
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          {active ? (
                            <span className="text-xs font-semibold text-blue-400">Equipped</span>
                          ) : owned ? (
                            <span className="text-xs font-medium text-emerald-400">Owned</span>
                          ) : (
                            <span className="text-xs font-mono-tabular font-semibold text-amber-400">
                              {c.price.toLocaleString()} coins
                            </span>
                          )}
                          <div className="text-xs font-mono-tabular text-slate-400 mt-0.5">
                            {stats.topSpeedKmh} km/h
                          </div>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="space-y-6">
              {!isOwned && (
                <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-200">
                  Unlock {viewedCar.name} in Car Selection first to apply permanent paint and performance upgrades.
                </div>
              )}

              {/* Paint & Visual Customization */}
              <div className="space-y-4">
                <div className="flex items-center gap-2 text-sm font-display font-bold text-white">
                  <Palette className="w-4 h-4 text-blue-400" />
                  Body Paint & Aero Trim
                </div>

                <div>
                  <div className="text-xs text-slate-400 mb-2">Primary Paint</div>
                  <div className="flex flex-wrap gap-2">
                    {PAINT_SWATCHES.map((sw) => (
                      <button
                        key={sw.hex}
                        type="button"
                        disabled={!isOwned}
                        title={sw.name}
                        onClick={() => {
                          sharedAudio.playUiClick();
                          onUpdateCustomization(viewedCar.id, {
                            ...customization,
                            color: sw.hex,
                          });
                        }}
                        className={`w-9 h-9 rounded-lg border-2 transition-transform ${
                          customization.color === sw.hex
                            ? 'border-white scale-105'
                            : 'border-slate-700 hover:scale-105'
                        } disabled:opacity-40`}
                        style={{ backgroundColor: sw.hex }}
                      />
                    ))}
                  </div>
                </div>

                <div>
                  <div className="text-xs text-slate-400 mb-2">Racing Accent Stripe</div>
                  <div className="flex flex-wrap gap-2">
                    {PAINT_SWATCHES.map((sw) => (
                      <button
                        key={sw.hex}
                        type="button"
                        disabled={!isOwned}
                        title={sw.name}
                        onClick={() => {
                          sharedAudio.playUiClick();
                          onUpdateCustomization(viewedCar.id, {
                            ...customization,
                            accentColor: sw.hex,
                          });
                        }}
                        className={`w-8 h-8 rounded-lg border-2 ${
                          customization.accentColor === sw.hex
                            ? 'border-white'
                            : 'border-slate-700'
                        } disabled:opacity-40`}
                        style={{ backgroundColor: sw.hex }}
                      />
                    ))}
                  </div>
                </div>

                <div>
                  <div className="text-xs text-slate-400 mb-2">Wheel Rim Finish</div>
                  <div className="flex flex-wrap gap-2">
                    {RIM_SWATCHES.map((sw) => (
                      <button
                        key={sw.hex}
                        type="button"
                        disabled={!isOwned}
                        title={sw.name}
                        onClick={() => {
                          sharedAudio.playUiClick();
                          onUpdateCustomization(viewedCar.id, {
                            ...customization,
                            rimColor: sw.hex,
                          });
                        }}
                        className={`px-3 py-1.5 rounded-lg text-xs border transition-colors ${
                          customization.rimColor === sw.hex
                            ? 'border-blue-500 bg-blue-600/20 text-white'
                            : 'border-slate-800 bg-slate-900 text-slate-300'
                        } disabled:opacity-40`}
                      >
                        {sw.name}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="text-xs text-slate-400 mb-2">Rear Wing Aero</div>
                  <div className="grid grid-cols-3 gap-2">
                    {(['none', 'gt', 'carbon'] as const).map((wing) => (
                      <button
                        key={wing}
                        type="button"
                        disabled={!isOwned}
                        onClick={() => {
                          sharedAudio.playUiClick();
                          onUpdateCustomization(viewedCar.id, {
                            ...customization,
                            spoilerStyle: wing,
                          });
                        }}
                        className={`py-2 px-3 rounded-lg text-xs font-medium capitalize border transition-colors ${
                          customization.spoilerStyle === wing
                            ? 'border-red-500 bg-red-600/20 text-white'
                            : 'border-slate-800 bg-slate-900 text-slate-400 hover:text-white'
                        } disabled:opacity-40`}
                      >
                        {wing === 'none' ? 'Clean Deck' : wing === 'gt' ? 'GT Wing' : 'Carbon Aero'}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Performance Upgrades */}
              <div className="pt-4 border-t border-slate-800 space-y-3">
                <div className="flex items-center gap-2 text-sm font-display font-bold text-white">
                  <Wrench className="w-4 h-4 text-red-400" />
                  Performance Upgrades
                </div>

                {(Object.keys(UPGRADE_LABELS) as UpgradeKey[]).map((key) => {
                  const lvl = customization.upgrades[key];
                  const cost = getUpgradeCost(lvl);
                  const canAfford = isOwned && lvl < 5 && progress.coins >= cost;
                  return (
                    <div
                      key={key}
                      className="p-3.5 rounded-xl bg-[#0e1320] border border-slate-800 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-semibold text-white">
                            {UPGRADE_LABELS[key].label}
                          </span>
                          <span className="text-xs font-mono-tabular text-blue-400">
                            Stage {lvl}/5
                          </span>
                        </div>
                        <div className="text-xs text-slate-400 truncate mt-0.5">
                          {UPGRADE_LABELS[key].detail}
                        </div>
                        <div className="flex gap-1 mt-2">
                          {[1, 2, 3, 4, 5].map((s) => (
                            <span
                              key={s}
                              className={`h-1.5 w-6 rounded-sm ${
                                s <= lvl ? 'bg-red-500' : 'bg-slate-800'
                              }`}
                            />
                          ))}
                        </div>
                      </div>

                      <button
                        type="button"
                        disabled={!canAfford}
                        onClick={() => {
                          sharedAudio.playUiClick();
                          onUpgradeCar(viewedCar.id, key, cost);
                        }}
                        className={`h-10 px-3.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                          lvl >= 5
                            ? 'bg-slate-800 text-emerald-400 cursor-default'
                            : canAfford
                              ? 'bg-blue-600 hover:bg-blue-500 text-white'
                              : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                        }`}
                      >
                        {lvl >= 5 ? 'Maxed' : `${cost.toLocaleString()} Coins`}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
