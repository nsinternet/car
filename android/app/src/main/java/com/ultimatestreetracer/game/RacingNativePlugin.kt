package com.ultimatestreetracer.game

import android.app.ActivityManager
import android.content.Context
import android.os.Build
import android.os.VibrationEffect
import android.os.Vibrator
import android.os.VibratorManager
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin

@CapacitorPlugin(name = "RacingNative")
class RacingNativePlugin : Plugin() {

    @PluginMethod
    fun triggerHaptic(call: PluginCall) {
        val durationMs = call.getInt("durationMs", 35)?.toLong()?.coerceIn(10L, 400L) ?: 35L
        val amplitude = call.getInt("amplitude", 180)?.coerceIn(1, 255) ?: 180

        val context = context
        val vibrator: Vibrator? = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            val mgr = context.getSystemService(Context.VIBRATOR_MANAGER_SERVICE) as? VibratorManager
            mgr?.defaultVibrator
        } else {
            @Suppress("DEPRECATION")
            context.getSystemService(Context.VIBRATOR_SERVICE) as? Vibrator
        }

        if (vibrator != null && vibrator.hasVibrator()) {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                vibrator.vibrate(VibrationEffect.createOneShot(durationMs, amplitude))
            } else {
                @Suppress("DEPRECATION")
                vibrator.vibrate(durationMs)
            }
        }
        call.resolve()
    }

    @PluginMethod
    fun setImmersiveMode(call: PluginCall) {
        val enabled = call.getBoolean("enabled", true) ?: true
        activity?.runOnUiThread {
            (activity as? MainActivity)?.enableImmersiveMode(enabled)
            call.resolve()
        } ?: call.resolve()
    }

    @PluginMethod
    fun getDeviceTier(call: PluginCall) {
        val activityMgr = context.getSystemService(Context.ACTIVITY_SERVICE) as? ActivityManager
        val memInfo = ActivityManager.MemoryInfo()
        activityMgr?.getMemoryInfo(memInfo)

        val totalRamGb = memInfo.totalMem / (1024.0 * 1024.0 * 1024.0)
        val tier = when {
            totalRamGb >= 6.0 -> "high"
            totalRamGb >= 3.5 -> "medium"
            else -> "low"
        }

        val result = JSObject().apply {
            put("tier", tier)
            put("totalRamMb", memInfo.totalMem / (1024 * 1024))
            put("sdkInt", Build.VERSION.SDK_INT)
            put("model", Build.MODEL)
        }
        call.resolve(result)
    }
}
