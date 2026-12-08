import { ArrowLeft, ArrowRight, Camera, Flag, Flame, Pause, RotateCcw, Volume2, VolumeX } from 'lucide-react';
import type { RaceControlInputs } from './RaceCanvas';
import type { GameSettings, RaceModeSpec, TelemetrySnapshot, TrackSpec } from '../types/game';

interface RaceHudProps {
  telemetry: TelemetrySnapshot;
  mode: RaceModeSpec;
  track: TrackSpec;
  settings: GameSettings;
  paused: boolean;
  isTouchDevice: boolean;
  muted: boolean;
  touchInputsRef: React.MutableRefObject<RaceControlInputs>;
  onPauseToggle: () => void;
  onRestart: () => void;
  onExit: () => void;
  onFinishFreeDrive: () => void;
  onCycleCamera: () => void;
  onToggleMute: () => void;
}

export function formatRaceTime(ms: number): string {
  const safe = Math.max(0, Math.floor(ms));
  const mins = Math.floor(safe / 60000);
  const secs = Math.floor((safe % 60000) / 1000);
  const millis = Math.floor((safe % 1000) / 10);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(millis).padStart(2, '0')}`;
}

export function RaceHud({
  telemetry,
  mode,
  track,
  settings,
  paused,
  isTouchDevice,
  muted,
  touchInputsRef,
  onPauseToggle,
  onRestart,
  onExit,
  onFinishFreeDrive,
  onCycleCamera,
  onToggleMute,
}: RaceHudProps) {
  const bindTouch = (key: keyof RaceControlInputs) => ({
    onPointerDown: (e: React.PointerEvent) => {
      e.preventDefault();
      touchInputsRef.current[key] = true;
    },
    onPointerUp: (e: React.PointerEvent) => {
      e.preventDefault();
      touchInputsRef.current[key] = false;
    },
    onPointerLeave: () => {
      touchInputsRef.current[key] = false;
    },
    onPointerCancel: () => {
      touchInputsRef.current[key] = false;
    },
  });

  const rpmPct = Math.min(100, Math.max(8, (telemetry.rpm / 8500) * 100));

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-3 sm:p-5 select-none">
      {/* Nitro Speed-Line Vignette */}
      {telemetry.isBoosting && !paused && (
        <div
          className="pointer-events-none fixed inset-0 z-10"
          style={{
            background:
              'radial-gradient(circle at center, transparent 48%, rgba(37,99,235,0.22) 85%, rgba(239,68,68,0.28) 100%)',
          }}
        />
      )}

      {/* Top HUD Bar */}
      <div className="relative z-20 flex items-start justify-between gap-3">
        {/* Left: Position, Lap, Timer */}
        <div className="flex flex-wrap items-center gap-3 bg-[#080b13]/85 border border-white/10 rounded-xl px-4 py-2.5">
          {mode.id !== 'free_drive' && (
            <div className="pr-3 border-r border-white/10">
              <div className="text-[11px] text-slate-400">Position</div>
              <div className="font-display text-2xl font-bold tabular-nums text-white leading-tight">
                {telemetry.position}
                <span className="text-sm text-slate-400 font-normal">/{telemetry.totalRacers}</span>
              </div>
            </div>
          )}

          <div className="pr-3 border-r border-white/10">
            <div className="text-[11px] text-slate-400">
              {mode.id === 'free_drive' ? 'Laps Cruised' : 'Lap'}
            </div>
            <div className="font-display text-2xl font-bold tabular-nums text-white leading-tight">
              {telemetry.lap}
              {mode.id !== 'free_drive' && (
                <span className="text-sm text-slate-400 font-normal">/{telemetry.totalLaps}</span>
              )}
            </div>
          </div>

          <div className="pr-3 border-r border-white/10">
            <div className="text-[11px] text-slate-400">Time</div>
            <div className="font-mono-tabular text-lg font-bold text-blue-400 leading-tight">
              {formatRaceTime(telemetry.raceTimeMs)}
            </div>
          </div>

          <div>
            <div className="text-[11px] text-slate-400">
              {mode.id === 'drift' ? 'Drift Score' : mode.id === 'traffic' ? 'Near Misses' : 'Best Lap'}
            </div>
            <div className="font-mono-tabular text-lg font-bold text-red-400 leading-tight">
              {mode.id === 'drift'
                ? telemetry.driftScore.toLocaleString()
                : mode.id === 'traffic'
                  ? telemetry.nearMisses
                  : telemetry.bestLapMs > 0
                    ? formatRaceTime(telemetry.bestLapMs)
                    : '--:--.--'}
            </div>
          </div>
        </div>

        {/* Right: Quick Controls + Minimap */}
        <div className="pointer-events-auto flex items-center gap-2">
          {settings.showMinimap && (
            <div className="hidden sm:flex items-center justify-center w-24 h-24 rounded-xl bg-[#080b13]/85 border border-white/10 p-2">
              <svg viewBox="-120 -260 580 650" className="w-full h-full overflow-visible">
                <circle cx="170" cy="70" r="230" fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth="14" />
                {telemetry.racerCoords.map((rc, idx) => (
                  <circle
                    key={idx}
                    cx={rc.x}
                    cy={rc.z}
                    r={rc.isPlayer ? 22 : 15}
                    fill={rc.isPlayer ? '#ef4444' : '#3b82f6'}
                  />
                ))}
              </svg>
            </div>
          )}

          <button
            type="button"
            onClick={onCycleCamera}
            title="Switch Camera"
            className="h-11 px-3 bg-[#080b13]/85 hover:bg-slate-800 border border-white/10 rounded-xl text-slate-200 flex items-center gap-1.5 text-xs font-medium whitespace-nowrap transition-colors"
          >
            <Camera className="w-4 h-4 text-blue-400" />
            <span className="hidden md:inline capitalize">{settings.cameraMode}</span>
          </button>

          <button
            type="button"
            onClick={onToggleMute}
            title="Toggle Audio"
            className="h-11 w-11 bg-[#080b13]/85 hover:bg-slate-800 border border-white/10 rounded-xl text-slate-200 flex items-center justify-center transition-colors"
          >
            {muted ? <VolumeX className="w-4 h-4 text-red-400" /> : <Volume2 className="w-4 h-4 text-blue-400" />}
          </button>

          <button
            type="button"
            onClick={onPauseToggle}
            title="Pause Race"
            className="h-11 px-3.5 bg-[#080b13]/85 hover:bg-red-600/90 border border-white/10 rounded-xl text-white flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap transition-colors"
          >
            <Pause className="w-4 h-4" />
            <span className="hidden sm:inline">Pause</span>
          </button>
        </div>
      </div>

      {/* Center Warnings / Countdown / Active Drift Callout */}
      <div className="relative z-20 flex flex-col items-center justify-center pointer-events-none">
        {telemetry.countdownValue > 0 && (
          <div className="font-display text-7xl sm:text-8xl font-bold text-white drop-shadow-[0_4px_24px_rgba(239,68,68,0.75)]">
            {telemetry.countdownValue}
          </div>
        )}
        {telemetry.countdownValue === 0 && (
          <div className="font-display text-6xl sm:text-7xl font-bold text-blue-400 drop-shadow-[0_4px_24px_rgba(59,130,246,0.85)]">
            GO!
          </div>
        )}
        {telemetry.wrongWay && !paused && (
          <div className="mt-3 px-4 py-1.5 bg-red-600/90 text-white font-display font-bold text-lg rounded-lg">
            Wrong Way
          </div>
        )}
        {telemetry.activeDriftPoints > 15 && !paused && (
          <div className="mt-2 px-4 py-1 bg-[#080b13]/85 border border-blue-500/40 rounded-lg text-blue-300 font-display font-bold text-lg tabular-nums">
            Drift +{telemetry.activeDriftPoints}
          </div>
        )}
      </div>

      {/* Bottom Controls & Speedometer */}
      <div className="relative z-20 flex items-end justify-between gap-4">
        {/* Left Touch Controls */}
        <div className="pointer-events-auto flex items-center gap-2.5 touch-none">
          <button
            type="button"
            aria-label="Steer Left"
            {...bindTouch('left')}
            className="w-16 h-16 sm:w-18 sm:h-18 rounded-2xl bg-[#0b101d]/85 active:bg-blue-600 border border-white/15 flex items-center justify-center text-white shadow-lg transition-colors"
          >
            <ArrowLeft className="w-7 h-7" />
          </button>
          <button
            type="button"
            aria-label="Steer Right"
            {...bindTouch('right')}
            className="w-16 h-16 sm:w-18 sm:h-18 rounded-2xl bg-[#0b101d]/85 active:bg-blue-600 border border-white/15 flex items-center justify-center text-white shadow-lg transition-colors"
          >
            <ArrowRight className="w-7 h-7" />
          </button>
        </div>

        {/* Center Desktop Controls Hint + Track Name */}
        <div className="hidden lg:flex flex-col items-center gap-1 pb-1">
          <div className="text-xs text-slate-300 bg-[#080b13]/80 border border-white/10 rounded-lg px-3.5 py-1.5">
            {track.name} · {mode.name} · WASD / Arrows to Drive · Space: Drift · Shift: Nitro · Esc: Pause
          </div>
        </div>

        {/* Right Speedometer + Touch Pedals */}
        <div className="flex items-end gap-3">
          {/* Speedometer Cluster */}
          <div className="bg-[#080b13]/90 border border-white/10 rounded-xl px-4 py-3 min-w-[168px]">
            <div className="flex items-baseline justify-between gap-3">
              <div>
                <span className="font-display text-4xl font-bold tabular-nums text-white">
                  {telemetry.speedKmh}
                </span>
                <span className="ml-1 text-xs text-slate-400">KM/H</span>
              </div>
              <div className="font-display text-xl font-bold text-red-400 tabular-nums">
                {telemetry.gear === 0 ? 'R' : `G${telemetry.gear}`}
              </div>
            </div>

            {/* RPM Bar */}
            <div className="mt-2 h-1.5 w-full bg-slate-800 rounded-full overflow-hidden">
              <div
                className={`h-full transition-all duration-75 ${
                  rpmPct > 84 ? 'bg-red-500' : 'bg-blue-500'
                }`}
                style={{ width: `${rpmPct}%` }}
              />
            </div>

            {/* Nitro Bar */}
            <div className="mt-2 flex items-center justify-between text-[11px] text-slate-400">
              <span>Nitro</span>
              <span className="font-mono-tabular text-blue-300">{telemetry.nitro}%</span>
            </div>
            <div className="mt-1 h-1.5 w-full bg-slate-800 rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-blue-600 to-cyan-400 transition-all duration-75"
                style={{ width: `${telemetry.nitro}%` }}
              />
            </div>
          </div>

          {/* Right Touch Action Buttons */}
          <div className={`pointer-events-auto grid grid-cols-2 gap-2 touch-none ${isTouchDevice ? '' : 'opacity-90'}`}>
            <button
              type="button"
              {...bindTouch('nitro')}
              className="h-14 px-3.5 rounded-xl bg-blue-600/85 active:bg-blue-500 border border-blue-400/40 text-white font-display font-bold text-xs flex items-center justify-center gap-1"
            >
              <Flame className="w-4 h-4" />
              Nitro
            </button>
            <button
              type="button"
              {...bindTouch('handbrake')}
              className="h-14 px-3.5 rounded-xl bg-slate-800/90 active:bg-amber-600 border border-white/15 text-white font-display font-bold text-xs flex items-center justify-center"
            >
              Drift
            </button>
            <button
              type="button"
              {...bindTouch('brake')}
              className="h-14 px-3.5 rounded-xl bg-red-900/85 active:bg-red-600 border border-red-500/40 text-white font-display font-bold text-xs flex items-center justify-center"
            >
              Brake
            </button>
            <button
              type="button"
              {...bindTouch('accelerate')}
              className="h-14 px-4 rounded-xl bg-red-600/90 active:bg-red-500 border border-red-400/40 text-white font-display font-bold text-xs flex items-center justify-center"
            >
              Gas
            </button>
          </div>
        </div>
      </div>

      {/* Pause Overlay */}
      {paused && (
        <div className="pointer-events-auto fixed inset-0 z-40 bg-black/80 flex items-center justify-center p-4">
          <div className="max-w-sm w-full bg-[#0c111d] border border-slate-800 rounded-2xl p-6 space-y-4">
            <div className="text-center">
              <h2 className="font-display text-2xl font-bold text-white">Race Paused</h2>
              <p className="text-xs text-slate-400 mt-1">
                {track.name} · {mode.name}
              </p>
            </div>
            <div className="space-y-2.5 pt-2">
              <button
                type="button"
                onClick={onPauseToggle}
                className="w-full py-3 px-4 rounded-xl bg-red-600 hover:bg-red-500 text-white font-semibold text-sm transition-colors"
              >
                Resume Race
              </button>
              <button
                type="button"
                onClick={onRestart}
                className="w-full py-3 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-100 font-medium text-sm flex items-center justify-center gap-2 transition-colors"
              >
                <RotateCcw className="w-4 h-4" />
                Restart Event
              </button>
              {mode.id === 'free_drive' && (
                <button
                  type="button"
                  onClick={onFinishFreeDrive}
                  className="w-full py-3 px-4 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-medium text-sm flex items-center justify-center gap-2 transition-colors"
                >
                  <Flag className="w-4 h-4" />
                  Finish & Collect Coins
                </button>
              )}
              <button
                type="button"
                onClick={onExit}
                className="w-full py-3 px-4 rounded-xl bg-transparent hover:bg-slate-800/70 border border-slate-700 text-slate-300 font-medium text-sm transition-colors"
              >
                Exit to Main Menu
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
