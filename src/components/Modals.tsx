import { useEffect, useState } from 'react';
import { Award, CheckCircle2, Cloud, Coins, Gift, LogIn, LogOut, Smartphone, Trophy, X } from 'lucide-react';
import type { User } from 'firebase/auth';
import { CARS } from '../data/cars';
import { ACHIEVEMENTS, DAILY_REWARDS, RACE_MODES } from '../data/modes';
import { TRACKS } from '../data/tracks';
import { sharedAudio } from '../engine/audio';
import { fetchLeaderboard } from '../services/firebase';
import type { GameSettings, LeaderboardEntry, PlayerProgress, RaceModeId, TrackId } from '../types/game';
import { PWAInstallButton } from './PWAInstallButton';
import { formatRaceTime } from './RaceHud';

interface ModalShellProps {
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: React.ReactNode;
}

function ModalShell({ title, subtitle, onClose, children }: ModalShellProps) {
  return (
    <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
      <div className="w-full max-w-2xl max-h-[88vh] flex flex-col bg-[#0c111d] border border-slate-800 rounded-2xl overflow-hidden shadow-2xl">
        <div className="flex items-center justify-between gap-4 px-6 py-4 border-b border-slate-800">
          <div>
            <h2 className="font-display text-xl font-bold text-white">{title}</h2>
            {subtitle && <p className="text-xs text-slate-400 mt-0.5">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={() => {
              sharedAudio.playUiClick();
              onClose();
            }}
            className="w-9 h-9 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 flex items-center justify-center transition-colors"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-6 overflow-y-auto space-y-5">{children}</div>
      </div>
    </div>
  );
}

export function DailyRewardsModal({
  progress,
  onClaim,
  onClose,
}: {
  progress: PlayerProgress;
  onClaim: () => void;
  onClose: () => void;
}) {
  const today = new Date().toISOString().slice(0, 10);
  const alreadyClaimed = progress.lastDailyClaimDay === today;
  const activeDayIndex = progress.dailyStreak % DAILY_REWARDS.length;

  return (
    <ModalShell
      title="Daily Login Rewards"
      subtitle={`Current streak: ${progress.dailyStreak} day${progress.dailyStreak === 1 ? '' : 's'}`}
      onClose={onClose}
    >
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {DAILY_REWARDS.map((amount, idx) => {
          const isClaimedToday = alreadyClaimed && idx === (progress.dailyStreak - 1) % DAILY_REWARDS.length;
          const isNext = !alreadyClaimed && idx === activeDayIndex;
          const isPast = idx < activeDayIndex;

          return (
            <div
              key={idx}
              className={`p-4 rounded-xl border flex flex-col items-center text-center ${
                isNext
                  ? 'bg-blue-600/15 border-blue-500'
                  : isClaimedToday || isPast
                    ? 'bg-slate-900/80 border-emerald-500/40'
                    : 'bg-[#090d16] border-slate-800'
              }`}
            >
              <div className="text-xs text-slate-400">Day {idx + 1}</div>
              <Gift className={`w-6 h-6 my-2 ${isNext ? 'text-blue-400' : 'text-amber-400'}`} />
              <div className="font-mono-tabular text-sm font-bold text-white">
                +{amount.toLocaleString()}
              </div>
              <div className="text-[11px] text-slate-400 mt-0.5">Coins</div>
            </div>
          );
        })}
      </div>

      <div className="flex items-center justify-between pt-2 border-t border-slate-800">
        <span className="text-xs text-slate-400">
          {alreadyClaimed ? 'Today’s reward has been claimed. Come back tomorrow!' : 'Claim your daily coin drop now.'}
        </span>
        <button
          type="button"
          disabled={alreadyClaimed}
          onClick={() => {
            sharedAudio.playUiClick();
            onClaim();
          }}
          className={`h-10 px-5 rounded-lg text-xs font-semibold flex items-center gap-2 transition-colors ${
            alreadyClaimed
              ? 'bg-slate-800 text-slate-500 cursor-not-allowed'
              : 'bg-red-600 hover:bg-red-500 text-white'
          }`}
        >
          <Coins className="w-4 h-4" />
          {alreadyClaimed ? 'Claimed Today' : `Claim ${DAILY_REWARDS[activeDayIndex].toLocaleString()} Coins`}
        </button>
      </div>
    </ModalShell>
  );
}

export function AchievementsModal({
  progress,
  onClose,
}: {
  progress: PlayerProgress;
  onClose: () => void;
}) {
  return (
    <ModalShell
      title="Achievements"
      subtitle={`${progress.achievements.length} of ${ACHIEVEMENTS.length} milestones unlocked`}
      onClose={onClose}
    >
      <div className="space-y-3">
        {ACHIEVEMENTS.map((ach) => {
          const unlocked = progress.achievements.includes(ach.id);
          return (
            <div
              key={ach.id}
              className={`p-4 rounded-xl border flex items-center justify-between gap-4 ${
                unlocked ? 'bg-emerald-950/20 border-emerald-500/40' : 'bg-[#090d16] border-slate-800'
              }`}
            >
              <div className="flex items-start gap-3">
                <div
                  className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${
                    unlocked ? 'bg-emerald-500/20 text-emerald-400' : 'bg-slate-800 text-slate-500'
                  }`}
                >
                  {unlocked ? <CheckCircle2 className="w-5 h-5" /> : <Award className="w-5 h-5" />}
                </div>
                <div>
                  <div className="font-display text-sm font-bold text-white">{ach.title}</div>
                  <div className="text-xs text-slate-400 mt-0.5">{ach.description}</div>
                </div>
              </div>
              <div className="text-right shrink-0">
                <div className="font-mono-tabular text-xs font-bold text-amber-400">
                  +{ach.rewardCoins.toLocaleString()} coins
                </div>
                <div className="text-[11px] text-slate-400 mt-0.5">
                  {unlocked ? 'Unlocked' : 'Locked'}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </ModalShell>
  );
}

export function LeaderboardModal({
  user,
  onSignIn,
  onClose,
}: {
  user: User | null;
  onSignIn: () => Promise<void>;
  onClose: () => void;
}) {
  const [trackFilter, setTrackFilter] = useState<'all' | TrackId>('all');
  const [modeFilter, setModeFilter] = useState<'all' | RaceModeId>('all');
  const [rows, setRows] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setErrorMsg('');
    fetchLeaderboard(trackFilter, modeFilter)
      .then((res) => {
        if (active) setRows(res);
      })
      .catch((err) => {
        if (active) setErrorMsg(err instanceof Error ? err.message : 'Unable to load leaderboard');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [trackFilter, modeFilter]);

  return (
    <ModalShell
      title="Global Leaderboard"
      subtitle="Verified cloud race scores synced via Firebase Firestore"
      onClose={onClose}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={trackFilter}
            onChange={(e) => setTrackFilter(e.target.value as 'all' | TrackId)}
            className="h-9 px-3 rounded-lg bg-slate-900 border border-slate-700 text-xs text-slate-100"
          >
            <option value="all">All Tracks</option>
            {TRACKS.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>

          <select
            value={modeFilter}
            onChange={(e) => setModeFilter(e.target.value as 'all' | RaceModeId)}
            className="h-9 px-3 rounded-lg bg-slate-900 border border-slate-700 text-xs text-slate-100"
          >
            <option value="all">All Modes</option>
            {RACE_MODES.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
        </div>

        {!user && (
          <button
            type="button"
            onClick={() => void onSignIn()}
            className="h-9 px-3.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold flex items-center gap-1.5"
          >
            <LogIn className="w-3.5 h-3.5" />
            Sign In to Submit Scores
          </button>
        )}
      </div>

      {loading ? (
        <div className="py-10 text-center text-sm text-slate-400">Loading global standings...</div>
      ) : errorMsg ? (
        <div className="p-4 rounded-xl bg-red-950/30 border border-red-500/40 text-xs text-red-200">
          {errorMsg}
        </div>
      ) : rows.length === 0 ? (
        <div className="py-10 text-center text-sm text-slate-400">
          No cloud records for this filter yet. Sign in and finish a race to claim rank #1.
        </div>
      ) : (
        <div className="overflow-x-auto border border-slate-800 rounded-xl">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-900/90 text-slate-400 border-b border-slate-800">
              <tr>
                <th className="py-2.5 px-3">Rank</th>
                <th className="py-2.5 px-3">Driver</th>
                <th className="py-2.5 px-3">Vehicle</th>
                <th className="py-2.5 px-3">Best Lap</th>
                <th className="py-2.5 px-3">Top Speed</th>
                <th className="py-2.5 px-3 text-right">Score</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {rows.map((r, i) => {
                const carName = CARS.find((c) => c.id === r.carId)?.name ?? r.carId;
                return (
                  <tr key={r.id} className="hover:bg-slate-900/40">
                    <td className="py-2.5 px-3 font-mono-tabular font-bold text-slate-300">
                      #{i + 1}
                    </td>
                    <td className="py-2.5 px-3 font-medium text-white">
                      {r.driverName}
                      <div className="text-[11px] text-slate-400">
                        {TRACKS.find((t) => t.id === r.trackId)?.name ?? r.trackId}
                      </div>
                    </td>
                    <td className="py-2.5 px-3 text-slate-300">{carName}</td>
                    <td className="py-2.5 px-3 font-mono-tabular text-blue-400">
                      {r.bestLapMs > 0 ? formatRaceTime(r.bestLapMs) : '--:--.--'}
                    </td>
                    <td className="py-2.5 px-3 font-mono-tabular text-slate-300">
                      {r.topSpeedKmh} km/h
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono-tabular font-bold text-amber-400">
                      {r.score.toLocaleString()}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </ModalShell>
  );
}

export function SettingsModal({
  settings,
  driverName,
  user,
  onUpdateSettings,
  onUpdateDriverName,
  onSignIn,
  onSignOut,
  onClose,
}: {
  settings: GameSettings;
  driverName: string;
  user: User | null;
  onUpdateSettings: (next: GameSettings) => void;
  onUpdateDriverName: (name: string) => void;
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onClose: () => void;
}) {
  const [nameDraft, setNameDraft] = useState(driverName);

  return (
    <ModalShell
      title="Settings & Android Packaging"
      subtitle="Audio, graphics, controls, cloud profile, and Capacitor APK/AAB setup"
      onClose={onClose}
    >
      {/* Cloud Account */}
      <div className="p-4 rounded-xl bg-[#090d16] border border-slate-800 space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-sm font-display font-bold text-white">
            <Cloud className="w-4 h-4 text-blue-400" />
            Firebase Cloud Save
          </div>
          {user ? (
            <button
              type="button"
              onClick={() => void onSignOut()}
              className="h-8 px-3 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 flex items-center gap-1.5"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign Out
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void onSignIn()}
              className="h-8 px-3.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-xs font-semibold text-white flex items-center gap-1.5"
            >
              <LogIn className="w-3.5 h-3.5" />
              Sign In with Google
            </button>
          )}
        </div>
        <p className="text-xs text-slate-400">
          {user
            ? `Synced as ${user.displayName || user.email || user.uid}. Progress saves automatically after races and upgrades.`
            : 'Playing with local save. Sign in with Google to sync garage unlocks and submit verified leaderboard times.'}
        </p>

        <div className="flex items-center gap-2 pt-1">
          <input
            type="text"
            value={nameDraft}
            maxLength={32}
            onChange={(e) => setNameDraft(e.target.value)}
            placeholder="Driver Name"
            className="flex-1 h-9 px-3 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white"
          />
          <button
            type="button"
            onClick={() => {
              sharedAudio.playUiClick();
              onUpdateDriverName(nameDraft.trim() || 'Apex Driver');
            }}
            className="h-9 px-4 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-white"
          >
            Save Name
          </button>
        </div>
      </div>

      {/* Audio & Graphics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="p-4 rounded-xl bg-[#090d16] border border-slate-800 space-y-3">
          <div className="text-xs font-semibold text-slate-200">Audio Levels</div>
          {[
            { label: 'Master Volume', key: 'masterVolume' as const },
            { label: 'Engine & SFX', key: 'sfxVolume' as const },
            { label: 'Racing Synth Music', key: 'musicVolume' as const },
          ].map((item) => (
            <div key={item.key}>
              <div className="flex justify-between text-[11px] text-slate-400 mb-1">
                <span>{item.label}</span>
                <span className="font-mono-tabular">{Math.round(settings[item.key] * 100)}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={settings[item.key]}
                onChange={(e) =>
                  onUpdateSettings({ ...settings, [item.key]: Number(e.target.value) })
                }
                className="w-full accent-red-500"
              />
            </div>
          ))}
        </div>

        <div className="p-4 rounded-xl bg-[#090d16] border border-slate-800 space-y-3">
          <div className="text-xs font-semibold text-slate-200">Gameplay & Graphics</div>
          <div>
            <div className="text-[11px] text-slate-400 mb-1">Graphics Quality</div>
            <div className="grid grid-cols-3 gap-1.5">
              {(['low', 'medium', 'high'] as const).map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => onUpdateSettings({ ...settings, graphicsQuality: q })}
                  className={`py-1.5 rounded-lg text-xs capitalize border ${
                    settings.graphicsQuality === q
                      ? 'bg-blue-600 border-blue-500 text-white'
                      : 'bg-slate-900 border-slate-800 text-slate-400'
                  }`}
                >
                  {q}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="text-[11px] text-slate-400 mb-1">Acceleration Mode</div>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => onUpdateSettings({ ...settings, controlScheme: 'buttons' })}
                className={`py-1.5 rounded-lg text-xs border ${
                  settings.controlScheme === 'buttons'
                    ? 'bg-red-600 border-red-500 text-white'
                    : 'bg-slate-900 border-slate-800 text-slate-400'
                }`}
              >
                Manual Pedals
              </button>
              <button
                type="button"
                onClick={() => onUpdateSettings({ ...settings, controlScheme: 'auto_accel' })}
                className={`py-1.5 rounded-lg text-xs border ${
                  settings.controlScheme === 'auto_accel'
                    ? 'bg-red-600 border-red-500 text-white'
                    : 'bg-slate-900 border-slate-800 text-slate-400'
                }`}
              >
                Auto-Gas (Mobile)
              </button>
            </div>
          </div>

          <label className="flex items-center justify-between text-xs text-slate-300 pt-1">
            <span>Show Track Minimap</span>
            <input
              type="checkbox"
              checked={settings.showMinimap}
              onChange={(e) => onUpdateSettings({ ...settings, showMinimap: e.target.checked })}
              className="accent-blue-500 w-4 h-4"
            />
          </label>
        </div>
      </div>

      {/* Android Capacitor Build & Mobile Install */}
      <div className="p-4 rounded-xl bg-[#090d16] border border-slate-800 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-white">
            <Smartphone className="w-4 h-4 text-emerald-400" />
            Mobile App & Android Package (com.ultimatestreetracer.game)
          </div>
          <PWAInstallButton compact />
        </div>
        <p className="text-xs text-slate-400 leading-relaxed">
          Install directly to your phone home screen as a standalone app, or build the native Android APK / Google Play AAB from the bundled `android/` Capacitor project (see `ANDROID_BUILD.md`).
        </p>
      </div>
    </ModalShell>
  );
}

export function TrophyBadgeInline({ count }: { count: number }) {
  return (
    <span className="inline-flex items-center gap-1 text-xs font-mono-tabular text-amber-400">
      <Trophy className="w-3.5 h-3.5" />
      {count}
    </span>
  );
}
