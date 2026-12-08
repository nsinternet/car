import { useState } from 'react';
import { Download, Smartphone, WifiOff, X } from 'lucide-react';
import { sharedAudio } from '../engine/audio';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

export function PWAInstallButton({ compact = false }: { compact?: boolean }) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) return null;

  const handleAction = async () => {
    sharedAudio.playUiClick();
    if (isInstallable) {
      await install();
    } else {
      setShowGuide(true);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => void handleAction()}
        className={`h-10 rounded-lg border border-blue-500/40 bg-blue-600/20 hover:bg-blue-600/35 text-blue-200 text-xs font-semibold flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors ${
          compact ? 'px-3' : 'px-4'
        }`}
      >
        {isInstallable ? (
          <Download className="w-3.5 h-3.5 text-blue-400" />
        ) : (
          <Smartphone className="w-3.5 h-3.5 text-blue-400" />
        )}
        <span>{isInstallable ? 'Install App' : isIOS ? 'Add to Home' : 'Get Mobile App'}</span>
      </button>

      {showGuide && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-[#0c111d] border border-slate-800 rounded-2xl p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between gap-3">
              <h3 className="font-display text-lg font-bold text-white">
                Install on Your Phone
              </h3>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="w-8 h-8 rounded-lg bg-slate-900 border border-slate-700 text-slate-300 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {isIOS ? (
              <ol className="text-xs text-slate-300 space-y-2 list-decimal list-inside leading-relaxed">
                <li>Tap the <strong>Share</strong> icon in Safari’s bottom or top bar.</li>
                <li>Scroll down and tap <strong>Add to Home Screen</strong>.</li>
                <li>Tap <strong>Add</strong> to launch Ultimate Street Racer full-screen.</li>
              </ol>
            ) : (
              <ol className="text-xs text-slate-300 space-y-2 list-decimal list-inside leading-relaxed">
                <li>Open the browser menu (three dots) in Chrome / Edge on Android.</li>
                <li>Tap <strong>Install app</strong> or <strong>Add to Home screen</strong>.</li>
                <li>Or build the native APK from the bundled Capacitor `android/` project.</li>
              </ol>
            )}
            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="w-full h-10 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold"
            >
              Got It
            </button>
          </div>
        </div>
      )}
    </>
  );
}

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div className="fixed bottom-4 left-4 z-50 flex items-center gap-2 rounded-lg bg-amber-600 px-3.5 py-2 text-xs font-medium text-white shadow-lg border border-amber-400/40">
      <WifiOff className="w-3.5 h-3.5 shrink-0" />
      <span>Offline Mode · Local Save Active</span>
    </div>
  );
}
