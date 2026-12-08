import { App as CapApp } from '@capacitor/app';
import { Capacitor, registerPlugin } from '@capacitor/core';
import { SplashScreen } from '@capacitor/splash-screen';
import { StatusBar, Style } from '@capacitor/status-bar';

interface RacingNativePlugin {
  triggerHaptic(options: { durationMs?: number; amplitude?: number }): Promise<void>;
  setImmersiveMode(options: { enabled: boolean }): Promise<void>;
  getDeviceTier(): Promise<{
    tier: 'low' | 'medium' | 'high';
    totalRamMb: number;
    sdkInt: number;
    model: string;
  }>;
}

const RacingNative = registerPlugin<RacingNativePlugin>('RacingNative');

export async function initNativeMobile(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  try {
    await StatusBar.setStyle({ style: Style.Dark });
    await StatusBar.setBackgroundColor({ color: '#07090e' });
    await RacingNative.setImmersiveMode({ enabled: true });
  } catch {
    // Ignore on unsupported platforms
  }
  try {
    await SplashScreen.hide();
  } catch {
    // Ignore
  }
}

export function triggerRacingHaptic(durationMs = 45, amplitude = 190): void {
  if (Capacitor.isNativePlatform()) {
    void RacingNative.triggerHaptic({ durationMs, amplitude }).catch(() => {});
  } else if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    navigator.vibrate(durationMs);
  }
}

export async function getAndroidDeviceTier(): Promise<'low' | 'medium' | 'high' | null> {
  if (!Capacitor.isNativePlatform()) return null;
  try {
    const info = await RacingNative.getDeviceTier();
    return info.tier;
  } catch {
    return null;
  }
}

export function registerNativeBackHandler(onBack: () => boolean): () => void {
  if (!Capacitor.isNativePlatform()) return () => {};
  const listenerPromise = CapApp.addListener('backButton', ({ canGoBack }) => {
    const handled = onBack();
    if (!handled && !canGoBack) {
      void CapApp.exitApp();
    }
  });
  return () => {
    void listenerPromise.then((h) => h.remove());
  };
}
