package com.rsconnect.wear

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.tooling.preview.Devices
import androidx.compose.ui.tooling.preview.Preview
import androidx.core.splashscreen.SplashScreen.Companion.installSplashScreen
import androidx.hilt.navigation.compose.hiltViewModel
import androidx.wear.compose.material.*
import androidx.wear.compose.navigation.SwipeDismissableNavHost
import androidx.wear.compose.navigation.composable
import androidx.wear.compose.navigation.rememberSwipeDismissableNavController
import com.rsconnect.wear.presentation.screens.*
import com.rsconnect.wear.presentation.theme.RSConnectWearTheme
import com.rsconnect.wear.presentation.viewmodels.MainViewModel
import dagger.hilt.android.AndroidEntryPoint

@AndroidEntryPoint
class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        installSplashScreen()
        super.onCreate(savedInstanceState)
        
        setTheme(android.R.style.Theme_DeviceDefault)

        setContent {
            RSConnectWearApp()
        }
    }
}

@Composable
fun RSConnectWearApp() {
    RSConnectWearTheme {
        val navController = rememberSwipeDismissableNavController()
        val mainViewModel: MainViewModel = hiltViewModel()
        
        // Observe connection state
        val connectionState by mainViewModel.connectionState.collectAsState()
        val isLoading by mainViewModel.isLoading.collectAsState()
        
        LaunchedEffect(Unit) {
            mainViewModel.initialize()
        }
        
        SwipeDismissableNavHost(
            navController = navController,
            startDestination = if (connectionState.isConnected) "home" else "connection"
        ) {
            composable("connection") {
                ConnectionScreen(
                    viewModel = mainViewModel,
                    onConnected = {
                        navController.navigate("home") {
                            popUpTo("connection") { inclusive = true }
                        }
                    }
                )
            }
            
            composable("home") {
                HomeScreen(
                    viewModel = mainViewModel,
                    onNavigateToDevices = { navController.navigate("devices") },
                    onNavigateToScenes = { navController.navigate("scenes") },
                    onNavigateToQuickActions = { navController.navigate("quick_actions") },
                    onNavigateToSettings = { navController.navigate("settings") }
                )
            }
            
            composable("devices") {
                DevicesScreen(
                    viewModel = mainViewModel,
                    onDeviceClick = { deviceId ->
                        navController.navigate("device_detail/$deviceId")
                    }
                )
            }
            
            composable("device_detail/{deviceId}") { backStackEntry ->
                val deviceId = backStackEntry.arguments?.getString("deviceId") ?: ""
                DeviceDetailScreen(
                    deviceId = deviceId,
                    viewModel = mainViewModel
                )
            }
            
            composable("scenes") {
                ScenesScreen(
                    viewModel = mainViewModel,
                    onSceneClick = { sceneId ->
                        mainViewModel.activateScene(sceneId)
                    }
                )
            }
            
            composable("quick_actions") {
                QuickActionsScreen(
                    viewModel = mainViewModel,
                    onActionClick = { action ->
                        mainViewModel.executeQuickAction(action)
                    }
                )
            }
            
            composable("settings") {
                SettingsScreen(
                    viewModel = mainViewModel,
                    onNavigateToAbout = { navController.navigate("about") },
                    onNavigateToHelp = { navController.navigate("help") }
                )
            }
            
            composable("about") {
                AboutScreen()
            }
            
            composable("help") {
                HelpScreen()
            }
        }
        
        // Show loading overlay when needed
        if (isLoading) {
            LoadingOverlay()
        }
    }
}

@Composable
fun LoadingOverlay() {
    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(MaterialTheme.colors.background.copy(alpha = 0.8f)),
        contentAlignment = Alignment.Center
    ) {
        Column(
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.Center
        ) {
            CircularProgressIndicator(
                color = MaterialTheme.colors.primary
            )
            
            Spacer(modifier = Modifier.height(8.dp))
            
            Text(
                text = stringResource(R.string.loading),
                style = MaterialTheme.typography.body2,
                textAlign = TextAlign.Center,
                color = MaterialTheme.colors.onBackground
            )
        }
    }
}

@Preview(device = Devices.WEAR_OS_SMALL_ROUND, showSystemUi = true)
@Composable
fun DefaultPreview() {
    RSConnectWearApp()
}