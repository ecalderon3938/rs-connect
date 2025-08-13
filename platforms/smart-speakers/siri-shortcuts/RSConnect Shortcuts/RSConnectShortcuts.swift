import Foundation
import Intents
import IntentsUI
import UIKit

/**
 * RS Connect Siri Shortcuts Integration
 * Provides voice control through Apple's SiriKit framework
 */

// MARK: - Device Control Intent

@available(iOS 12.0, *)
class RSConnectDeviceControlIntent: INIntent {
    
    @NSManaged public var deviceName: String?
    @NSManaged public var roomName: String?
    @NSManaged public var action: RSConnectDeviceAction
    @NSManaged public var brightness: NSNumber?
    @NSManaged public var color: RSConnectColor?
}

@available(iOS 12.0, *)
enum RSConnectDeviceAction: Int, CaseIterable {
    case turnOn = 0
    case turnOff = 1
    case toggle = 2
    case setBrightness = 3
    case setColor = 4
    
    var description: String {
        switch self {
        case .turnOn: return "Turn On"
        case .turnOff: return "Turn Off"
        case .toggle: return "Toggle"
        case .setBrightness: return "Set Brightness"
        case .setColor: return "Set Color"
        }
    }
    
    var identifier: String {
        switch self {
        case .turnOn: return "turnOn"
        case .turnOff: return "turnOff"
        case .toggle: return "toggle"
        case .setBrightness: return "setBrightness"
        case .setColor: return "setColor"
        }
    }
}

@available(iOS 12.0, *)
class RSConnectColor: INObject {
    
    @NSManaged public var red: NSNumber
    @NSManaged public var green: NSNumber
    @NSManaged public var blue: NSNumber
    @NSManaged public var colorName: String?
    
    convenience init(red: Double, green: Double, blue: Double, colorName: String? = nil) {
        self.init()
        self.red = NSNumber(value: red)
        self.green = NSNumber(value: green)
        self.blue = NSNumber(value: blue)
        self.colorName = colorName
    }
}

// MARK: - Scene Control Intent

@available(iOS 12.0, *)
class RSConnectSceneIntent: INIntent {
    
    @NSManaged public var sceneName: String?
    @NSManaged public var action: RSConnectSceneAction
}

@available(iOS 12.0, *)
enum RSConnectSceneAction: Int, CaseIterable {
    case activate = 0
    case deactivate = 1
    
    var description: String {
        switch self {
        case .activate: return "Activate"
        case .deactivate: return "Deactivate"
        }
    }
    
    var identifier: String {
        switch self {
        case .activate: return "activate"
        case .deactivate: return "deactivate"
        }
    }
}

// MARK: - Home Mode Intent

@available(iOS 12.0, *)
class RSConnectHomeModeIntent: INIntent {
    
    @NSManaged public var homeMode: RSConnectHomeMode
}

@available(iOS 12.0, *)
enum RSConnectHomeMode: Int, CaseIterable {
    case home = 0
    case away = 1
    case sleep = 2
    case vacation = 3
    
    var description: String {
        switch self {
        case .home: return "Home"
        case .away: return "Away"
        case .sleep: return "Sleep"
        case .vacation: return "Vacation"
        }
    }
    
    var identifier: String {
        switch self {
        case .home: return "home"
        case .away: return "away"
        case .sleep: return "sleep"
        case .vacation: return "vacation"
        }
    }
}

// MARK: - Quick Action Intent

@available(iOS 12.0, *)
class RSConnectQuickActionIntent: INIntent {
    
    @NSManaged public var actionName: String?
    @NSManaged public var actionType: RSConnectQuickActionType
}

@available(iOS 12.0, *)
enum RSConnectQuickActionType: Int, CaseIterable {
    case goodnight = 0
    case goodmorning = 1
    case movieNight = 2
    case dinnerTime = 3
    case allLightsOff = 4
    case allLightsOn = 5
    case lockDoors = 6
    case unlockDoors = 7
    case custom = 8
    
    var description: String {
        switch self {
        case .goodnight: return "Good Night"
        case .goodmorning: return "Good Morning"
        case .movieNight: return "Movie Night"
        case .dinnerTime: return "Dinner Time"
        case .allLightsOff: return "All Lights Off"
        case .allLightsOn: return "All Lights On"
        case .lockDoors: return "Lock Doors"
        case .unlockDoors: return "Unlock Doors"
        case .custom: return "Custom Action"
        }
    }
}

// MARK: - Status Query Intent

@available(iOS 12.0, *)
class RSConnectStatusIntent: INIntent {
    
    @NSManaged public var queryType: RSConnectStatusType
}

@available(iOS 12.0, *)
enum RSConnectStatusType: Int, CaseIterable {
    case general = 0
    case security = 1
    case climate = 2
    case energy = 3
    case devices = 4
    
    var description: String {
        switch self {
        case .general: return "General Status"
        case .security: return "Security Status"
        case .climate: return "Climate Status"
        case .energy: return "Energy Status"
        case .devices: return "Device Status"
        }
    }
}

// MARK: - Emergency Intent

@available(iOS 12.0, *)
class RSConnectEmergencyIntent: INIntent {
    
    @NSManaged public var emergencyType: RSConnectEmergencyType
    @NSManaged public var requiresConfirmation: NSNumber?
}

@available(iOS 12.0, *)
enum RSConnectEmergencyType: Int, CaseIterable {
    case panic = 0
    case security = 1
    case fire = 2
    case medical = 3
    
    var description: String {
        switch self {
        case .panic: return "Panic Mode"
        case .security: return "Security Alert"
        case .fire: return "Fire Emergency"
        case .medical: return "Medical Emergency"
        }
    }
    
    var identifier: String {
        switch self {
        case .panic: return "panic"
        case .security: return "security"
        case .fire: return "fire"
        case .medical: return "medical"
        }
    }
}

// MARK: - Shortcut Manager

@available(iOS 12.0, *)
class RSConnectShortcutManager {
    
    static let shared = RSConnectShortcutManager()
    
    private init() {}
    
    /**
     * Donate commonly used shortcuts to Siri
     */
    func donateShortcuts() {
        donateDeviceControlShortcuts()
        donateSceneControlShortcuts()
        donateQuickActionShortcuts()
        donateStatusQueryShortcuts()
        donateHomeModeShortcuts()
    }
    
    /**
     * Donate device control shortcuts
     */
    private func donateDeviceControlShortcuts() {
        // Common device control shortcuts
        let commonCommands = [
            ("Turn on living room lights", "living room lights", "Living Room", RSConnectDeviceAction.turnOn),
            ("Turn off bedroom lights", "bedroom lights", "Bedroom", RSConnectDeviceAction.turnOff),
            ("Turn on all lights", "lights", nil, RSConnectDeviceAction.turnOn),
            ("Turn off all lights", "lights", nil, RSConnectDeviceAction.turnOff),
            ("Dim living room lights", "living room lights", "Living Room", RSConnectDeviceAction.setBrightness)
        ]
        
        for (phrase, deviceName, roomName, action) in commonCommands {
            let intent = RSConnectDeviceControlIntent()
            intent.deviceName = deviceName
            intent.roomName = roomName
            intent.action = action
            intent.suggestedInvocationPhrase = phrase
            
            if action == .setBrightness {
                intent.brightness = NSNumber(value: 50) // Default to 50%
            }
            
            let shortcut = INShortcut(intent: intent)
            let interaction = INInteraction(intent: intent, response: nil)
            interaction.donate { error in
                if let error = error {
                    print("Error donating device control shortcut: \(error)")
                }
            }
        }
    }
    
    /**
     * Donate scene control shortcuts
     */
    private func donateSceneControlShortcuts() {
        let sceneCommands = [
            ("Activate movie night", "movie night", RSConnectSceneAction.activate),
            ("Start bedtime scene", "bedtime", RSConnectSceneAction.activate),
            ("Turn on dinner scene", "dinner", RSConnectSceneAction.activate),
            ("Activate good morning scene", "good morning", RSConnectSceneAction.activate),
            ("Turn off movie night", "movie night", RSConnectSceneAction.deactivate)
        ]
        
        for (phrase, sceneName, action) in sceneCommands {
            let intent = RSConnectSceneIntent()
            intent.sceneName = sceneName
            intent.action = action
            intent.suggestedInvocationPhrase = phrase
            
            let interaction = INInteraction(intent: intent, response: nil)
            interaction.donate { error in
                if let error = error {
                    print("Error donating scene control shortcut: \(error)")
                }
            }
        }
    }
    
    /**
     * Donate quick action shortcuts
     */
    private func donateQuickActionShortcuts() {
        let quickActions = [
            ("Good night", RSConnectQuickActionType.goodnight),
            ("Good morning", RSConnectQuickActionType.goodmorning),
            ("Movie time", RSConnectQuickActionType.movieNight),
            ("Lock all doors", RSConnectQuickActionType.lockDoors),
            ("Turn everything off", RSConnectQuickActionType.allLightsOff)
        ]
        
        for (phrase, actionType) in quickActions {
            let intent = RSConnectQuickActionIntent()
            intent.actionType = actionType
            intent.actionName = actionType.description
            intent.suggestedInvocationPhrase = phrase
            
            let interaction = INInteraction(intent: intent, response: nil)
            interaction.donate { error in
                if let error = error {
                    print("Error donating quick action shortcut: \(error)")
                }
            }
        }
    }
    
    /**
     * Donate status query shortcuts
     */
    private func donateStatusQueryShortcuts() {
        let statusQueries = [
            ("What's my home status", RSConnectStatusType.general),
            ("Check security status", RSConnectStatusType.security),
            ("What's the temperature", RSConnectStatusType.climate),
            ("Check energy usage", RSConnectStatusType.energy),
            ("Are my devices online", RSConnectStatusType.devices)
        ]
        
        for (phrase, queryType) in statusQueries {
            let intent = RSConnectStatusIntent()
            intent.queryType = queryType
            intent.suggestedInvocationPhrase = phrase
            
            let interaction = INInteraction(intent: intent, response: nil)
            interaction.donate { error in
                if let error = error {
                    print("Error donating status query shortcut: \(error)")
                }
            }
        }
    }
    
    /**
     * Donate home mode shortcuts
     */
    private func donateHomeModeShortcuts() {
        let homeModes = [
            ("Set home mode", RSConnectHomeMode.home),
            ("Set away mode", RSConnectHomeMode.away),
            ("Set sleep mode", RSConnectHomeMode.sleep),
            ("Set vacation mode", RSConnectHomeMode.vacation)
        ]
        
        for (phrase, homeMode) in homeModes {
            let intent = RSConnectHomeModeIntent()
            intent.homeMode = homeMode
            intent.suggestedInvocationPhrase = phrase
            
            let interaction = INInteraction(intent: intent, response: nil)
            interaction.donate { error in
                if let error = error {
                    print("Error donating home mode shortcut: \(error)")
                }
            }
        }
    }
    
    /**
     * Create custom shortcut for specific user actions
     */
    func createCustomShortcut(
        phrase: String,
        deviceName: String?,
        roomName: String?,
        action: RSConnectDeviceAction,
        brightness: Int? = nil,
        color: RSConnectColor? = nil
    ) {
        let intent = RSConnectDeviceControlIntent()
        intent.deviceName = deviceName
        intent.roomName = roomName
        intent.action = action
        intent.suggestedInvocationPhrase = phrase
        
        if let brightness = brightness {
            intent.brightness = NSNumber(value: brightness)
        }
        
        if let color = color {
            intent.color = color
        }
        
        let interaction = INInteraction(intent: intent, response: nil)
        interaction.donate { error in
            if let error = error {
                print("Error donating custom shortcut: \(error)")
            } else {
                print("Successfully donated custom shortcut: \(phrase)")
            }
        }
    }
    
    /**
     * Update shortcuts based on user's actual devices and scenes
     */
    func updateShortcutsWithUserData(devices: [Device], scenes: [Scene], rooms: [Room]) {
        // Donate shortcuts for actual user devices
        for device in devices.prefix(10) { // Limit to avoid overwhelming Siri
            let phrases = generatePhrasesForDevice(device)
            
            for (phrase, action) in phrases {
                let intent = RSConnectDeviceControlIntent()
                intent.deviceName = device.name
                intent.roomName = device.roomName
                intent.action = action
                intent.suggestedInvocationPhrase = phrase
                
                let interaction = INInteraction(intent: intent, response: nil)
                interaction.donate { _ in }
            }
        }
        
        // Donate shortcuts for actual user scenes
        for scene in scenes.prefix(8) {
            let activatePhrase = "Activate \(scene.name)"
            let deactivatePhrase = "Turn off \(scene.name)"
            
            for (phrase, action) in [(activatePhrase, RSConnectSceneAction.activate), (deactivatePhrase, RSConnectSceneAction.deactivate)] {
                let intent = RSConnectSceneIntent()
                intent.sceneName = scene.name
                intent.action = action
                intent.suggestedInvocationPhrase = phrase
                
                let interaction = INInteraction(intent: intent, response: nil)
                interaction.donate { _ in }
            }
        }
    }
    
    /**
     * Generate natural phrases for a device
     */
    private func generatePhrasesForDevice(_ device: Device) -> [(String, RSConnectDeviceAction)] {
        var phrases: [(String, RSConnectDeviceAction)] = []
        
        let deviceName = device.name.lowercased()
        let roomName = device.roomName?.lowercased() ?? ""
        
        // Basic on/off phrases
        phrases.append(("Turn on \(deviceName)", .turnOn))
        phrases.append(("Turn off \(deviceName)", .turnOff))
        
        if !roomName.isEmpty {
            phrases.append(("Turn on \(roomName) \(deviceName)", .turnOn))
            phrases.append(("Turn off \(roomName) \(deviceName)", .turnOff))
        }
        
        // Device type specific phrases
        if device.type.lowercased().contains("light") {
            phrases.append(("Dim \(deviceName)", .setBrightness))
            
            if !roomName.isEmpty {
                phrases.append(("Dim \(roomName) lights", .setBrightness))
            }
        }
        
        return phrases
    }
    
    /**
     * Remove all donated shortcuts
     */
    func clearAllShortcuts() {
        INInteraction.deleteAll { error in
            if let error = error {
                print("Error clearing shortcuts: \(error)")
            } else {
                print("Successfully cleared all shortcuts")
            }
        }
    }
}

// MARK: - Data Models for User Content

struct Device {
    let id: String
    let name: String
    let type: String
    let roomName: String?
    let capabilities: [String]
}

struct Scene {
    let id: String
    let name: String
    let description: String?
    let isAvailable: Bool
}

struct Room {
    let id: String
    let name: String
    let deviceCount: Int
}