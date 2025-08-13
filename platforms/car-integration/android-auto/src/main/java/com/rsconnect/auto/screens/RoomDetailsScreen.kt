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
 * Room details screen for Android Auto
 * Shows devices in a specific room with control options
 */
class RoomDetailsScreen(
    carContext: CarContext,
    private val repository: RSConnectRepository,
    private val room: RSConnectRepository.Room
) : Screen(carContext) {

    private var devices: List<RSConnectRepository.Device> = emptyList()
    private var isLoading = true

    init {
        lifecycleScope.launch {
            loadRoomDevices()
        }
    }

    override fun onGetTemplate(): Template {
        return when {
            isLoading -> createLoadingTemplate()
            devices.isEmpty() -> createEmptyTemplate()
            else -> createDeviceListTemplate()
        }
    }

    private fun createLoadingTemplate(): Template {
        return MessageTemplate.Builder("Loading ${room.name}...")
            .setIcon(
                CarIcon.Builder(
                    IconCompat.createWithResource(carContext, room.iconRes)
                ).build()
            )
            .setHeaderAction(BACK)
            .setLoading(true)
            .build()
    }

    private fun createEmptyTemplate(): Template {
        return MessageTemplate.Builder("No devices found in ${room.name}")
            .setIcon(
                CarIcon.Builder(
                    IconCompat.createWithResource(carContext, room.iconRes)
                ).build()
            )
            .setHeaderAction(BACK)
            .addAction(
                Action.Builder()
                    .setTitle("Refresh")
                    .setOnClickListener {
                        refreshDevices()
                    }
                    .build()
            )
            .build()
    }

    private fun createDeviceListTemplate(): Template {
        val rows = devices.map { device ->
            val subtitle = buildString {
                append(device.type)
                if (device.isOnline) {
                    append(" • ")
                    append(if (device.isOn) "On" else "Off")
                } else {
                    append(" • Offline")
                }
            }

            Row.Builder()
                .setTitle(device.name)
                .addText(subtitle)
                .setImage(
                    CarIcon.Builder(
                        IconCompat.createWithResource(carContext, device.iconRes)
                    ).build(),
                    Row.IMAGE_TYPE_SMALL
                )
                .setOnClickListener {
                    if (device.isOnline) {
                        toggleDevice(device)
                    }
                }
                .build()
        }

        return ListTemplate.Builder()
            .setTitle(room.name)
            .setHeaderAction(BACK)
            .setSingleList(rows)
            .addAction(
                Action.Builder()
                    .setTitle("All On")
                    .setOnClickListener {
                        turnAllDevicesOn()
                    }
                    .build()
            )
            .addAction(
                Action.Builder()
                    .setTitle("All Off")
                    .setOnClickListener {
                        turnAllDevicesOff()
                    }
                    .build()
            )
            .addAction(
                Action.Builder()
                    .setTitle("Refresh")
                    .setOnClickListener {
                        refreshDevices()
                    }
                    .build()
            )
            .build()
    }

    private suspend fun loadRoomDevices() {
        try {
            devices = repository.getRoomDevices(room.id)
            isLoading = false
            invalidate()
        } catch (e: Exception) {
            Timber.e(e, "Failed to load devices for room: ${room.name}")
            isLoading = false
            devices = emptyList()
            invalidate()
        }
    }

    private fun toggleDevice(device: RSConnectRepository.Device) {
        Timber.d("Toggling device: ${device.name}")
        
        lifecycleScope.launch {
            try {
                val action = if (device.isOn) "turnOff" else "turnOn"
                repository.controlDevice(device.id, action)
                
                // Refresh device list to show updated state
                loadRoomDevices()
                
                // Show success feedback
                showNotification(
                    "Device Updated",
                    "${device.name} has been ${if (device.isOn) "turned off" else "turned on"}"
                )
                
            } catch (e: Exception) {
                Timber.e(e, "Failed to toggle device: ${device.name}")
                
                showNotification(
                    "Device Control Failed",
                    "Failed to control ${device.name}"
                )
            }
        }
    }

    private fun turnAllDevicesOn() {
        Timber.d("Turning on all devices in room: ${room.name}")
        
        lifecycleScope.launch {
            try {
                repository.controlRoomDevices(room.id, "turnOn")
                
                // Refresh device list
                loadRoomDevices()
                
                showNotification(
                    "Room Updated",
                    "All devices in ${room.name} have been turned on"
                )
                
            } catch (e: Exception) {
                Timber.e(e, "Failed to turn on all devices in room: ${room.name}")
                
                showNotification(
                    "Room Control Failed",
                    "Failed to turn on devices in ${room.name}"
                )
            }
        }
    }

    private fun turnAllDevicesOff() {
        Timber.d("Turning off all devices in room: ${room.name}")
        
        lifecycleScope.launch {
            try {
                repository.controlRoomDevices(room.id, "turnOff")
                
                // Refresh device list
                loadRoomDevices()
                
                showNotification(
                    "Room Updated", 
                    "All devices in ${room.name} have been turned off"
                )
                
            } catch (e: Exception) {
                Timber.e(e, "Failed to turn off all devices in room: ${room.name}")
                
                showNotification(
                    "Room Control Failed",
                    "Failed to turn off devices in ${room.name}"
                )
            }
        }
    }

    private fun refreshDevices() {
        isLoading = true
        invalidate()
        
        lifecycleScope.launch {
            loadRoomDevices()
        }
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