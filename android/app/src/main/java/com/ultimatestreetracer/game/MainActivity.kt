package com.ultimatestreetracer.game

import android.os.Bundle
import android.view.View
import android.view.WindowManager
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import com.getcapacitor.BridgeActivity

class MainActivity : BridgeActivity() {

    override fun onCreate(savedInstanceState: Bundle?) {
        registerPlugin(RacingNativePlugin::class.java)
        super.onCreate(savedInstanceState)

        // Keep screen awake during active racing sessions
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)

        // Enable edge-to-edge layout & immersive system bars
        WindowCompat.setDecorFitsSystemWindows(window, false)
        enableImmersiveMode(true)

        // Optimize WebView for hardware-accelerated WebGL & Web Audio
        bridge?.webView?.apply {
            setLayerType(View.LAYER_TYPE_HARDWARE, null)
            settings.mediaPlaybackRequiresUserGesture = false
            settings.domStorageEnabled = true
        }
    }

    override fun onWindowFocusChanged(hasFocus: Boolean) {
        super.onWindowFocusChanged(hasFocus)
        if (hasFocus) {
            enableImmersiveMode(true)
        }
    }

    fun enableImmersiveMode(enabled: Boolean) {
        val controller = WindowInsetsControllerCompat(window, window.decorView)
        controller.systemBarsBehavior =
            WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
        if (enabled) {
            controller.hide(WindowInsetsCompat.Type.systemBars())
        } else {
            controller.show(WindowInsetsCompat.Type.systemBars())
        }
    }
}
