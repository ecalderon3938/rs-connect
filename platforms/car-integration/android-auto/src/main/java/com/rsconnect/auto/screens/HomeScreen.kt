package com.rsconnect.auto.screens

import androidx.car.app.CarContext
import androidx.car.app.Screen
import androidx.car.app.model.*
import androidx.car.app.model.Action.BACK
import androidx.car.app.versioning.CarAppApiLevels
import androidx.lifecycle.lifecycleScope
import com.rsconnect.auto.data.repository.RSConnectRepository
import com.rsconnect.auto.voice.VoiceCommandProcessor
import kotlinx.coroutines.flow.collectLatest
import kotlinx.coroutines.launch
import timber.log.Timber

/**
 * Main home screen for Android Auto RS Connect app
 * Displays quick actions, home status, and navigation options
 */
class HomeScreen(
    carContext: CarContext,
    private val repository: RSConnectRepository,
    private val voiceProcessor: VoiceCommandProcessor
) : Screen(carContext) {

    private var homeData: RSConnectRepository.HomeData? = null
    private var isLoading = true
    private var errorMessage: String? = null

    init {
        // Start observing data changes
        lifecycleScope.launch {
            repository.homeDataFlow.collectLatest { data ->
                homeData = data
                isLoading = false
                errorMessage = null
                invalidate() // Refresh the UI
            }
        }

        lifecycleScope.launch {
            repository.errorFlow.collectLatest { error ->
                error?.let {
                    errorMessage = it
                    isLoading = false
                    invalidate()
                }
            }
        }
    }

    override fun onGetTemplate(): Template {
        return when {
            isLoading -> createLoadingTemplate()
            errorMessage != null -> createErrorTemplate()
            else -> createHomeTemplate()
        }
    }

    private fun createLoadingTemplate(): Template {
        return MessageTemplate.Builder("Connecting to RS Connect...")
            .setIcon(
                CarIcon.Builder(
                    IconCompat.createWithResource(carContext, R.drawable.ic_connecting)
                ).build()
            )
            .setHeaderAction(Action.APP_ICON)
            .setLoading(true)
            .build()
    }

    private fun createErrorTemplate(): Template {
        return MessageTemplate.Builder(errorMessage ?: "Connection failed")
            .setIcon(
                CarIcon.Builder(
                    IconCompat.createWithResource(carContext, R.drawable.ic_error)
                ).build()
            )
            .setHeaderAction(Action.APP_ICON)
            .addAction(
                Action.Builder()
                    .setTitle("Retry")
                    .setOnClickListener {
                        retry()
                    }
                    .build()
            )
            .addAction(
                Action.Builder()
                    .setTitle("Settings")
                    .setOnClickListener {
                        navigateToSettings()
                    }
                    .build()
            )
            .build()
    }

    private fun createHomeTemplate(): Template {
        val data = homeData ?: return createLoadingTemplate()

        // Create tab templates for different sections
        val quickActionsTab = createQuickActionsTab(data.quickActions)
        val statusTab = createStatusTab(data.homeStatus)
        val roomsTab = createRoomsTab(data.rooms)
        val scenesTab = createScenesTab(data.scenes)

        val tabContents = mutableListOf<TabContents>()

        // Quick Actions Tab
        tabContents.add(
            TabContents.Builder(quickActionsTab)
                .setTabToken("quick_actions")
                .build()
        )

        // Status Tab
        tabContents.add(
            TabContents.Builder(statusTab)
                .setTabToken("status")
                .build()
        )

        // Rooms Tab
        tabContents.add(
            TabContents.Builder(roomsTab)
                .setTabToken("rooms")
                .build()
        )

        // Scenes Tab  
        tabContents.add(
            TabContents.Builder(scenesTab)
                .setTabToken("scenes")
                .build()
        )

        return TabTemplate.Builder(TabCallbackDelegate { tabToken ->
            Timber.d("Selected tab: $tabToken")
        })
            .setHeaderAction(Action.APP_ICON)
            .setTabContents(tabContents)
            .setActiveTabContentId("quick_actions")
            .build()
    }

    private fun createQuickActionsTab(quickActions: List<RSConnectRepository.QuickAction>): Template {
        val listBuilder = ListTemplate.Builder()
            .setTitle("Quick Actions")
            .setHeaderAction(Action.APP_ICON)

        // Voice control action
        listBuilder.addAction(
            Action.Builder()
                .setTitle("Voice Control")
                .setIcon(
                    CarIcon.Builder(
                        IconCompat.createWithResource(carContext, R.drawable.ic_mic)
                    ).build()
                )
                .setOnClickListener {
                    startVoiceControl()
                }
                .build()
        )

        // Create sections for different action types
        val emergencyActions = quickActions.filter { it.isEmergency }
        val regularActions = quickActions.filter { !it.isEmergency }

        if (emergencyActions.isNotEmpty()) {
            val emergencyItems = emergencyActions.map { action ->
                Row.Builder()
                    .setTitle(action.name)
                    .addText(action.description)
                    .setImage(
                        CarIcon.Builder(
                            IconCompat.createWithResource(carContext, action.iconRes)
                        ).build(),
                        Row.IMAGE_TYPE_SMALL
                    )
                    .setOnClickListener {
                        executeQuickAction(action)
                    }
                    .build()
            }

            listBuilder.addSectionedList(
                SectionedList.create(
                    emergencyItems,
                    "Emergency Actions"
                )
            )
        }

        if (regularActions.isNotEmpty()) {
            val regularItems = regularActions.map { action ->
                Row.Builder()
                    .setTitle(action.name)
                    .addText(action.description)
                    .setImage(
                        CarIcon.Builder(
                            IconCompat.createWithResource(carContext, action.iconRes)
                        ).build(),
                        Row.IMAGE_TYPE_SMALL
                    )
                    .setOnClickListener {
                        executeQuickAction(action)
                    }
                    .build()
            }

            listBuilder.addSectionedList(
                SectionedList.create(
                    regularItems,
                    "Quick Actions"
                )
            )
        }

        return listBuilder.build()
    }

    private fun createStatusTab(homeStatus: RSConnectRepository.HomeStatus): Template {
        val rows = mutableListOf<Row>()

        // Home mode
        rows.add(
            Row.Builder()
                .setTitle("Home Mode")
                .addText(homeStatus.currentMode)
                .setImage(
                    CarIcon.Builder(
                        IconCompat.createWithResource(carContext, homeStatus.modeIconRes)
                    ).build(),
                    Row.IMAGE_TYPE_SMALL
                )
                .build()
        )

        // Device status
        rows.add(
            Row.Builder()
                .setTitle("Devices Online")
                .addText("${homeStatus.onlineDevices}/${homeStatus.totalDevices}")
                .setImage(
                    CarIcon.Builder(
                        IconCompat.createWithResource(carContext, R.drawable.ic_devices)
                    ).build(),
                    Row.IMAGE_TYPE_SMALL
                )
                .build()
        )

        // Security status
        rows.add(
            Row.Builder()
                .setTitle("Security")
                .addText(homeStatus.securityStatus)
                .setImage(
                    CarIcon.Builder(
                        IconCompat.createWithResource(carContext, homeStatus.securityIconRes)
                    ).build(),
                    Row.IMAGE_TYPE_SMALL
                )
                .build()
        )

        // Climate info
        rows.add(
            Row.Builder()
                .setTitle("Climate")
                .addText("${homeStatus.temperature}°F")
                .setImage(
                    CarIcon.Builder(
                        IconCompat.createWithResource(carContext, R.drawable.ic_temperature)
                    ).build(),
                    Row.IMAGE_TYPE_SMALL
                )
                .build()
        )

        return ListTemplate.Builder()
            .setTitle("Home Status")
            .setHeaderAction(BACK)
            .setSingleList(rows)
            .addAction(
                Action.Builder()
                    .setTitle("Refresh")
                    .setOnClickListener {
                        refresh()
                    }
                    .build()
            )
            .build()
    }

    private fun createRoomsTab(rooms: List<RSConnectRepository.Room>): Template {
        val rows = rooms.map { room ->
            Row.Builder()
                .setTitle(room.name)
                .addText("${room.onlineDevices}/${room.totalDevices} devices online")
                .setImage(
                    CarIcon.Builder(
                        IconCompat.createWithResource(carContext, room.iconRes)
                    ).build(),
                    Row.IMAGE_TYPE_SMALL
                )
                .setOnClickListener {
                    navigateToRoomDetails(room)
                }
                .build()
        }

        return ListTemplate.Builder()
            .setTitle("Rooms")
            .setHeaderAction(BACK)
            .setSingleList(rows)
            .build()
    }

    private fun createScenesTab(scenes: List<RSConnectRepository.Scene>): Template {
        val rows = scenes.map { scene ->
            Row.Builder()
                .setTitle(scene.name)
                .addText(scene.description)
                .setImage(
                    CarIcon.Builder(
                        IconCompat.createWithResource(carContext, scene.iconRes)
                    ).build(),
                    Row.IMAGE_TYPE_SMALL
                )
                .setOnClickListener {
                    activateScene(scene)
                }
                .build()
        }

        return ListTemplate.Builder()
            .setTitle("Scenes")
            .setHeaderAction(BACK)
            .setSingleList(rows)
            .build()
    }

    private fun executeQuickAction(action: RSConnectRepository.QuickAction) {
        Timber.d("Executing quick action: ${action.name}")
        
        lifecycleScope.launch {
            try {
                repository.executeQuickAction(action.id)
                
                // Show success feedback
                carContext.getCarService(androidx.car.app.notification.CarNotificationManager::class.java)
                    .notify(
                        1,
                        androidx.core.app.NotificationCompat.Builder(carContext, "rsconnect_channel")
                            .setContentTitle("Action Executed")
                            .setContentText("${action.name} completed successfully")
                            .setSmallIcon(R.drawable.ic_check)
                            .build()
                    )
                    
            } catch (e: Exception) {
                Timber.e(e, "Failed to execute quick action: ${action.name}")
                
                // Show error feedback
                carContext.getCarService(androidx.car.app.notification.CarNotificationManager::class.java)
                    .notify(
                        2,
                        androidx.core.app.NotificationCompat.Builder(carContext, "rsconnect_channel")
                            .setContentTitle("Action Failed")
                            .setContentText("Failed to execute ${action.name}")
                            .setSmallIcon(R.drawable.ic_error)
                            .build()
                    )
            }
        }
    }

    private fun activateScene(scene: RSConnectRepository.Scene) {
        Timber.d("Activating scene: ${scene.name}")
        
        lifecycleScope.launch {
            try {
                repository.activateScene(scene.id)
            } catch (e: Exception) {
                Timber.e(e, "Failed to activate scene: ${scene.name}")
            }
        }
    }

    private fun startVoiceControl() {
        Timber.d("Starting voice control")
        
        // This would typically integrate with Android Auto's voice recognition
        // For now, we'll show a message that voice control is starting
        lifecycleScope.launch {
            voiceProcessor.startListening()
        }
    }

    private fun navigateToRoomDetails(room: RSConnectRepository.Room) {
        val roomDetailsScreen = RoomDetailsScreen(carContext, repository, room)
        screenManager.push(roomDetailsScreen)
    }

    private fun navigateToSettings() {
        val settingsScreen = SettingsScreen(carContext, repository)
        screenManager.push(settingsScreen)
    }

    private fun retry() {
        isLoading = true
        errorMessage = null
        invalidate()
        
        lifecycleScope.launch {
            repository.retry()
        }
    }

    fun refresh() {
        lifecycleScope.launch {
            repository.refreshData()
        }
    }

    companion object {
        // Drawable resource IDs would be defined in res/drawable/
        private const val R.drawable.ic_connecting = android.R.drawable.ic_dialog_info
        private const val R.drawable.ic_error = android.R.drawable.ic_dialog_alert
        private const val R.drawable.ic_mic = android.R.drawable.ic_btn_speak_now
        private const val R.drawable.ic_devices = android.R.drawable.ic_menu_manage
        private const val R.drawable.ic_temperature = android.R.drawable.ic_dialog_info
        private const val R.drawable.ic_check = android.R.drawable.ic_menu_save
    }
}