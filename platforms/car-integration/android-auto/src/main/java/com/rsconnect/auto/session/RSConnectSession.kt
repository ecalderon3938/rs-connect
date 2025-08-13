package com.rsconnect.auto.session

import android.content.Intent
import androidx.car.app.Screen
import androidx.car.app.Session
import androidx.car.app.SessionInfo
import androidx.lifecycle.DefaultLifecycleObserver
import androidx.lifecycle.LifecycleOwner
import androidx.lifecycle.lifecycleScope
import com.rsconnect.auto.data.repository.RSConnectRepository
import com.rsconnect.auto.screens.HomeScreen
import com.rsconnect.auto.voice.VoiceCommandProcessor
import dagger.assisted.Assisted
import dagger.assisted.AssistedFactory
import dagger.assisted.AssistedInject
import dagger.hilt.android.scopes.ServiceScoped
import kotlinx.coroutines.launch
import timber.log.Timber

/**
 * Main session class for Android Auto RS Connect app
 * Manages the lifecycle and navigation between different screens
 */
@ServiceScoped
class RSConnectSession @AssistedInject constructor(
    @Assisted private val sessionInfo: SessionInfo,
    private val repository: RSConnectRepository,
    private val voiceProcessor: VoiceCommandProcessor
) : Session(), DefaultLifecycleObserver {

    private var currentScreen: Screen? = null

    @AssistedFactory
    interface Factory {
        fun create(sessionInfo: SessionInfo = SessionInfo.DEFAULT_SESSION_INFO): RSConnectSession
    }

    override fun onCreateScreen(intent: Intent): Screen {
        Timber.d("Creating initial screen for Android Auto session")
        
        // Add lifecycle observer
        lifecycle.addObserver(this)
        
        // Initialize repository and start data sync
        lifecycleScope.launch {
            try {
                repository.initialize()
                repository.startDataSync()
            } catch (e: Exception) {
                Timber.e(e, "Failed to initialize repository")
            }
        }
        
        // Create and return home screen
        val homeScreen = HomeScreen(
            carContext = carContext,
            repository = repository,
            voiceProcessor = voiceProcessor
        )
        
        currentScreen = homeScreen
        return homeScreen
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        
        Timber.d("Received new intent: ${intent.action}")
        
        when (intent.action) {
            "com.rsconnect.auto.ACTION_VOICE_COMMAND" -> {
                handleVoiceCommand(intent)
            }
            "com.rsconnect.auto.ACTION_QUICK_ACTION" -> {
                handleQuickAction(intent)
            }
            "com.rsconnect.auto.ACTION_EMERGENCY" -> {
                handleEmergencyAction(intent)
            }
        }
    }

    private fun handleVoiceCommand(intent: Intent) {
        val command = intent.getStringExtra("voice_command") ?: return
        
        lifecycleScope.launch {
            try {
                val result = voiceProcessor.processCommand(command)
                
                when (result.action) {
                    VoiceCommandProcessor.VoiceAction.NAVIGATE_HOME -> {
                        // Already on home screen - refresh data
                        (currentScreen as? HomeScreen)?.refresh()
                    }
                    VoiceCommandProcessor.VoiceAction.EXECUTE_QUICK_ACTION -> {
                        result.quickActionId?.let { actionId ->
                            repository.executeQuickAction(actionId)
                        }
                    }
                    VoiceCommandProcessor.VoiceAction.CONTROL_DEVICE -> {
                        result.deviceId?.let { deviceId ->
                            result.deviceAction?.let { action ->
                                repository.controlDevice(deviceId, action)
                            }
                        }
                    }
                    VoiceCommandProcessor.VoiceAction.ACTIVATE_SCENE -> {
                        result.sceneId?.let { sceneId ->
                            repository.activateScene(sceneId)
                        }
                    }
                    else -> {
                        // Unknown command - show help or feedback
                        Timber.w("Unknown voice command: $command")
                    }
                }
            } catch (e: Exception) {
                Timber.e(e, "Error processing voice command: $command")
            }
        }
    }

    private fun handleQuickAction(intent: Intent) {
        val actionId = intent.getStringExtra("action_id") ?: return
        
        lifecycleScope.launch {
            try {
                repository.executeQuickAction(actionId)
            } catch (e: Exception) {
                Timber.e(e, "Error executing quick action: $actionId")
            }
        }
    }

    private fun handleEmergencyAction(intent: Intent) {
        val emergencyType = intent.getStringExtra("emergency_type") ?: return
        
        lifecycleScope.launch {
            when (emergencyType) {
                "panic" -> repository.activatePanicMode()
                "security_breach" -> repository.activateSecurityAlert()
                "fire_emergency" -> repository.activateFireProtocol()
                "medical_emergency" -> repository.activateMedicalAlert()
            }
        }
    }

    override fun onCreate(owner: LifecycleOwner) {
        super.onCreate(owner)
        Timber.d("Android Auto session created")
    }

    override fun onStart(owner: LifecycleOwner) {
        super.onStart(owner)
        Timber.d("Android Auto session started")
        
        // Resume data sync when session starts
        lifecycleScope.launch {
            repository.resumeDataSync()
        }
    }

    override fun onStop(owner: LifecycleOwner) {
        super.onStop(owner)
        Timber.d("Android Auto session stopped")
        
        // Pause data sync to save resources
        repository.pauseDataSync()
    }

    override fun onDestroy(owner: LifecycleOwner) {
        super.onDestroy(owner)
        Timber.d("Android Auto session destroyed")
        
        // Clean up resources
        repository.stopDataSync()
        lifecycle.removeObserver(this)
    }

    /**
     * Get the current screen for external updates
     */
    fun getCurrentScreen(): Screen? = currentScreen

    /**
     * Refresh current screen data
     */
    fun refreshCurrentScreen() {
        (currentScreen as? HomeScreen)?.refresh()
    }
}