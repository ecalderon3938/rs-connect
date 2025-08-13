import UIKit
import CarPlay
import Intents
import os.log

class CarPlaySceneDelegate: UIResponder, CPTemplateApplicationSceneDelegate {
    private var interfaceController: CPInterfaceController?
    private let logger = Logger(subsystem: "com.rsconnect.carplay", category: "SceneDelegate")
    private let carPlayManager = CarPlayManager.shared
    
    // MARK: - Scene Lifecycle
    func templateApplicationScene(
        _ templateApplicationScene: CPTemplateApplicationScene,
        didConnect interfaceController: CPInterfaceController
    ) {
        self.interfaceController = interfaceController
        logger.info("CarPlay connected")
        
        // Set up the CarPlay interface
        setupCarPlayInterface()
        
        // Start monitoring for data updates
        carPlayManager.startDataSync()
    }
    
    func templateApplicationScene(
        _ templateApplicationScene: CPTemplateApplicationScene,
        didDisconnectInterfaceController interfaceController: CPInterfaceController
    ) {
        self.interfaceController = nil
        logger.info("CarPlay disconnected")
        
        // Stop monitoring when disconnected
        carPlayManager.stopDataSync()
    }
    
    // MARK: - CarPlay Interface Setup
    private func setupCarPlayInterface() {
        guard let interfaceController = interfaceController else { return }
        
        // Create main tabbed template
        let tabBarTemplate = createTabBarTemplate()
        
        // Set as root template
        interfaceController.setRootTemplate(tabBarTemplate, animated: false, completion: nil)
        
        // Set up voice control
        setupVoiceControl()
    }
    
    private func createTabBarTemplate() -> CPTabBarTemplate {
        let tabs = [
            createQuickActionsTab(),
            createRoomsTab(),
            createScenesTab(),
            createStatusTab()
        ]
        
        let tabBarTemplate = CPTabBarTemplate(templates: tabs)
        tabBarTemplate.delegate = self
        
        return tabBarTemplate
    }
    
    // MARK: - Tab Creation
    private func createQuickActionsTab() -> CPListTemplate {
        let quickActionsSection = CPListSection(
            items: createQuickActionItems(),
            header: "Quick Actions",
            headerSubtitle: "Tap to execute"
        )
        
        let template = CPListTemplate(
            title: "Quick Actions",
            sections: [quickActionsSection]
        )
        
        template.tabTitle = "Quick"
        template.tabImage = UIImage(systemName: "bolt.fill")
        
        return template
    }
    
    private func createRoomsTab() -> CPListTemplate {
        let roomsSection = CPListSection(
            items: createRoomItems(),
            header: "Rooms",
            headerSubtitle: "Control by room"
        )
        
        let template = CPListTemplate(
            title: "Rooms",
            sections: [roomsSection]
        )
        
        template.tabTitle = "Rooms"
        template.tabImage = UIImage(systemName: "house.rooms.fill")
        
        return template
    }
    
    private func createScenesTab() -> CPListTemplate {
        let scenesSection = CPListSection(
            items: createSceneItems(),
            header: "Scenes",
            headerSubtitle: "Activate scenes"
        )
        
        let template = CPListTemplate(
            title: "Scenes",
            sections: [scenesSection]
        )
        
        template.tabTitle = "Scenes"
        template.tabImage = UIImage(systemName: "sparkles")
        
        return template
    }
    
    private func createStatusTab() -> CPInformationTemplate {
        let items = createStatusItems()
        
        let template = CPInformationTemplate(
            title: "Home Status",
            layout: .twoColumn,
            items: items,
            actions: createStatusActions()
        )
        
        template.tabTitle = "Status"
        template.tabImage = UIImage(systemName: "info.circle.fill")
        
        return template
    }
    
    // MARK: - Item Creation
    private func createQuickActionItems() -> [CPListItem] {
        return carPlayManager.quickActions.map { action in
            let item = CPListItem(
                text: action.name,
                detailText: action.description
            )
            
            item.setImage(UIImage(systemName: action.iconName))
            item.handler = { [weak self] _, completion in
                self?.executeQuickAction(action, completion: completion)
            }
            
            return item
        }
    }
    
    private func createRoomItems() -> [CPListItem] {
        return carPlayManager.rooms.map { room in
            let deviceCount = carPlayManager.getDeviceCount(for: room.id)
            let onlineCount = carPlayManager.getOnlineDeviceCount(for: room.id)
            
            let item = CPListItem(
                text: room.name,
                detailText: "\(onlineCount)/\(deviceCount) devices online"
            )
            
            item.setImage(UIImage(systemName: room.iconName))
            item.handler = { [weak self] _, completion in
                self?.showRoomDetails(room, completion: completion)
            }
            
            return item
        }
    }
    
    private func createSceneItems() -> [CPListItem] {
        return carPlayManager.scenes.map { scene in
            let item = CPListItem(
                text: scene.name,
                detailText: scene.description ?? "\(scene.deviceCount) devices"
            )
            
            item.setImage(UIImage(systemName: scene.iconName))
            item.handler = { [weak self] _, completion in
                self?.activateScene(scene, completion: completion)
            }
            
            return item
        }
    }
    
    private func createStatusItems() -> [CPInformationItem] {
        let homeStatus = carPlayManager.homeStatus
        let deviceStats = carPlayManager.deviceStatistics
        
        return [
            CPInformationItem(title: "Home Mode", detail: homeStatus.displayName),
            CPInformationItem(title: "Devices Online", detail: "\(deviceStats.onlineCount)/\(deviceStats.totalCount)"),
            CPInformationItem(title: "Active Scenes", detail: "\(carPlayManager.activeScenesCount)"),
            CPInformationItem(title: "Security Status", detail: carPlayManager.securityStatus.displayName),
            CPInformationItem(title: "Temperature", detail: "\(Int(carPlayManager.currentTemperature))°F"),
            CPInformationItem(title: "Energy Usage", detail: "\(Int(carPlayManager.currentPowerUsage))W")
        ]
    }
    
    private func createStatusActions() -> [CPTextButton] {
        return [
            CPTextButton(title: "Refresh", textStyle: .normal) { [weak self] in
                self?.refreshData()
            },
            CPTextButton(title: "Away Mode", textStyle: .confirm) { [weak self] in
                self?.setAwayMode()
            }
        ]
    }
    
    // MARK: - Actions
    private func executeQuickAction(_ action: CarPlayQuickAction, completion: @escaping () -> Void) {
        logger.info("Executing quick action: \(action.name)")
        
        carPlayManager.executeQuickAction(action) { [weak self] success, message in
            DispatchQueue.main.async {
                if success {
                    self?.showSuccessAlert(title: "Action Executed", message: message ?? "Quick action completed successfully")
                } else {
                    self?.showErrorAlert(title: "Action Failed", message: message ?? "Failed to execute quick action")
                }
                completion()
            }
        }
    }
    
    private func showRoomDetails(_ room: CarPlayRoom, completion: @escaping () -> Void) {
        logger.info("Showing room details: \(room.name)")
        
        let devices = carPlayManager.getDevices(for: room.id)
        let deviceItems = devices.map { device in
            let status = device.isOnline ? (device.isOn ? "On" : "Off") : "Offline"
            let item = CPListItem(
                text: device.name,
                detailText: "\(device.typeName) - \(status)"
            )
            
            item.setImage(UIImage(systemName: device.iconName))
            item.handler = { [weak self] _, deviceCompletion in
                self?.toggleDevice(device, completion: deviceCompletion)
            }
            
            return item
        }
        
        let section = CPListSection(
            items: deviceItems,
            header: "\(room.name) Devices"
        )
        
        let template = CPListTemplate(
            title: room.name,
            sections: [section]
        )
        
        // Add room-specific actions
        template.leadingNavigationBarButtons = [
            CPBarButton(title: "All On") { [weak self] _ in
                self?.turnOnAllDevicesInRoom(room)
            },
            CPBarButton(title: "All Off") { [weak self] _ in
                self?.turnOffAllDevicesInRoom(room)
            }
        ]
        
        interfaceController?.pushTemplate(template, animated: true, completion: nil)
        completion()
    }
    
    private func activateScene(_ scene: CarPlayScene, completion: @escaping () -> Void) {
        logger.info("Activating scene: \(scene.name)")
        
        let alert = CPActionSheetTemplate(
            title: "Activate Scene",
            message: "Are you sure you want to activate '\(scene.name)'?",
            actions: [
                CPAlertAction(title: "Activate", style: .default) { [weak self] _ in
                    self?.performSceneActivation(scene)
                },
                CPAlertAction(title: "Cancel", style: .cancel) { _ in }
            ]
        )
        
        interfaceController?.presentTemplate(alert, animated: true, completion: nil)
        completion()
    }
    
    private func performSceneActivation(_ scene: CarPlayScene) {
        carPlayManager.activateScene(scene) { [weak self] success, message in
            DispatchQueue.main.async {
                if success {
                    self?.showSuccessAlert(title: "Scene Activated", message: "'\(scene.name)' has been activated")
                } else {
                    self?.showErrorAlert(title: "Scene Failed", message: message ?? "Failed to activate scene")
                }
            }
        }
    }
    
    private func toggleDevice(_ device: CarPlayDevice, completion: @escaping () -> Void) {
        logger.info("Toggling device: \(device.name)")
        
        let action = device.isOn ? "Turn Off" : "Turn On"
        let alert = CPActionSheetTemplate(
            title: device.name,
            message: "What would you like to do?",
            actions: [
                CPAlertAction(title: action, style: .default) { [weak self] _ in
                    self?.performDeviceToggle(device)
                },
                CPAlertAction(title: "Cancel", style: .cancel) { _ in }
            ]
        )
        
        interfaceController?.presentTemplate(alert, animated: true, completion: nil)
        completion()
    }
    
    private func performDeviceToggle(_ device: CarPlayDevice) {
        carPlayManager.toggleDevice(device) { [weak self] success, message in
            DispatchQueue.main.async {
                if success {
                    let state = device.isOn ? "turned off" : "turned on"
                    self?.showSuccessAlert(title: "Device Updated", message: "'\(device.name)' has been \(state)")
                } else {
                    self?.showErrorAlert(title: "Device Failed", message: message ?? "Failed to control device")
                }
            }
        }
    }
    
    private func turnOnAllDevicesInRoom(_ room: CarPlayRoom) {
        carPlayManager.turnOnAllDevicesInRoom(room.id) { [weak self] success, message in
            DispatchQueue.main.async {
                if success {
                    self?.showSuccessAlert(title: "Room Updated", message: "All devices in '\(room.name)' have been turned on")
                } else {
                    self?.showErrorAlert(title: "Room Control Failed", message: message ?? "Failed to turn on devices")
                }
            }
        }
    }
    
    private func turnOffAllDevicesInRoom(_ room: CarPlayRoom) {
        carPlayManager.turnOffAllDevicesInRoom(room.id) { [weak self] success, message in
            DispatchQueue.main.async {
                if success {
                    self?.showSuccessAlert(title: "Room Updated", message: "All devices in '\(room.name)' have been turned off")
                } else {
                    self?.showErrorAlert(title: "Room Control Failed", message: message ?? "Failed to turn off devices")
                }
            }
        }
    }
    
    private func refreshData() {
        carPlayManager.refreshData { [weak self] success in
            DispatchQueue.main.async {
                if success {
                    self?.showSuccessAlert(title: "Data Refreshed", message: "Home data has been updated")
                    self?.updateCarPlayInterface()
                } else {
                    self?.showErrorAlert(title: "Refresh Failed", message: "Failed to refresh home data")
                }
            }
        }
    }
    
    private func setAwayMode() {
        carPlayManager.setHomeMode(.away) { [weak self] success in
            DispatchQueue.main.async {
                if success {
                    self?.showSuccessAlert(title: "Away Mode Activated", message: "Your home is now in away mode")
                    self?.updateCarPlayInterface()
                } else {
                    self?.showErrorAlert(title: "Mode Change Failed", message: "Failed to set away mode")
                }
            }
        }
    }
    
    // MARK: - Voice Control
    private func setupVoiceControl() {
        // Register voice shortcuts for common actions
        let shortcuts = [
            INShortcut(intent: createTurnOnLightsIntent()),
            INShortcut(intent: createTurnOffLightsIntent()),
            INShortcut(intent: createActivateSceneIntent()),
            INShortcut(intent: createSetAwayModeIntent())
        ]
        
        INVoiceShortcutCenter.shared.setShortcutSuggestions(shortcuts)
    }
    
    private func createTurnOnLightsIntent() -> INIntent {
        let intent = RSConnectDeviceControlIntent()
        intent.action = .turnOn
        intent.deviceType = .lights
        intent.suggestedInvocationPhrase = "Turn on the lights"
        return intent
    }
    
    private func createTurnOffLightsIntent() -> INIntent {
        let intent = RSConnectDeviceControlIntent()
        intent.action = .turnOff
        intent.deviceType = .lights
        intent.suggestedInvocationPhrase = "Turn off the lights"
        return intent
    }
    
    private func createActivateSceneIntent() -> INIntent {
        let intent = RSConnectSceneIntent()
        intent.suggestedInvocationPhrase = "Activate my home scene"
        return intent
    }
    
    private func createSetAwayModeIntent() -> INIntent {
        let intent = RSConnectHomeModeIntent()
        intent.homeMode = .away
        intent.suggestedInvocationPhrase = "Set away mode"
        return intent
    }
    
    // MARK: - UI Updates
    private func updateCarPlayInterface() {
        guard let interfaceController = interfaceController else { return }
        
        // Update the current template with fresh data
        if let currentTemplate = interfaceController.topTemplate {
            setupCarPlayInterface()
        }
    }
    
    private func showSuccessAlert(title: String, message: String) {
        let alert = CPAlertTemplate(titleVariants: [title], actions: [
            CPAlertAction(title: "OK", style: .default, handler: { _ in })
        ])
        
        interfaceController?.presentTemplate(alert, animated: true, completion: nil)
    }
    
    private func showErrorAlert(title: String, message: String) {
        let alert = CPAlertTemplate(titleVariants: [title], actions: [
            CPAlertAction(title: "OK", style: .default, handler: { _ in }),
            CPAlertAction(title: "Retry", style: .default, handler: { [weak self] _ in
                self?.refreshData()
            })
        ])
        
        interfaceController?.presentTemplate(alert, animated: true, completion: nil)
    }
}

// MARK: - CPTabBarTemplateDelegate
extension CarPlaySceneDelegate: CPTabBarTemplateDelegate {
    func tabBarTemplate(_ tabBarTemplate: CPTabBarTemplate, didSelect selectedTemplate: CPTemplate) {
        logger.info("Selected CarPlay tab: \(selectedTemplate.tabTitle ?? "Unknown")")
        
        // Handle tab selection if needed
        carPlayManager.trackTabSelection(selectedTemplate.tabTitle ?? "unknown")
    }
}

// MARK: - CPInterfaceControllerDelegate
extension CarPlaySceneDelegate: CPInterfaceControllerDelegate {
    func templateWillAppear(_ template: CPTemplate, animated: Bool) {
        logger.info("Template will appear: \(type(of: template))")
    }
    
    func templateDidAppear(_ template: CPTemplate, animated: Bool) {
        logger.info("Template did appear: \(type(of: template))")
    }
    
    func templateWillDisappear(_ template: CPTemplate, animated: Bool) {
        logger.info("Template will disappear: \(type(of: template))")
    }
    
    func templateDidDisappear(_ template: CPTemplate, animated: Bool) {
        logger.info("Template did disappear: \(type(of: template))")
    }
}