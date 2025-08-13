package com.rsconnect.auto.screens

import androidx.car.app.CarContext
import androidx.car.app.Screen
import androidx.car.app.model.*
import androidx.car.app.model.Action.BACK
import androidx.lifecycle.lifecycleScope
import com.rsconnect.auto.data.repository.RSConnectRepository
import kotlinx.coroutines.launch
import timber.log.Timber

/**
 * Settings screen for Android Auto RS Connect app
 * Allows configuration of connection, voice, and safety preferences
 */
class SettingsScreen(
    carContext: CarContext,
    private val repository: RSConnectRepository
) : Screen(carContext) {

    private var settings: RSConnectRepository.Settings? = null
    private var isLoading = true

    init {
        lifecycleScope.launch {
            loadSettings()
        }
    }

    override fun onGetTemplate(): Template {
        return when {
            isLoading -> createLoadingTemplate()
            else -> createSettingsTemplate()
        }
    }

    private fun createLoadingTemplate(): Template {
        return MessageTemplate.Builder("Loading settings...")
            .setIcon(
                CarIcon.Builder(
                    IconCompat.createWithResource(carContext, android.R.drawable.ic_menu_preferences)
                ).build()
            )
            .setHeaderAction(BACK)
            .setLoading(true)
            .build()
    }

    private fun createSettingsTemplate(): Template {
        val currentSettings = settings ?: return createLoadingTemplate()
        
        val rows = mutableListOf<Row>()

        // Connection Settings
        rows.add(
            Row.Builder()
                .setTitle("Server Connection")
                .addText(currentSettings.serverUrl)
                .setImage(
                    CarIcon.Builder(
                        IconCompat.createWithResource(carContext, android.R.drawable.ic_menu_mylocation)
                    ).build(),
                    Row.IMAGE_TYPE_SMALL
                )
                .setOnClickListener {
                    // Note: In a real app, this might open a companion phone app
                    // since Android Auto has limited text input capabilities
                    showConnectionInfo()
                }
                .build()
        )

        // Voice Control Settings
        rows.add(
            Row.Builder()
                .setTitle("Voice Control")
                .addText(if (currentSettings.voiceEnabled) "Enabled" else "Disabled")
                .setImage(
                    CarIcon.Builder(
                        IconCompat.createWithResource(carContext, android.R.drawable.ic_btn_speak_now)
                    ).build(),
                    Row.IMAGE_TYPE_SMALL
                )
                .setOnClickListener {
                    toggleVoiceControl()
                }
                .build()
        )

        // Auto-sync Settings
        rows.add(
            Row.Builder()
                .setTitle("Auto Sync")
                .addText(if (currentSettings.autoSyncEnabled) "Every ${currentSettings.syncIntervalMinutes} minutes" else "Disabled")
                .setImage(
                    CarIcon.Builder(
                        IconCompat.createWithResource(carContext, android.R.drawable.ic_menu_rotate)
                    ).build(),
                    Row.IMAGE_TYPE_SMALL
                )
                .setOnClickListener {
                    toggleAutoSync()
                }
                .build()
        )

        // Safety Mode Settings
        rows.add(
            Row.Builder()
                .setTitle("Driving Safety Mode")
                .addText(if (currentSettings.safetyModeEnabled) "Enabled" else "Disabled")
                .setImage(
                    CarIcon.Builder(
                        IconCompat.createWithResource(carContext, android.R.drawable.ic_lock_idle_lock)
                    ).build(),
                    Row.IMAGE_TYPE_SMALL
                )
                .setOnClickListener {
                    toggleSafetyMode()
                }
                .build()
        )

        // Emergency Actions
        rows.add(
            Row.Builder()
                .setTitle("Emergency Actions")
                .addText("Configure emergency shortcuts")
                .setImage(
                    CarIcon.Builder(
                        IconCompat.createWithResource(carContext, android.R.drawable.ic_dialog_alert)
                    ).build(),
                    Row.IMAGE_TYPE_SMALL
                )
                .setOnClickListener {
                    navigateToEmergencySettings()
                }
                .build()
        )

        // About & Version
        rows.add(
            Row.Builder()
                .setTitle("About RS Connect")
                .addText("Version ${currentSettings.appVersion}")
                .setImage(
                    CarIcon.Builder(
                        IconCompat.createWithResource(carContext, android.R.drawable.ic_dialog_info)
                    ).build(),
                    Row.IMAGE_TYPE_SMALL
                )
                .setOnClickListener {
                    showAboutInfo()
                }
                .build()
        )

        return ListTemplate.Builder()
            .setTitle("Settings")
            .setHeaderAction(BACK)
            .setSingleList(rows)
            .addAction(
                Action.Builder()
                    .setTitle("Reset to Defaults")
                    .setOnClickListener {
                        resetToDefaults()
                    }
                    .build()
            )
            .build()
    }

    private suspend fun loadSettings() {
        try {
            settings = repository.getSettings()
            isLoading = false
            invalidate()
        } catch (e: Exception) {
            Timber.e(e, "Failed to load settings")
            isLoading = false
            invalidate()
        }
    }

    private fun showConnectionInfo() {
        val connectionScreen = MessageTemplate.Builder(
            "Server: ${settings?.serverUrl ?: "Not configured"}\n\n" +
            "Status: ${if (settings?.isConnected == true) "Connected" else "Disconnected"}\n\n" +
            "To change server settings, use the RS Connect phone app."
        )
            .setTitle("Connection Info")
            .setHeaderAction(BACK)
            .addAction(
                Action.Builder()
                    .setTitle("Test Connection")
                    .setOnClickListener {
                        testConnection()
                    }
                    .build()
            )
            .build()
        
        screenManager.push(SimpleTemplateScreen(carContext, connectionScreen))
    }

    private fun toggleVoiceControl() {
        lifecycleScope.launch {
            try {
                val newSettings = settings?.copy(voiceEnabled = !settings!!.voiceEnabled)
                if (newSettings != null) {
                    repository.updateSettings(newSettings)
                    settings = newSettings
                    invalidate()
                }
            } catch (e: Exception) {
                Timber.e(e, "Failed to toggle voice control")
            }
        }
    }

    private fun toggleAutoSync() {
        lifecycleScope.launch {
            try {
                val newSettings = settings?.copy(autoSyncEnabled = !settings!!.autoSyncEnabled)
                if (newSettings != null) {
                    repository.updateSettings(newSettings)
                    settings = newSettings
                    invalidate()
                }
            } catch (e: Exception) {
                Timber.e(e, "Failed to toggle auto sync")
            }
        }
    }

    private fun toggleSafetyMode() {
        lifecycleScope.launch {
            try {
                val newSettings = settings?.copy(safetyModeEnabled = !settings!!.safetyModeEnabled)
                if (newSettings != null) {
                    repository.updateSettings(newSettings)
                    settings = newSettings
                    invalidate()
                    
                    showNotification(
                        "Safety Mode Updated",
                        "Driving safety mode is now ${if (newSettings.safetyModeEnabled) "enabled" else "disabled"}"
                    )
                }
            } catch (e: Exception) {
                Timber.e(e, "Failed to toggle safety mode")
            }
        }
    }

    private fun navigateToEmergencySettings() {
        val emergencyScreen = EmergencySettingsScreen(carContext, repository)
        screenManager.push(emergencyScreen)
    }

    private fun showAboutInfo() {
        val aboutScreen = MessageTemplate.Builder(
            "RS Connect for Android Auto\n\n" +
            "Version: ${settings?.appVersion ?: "Unknown"}\n" +
            "Build: ${settings?.buildNumber ?: "Unknown"}\n\n" +
            "Universal smart home management platform designed for safe driving integration.\n\n" +
            "© 2024 RS Connect. All rights reserved."
        )
            .setTitle("About")
            .setHeaderAction(BACK)
            .setIcon(
                CarIcon.Builder(
                    IconCompat.createWithResource(carContext, android.R.drawable.ic_dialog_info)
                ).build()
            )
            .addAction(
                Action.Builder()
                    .setTitle("View Licenses")
                    .setOnClickListener {
                        showLicenseInfo()
                    }
                    .build()
            )
            .build()
        
        screenManager.push(SimpleTemplateScreen(carContext, aboutScreen))
    }

    private fun resetToDefaults() {
        lifecycleScope.launch {
            try {
                repository.resetSettingsToDefaults()
                loadSettings()
                
                showNotification(
                    "Settings Reset",
                    "All settings have been reset to default values"
                )
                
            } catch (e: Exception) {
                Timber.e(e, "Failed to reset settings")
                
                showNotification(
                    "Reset Failed",
                    "Failed to reset settings to defaults"
                )
            }
        }
    }

    private fun testConnection() {
        lifecycleScope.launch {
            try {
                val isConnected = repository.testConnection()
                
                showNotification(
                    "Connection Test",
                    if (isConnected) "Connection successful" else "Connection failed"
                )
                
            } catch (e: Exception) {
                Timber.e(e, "Connection test failed")
                
                showNotification(
                    "Connection Test",
                    "Connection test failed: ${e.message}"
                )
            }
        }
    }

    private fun showLicenseInfo() {
        val licenseScreen = MessageTemplate.Builder(
            "Open Source Licenses\n\n" +
            "This application uses various open source libraries:\n\n" +
            "• Android Car App Library (Apache 2.0)\n" +
            "• Retrofit (Apache 2.0)\n" +
            "• OkHttp (Apache 2.0)\n" +
            "• Hilt (Apache 2.0)\n" +
            "• Timber (Apache 2.0)\n\n" +
            "Full license texts available in the phone app."
        )
            .setTitle("Open Source Licenses")
            .setHeaderAction(BACK)
            .build()
        
        screenManager.push(SimpleTemplateScreen(carContext, licenseScreen))
    }

    private fun showNotification(title: String, message: String) {
        try {
            carContext.getCarService(androidx.car.app.notification.CarNotificationManager::class.java)
                .notify(
                    System.currentTimeMillis().toInt(),
                    androidx.core.app.NotificationCompat.Builder(carContext, "rsconnect_channel")
                        .setContentTitle(title)
                        .setContentText(message)
                        .setSmallIcon(android.R.drawable.ic_dialog_info)
                        .build()
                )
        } catch (e: Exception) {
            Timber.e(e, "Failed to show notification")
        }
    }
}

/**
 * Simple helper screen for displaying templates
 */
class SimpleTemplateScreen(
    carContext: CarContext,
    private val template: Template
) : Screen(carContext) {
    
    override fun onGetTemplate(): Template = template
}