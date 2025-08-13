import { app, BrowserWindow, Menu, shell, ipcMain, dialog, powerMonitor, systemPreferences } from 'electron';
import { autoUpdater } from 'electron-updater';
import log from 'electron-log';
import Store from 'electron-store';
import * as path from 'path';
import { createMenu } from './menu';
import { setupIpcHandlers } from './ipc-handlers';
import { NotificationManager } from './notifications';
import { TrayManager } from './tray';
import { WindowManager } from './window-manager';
import { DatabaseManager } from './database';
import { DeviceDiscoveryManager } from './device-discovery';

// Configure logging
log.transports.file.level = 'info';
log.transports.console.level = process.env.NODE_ENV === 'development' ? 'debug' : 'info';
autoUpdater.logger = log;

// Store for persistent settings
interface StoreSchema {
  windowBounds: {
    width: number;
    height: number;
    x?: number;
    y?: number;
  };
  userPreferences: {
    theme: 'light' | 'dark' | 'auto';
    startMinimized: boolean;
    startWithSystem: boolean;
    enableNotifications: boolean;
    autoCheckUpdates: boolean;
  };
  authToken?: string;
  lastSyncTimestamp?: number;
}

const store = new Store<StoreSchema>({
  defaults: {
    windowBounds: {
      width: 1200,
      height: 800
    },
    userPreferences: {
      theme: 'auto',
      startMinimized: false,
      startWithSystem: false,
      enableNotifications: true,
      autoCheckUpdates: true
    }
  }
});

class RSConnectDesktopApp {
  private windowManager: WindowManager;
  private trayManager: TrayManager;
  private notificationManager: NotificationManager;
  private databaseManager: DatabaseManager;
  private deviceDiscoveryManager: DeviceDiscoveryManager;
  private isDevelopment: boolean;

  constructor() {
    this.isDevelopment = process.env.NODE_ENV === 'development';
    this.windowManager = new WindowManager(store);
    this.trayManager = new TrayManager();
    this.notificationManager = new NotificationManager();
    this.databaseManager = new DatabaseManager();
    this.deviceDiscoveryManager = new DeviceDiscoveryManager();
  }

  async initialize(): Promise<void> {
    log.info('Initializing RS Connect Desktop App...');

    // Set app user model ID for Windows
    if (process.platform === 'win32') {
      app.setAppUserModelId('com.rsconnect.desktop');
    }

    // Handle app events
    this.setupAppEventHandlers();

    // Setup auto-updater
    this.setupAutoUpdater();

    // Setup IPC handlers
    setupIpcHandlers({
      store,
      windowManager: this.windowManager,
      notificationManager: this.notificationManager,
      databaseManager: this.databaseManager,
      deviceDiscoveryManager: this.deviceDiscoveryManager
    });

    // Initialize database
    await this.databaseManager.initialize();

    // Initialize device discovery
    await this.deviceDiscoveryManager.initialize();

    log.info('RS Connect Desktop App initialized successfully');
  }

  private setupAppEventHandlers(): void {
    // App ready
    app.whenReady().then(async () => {
      await this.onAppReady();
    });

    // All windows closed
    app.on('window-all-closed', () => {
      // On macOS, keep app running even when all windows are closed
      if (process.platform !== 'darwin') {
        app.quit();
      }
    });

    // App activated (macOS)
    app.on('activate', async () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        await this.createMainWindow();
      } else {
        this.windowManager.showMainWindow();
      }
    });

    // Before quit
    app.on('before-quit', async (event) => {
      event.preventDefault();
      await this.beforeQuit();
      app.exit(0);
    });

    // Certificate error (for development)
    app.on('certificate-error', (event, webContents, url, error, certificate, callback) => {
      if (this.isDevelopment) {
        event.preventDefault();
        callback(true);
      } else {
        callback(false);
      }
    });

    // Handle deep links
    app.setAsDefaultProtocolClient('rsconnect');
    app.on('open-url', (event, url) => {
      event.preventDefault();
      this.handleDeepLink(url);
    });

    // Handle second instance (Windows/Linux)
    app.on('second-instance', (event, commandLine, workingDirectory) => {
      // Someone tried to run a second instance, focus our window instead
      this.windowManager.focusMainWindow();
      
      // Handle command line arguments for deep links
      const url = commandLine.find(arg => arg.startsWith('rsconnect://'));
      if (url) {
        this.handleDeepLink(url);
      }
    });

    // Power monitor events
    powerMonitor.on('suspend', () => {
      log.info('System is going to sleep');
      // Pause background operations
    });

    powerMonitor.on('resume', () => {
      log.info('System resumed from sleep');
      // Resume background operations
    });

    powerMonitor.on('shutdown', () => {
      log.info('System is shutting down');
    });
  }

  private async onAppReady(): Promise<void> {
    log.info('App is ready');

    // Check if we should start minimized
    const { startMinimized } = store.get('userPreferences');
    const shouldStartMinimized = startMinimized || app.getLoginItemSettings().wasOpenedAsHidden;

    if (!shouldStartMinimized) {
      await this.createMainWindow();
    }

    // Create tray icon
    this.trayManager.createTray(() => this.windowManager.toggleMainWindow());

    // Set up menu
    const menu = createMenu({
      showWindow: () => this.windowManager.showMainWindow(),
      hideWindow: () => this.windowManager.hideMainWindow(),
      toggleWindow: () => this.windowManager.toggleMainWindow(),
      openPreferences: () => this.windowManager.openPreferencesWindow(),
      checkForUpdates: () => this.checkForUpdates(),
      quit: () => app.quit()
    });
    Menu.setApplicationMenu(menu);

    // Set up auto-launch
    this.setupAutoLaunch();

    // Check for updates if enabled
    const { autoCheckUpdates } = store.get('userPreferences');
    if (autoCheckUpdates && !this.isDevelopment) {
      setTimeout(() => this.checkForUpdates(), 5000);
    }

    // Request permissions on macOS
    if (process.platform === 'darwin') {
      this.requestMacOSPermissions();
    }
  }

  private async createMainWindow(): Promise<void> {
    const mainWindow = await this.windowManager.createMainWindow();
    
    // Handle external links
    mainWindow.webContents.setWindowOpenHandler(({ url }) => {
      shell.openExternal(url);
      return { action: 'deny' };
    });

    // Handle navigation
    mainWindow.webContents.on('will-navigate', (event, url) => {
      if (!url.startsWith('http://localhost') && !url.startsWith('https://localhost')) {
        event.preventDefault();
        shell.openExternal(url);
      }
    });

    // Show window when ready
    mainWindow.once('ready-to-show', () => {
      if (!store.get('userPreferences').startMinimized) {
        mainWindow.show();
      }
    });
  }

  private setupAutoUpdater(): void {
    if (this.isDevelopment) {
      return;
    }

    autoUpdater.checkForUpdatesAndNotify();

    autoUpdater.on('checking-for-update', () => {
      log.info('Checking for updates...');
    });

    autoUpdater.on('update-available', (info) => {
      log.info('Update available:', info.version);
      this.notificationManager.showNotification({
        title: 'Update Available',
        body: `A new version (${info.version}) is available and will be downloaded in the background.`,
        actions: [{ type: 'button', text: 'View Details' }]
      });
    });

    autoUpdater.on('update-not-available', () => {
      log.info('No updates available');
    });

    autoUpdater.on('error', (error) => {
      log.error('Auto-updater error:', error);
    });

    autoUpdater.on('download-progress', (progressInfo) => {
      log.info(`Download progress: ${Math.round(progressInfo.percent)}%`);
    });

    autoUpdater.on('update-downloaded', (info) => {
      log.info('Update downloaded:', info.version);
      this.showUpdateDialog(info.version);
    });
  }

  private async showUpdateDialog(version: string): Promise<void> {
    const result = await dialog.showMessageBox({
      type: 'info',
      title: 'Update Ready',
      message: `RS Connect ${version} has been downloaded and is ready to install.`,
      detail: 'The application will restart to apply the update.',
      buttons: ['Restart Now', 'Install Later'],
      defaultId: 0,
      cancelId: 1
    });

    if (result.response === 0) {
      autoUpdater.quitAndInstall();
    }
  }

  private checkForUpdates(): void {
    if (!this.isDevelopment) {
      autoUpdater.checkForUpdatesAndNotify();
    } else {
      dialog.showMessageBox({
        type: 'info',
        title: 'Development Mode',
        message: 'Auto-updater is disabled in development mode.',
        buttons: ['OK']
      });
    }
  }

  private setupAutoLaunch(): void {
    const { startWithSystem } = store.get('userPreferences');
    
    app.setLoginItemSettings({
      openAtLogin: startWithSystem,
      openAsHidden: true
    });
  }

  private async requestMacOSPermissions(): Promise<void> {
    // Request camera access if needed
    const cameraStatus = systemPreferences.getMediaAccessStatus('camera');
    if (cameraStatus === 'not-determined') {
      await systemPreferences.askForMediaAccess('camera');
    }

    // Request microphone access if needed
    const microphoneStatus = systemPreferences.getMediaAccessStatus('microphone');
    if (microphoneStatus === 'not-determined') {
      await systemPreferences.askForMediaAccess('microphone');
    }

    // Request notification permission
    if (Notification.permission === 'default') {
      await Notification.requestPermission();
    }
  }

  private handleDeepLink(url: string): void {
    log.info('Handling deep link:', url);
    
    // Show main window if hidden
    this.windowManager.showMainWindow();
    
    // Parse URL and send to renderer
    const parsedUrl = new URL(url);
    const mainWindow = this.windowManager.getMainWindow();
    
    if (mainWindow) {
      mainWindow.webContents.send('deep-link', {
        protocol: parsedUrl.protocol,
        host: parsedUrl.host,
        pathname: parsedUrl.pathname,
        searchParams: Object.fromEntries(parsedUrl.searchParams)
      });
    }
  }

  private async beforeQuit(): Promise<void> {
    log.info('App is quitting...');
    
    // Save window state
    this.windowManager.saveWindowState();
    
    // Close database connections
    await this.databaseManager.close();
    
    // Stop device discovery
    await this.deviceDiscoveryManager.stop();
    
    // Clean up tray
    this.trayManager.destroy();
    
    log.info('App cleanup completed');
  }
}

// Prevent multiple instances
const gotTheLock = app.requestSingleInstanceLock();
if (!gotTheLock) {
  app.quit();
} else {
  // Initialize and start the app
  const rsConnectApp = new RSConnectDesktopApp();
  rsConnectApp.initialize().catch((error) => {
    log.error('Failed to initialize app:', error);
    app.quit();
  });
}

// Handle unhandled exceptions
process.on('uncaughtException', (error) => {
  log.error('Uncaught exception:', error);
});

process.on('unhandledRejection', (reason) => {
  log.error('Unhandled promise rejection:', reason);
});