// Platform abstraction layer for RS Connect

import { 
  PlatformInfo, 
  PlatformCapabilities, 
  PlatformDeviceType,
  ScreenSize,
  NetworkType,
  UserPreferences 
} from '../types';

export abstract class PlatformAdapter {
  abstract getPlatformInfo(): PlatformInfo;
  abstract getCapabilities(): PlatformCapabilities;
  abstract getScreenSize(): ScreenSize;
  abstract getNetworkType(): Promise<NetworkType>;
  
  // Storage
  abstract getItem(key: string): Promise<string | null>;
  abstract setItem(key: string, value: string): Promise<void>;
  abstract removeItem(key: string): Promise<void>;
  abstract clear(): Promise<void>;
  
  // Notifications
  abstract canSendNotifications(): boolean;
  abstract requestNotificationPermission(): Promise<boolean>;
  abstract sendNotification(title: string, body: string, options?: any): Promise<void>;
  
  // Haptic feedback
  abstract canProvideHapticFeedback(): boolean;
  abstract provideHapticFeedback(type: HapticFeedbackType): Promise<void>;
  
  // Voice
  abstract canUseVoiceCommands(): boolean;
  abstract startVoiceRecognition(): Promise<string>;
  abstract speakText(text: string): Promise<void>;
  
  // Location
  abstract canUseLocation(): boolean;
  abstract getCurrentLocation(): Promise<{ latitude: number; longitude: number }>;
  
  // Camera
  abstract canUseCamera(): boolean;
  abstract takePicture(): Promise<string>; // Returns base64 image
  
  // Biometrics
  abstract canUseBiometrics(): boolean;
  abstract authenticateWithBiometrics(): Promise<boolean>;
  
  // Background execution
  abstract canRunInBackground(): boolean;
  abstract registerBackgroundTask(task: () => Promise<void>): Promise<void>;
  
  // App lifecycle
  abstract onAppStateChange(callback: (state: AppState) => void): void;
  abstract getAppState(): AppState;
  
  // Deep linking
  abstract canHandleDeepLinks(): boolean;
  abstract registerDeepLinkHandler(handler: (url: string) => void): void;
  abstract openDeepLink(url: string): Promise<void>;
  
  // Sharing
  abstract canShare(): boolean;
  abstract share(content: ShareContent): Promise<void>;
  
  // Widget support
  abstract canShowWidgets(): boolean;
  abstract updateWidget(widgetId: string, data: any): Promise<void>;
  
  // Clipboard
  abstract copyToClipboard(text: string): Promise<void>;
  abstract readFromClipboard(): Promise<string>;
  
  // Network monitoring
  abstract onNetworkStateChange(callback: (isOnline: boolean, type: NetworkType) => void): void;
}

export enum HapticFeedbackType {
  LIGHT = 'light',
  MEDIUM = 'medium',
  HEAVY = 'heavy',
  SUCCESS = 'success',
  WARNING = 'warning',
  ERROR = 'error'
}

export enum AppState {
  ACTIVE = 'active',
  BACKGROUND = 'background',
  INACTIVE = 'inactive'
}

export interface ShareContent {
  title?: string;
  text?: string;
  url?: string;
  imageUrl?: string;
}

// Platform-specific implementations would extend this class
export class WebPlatformAdapter extends PlatformAdapter {
  getPlatformInfo(): PlatformInfo {
    return {
      name: 'Web',
      version: navigator.userAgent,
      capabilities: this.getCapabilities(),
      deviceType: this.getDeviceType(),
      screenSize: this.getScreenSize(),
      networkType: NetworkType.UNKNOWN
    };
  }

  getCapabilities(): PlatformCapabilities {
    return {
      supportsVoiceCommands: 'speechSynthesis' in window && 'webkitSpeechRecognition' in window,
      supportsNotifications: 'Notification' in window,
      supportsBackgroundExecution: 'serviceWorker' in navigator,
      supportsWidgets: false,
      supportsCompanionDevice: false,
      supportsHapticFeedback: 'vibrate' in navigator,
      supportsLocalStorage: 'localStorage' in window,
      supportsCloudSync: true,
      supportsBiometrics: 'credentials' in navigator,
      supportsCamera: 'mediaDevices' in navigator,
      supportsMicrophone: 'mediaDevices' in navigator,
      supportsLocation: 'geolocation' in navigator
    };
  }

  getScreenSize(): ScreenSize {
    return {
      width: window.screen.width,
      height: window.screen.height,
      density: window.devicePixelRatio
    };
  }

  async getNetworkType(): Promise<NetworkType> {
    if ('connection' in navigator) {
      const connection = (navigator as any).connection;
      if (connection.type === 'ethernet') return NetworkType.ETHERNET;
      if (connection.type === 'wifi') return NetworkType.WIFI;
      if (connection.type === 'cellular') return NetworkType.CELLULAR;
    }
    return NetworkType.UNKNOWN;
  }

  async getItem(key: string): Promise<string | null> {
    return localStorage.getItem(key);
  }

  async setItem(key: string, value: string): Promise<void> {
    localStorage.setItem(key, value);
  }

  async removeItem(key: string): Promise<void> {
    localStorage.removeItem(key);
  }

  async clear(): Promise<void> {
    localStorage.clear();
  }

  canSendNotifications(): boolean {
    return 'Notification' in window;
  }

  async requestNotificationPermission(): Promise<boolean> {
    if (!this.canSendNotifications()) return false;
    
    const permission = await Notification.requestPermission();
    return permission === 'granted';
  }

  async sendNotification(title: string, body: string, options?: any): Promise<void> {
    if (!this.canSendNotifications()) return;
    
    new Notification(title, { body, ...options });
  }

  canProvideHapticFeedback(): boolean {
    return 'vibrate' in navigator;
  }

  async provideHapticFeedback(type: HapticFeedbackType): Promise<void> {
    if (!this.canProvideHapticFeedback()) return;
    
    const patterns = {
      [HapticFeedbackType.LIGHT]: [50],
      [HapticFeedbackType.MEDIUM]: [100],
      [HapticFeedbackType.HEAVY]: [200],
      [HapticFeedbackType.SUCCESS]: [50, 50, 100],
      [HapticFeedbackType.WARNING]: [100, 100, 100],
      [HapticFeedbackType.ERROR]: [200, 100, 200]
    };
    
    navigator.vibrate(patterns[type]);
  }

  canUseVoiceCommands(): boolean {
    return 'speechSynthesis' in window && 'webkitSpeechRecognition' in window;
  }

  async startVoiceRecognition(): Promise<string> {
    return new Promise((resolve, reject) => {
      if (!this.canUseVoiceCommands()) {
        reject(new Error('Voice recognition not supported'));
        return;
      }
      
      const recognition = new (window as any).webkitSpeechRecognition();
      recognition.continuous = false;
      recognition.interimResults = false;
      recognition.lang = 'en-US';
      
      recognition.onresult = (event: any) => {
        const result = event.results[0][0].transcript;
        resolve(result);
      };
      
      recognition.onerror = (event: any) => {
        reject(new Error(event.error));
      };
      
      recognition.start();
    });
  }

  async speakText(text: string): Promise<void> {
    return new Promise((resolve) => {
      if (!('speechSynthesis' in window)) {
        resolve();
        return;
      }
      
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.onend = () => resolve();
      speechSynthesis.speak(utterance);
    });
  }

  canUseLocation(): boolean {
    return 'geolocation' in navigator;
  }

  async getCurrentLocation(): Promise<{ latitude: number; longitude: number }> {
    return new Promise((resolve, reject) => {
      if (!this.canUseLocation()) {
        reject(new Error('Location not supported'));
        return;
      }
      
      navigator.geolocation.getCurrentPosition(
        (position) => {
          resolve({
            latitude: position.coords.latitude,
            longitude: position.coords.longitude
          });
        },
        (error) => reject(error)
      );
    });
  }

  canUseCamera(): boolean {
    return 'mediaDevices' in navigator && 'getUserMedia' in navigator.mediaDevices;
  }

  async takePicture(): Promise<string> {
    return new Promise((resolve, reject) => {
      if (!this.canUseCamera()) {
        reject(new Error('Camera not supported'));
        return;
      }
      
      // Implementation would capture from camera and return base64
      // This is a placeholder
      reject(new Error('Camera capture not implemented'));
    });
  }

  canUseBiometrics(): boolean {
    return 'credentials' in navigator && 'create' in navigator.credentials;
  }

  async authenticateWithBiometrics(): Promise<boolean> {
    if (!this.canUseBiometrics()) return false;
    
    try {
      // WebAuthn implementation placeholder
      return true;
    } catch {
      return false;
    }
  }

  canRunInBackground(): boolean {
    return 'serviceWorker' in navigator;
  }

  async registerBackgroundTask(task: () => Promise<void>): Promise<void> {
    if (!this.canRunInBackground()) return;
    
    // Service worker registration placeholder
    // Would register task for background execution
  }

  onAppStateChange(callback: (state: AppState) => void): void {
    document.addEventListener('visibilitychange', () => {
      const state = document.hidden ? AppState.BACKGROUND : AppState.ACTIVE;
      callback(state);
    });
  }

  getAppState(): AppState {
    return document.hidden ? AppState.BACKGROUND : AppState.ACTIVE;
  }

  canHandleDeepLinks(): boolean {
    return true; // Web can handle URL changes
  }

  registerDeepLinkHandler(handler: (url: string) => void): void {
    window.addEventListener('popstate', () => {
      handler(window.location.href);
    });
  }

  async openDeepLink(url: string): Promise<void> {
    window.location.href = url;
  }

  canShare(): boolean {
    return 'share' in navigator;
  }

  async share(content: ShareContent): Promise<void> {
    if (!this.canShare()) {
      throw new Error('Sharing not supported');
    }
    
    await navigator.share(content);
  }

  canShowWidgets(): boolean {
    return false; // Web doesn't have native widgets
  }

  async updateWidget(widgetId: string, data: any): Promise<void> {
    // No-op for web
  }

  async copyToClipboard(text: string): Promise<void> {
    await navigator.clipboard.writeText(text);
  }

  async readFromClipboard(): Promise<string> {
    return await navigator.clipboard.readText();
  }

  onNetworkStateChange(callback: (isOnline: boolean, type: NetworkType) => void): void {
    window.addEventListener('online', async () => {
      const type = await this.getNetworkType();
      callback(true, type);
    });
    
    window.addEventListener('offline', () => {
      callback(false, NetworkType.UNKNOWN);
    });
  }

  private getDeviceType(): PlatformDeviceType {
    const width = window.screen.width;
    if (width < 768) return PlatformDeviceType.MOBILE;
    if (width < 1024) return PlatformDeviceType.TABLET;
    return PlatformDeviceType.DESKTOP;
  }
}

// Platform factory
export function createPlatformAdapter(): PlatformAdapter {
  // This would be implemented differently for each platform
  return new WebPlatformAdapter();
}