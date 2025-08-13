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
 * Emergency settings screen for configuring panic and safety features
 * Critical for driver and home safety while driving
 */
class EmergencySettingsScreen(
    carContext: CarContext,
    private val repository: RSConnectRepository
) : Screen(carContext) {

    private var emergencySettings: RSConnectRepository.EmergencySettings? = null
    private var isLoading = true

    init {
        lifecycleScope.launch {
            loadEmergencySettings()
        }
    }

    override fun onGetTemplate(): Template {
        return when {
            isLoading -> createLoadingTemplate()
            else -> createEmergencySettingsTemplate()
        }
    }

    private fun createLoadingTemplate(): Template {
        return MessageTemplate.Builder("Loading emergency settings...")
            .setIcon(
                CarIcon.Builder(
                    IconCompat.createWithResource(carContext, android.R.drawable.ic_dialog_alert)
                ).build()
            )
            .setHeaderAction(BACK)
            .setLoading(true)
            .build()
    }

    private fun createEmergencySettingsTemplate(): Template {
        val settings = emergencySettings ?: return createLoadingTemplate()
        
        val rows = mutableListOf<Row>()

        // Panic Mode
        rows.add(
            Row.Builder()
                .setTitle("Panic Mode")
                .addText("Activates all lights, unlocks doors, calls emergency contacts")
                .setImage(
                    CarIcon.Builder(
                        IconCompat.createWithResource(carContext, android.R.drawable.ic_lock_idle_alarm)
                    ).build(),
                    Row.IMAGE_TYPE_SMALL
                )
                .setOnClickListener {
                    confirmPanicMode()
                }
                .build()
        )

        // Security Breach Alert
        rows.add(
            Row.Builder()
                .setTitle("Security Breach Alert")
                .addText("Activates security system and notifies authorities")
                .setImage(
                    CarIcon.Builder(
                        IconCompat.createWithResource(carContext, android.R.drawable.ic_lock_idle_lock)
                    ).build(),
                    Row.IMAGE_TYPE_SMALL
                )
                .setOnClickListener {
                    confirmSecurityAlert()
                }
                .build()
        )

        // Fire Emergency Protocol
        rows.add(
            Row.Builder()
                .setTitle("Fire Emergency")
                .addText("Unlocks all exits, turns off gas, calls fire department")
                .setImage(
                    CarIcon.Builder(
                        IconCompat.createWithResource(carContext, android.R.drawable.ic_dialog_alert)
                    ).build(),
                    Row.IMAGE_TYPE_SMALL
                )
                .setOnClickListener {
                    confirmFireProtocol()
                }
                .build()
        )

        // Medical Emergency
        rows.add(
            Row.Builder()
                .setTitle("Medical Emergency")
                .addText("Unlocks doors, turns on lights, calls medical services")
                .setImage(
                    CarIcon.Builder(
                        IconCompat.createWithResource(carContext, android.R.drawable.ic_menu_call)
                    ).build(),
                    Row.IMAGE_TYPE_SMALL
                )
                .setOnClickListener {
                    confirmMedicalAlert()
                }
                .build()
        )

        // Emergency Contact Settings
        rows.add(
            Row.Builder()
                .setTitle("Emergency Contacts")
                .addText("${settings.emergencyContacts.size} contacts configured")
                .setImage(
                    CarIcon.Builder(
                        IconCompat.createWithResource(carContext, android.R.drawable.ic_menu_call)
                    ).build(),
                    Row.IMAGE_TYPE_SMALL
                )
                .setOnClickListener {
                    showEmergencyContacts()
                }
                .build()
        )

        // Auto-call Emergency Services
        rows.add(
            Row.Builder()
                .setTitle("Auto-call 911")
                .addText(if (settings.autoCallEnabled) "Enabled" else "Disabled")
                .setImage(
                    CarIcon.Builder(
                        IconCompat.createWithResource(carContext, android.R.drawable.ic_menu_call)
                    ).build(),
                    Row.IMAGE_TYPE_SMALL
                )
                .setOnClickListener {
                    toggleAutoCall()
                }
                .build()
        )

        // Location Sharing
        rows.add(
            Row.Builder()
                .setTitle("Share Location in Emergency")
                .addText(if (settings.locationSharingEnabled) "Enabled" else "Disabled") 
                .setImage(
                    CarIcon.Builder(
                        IconCompat.createWithResource(carContext, android.R.drawable.ic_menu_mylocation)
                    ).build(),
                    Row.IMAGE_TYPE_SMALL
                )
                .setOnClickListener {
                    toggleLocationSharing()
                }
                .build()
        )

        return ListTemplate.Builder()
            .setTitle("Emergency Settings")
            .setHeaderAction(BACK)
            .setSingleList(rows)
            .addAction(
                Action.Builder()
                    .setTitle("Test Emergency System")
                    .setOnClickListener {
                        testEmergencySystem()
                    }
                    .build()
            )
            .build()
    }

    private suspend fun loadEmergencySettings() {
        try {
            emergencySettings = repository.getEmergencySettings()
            isLoading = false
            invalidate()
        } catch (e: Exception) {
            Timber.e(e, "Failed to load emergency settings")
            isLoading = false
            invalidate()
        }
    }

    private fun confirmPanicMode() {
        val confirmationScreen = MessageTemplate.Builder(
            "PANIC MODE ACTIVATION\n\n" +
            "This will immediately:\n" +
            "• Turn on all lights\n" +
            "• Unlock all doors\n" +
            "• Sound security alarms\n" +
            "• Contact emergency services\n" +
            "• Notify emergency contacts\n\n" +
            "Only activate in a real emergency."
        )
            .setTitle("Confirm Panic Mode")
            .setHeaderAction(BACK)
            .setIcon(
                CarIcon.Builder(
                    IconCompat.createWithResource(carContext, android.R.drawable.ic_dialog_alert)
                ).build()
            )
            .addAction(
                Action.Builder()
                    .setTitle("ACTIVATE PANIC MODE")
                    .setOnClickListener {
                        activatePanicMode()
                    }
                    .setFlags(Action.FLAG_IS_PERSISTENT)
                    .build()
            )
            .addAction(
                Action.Builder()
                    .setTitle("Cancel")
                    .setOnClickListener {
                        screenManager.pop()
                    }
                    .build()
            )
            .build()
        
        screenManager.push(SimpleTemplateScreen(carContext, confirmationScreen))
    }

    private fun confirmSecurityAlert() {
        val confirmationScreen = MessageTemplate.Builder(
            "SECURITY BREACH ALERT\n\n" +
            "This will immediately:\n" +
            "• Activate security system\n" +
            "• Begin recording all cameras\n" +
            "• Send alert to monitoring service\n" +
            "• Lock all doors and windows\n" +
            "• Contact authorities if configured\n\n" +
            "Use only for genuine security threats."
        )
            .setTitle("Confirm Security Alert")
            .setHeaderAction(BACK)
            .setIcon(
                CarIcon.Builder(
                    IconCompat.createWithResource(carContext, android.R.drawable.ic_lock_idle_lock)
                ).build()
            )
            .addAction(
                Action.Builder()
                    .setTitle("ACTIVATE SECURITY ALERT")
                    .setOnClickListener {
                        activateSecurityAlert()
                    }
                    .setFlags(Action.FLAG_IS_PERSISTENT)
                    .build()
            )
            .addAction(
                Action.Builder()
                    .setTitle("Cancel")
                    .setOnClickListener {
                        screenManager.pop()
                    }
                    .build()
            )
            .build()
        
        screenManager.push(SimpleTemplateScreen(carContext, confirmationScreen))
    }

    private fun confirmFireProtocol() {
        val confirmationScreen = MessageTemplate.Builder(
            "FIRE EMERGENCY PROTOCOL\n\n" +
            "This will immediately:\n" +
            "• Shut off gas lines\n" +
            "• Unlock all exits\n" +
            "• Turn on path lighting\n" +
            "• Contact fire department\n" +
            "• Send emergency notifications\n\n" +
            "Use only for fire emergencies."
        )
            .setTitle("Confirm Fire Protocol")
            .setHeaderAction(BACK)
            .setIcon(
                CarIcon.Builder(
                    IconCompat.createWithResource(carContext, android.R.drawable.ic_dialog_alert)
                ).build()
            )
            .addAction(
                Action.Builder()
                    .setTitle("ACTIVATE FIRE PROTOCOL")
                    .setOnClickListener {
                        activateFireProtocol()
                    }
                    .setFlags(Action.FLAG_IS_PERSISTENT)
                    .build()
            )
            .addAction(
                Action.Builder()
                    .setTitle("Cancel")
                    .setOnClickListener {
                        screenManager.pop()
                    }
                    .build()
            )
            .build()
        
        screenManager.push(SimpleTemplateScreen(carContext, confirmationScreen))
    }

    private fun confirmMedicalAlert() {
        val confirmationScreen = MessageTemplate.Builder(
            "MEDICAL EMERGENCY ALERT\n\n" +
            "This will immediately:\n" +
            "• Unlock doors for medical access\n" +
            "• Turn on entry lighting\n" +
            "• Contact emergency medical services\n" +
            "• Send location to emergency contacts\n" +
            "• Provide medical information if configured\n\n" +
            "Use only for medical emergencies."
        )
            .setTitle("Confirm Medical Alert")
            .setHeaderAction(BACK)
            .setIcon(
                CarIcon.Builder(
                    IconCompat.createWithResource(carContext, android.R.drawable.ic_menu_call)
                ).build()
            )
            .addAction(
                Action.Builder()
                    .setTitle("ACTIVATE MEDICAL ALERT")
                    .setOnClickListener {
                        activateMedicalAlert()
                    }
                    .setFlags(Action.FLAG_IS_PERSISTENT)
                    .build()
            )
            .addAction(
                Action.Builder()
                    .setTitle("Cancel")
                    .setOnClickListener {
                        screenManager.pop()
                    }
                    .build()
            )
            .build()
        
        screenManager.push(SimpleTemplateScreen(carContext, confirmationScreen))
    }

    private fun activatePanicMode() {
        lifecycleScope.launch {
            try {
                repository.activatePanicMode()
                
                // Navigate back to home and show success
                screenManager.popToRoot()
                showNotification(
                    "PANIC MODE ACTIVATED",
                    "Emergency services have been contacted"
                )
                
            } catch (e: Exception) {
                Timber.e(e, "Failed to activate panic mode")
                showNotification(
                    "PANIC MODE FAILED",
                    "Failed to activate panic mode - try again"
                )
            }
        }
    }

    private fun activateSecurityAlert() {
        lifecycleScope.launch {
            try {
                repository.activateSecurityAlert()
                
                screenManager.popToRoot()
                showNotification(
                    "SECURITY ALERT ACTIVATED",
                    "Security system is now active"
                )
                
            } catch (e: Exception) {
                Timber.e(e, "Failed to activate security alert")
                showNotification(
                    "SECURITY ALERT FAILED",
                    "Failed to activate security alert"
                )
            }
        }
    }

    private fun activateFireProtocol() {
        lifecycleScope.launch {
            try {
                repository.activateFireProtocol()
                
                screenManager.popToRoot()
                showNotification(
                    "FIRE PROTOCOL ACTIVATED",
                    "Fire department has been contacted"
                )
                
            } catch (e: Exception) {
                Timber.e(e, "Failed to activate fire protocol")
                showNotification(
                    "FIRE PROTOCOL FAILED",
                    "Failed to activate fire protocol"
                )
            }
        }
    }

    private fun activateMedicalAlert() {
        lifecycleScope.launch {
            try {
                repository.activateMedicalAlert()
                
                screenManager.popToRoot()
                showNotification(
                    "MEDICAL ALERT ACTIVATED",
                    "Emergency medical services contacted"
                )
                
            } catch (e: Exception) {
                Timber.e(e, "Failed to activate medical alert")
                showNotification(
                    "MEDICAL ALERT FAILED",
                    "Failed to activate medical alert"
                )
            }
        }
    }

    private fun showEmergencyContacts() {
        val settings = emergencySettings ?: return
        
        val contactsText = if (settings.emergencyContacts.isEmpty()) {
            "No emergency contacts configured.\n\nUse the RS Connect phone app to add emergency contacts."
        } else {
            "Emergency Contacts:\n\n" +
            settings.emergencyContacts.joinToString("\n") { "• ${it.name}: ${it.phone}" } +
            "\n\nTo modify contacts, use the RS Connect phone app."
        }
        
        val contactsScreen = MessageTemplate.Builder(contactsText)
            .setTitle("Emergency Contacts")
            .setHeaderAction(BACK)
            .setIcon(
                CarIcon.Builder(
                    IconCompat.createWithResource(carContext, android.R.drawable.ic_menu_call)
                ).build()
            )
            .build()
        
        screenManager.push(SimpleTemplateScreen(carContext, contactsScreen))
    }

    private fun toggleAutoCall() {
        lifecycleScope.launch {
            try {
                val settings = emergencySettings?.copy(
                    autoCallEnabled = !emergencySettings!!.autoCallEnabled
                )
                if (settings != null) {
                    repository.updateEmergencySettings(settings)
                    emergencySettings = settings
                    invalidate()
                    
                    showNotification(
                        "Auto-call Updated",
                        "Auto-call 911 is now ${if (settings.autoCallEnabled) "enabled" else "disabled"}"
                    )
                }
            } catch (e: Exception) {
                Timber.e(e, "Failed to toggle auto-call")
            }
        }
    }

    private fun toggleLocationSharing() {
        lifecycleScope.launch {
            try {
                val settings = emergencySettings?.copy(
                    locationSharingEnabled = !emergencySettings!!.locationSharingEnabled
                )
                if (settings != null) {
                    repository.updateEmergencySettings(settings)
                    emergencySettings = settings
                    invalidate()
                    
                    showNotification(
                        "Location Sharing Updated",
                        "Emergency location sharing is now ${if (settings.locationSharingEnabled) "enabled" else "disabled"}"
                    )
                }
            } catch (e: Exception) {
                Timber.e(e, "Failed to toggle location sharing")
            }
        }
    }

    private fun testEmergencySystem() {
        lifecycleScope.launch {
            try {
                val testResult = repository.testEmergencySystem()
                
                val resultMessage = buildString {
                    append("Emergency System Test Results:\n\n")
                    append("• Server Connection: ${if (testResult.serverConnected) "✓ OK" else "✗ Failed"}\n")
                    append("• Emergency Contacts: ${if (testResult.contactsReachable) "✓ OK" else "✗ Failed"}\n")
                    append("• Location Services: ${if (testResult.locationAvailable) "✓ OK" else "✗ Failed"}\n")
                    append("• Home Automation: ${if (testResult.homeSystemResponding) "✓ OK" else "✗ Failed"}\n\n")
                    
                    if (!testResult.allSystemsOperational) {
                        append("⚠️ Some systems failed. Check your phone app for detailed diagnostics.")
                    } else {
                        append("✅ All emergency systems are operational.")
                    }
                }
                
                val testScreen = MessageTemplate.Builder(resultMessage)
                    .setTitle("Emergency System Test")
                    .setHeaderAction(BACK)
                    .setIcon(
                        CarIcon.Builder(
                            IconCompat.createWithResource(
                                carContext, 
                                if (testResult.allSystemsOperational) android.R.drawable.ic_dialog_info 
                                else android.R.drawable.ic_dialog_alert
                            )
                        ).build()
                    )
                    .build()
                
                screenManager.push(SimpleTemplateScreen(carContext, testScreen))
                
            } catch (e: Exception) {
                Timber.e(e, "Emergency system test failed")
                showNotification(
                    "Test Failed",
                    "Emergency system test could not be completed"
                )
            }
        }
    }

    private fun showNotification(title: String, message: String) {
        try {
            carContext.getCarService(androidx.car.app.notification.CarNotificationManager::class.java)
                .notify(
                    System.currentTimeMillis().toInt(),
                    androidx.core.app.NotificationCompat.Builder(carContext, "rsconnect_emergency_channel")
                        .setContentTitle(title)
                        .setContentText(message)
                        .setSmallIcon(android.R.drawable.ic_dialog_alert)
                        .setPriority(androidx.core.app.NotificationCompat.PRIORITY_HIGH)
                        .build()
                )
        } catch (e: Exception) {
            Timber.e(e, "Failed to show notification")
        }
    }
}