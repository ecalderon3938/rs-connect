import Foundation
import Intents
import UIKit

/**
 * Intent Handlers for RS Connect Siri Shortcuts
 * Processes voice commands and executes corresponding actions
 */

// MARK: - Device Control Intent Handler

@available(iOS 12.0, *)
class DeviceControlIntentHandler: NSObject, RSConnectDeviceControlIntentHandling {
    
    func handle(intent: RSConnectDeviceControlIntent, completion: @escaping (RSConnectDeviceControlIntentResponse) -> Void) {
        
        guard let deviceName = intent.deviceName, !deviceName.isEmpty else {
            let response = RSConnectDeviceControlIntentResponse(code: .failure, userActivity: nil)
            response.errorMessage = "I need to know which device you want to control."
            completion(response)
            return
        }
        
        // Execute device control through RS Connect service
        Task {
            do {
                let result = await RSConnectService.shared.controlDevice(
                    deviceName: deviceName,
                    roomName: intent.roomName,
                    action: intent.action.identifier,
                    brightness: intent.brightness?.intValue,
                    color: intent.color
                )
                
                let response: RSConnectDeviceControlIntentResponse
                
                if result.success {
                    response = RSConnectDeviceControlIntentResponse(code: .success, userActivity: nil)
                    response.resultMessage = result.message
                    response.devicesControlled = NSNumber(value: result.devicesControlled)
                } else {
                    response = RSConnectDeviceControlIntentResponse(code: .failure, userActivity: nil)
                    response.errorMessage = result.errorMessage
                }
                
                completion(response)
                
            } catch {
                let response = RSConnectDeviceControlIntentResponse(code: .failure, userActivity: nil)
                response.errorMessage = "I couldn't control that device. \(error.localizedDescription)"
                completion(response)
            }
        }
    }
    
    func resolveDeviceName(for intent: RSConnectDeviceControlIntent, with completion: @escaping (INStringResolutionResult) -> Void) {
        
        guard let deviceName = intent.deviceName, !deviceName.isEmpty else {
            completion(INStringResolutionResult.needsValue())
            return
        }
        
        // Validate device exists
        Task {
            let devices = await RSConnectService.shared.searchDevices(name: deviceName, room: intent.roomName)
            
            if devices.isEmpty {
                completion(INStringResolutionResult.unsupported(forReason: .empty))
            } else if devices.count == 1 {
                completion(INStringResolutionResult.success(with: devices[0].name))
            } else {
                // Multiple matches - let user choose
                let suggestions = devices.prefix(5).map { $0.name }
                completion(INStringResolutionResult.disambiguation(with: Array(suggestions)))
            }
        }
    }
    
    func resolveAction(for intent: RSConnectDeviceControlIntent, with completion: @escaping (RSConnectDeviceActionResolutionResult) -> Void) {
        completion(RSConnectDeviceActionResolutionResult.success(with: intent.action))
    }
}

// MARK: - Scene Control Intent Handler

@available(iOS 12.0, *)
class SceneControlIntentHandler: NSObject, RSConnectSceneIntentHandling {
    
    func handle(intent: RSConnectSceneIntent, completion: @escaping (RSConnectSceneIntentResponse) -> Void) {
        
        guard let sceneName = intent.sceneName, !sceneName.isEmpty else {
            let response = RSConnectSceneIntentResponse(code: .failure, userActivity: nil)
            response.errorMessage = "I need to know which scene you want to control."
            completion(response)
            return
        }
        
        Task {
            do {
                let result = await RSConnectService.shared.controlScene(
                    sceneName: sceneName,
                    action: intent.action.identifier
                )
                
                let response: RSConnectSceneIntentResponse
                
                if result.success {
                    response = RSConnectSceneIntentResponse(code: .success, userActivity: nil)
                    response.resultMessage = result.message
                    response.sceneName = sceneName
                } else {
                    response = RSConnectSceneIntentResponse(code: .failure, userActivity: nil)
                    response.errorMessage = result.errorMessage
                }
                
                completion(response)
                
            } catch {
                let response = RSConnectSceneIntentResponse(code: .failure, userActivity: nil)
                response.errorMessage = "I couldn't control that scene. \(error.localizedDescription)"
                completion(response)
            }
        }
    }
    
    func resolveSceneName(for intent: RSConnectSceneIntent, with completion: @escaping (INStringResolutionResult) -> Void) {
        
        guard let sceneName = intent.sceneName, !sceneName.isEmpty else {
            completion(INStringResolutionResult.needsValue())
            return
        }
        
        Task {
            let scenes = await RSConnectService.shared.searchScenes(name: sceneName)
            
            if scenes.isEmpty {
                completion(INStringResolutionResult.unsupported(forReason: .empty))
            } else if scenes.count == 1 {
                completion(INStringResolutionResult.success(with: scenes[0].name))
            } else {
                let suggestions = scenes.prefix(5).map { $0.name }
                completion(INStringResolutionResult.disambiguation(with: Array(suggestions)))
            }
        }
    }
}

// MARK: - Home Mode Intent Handler

@available(iOS 12.0, *)
class HomeModeIntentHandler: NSObject, RSConnectHomeModeIntentHandling {
    
    func handle(intent: RSConnectHomeModeIntent, completion: @escaping (RSConnectHomeModeIntentResponse) -> Void) {
        
        Task {
            do {
                let result = await RSConnectService.shared.setHomeMode(intent.homeMode.identifier)
                
                let response: RSConnectHomeModeIntentResponse
                
                if result.success {
                    response = RSConnectHomeModeIntentResponse(code: .success, userActivity: nil)
                    response.resultMessage = result.message
                    response.homeMode = intent.homeMode.description
                } else {
                    response = RSConnectHomeModeIntentResponse(code: .failure, userActivity: nil)
                    response.errorMessage = result.errorMessage
                }
                
                completion(response)
                
            } catch {
                let response = RSConnectHomeModeIntentResponse(code: .failure, userActivity: nil)
                response.errorMessage = "I couldn't change the home mode. \(error.localizedDescription)"
                completion(response)
            }
        }
    }
}

// MARK: - Quick Action Intent Handler

@available(iOS 12.0, *)
class QuickActionIntentHandler: NSObject, RSConnectQuickActionIntentHandling {
    
    func handle(intent: RSConnectQuickActionIntent, completion: @escaping (RSConnectQuickActionIntentResponse) -> Void) {
        
        let actionName = intent.actionName ?? intent.actionType.description
        
        Task {
            do {
                let result = await RSConnectService.shared.executeQuickAction(
                    name: actionName,
                    type: intent.actionType
                )
                
                let response: RSConnectQuickActionIntentResponse
                
                if result.success {
                    response = RSConnectQuickActionIntentResponse(code: .success, userActivity: nil)
                    response.resultMessage = result.message
                    response.actionName = actionName
                } else {
                    response = RSConnectQuickActionIntentResponse(code: .failure, userActivity: nil)
                    response.errorMessage = result.errorMessage
                }
                
                completion(response)
                
            } catch {
                let response = RSConnectQuickActionIntentResponse(code: .failure, userActivity: nil)
                response.errorMessage = "I couldn't execute that quick action. \(error.localizedDescription)"
                completion(response)
            }
        }
    }
}

// MARK: - Status Query Intent Handler

@available(iOS 12.0, *)
class StatusQueryIntentHandler: NSObject, RSConnectStatusIntentHandling {
    
    func handle(intent: RSConnectStatusIntent, completion: @escaping (RSConnectStatusIntentResponse) -> Void) {
        
        Task {
            do {
                let result = await RSConnectService.shared.getStatus(type: intent.queryType)
                
                let response: RSConnectStatusIntentResponse
                
                if result.success {
                    response = RSConnectStatusIntentResponse(code: .success, userActivity: nil)
                    response.statusMessage = result.message
                    response.queryType = intent.queryType.description
                } else {
                    response = RSConnectStatusIntentResponse(code: .failure, userActivity: nil)
                    response.errorMessage = result.errorMessage
                }
                
                completion(response)
                
            } catch {
                let response = RSConnectStatusIntentResponse(code: .failure, userActivity: nil)
                response.errorMessage = "I couldn't get the status. \(error.localizedDescription)"
                completion(response)
            }
        }
    }
}

// MARK: - Emergency Intent Handler

@available(iOS 12.0, *)
class EmergencyIntentHandler: NSObject, RSConnectEmergencyIntentHandling {
    
    func handle(intent: RSConnectEmergencyIntent, completion: @escaping (RSConnectEmergencyIntentResponse) -> Void) {
        
        // Emergency actions always require explicit confirmation for safety
        let requiresConfirmation = intent.requiresConfirmation?.boolValue ?? true
        
        if requiresConfirmation {
            let response = RSConnectEmergencyIntentResponse(code: .continueInApp, userActivity: nil)
            response.confirmationMessage = "Emergency actions require confirmation. Please open the RS Connect app to confirm \(intent.emergencyType.description.lowercased())."
            completion(response)
            return
        }
        
        Task {
            do {
                let result = await RSConnectService.shared.executeEmergency(type: intent.emergencyType.identifier)
                
                let response: RSConnectEmergencyIntentResponse
                
                if result.success {
                    response = RSConnectEmergencyIntentResponse(code: .success, userActivity: nil)
                    response.resultMessage = result.message
                    response.emergencyType = intent.emergencyType.description
                } else {
                    response = RSConnectEmergencyIntentResponse(code: .failure, userActivity: nil)
                    response.errorMessage = result.errorMessage
                }
                
                completion(response)
                
            } catch {
                let response = RSConnectEmergencyIntentResponse(code: .failure, userActivity: nil)
                response.errorMessage = "I couldn't execute the emergency action. Please call emergency services directly if needed."
                completion(response)
            }
        }
    }
}

// MARK: - Intent Response Extensions

@available(iOS 12.0, *)
extension RSConnectDeviceControlIntentResponse {
    @NSManaged public var resultMessage: String?
    @NSManaged public var errorMessage: String?
    @NSManaged public var devicesControlled: NSNumber?
}

@available(iOS 12.0, *)
extension RSConnectSceneIntentResponse {
    @NSManaged public var resultMessage: String?
    @NSManaged public var errorMessage: String?
    @NSManaged public var sceneName: String?
}

@available(iOS 12.0, *)
extension RSConnectHomeModeIntentResponse {
    @NSManaged public var resultMessage: String?
    @NSManaged public var errorMessage: String?
    @NSManaged public var homeMode: String?
}

@available(iOS 12.0, *)
extension RSConnectQuickActionIntentResponse {
    @NSManaged public var resultMessage: String?
    @NSManaged public var errorMessage: String?
    @NSManaged public var actionName: String?
}

@available(iOS 12.0, *)
extension RSConnectStatusIntentResponse {
    @NSManaged public var statusMessage: String?
    @NSManaged public var errorMessage: String?
    @NSManaged public var queryType: String?
}

@available(iOS 12.0, *)
extension RSConnectEmergencyIntentResponse {
    @NSManaged public var resultMessage: String?
    @NSManaged public var errorMessage: String?
    @NSManaged public var confirmationMessage: String?
    @NSManaged public var emergencyType: String?
}

// MARK: - Resolution Result Types

@available(iOS 12.0, *)
class RSConnectDeviceActionResolutionResult: INEnumResolutionResult {
    
    static func success(with resolvedValue: RSConnectDeviceAction) -> Self {
        return self.init()
    }
    
    static func disambiguation(with valuesToDisambiguate: [RSConnectDeviceAction]) -> Self {
        return self.init()
    }
    
    static func confirmationRequired(with valueToConfirm: RSConnectDeviceAction) -> Self {
        return self.init()
    }
}

// MARK: - Response Codes

@available(iOS 12.0, *)
enum RSConnectDeviceControlIntentResponseCode: Int {
    case unspecified = 0
    case ready = 1
    case continueInApp = 2
    case inProgress = 3
    case success = 4
    case failure = 5
    case failureRequiringAppLaunch = 6
}

@available(iOS 12.0, *)
enum RSConnectSceneIntentResponseCode: Int {
    case unspecified = 0
    case ready = 1
    case continueInApp = 2
    case inProgress = 3
    case success = 4
    case failure = 5
}

@available(iOS 12.0, *)
enum RSConnectHomeModeIntentResponseCode: Int {
    case unspecified = 0
    case ready = 1
    case continueInApp = 2
    case inProgress = 3
    case success = 4
    case failure = 5
}

@available(iOS 12.0, *)
enum RSConnectQuickActionIntentResponseCode: Int {
    case unspecified = 0
    case ready = 1
    case continueInApp = 2
    case inProgress = 3
    case success = 4
    case failure = 5
}

@available(iOS 12.0, *)
enum RSConnectStatusIntentResponseCode: Int {
    case unspecified = 0
    case ready = 1
    case continueInApp = 2
    case inProgress = 3
    case success = 4
    case failure = 5
}

@available(iOS 12.0, *)
enum RSConnectEmergencyIntentResponseCode: Int {
    case unspecified = 0
    case ready = 1
    case continueInApp = 2
    case inProgress = 3
    case success = 4
    case failure = 5
}