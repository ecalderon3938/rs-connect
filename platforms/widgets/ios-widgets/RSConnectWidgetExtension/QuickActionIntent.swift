import Foundation
import Intents

/**
 * Quick Action Intent for iOS Widgets
 * Handles widget button taps for immediate smart home actions
 */

@available(iOS 14.0, *)
class QuickActionIntent: NSObject, INIntent {
    
    @NSManaged public var actionId: String?
    @NSManaged public var actionName: String?
    @NSManaged public var requiresConfirmation: NSNumber?
    
    convenience init(actionId: String, actionName: String? = nil, requiresConfirmation: Bool = false) {
        self.init()
        self.actionId = actionId
        self.actionName = actionName
        self.requiresConfirmation = NSNumber(value: requiresConfirmation)
    }
}

@available(iOS 14.0, *)
class QuickActionIntentHandler: NSObject, QuickActionIntentHandling {
    
    func handle(intent: QuickActionIntent, completion: @escaping (QuickActionIntentResponse) -> Void) {
        
        guard let actionId = intent.actionId, !actionId.isEmpty else {
            let response = QuickActionIntentResponse(code: .failure, userActivity: nil)
            response.errorMessage = "Invalid action ID"
            completion(response)
            return
        }
        
        // Execute quick action through RS Connect service
        Task {
            do {
                let result = await RSConnectWidgetService.shared.executeQuickAction(
                    actionId: actionId,
                    actionName: intent.actionName
                )
                
                let response: QuickActionIntentResponse
                
                if result.success {
                    response = QuickActionIntentResponse(code: .success, userActivity: nil)
                    response.resultMessage = result.message
                    response.actionName = intent.actionName ?? actionId
                    
                    // Request widget timeline refresh
                    await refreshWidgets()
                } else {
                    response = QuickActionIntentResponse(code: .failure, userActivity: nil)
                    response.errorMessage = result.errorMessage ?? "Action failed"
                }
                
                completion(response)
                
            } catch {
                let response = QuickActionIntentResponse(code: .failure, userActivity: nil)
                response.errorMessage = "Failed to execute action: \(error.localizedDescription)"
                completion(response)
            }
        }
    }
    
    func resolveActionId(for intent: QuickActionIntent, with completion: @escaping (INStringResolutionResult) -> Void) {
        if let actionId = intent.actionId, !actionId.isEmpty {
            completion(INStringResolutionResult.success(with: actionId))
        } else {
            completion(INStringResolutionResult.needsValue())
        }
    }
    
    func resolveActionName(for intent: QuickActionIntent, with completion: @escaping (INStringResolutionResult) -> Void) {
        if let actionName = intent.actionName, !actionName.isEmpty {
            completion(INStringResolutionResult.success(with: actionName))
        } else {
            completion(INStringResolutionResult.notRequired())
        }
    }
    
    private func refreshWidgets() async {
        WidgetCenter.shared.reloadAllTimelines()
    }
}

// MARK: - Intent Response

@available(iOS 14.0, *)
class QuickActionIntentResponse: INIntentResponse {
    
    @NSManaged public var resultMessage: String?
    @NSManaged public var errorMessage: String?
    @NSManaged public var actionName: String?
    
    override init(code: Code, userActivity: NSUserActivity?) {
        super.init(code: code, userActivity: userActivity)
    }
    
    convenience init(code: QuickActionIntentResponseCode, userActivity: NSUserActivity?) {
        self.init(code: Code(rawValue: code.rawValue) ?? .unspecified, userActivity: userActivity)
    }
}

@available(iOS 14.0, *)
enum QuickActionIntentResponseCode: Int {
    case unspecified = 0
    case ready = 1
    case continueInApp = 2
    case inProgress = 3
    case success = 4
    case failure = 5
    case failureRequiringAppLaunch = 6
}

// MARK: - Widget Service

@available(iOS 14.0, *)
class RSConnectWidgetService {
    
    static let shared = RSConnectWidgetService()
    
    private let baseURL: URL
    private let session: URLSession
    private var authToken: String?
    
    private init() {
        self.baseURL = URL(string: ProcessInfo.processInfo.environment["RSCONNECT_API_URL"] ?? "https://api.rsconnect.com")!
        
        let config = URLSessionConfiguration.default
        config.timeoutIntervalForRequest = 15
        config.timeoutIntervalForResource = 30
        self.session = URLSession(configuration: config)
        
        loadAuthToken()
    }
    
    private func loadAuthToken() {
        // Load from shared app group container
        if let sharedDefaults = UserDefaults(suiteName: "group.com.rsconnect.widgets"),
           let token = sharedDefaults.string(forKey: "RSConnectAuthToken") {
            self.authToken = token
        }
    }
    
    func setAuthToken(_ token: String) {
        self.authToken = token
        
        // Save to shared app group container
        if let sharedDefaults = UserDefaults(suiteName: "group.com.rsconnect.widgets") {
            sharedDefaults.set(token, forKey: "RSConnectAuthToken")
        }
    }
    
    // MARK: - Data Fetching
    
    func fetchWidgetData(
        widgetType: RSConnectWidgetType = .dashboard,
        selectedRooms: [String] = [],
        selectedActions: [String] = []
    ) async throws -> WidgetData {
        
        guard let authToken = authToken else {
            throw WidgetError.notAuthenticated
        }
        
        var components = URLComponents(url: baseURL.appendingPathComponent("/widgets/data"), resolvingAgainstBaseURL: false)!
        components.queryItems = [
            URLQueryItem(name: "type", value: widgetType.rawValue),
            URLQueryItem(name: "rooms", value: selectedRooms.joined(separator: ",")),
            URLQueryItem(name: "actions", value: selectedActions.joined(separator: ","))
        ]
        
        var request = URLRequest(url: components.url!)
        request.setValue("Bearer \(authToken)", forHTTPHeaderField: "Authorization")
        request.setValue("RSConnect-Widget/1.0", forHTTPHeaderField: "User-Agent")
        
        let (data, response) = try await session.data(for: request)
        
        guard let httpResponse = response as? HTTPURLResponse,
              200..<300 contains httpResponse.statusCode else {
            throw WidgetError.networkError
        }
        
        let decoder = JSONDecoder()
        decoder.dateDecodingStrategy = .iso8601
        
        return try decoder.decode(WidgetData.self, from: data)
    }
    
    func fetchLockScreenData() async throws -> WidgetData {
        guard let authToken = authToken else {
            throw WidgetError.notAuthenticated
        }
        
        let url = baseURL.appendingPathComponent("/widgets/lock-screen")
        var request = URLRequest(url: url)
        request.setValue("Bearer \(authToken)", forHTTPHeaderField: "Authorization")
        request.setValue("RSConnect-Widget/1.0", forHTTPHeaderField: "User-Agent")
        
        let (data, response) = try await session.data(for: request)
        
        guard let httpResponse = response as? HTTPURLResponse,
              200..<300 contains httpResponse.statusCode else {
            throw WidgetError.networkError
        }
        
        let decoder = JSONDecoder()
        decoder.dateDecodingStrategy = .iso8601
        
        return try decoder.decode(WidgetData.self, from: data)
    }
    
    // MARK: - Action Execution
    
    func executeQuickAction(actionId: String, actionName: String?) async -> ActionResult {
        
        guard let authToken = authToken else {
            return ActionResult(success: false, errorMessage: "Not authenticated. Please open the RS Connect app.")
        }
        
        do {
            let url = baseURL.appendingPathComponent("/widgets/actions/\(actionId)/execute")
            var request = URLRequest(url: url)
            request.httpMethod = "POST"
            request.setValue("Bearer \(authToken)", forHTTPHeaderField: "Authorization")
            request.setValue("application/json", forHTTPHeaderField: "Content-Type")
            request.setValue("RSConnect-Widget/1.0", forHTTPHeaderField: "User-Agent")
            
            let requestBody = [
                "actionId": actionId,
                "actionName": actionName ?? "",
                "source": "widget"
            ]
            request.httpBody = try JSONSerialization.data(withJSONObject: requestBody)
            
            let (data, response) = try await session.data(for: request)
            
            guard let httpResponse = response as? HTTPURLResponse else {
                return ActionResult(success: false, errorMessage: "Invalid response")
            }
            
            if 200..<300 contains httpResponse.statusCode {
                let result = try JSONSerialization.jsonObject(with: data) as? [String: Any]
                let message = result?["message"] as? String ?? "Action completed"
                return ActionResult(success: true, message: message)
            } else {
                let error = try? JSONSerialization.jsonObject(with: data) as? [String: Any]
                let errorMessage = error?["error"] as? String ?? "Action failed"
                return ActionResult(success: false, errorMessage: errorMessage)
            }
            
        } catch {
            return ActionResult(success: false, errorMessage: "Network error: \(error.localizedDescription)")
        }
    }
}

// MARK: - Data Models

enum RSConnectWidgetType: String, CaseIterable {
    case dashboard = "dashboard"
    case quickActions = "quick_actions"
    case rooms = "rooms"
    case status = "status"
}

struct WidgetData: Codable {
    let homeStatus: HomeStatus
    let quickActions: [QuickAction]
    let rooms: [Room]
    let lastUpdated: Date
}

extension HomeStatus: Codable {
    enum CodingKeys: String, CodingKey {
        case mode, onlineDevices, totalDevices, temperature, securityArmed, hasAlerts
    }
    
    init(from decoder: Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        mode = try container.decode(String.self, forKey: .mode)
        onlineDevices = try container.decode(Int.self, forKey: .onlineDevices)
        totalDevices = try container.decode(Int.self, forKey: .totalDevices)
        temperature = try container.decode(Int.self, forKey: .temperature)
        securityArmed = try container.decode(Bool.self, forKey: .securityArmed)
        hasAlerts = try container.decode(Bool.self, forKey: .hasAlerts)
    }
    
    func encode(to encoder: Encoder) throws {
        var container = encoder.container(keyedBy: CodingKeys.self)
        try container.encode(mode, forKey: .mode)
        try container.encode(onlineDevices, forKey: .onlineDevices)
        try container.encode(totalDevices, forKey: .totalDevices)
        try container.encode(temperature, forKey: .temperature)
        try container.encode(securityArmed, forKey: .securityArmed)
        try container.encode(hasAlerts, forKey: .hasAlerts)
    }
}

extension QuickAction: Codable {
    enum CodingKeys: String, CodingKey {
        case id, name, iconName, color, isEnabled
    }
    
    init(from decoder: Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        id = try container.decode(String.self, forKey: .id)
        name = try container.decode(String.self, forKey: .name)
        iconName = try container.decode(String.self, forKey: .iconName)
        
        // Decode color from string
        let colorString = try container.decode(String.self, forKey: .color)
        color = Color.fromString(colorString)
        
        isEnabled = try container.decode(Bool.self, forKey: .isEnabled)
    }
    
    func encode(to encoder: Encoder) throws {
        var container = encoder.container(keyedBy: CodingKeys.self)
        try container.encode(id, forKey: .id)
        try container.encode(name, forKey: .name)
        try container.encode(iconName, forKey: .iconName)
        try container.encode(color.toString(), forKey: .color)
        try container.encode(isEnabled, forKey: .isEnabled)
    }
}

extension Room: Codable {
    enum CodingKeys: String, CodingKey {
        case id, name, iconName, onlineDevices, totalDevices
    }
}

extension Color {
    func toString() -> String {
        switch self {
        case .yellow: return "yellow"
        case .red: return "red"
        case .green: return "green"
        case .blue: return "blue"
        case .purple: return "purple"
        case .orange: return "orange"
        case .gray: return "gray"
        default: return "blue"
        }
    }
    
    static func fromString(_ string: String) -> Color {
        switch string.lowercased() {
        case "yellow": return .yellow
        case "red": return .red
        case "green": return .green
        case "blue": return .blue
        case "purple": return .purple
        case "orange": return .orange
        case "gray": return .gray
        default: return .blue
        }
    }
}

struct ActionResult {
    let success: Bool
    let message: String?
    let errorMessage: String?
    
    init(success: Bool, message: String? = nil, errorMessage: String? = nil) {
        self.success = success
        self.message = message
        self.errorMessage = errorMessage
    }
}

enum WidgetError: LocalizedError {
    case notAuthenticated
    case networkError
    case invalidData
    
    var errorDescription: String? {
        switch self {
        case .notAuthenticated:
            return "Please open the RS Connect app to sign in"
        case .networkError:
            return "Unable to connect to RS Connect"
        case .invalidData:
            return "Invalid data received"
        }
    }
}

// MARK: - Intent Protocol

@available(iOS 14.0, *)
protocol QuickActionIntentHandling {
    func handle(intent: QuickActionIntent, completion: @escaping (QuickActionIntentResponse) -> Void)
    func resolveActionId(for intent: QuickActionIntent, with completion: @escaping (INStringResolutionResult) -> Void)
    func resolveActionName(for intent: QuickActionIntent, with completion: @escaping (INStringResolutionResult) -> Void)
}