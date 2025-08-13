package com.rsconnect.auto

import android.content.Intent
import android.content.pm.ApplicationInfo
import androidx.car.app.CarAppService
import androidx.car.app.Session
import androidx.car.app.validation.HostValidator
import com.rsconnect.auto.session.RSConnectSession
import dagger.hilt.android.AndroidEntryPoint
import javax.inject.Inject

/**
 * Main Android Auto Car App Service for RS Connect
 * This service handles the Android Auto interface and creates sessions for car connectivity
 */
@AndroidEntryPoint
class RSConnectCarAppService : CarAppService() {

    @Inject
    lateinit var sessionFactory: RSConnectSession.Factory

    override fun createHostValidator(): HostValidator {
        return if (applicationInfo.flags and ApplicationInfo.FLAG_DEBUGGABLE != 0) {
            // For debug builds, allow all hosts
            HostValidator.ALLOW_ALL_HOSTS_VALIDATOR
        } else {
            // For release builds, create allowlist validator
            HostValidator.Builder(applicationContext)
                .addAllowedHosts(androidx.car.app.R.array.hosts_allowlist_sample)
                .build()
        }
    }

    override fun onCreateSession(): Session {
        return sessionFactory.create()
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        // Handle voice commands and other intents
        when (intent?.action) {
            ACTION_VOICE_COMMAND -> {
                handleVoiceCommand(intent)
            }
            ACTION_QUICK_ACTION -> {
                handleQuickAction(intent)
            }
            ACTION_GEOFENCE_TRIGGER -> {
                handleGeofenceTrigger(intent)
            }
        }
        
        return super.onStartCommand(intent, flags, startId)
    }

    private fun handleVoiceCommand(intent: Intent) {
        val command = intent.getStringExtra(EXTRA_VOICE_COMMAND) ?: return
        // Process voice command through session
        // This will be handled by the active session
    }

    private fun handleQuickAction(intent: Intent) {
        val actionId = intent.getStringExtra(EXTRA_ACTION_ID) ?: return
        // Process quick action through session
    }

    private fun handleGeofenceTrigger(intent: Intent) {
        val trigger = intent.getStringExtra(EXTRA_GEOFENCE_TRIGGER) ?: return
        val location = intent.getStringExtra(EXTRA_LOCATION) ?: return
        // Handle geofence-based automation triggers
    }

    companion object {
        const val ACTION_VOICE_COMMAND = "com.rsconnect.auto.ACTION_VOICE_COMMAND"
        const val ACTION_QUICK_ACTION = "com.rsconnect.auto.ACTION_QUICK_ACTION"
        const val ACTION_GEOFENCE_TRIGGER = "com.rsconnect.auto.ACTION_GEOFENCE_TRIGGER"
        
        const val EXTRA_VOICE_COMMAND = "voice_command"
        const val EXTRA_ACTION_ID = "action_id"
        const val EXTRA_GEOFENCE_TRIGGER = "geofence_trigger"
        const val EXTRA_LOCATION = "location"
    }
}