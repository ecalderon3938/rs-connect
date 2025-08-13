package com.rsconnect.widgets

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.net.Uri
import android.widget.RemoteViews
import androidx.core.content.ContextCompat
import com.rsconnect.widgets.data.RSConnectWidgetService
import com.rsconnect.widgets.data.WidgetData
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

/**
 * RS Connect Android App Widget Provider
 * Provides home screen widgets for quick smart home access
 */
class RSConnectAppWidget : AppWidgetProvider() {

    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)

    override fun onUpdate(context: Context, appWidgetManager: AppWidgetManager, appWidgetIds: IntArray) {
        // Update all widgets
        for (appWidgetId in appWidgetIds) {
            updateAppWidget(context, appWidgetManager, appWidgetId)
        }
    }

    override fun onReceive(context: Context, intent: Intent) {
        super.onReceive(context, intent)
        
        when (intent.action) {
            ACTION_QUICK_ACTION -> {
                handleQuickAction(context, intent)
            }
            ACTION_REFRESH -> {
                refreshAllWidgets(context)
            }
            ACTION_DEVICE_TOGGLE -> {
                handleDeviceToggle(context, intent)
            }
        }
    }

    private fun updateAppWidget(context: Context, appWidgetManager: AppWidgetManager, appWidgetId: Int) {
        scope.launch {
            try {
                val widgetData = RSConnectWidgetService.getInstance(context).getWidgetData()
                
                withContext(Dispatchers.Main) {
                    val views = createWidgetViews(context, appWidgetId, widgetData)
                    appWidgetManager.updateAppWidget(appWidgetId, views)
                }
                
            } catch (e: Exception) {
                withContext(Dispatchers.Main) {
                    val errorViews = createErrorViews(context, appWidgetId, e.message)
                    appWidgetManager.updateAppWidget(appWidgetId, errorViews)
                }
            }
        }
    }

    private fun createWidgetViews(context: Context, appWidgetId: Int, data: WidgetData): RemoteViews {
        val views = RemoteViews(context.packageName, R.layout.widget_layout)
        
        // Update header
        views.setTextViewText(R.id.widget_title, "RS Connect")
        views.setTextViewText(
            R.id.device_count, 
            "${data.homeStatus.onlineDevices}/${data.homeStatus.totalDevices} Online"
        )
        views.setTextViewText(R.id.home_mode, "${data.homeStatus.mode} Mode")
        
        // Update status indicators
        updateStatusIndicators(views, data.homeStatus)
        
        // Set up quick action buttons
        setupQuickActionButtons(context, views, appWidgetId, data.quickActions)
        
        // Set up room controls
        setupRoomControls(context, views, appWidgetId, data.rooms)
        
        // Set refresh button
        val refreshIntent = Intent(context, RSConnectAppWidget::class.java).apply {
            action = ACTION_REFRESH
            putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, appWidgetId)
        }
        val refreshPendingIntent = PendingIntent.getBroadcast(
            context, 0, refreshIntent, 
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
        views.setOnClickPendingIntent(R.id.refresh_button, refreshPendingIntent)
        
        return views
    }

    private fun updateStatusIndicators(views: RemoteViews, homeStatus: WidgetData.HomeStatus) {
        // Temperature
        views.setTextViewText(R.id.temperature_text, "${homeStatus.temperature}°")
        
        // Security status
        val securityColor = if (homeStatus.securityArmed) {
            Color.RED
        } else {
            Color.GREEN
        }
        views.setTextColor(R.id.security_status, securityColor)
        views.setTextViewText(
            R.id.security_status, 
            if (homeStatus.securityArmed) "Armed" else "Disarmed"
        )
        
        // Alert indicator
        views.setViewVisibility(
            R.id.alert_indicator,
            if (homeStatus.hasAlerts) RemoteViews.VISIBLE else RemoteViews.GONE
        )
    }

    private fun setupQuickActionButtons(
        context: Context, 
        views: RemoteViews, 
        appWidgetId: Int, 
        quickActions: List<WidgetData.QuickAction>
    ) {
        val buttonIds = listOf(
            R.id.quick_action_1,
            R.id.quick_action_2,
            R.id.quick_action_3,
            R.id.quick_action_4
        )
        
        for (i in buttonIds.indices) {
            if (i < quickActions.size) {
                val action = quickActions[i]
                
                // Set button text
                views.setTextViewText(buttonIds[i], action.name)
                
                // Set button color
                val color = getColorForAction(action.iconColor)
                views.setInt(buttonIds[i], "setBackgroundColor", color)
                
                // Set click action
                val actionIntent = Intent(context, RSConnectAppWidget::class.java).apply {
                    this.action = ACTION_QUICK_ACTION
                    putExtra(EXTRA_ACTION_ID, action.id)
                    putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, appWidgetId)
                    data = Uri.parse("rsconnect://action/${action.id}")
                }
                val actionPendingIntent = PendingIntent.getBroadcast(
                    context, action.id.hashCode(), actionIntent,
                    PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
                )
                views.setOnClickPendingIntent(buttonIds[i], actionPendingIntent)
                
                // Show button
                views.setViewVisibility(buttonIds[i], RemoteViews.VISIBLE)
            } else {
                // Hide unused buttons
                views.setViewVisibility(buttonIds[i], RemoteViews.GONE)
            }
        }
    }

    private fun setupRoomControls(
        context: Context,
        views: RemoteViews,
        appWidgetId: Int,
        rooms: List<WidgetData.Room>
    ) {
        // Set up room list adapter for scrollable room controls
        val roomsIntent = Intent(context, RSConnectWidgetService::class.java).apply {
            putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, appWidgetId)
            data = Uri.parse("rsconnect://rooms/$appWidgetId")
        }
        
        views.setRemoteAdapter(R.id.rooms_list, roomsIntent)
        views.setEmptyView(R.id.rooms_list, R.id.empty_rooms_view)
        
        // Set up room click template
        val roomClickIntent = Intent(context, RSConnectAppWidget::class.java).apply {
            action = ACTION_DEVICE_TOGGLE
            putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, appWidgetId)
        }
        val roomClickPendingIntent = PendingIntent.getBroadcast(
            context, 0, roomClickIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_MUTABLE
        )
        views.setPendingIntentTemplate(R.id.rooms_list, roomClickPendingIntent)
    }

    private fun createErrorViews(context: Context, appWidgetId: Int, errorMessage: String?): RemoteViews {
        val views = RemoteViews(context.packageName, R.layout.widget_error_layout)
        
        views.setTextViewText(R.id.error_title, "RS Connect Error")
        views.setTextViewText(
            R.id.error_message, 
            errorMessage ?: "Unable to connect to smart home"
        )
        
        // Set up retry button
        val retryIntent = Intent(context, RSConnectAppWidget::class.java).apply {
            action = ACTION_REFRESH
            putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, appWidgetId)
        }
        val retryPendingIntent = PendingIntent.getBroadcast(
            context, 0, retryIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
        views.setOnClickPendingIntent(R.id.retry_button, retryPendingIntent)
        
        // Set up app launch button
        val launchIntent = context.packageManager.getLaunchIntentForPackage("com.rsconnect.app")
        if (launchIntent != null) {
            val launchPendingIntent = PendingIntent.getActivity(
                context, 0, launchIntent,
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
            )
            views.setOnClickPendingIntent(R.id.open_app_button, launchPendingIntent)
        }
        
        return views
    }

    private fun handleQuickAction(context: Context, intent: Intent) {
        val actionId = intent.getStringExtra(EXTRA_ACTION_ID) ?: return
        val appWidgetId = intent.getIntExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, AppWidgetManager.INVALID_APPWIDGET_ID)
        
        scope.launch {
            try {
                val result = RSConnectWidgetService.getInstance(context)
                    .executeQuickAction(actionId)
                
                withContext(Dispatchers.Main) {
                    if (result.success) {
                        showActionToast(context, result.message ?: "Action completed")
                        // Refresh widget after successful action
                        updateAppWidget(context, AppWidgetManager.getInstance(context), appWidgetId)
                    } else {
                        showActionToast(context, result.errorMessage ?: "Action failed")
                    }
                }
                
            } catch (e: Exception) {
                withContext(Dispatchers.Main) {
                    showActionToast(context, "Error: ${e.message}")
                }
            }
        }
    }

    private fun handleDeviceToggle(context: Context, intent: Intent) {
        val deviceId = intent.getStringExtra(EXTRA_DEVICE_ID) ?: return
        val roomId = intent.getStringExtra(EXTRA_ROOM_ID) ?: return
        val appWidgetId = intent.getIntExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, AppWidgetManager.INVALID_APPWIDGET_ID)
        
        scope.launch {
            try {
                val result = RSConnectWidgetService.getInstance(context)
                    .toggleDevice(deviceId)
                
                withContext(Dispatchers.Main) {
                    if (result.success) {
                        showActionToast(context, result.message ?: "Device toggled")
                        // Refresh widget
                        updateAppWidget(context, AppWidgetManager.getInstance(context), appWidgetId)
                    } else {
                        showActionToast(context, result.errorMessage ?: "Failed to control device")
                    }
                }
                
            } catch (e: Exception) {
                withContext(Dispatchers.Main) {
                    showActionToast(context, "Error: ${e.message}")
                }
            }
        }
    }

    private fun refreshAllWidgets(context: Context) {
        val appWidgetManager = AppWidgetManager.getInstance(context)
        val appWidgetIds = appWidgetManager.getAppWidgetIds(
            android.content.ComponentName(context, RSConnectAppWidget::class.java)
        )
        
        for (appWidgetId in appWidgetIds) {
            updateAppWidget(context, appWidgetManager, appWidgetId)
        }
    }

    private fun getColorForAction(colorName: String): Int {
        return when (colorName.lowercase()) {
            "red" -> Color.parseColor("#FF5252")
            "green" -> Color.parseColor("#4CAF50")
            "blue" -> Color.parseColor("#2196F3")
            "yellow" -> Color.parseColor("#FFEB3B")
            "purple" -> Color.parseColor("#9C27B0")
            "orange" -> Color.parseColor("#FF9800")
            else -> Color.parseColor("#607D8B") // Default gray
        }
    }

    private fun showActionToast(context: Context, message: String) {
        // Show toast notification for user feedback
        android.widget.Toast.makeText(context, message, android.widget.Toast.LENGTH_SHORT).show()
    }

    companion object {
        const val ACTION_QUICK_ACTION = "com.rsconnect.widgets.ACTION_QUICK_ACTION"
        const val ACTION_REFRESH = "com.rsconnect.widgets.ACTION_REFRESH"
        const val ACTION_DEVICE_TOGGLE = "com.rsconnect.widgets.ACTION_DEVICE_TOGGLE"
        
        const val EXTRA_ACTION_ID = "action_id"
        const val EXTRA_DEVICE_ID = "device_id"
        const val EXTRA_ROOM_ID = "room_id"
    }
}

/**
 * Compact Widget for smaller spaces (2x1)
 */
class RSConnectCompactWidget : AppWidgetProvider() {
    
    override fun onUpdate(context: Context, appWidgetManager: AppWidgetManager, appWidgetIds: IntArray) {
        for (appWidgetId in appWidgetIds) {
            updateCompactWidget(context, appWidgetManager, appWidgetId)
        }
    }
    
    private fun updateCompactWidget(context: Context, appWidgetManager: AppWidgetManager, appWidgetId: Int) {
        CoroutineScope(Dispatchers.IO).launch {
            try {
                val widgetData = RSConnectWidgetService.getInstance(context).getWidgetData()
                
                withContext(Dispatchers.Main) {
                    val views = createCompactViews(context, appWidgetId, widgetData)
                    appWidgetManager.updateAppWidget(appWidgetId, views)
                }
                
            } catch (e: Exception) {
                withContext(Dispatchers.Main) {
                    val errorViews = createCompactErrorViews(context, appWidgetId)
                    appWidgetManager.updateAppWidget(appWidgetId, errorViews)
                }
            }
        }
    }
    
    private fun createCompactViews(context: Context, appWidgetId: Int, data: WidgetData): RemoteViews {
        val views = RemoteViews(context.packageName, R.layout.widget_compact_layout)
        
        // Status summary
        views.setTextViewText(
            R.id.status_summary,
            "${data.homeStatus.onlineDevices}/${data.homeStatus.totalDevices}"
        )
        views.setTextViewText(R.id.temperature, "${data.homeStatus.temperature}°")
        
        // Primary quick action button
        if (data.quickActions.isNotEmpty()) {
            val primaryAction = data.quickActions[0]
            views.setTextViewText(R.id.primary_action, primaryAction.name)
            
            val actionIntent = Intent(context, RSConnectAppWidget::class.java).apply {
                action = RSConnectAppWidget.ACTION_QUICK_ACTION
                putExtra(RSConnectAppWidget.EXTRA_ACTION_ID, primaryAction.id)
                putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, appWidgetId)
            }
            val actionPendingIntent = PendingIntent.getBroadcast(
                context, primaryAction.id.hashCode(), actionIntent,
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
            )
            views.setOnClickPendingIntent(R.id.primary_action, actionPendingIntent)
        }
        
        // Tap to open app
        val launchIntent = context.packageManager.getLaunchIntentForPackage("com.rsconnect.app")
        if (launchIntent != null) {
            val launchPendingIntent = PendingIntent.getActivity(
                context, 0, launchIntent,
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
            )
            views.setOnClickPendingIntent(R.id.widget_background, launchPendingIntent)
        }
        
        return views
    }
    
    private fun createCompactErrorViews(context: Context, appWidgetId: Int): RemoteViews {
        val views = RemoteViews(context.packageName, R.layout.widget_compact_error_layout)
        
        views.setTextViewText(R.id.error_text, "Connection Error")
        
        // Tap to retry
        val retryIntent = Intent(context, RSConnectCompactWidget::class.java).apply {
            action = AppWidgetManager.ACTION_APPWIDGET_UPDATE
            putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, appWidgetId)
        }
        val retryPendingIntent = PendingIntent.getBroadcast(
            context, 0, retryIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
        views.setOnClickPendingIntent(R.id.widget_background, retryPendingIntent)
        
        return views
    }
}

/**
 * Status Bar Widget for quick status overview
 */
class RSConnectStatusWidget : AppWidgetProvider() {
    
    override fun onUpdate(context: Context, appWidgetManager: AppWidgetManager, appWidgetIds: IntArray) {
        for (appWidgetId in appWidgetIds) {
            updateStatusWidget(context, appWidgetManager, appWidgetId)
        }
    }
    
    private fun updateStatusWidget(context: Context, appWidgetManager: AppWidgetManager, appWidgetId: Int) {
        CoroutineScope(Dispatchers.IO).launch {
            try {
                val widgetData = RSConnectWidgetService.getInstance(context).getWidgetData()
                
                withContext(Dispatchers.Main) {
                    val views = createStatusViews(context, appWidgetId, widgetData)
                    appWidgetManager.updateAppWidget(appWidgetId, views)
                }
                
            } catch (e: Exception) {
                withContext(Dispatchers.Main) {
                    val errorViews = createStatusErrorViews(context, appWidgetId)
                    appWidgetManager.updateAppWidget(appWidgetId, errorViews)
                }
            }
        }
    }
    
    private fun createStatusViews(context: Context, appWidgetId: Int, data: WidgetData): RemoteViews {
        val views = RemoteViews(context.packageName, R.layout.widget_status_layout)
        
        // Home mode indicator
        val modeColor = when (data.homeStatus.mode.lowercase()) {
            "away" -> Color.YELLOW
            "sleep" -> Color.BLUE
            "vacation" -> Color.MAGENTA
            else -> Color.GREEN
        }
        views.setInt(R.id.mode_indicator, "setColorFilter", modeColor)
        
        // Device count
        views.setTextViewText(
            R.id.device_status,
            "${data.homeStatus.onlineDevices}/${data.homeStatus.totalDevices}"
        )
        
        // Alert indicator
        if (data.homeStatus.hasAlerts) {
            views.setViewVisibility(R.id.alert_dot, RemoteViews.VISIBLE)
            views.setInt(R.id.alert_dot, "setColorFilter", Color.RED)
        } else {
            views.setViewVisibility(R.id.alert_dot, RemoteViews.GONE)
        }
        
        // Security status
        val securityColor = if (data.homeStatus.securityArmed) Color.RED else Color.GREEN
        views.setInt(R.id.security_indicator, "setColorFilter", securityColor)
        
        return views
    }
    
    private fun createStatusErrorViews(context: Context, appWidgetId: Int): RemoteViews {
        val views = RemoteViews(context.packageName, R.layout.widget_status_error_layout)
        
        views.setInt(R.id.error_indicator, "setColorFilter", Color.RED)
        views.setTextViewText(R.id.error_text, "Error")
        
        return views
    }
}