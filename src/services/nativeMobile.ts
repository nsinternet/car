import { App as CapApp } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { SplashScreen } from '@capacitor/splash-screen';
import { StatusBar, Style } from '@capacitor/status-bar';

export async function initNativeMobile(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  try {
    await StatusBar.setStyle({ style: Style.Dark });
    await StatusBar.setBackgroundColor({ color: '#07090e' });
  } catch {
    // Ignore on unsupported platforms
  }
  try {
    await SplashScreen.hide();
  } catch {
    // Ignore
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
