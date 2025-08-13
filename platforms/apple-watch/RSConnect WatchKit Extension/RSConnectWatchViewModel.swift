import Foundation
import SwiftUI
import WatchKit
import WatchConnectivity
import Combine
import AVFoundation

@MainActor
class RSConnectWatchViewModel: NSObject, ObservableObject {
    // MARK: - Published Properties
    @Published var isConnected = false
    @Published var devices: [WatchDevice] = []
    @Published var rooms: [WatchRoom] = []
    @Published var scenes: [WatchScene] = []
    @Published var quickActions: [QuickAction] = []
    @Published var availableQuickActions: [QuickAction] = []
    
    @Published var executingActions: Set<String> = []
    @Published var executingDevices: Set<String> = []
    @Published var executingScenes: Set<String> = []
    
    @Published var showConnectionError = false
    @Published var connectionErrorMessage = ""
    
    @Published var homeStatus: HomeStatus = .home
    @Published var onlineDeviceCount = 0
    @Published var totalDeviceCount = 0
    
    @Published var settings = WatchSettings()
    
    // MARK: - Private Properties
    private var session: WCSession?
    private var cancellables = Set<AnyCancellable>()
    private let hapticEngine = WKHapticType.start
    private var speechSynthesizer = AVSpeechSynthesizer()
    private var lastDataRefresh = Date()
    private let refreshInterval: TimeInterval = 30
    
    // MARK: - Initialization
    override init() {
        super.init()
        setupWatchConnectivity()
        loadSettings()
        loadQuickActions()
        startPeriodicRefresh()
    }
    
    // MARK: - Watch Connectivity
    private func setupWatchConnectivity() {
        if WCSession.isSupported() {
            session = WCSession.default
            session?.delegate = self
            session?.activate()
        }
    }
    
    func startSession() {
        guard let session = session else { return }
        
        if session.activationState == .activated {
            requestInitialData()
        }
    }
    
    private func requestInitialData() {
        sendMessage(type: .requestData, data: nil)
        requestQuickActions()
    }
    
    private func sendMessage(type: MessageType, data: [String: Any]?) {
        guard let session = session,
              session.isReachable else {
            showConnectionError(message: "iPhone app is not reachable")
            return
        }
        
        var message: [String: Any] = ["type": type.rawValue]
        if let data = data {
            message["data"] = data
        }
        
        session.sendMessage(message, replyHandler: nil) { [weak self] error in
            DispatchQueue.main.async {
                self?.showConnectionError(message: error.localizedDescription)
            }
        }
    }
    
    private func showConnectionError(message: String) {
        connectionErrorMessage = message
        showConnectionError = true
        isConnected = false
    }
    
    func retryConnection() {
        showConnectionError = false
        startSession()
    }
    
    func reconnect() {
        session?.activate()
        startSession()
    }
    
    // MARK: - Data Refresh
    private func startPeriodicRefresh() {
        Timer.publish(every: refreshInterval, on: .main, in: .common)
            .autoconnect()
            .sink { [weak self] _ in
                self?.refreshDataIfNeeded()
            }
            .store(in: &cancellables)
    }
    
    private func refreshDataIfNeeded() {
        guard settings.autoRefresh,
              Date().timeIntervalSince(lastDataRefresh) > refreshInterval else {
            return
        }
        
        refreshData()
    }
    
    func refreshData() {
        requestInitialData()
        lastDataRefresh = Date()
    }
    
    // MARK: - Device Actions
    func toggleDevice(_ device: WatchDevice) {
        guard device.isOnline else { return }
        
        executingDevices.insert(device.id)
        provideFeedback(.click)
        
        let action = device.isOn ? "turnOff" : "turnOn"
        let data = [
            "deviceId": device.id,
            "action": action
        ]
        
        sendMessage(type: .deviceCommand, data: data)
        
        // Remove from executing set after timeout
        DispatchQueue.main.asyncAfter(deadline: .now() + 3) { [weak self] in
            self?.executingDevices.remove(device.id)
        }
    }
    
    // MARK: - Scene Actions
    func activateScene(_ scene: WatchScene) {
        guard scene.isEnabled else { return }
        
        executingScenes.insert(scene.id)
        provideFeedback(.success)
        
        let data = ["sceneId": scene.id]
        sendMessage(type: .activateScene, data: data)
        
        // Remove from executing set after timeout
        DispatchQueue.main.asyncAfter(deadline: .now() + 5) { [weak self] in
            self?.executingScenes.remove(scene.id)
        }
    }
    
    // MARK: - Quick Actions
    func executeQuickAction(_ action: QuickAction) {
        guard action.isEnabled else { return }
        
        executingActions.insert(action.id)
        provideFeedback(action.feedbackType)
        
        let data = [
            "actionId": action.id,
            "actionType": action.type.rawValue,
            "parameters": action.parameters
        ] as [String: Any]
        
        sendMessage(type: .quickAction, data: data)
        
        // Remove from executing set after timeout
        DispatchQueue.main.asyncAfter(deadline: .now() + 3) { [weak self] in
            self?.executingActions.remove(action.id)
        }
    }
    
    private func requestQuickActions() {
        sendMessage(type: .requestQuickActions, data: nil)
    }
    
    private func loadQuickActions() {
        // Load default quick actions
        quickActions = [
            QuickAction(
                id: "all_lights_on",
                name: "All Lights On",
                iconName: "lightbulb.fill",
                color: .yellow,
                type: .sceneActivation,
                parameters: ["scene": "all_lights_on"]
            ),
            QuickAction(
                id: "all_lights_off",
                name: "All Lights Off",
                iconName: "lightbulb.slash",
                color: .gray,
                type: .sceneActivation,
                parameters: ["scene": "all_lights_off"]
            ),
            QuickAction(
                id: "lock_doors",
                name: "Lock Doors",
                iconName: "lock.fill",
                color: .red,
                type: .multiDeviceCommand,
                parameters: ["deviceType": "lock", "action": "lock"]
            ),
            QuickAction(
                id: "goodnight",
                name: "Good Night",
                iconName: "moon.fill",
                color: .purple,
                type: .sceneActivation,
                parameters: ["scene": "goodnight"]
            )
        ]
    }
    
    func toggleQuickAction(_ action: QuickAction) {
        if quickActions.contains(where: { $0.id == action.id }) {
            quickActions.removeAll { $0.id == action.id }
        } else {
            quickActions.append(action)
        }
        
        saveQuickActions()
    }
    
    private func saveQuickActions() {
        let actionIds = quickActions.map { $0.id }
        UserDefaults.standard.set(actionIds, forKey: "selectedQuickActions")
    }
    
    // MARK: - Voice Control
    func startVoiceControl() {
        provideFeedback(.directionUp)
        
        // Request speech recognition
        sendMessage(type: .startVoiceControl, data: nil)
    }
    
    private func speakResponse(_ text: String) {
        guard settings.soundEffects else { return }
        
        let utterance = AVSpeechUtterance(string: text)
        utterance.rate = 0.5
        utterance.pitchMultiplier = 1.0
        utterance.volume = 0.8
        
        speechSynthesizer.speak(utterance)
    }
    
    // MARK: - Haptic Feedback
    private func provideFeedback(_ type: WKHapticType) {
        guard settings.hapticFeedback else { return }
        
        WKInterfaceDevice.current().play(type)
    }
    
    private func provideFeedback(_ feedbackType: QuickActionFeedbackType) {
        switch feedbackType {
        case .light:
            provideFeedback(.click)
        case .medium:
            provideFeedback(.start)
        case .heavy:
            provideFeedback(.stop)
        case .success:
            provideFeedback(.success)
        case .error:
            provideFeedback(.failure)
        }
    }
    
    // MARK: - Settings
    private func loadSettings() {
        let defaults = UserDefaults.standard
        settings.hapticFeedback = defaults.bool(forKey: "hapticFeedback")
        settings.soundEffects = defaults.bool(forKey: "soundEffects")
        settings.autoRefresh = defaults.bool(forKey: "autoRefresh")
        
        // Set defaults if first launch
        if !defaults.bool(forKey: "hasLaunchedBefore") {
            settings.hapticFeedback = true
            settings.soundEffects = true
            settings.autoRefresh = true
            defaults.set(true, forKey: "hasLaunchedBefore")
        }
    }
    
    private func saveSettings() {
        let defaults = UserDefaults.standard
        defaults.set(settings.hapticFeedback, forKey: "hapticFeedback")
        defaults.set(settings.soundEffects, forKey: "soundEffects")
        defaults.set(settings.autoRefresh, forKey: "autoRefresh")
    }
    
    // MARK: - Feedback
    func openFeedback() {
        sendMessage(type: .openFeedback, data: nil)
    }
}

// MARK: - WCSessionDelegate
extension RSConnectWatchViewModel: WCSessionDelegate {
    func session(_ session: WCSession, activationDidCompleteWith activationState: WCSessionActivationState, error: Error?) {
        DispatchQueue.main.async { [weak self] in
            if let error = error {
                self?.showConnectionError(message: "Failed to activate: \(error.localizedDescription)")
            } else {
                switch activationState {
                case .activated:
                    self?.isConnected = true
                    self?.requestInitialData()
                case .inactive:
                    self?.isConnected = false
                case .notActivated:
                    self?.isConnected = false
                @unknown default:
                    self?.isConnected = false
                }
            }
        }
    }
    
    func session(_ session: WCSession, didReceiveMessage message: [String : Any]) {
        DispatchQueue.main.async { [weak self] in
            self?.handleMessage(message)
        }
    }
    
    func session(_ session: WCSession, didReceiveMessage message: [String : Any], replyHandler: @escaping ([String : Any]) -> Void) {
        DispatchQueue.main.async { [weak self] in
            self?.handleMessage(message)
            replyHandler(["status": "received"])
        }
    }
    
    private func handleMessage(_ message: [String: Any]) {
        guard let typeString = message["type"] as? String,
              let messageType = MessageType(rawValue: typeString) else {
            return
        }
        
        switch messageType {
        case .dataUpdate:
            handleDataUpdate(message["data"] as? [String: Any])
        case .deviceStatusUpdate:
            handleDeviceStatusUpdate(message["data"] as? [String: Any])
        case .sceneStatusUpdate:
            handleSceneStatusUpdate(message["data"] as? [String: Any])
        case .quickActionsUpdate:
            handleQuickActionsUpdate(message["data"] as? [String: Any])
        case .voiceResponse:
            handleVoiceResponse(message["data"] as? [String: Any])
        case .error:
            handleError(message["data"] as? [String: Any])
        default:
            break
        }
    }
    
    private func handleDataUpdate(_ data: [String: Any]?) {
        guard let data = data else { return }
        
        // Update devices
        if let devicesData = data["devices"] as? [[String: Any]] {
            devices = devicesData.compactMap { WatchDevice(from: $0) }
            updateDeviceCounters()
        }
        
        // Update rooms
        if let roomsData = data["rooms"] as? [[String: Any]] {
            rooms = roomsData.compactMap { WatchRoom(from: $0) }
        }
        
        // Update scenes
        if let scenesData = data["scenes"] as? [[String: Any]] {
            scenes = scenesData.compactMap { WatchScene(from: $0) }
        }
        
        // Update home status
        if let statusString = data["homeStatus"] as? String {
            homeStatus = HomeStatus(rawValue: statusString) ?? .home
        }
        
        isConnected = true
    }
    
    private func handleDeviceStatusUpdate(_ data: [String: Any]?) {
        guard let data = data,
              let deviceId = data["deviceId"] as? String,
              let deviceIndex = devices.firstIndex(where: { $0.id == deviceId }) else {
            return
        }
        
        devices[deviceIndex].updateFromData(data)
        updateDeviceCounters()
        
        // Remove from executing set
        executingDevices.remove(deviceId)
    }
    
    private func handleSceneStatusUpdate(_ data: [String: Any]?) {
        guard let data = data,
              let sceneId = data["sceneId"] as? String,
              let sceneIndex = scenes.firstIndex(where: { $0.id == sceneId }) else {
            return
        }
        
        scenes[sceneIndex].updateFromData(data)
        
        // Remove from executing set
        executingScenes.remove(sceneId)
        
        // Provide success feedback
        provideFeedback(.success)
        speakResponse("Scene activated")
    }
    
    private func handleQuickActionsUpdate(_ data: [String: Any]?) {
        guard let data = data,
              let actionsData = data["actions"] as? [[String: Any]] else {
            return
        }
        
        availableQuickActions = actionsData.compactMap { QuickAction(from: $0) }
    }
    
    private func handleVoiceResponse(_ data: [String: Any]?) {
        guard let data = data,
              let response = data["response"] as? String else {
            return
        }
        
        speakResponse(response)
        provideFeedback(.success)
    }
    
    private func handleError(_ data: [String: Any]?) {
        guard let data = data,
              let message = data["message"] as? String else {
            return
        }
        
        showConnectionError(message: message)
        provideFeedback(.failure)
    }
    
    private func updateDeviceCounters() {
        totalDeviceCount = devices.count
        onlineDeviceCount = devices.filter { $0.isOnline }.count
    }
}

// MARK: - Message Types
enum MessageType: String, CaseIterable {
    case requestData
    case requestQuickActions
    case deviceCommand
    case activateScene
    case quickAction
    case startVoiceControl
    case openFeedback
    
    // Incoming message types
    case dataUpdate
    case deviceStatusUpdate
    case sceneStatusUpdate
    case quickActionsUpdate
    case voiceResponse
    case error
}