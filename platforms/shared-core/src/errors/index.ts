// Shared error handling for RS Connect applications

export enum ErrorCode {
  // Network errors
  NETWORK_OFFLINE = 'NETWORK_OFFLINE',
  NETWORK_TIMEOUT = 'NETWORK_TIMEOUT',
  NETWORK_SERVER_ERROR = 'NETWORK_SERVER_ERROR',
  NETWORK_UNAUTHORIZED = 'NETWORK_UNAUTHORIZED',
  NETWORK_FORBIDDEN = 'NETWORK_FORBIDDEN',
  NETWORK_NOT_FOUND = 'NETWORK_NOT_FOUND',
  NETWORK_RATE_LIMITED = 'NETWORK_RATE_LIMITED',
  
  // Authentication errors
  AUTH_INVALID_CREDENTIALS = 'AUTH_INVALID_CREDENTIALS',
  AUTH_EXPIRED_TOKEN = 'AUTH_EXPIRED_TOKEN',
  AUTH_INVALID_TOKEN = 'AUTH_INVALID_TOKEN',
  AUTH_INSUFFICIENT_PERMISSIONS = 'AUTH_INSUFFICIENT_PERMISSIONS',
  AUTH_ACCOUNT_LOCKED = 'AUTH_ACCOUNT_LOCKED',
  AUTH_PASSWORD_EXPIRED = 'AUTH_PASSWORD_EXPIRED',
  
  // Device errors
  DEVICE_NOT_FOUND = 'DEVICE_NOT_FOUND',
  DEVICE_OFFLINE = 'DEVICE_OFFLINE',
  DEVICE_COMMAND_FAILED = 'DEVICE_COMMAND_FAILED',
  DEVICE_UNSUPPORTED_COMMAND = 'DEVICE_UNSUPPORTED_COMMAND',
  DEVICE_DISCOVERY_FAILED = 'DEVICE_DISCOVERY_FAILED',
  DEVICE_PAIRING_FAILED = 'DEVICE_PAIRING_FAILED',
  DEVICE_PROTOCOL_ERROR = 'DEVICE_PROTOCOL_ERROR',
  
  // Automation errors
  AUTOMATION_NOT_FOUND = 'AUTOMATION_NOT_FOUND',
  AUTOMATION_DISABLED = 'AUTOMATION_DISABLED',
  AUTOMATION_EXECUTION_FAILED = 'AUTOMATION_EXECUTION_FAILED',
  AUTOMATION_CONDITIONS_NOT_MET = 'AUTOMATION_CONDITIONS_NOT_MET',
  AUTOMATION_INVALID_TRIGGER = 'AUTOMATION_INVALID_TRIGGER',
  AUTOMATION_CIRCULAR_DEPENDENCY = 'AUTOMATION_CIRCULAR_DEPENDENCY',
  
  // Scene errors
  SCENE_NOT_FOUND = 'SCENE_NOT_FOUND',
  SCENE_ACTIVATION_FAILED = 'SCENE_ACTIVATION_FAILED',
  SCENE_NO_DEVICES = 'SCENE_NO_DEVICES',
  SCENE_INVALID_ACTION = 'SCENE_INVALID_ACTION',
  
  // Validation errors
  VALIDATION_REQUIRED_FIELD = 'VALIDATION_REQUIRED_FIELD',
  VALIDATION_INVALID_FORMAT = 'VALIDATION_INVALID_FORMAT',
  VALIDATION_OUT_OF_RANGE = 'VALIDATION_OUT_OF_RANGE',
  VALIDATION_DUPLICATE_VALUE = 'VALIDATION_DUPLICATE_VALUE',
  VALIDATION_CONSTRAINT_VIOLATION = 'VALIDATION_CONSTRAINT_VIOLATION',
  
  // Storage errors
  STORAGE_QUOTA_EXCEEDED = 'STORAGE_QUOTA_EXCEEDED',
  STORAGE_ACCESS_DENIED = 'STORAGE_ACCESS_DENIED',
  STORAGE_CORRUPTION = 'STORAGE_CORRUPTION',
  STORAGE_UNSUPPORTED = 'STORAGE_UNSUPPORTED',
  
  // Platform errors
  PLATFORM_UNSUPPORTED_FEATURE = 'PLATFORM_UNSUPPORTED_FEATURE',
  PLATFORM_PERMISSION_DENIED = 'PLATFORM_PERMISSION_DENIED',
  PLATFORM_RESOURCE_UNAVAILABLE = 'PLATFORM_RESOURCE_UNAVAILABLE',
  PLATFORM_VERSION_INCOMPATIBLE = 'PLATFORM_VERSION_INCOMPATIBLE',
  
  // Sync errors
  SYNC_CONFLICT = 'SYNC_CONFLICT',
  SYNC_FAILED = 'SYNC_FAILED',
  SYNC_VERSION_MISMATCH = 'SYNC_VERSION_MISMATCH',
  SYNC_DATA_CORRUPTION = 'SYNC_DATA_CORRUPTION',
  
  // General errors
  UNKNOWN_ERROR = 'UNKNOWN_ERROR',
  INTERNAL_ERROR = 'INTERNAL_ERROR',
  CONFIGURATION_ERROR = 'CONFIGURATION_ERROR',
  FEATURE_NOT_AVAILABLE = 'FEATURE_NOT_AVAILABLE'
}

export enum ErrorSeverity {
  LOW = 'low',
  MEDIUM = 'medium',
  HIGH = 'high',
  CRITICAL = 'critical'
}

export interface ErrorContext {
  userId?: string;
  deviceId?: string;
  automationId?: string;
  sceneId?: string;
  platform?: string;
  version?: string;
  timestamp?: Date;
  stackTrace?: string;
  metadata?: Record<string, any>;
}

export class RSConnectError extends Error {
  public readonly code: ErrorCode;
  public readonly severity: ErrorSeverity;
  public readonly context: ErrorContext;
  public readonly userMessage: string;
  public readonly retryable: boolean;
  public readonly timestamp: Date;

  constructor(
    code: ErrorCode,
    message: string,
    userMessage?: string,
    severity: ErrorSeverity = ErrorSeverity.MEDIUM,
    context: ErrorContext = {},
    retryable: boolean = false
  ) {
    super(message);
    this.name = 'RSConnectError';
    this.code = code;
    this.severity = severity;
    this.context = { ...context, timestamp: new Date() };
    this.userMessage = userMessage || message;
    this.retryable = retryable;
    this.timestamp = new Date();

    // Capture stack trace
    if (Error.captureStackTrace) {
      Error.captureStackTrace(this, RSConnectError);
    }
  }

  toJSON() {
    return {
      name: this.name,
      message: this.message,
      code: this.code,
      severity: this.severity,
      userMessage: this.userMessage,
      retryable: this.retryable,
      timestamp: this.timestamp,
      context: this.context,
      stack: this.stack
    };
  }

  toString(): string {
    return `[${this.code}] ${this.message}`;
  }
}

// Specific error classes
export class NetworkError extends RSConnectError {
  constructor(
    code: ErrorCode = ErrorCode.NETWORK_SERVER_ERROR,
    message: string = 'Network error occurred',
    userMessage?: string,
    context: ErrorContext = {}
  ) {
    super(
      code, 
      message, 
      userMessage, 
      ErrorSeverity.MEDIUM, 
      context, 
      true // Network errors are generally retryable
    );
  }
}

export class DeviceError extends RSConnectError {
  constructor(
    code: ErrorCode = ErrorCode.DEVICE_COMMAND_FAILED,
    message: string = 'Device error occurred',
    userMessage?: string,
    context: ErrorContext = {}
  ) {
    super(
      code, 
      message, 
      userMessage, 
      ErrorSeverity.HIGH, 
      context, 
      code !== ErrorCode.DEVICE_NOT_FOUND // Most device errors are retryable except not found
    );
  }
}

export class AuthenticationError extends RSConnectError {
  constructor(
    code: ErrorCode = ErrorCode.AUTH_INVALID_CREDENTIALS,
    message: string = 'Authentication error occurred',
    userMessage?: string,
    context: ErrorContext = {}
  ) {
    super(
      code, 
      message, 
      userMessage, 
      ErrorSeverity.HIGH, 
      context, 
      false // Auth errors are generally not retryable
    );
  }
}

export class ValidationError extends RSConnectError {
  public readonly field?: string;
  public readonly value?: any;

  constructor(
    message: string,
    field?: string,
    value?: any,
    userMessage?: string,
    context: ErrorContext = {}
  ) {
    super(
      ErrorCode.VALIDATION_INVALID_FORMAT, 
      message, 
      userMessage, 
      ErrorSeverity.LOW, 
      { ...context, field, value }, 
      false
    );
    this.field = field;
    this.value = value;
  }
}

export class PlatformError extends RSConnectError {
  constructor(
    code: ErrorCode = ErrorCode.PLATFORM_UNSUPPORTED_FEATURE,
    message: string = 'Platform error occurred',
    userMessage?: string,
    context: ErrorContext = {}
  ) {
    super(
      code, 
      message, 
      userMessage, 
      ErrorSeverity.MEDIUM, 
      context, 
      false // Platform errors are generally not retryable
    );
  }
}

// Error factory functions
export const ErrorFactory = {
  networkOffline(context?: ErrorContext): NetworkError {
    return new NetworkError(
      ErrorCode.NETWORK_OFFLINE,
      'No internet connection available',
      'You are currently offline. Please check your internet connection.',
      context
    );
  },

  networkTimeout(context?: ErrorContext): NetworkError {
    return new NetworkError(
      ErrorCode.NETWORK_TIMEOUT,
      'Request timed out',
      'Request timed out. Please try again.',
      context
    );
  },

  deviceNotFound(deviceId: string, context?: ErrorContext): DeviceError {
    return new DeviceError(
      ErrorCode.DEVICE_NOT_FOUND,
      `Device ${deviceId} not found`,
      'Device not found or no longer available.',
      { ...context, deviceId }
    );
  },

  deviceOffline(deviceId: string, context?: ErrorContext): DeviceError {
    return new DeviceError(
      ErrorCode.DEVICE_OFFLINE,
      `Device ${deviceId} is offline`,
      'Device is currently offline.',
      { ...context, deviceId }
    );
  },

  commandFailed(deviceId: string, command: string, context?: ErrorContext): DeviceError {
    return new DeviceError(
      ErrorCode.DEVICE_COMMAND_FAILED,
      `Command ${command} failed on device ${deviceId}`,
      'Failed to execute command on device.',
      { ...context, deviceId, command }
    );
  },

  authenticationFailed(context?: ErrorContext): AuthenticationError {
    return new AuthenticationError(
      ErrorCode.AUTH_INVALID_CREDENTIALS,
      'Invalid credentials provided',
      'Invalid username or password.',
      context
    );
  },

  tokenExpired(context?: ErrorContext): AuthenticationError {
    return new AuthenticationError(
      ErrorCode.AUTH_EXPIRED_TOKEN,
      'Authentication token has expired',
      'Your session has expired. Please log in again.',
      context
    );
  },

  validationRequired(field: string, context?: ErrorContext): ValidationError {
    return new ValidationError(
      `Field ${field} is required`,
      field,
      undefined,
      'This field is required.',
      context
    );
  },

  validationFormat(field: string, value: any, expectedFormat: string, context?: ErrorContext): ValidationError {
    return new ValidationError(
      `Field ${field} has invalid format. Expected: ${expectedFormat}`,
      field,
      value,
      `Please enter a valid ${expectedFormat.toLowerCase()}.`,
      context
    );
  },

  platformUnsupported(feature: string, platform: string, context?: ErrorContext): PlatformError {
    return new PlatformError(
      ErrorCode.PLATFORM_UNSUPPORTED_FEATURE,
      `Feature ${feature} is not supported on platform ${platform}`,
      `This feature is not available on your device.`,
      { ...context, feature, platform }
    );
  },

  permissionDenied(permission: string, context?: ErrorContext): PlatformError {
    return new PlatformError(
      ErrorCode.PLATFORM_PERMISSION_DENIED,
      `Permission ${permission} denied`,
      'Permission required to access this feature.',
      { ...context, permission }
    );
  }
};

// Error handler utility
export class ErrorHandler {
  private static errorListeners: Set<(error: RSConnectError) => void> = new Set();
  private static errorCounts: Map<ErrorCode, number> = new Map();

  static addErrorListener(listener: (error: RSConnectError) => void): void {
    this.errorListeners.add(listener);
  }

  static removeErrorListener(listener: (error: RSConnectError) => void): void {
    this.errorListeners.delete(listener);
  }

  static handle(error: Error | RSConnectError, context?: ErrorContext): RSConnectError {
    let rsError: RSConnectError;

    if (error instanceof RSConnectError) {
      rsError = error;
      if (context) {
        rsError.context = { ...rsError.context, ...context };
      }
    } else {
      rsError = new RSConnectError(
        ErrorCode.UNKNOWN_ERROR,
        error.message,
        'An unexpected error occurred.',
        ErrorSeverity.MEDIUM,
        context
      );
    }

    // Track error count
    const currentCount = this.errorCounts.get(rsError.code) || 0;
    this.errorCounts.set(rsError.code, currentCount + 1);

    // Notify listeners
    this.errorListeners.forEach(listener => {
      try {
        listener(rsError);
      } catch (listenerError) {
        console.error('Error in error listener:', listenerError);
      }
    });

    // Log error based on severity
    this.logError(rsError);

    return rsError;
  }

  static getErrorCount(code: ErrorCode): number {
    return this.errorCounts.get(code) || 0;
  }

  static getErrorCounts(): Map<ErrorCode, number> {
    return new Map(this.errorCounts);
  }

  static clearErrorCounts(): void {
    this.errorCounts.clear();
  }

  static isRetryable(error: Error): boolean {
    return error instanceof RSConnectError && error.retryable;
  }

  static shouldRetry(error: Error, attemptCount: number, maxAttempts: number = 3): boolean {
    return this.isRetryable(error) && attemptCount < maxAttempts;
  }

  private static logError(error: RSConnectError): void {
    const logData = {
      code: error.code,
      message: error.message,
      severity: error.severity,
      context: error.context,
      timestamp: error.timestamp
    };

    switch (error.severity) {
      case ErrorSeverity.LOW:
        console.debug('RS Connect Error:', logData);
        break;
      case ErrorSeverity.MEDIUM:
        console.warn('RS Connect Error:', logData);
        break;
      case ErrorSeverity.HIGH:
        console.error('RS Connect Error:', logData);
        break;
      case ErrorSeverity.CRITICAL:
        console.error('RS Connect Critical Error:', logData);
        // Could also send to crash reporting service
        break;
    }
  }
}

// Error boundary helper for React applications
export const createErrorBoundaryHandler = (
  fallbackComponent?: React.ComponentType<{ error: RSConnectError; resetError: () => void }>
) => {
  return {
    componentDidCatch(error: Error, errorInfo: any) {
      const rsError = ErrorHandler.handle(error, {
        stackTrace: errorInfo.componentStack,
        metadata: { errorInfo }
      });
      
      // Could send to error reporting service here
      console.error('React Error Boundary caught error:', rsError);
    }
  };
};