import { useState } from 'react';
import { ArrowLeft, Car, Compass, Flag, Globe2, Play, Radio, Users } from 'lucide-react';
import { RACE_MODES } from '../data/modes';
import { TRACKS } from '../data/tracks';
import { sharedAudio } from '../engine/audio';
import type { RaceModeId, TrackId } from '../types/game';

interface RaceSetupScreenProps {
  selectedModeId: RaceModeId;
  selectedTrackId: TrackId;
  careerWins: number;
  selectedCarName: string;
  onSelectMode: (id: RaceModeId) => void;
  onSelectTrack: (id: TrackId) => void;
  onStartRace: () => void;
  onOpenGarage: () => void;
  onBack: () => void;
}

export function RaceSetupScreen({
  selectedModeId,
  selectedTrackId,
  careerWins,
  selectedCarName,
  onSelectMode,
  onSelectTrack,
  onStartRace,
  onOpenGarage,
  onBack,
}: RaceSetupScreenProps) {
  const [showMultiplayerInfo, setShowMultiplayerInfo] = useState(false);

  const activeMode = RACE_MODES.find((m) => m.id === selectedModeId) ?? RACE_MODES[0];
  const activeTrack = TRACKS.find((t) => t.id === selectedTrackId) ?? TRACKS[0];

  return (
    <div className="min-h-screen bg-[#07090e] text-slate-100 flex flex-col">
      <header className="flex items-center justify-between gap-6 px-5 sm:px-8 py-4 border-b border-slate-800/80 bg-[#0a0e18]">
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={() => {
              sharedAudio.playUiClick();
              onBack();
            }}
            className="h-10 px-3.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 text-xs font-medium flex items-center gap-2 whitespace-nowrap transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            Menu
          </button>
          <h1 className="font-display text-lg sm:text-xl font-bold text-white whitespace-nowrap">
            Race Modes & Circuits
          </h1>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => {
              sharedAudio.playUiClick();
              onOpenGarage();
            }}
            className="h-10 px-3.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-medium text-slate-200 flex items-center gap-2 whitespace-nowrap"
          >
            <Car className="w-4 h-4 text-blue-400" />
            <span className="hidden sm:inline">{selectedCarName}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              sharedAudio.playUiClick();
              onStartRace();
            }}
            className="h-10 px-5 rounded-lg bg-red-600 hover:bg-red-500 text-white text-xs font-semibold flex items-center gap-2 whitespace-nowrap transition-colors"
          >
            <Play className="w-4 h-4" />
            Start Race
          </button>
        </div>
      </header>

      <div className="flex-1 max-w-7xl w-full mx-auto px-5 sm:px-8 py-7 space-y-8">
        {/* Section 1: Race Modes */}
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-xl font-bold text-white">Select Game Mode</h2>
              <p className="text-xs text-slate-400">
                Career Tier {Math.floor(careerWins / 2) + 1} · {careerWins} Career Victories
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                sharedAudio.playUiClick();
                setShowMultiplayerInfo((v) => !v);
              }}
              className="h-9 px-3.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-blue-500/40 text-xs font-medium text-blue-300 flex items-center gap-2"
            >
              <Users className="w-3.5 h-3.5" />
              Multiplayer Architecture
            </button>
          </div>

          {showMultiplayerInfo && (
            <div className="p-4 rounded-xl bg-[#0d1424] border border-blue-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-sm font-display font-bold text-white">
                  <Radio className="w-4 h-4 text-blue-400" />
                  Multiplayer-Ready Telemetry & Room Protocol
                </div>
                <p className="text-xs text-slate-300 max-w-2xl leading-relaxed">
                  Each racer emits quantized spline-distance, lateral offset, heading, and velocity snapshots (`TelemetrySnapshot`) designed for Firestore / WebSocket room relays and ghost-lap synchronization across 6-car lobbies.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  onSelectMode('circuit');
                  setShowMultiplayerInfo(false);
                  onStartRace();
                }}
                className="h-9 px-4 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold whitespace-nowrap shrink-0"
              >
                Launch 6-Car Grid
              </button>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {RACE_MODES.map((m) => {
              const selected = m.id === selectedModeId;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    sharedAudio.playUiClick();
                    onSelectMode(m.id);
                  }}
                  className={`text-left p-4 rounded-xl border transition-colors ${
                    selected
                      ? 'bg-[#12192b] border-red-500'
                      : 'bg-[#0c111d] border-slate-800 hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs text-blue-400 font-medium">{m.tagline}</span>
                    <span className="text-xs font-mono-tabular text-amber-400">
                      {m.rewardMultiplier}x Payout
                    </span>
                  </div>
                  <div className="font-display text-lg font-bold text-white mt-1">{m.name}</div>
                  <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">{m.description}</p>
                  <div className="mt-3 pt-2.5 border-t border-slate-800/80 flex items-center gap-3 text-[11px] text-slate-400">
                    <span>{m.id === 'free_drive' ? 'Endless Laps' : `${m.laps} Laps`}</span>
                    <span aria-hidden="true">·</span>
                    <span>{m.opponentsCount} Rivals</span>
                    <span aria-hidden="true">·</span>
                    <span>{m.trafficDensity > 0 ? `${m.trafficDensity} Traffic` : 'Closed Track'}</span>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Section 2: 6 Racing Environments */}
        <section className="space-y-3">
          <div className="flex items-center gap-2">
            <Globe2 className="w-4 h-4 text-blue-400" />
            <h2 className="font-display text-xl font-bold text-white">Select Environment</h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {TRACKS.map((t) => {
              const selected = t.id === selectedTrackId;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    sharedAudio.playUiClick();
                    onSelectTrack(t.id);
                  }}
                  className={`group text-left rounded-xl border overflow-hidden transition-colors ${
                    selected
                      ? 'bg-[#12192b] border-blue-500'
                      : 'bg-[#0c111d] border-slate-800 hover:border-slate-700'
                  }`}
                >
                  <div className="relative h-32 w-full overflow-hidden bg-slate-900">
                    {t.previewImage ? (
                      <img
                        src={t.previewImage}
                        alt={t.name}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                    ) : (
                      <div
                        className="w-full h-full flex items-center justify-center"
                        style={{
                          background: `linear-gradient(135deg, ${t.skyColor} 0%, ${t.groundColor} 100%)`,
                        }}
                      >
                        <Compass className="w-8 h-8 text-white/40" />
                      </div>
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-[#0c111d] via-black/30 to-transparent" />
                    <div className="absolute bottom-2.5 left-3.5 right-3.5 flex items-center justify-between text-xs">
                      <span className="text-slate-200 font-medium">{t.subtitle}</span>
                      <span className="font-mono-tabular text-slate-300">{t.difficulty}</span>
                    </div>
                  </div>
                  <div className="p-4">
                    <div className="font-display text-base font-bold text-white">{t.name}</div>
                    <div className="text-xs text-slate-400 mt-1">
                      {t.environment} · {(t.lengthMeters / 1000).toFixed(2)} km loop
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Bottom Launch Bar */}
        <div className="p-5 rounded-2xl bg-[#0c111d] border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-0.5">
            <div className="text-xs text-slate-400">Ready on Grid</div>
            <div className="font-display text-lg font-bold text-white">
              {activeMode.name} at {activeTrack.name} · {selectedCarName}
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              sharedAudio.playUiClick();
              onStartRace();
            }}
            className="h-12 px-7 rounded-xl bg-red-600 hover:bg-red-500 text-white font-display font-bold text-sm flex items-center justify-center gap-2 whitespace-nowrap transition-colors"
          >
            <Flag className="w-4 h-4" />
            Launch Race
          </button>
        </div>
      </div>
    </div>
  );
}
