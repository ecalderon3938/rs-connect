import Foundation
import Intents

/**
 * RS Connect Service for Siri Shortcuts
 * Handles communication with RS Connect backend for voice commands
 */

@available(iOS 12.0, *)
class RSConnectService {
    
    static let shared = RSConnectService()
    
    private let baseURL: URL
    private let session: URLSession
    private var authToken: String?
    
    private init() {
        self.baseURL = URL(string: ProcessInfo.processInfo.environment["RSCONNECT_API_URL"] ?? "https://api.rsconnect.com")!
        
        let config = URLSessionConfiguration.default
        config.timeoutIntervalForRequest = 30
        config.timeoutIntervalForResource = 60
        self.session = URLSession(configuration: config)
        
        loadAuthToken()
    }
    
    // MARK: - Authentication
    
    private func loadAuthToken() {
        // Load from keychain or user defaults
        if let token = UserDefaults.standard.string(forKey: "RSConnectSiriToken") {
            self.authToken = token
        }
    }
    
    func setAuthToken(_ token: String) {
        self.authToken = token
        UserDefaults.standard.set(token, forKey: "RSConnectSiriToken")
    }
    
    // MARK: - Device Control
    
    func controlDevice(
        deviceName: String,
        roomName: String?,
        action: String,
        brightness: Int? = nil,
        color: RSConnectColor? = nil
    ) async -> ServiceResult {
        
        guard let authToken = authToken else {
            return ServiceResult(success: false, errorMessage: "Please link your RS Connect account in the main app first.")
        }
        
        var parameters: [String: Any] = [
            "deviceName": deviceName,
            "action": action
        ]
        
        if let roomName = roomName {
            parameters["roomName"] = roomName
        }
        
        if let brightness = brightness {
            parameters["brightness"] = brightness
        }
        
        if let color = color {
            parameters["color"] = [
                "red": color.red.doubleValue,
                "green": color.green.doubleValue,
                "blue": color.blue.doubleValue
            ]
        }
        
        do {
            let response = try await makeRequest(
                endpoint: "/siri/device/control",
                method: "POST",
                parameters: parameters
            )
            
            let message = response["message"] as? String ?? "Device controlled successfully"
            let devicesControlled = response["devicesControlled"] as? Int ?? 1
            
            return ServiceResult(
                success: true,
                message: message,
                devicesControlled: devicesControlled
            )
            
        } catch {
            return ServiceResult(
                success: false,
                errorMessage: "I couldn't control that device. \(error.localizedDescription)"
            )
        }
    }
    
    func searchDevices(name: String, room: String?) async -> [DeviceSearchResult] {
        guard let authToken = authToken else { return [] }
        
        var parameters: [String: Any] = ["name": name]
        if let room = room {
            parameters["room"] = room
        }
        
        do {
            let response = try await makeRequest(
                endpoint: "/siri/device/search",
                method: "GET",
                parameters: parameters
            )
            
            guard let devicesArray = response["devices"] as? [[String: Any]] else {
                return []
            }
            
            return devicesArray.compactMap { deviceDict in
                guard let id = deviceDict["id"] as? String,
                      let name = deviceDict["name"] as? String else {
                    return nil
                }
                
                return DeviceSearchResult(
                    id: id,
                    name: name,
                    roomName: deviceDict["roomName"] as? String
                )
            }
            
        } catch {
            print("Device search error: \(error)")
            return []
        }
    }
    
    // MARK: - Scene Control
    
    func controlScene(sceneName: String, action: String) async -> ServiceResult {
        guard let authToken = authToken else {
            return ServiceResult(success: false, errorMessage: "Please link your RS Connect account in the main app first.")
        }
        
        let parameters: [String: Any] = [
            "sceneName": sceneName,
            "action": action
        ]
        
        do {
            let response = try await makeRequest(
                endpoint: "/siri/scene/control",
                method: "POST",
                parameters: parameters
            )
            
            let message = response["message"] as? String ?? "Scene \(action)d successfully"
            
            return ServiceResult(success: true, message: message)
            
        } catch {
            return ServiceResult(
                success: false,
                errorMessage: "I couldn't \(action) that scene. \(error.localizedDescription)"
            )
        }
    }
    
    func searchScenes(name: String) async -> [SceneSearchResult] {
        guard let authToken = authToken else { return [] }
        
        let parameters: [String: Any] = ["name": name]
        
        do {
            let response = try await makeRequest(
                endpoint: "/siri/scene/search",
                method: "GET",
                parameters: parameters
            )
            
            guard let scenesArray = response["scenes"] as? [[String: Any]] else {
                return []
            }
            
            return scenesArray.compactMap { sceneDict in
                guard let id = sceneDict["id"] as? String,
                      let name = sceneDict["name"] as? String else {
                    return nil
                }
                
                return SceneSearchResult(
                    id: id,
                    name: name,
                    isAvailable: sceneDict["isAvailable"] as? Bool ?? false
                )
            }
            
        } catch {
            print("Scene search error: \(error)")
            return []
        }
    }
    
    // MARK: - Home Mode Control
    
    func setHomeMode(_ mode: String) async -> ServiceResult {
        guard let authToken = authToken else {
            return ServiceResult(success: false, errorMessage: "Please link your RS Connect account in the main app first.")
        }
        
        let parameters: [String: Any] = ["mode": mode]
        
        do {
            let response = try await makeRequest(
                endpoint: "/siri/home/mode",
                method: "POST",
                parameters: parameters
            )
            
            let message = response["message"] as? String ?? "Home mode set to \(mode)"
            
            return ServiceResult(success: true, message: message)
            
        } catch {
            return ServiceResult(
                success: false,
                errorMessage: "I couldn't change the home mode. \(error.localizedDescription)"
            )
        }
    }
    
    // MARK: - Quick Actions
    
    func executeQuickAction(name: String, type: RSConnectQuickActionType) async -> ServiceResult {
        guard let authToken = authToken else {
            return ServiceResult(success: false, errorMessage: "Please link your RS Connect account in the main app first.")
        }
        
        let parameters: [String: Any] = [
            "name": name,
            "type": type.rawValue
        ]
        
        do {
            let response = try await makeRequest(
                endpoint: "/siri/quickaction/execute",
                method: "POST",
                parameters: parameters
            )
            
            let message = response["message"] as? String ?? "\(name) executed successfully"
            
            return ServiceResult(success: true, message: message)
            
        } catch {
            return ServiceResult(
                success: false,
                errorMessage: "I couldn't execute that quick action. \(error.localizedDescription)"
            )
        }
    }
    
    // MARK: - Status Queries
    
    func getStatus(type: RSConnectStatusType) async -> ServiceResult {
        guard let authToken = authToken else {
            return ServiceResult(success: false, errorMessage: "Please link your RS Connect account in the main app first.")
        }
        
        let parameters: [String: Any] = ["type": type.rawValue]
        
        do {
            let response = try await makeRequest(
                endpoint: "/siri/status/query",
                method: "GET",
                parameters: parameters
            )
            
            let message = response["message"] as? String ?? "Status retrieved successfully"
            
            return ServiceResult(success: true, message: message)
            
        } catch {
            return ServiceResult(
                success: false,
                errorMessage: "I couldn't get the status. \(error.localizedDescription)"
            )
        }
    }
    
    // MARK: - Emergency Actions
    
    func executeEmergency(type: String) async -> ServiceResult {
        guard let authToken = authToken else {
            return ServiceResult(success: false, errorMessage: "Please link your RS Connect account in the main app first.")
        }
        
        let parameters: [String: Any] = ["type": type]
        
        do {
            let response = try await makeRequest(
                endpoint: "/siri/emergency/execute",
                method: "POST",
                parameters: parameters
            )
            
            let message = response["message"] as? String ?? "Emergency action executed"
            
            return ServiceResult(success: true, message: message)
            
        } catch {
            return ServiceResult(
                success: false,
                errorMessage: "Emergency action failed. Please call emergency services directly if needed."
            )
        }
    }
    
    // MARK: - Network Helpers
    
    private func makeRequest(
        endpoint: String,
        method: String,
        parameters: [String: Any]
    ) async throws -> [String: Any] {
        
        guard let authToken = authToken else {
            throw ServiceError.unauthorized
        }
        
        let url = baseURL.appendingPathComponent(endpoint)
        var request = URLRequest(url: url)
        request.httpMethod = method
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        request.setValue("Bearer \(authToken)", forHTTPHeaderField: "Authorization")
        request.setValue("SiriShortcuts/1.0", forHTTPHeaderField: "User-Agent")
        
        if method != "GET" && !parameters.isEmpty {
            request.httpBody = try JSONSerialization.data(withJSONObject: parameters)
        } else if method == "GET" && !parameters.isEmpty {
            var components = URLComponents(url: url, resolvingAgainstBaseURL: false)!
            components.queryItems = parameters.map { URLQueryItem(name: $0.key, value: "\($0.value)") }
            request.url = components.url
        }
        
        let (data, response) = try await session.data(for: request)
        
        guard let httpResponse = response as? HTTPURLResponse else {
            throw ServiceError.invalidResponse
        }
        
        guard 200..<300 contains httpResponse.statusCode else {
            if httpResponse.statusCode == 401 {
                throw ServiceError.unauthorized
            } else if httpResponse.statusCode == 404 {
                throw ServiceError.notFound
            } else {
                throw ServiceError.serverError(httpResponse.statusCode)
            }
        }
        
        guard let jsonResponse = try JSONSerialization.jsonObject(with: data) as? [String: Any] else {
            throw ServiceError.invalidResponse
        }
        
        return jsonResponse
    }
}

// MARK: - Data Structures

struct ServiceResult {
    let success: Bool
    let message: String?
    let errorMessage: String?
    let devicesControlled: Int
    
    init(success: Bool, message: String? = nil, errorMessage: String? = nil, devicesControlled: Int = 0) {
        self.success = success
        self.message = message
        self.errorMessage = errorMessage
        self.devicesControlled = devicesControlled
    }
}

struct DeviceSearchResult {
    let id: String
    let name: String
    let roomName: String?
}

struct SceneSearchResult {
    let id: String
    let name: String
    let isAvailable: Bool
}

// MARK: - Error Types

enum ServiceError: LocalizedError {
    case unauthorized
    case notFound
    case invalidResponse
    case serverError(Int)
    
    var errorDescription: String? {
        switch self {
        case .unauthorized:
            return "Authentication failed. Please link your RS Connect account."
        case .notFound:
            return "The requested resource was not found."
        case .invalidResponse:
            return "Invalid response from server."
        case .serverError(let code):
            return "Server error (code \(code)). Please try again."
        }
    }
}

// MARK: - Intent Protocol Stubs

@available(iOS 12.0, *)
protocol RSConnectDeviceControlIntentHandling {
    func handle(intent: RSConnectDeviceControlIntent, completion: @escaping (RSConnectDeviceControlIntentResponse) -> Void)
    func resolveDeviceName(for intent: RSConnectDeviceControlIntent, with completion: @escaping (INStringResolutionResult) -> Void)
    func resolveAction(for intent: RSConnectDeviceControlIntent, with completion: @escaping (RSConnectDeviceActionResolutionResult) -> Void)
}

@available(iOS 12.0, *)
protocol RSConnectSceneIntentHandling {
    func handle(intent: RSConnectSceneIntent, completion: @escaping (RSConnectSceneIntentResponse) -> Void)
    func resolveSceneName(for intent: RSConnectSceneIntent, with completion: @escaping (INStringResolutionResult) -> Void)
}

@available(iOS 12.0, *)
protocol RSConnectHomeModeIntentHandling {
    func handle(intent: RSConnectHomeModeIntent, completion: @escaping (RSConnectHomeModeIntentResponse) -> Void)
}

@available(iOS 12.0, *)
protocol RSConnectQuickActionIntentHandling {
    func handle(intent: RSConnectQuickActionIntent, completion: @escaping (RSConnectQuickActionIntentResponse) -> Void)
}

@available(iOS 12.0, *)
protocol RSConnectStatusIntentHandling {
    func handle(intent: RSConnectStatusIntent, completion: @escaping (RSConnectStatusIntentResponse) -> Void)
}

@available(iOS 12.0, *)
protocol RSConnectEmergencyIntentHandling {
    func handle(intent: RSConnectEmergencyIntent, completion: @escaping (RSConnectEmergencyIntentResponse) -> Void)
}