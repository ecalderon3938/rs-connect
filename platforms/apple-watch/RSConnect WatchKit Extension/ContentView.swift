import SwiftUI
import WatchKit
import WatchConnectivity

struct ContentView: View {
    @StateObject private var viewModel = RSConnectWatchViewModel()
    @State private var selectedTab = 0
    
    var body: some View {
        NavigationView {
            TabView(selection: $selectedTab) {
                // Quick Actions Tab
                QuickActionsView(viewModel: viewModel)
                    .tabItem {
                        Image(systemName: "bolt.fill")
                        Text("Quick")
                    }
                    .tag(0)
                
                // Devices Tab
                DevicesView(viewModel: viewModel)
                    .tabItem {
                        Image(systemName: "lightbulb.fill")
                        Text("Devices")
                    }
                    .tag(1)
                
                // Scenes Tab
                ScenesView(viewModel: viewModel)
                    .tabItem {
                        Image(systemName: "house.fill")
                        Text("Scenes")
                    }
                    .tag(2)
                
                // Complications Tab
                ComplicationsView(viewModel: viewModel)
                    .tabItem {
                        Image(systemName: "apps.iphone")
                        Text("More")
                    }
                    .tag(3)
            }
            .navigationTitle("RS Connect")
            .navigationBarTitleDisplayMode(.inline)
        }
        .onAppear {
            viewModel.startSession()
        }
        .alert("Connection Error", isPresented: $viewModel.showConnectionError) {
            Button("Retry") {
                viewModel.retryConnection()
            }
            Button("OK") {}
        } message: {
            Text(viewModel.connectionErrorMessage)
        }
    }
}

// MARK: - Quick Actions View
struct QuickActionsView: View {
    @ObservedObject var viewModel: RSConnectWatchViewModel
    
    var body: some View {
        ScrollView {
            LazyVGrid(columns: [
                GridItem(.flexible()),
                GridItem(.flexible())
            ], spacing: 8) {
                ForEach(viewModel.quickActions, id: \.id) { action in
                    QuickActionButton(
                        action: action,
                        isExecuting: viewModel.executingActions.contains(action.id)
                    ) {
                        viewModel.executeQuickAction(action)
                    }
                }
            }
            .padding()
        }
        .navigationTitle("Quick Actions")
    }
}

struct QuickActionButton: View {
    let action: QuickAction
    let isExecuting: Bool
    let onTap: () -> Void
    
    var body: some View {
        Button(action: onTap) {
            VStack {
                ZStack {
                    if isExecuting {
                        ProgressView()
                            .progressViewStyle(CircularProgressViewStyle(tint: .white))
                            .scaleEffect(0.8)
                    } else {
                        Image(systemName: action.iconName)
                            .font(.title2)
                    }
                }
                .frame(height: 30)
                
                Text(action.name)
                    .font(.caption)
                    .lineLimit(1)
            }
            .frame(height: 60)
            .frame(maxWidth: .infinity)
            .background(action.isEnabled ? action.color : Color.gray)
            .foregroundColor(.white)
            .cornerRadius(8)
        }
        .buttonStyle(PlainButtonStyle())
        .disabled(!action.isEnabled || isExecuting)
    }
}

// MARK: - Devices View
struct DevicesView: View {
    @ObservedObject var viewModel: RSConnectWatchViewModel
    @State private var selectedRoom: String = "All"
    
    var body: some View {
        VStack {
            // Room filter
            if !viewModel.rooms.isEmpty {
                Picker("Room", selection: $selectedRoom) {
                    Text("All").tag("All")
                    ForEach(viewModel.rooms, id: \.id) { room in
                        Text(room.name).tag(room.id)
                    }
                }
                .pickerStyle(SegmentedPickerStyle())
                .padding(.horizontal)
            }
            
            // Devices list
            List {
                ForEach(filteredDevices, id: \.id) { device in
                    DeviceRow(
                        device: device,
                        isExecuting: viewModel.executingDevices.contains(device.id)
                    ) {
                        viewModel.toggleDevice(device)
                    }
                }
            }
        }
        .navigationTitle("Devices")
    }
    
    private var filteredDevices: [WatchDevice] {
        let devices = selectedRoom == "All" ? viewModel.devices : 
                     viewModel.devices.filter { $0.roomId == selectedRoom }
        return devices.sorted { $0.name < $1.name }
    }
}

struct DeviceRow: View {
    let device: WatchDevice
    let isExecuting: Bool
    let onTap: () -> Void
    
    var body: some View {
        Button(action: onTap) {
            HStack {
                // Device icon and status
                VStack {
                    ZStack {
                        if isExecuting {
                            ProgressView()
                                .progressViewStyle(CircularProgressViewStyle(tint: .blue))
                                .scaleEffect(0.7)
                        } else {
                            Image(systemName: device.iconName)
                                .foregroundColor(device.isOnline ? 
                                    (device.isOn ? .green : .primary) : .gray)
                        }
                    }
                    
                    // Connection status indicator
                    Circle()
                        .fill(device.isOnline ? Color.green : Color.red)
                        .frame(width: 6, height: 6)
                }
                .frame(width: 30)
                
                // Device info
                VStack(alignment: .leading, spacing: 2) {
                    Text(device.name)
                        .font(.caption)
                        .fontWeight(.medium)
                        .lineLimit(1)
                    
                    Text(device.typeName)
                        .font(.caption2)
                        .foregroundColor(.secondary)
                    
                    // Additional status info
                    if let statusText = device.statusText {
                        Text(statusText)
                            .font(.caption2)
                            .foregroundColor(.secondary)
                    }
                }
                
                Spacer()
                
                // State indicator
                if device.isOn {
                    Image(systemName: "power")
                        .foregroundColor(.green)
                        .font(.caption)
                }
            }
        }
        .buttonStyle(PlainButtonStyle())
        .disabled(!device.isOnline || isExecuting)
    }
}

// MARK: - Scenes View
struct ScenesView: View {
    @ObservedObject var viewModel: RSConnectWatchViewModel
    
    var body: some View {
        List {
            ForEach(viewModel.scenes, id: \.id) { scene in
                SceneRow(
                    scene: scene,
                    isExecuting: viewModel.executingScenes.contains(scene.id)
                ) {
                    viewModel.activateScene(scene)
                }
            }
        }
        .navigationTitle("Scenes")
    }
}

struct SceneRow: View {
    let scene: WatchScene
    let isExecuting: Bool
    let onTap: () -> Void
    
    var body: some View {
        Button(action: onTap) {
            HStack {
                // Scene icon
                ZStack {
                    if isExecuting {
                        ProgressView()
                            .progressViewStyle(CircularProgressViewStyle(tint: .blue))
                            .scaleEffect(0.7)
                    } else {
                        Image(systemName: scene.iconName)
                            .foregroundColor(.blue)
                    }
                }
                .frame(width: 30)
                
                // Scene info
                VStack(alignment: .leading, spacing: 2) {
                    Text(scene.name)
                        .font(.caption)
                        .fontWeight(.medium)
                    
                    if let description = scene.description {
                        Text(description)
                            .font(.caption2)
                            .foregroundColor(.secondary)
                            .lineLimit(2)
                    }
                    
                    // Device count
                    Text("\(scene.deviceCount) devices")
                        .font(.caption2)
                        .foregroundColor(.secondary)
                }
                
                Spacer()
                
                // Last activated indicator
                if let lastActivated = scene.lastActivated {
                    VStack {
                        Text(RelativeDateTimeFormatter().localizedString(for: lastActivated, relativeTo: Date()))
                            .font(.caption2)
                            .foregroundColor(.secondary)
                        
                        Image(systemName: "checkmark.circle.fill")
                            .foregroundColor(.green)
                            .font(.caption2)
                    }
                }
            }
        }
        .buttonStyle(PlainButtonStyle())
        .disabled(!scene.isEnabled || isExecuting)
    }
}

// MARK: - Complications View
struct ComplicationsView: View {
    @ObservedObject var viewModel: RSConnectWatchViewModel
    
    var body: some View {
        ScrollView {
            VStack(spacing: 16) {
                // Connection status
                StatusCard(
                    title: "Connection",
                    value: viewModel.isConnected ? "Connected" : "Disconnected",
                    icon: "wifi",
                    color: viewModel.isConnected ? .green : .red
                )
                
                // Home status
                StatusCard(
                    title: "Home Status",
                    value: viewModel.homeStatus.rawValue,
                    icon: "house.fill",
                    color: statusColor(for: viewModel.homeStatus)
                )
                
                // Device summary
                StatusCard(
                    title: "Devices Online",
                    value: "\(viewModel.onlineDeviceCount)/\(viewModel.totalDeviceCount)",
                    icon: "lightbulb.fill",
                    color: .blue
                )
                
                // Voice control button
                Button(action: {
                    viewModel.startVoiceControl()
                }) {
                    HStack {
                        Image(systemName: "mic.fill")
                        Text("Voice Control")
                    }
                    .frame(maxWidth: .infinity)
                    .padding()
                    .background(Color.blue)
                    .foregroundColor(.white)
                    .cornerRadius(8)
                }
                
                // Settings button
                NavigationLink(destination: SettingsView(viewModel: viewModel)) {
                    HStack {
                        Image(systemName: "gear")
                        Text("Settings")
                    }
                    .frame(maxWidth: .infinity)
                    .padding()
                    .background(Color.gray.opacity(0.2))
                    .cornerRadius(8)
                }
            }
            .padding()
        }
        .navigationTitle("Status")
    }
    
    private func statusColor(for status: HomeStatus) -> Color {
        switch status {
        case .home: return .green
        case .away: return .orange
        case .sleep: return .purple
        case .vacation: return .blue
        }
    }
}

struct StatusCard: View {
    let title: String
    let value: String
    let icon: String
    let color: Color
    
    var body: some View {
        HStack {
            Image(systemName: icon)
                .foregroundColor(color)
                .font(.title3)
            
            VStack(alignment: .leading, spacing: 2) {
                Text(title)
                    .font(.caption)
                    .foregroundColor(.secondary)
                
                Text(value)
                    .font(.caption)
                    .fontWeight(.medium)
            }
            
            Spacer()
        }
        .padding()
        .background(Color.gray.opacity(0.1))
        .cornerRadius(8)
    }
}

// MARK: - Settings View
struct SettingsView: View {
    @ObservedObject var viewModel: RSConnectWatchViewModel
    
    var body: some View {
        List {
            Section("Preferences") {
                Toggle("Haptic Feedback", isOn: $viewModel.settings.hapticFeedback)
                Toggle("Sound Effects", isOn: $viewModel.settings.soundEffects)
                Toggle("Auto Refresh", isOn: $viewModel.settings.autoRefresh)
            }
            
            Section("Quick Actions") {
                NavigationLink("Customize", destination: QuickActionsSettingsView(viewModel: viewModel))
            }
            
            Section("Connection") {
                Button("Reconnect") {
                    viewModel.reconnect()
                }
                
                Button("Refresh Data") {
                    viewModel.refreshData()
                }
            }
            
            Section("About") {
                HStack {
                    Text("Version")
                    Spacer()
                    Text(Bundle.main.infoDictionary?["CFBundleShortVersionString"] as? String ?? "1.0")
                        .foregroundColor(.secondary)
                }
                
                Button("Send Feedback") {
                    viewModel.openFeedback()
                }
            }
        }
        .navigationTitle("Settings")
    }
}

struct QuickActionsSettingsView: View {
    @ObservedObject var viewModel: RSConnectWatchViewModel
    
    var body: some View {
        List {
            ForEach(viewModel.availableQuickActions, id: \.id) { action in
                HStack {
                    Image(systemName: action.iconName)
                        .foregroundColor(action.color)
                    
                    VStack(alignment: .leading) {
                        Text(action.name)
                            .font(.caption)
                        Text(action.description ?? "")
                            .font(.caption2)
                            .foregroundColor(.secondary)
                    }
                    
                    Spacer()
                    
                    if viewModel.quickActions.contains(where: { $0.id == action.id }) {
                        Image(systemName: "checkmark")
                            .foregroundColor(.green)
                    }
                }
                .contentShape(Rectangle())
                .onTapGesture {
                    viewModel.toggleQuickAction(action)
                }
            }
        }
        .navigationTitle("Quick Actions")
    }
}

#Preview {
    ContentView()
}